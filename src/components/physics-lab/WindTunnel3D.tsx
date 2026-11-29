import React, { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  Activity,
  ArrowDownToLine,
  Box,
  Compass,
  Eye,
  Flame,
  Gauge,
  Layers,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  Thermometer,
  Upload,
  Wind,
} from 'lucide-react';
import {
  CfdLegendMode,
  CfdTelemetry,
  VelocityLegendBar,
  computeAirDensityKgM3,
  computeKinematicViscosity,
  computeMaxSurfaceTempC,
  sampleCfdPressureRgb,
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
  isPresetGroundVehicle3D,
  loadUploaded3DModel,
} from './windTunnel3DModels';
import {
  PressureCloudMeta3D,
  RibbonMeta3D,
  buildBvhRk4FlowField,
} from './windTunnel3DFlow';

export type ModelSource3D =
  | { kind: 'preset'; presetId: Preset3DId; label: string; fairingCutaway?: boolean }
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

type StreamlineColorMode3D = 'velocity' | 'pressure' | 'thermal';

interface StreakParticle {
  ribbonIdx: number;
  t: number;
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

function hasWingedVortices3D(preset: Preset3DId | 'extruded2d' | 'uploaded'): boolean {
  if (preset === 'extruded2d' || preset === 'uploaded') return true;
  return PRESET_3D_LIST.find((p) => p.id === preset)?.hasWingedVortices ?? true;
}

function computeGroundEffectIntensity3D(
  preset: Preset3DId | 'extruded2d' | 'uploaded',
  rideHeightMm: number
): number {
  if (!isPresetGroundVehicle3D(preset)) return 0;
  const clamped = Math.max(15, Math.min(120, rideHeightMm));
  const norm = (120 - clamped) / (120 - 15);
  const scale =
    preset === 'f1'
      ? 1.0
      : preset === 'lemans'
      ? 0.92
      : preset === 'corvette'
      ? 0.84
      : preset === 'nascar'
      ? 0.68
      : 0.56;
  return Math.pow(norm, 1.35) * scale;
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

  // Default to Formula 1 (Ground Effect) with Pressure Surface Heatmap + Volumetric High/Low Air Clouds ON
  const [activePreset, setActivePreset] = useState<Preset3DId | 'extruded2d' | 'uploaded'>('f1');
  const [modelLabel, setModelLabel] = useState<string>('Formula 1 (Ground Effect)');
  const [pitchDeg, setPitchDeg] = useState<number>(0);
  const [yawDeg, setYawDeg] = useState<number>(0);
  const [surfaceMapMode, setSurfaceMapMode] = useState<SurfaceMapMode3D>('pressure');
  const [streamlineColorMode, setStreamlineColorMode] = useState<StreamlineColorMode3D>('velocity');
  const [showPressureClouds, setShowPressureClouds] = useState<boolean>(true);
  const [fairingCutaway, setFairingCutaway] = useState<boolean>(true);
  const [legendOverride, setLegendOverride] = useState<CfdLegendMode | null>(null);
  const [isRunning, setIsRunning] = useState<boolean>(true);
  const [isLoadingModel, setIsLoadingModel] = useState<boolean>(false);
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);
  const [bvhTriCount, setBvhTriCount] = useState<number>(0);

  const initialRho = computeAirDensityKgM3(ambientTempC);
  const initialNu = computeKinematicViscosity(ambientTempC);
  const [telemetry, setTelemetry] = useState<CfdTelemetry>({
    windSpeedMs,
    windSpeedKmh: Math.round(windSpeedMs * 3.6),
    cd: 0.78,
    cl: -2.45,
    dragForceN: Math.round(0.5 * initialRho * windSpeedMs * windSpeedMs * 1.52 * 0.78),
    liftForceN: Math.round(0.5 * initialRho * windSpeedMs * windSpeedMs * 1.52 * -2.45),
    reynolds: (windSpeedMs * 5.5) / initialNu,
    frontalAreaM2: 1.52,
    isDownforce: true,
    flowRegime: 'Ground Effect Venturi · Downforce Maksimal',
    airDensityKgM3: Number(initialRho.toFixed(3)),
    ambientTempC,
    maxSurfaceTempC: Number(computeMaxSurfaceTempC(ambientTempC, windSpeedMs, 1.05).toFixed(1)),
    groundEffectBoostPct: 54,
    minUnderbodyCp: -1.48,
    stagnationPressureKpa: Number(((0.5 * initialRho * windSpeedMs * windSpeedMs) / 1000).toFixed(2)),
  });

