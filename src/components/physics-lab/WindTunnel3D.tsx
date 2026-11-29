import React, { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  Activity,
  ArrowDownToLine,
  Box,
  Camera,
  Compass,
  Eye,
  Flame,
  Gauge,
  Layers,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  ScanLine,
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
  BvhFlowFieldBuildResult,
  SliceFieldMode3D,
  SlicePlaneAxis3D,
  StreamlineRakeMode3D,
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
type CameraPresetId3D = 'isometric' | 'side' | 'rear' | 'top' | 'underbody';

interface StreakParticle {
  ribbonIdx: number;
  t: number;
  speedMul: number;
}

interface CameraGoalState {
  active: boolean;
  position: THREE.Vector3;
  target: THREE.Vector3;
}

const CAMERA_PRESETS_3D: Array<{ id: CameraPresetId3D; label: string; title: string }> = [
  { id: 'isometric', label: 'Isometrik', title: 'Sudut 3/4 Studio CFD Inductiva' },
  { id: 'side', label: 'Samping', title: 'Tampak Samping Aerodinamika & Centerline Slice' },
  { id: 'rear', label: 'Belakang', title: 'Tampak Belakang Wake & Q-Criterion Vortices' },
  { id: 'top', label: 'Atas', title: 'Tampak Atas Planform & Outwash' },
  { id: 'underbody', label: 'Kolong', title: 'Sudut Rendah Ground Effect & Venturi Diffuser' },
];

const RAKE_MODES_3D: Array<{ id: StreamlineRakeMode3D; label: string }> = [
  { id: 'full', label: 'Full Cross-Section' },
  { id: 'front_wing', label: 'Front Wing / Nose' },
  { id: 'roof_canopy', label: 'Roof / Canopy' },
  { id: 'underbody', label: 'Underbody / Diffuser' },
];

const SLICE_AXES_3D: Array<{ id: SlicePlaneAxis3D; label: string }> = [
  { id: 'centerline_z', label: 'Centerline Z' },
  { id: 'wake_x', label: 'Wake X' },
  { id: 'horizontal_y', label: 'Horizontal Y' },
  { id: 'off', label: 'Off' },
];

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

function createInductivaStudioFloorTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#090F1D';
    ctx.fillRect(0, 0, 512, 512);

    // Subtle fine micro-grid (Inductiva matte-metallic studio deck)
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 512; i += 64) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 512);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(512, i);
      ctx.stroke();
    }

    // Major specular accent gridlines
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.16)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(0.75, 0.75, 510.5, 510.5);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 10);
  return tex;
}

