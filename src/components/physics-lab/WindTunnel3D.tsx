import React, { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  Activity,
  ArrowDownToLine,
  Box,
  Compass,
  Flame,
  Gauge,
  Layers,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  Thermometer,
  Upload,
} from 'lucide-react';
import {
  CfdLegendMode,
  CfdTelemetry,
  VelocityLegendBar,
  computeAirDensityKgM3,
  computeKinematicViscosity,
  computeMaxSurfaceTempC,
  sampleCfdThermalRgb,
  sampleCfdVelocityRgb,
} from './cfdColorMap';
import { Point2D } from './windTunnel2DSolver';
import {
  PRESET_3D_LIST,
  Preset3DId,
  SurfaceMapMode3D,
  applySurfaceCfdMap,
  buildExtruded2DModel,
  buildPreset3DModel,
  disposeObject3D,
  loadUploaded3DModel,
} from './windTunnel3DModels';

export type ModelSource3D =
  | { kind: 'preset'; presetId: Preset3DId; label: string }
  | { kind: 'extruded2d'; contour: Point2D[]; label: string; nonce: number }
  | { kind: 'uploaded'; group: THREE.Group; label: string; nonce: number };

export interface WindTunnel3DProps {
  windSpeedMs: number;
  onWindSpeedChange: (speedMs: number) => void;
  ambientTempC: number;
  onAmbientTempChange: (tempC: number) => void;
  rideHeightMm: number;
  onRideHeightChange: (mm: number) => void;
  latest2DContour: Point2D[];
  latest2DLabel: string;
  extrudeSignal: { contour: Point2D[]; label: string; nonce: number } | null;
}

interface RibbonMeta {
  mesh: THREE.Mesh;
  points: THREE.Vector3[];
  baseSpeedNorm: Float32Array;
  baseThermalNorm: Float32Array;
  phaseOffset: number;
  isWakeRibbon: boolean;
  isVortexRibbon: boolean;
  segments: number;
}

interface StreakParticle {
  ribbonIdx: number;
  t: number; // 0..1 progress along ribbon
  speedMul: number;
}

// Pre-allocated math helpers outside render loop (zero per-frame GC)
const _posA = new THREE.Vector3();
const _posB = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _col = new THREE.Color();
const _upX = new THREE.Vector3(1, 0, 0);