  const sceneCtxRef = useRef<{
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    controls: OrbitControls;
    modelHolder: THREE.Group;
    streamlineHolder: THREE.Group;
    cloudHolder: THREE.Group;
    roadBeltMesh: THREE.Mesh;
    suctionMesh: THREE.Mesh;
    suctionMat: THREE.MeshBasicMaterial;
    roadBeltTex: THREE.CanvasTexture;
    streakMesh: THREE.InstancedMesh;
    streakParticles: StreakParticle[];
    activeModel: THREE.Group | null;
    ribbons: RibbonMeta3D[];
    pressureCloud: PressureCloudMeta3D | null;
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
  const streamlineColorRef = useRef<StreamlineColorMode3D>(streamlineColorMode);
  const showPressureCloudsRef = useRef<boolean>(showPressureClouds);
  const fairingCutawayRef = useRef<boolean>(fairingCutaway);
  const isRunningRef = useRef(isRunning);
  const presetRef = useRef<Preset3DId | 'extruded2d' | 'uploaded'>(activePreset);
  const lastAeroMetricsRef = useRef({
    cd: 0.78,
    cl: -2.45,
    frontalAreaM2: 1.52,
    charLenM: 5.5,
    groundEffect: 0.78,
  });

  const recomputeTelemetryOnly = useCallback((v: number, tempC: number) => {
    const m = lastAeroMetricsRef.current;
    const rho = computeAirDensityKgM3(tempC);
    const nu = computeKinematicViscosity(tempC);
    const q = 0.5 * rho * v * v;
    const dragForceN = Math.round(q * m.frontalAreaM2 * m.cd);
    const liftForceN = Math.round(q * m.frontalAreaM2 * m.cl);
    const isAero = !isPresetGroundVehicle3D(presetRef.current);
    const stagFactor =
      presetRef.current === 'missile' || presetRef.current === 'spacex'
        ? 1.32
        : presetRef.current === 'f22'
        ? 1.18
        : 0.86 + m.cd * 0.35;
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
      flowRegime: isAero
        ? liftForceN > 40
          ? 'Aliran Bebas 3D · Gaya Angkat & Coandă Aktif'
          : 'Aliran Bebas 3D · Stagnasi Hidung & Wake Halus'
        : m.groundEffect > 0.38 && liftForceN < -80
        ? `Ground Effect Venturi (+${boostPct}% Downforce)`
        : m.cd > 0.65
        ? 'Wake Turbulen 3D · Vorteks Sayap Aktif'
        : 'Aliran 3D RK4 · Kontur Bodi Presisi',
      airDensityKgM3: Number(rho.toFixed(3)),
      ambientTempC: tempC,
      maxSurfaceTempC: Number(maxSurfTemp.toFixed(1)),
      groundEffectBoostPct: boostPct,
      minUnderbodyCp: isAero ? 0 : Number((-0.45 - m.groundEffect * 1.35).toFixed(2)),
      stagnationPressureKpa: Number((q / 1000).toFixed(2)),
    });
  }, []);

  useEffect(() => {
    windSpeedRef.current = windSpeedMs;
    ambientTempRef.current = ambientTempC;
    recomputeTelemetryOnly(windSpeedMs, ambientTempC);
    if (surfaceModeRef.current === 'thermal' && sceneCtxRef.current?.activeModel) {
      applySurfaceCfdMap(sceneCtxRef.current.activeModel, 'thermal', {
        windSpeedMs,
        ambientTempC,
        groundEffectIntensity: computeGroundEffectIntensity3D(
          presetRef.current,
          rideHeightRef.current
        ),
        isGroundVehicle: isPresetGroundVehicle3D(presetRef.current),
      });
    }
  }, [windSpeedMs, ambientTempC, recomputeTelemetryOnly]);

  useEffect(() => {
    isRunningRef.current = isRunning;
  }, [isRunning]);

  useEffect(() => {
    showPressureCloudsRef.current = showPressureClouds;
    if (sceneCtxRef.current?.pressureCloud) {
      sceneCtxRef.current.pressureCloud.pointsObj.visible = showPressureClouds;
    }
  }, [showPressureClouds]);

  useEffect(() => {
    streamlineColorRef.current = streamlineColorMode;
  }, [streamlineColorMode]);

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
    renderer.toneMappingExposure = 1.16;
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
    scene.fog = new THREE.FogExp2(0x060a14, 0.036);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envRT = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    pmremGenerator.dispose();

    const width = Math.max(320, container.clientWidth);
    const height = Math.max(260, container.clientHeight);
    renderer.setSize(width, height, false);

    const camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 80);
    camera.position.set(-4.55, 2.35, 5.15);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0.35, 0.72, 0);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.minDistance = 2.4;
    controls.maxDistance = 14.0;
    controls.maxPolarAngle = Math.PI * 0.49;
    controls.update();

    // 3-Point Studio Lighting Rig
    const hemiLight = new THREE.HemisphereLight(0x93c5fd, 0x0f172a, 1.0);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff5e4, 2.2);
    keyLight.position.set(-4.5, 8.8, 5.5);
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

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.15);
    rimLight.position.set(6.5, 4.2, -5.2);
    scene.add(rimLight);

    // Wind Tunnel Floor Deck + Animated Rolling-Road Conveyor Belt (shown ONLY for Ground Vehicles!)
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x0b1222,
      roughness: 0.72,
      metalness: 0.28,
    });
    const floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(24, 12), floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.y = -0.022;
    floorMesh.receiveShadow = true;
    scene.add(floorMesh);

    const roadCanvas = document.createElement('canvas');
    roadCanvas.width = 256;
    roadCanvas.height = 128;
    const rCtx = roadCanvas.getContext('2d');
    if (rCtx) {
      rCtx.fillStyle = '#0F172A';
      rCtx.fillRect(0, 0, 256, 128);
      rCtx.strokeStyle = 'rgba(56, 189, 248, 0.28)';
      rCtx.lineWidth = 2;
      rCtx.beginPath();
      rCtx.moveTo(0, 8);
      rCtx.lineTo(256, 8);
      rCtx.moveTo(0, 120);
      rCtx.lineTo(256, 120);
      rCtx.stroke();

      rCtx.fillStyle = 'rgba(148, 163, 184, 0.28)';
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
      new THREE.PlaneGeometry(11.5, 3.3),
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
    gridHelper.position.set(0.5, -0.014, 0);
    scene.add(gridHelper);

    // Glowing Underbody Venturi Ground Effect Suction Channel (Ground Vehicles ONLY)
    const suctionCanvas = document.createElement('canvas');
    suctionCanvas.width = 256;
    suctionCanvas.height = 128;
    const sCtx = suctionCanvas.getContext('2d');
    if (sCtx) {
      const grad = sCtx.createRadialGradient(136, 64, 14, 132, 64, 118);
      grad.addColorStop(0, 'rgba(99, 102, 241, 0.96)');
      grad.addColorStop(0.35, 'rgba(37, 99, 235, 0.92)');
      grad.addColorStop(0.7, 'rgba(6, 182, 212, 0.56)');
      grad.addColorStop(1, 'rgba(6, 182, 212, 0)');
      sCtx.fillStyle = grad;
      sCtx.fillRect(0, 0, 256, 128);
    }
    const suctionTex = new THREE.CanvasTexture(suctionCanvas);
    suctionTex.colorSpace = THREE.SRGBColorSpace;
    const suctionMat = new THREE.MeshBasicMaterial({
      map: suctionTex,
      transparent: true,
      opacity: 0.86,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const suctionMesh = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 2.2), suctionMat);
    suctionMesh.rotation.x = -Math.PI / 2;
    suctionMesh.position.set(0.18, 0.012, 0);
    scene.add(suctionMesh);

    // Wind-Intake Duct Frame (-X) + Exhaust Frame (+X)
    const intakeFrameMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 1.05,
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
      const w = 6.0;
      const h = 3.7;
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
          opacity: 0.18,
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
    buildTunnelFrame(5.65, false);

    const railMat = new THREE.MeshBasicMaterial({
      color: 0x334155,
      transparent: true,
      opacity: 0.35,
    });
    [-3.0, 3.0].forEach((z) => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(10.3, 0.03, 0.03), railMat);
      rail.position.set(0.5, 3.7, z);
      scene.add(rail);
    });

    const modelHolder = new THREE.Group();
    scene.add(modelHolder);

    const streamlineHolder = new THREE.Group();
    scene.add(streamlineHolder);

    const cloudHolder = new THREE.Group();
    scene.add(cloudHolder);

    // InstancedMesh of 280 Luminous Airflow Streak Darts racing along the BVH+RK4 streamlines
    const STREAK_COUNT = 280;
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

    const clearFlowVisuals = () => {
      while (streamlineHolder.children.length > 0) {
        const child = streamlineHolder.children[0];
        streamlineHolder.remove(child);
        disposeObject3D(child);
      }
      while (cloudHolder.children.length > 0) {
        cloudHolder.remove(cloudHolder.children[0]);
      }
      if (sceneCtxRef.current) {
        if (sceneCtxRef.current.pressureCloud) {
          sceneCtxRef.current.pressureCloud.pointsObj.geometry.dispose();
          sceneCtxRef.current.pressureCloud.material.dispose();
          sceneCtxRef.current.pressureCloud.texture.dispose();
          sceneCtxRef.current.pressureCloud = null;
        }
        sceneCtxRef.current.ribbons = [];
      }
    };

    const rebuildStreamlinesAndTelemetry = () => {
      const ctx = sceneCtxRef.current;
      if (!ctx || !ctx.activeModel) return;

      const isGroundVeh = isPresetGroundVehicle3D(presetRef.current);
      const groundEffect = computeGroundEffectIntensity3D(presetRef.current, rideHeightRef.current);

      const pRad = (-pitchRef.current * Math.PI) / 180;
      const yRad = (yawRef.current * Math.PI) / 180;
      modelHolder.rotation.set(0, yRad, pRad);
      modelHolder.position.set(0, 0, 0);
      modelHolder.updateMatrixWorld(true);

      const box = new THREE.Box3().setFromObject(modelHolder);
      if (!box.isEmpty()) {
        if (isGroundVeh) {
          // Ground vehicles sit over the moving road surface with interactive Ground Effect ride height
          const rideLiftWorld = ((rideHeightRef.current - 15) / 105) * 0.24;
          modelHolder.position.y = -box.min.y + 0.008 + rideLiftWorld;
        } else {
          // Floating aerospace objects (F-22, Missile, SpaceX Rocket) float cleanly in mid-air with ZERO stand!
          const midY = (box.min.y + box.max.y) * 0.5;
          modelHolder.position.y = 1.48 - midY;
        }
        modelHolder.updateMatrixWorld(true);
      }
      const finalBox = new THREE.Box3().setFromObject(modelHolder);

      // Show rolling-road conveyor belt & Venturi Ground Effect glow ONLY for ground vehicles!
      ctx.roadBeltMesh.visible = isGroundVeh;
      if (isGroundVeh && surfaceModeRef.current !== 'thermal') {
        const bSize = new THREE.Vector3();
        finalBox.getSize(bSize);
        ctx.suctionMesh.visible = true;
        ctx.suctionMesh.scale.set(
          Math.max(0.75, (bSize.x * 1.12) / 4.4),
          Math.max(0.75, (bSize.z * 1.28) / 2.2),
          1
        );
        ctx.suctionMesh.position.set(finalBox.min.x + bSize.x * 0.54, 0.014, 0);
        ctx.suctionMat.opacity = Math.min(0.95, 0.24 + groundEffect * 0.76);
      } else {
        ctx.suctionMesh.visible = false;
      }

      // Apply Pressure (Cp/kPa), Thermal, or Studio surface shading
      applySurfaceCfdMap(ctx.activeModel, surfaceModeRef.current, {
        windDirWorld: new THREE.Vector3(1, 0, 0),
        windSpeedMs: windSpeedRef.current,
        ambientTempC: ambientTempRef.current,
        groundEffectIntensity: groundEffect,
        isGroundVehicle: isGroundVeh,
      });

      const targetMeshes: THREE.Mesh[] = [];
      ctx.activeModel.traverse((c) => {
        if ((c as THREE.Mesh).isMesh) {
          targetMeshes.push(c as THREE.Mesh);
        }
      });

      clearFlowVisuals();
      const built = buildBvhRk4FlowField({
        targetMeshes,
        modelBox: finalBox,
        pitchDeg: pitchRef.current,
        yawDeg: yawRef.current,
        isGroundVehicle: isGroundVeh,
        hasWingedVortices: hasWingedVortices3D(presetRef.current),
        groundEffect,
        streamlineColorMode: streamlineColorRef.current,
      });

      streamlineHolder.add(built.streamlineGroup);
      built.pressureCloud.pointsObj.visible = showPressureCloudsRef.current;
      cloudHolder.add(built.pressureCloud.pointsObj);
      ctx.ribbons = built.ribbons;
      ctx.pressureCloud = built.pressureCloud;
      setBvhTriCount(built.triangleCount);

      // Update camera target smoothly to object center height
      const targetCenterY = isGroundVeh ? 0.65 : 1.42;
      controls.target.set(0.32, targetCenterY, 0);
      controls.update();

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
            presetMeta.baseCd * 0.72 + built.estimatedCd * 0.28 + pitchPenalty + yawPenalty + groundEffect * 0.04
          )
        : built.estimatedCd;
      const groundEffectClDelta = isGroundVeh
        ? -groundEffect * (presetRef.current === 'f1' ? 1.25 : presetRef.current === 'lemans' ? 0.95 : 0.68)
        : 0;
      const cl = presetMeta
        ? Math.max(-3.4, Math.min(2.4, presetMeta.baseCl + Math.sin(2 * -pRad) * 1.15 + groundEffectClDelta))
        : built.estimatedCl;
      const charLenM = presetMeta?.characteristicLengthM ?? 4.5;
      const frontalAreaM2 = presetMeta?.frontalAreaM2 ?? built.frontalAreaM2;

      lastAeroMetricsRef.current = {
        cd,
        cl,
        frontalAreaM2,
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
        nextModel = buildPreset3DModel(source.presetId, {
          fairingCutaway: source.fairingCutaway ?? fairingCutawayRef.current,
        });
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
      const isGroundVeh = isPresetGroundVehicle3D(presetRef.current);
      camera.position.set(-4.55, isGroundVeh ? 2.35 : 2.65, 5.15);
      controls.target.set(0.32, isGroundVeh ? 0.65 : 1.42, 0);
      controls.update();
    };

    sceneCtxRef.current = {
      scene,
      camera,
      controls,
      modelHolder,
      streamlineHolder,
      cloudHolder,
      roadBeltMesh,
      suctionMesh,
      suctionMat,
      roadBeltTex,
      streakMesh,
      streakParticles,
      activeModel: null,
      ribbons: [],
      pressureCloud: null,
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
      rebuildModel({ kind: 'preset', presetId: 'f1', label: 'Formula 1 (Ground Effect)' });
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

        // 1. Scroll rolling-road belt for ground vehicles
        if (ctx.roadBeltMesh.visible) {
          ctx.roadBeltTex.offset.x = (ctx.roadBeltTex.offset.x - dt * speedNorm * 1.45) % 1;
        }

        // 2. Pulse Venturi underbody glow subtly
        if (ctx.suctionMesh.visible) {
          const ge = lastAeroMetricsRef.current.groundEffect;
          const pulse = 0.92 + 0.08 * Math.sin(flowPhase * 3.2);
          ctx.suctionMat.opacity = Math.min(0.95, (0.24 + ge * 0.74) * pulse);
        }

        // 3. Animate Volumetric High-Pressure (Red/Orange) & Low-Pressure (Blue/Cyan) Air Clouds!
        if (ctx.pressureCloud && ctx.pressureCloud.pointsObj.visible) {
          const pc = ctx.pressureCloud;
          const posAttr = pc.pointsObj.geometry.attributes.position as THREE.BufferAttribute;
          const arr = posAttr.array as Float32Array;
          const base = pc.basePositions;
          const vel = pc.velocities;
          const phs = pc.phases;
          const cps = pc.cpValues;
          for (let i = 0; i < pc.count; i++) {
            const i3 = i * 3;
            const cycle = (flowPhase * 0.42 + phs[i]) % 1.0;
            const drift = cycle - 0.5;
            const swirl = cps[i] < -0.25 ? Math.sin(flowPhase * 2.4 + phs[i] * 12.56) * 0.065 : 0;
            arr[i3] = base[i3] + vel[i3] * drift * 0.55;
            arr[i3 + 1] = base[i3 + 1] + vel[i3 + 1] * drift * 0.42 + swirl;
            arr[i3 + 2] = base[i3 + 2] + vel[i3 + 2] * drift * 0.42 + swirl * 0.85;
          }
          posAttr.needsUpdate = true;
        }

        // 4. Animate flowing luminous pulses racing along every BVH+RK4 streamline ribbon!
        const ribbons = ctx.ribbons;
        const activeFlowColor =
          surfaceModeRef.current === 'thermal' ? 'thermal' : streamlineColorRef.current;
        const heatFactor = Math.min(1, 0.25 + Math.pow(speedMs / 100, 1.45) * 0.85);

        for (let rIdx = 0; rIdx < ribbons.length; rIdx++) {
          const rb = ribbons[rIdx];
          const colAttr = rb.mesh.geometry.attributes.color as THREE.BufferAttribute;
          const arr = colAttr.array as Float32Array;
          const segs = rb.segments;
          const baseNorm = rb.baseSpeedNorm;
          const baseCp = rb.basePressureCp;
          const baseTherm = rb.baseThermalNorm;
          const ph = flowPhase + rb.phaseOffset * 6.2831;
          const freq = rb.isVortexRibbon ? 28.0 : 25.0;
          const waveSpeed = rb.isVortexRibbon ? 4.4 : 5.2;

          for (let s = 0; s < segs; s++) {
            const u = s / (segs - 1);
            const rawSin = 0.5 + 0.5 * Math.sin(u * freq - ph * waveSpeed);
            const dashPulse = 0.26 + 1.02 * Math.pow(rawSin, 2.3);

            const rgb =
              activeFlowColor === 'thermal'
                ? sampleCfdThermalRgb(Math.min(1, baseTherm[s] * heatFactor + 0.06))
                : activeFlowColor === 'pressure'
                ? sampleCfdPressureRgb(baseCp[s])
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

        // 5. Advance 280 Fast-Moving Luminous Streak Darts along RK4 streamlines
        if (ribbons.length > 0) {
          const particles = ctx.streakParticles;
          for (let i = 0; i < particles.length; i++) {
            const sp = particles[i];
            const rb = ribbons[sp.ribbonIdx % ribbons.length];
            const maxIdx = rb.points.length - 1;
            if (maxIdx < 1) continue;

            const exactIdx = sp.t * maxIdx;
            const i0 = Math.min(maxIdx - 1, Math.floor(exactIdx));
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

            const rgb =
              activeFlowColor === 'thermal'
                ? sampleCfdThermalRgb(Math.min(1, rb.baseThermalNorm[pIdx] * heatFactor + 0.12))
                : activeFlowColor === 'pressure'
                ? sampleCfdPressureRgb(rb.basePressureCp[pIdx])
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
      clearFlowVisuals();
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
    setUploadNotice(`Bentuk 2D "${extrudeSignal.label}" berhasil di-extrude & diindeks ke MeshBVH 3D.`);
    sceneCtxRef.current.rebuildModel({
      kind: 'extruded2d',
      contour: extrudeSignal.contour,
      label: extrudeSignal.label,
      nonce: extrudeSignal.nonce,
    });
  }, [extrudeSignal]);

  // Recompute BVH+RK4 streamlines, Ground Effect, and Surface Map on attitude/ride-height/mode change
  useEffect(() => {
    pitchRef.current = pitchDeg;
    yawRef.current = yawDeg;
    rideHeightRef.current = rideHeightMm;
    surfaceModeRef.current = surfaceMapMode;
    sceneCtxRef.current?.rebuildStreamlinesAndTelemetry();
  }, [pitchDeg, yawDeg, rideHeightMm, surfaceMapMode]);

  // Rebuild SpaceX rocket fairing immediately when toggling cutaway
  useEffect(() => {
    fairingCutawayRef.current = fairingCutaway;
    if (activePreset === 'spacex' && sceneCtxRef.current) {
      sceneCtxRef.current.rebuildModel({
        kind: 'preset',
        presetId: 'spacex',
        label: 'SpaceX Rocket & Payload',
        fairingCutaway,
      });
    }
  }, [fairingCutaway, activePreset]);

  const handleSelectPreset3D = useCallback((presetId: Preset3DId) => {
    const meta = PRESET_3D_LIST.find((p) => p.id === presetId);
    const label = meta?.label ?? presetId;
    setActivePreset(presetId);
    setModelLabel(label);
    setPitchDeg(0);
    setYawDeg(0);
    setUploadNotice(null);
    sceneCtxRef.current?.rebuildModel({
      kind: 'preset',
      presetId,
      label,
      fairingCutaway: fairingCutawayRef.current,
    });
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
    setUploadNotice(`Berhasil meng-extrude "${latest2DLabel}" dengan MeshBVH + RK4 3D.`);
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
      setUploadNotice(`Model "${cleanName}" otomatis diindeks ke MeshBVH untuk pembungkusan aliran RK4.`);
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
      : streamlineColorMode === 'pressure' || surfaceMapMode === 'pressure'
      ? 'pressure'
      : 'velocity');

  const isGroundVehicle = isPresetGroundVehicle3D(activePreset);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Left 8 Cols: Live Three.js 3D Wind Tunnel + Left Legend + Live Telemetry */}
        <div className="lg:col-span-8 flex flex-col gap-3 min-w-0">
          {/* 3D WebGL Viewport (zero backdrop-filter over WebGL canvas) */}
          <div className="relative rounded-xl overflow-hidden border border-white/15 bg-[#060A14] h-[440px] sm:h-[510px]">
            <div
              ref={mountRef}
              className="w-full h-full"
              aria-label="Viewport 3D WebGL Wind Tunnel interaktif dengan MeshBVH dan RK4"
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
                  Cp/kPa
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

            {/* Top-Right Compact Model, BVH Mesh Info & Orbit Hint */}
            <div className="pointer-events-none absolute top-2.5 right-2.5 z-10 rounded-lg bg-[#070B16]/92 border border-white/15 px-3 py-1.5 text-[11px] font-mono text-[#E2E8F0] flex items-center gap-2">
              <span className="font-bold text-[#FBBF24] truncate max-w-[200px]">{modelLabel}</span>
              <span aria-hidden="true" className="text-slate-500">·</span>
              <span className="text-[#7DD3FC] hidden sm:inline">
                BVH+RK4 ({bvhTriCount.toLocaleString('id-ID')} tri)
              </span>
              <span aria-hidden="true" className="text-slate-500 hidden md:inline">·</span>
              <span className="text-[#94A3B8] hidden md:inline">Orbit · Zoom</span>
            </div>

            {/* Bottom-Right Ground Effect OR Free-Air Flight Readout */}
            {isGroundVehicle ? (
              <div className="pointer-events-none absolute bottom-2.5 right-2.5 z-10 rounded-lg bg-[#070B16]/92 border border-blue-400/40 px-2.5 py-1 text-[10px] font-mono text-[#93C5FD] flex items-center gap-2 tabular-nums">
                <span>Kolong {rideHeightMm} mm</span>
                <span aria-hidden="true" className="text-slate-500">·</span>
                <span>Venturi Cp {telemetry.minUnderbodyCp.toFixed(2)}</span>
                <span aria-hidden="true" className="text-slate-500">·</span>
                <span className="text-[#38BDF8] font-bold">+{telemetry.groundEffectBoostPct}% Downforce</span>
              </div>
            ) : (
              <div className="pointer-events-none absolute bottom-2.5 right-2.5 z-10 rounded-lg bg-[#070B16]/92 border border-cyan-400/35 px-2.5 py-1 text-[10px] font-mono text-[#7DD3FC] flex items-center gap-2">
                <span>Uji Aliran Udara Bebas (Melayang Tanpa Penyangga)</span>
              </div>
            )}

            {isLoadingModel && (
              <div className="absolute inset-0 z-20 bg-[#060A14]/85 flex items-center justify-center gap-2.5 text-xs font-mono text-[#7DD3FC]">
                <Loader2 className="w-5 h-5 animate-spin" />
                <span>Membangun struktur MeshBVH &amp; integrasi RK4 3D...</span>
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

        {/* Right 4 Cols: 8 Realistic 3D Presets, Pressure Air Clouds, Fairing Cutaway, Sliders & Upload */}
        <div className="lg:col-span-4 rounded-xl bg-slate-900/70 border border-white/10 p-4 flex flex-col justify-between gap-3">
          <div className="space-y-3">
            {/* 8 Vehicle & Aerospace 3D Presets */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs font-semibold text-[#F4F1EA]">
                <span className="inline-flex items-center gap-1.5">
                  <Box className="w-3.5 h-3.5 text-[#F59E0B]" />
                  8 Preset Kendaraan &amp; Dirgantara 3D
                </span>
                <span className="font-mono text-[10px] text-[#94A3B8]">8 Model</span>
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
                      <div className="text-[9.5px] font-mono text-[#94A3B8] truncate">
                        {preset.isGroundVehicle ? 'Ground Effect' : 'Melayang · Udara'}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* SpaceX Payload Fairing Cutaway Toggle */}
              {activePreset === 'spacex' && (
                <button
                  type="button"
                  onClick={() => setFairingCutaway((v) => !v)}
                  className={`w-full mt-1 px-3 py-1.5 rounded-lg border text-xs font-bold flex items-center justify-between cursor-pointer transition-colors ${
                    fairingCutaway
                      ? 'bg-cyan-500/20 border-cyan-400/75 text-cyan-100'
                      : 'bg-slate-950/75 border-white/15 text-[#CBD5E1] hover:text-white'
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5">
                    <Eye className="w-3.5 h-3.5 text-cyan-300" />
                    Cutaway Payload Fairing (Satelit)
                  </span>
                  <span className="font-mono text-[10px]">
                    {fairingCutaway ? 'TERBUKA' : 'TERTUTUP'}
                  </span>
                </button>
              )}
            </div>

            {/* Volumetric High/Low Pressure Air Visualization + Surface Map & Streamline Coloring */}
            <div className="space-y-2 pt-2 border-t border-white/10">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#F4F1EA] inline-flex items-center gap-1.5">
                  <Flame className="w-3.5 h-3.5 text-[#FB7185]" />
                  Visualisasi Tekanan &amp; Aliran 3D
                </span>
                <button
                  type="button"
                  onClick={() => setShowPressureClouds((v) => !v)}
                  className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold cursor-pointer border transition-colors whitespace-nowrap ${
                    showPressureClouds
                      ? 'bg-blue-600/30 border-blue-400/75 text-blue-100'
                      : 'bg-slate-950/70 border-white/12 text-slate-400'
                  }`}
                >
                  {showPressureClouds ? 'Awan Tekanan: ON' : 'Awan Tekanan: OFF'}
                </button>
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
                  Surface Cp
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
                  Thermal °C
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

              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="text-[#94A3B8] inline-flex items-center gap-1 whitespace-nowrap">
                  <Wind className="w-3 h-3 text-[#38BDF8]" />
                  Warna Pita RK4
                </span>
                <div className="inline-flex rounded-lg bg-slate-950/85 border border-white/12 p-0.5 text-[10px] font-mono">
                  <button
                    type="button"
                    onClick={() => {
                      setStreamlineColorMode('velocity');
                      setLegendOverride('velocity');
                    }}
                    className={`px-2 py-0.5 rounded cursor-pointer ${
                      streamlineColorMode === 'velocity'
                        ? 'bg-[#2563EB] text-white font-bold'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    Velocity
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setStreamlineColorMode('pressure');
                      setLegendOverride('pressure');
                    }}
                    className={`px-2 py-0.5 rounded cursor-pointer ${
                      streamlineColorMode === 'pressure'
                        ? 'bg-rose-600 text-white font-bold'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    Pressure Cp
                  </button>
                </div>
              </div>
            </div>

            {/* Custom 3D Input Methods: Extrude from 2D + Upload .glb/.gltf/.obj/.stl */}
            <div className="grid grid-cols-2 gap-1.5 pt-2 border-t border-white/10">
              <button
                type="button"
                onClick={handleExtrudeLatest2D}
                className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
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
                className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                  activePreset === 'uploaded'
                    ? 'bg-[#2563EB]/30 border-[#38BDF8] text-white'
                    : 'bg-slate-950/80 hover:bg-slate-800 border-white/15 text-[#E2E8F0]'
                }`}
              >
                <Upload className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" />
                <span>Upload GLB/OBJ/STL</span>
              </button>
            </div>

            {/* Wind Speed, Ground Effect Ride Height, Air Temperature, Pitch & Yaw */}
            <div className="space-y-2 pt-2 border-t border-white/10">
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

              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[#F4F1EA]">
                    <ArrowDownToLine className="w-3.5 h-3.5 text-[#60A5FA]" />
                    Tinggi Kolong / Ground Effect
                  </span>
                  <span className="font-mono font-bold text-[#93C5FD] tabular-nums">
                    {isGroundVehicle ? `${rideHeightMm} mm` : 'Udara Bebas'}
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
              </div>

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
          <div className="grid grid-cols-2 gap-2 pt-2 border-t border-white/10">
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