function resolveCameraPresetPose(
  presetId: CameraPresetId3D,
  isGroundVehicle: boolean
): { position: THREE.Vector3; target: THREE.Vector3 } {
  const baseY = isGroundVehicle ? 0.65 : 1.42;
  switch (presetId) {
    case 'side':
      return {
        position: new THREE.Vector3(0.32, isGroundVehicle ? 1.15 : 1.62, 6.45),
        target: new THREE.Vector3(0.35, baseY, 0),
      };
    case 'rear':
      return {
        position: new THREE.Vector3(6.05, isGroundVehicle ? 1.65 : 2.15, 2.35),
        target: new THREE.Vector3(0.45, baseY, 0),
      };
    case 'top':
      return {
        position: new THREE.Vector3(0.25, 7.6, 0.65),
        target: new THREE.Vector3(0.35, baseY, 0),
      };
    case 'underbody':
      return {
        position: isGroundVehicle
          ? new THREE.Vector3(2.45, 0.24, 2.95)
          : new THREE.Vector3(1.6, 0.34, 3.65),
        target: isGroundVehicle
          ? new THREE.Vector3(0.28, 0.38, 0)
          : new THREE.Vector3(0.32, 1.38, 0),
      };
    case 'isometric':
    default:
      return {
        position: new THREE.Vector3(-4.55, isGroundVehicle ? 2.35 : 2.68, 5.15),
        target: new THREE.Vector3(0.32, baseY, 0),
      };
  }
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

  // Confirmed Defaults: Formula 1 (Ground Effect) + BOTH Centerline Z Pressure Slice AND Surface Cp Heatmap + High-Density FluidX3D Rake
  const [activePreset, setActivePreset] = useState<Preset3DId | 'extruded2d' | 'uploaded'>('f1');
  const [modelLabel, setModelLabel] = useState<string>('Formula 1 (Ground Effect)');
  const [pitchDeg, setPitchDeg] = useState<number>(0);
  const [yawDeg, setYawDeg] = useState<number>(0);
  const [surfaceMapMode, setSurfaceMapMode] = useState<SurfaceMapMode3D>('pressure');
  const [streamlineColorMode, setStreamlineColorMode] = useState<StreamlineColorMode3D>('velocity');
  const [rakeMode, setRakeMode] = useState<StreamlineRakeMode3D>('full');
  const [sliceAxis, setSliceAxis] = useState<SlicePlaneAxis3D>('centerline_z');
  const [slicePosition, setSlicePosition] = useState<number>(0);
  const [sliceFieldMode, setSliceFieldMode] = useState<SliceFieldMode3D>('pressure');
  const [showQCriterionVortices, setShowQCriterionVortices] = useState<boolean>(true);
  const [showPressureClouds, setShowPressureClouds] = useState<boolean>(true);
  const [activeCameraPreset, setActiveCameraPreset] = useState<CameraPresetId3D | null>('isometric');
  const [fairingCutaway, setFairingCutaway] = useState<boolean>(true);
  const [legendOverride, setLegendOverride] = useState<CfdLegendMode | null>(null);
  const [isRunning, setIsRunning] = useState<boolean>(true);
  const [isLoadingModel, setIsLoadingModel] = useState<boolean>(false);
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);
  const [bvhTriCount, setBvhTriCount] = useState<number>(0);
  const [filamentCount, setFilamentCount] = useState<number>(78);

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
    sliceHolder: THREE.Group;
    roadBeltMesh: THREE.Mesh;
    suctionMesh: THREE.Mesh;
    suctionMat: THREE.MeshBasicMaterial;
    roadBeltTex: THREE.CanvasTexture;
    streakMesh: THREE.InstancedMesh;
    streakParticles: StreakParticle[];
    activeModel: THREE.Group | null;
    flowResult: BvhFlowFieldBuildResult | null;
    intakeEdgeMat: THREE.MeshStandardMaterial;
    cameraGoal: CameraGoalState;
    rebuildModel: (source: ModelSource3D) => void;
    rebuildStreamlinesAndTelemetry: () => void;
    animateToCameraPreset: (presetId: CameraPresetId3D) => void;
  } | null>(null);

  const windSpeedRef = useRef(windSpeedMs);
  const ambientTempRef = useRef(ambientTempC);
  const rideHeightRef = useRef(rideHeightMm);
  const pitchRef = useRef(pitchDeg);
  const yawRef = useRef(yawDeg);
  const surfaceModeRef = useRef<SurfaceMapMode3D>(surfaceMapMode);
  const streamlineColorRef = useRef<StreamlineColorMode3D>(streamlineColorMode);
  const rakeModeRef = useRef<StreamlineRakeMode3D>(rakeMode);
  const sliceAxisRef = useRef<SlicePlaneAxis3D>(sliceAxis);
  const slicePositionRef = useRef<number>(slicePosition);
  const sliceFieldRef = useRef<SliceFieldMode3D>(sliceFieldMode);
  const showVorticesRef = useRef<boolean>(showQCriterionVortices);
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
        ? 'Wake Turbulen 3D · Vorteks Q-Criterion Aktif'
        : 'Aliran 3D FluidX3D · Kontur MeshBVH Presisi',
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
    if (
      sliceFieldRef.current === 'thermal' &&
      sliceAxisRef.current !== 'off' &&
      sceneCtxRef.current?.flowResult
    ) {
      sceneCtxRef.current.flowResult.slicePlane.updateSlice(
        sliceAxisRef.current,
        slicePositionRef.current,
        sliceFieldRef.current,
        windSpeedMs
      );
    }
  }, [windSpeedMs, ambientTempC, recomputeTelemetryOnly]);

  useEffect(() => {
    isRunningRef.current = isRunning;
  }, [isRunning]);

  useEffect(() => {
    showPressureCloudsRef.current = showPressureClouds;
    if (sceneCtxRef.current?.flowResult) {
      sceneCtxRef.current.flowResult.pressureCloud.pointsObj.visible = showPressureClouds;
    }
  }, [showPressureClouds]);

  useEffect(() => {
    showVorticesRef.current = showQCriterionVortices;
    if (sceneCtxRef.current?.flowResult) {
      sceneCtxRef.current.flowResult.vortexGroup.visible = showQCriterionVortices;
    }
  }, [showQCriterionVortices]);

  useEffect(() => {
    streamlineColorRef.current = streamlineColorMode;
  }, [streamlineColorMode]);

  // Fast instant CFD Slice Plane update without rebuilding MeshBVH or filaments
  useEffect(() => {
    sliceAxisRef.current = sliceAxis;
    slicePositionRef.current = slicePosition;
    sliceFieldRef.current = sliceFieldMode;
    if (sceneCtxRef.current?.flowResult) {
      sceneCtxRef.current.flowResult.slicePlane.updateSlice(
        sliceAxis,
        slicePosition,
        sliceFieldMode,
        windSpeedRef.current
      );
    }
  }, [sliceAxis, slicePosition, sliceFieldMode]);

  // Mount persistent Three.js WebGL Inductiva + FluidX3D Studio Scene once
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
    scene.fog = new THREE.FogExp2(0x060a14, 0.034);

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
    controls.target.set(0.32, 0.65, 0);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.minDistance = 2.1;
    controls.maxDistance = 14.5;
    controls.maxPolarAngle = Math.PI * 0.495;
    controls.update();

    const cameraGoal: CameraGoalState = {
      active: false,
      position: camera.position.clone(),
      target: controls.target.clone(),
    };

    const handleControlStart = () => {
      cameraGoal.active = false;
      setActiveCameraPreset(null);
    };
    controls.addEventListener('start', handleControlStart);

    // Inductiva 4-Point Aerospace Studio Lighting Rig (Key + Cool Rim + Ambient + Soft Underbody Bounce)
    const hemiLight = new THREE.HemisphereLight(0x93c5fd, 0x0f172a, 0.92);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff6e8, 2.15);
    keyLight.position.set(-4.8, 9.0, 5.6);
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

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.32);
    rimLight.position.set(6.8, 4.4, -5.4);
    scene.add(rimLight);

    // Soft Underbody Studio Bounce Light (illuminates floor strakes, diffusers & aircraft bellies)
    const underbodyBounce = new THREE.DirectionalLight(0x60a5fa, 0.72);
    underbodyBounce.position.set(0.6, -4.5, 2.2);
    scene.add(underbodyBounce);

    // Inductiva Matte-Metallic Studio Floor with Specular Grid Texture
    const floorTex = createInductivaStudioFloorTexture();
    floorTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    const floorGeo = new THREE.PlaneGeometry(28, 16);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: floorTex,
      roughness: 0.42,
      metalness: 0.56,
    });
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.y = -0.022;
    floorMesh.receiveShadow = true;
    scene.add(floorMesh);

    // Animated Rolling-Road Conveyor Belt (shown ONLY for Ground Vehicles)
    const roadCanvas = document.createElement('canvas');
    roadCanvas.width = 256;
    roadCanvas.height = 128;
    const rCtx = roadCanvas.getContext('2d');
    if (rCtx) {
      rCtx.fillStyle = '#0B1324';
      rCtx.fillRect(0, 0, 256, 128);
      rCtx.strokeStyle = 'rgba(56, 189, 248, 0.34)';
      rCtx.lineWidth = 2;
      rCtx.beginPath();
      rCtx.moveTo(0, 6);
      rCtx.lineTo(256, 6);
      rCtx.moveTo(0, 122);
      rCtx.lineTo(256, 122);
      rCtx.stroke();

      rCtx.fillStyle = 'rgba(148, 163, 184, 0.24)';
      for (let x = 0; x < 256; x += 64) {
        rCtx.fillRect(x + 8, 62, 24, 4);
        rCtx.fillRect(x + 36, 28, 10, 2);
        rCtx.fillRect(x + 36, 98, 10, 2);
      }
    }
    const roadBeltTex = new THREE.CanvasTexture(roadCanvas);
    roadBeltTex.colorSpace = THREE.SRGBColorSpace;
    roadBeltTex.wrapS = THREE.RepeatWrapping;
    roadBeltTex.wrapT = THREE.ClampToEdgeWrapping;
    roadBeltTex.repeat.set(5, 1);
    roadBeltTex.anisotropy = renderer.capabilities.getMaxAnisotropy();

    const roadBeltGeo = new THREE.PlaneGeometry(11.4, 3.25);
    const roadBeltMat = new THREE.MeshStandardMaterial({
      map: roadBeltTex,
      roughness: 0.56,
      metalness: 0.32,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const roadBeltMesh = new THREE.Mesh(roadBeltGeo, roadBeltMat);
    roadBeltMesh.rotation.x = -Math.PI / 2;
    roadBeltMesh.position.set(0.45, -0.002, 0);
    roadBeltMesh.receiveShadow = true;
    scene.add(roadBeltMesh);

    // Glowing Underbody Venturi Ground Effect Suction Channel (Ground Vehicles ONLY)
    const suctionCanvas = document.createElement('canvas');
    suctionCanvas.width = 256;
    suctionCanvas.height = 128;
    const sCtx = suctionCanvas.getContext('2d');
    if (sCtx) {
      const grad = sCtx.createRadialGradient(136, 64, 14, 132, 64, 118);
      grad.addColorStop(0, 'rgba(99, 102, 241, 0.96)');
      grad.addColorStop(0.35, 'rgba(37, 99, 235, 0.9)');
      grad.addColorStop(0.7, 'rgba(6, 182, 212, 0.52)');
      grad.addColorStop(1, 'rgba(6, 182, 212, 0)');
      sCtx.fillStyle = grad;
      sCtx.fillRect(0, 0, 256, 128);
    }
    const suctionTex = new THREE.CanvasTexture(suctionCanvas);
    suctionTex.colorSpace = THREE.SRGBColorSpace;
    const suctionGeo = new THREE.PlaneGeometry(4.4, 2.2);
    const suctionMat = new THREE.MeshBasicMaterial({
      map: suctionTex,
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const suctionMesh = new THREE.Mesh(suctionGeo, suctionMat);
    suctionMesh.rotation.x = -Math.PI / 2;
    suctionMesh.position.set(0.18, 0.012, 0);
    scene.add(suctionMesh);

    // Sleek Minimal Inductiva Wind-Intake & Exhaust Frame (Zero Visual Clutter)
    const tunnelArchitectureGroup = new THREE.Group();
    const anodizedMat = new THREE.MeshStandardMaterial({
      color: 0x162033,
      roughness: 0.36,
      metalness: 0.78,
    });
    const intakeEdgeMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.95,
      roughness: 0.25,
      metalness: 0.55,
    });

    const buildMinimalFrame = (xPos: number, isIntake: boolean) => {
      const fGroup = new THREE.Group();
      const w = 5.8;
      const h = 3.55;
      const thick = 0.055;

      const topBar = new THREE.Mesh(new THREE.BoxGeometry(0.1, thick, w), anodizedMat);
      topBar.position.set(xPos, h, 0);
      fGroup.add(topBar);

      const botBar = new THREE.Mesh(new THREE.BoxGeometry(0.1, thick, w), anodizedMat);
      botBar.position.set(xPos, 0.03, 0);
      fGroup.add(botBar);

      [-w / 2, w / 2].forEach((z) => {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, h, thick), anodizedMat);
        post.position.set(xPos, h / 2, z);
        fGroup.add(post);

        if (isIntake) {
          const glowStrip = new THREE.Mesh(new THREE.BoxGeometry(0.025, h - 0.14, 0.018), intakeEdgeMat);
          glowStrip.position.set(xPos + 0.055, h / 2, z * 0.985);
          fGroup.add(glowStrip);
        }
      });

      if (isIntake) {
        const topGlow = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.018, w - 0.12), intakeEdgeMat);
        topGlow.position.set(xPos + 0.055, h - 0.032, 0);
        fGroup.add(topGlow);
      }

      tunnelArchitectureGroup.add(fGroup);
    };

    buildMinimalFrame(-4.68, true);
    buildMinimalFrame(5.68, false);

    const railMat = new THREE.MeshBasicMaterial({
      color: 0x334155,
      transparent: true,
      opacity: 0.26,
    });
    [-2.9, 2.9].forEach((z) => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(10.36, 0.018, 0.018), railMat);
      rail.position.set(0.5, 3.55, z);
      tunnelArchitectureGroup.add(rail);
    });
    scene.add(tunnelArchitectureGroup);

    const modelHolder = new THREE.Group();
    scene.add(modelHolder);

    const streamlineHolder = new THREE.Group();
    scene.add(streamlineHolder);

    const cloudHolder = new THREE.Group();
    scene.add(cloudHolder);

    const sliceHolder = new THREE.Group();
    scene.add(sliceHolder);

    // InstancedMesh of 240 Crisp Luminous Airflow Micro-Streaks racing along the FluidX3D filaments
    const STREAK_COUNT = 240;
    const streakGeo = new THREE.BoxGeometry(0.24, 0.016, 0.016);
    const streakMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.88,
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
        streamlineHolder.remove(streamlineHolder.children[0]);
      }
      while (cloudHolder.children.length > 0) {
        cloudHolder.remove(cloudHolder.children[0]);
      }
      while (sliceHolder.children.length > 0) {
        sliceHolder.remove(sliceHolder.children[0]);
      }
      if (sceneCtxRef.current?.flowResult) {
        sceneCtxRef.current.flowResult.dispose();
        sceneCtxRef.current.flowResult = null;
      }
    };

    const animateToCameraPreset = (presetId: CameraPresetId3D) => {
      const isGroundVeh = isPresetGroundVehicle3D(presetRef.current);
      const pose = resolveCameraPresetPose(presetId, isGroundVeh);
      cameraGoal.position.copy(pose.position);
      cameraGoal.target.copy(pose.target);
      cameraGoal.active = true;
      setActiveCameraPreset(presetId);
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
          const rideLiftWorld = ((rideHeightRef.current - 15) / 105) * 0.24;
          modelHolder.position.y = -box.min.y + 0.008 + rideLiftWorld;
        } else {
          // Floating aerospace objects float cleanly in mid-air with ZERO mounting stands
          const midY = (box.min.y + box.max.y) * 0.5;
          modelHolder.position.y = 1.48 - midY;
        }
        modelHolder.updateMatrixWorld(true);
      }
      const finalBox = new THREE.Box3().setFromObject(modelHolder);

      // Show rolling-road conveyor belt & Venturi Ground Effect glow ONLY for ground vehicles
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
        ctx.suctionMat.opacity = Math.min(0.92, 0.22 + groundEffect * 0.72);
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
        streamlineColorMode:
          surfaceModeRef.current === 'thermal' ? 'thermal' : streamlineColorRef.current,
        rakeMode: rakeModeRef.current,
        initialSliceAxis: sliceAxisRef.current,
        initialSlicePosition: slicePositionRef.current,
        initialSliceFieldMode: sliceFieldRef.current,
        windSpeedMs: windSpeedRef.current,
      });

      built.vortexGroup.visible = showVorticesRef.current;
      built.pressureCloud.pointsObj.visible = showPressureCloudsRef.current;

      streamlineHolder.add(built.streamlineGroup);
      cloudHolder.add(built.pressureCloud.pointsObj);
      sliceHolder.add(built.slicePlane.group);

      ctx.flowResult = built;
      setBvhTriCount(built.triangleCount);
      setFilamentCount(built.filamentCount);

      const primaryCount = Math.max(1, built.filamentCount);
      for (let i = 0; i < ctx.streakParticles.length; i++) {
        ctx.streakParticles[i].ribbonIdx = i % primaryCount;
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
            presetMeta.baseCd * 0.72 +
              built.estimatedCd * 0.28 +
              pitchPenalty +
              yawPenalty +
              groundEffect * 0.04
          )
        : built.estimatedCd;
      const groundEffectClDelta = isGroundVeh
        ? -groundEffect *
          (presetRef.current === 'f1' ? 1.25 : presetRef.current === 'lemans' ? 0.95 : 0.68)
        : 0;
      const cl = presetMeta
        ? Math.max(
            -3.4,
            Math.min(2.4, presetMeta.baseCl + Math.sin(2 * -pRad) * 1.15 + groundEffectClDelta)
          )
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

      // Smoothly recenter OrbitControls target height to match ground vs floating aerospace model
      const isGroundVeh = isPresetGroundVehicle3D(presetRef.current);
      cameraGoal.target.set(0.32, isGroundVeh ? 0.65 : 1.42, 0);
      if (!cameraGoal.active) {
        controls.target.copy(cameraGoal.target);
        controls.update();
      }
    };

    sceneCtxRef.current = {
      scene,
      camera,
      controls,
      modelHolder,
      streamlineHolder,
      cloudHolder,
      sliceHolder,
      roadBeltMesh,
      suctionMesh,
      suctionMat,
      roadBeltTex,
      streakMesh,
      streakParticles,
      activeModel: null,
      flowResult: null,
      intakeEdgeMat,
      cameraGoal,
      rebuildModel,
      rebuildStreamlinesAndTelemetry,
      animateToCameraPreset,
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

      // Smooth exponential damping for Inductiva Quick Camera Presets
      if (cameraGoal.active) {
        const lambda = 6.5;
        camera.position.x = THREE.MathUtils.damp(camera.position.x, cameraGoal.position.x, lambda, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, cameraGoal.position.y, lambda, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, cameraGoal.position.z, lambda, dt);

        controls.target.x = THREE.MathUtils.damp(controls.target.x, cameraGoal.target.x, lambda, dt);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, cameraGoal.target.y, lambda, dt);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, cameraGoal.target.z, lambda, dt);

        if (
          camera.position.distanceToSquared(cameraGoal.position) < 0.0008 &&
          controls.target.distanceToSquared(cameraGoal.target) < 0.0008
        ) {
          camera.position.copy(cameraGoal.position);
          controls.target.copy(cameraGoal.target);
          cameraGoal.active = false;
        }
      }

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
          ctx.suctionMat.opacity = Math.min(0.92, (0.22 + ge * 0.72) * pulse);
        }

        const flow = ctx.flowResult;
        if (flow) {
          const activeFlowColor =
            surfaceModeRef.current === 'thermal' ? 'thermal' : streamlineColorRef.current;
          const heatFactor = Math.min(1, 0.25 + Math.pow(speedMs / 100, 1.45) * 0.85);
          const modeInt =
            activeFlowColor === 'pressure' ? 1 : activeFlowColor === 'thermal' ? 2 : 0;

          // 3. GPU-driven FluidX3D GLSL Filament & Q-Criterion Vortex Uniform Updates (0 CPU vertex rewrites!)
          flow.filamentMaterial.uniforms.uTime.value = flowPhase;
          flow.filamentMaterial.uniforms.uColorMode.value = modeInt;
          flow.filamentMaterial.uniforms.uHeatFactor.value = heatFactor;
          flow.vortexMaterial.uniforms.uTime.value = flowPhase;

          // 4. Animate Volumetric High/Low Pressure Air Clouds
          const pc = flow.pressureCloud;
          if (pc.pointsObj.visible) {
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
              const swirl =
                cps[i] < -0.25 ? Math.sin(flowPhase * 2.4 + phs[i] * 12.56) * 0.065 : 0;
              arr[i3] = base[i3] + vel[i3] * drift * 0.55;
              arr[i3 + 1] = base[i3 + 1] + vel[i3 + 1] * drift * 0.42 + swirl;
              arr[i3 + 2] = base[i3 + 2] + vel[i3 + 2] * drift * 0.42 + swirl * 0.85;
            }
            posAttr.needsUpdate = true;
          }

          // 5. Advance 240 Fast-Moving Micro-Streak Darts along primary RK4 filaments
          const primaryCount = Math.max(1, flow.filamentCount);
          const ribbons = flow.ribbons;
          if (ribbons.length > 0) {
            const particles = ctx.streakParticles;
            for (let i = 0; i < particles.length; i++) {
              const sp = particles[i];
              const rb = ribbons[sp.ribbonIdx % primaryCount];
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
              const streakLen = 0.65 + rb.baseSpeedNorm[pIdx] * 1.1;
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
        }

        ctx.intakeEdgeMat.emissiveIntensity = 0.72 + (speedMs / 100) * 0.9;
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
      controls.removeEventListener('start', handleControlStart);
      controls.dispose();
      clearFlowVisuals();
      if (sceneCtxRef.current?.activeModel) {
        disposeObject3D(sceneCtxRef.current.activeModel);
      }
      disposeObject3D(tunnelArchitectureGroup);
      floorGeo.dispose();
      floorMat.dispose();
      floorTex.dispose();
      roadBeltGeo.dispose();
      roadBeltMat.dispose();
      roadBeltTex.dispose();
      suctionGeo.dispose();
      suctionTex.dispose();
      suctionMat.dispose();
      streakGeo.dispose();
      streakMat.dispose();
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

  // Recompute BVH+RK4 filaments, rake, Ground Effect, and Surface Map on attitude/ride-height/mode/rake change
  useEffect(() => {
    pitchRef.current = pitchDeg;
    yawRef.current = yawDeg;
    rideHeightRef.current = rideHeightMm;
    surfaceModeRef.current = surfaceMapMode;
    rakeModeRef.current = rakeMode;
    sceneCtxRef.current?.rebuildStreamlinesAndTelemetry();
  }, [pitchDeg, yawDeg, rideHeightMm, surfaceMapMode, rakeMode]);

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
    setUploadNotice(`Berhasil meng-extrude "${latest2DLabel}" dengan MeshBVH + FluidX3D Filaments.`);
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
      setUploadNotice(`Model "${cleanName}" otomatis diindeks ke MeshBVH untuk pembungkusan aliran RK4 & CFD Slice.`);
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

  const handleCameraPreset = useCallback((presetId: CameraPresetId3D) => {
    sceneCtxRef.current?.animateToCameraPreset(presetId);
  }, []);

  const activeLegendMode: CfdLegendMode =
    legendOverride ??
    (surfaceMapMode === 'thermal'
      ? 'thermal'
      : sliceAxis !== 'off' && sliceFieldMode === 'pressure'
      ? 'pressure'
      : streamlineColorMode === 'pressure' || surfaceMapMode === 'pressure'
      ? 'pressure'
      : 'velocity');

  const isGroundVehicle = isPresetGroundVehicle3D(activePreset);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Left 8 Cols: Live Three.js Inductiva + FluidX3D Viewport + Camera Presets + Live Telemetry */}
        <div className="lg:col-span-8 flex flex-col gap-3 min-w-0">
          {/* 3D WebGL Viewport (zero backdrop-filter over WebGL canvas) */}
          <div className="relative rounded-xl overflow-hidden border border-white/15 bg-[#060A14] h-[460px] sm:h-[540px]">
            <div
              ref={mountRef}
              className="w-full h-full"
              aria-label="Viewport 3D WebGL Wind Tunnel Inductiva & FluidX3D dengan MeshBVH, RK4, dan Bidang Irisan CFD"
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

            {/* Top-Right Compact Model, BVH Mesh & Filament Info */}
            <div className="pointer-events-none absolute top-2.5 right-2.5 z-10 rounded-lg bg-[#070B16]/92 border border-white/15 px-3 py-1.5 text-[11px] font-mono text-[#E2E8F0] flex items-center gap-2">
              <span className="font-bold text-[#FBBF24] truncate max-w-[180px]">{modelLabel}</span>
              <span aria-hidden="true" className="text-slate-500">·</span>
              <span className="text-[#7DD3FC] hidden sm:inline">
                {filamentCount} Filamen · {bvhTriCount.toLocaleString('id-ID')} tri
              </span>
              <span aria-hidden="true" className="text-slate-500 hidden md:inline">·</span>
              <span className="text-[#94A3B8] hidden md:inline">Orbit · Zoom</span>
            </div>

            {/* Bottom-Left Inductiva Quick 3D Camera Presets Bar (Solid dark background, zero backdrop-blur) */}
            <div className="absolute bottom-2.5 left-2.5 z-10 flex items-center gap-1 rounded-lg bg-[#070B16]/94 border border-white/15 p-1">
              <Camera className="w-3.5 h-3.5 text-[#38BDF8] mx-1 shrink-0 hidden sm:block" />
              {CAMERA_PRESETS_3D.map((cam) => {
                const isActive = activeCameraPreset === cam.id;
                return (
                  <button
                    key={cam.id}
                    type="button"
                    title={cam.title}
                    onClick={() => handleCameraPreset(cam.id)}
                    className={`px-2 py-1 rounded text-[10px] font-mono font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                      isActive
                        ? 'bg-[#2563EB] text-white'
                        : 'text-[#CBD5E1] hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    {cam.label}
                  </button>
                );
              })}
            </div>

            {/* Bottom-Right Ground Effect OR Free-Air Flight Readout */}
            {isGroundVehicle ? (
              <div className="pointer-events-none absolute bottom-2.5 right-2.5 z-10 rounded-lg bg-[#070B16]/92 border border-blue-400/40 px-2.5 py-1 text-[10px] font-mono text-[#93C5FD] hidden md:flex items-center gap-2 tabular-nums">
                <span>Kolong {rideHeightMm} mm</span>
                <span aria-hidden="true" className="text-slate-500">·</span>
                <span>Venturi Cp {telemetry.minUnderbodyCp.toFixed(2)}</span>
                <span aria-hidden="true" className="text-slate-500">·</span>
                <span className="text-[#38BDF8] font-bold">+{telemetry.groundEffectBoostPct}% Downforce</span>
              </div>
            ) : (
              <div className="pointer-events-none absolute bottom-2.5 right-2.5 z-10 rounded-lg bg-[#070B16]/92 border border-cyan-400/35 px-2.5 py-1 text-[10px] font-mono text-[#7DD3FC] hidden md:flex items-center gap-2">
                <span>Aliran Bebas (Melayang Tanpa Penyangga)</span>
              </div>
            )}

            {isLoadingModel && (
              <div className="absolute inset-0 z-20 bg-[#060A14]/85 flex items-center justify-center gap-2.5 text-xs font-mono text-[#7DD3FC]">
                <Loader2 className="w-5 h-5 animate-spin" />
                <span>Membangun struktur MeshBVH &amp; filamen FluidX3D...</span>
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

        {/* Right 4 Cols: 8 Presets, Inductiva CFD Slice Plane, FluidX3D Rakes & Vortices, Sliders & Upload */}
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

            {/* Inductiva Interactive 2D-in-3D CFD Slice Plane */}
            <div className="space-y-2 pt-2 border-t border-white/10">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#F4F1EA] inline-flex items-center gap-1.5">
                  <ScanLine className="w-3.5 h-3.5 text-[#38BDF8]" />
                  Bidang Irisan CFD (Slice Plane)
                </span>
                <div className="inline-flex rounded-lg bg-slate-950/85 border border-white/12 p-0.5 text-[9.5px] font-mono">
                  {(['pressure', 'velocity', 'thermal'] as SliceFieldMode3D[]).map((fm) => (
                    <button
                      key={fm}
                      type="button"
                      onClick={() => {
                        setSliceFieldMode(fm);
                        setLegendOverride(fm);
                      }}
                      className={`px-1.5 py-0.5 rounded cursor-pointer ${
                        sliceFieldMode === fm
                          ? fm === 'pressure'
                            ? 'bg-blue-600 text-white font-bold'
                            : fm === 'thermal'
                            ? 'bg-orange-500 text-slate-950 font-bold'
                            : 'bg-[#2563EB] text-white font-bold'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {fm === 'pressure' ? 'Cp' : fm === 'velocity' ? 'm/s' : '°C'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-4 gap-1">
                {SLICE_AXES_3D.map((ax) => {
                  const active = sliceAxis === ax.id;
                  return (
                    <button
                      key={ax.id}
                      type="button"
                      onClick={() => {
                        setSliceAxis(ax.id);
                        if (ax.id === 'wake_x') setSlicePosition(0.18);
                        else if (ax.id === 'horizontal_y') setSlicePosition(-0.55);
                        else if (ax.id === 'centerline_z') setSlicePosition(0);
                      }}
                      className={`px-1.5 py-1 rounded-lg border text-[10px] font-mono font-bold cursor-pointer transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-cyan-500/25 border-cyan-400 text-cyan-100'
                          : 'bg-slate-950/70 border-white/10 text-[#94A3B8] hover:text-white'
                      }`}
                    >
                      {ax.label}
                    </button>
                  );
                })}
              </div>

              <div className="space-y-0.5">
                <div className="flex items-center justify-between text-[10.5px] font-mono">
                  <span className="text-[#94A3B8]">Posisi Irisan</span>
                  <span className="text-[#7DD3FC] tabular-nums">
                    {sliceAxis === 'off'
                      ? 'Nonaktif'
                      : `${slicePosition >= 0 ? '+' : ''}${Math.round(slicePosition * 100)}%`}
                  </span>
                </div>
                <input
                  type="range"
                  aria-label="Posisi bidang irisan CFD 3D"
                  min={-1}
                  max={1}
                  step={0.04}
                  value={slicePosition}
                  disabled={sliceAxis === 'off'}
                  onChange={(e) => setSlicePosition(Number(e.target.value))}
                  className={`w-full h-1.5 rounded-lg accent-[#38BDF8] ${
                    sliceAxis === 'off' ? 'opacity-35 cursor-not-allowed' : 'cursor-pointer'
                  }`}
                />
              </div>
            </div>

            {/* FluidX3D Seeding Rake, Q-Criterion Vortices & Surface Map */}
            <div className="space-y-2 pt-2 border-t border-white/10">
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-xs font-semibold text-[#F4F1EA] inline-flex items-center gap-1.5">
                  <Flame className="w-3.5 h-3.5 text-[#FB7185]" />
                  FluidX3D Filamen &amp; Surface
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setShowQCriterionVortices((v) => !v)}
                    className={`px-1.5 py-0.5 rounded text-[9.5px] font-mono font-bold cursor-pointer border transition-colors whitespace-nowrap ${
                      showQCriterionVortices
                        ? 'bg-violet-600/30 border-violet-400/75 text-violet-100'
                        : 'bg-slate-950/70 border-white/12 text-slate-400'
                    }`}
                  >
                    Q-Vortex: {showQCriterionVortices ? 'ON' : 'OFF'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowPressureClouds((v) => !v)}
                    className={`px-1.5 py-0.5 rounded text-[9.5px] font-mono font-bold cursor-pointer border transition-colors whitespace-nowrap ${
                      showPressureClouds
                        ? 'bg-blue-600/30 border-blue-400/75 text-blue-100'
                        : 'bg-slate-950/70 border-white/12 text-slate-400'
                    }`}
                  >
                    Awan: {showPressureClouds ? 'ON' : 'OFF'}
                  </button>
                </div>
              </div>

              {/* 4 Organized 3D Seeding Rake Buttons */}
              <div className="grid grid-cols-2 gap-1">
                {RAKE_MODES_3D.map((rk) => {
                  const active = rakeMode === rk.id;
                  return (
                    <button
                      key={rk.id}
                      type="button"
                      onClick={() => setRakeMode(rk.id)}
                      className={`px-2 py-1 rounded-lg border text-[10px] font-mono font-semibold cursor-pointer transition-colors truncate ${
                        active
                          ? 'bg-[#2563EB]/30 border-[#38BDF8] text-white'
                          : 'bg-slate-950/70 border-white/10 text-[#94A3B8] hover:text-white'
                      }`}
                    >
                      {rk.label}
                    </button>
                  );
                })}
              </div>

              {/* Surface Heatmap Mode */}
              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setSurfaceMapMode('pressure');
                    setLegendOverride(null);
                  }}
                  className={`px-2 py-1 rounded-lg border text-[10.5px] font-bold cursor-pointer transition-colors whitespace-nowrap ${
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
                  className={`px-2 py-1 rounded-lg border text-[10.5px] font-bold cursor-pointer transition-colors whitespace-nowrap ${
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
                  className={`px-2 py-1 rounded-lg border text-[10.5px] font-bold cursor-pointer transition-colors whitespace-nowrap ${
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
                  Warna Filamen GLSL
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
                handleCameraPreset('isometric');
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