function detectSoftwareWebGL(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

function isVehiclePreset3D(preset: Preset3DId | 'extruded2d' | 'uploaded'): boolean {
  return preset === 'f1' || preset === 'sedan';
}

function hasWingedVortices3D(preset: Preset3DId | 'extruded2d' | 'uploaded'): boolean {
  return preset === 'f1' || preset === 'sedan' || preset === 'jet' || preset === 'extruded2d';
}

function computeGroundEffectIntensity3D(
  preset: Preset3DId | 'extruded2d' | 'uploaded',
  rideHeightMm: number
): number {
  if (!isVehiclePreset3D(preset)) return 0;
  const clamped = Math.max(15, Math.min(120, rideHeightMm));
  const norm = (120 - clamped) / (120 - 15);
  const scale = preset === 'f1' ? 1.0 : 0.72;
  return Math.pow(norm, 1.35) * scale;
}

/**
 * Generates dense 3D rainbow Velocity Streamline Ribbons using raycasted surface-normal deflection,
 * PLUS dedicated spiraling 3D wingtip & rear-diffuser counter-rotating helical vortices!
 */
function buildRaycastStreamlineAndVortexRibbons(
  targetMeshes: THREE.Mesh[],
  modelBox: THREE.Box3,
  pitchDeg: number,
  yawDeg: number,
  preset: Preset3DId | 'extruded2d' | 'uploaded',
  groundEffect: number
): {
  group: THREE.Group;
  ribbons: RibbonMeta[];
  frontalHitRatio: number;
  estimatedCl: number;
  estimatedCd: number;
  frontalAreaM2: number;
} {
  const group = new THREE.Group();
  group.name = 'cfd_3d_streamlines';
  const ribbons: RibbonMeta[] = [];

  const raycaster = new THREE.Raycaster();
  const origin = new THREE.Vector3();
  const dir = new THREE.Vector3();
  const normalMat = new THREE.Matrix3();
  const hitNormal = new THREE.Vector3();

  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  modelBox.getSize(size);
  modelBox.getCenter(center);

  const xMin = modelBox.min.x;
  const xMax = modelBox.max.x;
  const yMax = Math.max(0.65, modelBox.max.y);
  const halfZ = Math.max(0.55, size.z * 0.54);

  const yTiers = [
    Math.max(0.11, yMax * 0.14), // Underbody / Ground Effect Venturi tier!
    Math.max(0.32, yMax * 0.42),
    Math.max(0.6, yMax * 0.74),
    Math.max(0.92, yMax * 1.06),
  ];
  const zCols = 11;
  const xStart = -4.6;
  const xEnd = 5.5;
  const segCount = 50;
  const dx = (xEnd - xStart) / segCount;

  let hitStreams = 0;
  let totalStreams = 0;
  let upperDeflectionSum = 0;
  let lowerDeflectionSum = 0;

  const ribbonMat = new THREE.MeshBasicMaterial({
    vertexColors: true,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.88,
    depthWrite: false,
  });

  const vortexMat = new THREE.MeshBasicMaterial({
    vertexColors: true,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const buildRibbonMesh = (
    pts: THREE.Vector3[],
    spds: number[],
    therms: number[],
    halfWidth: number,
    mat: THREE.Material,
    phaseOffset: number,
    isWakeRibbon: boolean,
    isVortexRibbon: boolean
  ) => {
    const count = pts.length;
    const positions = new Float32Array(count * 2 * 3);
    const colors = new Float32Array(count * 2 * 3);
    const indices: number[] = [];
    const baseSpeedNorm = new Float32Array(count);
    const baseThermalNorm = new Float32Array(count);

    const tangent = new THREE.Vector3();
    const sideVec = new THREE.Vector3();
    const upRef = new THREE.Vector3(0, 1, 0);

    for (let i = 0; i < count; i++) {
      const pt = pts[i];
      const prev = pts[Math.max(0, i - 1)];
      const next = pts[Math.min(count - 1, i + 1)];
      tangent.subVectors(next, prev).normalize();
      sideVec.crossVectors(tangent, upRef);
      if (sideVec.lengthSq() < 1e-4) sideVec.set(0, 0, 1);
      else sideVec.normalize();

      const wx = sideVec.x * halfWidth;
      const wy = isVortexRibbon ? halfWidth * 0.72 : 0.014;
      const wz = sideVec.z * halfWidth;

      const v0 = i * 2;
      const v1 = v0 + 1;

      positions[v0 * 3] = pt.x - wx;
      positions[v0 * 3 + 1] = pt.y - wy;
      positions[v0 * 3 + 2] = pt.z - wz;

      positions[v1 * 3] = pt.x + wx;
      positions[v1 * 3 + 1] = pt.y + wy;
      positions[v1 * 3 + 2] = pt.z + wz;

      const norm = Math.max(0, Math.min(1, (spds[i] - 0.14) / 1.52));
      baseSpeedNorm[i] = norm;
      baseThermalNorm[i] = Math.max(0, Math.min(1, therms[i]));
      const rgb = sampleCfdVelocityRgb(norm);

      colors[v0 * 3] = rgb.r / 255;
      colors[v0 * 3 + 1] = rgb.g / 255;
      colors[v0 * 3 + 2] = rgb.b / 255;
      colors[v1 * 3] = rgb.r / 255;
      colors[v1 * 3 + 1] = rgb.g / 255;
      colors[v1 * 3 + 2] = rgb.b / 255;

      if (i < count - 1) {
        indices.push(v0, v1, v0 + 2);
        indices.push(v1, v1 + 2, v0 + 2);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.setIndex(indices);

    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    group.add(mesh);

    ribbons.push({
      mesh,
      points: pts,
      baseSpeedNorm,
      baseThermalNorm,
      phaseOffset,
      isWakeRibbon,
      isVortexRibbon,
      segments: count,
    });
  };

  // 1. Primary 44 Raycasted Streamline Ribbons
  for (let ty = 0; ty < yTiers.length; ty++) {
    const seedY = yTiers[ty];
    for (let cz = 0; cz < zCols; cz++) {
      totalStreams++;
      const fracZ = zCols > 1 ? cz / (zCols - 1) - 0.5 : 0;
      const seedZ = center.z + fracZ * (halfZ * 2.55);

      const pts: THREE.Vector3[] = [];
      const spds: number[] = [];
      const therms: number[] = [];

      let curY = seedY;
      let curZ = seedZ;
      let vy = 0;
      let vz = 0;
      let interactedWithBody = false;
      let wakeIntensity = 0;

      origin.set(xStart, seedY, seedZ);
      dir.set(1, 0, 0);
      raycaster.set(origin, dir);
      raycaster.far = xEnd - xStart;
      const frontalHits = targetMeshes.length > 0 ? raycaster.intersectObjects(targetMeshes, false) : [];
      const hasFrontalHit = frontalHits.length > 0;
      if (hasFrontalHit) hitStreams++;

      const frontHitX = hasFrontalHit ? frontalHits[0].point.x : xMin;
      const isUnderbodyVenturiStream =
        ty === 0 && groundEffect > 0.08 && Math.abs(seedZ - center.z) < halfZ * 0.72;

      for (let s = 0; s <= segCount; s++) {
        const x = xStart + s * dx;
        let speedRatio = 1.0;
        let thermVal = 0.08;

        // Upstream stagnation deceleration & leading-edge heat spike
        if (hasFrontalHit && x < frontHitX && x > frontHitX - 0.85) {
          const approach = 1 - (frontHitX - x) / 0.85;
          speedRatio = Math.max(0.22, 1.0 - approach * 0.65);
          thermVal = Math.max(thermVal, 0.25 + approach * 0.72);
          if (!isUnderbodyVenturiStream) {
            const pushUp = seedY >= yMax * 0.24 ? 0.14 : 0.04;
            vy += pushUp * approach * 0.44;
            vz += Math.sign(seedZ - center.z || (cz % 2 === 0 ? 1 : -1)) * 0.08 * approach;
          }
        }

        const nearX = x >= xMin - 0.22 && x <= xMax + 0.25;
        const nearZ = Math.abs(curZ - center.z) <= halfZ + 0.35;

        if (isUnderbodyVenturiStream && nearX) {
          // Ground Effect Venturi underbody jet accelerating rapidly between car floor & road!
          interactedWithBody = true;
          curY = Math.max(0.05, Math.min(0.18, seedY * 0.75));
          speedRatio = Math.min(1.66, 1.2 + groundEffect * 0.45);
          thermVal = 0.42;
          lowerDeflectionSum += groundEffect * 0.14;
        } else if (nearX && nearZ && targetMeshes.length > 0) {
          origin.set(x, yMax + 1.4, curZ);
          dir.set(0, -1, 0);
          raycaster.set(origin, dir);
          raycaster.far = yMax + 2.0;
          const topHits = raycaster.intersectObjects(targetMeshes, false);

          if (topHits.length > 0) {
            const topHit = topHits[0];
            const surfaceY = topHit.point.y;
            const clearance = 0.08 + ty * 0.05;

            if (curY < surfaceY + clearance) {
              interactedWithBody = true;
              const liftDelta = surfaceY + clearance - curY;
              curY += liftDelta * 0.84;

              if (topHit.face) {
                normalMat.getNormalMatrix(topHit.object.matrixWorld);
                hitNormal.copy(topHit.face.normal).applyMatrix3(normalMat).normalize();
                vy = vy * 0.4 + Math.max(0, hitNormal.y) * 0.14;
                vz = vz * 0.55 + hitNormal.z * 0.24;
              }

              const heightGain = Math.max(0, surfaceY - seedY * 0.55);
              speedRatio = Math.min(
                1.65,
                1.16 + heightGain * 0.44 + (topHit.face ? Math.max(0, hitNormal.y) * 0.18 : 0.12)
              );
              thermVal = Math.max(thermVal, 0.52 + Math.min(0.45, heightGain * 0.4));
              upperDeflectionSum += Math.max(0, liftDelta);
            } else if (curY < surfaceY + 0.55) {
              const prox = 1 - (curY - surfaceY) / 0.55;
              speedRatio = 1.0 + prox * 0.42;
              thermVal = Math.max(thermVal, 0.24 + prox * 0.35);
              vy += prox * 0.04;
            }
          }
        }

        // Rear wake zone (x > xMax): turbulent low-velocity Blue swirling vortices + hot thermal wake
        if (x > xMax - 0.08) {
          const wakeDist = x - xMax;
          const inWakeCorridor =
            Math.abs(curZ - center.z) <= halfZ * 1.18 && curY <= yMax * 1.18;

          if (interactedWithBody || (hasFrontalHit && inWakeCorridor)) {
            wakeIntensity = Math.min(1, wakeIntensity + 0.2);
            const decay = Math.exp(-wakeDist * 0.22);
            const sideSign = curZ >= center.z ? 1 : -1;
            const swirlPhase = wakeDist * 2.6 + cz * 0.75 + ty * 0.95;
            const vortexRadius = (0.16 + 0.22 * (1 - decay)) * wakeIntensity;

            vy = vy * 0.72 + Math.cos(swirlPhase) * vortexRadius * 0.46 + (isUnderbodyVenturiStream ? 0.08 * decay : -0.04 * decay);
            vz = vz * 0.75 + Math.sin(swirlPhase) * sideSign * vortexRadius * 0.52;

            speedRatio = Math.max(
              0.14,
              0.22 + (1 - decay) * 0.54 - (ty <= 1 ? 0.1 * decay : 0)
            );
            thermVal = Math.max(thermVal, 0.2 + 0.56 * decay);
            lowerDeflectionSum += decay * 0.09;
          } else {
            vy *= 0.86;
            vz *= 0.86;
            const yawRad = (yawDeg * Math.PI) / 180;
            vz += Math.sin(yawRad) * 0.015;
          }
        } else {
          vy = vy * 0.82 + (seedY - curY) * 0.035;
          vz = vz * 0.84 + (seedZ - curZ) * 0.025;
        }

        curY = Math.max(0.05, Math.min(3.4, curY + vy * 0.48));
        curZ = Math.max(-2.75, Math.min(2.75, curZ + vz * 0.48));

        pts.push(new THREE.Vector3(x, curY, curZ));
        spds.push(speedRatio);
        therms.push(thermVal);
      }

      buildRibbonMesh(
        pts,
        spds,
        therms,
        interactedWithBody ? 0.024 : 0.016,
        ribbonMat,
        (ty * 0.27 + cz * 0.19) % 1.0,
        interactedWithBody || hasFrontalHit,
        false
      );
    }
  }

  // 2. Dedicated Counter-Rotating Spiraling 3D Wingtip & Rear-Diffuser Helical Vortices!
  if (hasWingedVortices3D(preset)) {
    const vortexOrigins: Array<{ y: number; z: number; sign: number; radius: number; isDiffuser: boolean }> = [
      // Left & Right Rear Wingtip Vortices
      { y: yMax * 0.88, z: center.z - halfZ * 0.92, sign: -1, radius: 0.24, isDiffuser: false },
      { y: yMax * 0.88, z: center.z + halfZ * 0.92, sign: 1, radius: 0.24, isDiffuser: false },
      // Left & Right Rear-Diffuser Ground Effect Vortices
      { y: Math.max(0.16, yMax * 0.22), z: center.z - halfZ * 0.62, sign: 1, radius: 0.18 + groundEffect * 0.1, isDiffuser: true },
      { y: Math.max(0.16, yMax * 0.22), z: center.z + halfZ * 0.62, sign: -1, radius: 0.18 + groundEffect * 0.1, isDiffuser: true },
    ];

    const vSegs = 56;
    const vStartX = xMax - 0.18;
    const vLen = xEnd - vStartX;

    vortexOrigins.forEach((vo, vIdx) => {
      // Twin intertwined helical strands per vortex core for unmistakably spiraling 3D trails
      for (let strand = 0; strand < 2; strand++) {
        const pts: THREE.Vector3[] = [];
        const spds: number[] = [];
        const therms: number[] = [];
        const strandPhase = strand * Math.PI;

        for (let s = 0; s <= vSegs; s++) {
          const u = s / vSegs;
          const x = vStartX + u * vLen;
          const expand = 0.28 + u * 1.15;
          const r = vo.radius * expand;
          const theta = u * Math.PI * 6.5 * vo.sign + strandPhase;

          // Diffuser vortices sweep slightly upward behind the diffuser ramp
          const coreY = Math.max(
            0.14,
            vo.y + (vo.isDiffuser ? u * 0.34 : -u * 0.08) + Math.sin(theta) * r * 0.85
          );
          const coreZ = vo.z + vo.sign * u * 0.18 + Math.cos(theta) * r;

          pts.push(new THREE.Vector3(x, coreY, coreZ));
          // Low-velocity swirling blue-cyan core with pulsing cyan outer shell
          spds.push(vo.isDiffuser ? 0.26 + (1 - u) * 0.32 : 0.22 + (1 - u) * 0.42);
          therms.push(0.58 * (1 - u * 0.65));
        }

        buildRibbonMesh(
          pts,
          spds,
          therms,
          0.022,
          vortexMat,
          (vIdx * 0.23 + strand * 0.5) % 1.0,
          true,
          true
        );
      }
    });
  }

  const frontalHitRatio = totalStreams > 0 ? hitStreams / totalStreams : 0.25;
  const pitchRad = (pitchDeg * Math.PI) / 180;
  const yawRad = (yawDeg * Math.PI) / 180;
  const frontalAreaM2 = Math.max(0.45, Number((size.y * size.z * 1.15).toFixed(2)));
  const estimatedCd = Math.max(
    0.08,
    Math.min(
      1.35,
      0.22 +
        frontalHitRatio * 0.65 +
        Math.sin(pitchRad) * Math.sin(pitchRad) * 0.85 +
        Math.sin(yawRad) * Math.sin(yawRad) * 0.55
    )
  );
  const estimatedCl = Math.max(
    -2.6,
    Math.min(
      2.2,
      (upperDeflectionSum - lowerDeflectionSum * 4.5) * 0.03 + Math.sin(2 * pitchRad) * 1.15
    )
  );

  return {
    group,
    ribbons,
    frontalHitRatio,
    estimatedCl,
    estimatedCd,
    frontalAreaM2,
  };
}

export const WindTunnel3D: React.FC<WindTunnel3DProps> = ({
  windSpeedMs,
  onWindSpeedChange,
  ambientTempC,
  onAmbientTempChange,
  rideHeightMm,
  onRideHeightChange,
  latest2DContour,
  latest2DLabel,
  extrudeSignal,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Default to Mobil F1 + Surface Pressure Heatmap ON so Pressure & Ground Effect are immediately vivid!
  const [activePreset, setActivePreset] = useState<Preset3DId | 'extruded2d' | 'uploaded'>('f1');
  const [modelLabel, setModelLabel] = useState<string>('Mobil F1 (Ground Effect)');
  const [pitchDeg, setPitchDeg] = useState<number>(0);
  const [yawDeg, setYawDeg] = useState<number>(0);
  const [surfaceMapMode, setSurfaceMapMode] = useState<SurfaceMapMode3D>('pressure');
  const [legendOverride, setLegendOverride] = useState<CfdLegendMode | null>(null);
  const [isRunning, setIsRunning] = useState<boolean>(true);
  const [isLoadingModel, setIsLoadingModel] = useState<boolean>(false);
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);

  const initialRho = computeAirDensityKgM3(ambientTempC);
  const initialNu = computeKinematicViscosity(ambientTempC);
  const [telemetry, setTelemetry] = useState<CfdTelemetry>({
    windSpeedMs,
    windSpeedKmh: Math.round(windSpeedMs * 3.6),
    cd: 0.76,
    cl: -2.45,
    dragForceN: Math.round(0.5 * initialRho * windSpeedMs * windSpeedMs * 1.65 * 0.76),
    liftForceN: Math.round(0.5 * initialRho * windSpeedMs * windSpeedMs * 1.65 * -2.45),
    reynolds: (windSpeedMs * 5.2) / initialNu,
    frontalAreaM2: 1.65,
    isDownforce: true,
    flowRegime: 'Ground Effect Venturi · Downforce Maksimal',
    airDensityKgM3: Number(initialRho.toFixed(3)),
    ambientTempC,
    maxSurfaceTempC: Number(computeMaxSurfaceTempC(ambientTempC, windSpeedMs, 1.05).toFixed(1)),
    groundEffectBoostPct: 51,
    minUnderbodyCp: -1.46,
    stagnationPressureKpa: Number(((0.5 * initialRho * windSpeedMs * windSpeedMs) / 1000).toFixed(2)),
  });

  // Persistent Three.js scene controller refs
  const sceneCtxRef = useRef<{
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    controls: OrbitControls;
    modelHolder: THREE.Group;
    streamlineHolder: THREE.Group;
    suctionMesh: THREE.Mesh;
    suctionMat: THREE.MeshBasicMaterial;
    roadBeltTex: THREE.CanvasTexture;
    streakMesh: THREE.InstancedMesh;
    streakParticles: StreakParticle[];
    activeModel: THREE.Group | null;
    ribbons: RibbonMeta[];
    intakeFrameMat: THREE.MeshStandardMaterial;
    rebuildModel: (source: ModelSource3D) => void;
    rebuildStreamlinesAndTelemetry: () => void;
    resetCamera: () => void;
  } | null>(null);

  const windSpeedRef = useRef(windSpeedMs);
  const ambientTempRef = useRef(ambientTempC);
  const rideHeightRef = useRef(rideHeightMm);
  const pitchRef = useRef(pitchDeg);
  const yawRef = useRef(yawDeg);
  const surfaceModeRef = useRef<SurfaceMapMode3D>(surfaceMapMode);
  const isRunningRef = useRef(isRunning);
  const presetRef = useRef<Preset3DId | 'extruded2d' | 'uploaded'>(activePreset);
  const lastAeroMetricsRef = useRef({
    cd: 0.76,
    cl: -2.45,
    frontalAreaM2: 1.65,
    charLenM: 5.2,
    groundEffect: 0.75,
  });

  const recomputeTelemetryOnly = useCallback((v: number, tempC: number) => {
    const m = lastAeroMetricsRef.current;
    const rho = computeAirDensityKgM3(tempC);
    const nu = computeKinematicViscosity(tempC);
    const q = 0.5 * rho * v * v;
    const dragForceN = Math.round(q * m.frontalAreaM2 * m.cd);
    const liftForceN = Math.round(q * m.frontalAreaM2 * m.cl);
    const stagFactor = presetRef.current === 'rocket' ? 1.28 : 0.86 + m.cd * 0.35;
    const maxSurfTemp = computeMaxSurfaceTempC(tempC, v, stagFactor);
    const boostPct = Math.round(m.groundEffect * 68);

    setTelemetry({
      windSpeedMs: v,
      windSpeedKmh: Math.round(v * 3.6),
      cd: Number(m.cd.toFixed(3)),
      cl: Number(m.cl.toFixed(3)),
      dragForceN,
      liftForceN,
      reynolds: (v * m.charLenM) / nu,
      frontalAreaM2: m.frontalAreaM2,
      isDownforce: liftForceN < -10,
      flowRegime:
        m.groundEffect > 0.4 && liftForceN < -80
          ? `Ground Effect Venturi (+${boostPct}% Downforce)`
          : m.cd > 0.65
          ? 'Wake Turbulen 3D · Vorteks Sayap Aktif'
          : liftForceN < -80
          ? 'Downforce Aerodinamis Aktif'
          : 'Aliran 3D Halus · Akselerasi Atap',
      airDensityKgM3: Number(rho.toFixed(3)),
      ambientTempC: tempC,
      maxSurfaceTempC: Number(maxSurfTemp.toFixed(1)),
      groundEffectBoostPct: boostPct,
      minUnderbodyCp: Number((-0.45 - m.groundEffect * 1.35).toFixed(2)),
      stagnationPressureKpa: Number((q / 1000).toFixed(2)),
    });
  }, []);

  useEffect(() => {
    windSpeedRef.current = windSpeedMs;
    ambientTempRef.current = ambientTempC;
    recomputeTelemetryOnly(windSpeedMs, ambientTempC);
    // Refresh thermal shading live if Thermal mode is active
    if (surfaceModeRef.current === 'thermal' && sceneCtxRef.current?.activeModel) {
      applySurfaceCfdMap(sceneCtxRef.current.activeModel, 'thermal', {
        windSpeedMs,
        ambientTempC,
        groundEffectIntensity: computeGroundEffectIntensity3D(
          presetRef.current,
          rideHeightRef.current
        ),
        isGroundVehicle: isVehiclePreset3D(presetRef.current),
      });
    }
  }, [windSpeedMs, ambientTempC, recomputeTelemetryOnly]);

  useEffect(() => {
    isRunningRef.current = isRunning;
  }, [isRunning]);

  // Mount persistent Three.js WebGL 3D Wind Tunnel scene once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
      alpha: false,
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x060a14);
    scene.fog = new THREE.FogExp2(0x060a14, 0.038);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envRT = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    pmremGenerator.dispose();

    const width = Math.max(320, container.clientWidth);
    const height = Math.max(260, container.clientHeight);
    renderer.setSize(width, height, false);

    const camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 80);
    camera.position.set(-4.35, 2.35, 4.95);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0.35, 0.65, 0);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.minDistance = 2.4;
    controls.maxDistance = 13.5;
    controls.maxPolarAngle = Math.PI * 0.488;
    controls.update();

    // 3-Point Studio Lighting Rig
    const hemiLight = new THREE.HemisphereLight(0x93c5fd, 0x0f172a, 0.98);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff5e4, 2.15);
    keyLight.position.set(-4.5, 8.5, 5.5);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 22;
    keyLight.shadow.camera.left = -5;
    keyLight.shadow.camera.right = 5;
    keyLight.shadow.camera.top = 5;
    keyLight.shadow.camera.bottom = -5;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.1);
    rimLight.position.set(6.5, 4.0, -5.0);
    scene.add(rimLight);

    // Wind Tunnel Floor Deck + Animated Rolling-Road Conveyor Belt Texture
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x0b1222,
      roughness: 0.72,
      metalness: 0.28,
    });
    const floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(24, 12), floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.y = -0.02;
    floorMesh.receiveShadow = true;
    scene.add(floorMesh);

    const roadCanvas = document.createElement('canvas');
    roadCanvas.width = 256;
    roadCanvas.height = 128;
    const rCtx = roadCanvas.getContext('2d');
    if (rCtx) {
      rCtx.fillStyle = '#0F172A';
      rCtx.fillRect(0, 0, 256, 128);
      rCtx.strokeStyle = 'rgba(56, 189, 248, 0.24)';
      rCtx.lineWidth = 2;
      rCtx.beginPath();
      rCtx.moveTo(0, 8);
      rCtx.lineTo(256, 8);
      rCtx.moveTo(0, 120);
      rCtx.lineTo(256, 120);
      rCtx.stroke();

      rCtx.fillStyle = 'rgba(148, 163, 184, 0.26)';
      for (let x = 0; x < 256; x += 64) {
        rCtx.fillRect(x + 8, 61, 26, 5);
        rCtx.fillRect(x + 36, 28, 12, 2);
        rCtx.fillRect(x + 36, 98, 12, 2);
      }
    }
    const roadBeltTex = new THREE.CanvasTexture(roadCanvas);
    roadBeltTex.colorSpace = THREE.SRGBColorSpace;
    roadBeltTex.wrapS = THREE.RepeatWrapping;
    roadBeltTex.wrapT = THREE.ClampToEdgeWrapping;
    roadBeltTex.repeat.set(5, 1);
    roadBeltTex.anisotropy = renderer.capabilities.getMaxAnisotropy();

    const roadBeltMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(11.5, 3.2),
      new THREE.MeshStandardMaterial({
        map: roadBeltTex,
        roughness: 0.65,
        metalness: 0.2,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    );
    roadBeltMesh.rotation.x = -Math.PI / 2;
    roadBeltMesh.position.set(0.45, -0.002, 0);
    roadBeltMesh.receiveShadow = true;
    scene.add(roadBeltMesh);

    const gridHelper = new THREE.GridHelper(16, 32, 0x1e3a8a, 0x172554);
    gridHelper.position.set(0.5, -0.012, 0);
    scene.add(gridHelper);

    // Glowing Ground Effect Underbody Venturi Suction Field directly between chassis floor & road!
    const suctionCanvas = document.createElement('canvas');
    suctionCanvas.width = 256;
    suctionCanvas.height = 128;
    const sCtx = suctionCanvas.getContext('2d');
    if (sCtx) {
      const grad = sCtx.createRadialGradient(136, 64, 14, 132, 64, 118);
      grad.addColorStop(0, 'rgba(99, 102, 241, 0.95)'); // Deep violet-blue Venturi core
      grad.addColorStop(0.35, 'rgba(37, 99, 235, 0.9)'); // Vivid electric blue suction
      grad.addColorStop(0.7, 'rgba(6, 182, 212, 0.52)'); // Bright cyan diffuser edges
      grad.addColorStop(1, 'rgba(6, 182, 212, 0)');
      sCtx.fillStyle = grad;
      sCtx.fillRect(0, 0, 256, 128);
    }
    const suctionTex = new THREE.CanvasTexture(suctionCanvas);
    suctionTex.colorSpace = THREE.SRGBColorSpace;
    const suctionMat = new THREE.MeshBasicMaterial({
      map: suctionTex,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const suctionMesh = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 2.2), suctionMat);
    suctionMesh.rotation.x = -Math.PI / 2;
    suctionMesh.position.set(0.18, 0.012, 0);
    scene.add(suctionMesh);

    // Glowing Wind-Intake Duct Frame (-X) + Exhaust Frame (+X)
    const intakeFrameMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 1.1,
      roughness: 0.25,
      metalness: 0.5,
    });
    const ductFrameDark = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.55,
      metalness: 0.65,
    });

    const buildTunnelFrame = (xPos: number, glowing: boolean) => {
      const fGroup = new THREE.Group();
      const mat = glowing ? intakeFrameMat : ductFrameDark;
      const w = 5.8;
      const h = 3.5;
      const thick = 0.08;

      const topBar = new THREE.Mesh(new THREE.BoxGeometry(0.14, thick, w), mat);
      topBar.position.set(xPos, h, 0);
      fGroup.add(topBar);

      const botBar = new THREE.Mesh(new THREE.BoxGeometry(0.14, thick, w), mat);
      botBar.position.set(xPos, 0.04, 0);
      fGroup.add(botBar);

      [-w / 2, w / 2].forEach((z) => {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, h, thick), mat);
        post.position.set(xPos, h / 2, z);
        fGroup.add(post);
      });

      if (glowing) {
        const louverMat = new THREE.MeshBasicMaterial({
          color: 0x38bdf8,
          transparent: true,
          opacity: 0.2,
        });
        for (let ly = 0.55; ly < h - 0.2; ly += 0.55) {
          const bar = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.015, w - 0.2), louverMat);
          bar.position.set(xPos, ly, 0);
          fGroup.add(bar);
        }
      }
      scene.add(fGroup);
    };

    buildTunnelFrame(-4.65, true);
    buildTunnelFrame(5.6, false);

    const railMat = new THREE.MeshBasicMaterial({
      color: 0x334155,
      transparent: true,
      opacity: 0.35,
    });
    [-2.9, 2.9].forEach((z) => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(10.25, 0.03, 0.03), railMat);
      rail.position.set(0.475, 3.5, z);
      scene.add(rail);
    });

    const modelHolder = new THREE.Group();
    scene.add(modelHolder);

    const streamlineHolder = new THREE.Group();
    scene.add(streamlineHolder);

    // InstancedMesh of 240 Fast-Moving Luminous Airflow Streak Darts traveling along the 3D streamlines!
    const STREAK_COUNT = 240;
    const streakGeo = new THREE.BoxGeometry(0.28, 0.022, 0.022);
    const streakMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const streakMesh = new THREE.InstancedMesh(streakGeo, streakMat, STREAK_COUNT);
    streakMesh.frustumCulled = false;
    scene.add(streakMesh);

    const streakParticles: StreakParticle[] = [];
    for (let i = 0; i < STREAK_COUNT; i++) {
      streakParticles.push({
        ribbonIdx: i,
        t: (i * 0.173) % 1.0,
        speedMul: 0.85 + (i % 7) * 0.055,
      });
    }

    const clearStreamlines = () => {
      while (streamlineHolder.children.length > 0) {
        const child = streamlineHolder.children[0];
        streamlineHolder.remove(child);
        disposeObject3D(child);
      }
      if (sceneCtxRef.current) {
        sceneCtxRef.current.ribbons = [];
      }
    };

    const rebuildStreamlinesAndTelemetry = () => {
      const ctx = sceneCtxRef.current;
      if (!ctx || !ctx.activeModel) return;

      const isVeh = isVehiclePreset3D(presetRef.current);
      const groundEffect = computeGroundEffectIntensity3D(presetRef.current, rideHeightRef.current);

      const pRad = (-pitchRef.current * Math.PI) / 180;
      const yRad = (yawRef.current * Math.PI) / 180;
      modelHolder.rotation.set(0, yRad, pRad);
      modelHolder.position.set(0, 0, 0);
      modelHolder.updateMatrixWorld(true);

      // Grounding + Interactive Ride Height clearance for vehicle presets (15mm = low Venturi floor, 120mm = lifted)
      const rideLiftWorld = isVeh ? ((rideHeightRef.current - 15) / 105) * 0.24 : 0.02;
      const box = new THREE.Box3().setFromObject(modelHolder);
      if (!box.isEmpty()) {
        modelHolder.position.y = -box.min.y + 0.008 + rideLiftWorld;
        modelHolder.updateMatrixWorld(true);
      }
      const finalBox = new THREE.Box3().setFromObject(modelHolder);

      // Scale and glow the Underbody Venturi Ground Effect Suction Mesh directly beneath the vehicle!
      if (isVeh && surfaceModeRef.current !== 'thermal') {
        const bSize = new THREE.Vector3();
        finalBox.getSize(bSize);
        ctx.suctionMesh.visible = true;
        ctx.suctionMesh.scale.set(
          Math.max(0.75, (bSize.x * 1.15) / 4.2),
          Math.max(0.75, (bSize.z * 1.3) / 2.2),
          1
        );
        ctx.suctionMesh.position.set(finalBox.min.x + bSize.x * 0.56, 0.014, 0);
        ctx.suctionMat.opacity = Math.min(0.95, 0.22 + groundEffect * 0.78);
      } else {
        ctx.suctionMesh.visible = false;
      }

      // Apply Pressure (Cp/kPa), Thermal, or Studio surface shading
      applySurfaceCfdMap(ctx.activeModel, surfaceModeRef.current, {
        windDirWorld: new THREE.Vector3(1, 0, 0),
        windSpeedMs: windSpeedRef.current,
        ambientTempC: ambientTempRef.current,
        groundEffectIntensity: groundEffect,
        isGroundVehicle: isVeh,
      });

      const targetMeshes: THREE.Mesh[] = [];
      ctx.activeModel.traverse((c) => {
        if ((c as THREE.Mesh).isMesh) {
          targetMeshes.push(c as THREE.Mesh);
        }
      });

      clearStreamlines();
      const built = buildRaycastStreamlineAndVortexRibbons(
        targetMeshes,
        finalBox,
        pitchRef.current,
        yawRef.current,
        presetRef.current,
        groundEffect
      );
      streamlineHolder.add(built.group);
      ctx.ribbons = built.ribbons;

      // Distribute instanced aerodynamic streak darts across all active ribbons & vortices
      const rCount = Math.max(1, built.ribbons.length);
      for (let i = 0; i < ctx.streakParticles.length; i++) {
        ctx.streakParticles[i].ribbonIdx = i % rCount;
      }

      const presetMeta =
        presetRef.current !== 'extruded2d' && presetRef.current !== 'uploaded'
          ? PRESET_3D_LIST.find((p) => p.id === presetRef.current)
          : null;

      const pitchPenalty = Math.sin(pRad) * Math.sin(pRad) * 0.95;
      const yawPenalty = Math.sin(yRad) * Math.sin(yRad) * 0.55;
      const cd = presetMeta
        ? Math.max(
            0.05,
            presetMeta.baseCd * 0.65 + built.estimatedCd * 0.35 + pitchPenalty + yawPenalty + groundEffect * 0.04
          )
        : built.estimatedCd;
      const groundEffectClDelta = isVeh
        ? -groundEffect * (presetRef.current === 'f1' ? 1.25 : 0.68)
        : 0;
      const cl = presetMeta
        ? Math.max(-3.4, Math.min(2.4, presetMeta.baseCl + Math.sin(2 * -pRad) * 1.15 + groundEffectClDelta))
        : built.estimatedCl;
      const charLenM = presetMeta?.characteristicLengthM ?? 4.2;

      lastAeroMetricsRef.current = {
        cd,
        cl,
        frontalAreaM2: built.frontalAreaM2,
        charLenM,
        groundEffect,
      };

      recomputeTelemetryOnly(windSpeedRef.current, ambientTempRef.current);
    };

    const rebuildModel = (source: ModelSource3D) => {
      const ctx = sceneCtxRef.current;
      if (!ctx) return;

      if (ctx.activeModel) {
        modelHolder.remove(ctx.activeModel);
        disposeObject3D(ctx.activeModel);
        ctx.activeModel = null;
      }

      let nextModel: THREE.Group;
      if (source.kind === 'preset') {
        presetRef.current = source.presetId;
        nextModel = buildPreset3DModel(source.presetId);
      } else if (source.kind === 'extruded2d') {
        presetRef.current = 'extruded2d';
        nextModel = buildExtruded2DModel(source.contour);
      } else {
        presetRef.current = 'uploaded';
        nextModel = source.group;
      }

      ctx.activeModel = nextModel;
      modelHolder.add(nextModel);
      rebuildStreamlinesAndTelemetry();
    };

    const resetCamera = () => {
      camera.position.set(-4.35, 2.35, 4.95);
      controls.target.set(0.35, 0.65, 0);
      controls.update();
    };

    sceneCtxRef.current = {
      scene,
      camera,
      controls,
      modelHolder,
      streamlineHolder,
      suctionMesh,
      suctionMat,
      roadBeltTex,
      streakMesh,
      streakParticles,
      activeModel: null,
      ribbons: [],
      intakeFrameMat,
      rebuildModel,
      rebuildStreamlinesAndTelemetry,
      resetCamera,
    };

    if (extrudeSignal && extrudeSignal.contour.length >= 3) {
      setActivePreset('extruded2d');
      setModelLabel(`Extrude 3D: ${extrudeSignal.label}`);
      rebuildModel({
        kind: 'extruded2d',
        contour: extrudeSignal.contour,
        label: extrudeSignal.label,
        nonce: extrudeSignal.nonce,
      });
    } else {
      rebuildModel({ kind: 'preset', presetId: 'f1', label: 'Mobil F1 (Ground Effect)' });
    }

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const handleResize = () => {
      if (!container) return;
      const w = Math.max(320, container.clientWidth);
      const h = Math.max(260, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    const ro = new ResizeObserver(handleResize);
    ro.observe(container);

    let frameId = 0;
    let disposed = false;
    let lastTime = performance.now();
    let flowPhase = 0;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.004, (now - lastTime) / 1000));
      lastTime = now;

      controls.update();

      if (isRunningRef.current && sceneCtxRef.current) {
        const ctx = sceneCtxRef.current;
        const speedMs = windSpeedRef.current;
        const speedNorm = 0.35 + (speedMs / 100) * 2.65;
        flowPhase += dt * speedNorm * 2.15;

        // 1. Scroll moving rolling-road conveyor belt under vehicle proportional to windSpeedMs!
        ctx.roadBeltTex.offset.x = (ctx.roadBeltTex.offset.x - dt * speedNorm * 1.4) % 1;

        // 2. Pulse glowing Venturi underbody suction subtly with flow velocity
        if (ctx.suctionMesh.visible) {
          const ge = lastAeroMetricsRef.current.groundEffect;
          const pulse = 0.92 + 0.08 * Math.sin(flowPhase * 3.2);
          ctx.suctionMat.opacity = Math.min(0.95, (0.24 + ge * 0.74) * pulse);
        }

        const ribbons = ctx.ribbons;
        const isThermalMode = surfaceModeRef.current === 'thermal';
        const heatFactor = Math.min(1, 0.25 + Math.pow(speedMs / 100, 1.45) * 0.85);

        // 3. Animate high-contrast glowing flowing dashed pulses racing along every 3D ribbon & vortex!
        for (let rIdx = 0; rIdx < ribbons.length; rIdx++) {
          const rb = ribbons[rIdx];
          const colAttr = rb.mesh.geometry.attributes.color as THREE.BufferAttribute;
          const arr = colAttr.array as Float32Array;
          const segs = rb.segments;
          const baseNorm = rb.baseSpeedNorm;
          const baseTherm = rb.baseThermalNorm;
          const ph = flowPhase + rb.phaseOffset * 6.2831;
          const freq = rb.isVortexRibbon ? 28.0 : 24.0;
          const waveSpeed = rb.isVortexRibbon ? 4.4 : 5.2;

          for (let s = 0; s < segs; s++) {
            const u = s / (segs - 1);
            // Sharp luminous dash packet traveling along +X so flow motion is unmistakable!
            const rawSin = 0.5 + 0.5 * Math.sin(u * freq - ph * waveSpeed);
            const dashPulse = 0.22 + 1.05 * Math.pow(rawSin, 2.4);

            const rgb = isThermalMode
              ? sampleCfdThermalRgb(Math.min(1, baseTherm[s] * heatFactor + 0.06))
              : sampleCfdVelocityRgb(baseNorm[s]);

            const cr = Math.min(1, (rgb.r / 255) * dashPulse);
            const cg = Math.min(1, (rgb.g / 255) * dashPulse);
            const cb = Math.min(1, (rgb.b / 255) * dashPulse);

            const v0 = s * 6;
            arr[v0] = cr;
            arr[v0 + 1] = cg;
            arr[v0 + 2] = cb;
            arr[v0 + 3] = cr;
            arr[v0 + 4] = cg;
            arr[v0 + 5] = cb;
          }
          colAttr.needsUpdate = true;
        }

        // 4. Advance 240 Fast-Moving Luminous 3D Particle Streak Darts along exact raycasted trajectories!
        if (ribbons.length > 0) {
          const particles = ctx.streakParticles;
          for (let i = 0; i < particles.length; i++) {
            const sp = particles[i];
            const rb = ribbons[sp.ribbonIdx % ribbons.length];
            const maxIdx = rb.points.length - 1;
            if (maxIdx < 1) continue;

            const exactIdx = sp.t * maxIdx;
            const i0 = Math.min(maxIdx - 1, Math.floor(exactIdx));
            const frac = exactIdx - i0;
            const localSpd = 0.35 + rb.baseSpeedNorm[i0] * 1.35;

            sp.t += dt * speedNorm * 0.42 * localSpd * sp.speedMul;
            if (sp.t >= 0.995) {
              sp.t = sp.t % 1.0;
            }

            const pIdx = Math.min(maxIdx - 1, Math.floor(sp.t * maxIdx));
            const pFrac = sp.t * maxIdx - pIdx;
            _posA.copy(rb.points[pIdx]).lerp(rb.points[pIdx + 1], pFrac);
            _posB.copy(rb.points[Math.min(maxIdx, pIdx + 1)]);
            _dir.subVectors(_posB, rb.points[pIdx]);
            if (_dir.lengthSq() < 1e-6) _dir.set(1, 0, 0);
            else _dir.normalize();

            _quat.setFromUnitVectors(_upX, _dir);
            const streakLen = 0.65 + rb.baseSpeedNorm[pIdx] * 1.15;
            _scale.set(streakLen, 1, 1);
            _mat4.compose(_posA, _quat, _scale);
            ctx.streakMesh.setMatrixAt(i, _mat4);

            const rgb = isThermalMode
              ? sampleCfdThermalRgb(Math.min(1, rb.baseThermalNorm[pIdx] * heatFactor + 0.12))
              : sampleCfdVelocityRgb(Math.min(1, rb.baseSpeedNorm[pIdx] + 0.08));
            _col.setRGB(rgb.r / 255, rgb.g / 255, rgb.b / 255);
            ctx.streakMesh.setColorAt(i, _col);
          }
          ctx.streakMesh.instanceMatrix.needsUpdate = true;
          if (ctx.streakMesh.instanceColor) {
            ctx.streakMesh.instanceColor.needsUpdate = true;
          }
        }

        ctx.intakeFrameMat.emissiveIntensity = 0.75 + (speedMs / 100) * 0.95;
      }

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = window.requestAnimationFrame(tick);
      }
    };

    frameId = window.requestAnimationFrame(tick);

    return () => {
      disposed = true;
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      ro.disconnect();
      controls.dispose();
      clearStreamlines();
      if (sceneCtxRef.current?.activeModel) {
        disposeObject3D(sceneCtxRef.current.activeModel);
      }
      streakGeo.dispose();
      streakMat.dispose();
      roadBeltTex.dispose();
      suctionTex.dispose();
      suctionMat.dispose();
      envRT.dispose();
      renderer.dispose();
      sceneCtxRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // React to incoming 1-click Extrude from 2D mode while 3D is mounted
  useEffect(() => {
    if (!extrudeSignal || extrudeSignal.contour.length < 3 || !sceneCtxRef.current) return;
    setActivePreset('extruded2d');
    setModelLabel(`Extrude 3D: ${extrudeSignal.label}`);
    setUploadNotice(`Bentuk 2D "${extrudeSignal.label}" berhasil di-extrude ke mesh 3D solid.`);
    sceneCtxRef.current.rebuildModel({
      kind: 'extruded2d',
      contour: extrudeSignal.contour,
      label: extrudeSignal.label,
      nonce: extrudeSignal.nonce,
    });
  }, [extrudeSignal]);

  // Recompute raycasted 3D streamlines, Ground Effect suction, and Surface Map on changes
  useEffect(() => {
    pitchRef.current = pitchDeg;
    yawRef.current = yawDeg;
    rideHeightRef.current = rideHeightMm;
    surfaceModeRef.current = surfaceMapMode;
    sceneCtxRef.current?.rebuildStreamlinesAndTelemetry();
  }, [pitchDeg, yawDeg, rideHeightMm, surfaceMapMode]);

  const handleSelectPreset3D = useCallback((presetId: Preset3DId) => {
    const meta = PRESET_3D_LIST.find((p) => p.id === presetId);
    const label = meta?.label ?? presetId;
    setActivePreset(presetId);
    setModelLabel(label);
    setPitchDeg(0);
    setYawDeg(0);
    setUploadNotice(null);
    sceneCtxRef.current?.rebuildModel({ kind: 'preset', presetId, label });
  }, []);

  const handleExtrudeLatest2D = useCallback(() => {
    if (!latest2DContour || latest2DContour.length < 3) {
      setUploadNotice('Belum ada bentuk 2D yang aktif. Gambar atau pilih objek di 2D Mode dahulu.');
      return;
    }
    setActivePreset('extruded2d');
    setModelLabel(`Extrude 3D: ${latest2DLabel}`);
    setPitchDeg(0);
    setYawDeg(0);
    setUploadNotice(`Berhasil meng-extrude bentuk 2D "${latest2DLabel}" ke dalam terowongan 3D.`);
    sceneCtxRef.current?.rebuildModel({
      kind: 'extruded2d',
      contour: latest2DContour,
      label: latest2DLabel,
      nonce: Date.now(),
    });
  }, [latest2DContour, latest2DLabel]);

  const handleUpload3DModel = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setIsLoadingModel(true);
    setUploadNotice(null);
    try {
      const loadedGroup = await loadUploaded3DModel(file);
      const cleanName = file.name;
      setActivePreset('uploaded');
      setModelLabel(`Model 3D: ${cleanName}`);
      setPitchDeg(0);
      setYawDeg(0);
      setUploadNotice(`Model "${cleanName}" otomatis diskalakan & siap diuji di aliran 3D.`);
      sceneCtxRef.current?.rebuildModel({
        kind: 'uploaded',
        group: loadedGroup,
        label: cleanName,
        nonce: Date.now(),
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal memuat model 3D.';
      setUploadNotice(msg);
    } finally {
      setIsLoadingModel(false);
    }
  }, []);

  const activeLegendMode: CfdLegendMode =
    legendOverride ??
    (surfaceMapMode === 'thermal'
      ? 'thermal'
      : surfaceMapMode === 'pressure'
      ? 'pressure'
      : 'velocity');

  const isGroundVehicle = isVehiclePreset3D(activePreset);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Left 8 Cols: Live Three.js 3D Wind Tunnel + Left Vertical Legend + Live Telemetry */}
        <div className="lg:col-span-8 flex flex-col gap-3 min-w-0">
          {/* 3D WebGL Viewport (zero backdrop-filter over WebGL canvas) */}
          <div className="relative rounded-xl overflow-hidden border border-white/15 bg-[#060A14] h-[420px] sm:h-[490px]">
            <div
              ref={mountRef}
              className="w-full h-full"
              aria-label="Viewport 3D WebGL Wind Tunnel interaktif"
            />

            {/* Left Vertical Dynamic CFD Legend Bar with Quick Scale Toggle */}
            <div className="absolute left-2.5 top-1/2 -translate-y-1/2 z-10 flex flex-col gap-1.5">
              <VelocityLegendBar
                mode={activeLegendMode}
                maxSpeedMs={windSpeedMs * 1.65}
                freestreamMs={windSpeedMs}
                stagnationPressureKpa={telemetry.stagnationPressureKpa}
                ambientTempC={ambientTempC}
                maxSurfaceTempC={telemetry.maxSurfaceTempC}
              />
              <div className="flex rounded-lg bg-[#070B16]/92 border border-white/15 p-0.5 text-[9px] font-mono">
                <button
                  type="button"
                  onClick={() => setLegendOverride('velocity')}
                  className={`flex-1 px-1.5 py-0.5 rounded cursor-pointer transition-colors ${
                    activeLegendMode === 'velocity'
                      ? 'bg-[#2563EB] text-white font-bold'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  m/s
                </button>
                <button
                  type="button"
                  onClick={() => setLegendOverride('pressure')}
                  className={`flex-1 px-1.5 py-0.5 rounded cursor-pointer transition-colors ${
                    activeLegendMode === 'pressure'
                      ? 'bg-blue-600 text-white font-bold'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  kPa
                </button>
                <button
                  type="button"
                  onClick={() => setLegendOverride('thermal')}
                  className={`flex-1 px-1.5 py-0.5 rounded cursor-pointer transition-colors ${
                    activeLegendMode === 'thermal'
                      ? 'bg-orange-500 text-slate-950 font-bold'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  °C
                </button>
              </div>
            </div>

            {/* Top-Right Compact Model & Orbit Hint */}
            <div className="pointer-events-none absolute top-2.5 right-2.5 z-10 rounded-lg bg-[#070B16]/92 border border-white/15 px-3 py-1.5 text-[11px] font-mono text-[#E2E8F0] flex items-center gap-2">
              <span className="font-bold text-[#FBBF24] truncate max-w-[200px]">{modelLabel}</span>
              <span aria-hidden="true" className="text-slate-500">·</span>
              <span className="text-[#94A3B8] hidden sm:inline">Drag: Orbit · Scroll: Zoom</span>
            </div>

            {/* Bottom-Right Ground Effect & Pressure Readout */}
            {isGroundVehicle && (
              <div className="pointer-events-none absolute bottom-2.5 right-2.5 z-10 rounded-lg bg-[#070B16]/92 border border-blue-400/40 px-2.5 py-1 text-[10px] font-mono text-[#93C5FD] flex items-center gap-2 tabular-nums">
                <span>Kolong {rideHeightMm} mm</span>
                <span aria-hidden="true" className="text-slate-500">·</span>
                <span>Venturi Cp {telemetry.minUnderbodyCp.toFixed(2)}</span>
                <span aria-hidden="true" className="text-slate-500">·</span>
                <span className="text-[#38BDF8] font-bold">+{telemetry.groundEffectBoostPct}% Downforce</span>
              </div>
            )}

            {isLoadingModel && (
              <div className="absolute inset-0 z-20 bg-[#060A14]/85 flex items-center justify-center gap-2.5 text-xs font-mono text-[#7DD3FC]">
                <Loader2 className="w-5 h-5 animate-spin" />
                <span>Memuat &amp; menyusun raycast permukaan model 3D...</span>
              </div>
            )}
          </div>

          {uploadNotice && (
            <div className="text-xs font-mono text-[#FDE68A] bg-slate-900/75 border border-amber-400/25 rounded-lg px-3 py-2">
              {uploadNotice}
            </div>
          )}

          {/* Live 7-Metric Aerodynamic + Thermodynamic Telemetry Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2 font-mono tabular-nums">
            <div className="rounded-xl bg-slate-900/70 border border-white/10 p-2.5">
              <div className="text-[10px] text-[#94A3B8]">Wind Speed</div>
              <div className="mt-0.5 text-sm font-bold text-[#38BDF8]">{telemetry.windSpeedMs} m/s</div>
              <div className="text-[10px] text-[#64748B]">{telemetry.windSpeedKmh} km/h</div>
            </div>
            <div className="rounded-xl bg-slate-900/70 border border-white/10 p-2.5">
              <div className="text-[10px] text-[#94A3B8]">Drag (Cd)</div>
              <div className="mt-0.5 text-sm font-bold text-[#F59E0B]">{telemetry.cd.toFixed(3)}</div>
              <div className="text-[10px] text-[#64748B]">A = {telemetry.frontalAreaM2} m²</div>
            </div>
            <div className="rounded-xl bg-slate-900/70 border border-white/10 p-2.5">
              <div className="text-[10px] text-[#94A3B8]">
                {telemetry.isDownforce ? 'Downforce' : 'Lift (FL)'}
              </div>
              <div
                className={`mt-0.5 text-sm font-bold ${
                  telemetry.isDownforce ? 'text-[#22C55E]' : 'text-[#60A5FA]'
                }`}
              >
                {telemetry.liftForceN > 0 ? `+${telemetry.liftForceN}` : telemetry.liftForceN} N
              </div>
              <div className="text-[10px] text-[#64748B]">CL = {telemetry.cl.toFixed(2)}</div>
            </div>
            <div className="rounded-xl bg-slate-900/70 border border-white/10 p-2.5">
              <div className="text-[10px] text-[#94A3B8]">Drag (FD)</div>
              <div className="mt-0.5 text-sm font-bold text-[#FB7185]">
                {telemetry.dragForceN.toLocaleString('id-ID')} N
              </div>
              <div className="text-[10px] text-[#64748B]">q = {telemetry.stagnationPressureKpa} kPa</div>
            </div>
            <div className="rounded-xl bg-slate-900/70 border border-white/10 p-2.5">
              <div className="text-[10px] text-[#94A3B8]">Air Density ρ</div>
              <div className="mt-0.5 text-sm font-bold text-[#A5B4FC]">
                {telemetry.airDensityKgM3.toFixed(3)}
              </div>
              <div className="text-[10px] text-[#64748B]">kg/m³ ({ambientTempC}°C)</div>
            </div>
            <div className="rounded-xl bg-slate-900/70 border border-white/10 p-2.5">
              <div className="text-[10px] text-[#94A3B8]">Max Surf Temp</div>
              <div className="mt-0.5 text-sm font-bold text-[#FDBA74]">
                {telemetry.maxSurfaceTempC.toFixed(1)}°C
              </div>
              <div className="text-[10px] text-[#64748B]">
                +{(telemetry.maxSurfaceTempC - ambientTempC).toFixed(1)}°C stag
              </div>
            </div>
            <div className="rounded-xl bg-slate-900/70 border border-white/10 p-2.5 col-span-2 sm:col-span-1">
              <div className="text-[10px] text-[#94A3B8]">Reynolds</div>
              <div className="mt-0.5 text-sm font-bold text-[#F4F1EA]">
                {(telemetry.reynolds / 1e6).toFixed(2)}×10⁶
              </div>
              <div className="text-[10px] text-[#64748B]">
                P {pitchDeg}° · Y {yawDeg}°
              </div>
            </div>
          </div>
        </div>

        {/* Right 4 Cols: 3D Presets, Surface Heatmap Mode, Ground Effect, Air Temp & Upload */}
        <div className="lg:col-span-4 rounded-xl bg-slate-900/70 border border-white/10 p-4 flex flex-col justify-between gap-3.5">
          <div className="space-y-3.5">
            {/* 5 Preset 3D Models */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs font-semibold text-[#F4F1EA]">
                <span className="inline-flex items-center gap-1.5">
                  <Box className="w-3.5 h-3.5 text-[#F59E0B]" />
                  Preset 3D Kendaraan &amp; Objek
                </span>
                <span className="font-mono text-[10px] text-[#94A3B8]">5 Model</span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {PRESET_3D_LIST.map((preset) => {
                  const active = activePreset === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handleSelectPreset3D(preset.id)}
                      className={`px-2.5 py-1.5 rounded-lg border text-left text-xs font-semibold cursor-pointer transition-colors ${
                        active
                          ? 'bg-[#F59E0B]/22 border-[#F59E0B] text-white'
                          : 'bg-slate-950/65 border-white/10 text-[#CBD5E1] hover:border-white/25 hover:text-white'
                      }`}
                    >
                      <div className="truncate">{preset.shortLabel}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Surface Heatmap Mode Switcher (Pressure Cp ON by default | Thermal | Studio) */}
            <div className="space-y-1.5 pt-2 border-t border-white/10">
              <div className="text-xs font-semibold text-[#F4F1EA] inline-flex items-center gap-1.5">
                <Flame className="w-3.5 h-3.5 text-[#FB7185]" />
                Surface CFD Heatmap
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setSurfaceMapMode('pressure');
                    setLegendOverride(null);
                  }}
                  className={`px-2 py-1.5 rounded-lg border text-[11px] font-bold cursor-pointer transition-colors whitespace-nowrap ${
                    surfaceMapMode === 'pressure'
                      ? 'bg-blue-600/30 border-blue-400 text-blue-100'
                      : 'bg-slate-950/70 border-white/10 text-[#94A3B8] hover:text-white'
                  }`}
                >
                  Pressure (Cp)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSurfaceMapMode('thermal');
                    setLegendOverride(null);
                  }}
                  className={`px-2 py-1.5 rounded-lg border text-[11px] font-bold cursor-pointer transition-colors whitespace-nowrap ${
                    surfaceMapMode === 'thermal'
                      ? 'bg-orange-500/28 border-orange-400 text-orange-100'
                      : 'bg-slate-950/70 border-white/10 text-[#94A3B8] hover:text-white'
                  }`}
                >
                  Suhu / Thermal
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSurfaceMapMode('studio');
                    setLegendOverride(null);
                  }}
                  className={`px-2 py-1.5 rounded-lg border text-[11px] font-bold cursor-pointer transition-colors whitespace-nowrap ${
                    surfaceMapMode === 'studio'
                      ? 'bg-slate-700/60 border-white/40 text-white'
                      : 'bg-slate-950/70 border-white/10 text-[#94A3B8] hover:text-white'
                  }`}
                >
                  Studio PBR
                </button>
              </div>
            </div>

            {/* Custom 3D Input Methods: Extrude from 2D + Upload .glb/.gltf/.obj/.stl */}
            <div className="grid grid-cols-2 gap-1.5 pt-2 border-t border-white/10">
              <button
                type="button"
                onClick={handleExtrudeLatest2D}
                className={`px-2.5 py-2 rounded-lg border text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                  activePreset === 'extruded2d'
                    ? 'bg-[#F59E0B] border-[#FBBF24] text-slate-950'
                    : 'bg-slate-950/80 hover:bg-slate-800 border-amber-400/40 text-[#FDE68A]'
                }`}
              >
                <Layers className="w-3.5 h-3.5 shrink-0" />
                <span>Extrude 2D</span>
              </button>

              <input
                ref={fileInputRef}
                type="file"
                accept=".glb,.gltf,.obj,.stl"
                onChange={handleUpload3DModel}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className={`px-2.5 py-2 rounded-lg border text-[11px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                  activePreset === 'uploaded'
                    ? 'bg-[#2563EB]/30 border-[#38BDF8] text-white'
                    : 'bg-slate-950/80 hover:bg-slate-800 border-white/15 text-[#E2E8F0]'
                }`}
              >
                <Upload className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" />
                <span>Upload 3D</span>
              </button>
            </div>

            {/* Wind Speed, Ground Effect Ride Height, Air Temperature, Pitch & Yaw */}
            <div className="space-y-2.5 pt-2 border-t border-white/10">
              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[#F4F1EA]">
                    <Gauge className="w-3.5 h-3.5 text-[#38BDF8]" />
                    Wind Speed
                  </span>
                  <span className="font-mono font-bold text-[#7DD3FC] tabular-nums">
                    {windSpeedMs} m/s ({Math.round(windSpeedMs * 3.6)} km/h)
                  </span>
                </div>
                <input
                  type="range"
                  aria-label="Kecepatan angin 3D Wind Tunnel"
                  min={5}
                  max={100}
                  step={1}
                  value={windSpeedMs}
                  onChange={(e) => onWindSpeedChange(Number(e.target.value))}
                  className="w-full h-1.5 rounded-lg cursor-pointer accent-[#38BDF8]"
                />
              </div>

              {/* Interactive Ground Effect / Ride Height Control */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[#F4F1EA]">
                    <ArrowDownToLine className="w-3.5 h-3.5 text-[#60A5FA]" />
                    Tinggi Kolong / Ground Effect
                  </span>
                  <span className="font-mono font-bold text-[#93C5FD] tabular-nums">
                    {rideHeightMm} mm
                  </span>
                </div>
                <input
                  type="range"
                  aria-label="Tinggi kolong mobil 3D untuk Ground Effect"
                  min={15}
                  max={120}
                  step={5}
                  value={rideHeightMm}
                  disabled={!isGroundVehicle}
                  onChange={(e) => onRideHeightChange(Number(e.target.value))}
                  className={`w-full h-1.5 rounded-lg accent-[#3B82F6] ${
                    isGroundVehicle ? 'cursor-pointer' : 'opacity-40 cursor-not-allowed'
                  }`}
                />
                <div className="flex justify-between text-[10px] font-mono text-[#64748B]">
                  <span>15 mm (Hisap Max)</span>
                  <span>{isGroundVehicle ? `Venturi +${telemetry.groundEffectBoostPct}%` : 'Pilih Mobil'}</span>
                  <span>120 mm</span>
                </div>
              </div>

              {/* Ambient Air Temperature Slider (-20°C to +60°C) */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[#F4F1EA]">
                    <Thermometer className="w-3.5 h-3.5 text-[#FB923C]" />
                    Suhu Udara (ρ = P/RT)
                  </span>
                  <span className="font-mono font-bold text-[#FDBA74] tabular-nums">
                    {ambientTempC > 0 ? `+${ambientTempC}°C` : `${ambientTempC}°C`} · {telemetry.airDensityKgM3.toFixed(3)}
                  </span>
                </div>
                <input
                  type="range"
                  aria-label="Suhu udara lingkungan 3D"
                  min={-20}
                  max={60}
                  step={1}
                  value={ambientTempC}
                  onChange={(e) => onAmbientTempChange(Number(e.target.value))}
                  className="w-full h-1.5 rounded-lg cursor-pointer accent-[#FB923C]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="inline-flex items-center gap-1 font-semibold text-[#F4F1EA]">
                      <Activity className="w-3 h-3 text-[#F59E0B]" />
                      Pitch
                    </span>
                    <span className="font-mono font-bold text-[#FDE047] tabular-nums">
                      {pitchDeg > 0 ? `+${pitchDeg}°` : `${pitchDeg}°`}
                    </span>
                  </div>
                  <input
                    type="range"
                    aria-label="Pitch model 3D"
                    min={-25}
                    max={25}
                    step={1}
                    value={pitchDeg}
                    onChange={(e) => setPitchDeg(Number(e.target.value))}
                    className="w-full h-1.5 rounded-lg cursor-pointer accent-[#F59E0B]"
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="inline-flex items-center gap-1 font-semibold text-[#F4F1EA]">
                      <Compass className="w-3 h-3 text-[#22C55E]" />
                      Yaw
                    </span>
                    <span className="font-mono font-bold text-[#86EFAC] tabular-nums">
                      {yawDeg > 0 ? `+${yawDeg}°` : `${yawDeg}°`}
                    </span>
                  </div>
                  <input
                    type="range"
                    aria-label="Yaw model 3D"
                    min={-35}
                    max={35}
                    step={1}
                    value={yawDeg}
                    onChange={(e) => setYawDeg(Number(e.target.value))}
                    className="w-full h-1.5 rounded-lg cursor-pointer accent-[#22C55E]"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Playback & Camera Controls */}
          <div className="grid grid-cols-2 gap-2 pt-2.5 border-t border-white/10">
            <button
              type="button"
              onClick={() => setIsRunning((v) => !v)}
              className="px-3 py-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              {isRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>{isRunning ? 'Jeda Aliran' : 'Lanjutkan'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setPitchDeg(0);
                setYawDeg(0);
                sceneCtxRef.current?.resetCamera();
              }}
              className="px-3 py-2 rounded-xl bg-slate-950/80 hover:bg-slate-800 border border-white/12 text-[#E2E8F0] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Kamera</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
