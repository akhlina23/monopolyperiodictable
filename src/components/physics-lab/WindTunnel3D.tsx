import React, { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  ArrowDownToLine,
  Box,
  Camera,
  ExternalLink,
  Eye,
  Flame,
  Gauge,
  Layers,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  ScanLine,
  Sparkles,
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
  computePreciseWorldBox,
  disposeObject3D,
  isPresetGroundVehicle3D,
  loadGlbPresetModel,
  loadUploaded3DModel,
} from './windTunnel3DModels';
import {
  BvhFlowFieldBuildResult,
  SliceFieldMode3D,
  SlicePlaneAxis3D,
  StreamlineRakeMode3D,
  buildBvhRk4FlowField,
} from './windTunnel3DFlow';
import {
  CARBON_FIBER_UI_STYLE,
  WIND_TUNNEL_MATERIALS,
  WindTunnelMaterialId,
  WindTunnelMaterialLibrary,
  applyUniformWindTunnelMaterial,
  createWindTunnelMaterialLibrary,
  getWindTunnelMaterialSpec,
  shouldPreserveRubberTires,
  tagRubberTireMeshes,
} from './windTunnelMaterials';
import type { LiveAeroTelemetry } from './WindTunnelAnalyticsDeck';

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
  materialId?: WindTunnelMaterialId;
  onMaterialChange?: (matId: WindTunnelMaterialId) => void;
  onTelemetryChange?: (telemetry: LiveAeroTelemetry) => void;
}

type StreamlineColorMode3D = 'velocity' | 'pressure' | 'thermal';
type CameraPresetId3D = 'isometric' | 'side' | 'rear' | 'top' | 'underbody';
type RotationAxisId = 'x' | 'y' | 'z';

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
  { id: 'isometric', label: 'Isometrik', title: 'Sudut 3/4 Studio Wind Tunnel' },
  { id: 'side', label: 'Samping', title: 'Tampak Samping Aerodinamika & Centerline Slice' },
  { id: 'rear', label: 'Belakang', title: 'Tampak Belakang Wake & Q-Criterion Vortices' },
  { id: 'top', label: 'Atas', title: 'Tampak Atas Planform & Outwash' },
  { id: 'underbody', label: 'Kolong', title: 'Sudut Rendah Ground Effect & Aliran Kolong' },
];

const RAKE_MODES_3D: Array<{ id: StreamlineRakeMode3D; label: string }> = [
  { id: 'full', label: 'Full + Kolong' },
  { id: 'front_wing', label: 'Front Nose' },
  { id: 'roof_canopy', label: 'Roof / Canopy' },
  { id: 'underbody', label: 'Khusus Kolong' },
];

const SLICE_AXES_3D: Array<{ id: SlicePlaneAxis3D; label: string }> = [
  { id: 'centerline_z', label: 'Center Z' },
  { id: 'wake_x', label: 'Wake X' },
  { id: 'horizontal_y', label: 'Horiz Y' },
  { id: 'off', label: 'Off' },
];

const QUICK_ANGLES_45 = [0, 45, 90, 135, 180, 225, 270, 315] as const;

// Pre-allocated math helpers outside render loop (zero per-frame GC)
const _posA = new THREE.Vector3();
const _posB = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _col = new THREE.Color();
const _upX = new THREE.Vector3(1, 0, 0);

function normalizeDeg360(deg: number): number {
  const m = ((deg % 360) + 360) % 360;
  return Math.round(m);
}

function signedAngleDeg(deg360: number): number {
  const n = normalizeDeg360(deg360);
  return n > 180 ? n - 360 : n;
}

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
      : preset === 'shinkansen'
      ? 0.58
      : preset === 'jeep'
      ? 0.28
      : 0.52;
  return Math.pow(norm, 1.35) * scale;
}

function createInductivaStudioFloorTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#080E1B';
    ctx.fillRect(0, 0, 512, 512);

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
          ? new THREE.Vector3(0.28, 0.34, 0)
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
  materialId: propMaterialId,
  onMaterialChange,
  onTelemetryChange,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [internalMaterialId, setInternalMaterialId] = useState<WindTunnelMaterialId>('carbon');
  const activeMaterialId = propMaterialId ?? internalMaterialId;
  const handleSelectMaterial = useCallback(
    (id: WindTunnelMaterialId) => {
      if (onMaterialChange) onMaterialChange(id);
      else setInternalMaterialId(id);
    },
    [onMaterialChange]
  );

  // Default to real 2026 Red Bull RB22 GLB in raw Monochrome Carbon Fiber PBR (NO painted colors!)
  const [activePreset, setActivePreset] = useState<Preset3DId | 'extruded2d' | 'uploaded'>('f1');
  const [modelLabel, setModelLabel] = useState<string>(PRESET_3D_LIST[0].label);

  // Full 360° rotation controls for X (Roll), Y (Yaw), Z (Pitch)
  const [rotXDeg, setRotXDeg] = useState<number>(0);
  const [rotYDeg, setRotYDeg] = useState<number>(0);
  const [rotZDeg, setRotZDeg] = useState<number>(0);
  const [activeRotAxis, setActiveRotAxis] = useState<RotationAxisId>('y');

  // Default surface mode = 'studio' so raw Carbon Fiber / Steel / Aluminium / Clay shines cleanly
  const [surfaceMapMode, setSurfaceMapMode] = useState<SurfaceMapMode3D>('studio');
  const [streamlineColorMode, setStreamlineColorMode] = useState<StreamlineColorMode3D>('velocity');
  const [rakeMode, setRakeMode] = useState<StreamlineRakeMode3D>('full');
  const [sliceAxis, setSliceAxis] = useState<SlicePlaneAxis3D>('centerline_z');
  const [slicePosition, setSlicePosition] = useState<number>(0);
  const [sliceFieldMode, setSliceFieldMode] = useState<SliceFieldMode3D>('velocity');
  const [showQCriterionVortices, setShowQCriterionVortices] = useState<boolean>(true);
  const [showPressureClouds, setShowPressureClouds] = useState<boolean>(false);
  const [activeCameraPreset, setActiveCameraPreset] = useState<CameraPresetId3D | null>('isometric');
  const [fairingCutaway, setFairingCutaway] = useState<boolean>(false);
  const [legendOverride, setLegendOverride] = useState<CfdLegendMode | null>('velocity');
  const [isRunning, setIsRunning] = useState<boolean>(true);
  const [isLoadingModel, setIsLoadingModel] = useState<boolean>(true);
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);
  const [bvhTriCount, setBvhTriCount] = useState<number>(0);
  const [filamentCount, setFilamentCount] = useState<number>(78);

  const initialRho = computeAirDensityKgM3(ambientTempC);
  const initialNu = computeKinematicViscosity(ambientTempC);
  const [telemetry, setTelemetry] = useState<CfdTelemetry>({
    windSpeedMs,
    windSpeedKmh: Math.round(windSpeedMs * 3.6),
    cd: 0.78,
    cl: -2.25,
    dragForceN: Math.round(0.5 * initialRho * windSpeedMs * windSpeedMs * 1.52 * 0.78),
    liftForceN: Math.round(0.5 * initialRho * windSpeedMs * windSpeedMs * 1.52 * -2.25),
    reynolds: (windSpeedMs * 5.4) / initialNu,
    frontalAreaM2: 1.52,
    isDownforce: true,
    flowRegime: 'Ground Effect Venturi · Aliran Kolong Aktif',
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
    matLib: WindTunnelMaterialLibrary;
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
    applyLiveOrientationOnly: () => void;
    applyMaterialOrSurfaceModeOnly: () => void;
    rebuildModel: (source: ModelSource3D) => Promise<void>;
    rebuildStreamlinesAndTelemetry: () => void;
    animateToCameraPreset: (presetId: CameraPresetId3D) => void;
  } | null>(null);

  const loadTokenRef = useRef<number>(0);
  const flowDebounceTimerRef = useRef<number | null>(null);
  const speedDebounceTimerRef = useRef<number | null>(null);

  const windSpeedRef = useRef(windSpeedMs);
  const ambientTempRef = useRef(ambientTempC);
  const rideHeightRef = useRef(rideHeightMm);
  const rotXRef = useRef(rotXDeg);
  const rotYRef = useRef(rotYDeg);
  const rotZRef = useRef(rotZDeg);
  const materialIdRef = useRef<WindTunnelMaterialId>(activeMaterialId);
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
  const modelLabelRef = useRef<string>(modelLabel);
  const onTelemetryChangeRef = useRef(onTelemetryChange);
  onTelemetryChangeRef.current = onTelemetryChange;

  const lastAeroMetricsRef = useRef({
    cd: 0.78,
    cl: -2.25,
    frontalAreaM2: 1.52,
    charLenM: 5.4,
    groundEffect: 0.78,
  });

  useEffect(() => {
    modelLabelRef.current = modelLabel;
  }, [modelLabel]);

  const recomputeTelemetryOnly = useCallback((v: number, tempC: number) => {
    const m = lastAeroMetricsRef.current;
    const matSpec = getWindTunnelMaterialSpec(materialIdRef.current);
    const effectiveCd = Math.max(0.04, m.cd * matSpec.skinFrictionFactor);
    const rho = computeAirDensityKgM3(tempC);
    const nu = computeKinematicViscosity(tempC);
    const q = 0.5 * rho * v * v;
    const dragForceN = Math.round(q * m.frontalAreaM2 * effectiveCd);
    const liftForceN = Math.round(q * m.frontalAreaM2 * m.cl);
    const isAero = !isPresetGroundVehicle3D(presetRef.current);
    const stagFactor =
      presetRef.current === 'spacex'
        ? 1.32
        : presetRef.current === 'f22'
        ? 1.18
        : 0.86 + effectiveCd * 0.35;
    const maxSurfTemp = computeMaxSurfaceTempC(tempC, v, stagFactor);
    const boostPct = Math.round(m.groundEffect * 68);
    const reynolds = (v * m.charLenM) / nu;

    setTelemetry({
      windSpeedMs: v,
      windSpeedKmh: Math.round(v * 3.6),
      cd: Number(effectiveCd.toFixed(3)),
      cl: Number(m.cl.toFixed(3)),
      dragForceN,
      liftForceN,
      reynolds,
      frontalAreaM2: m.frontalAreaM2,
      isDownforce: liftForceN < -10,
      flowRegime: isAero
        ? liftForceN > 40
          ? 'Aliran Bebas 3D · Coandă & Gaya Angkat'
          : 'Aliran Bebas 3D · Stagnasi & Wake Halus'
        : m.groundEffect > 0.38 && liftForceN < -80
        ? `Ground Effect Kolong (+${boostPct}% Downforce)`
        : effectiveCd > 0.52
        ? 'Wake Turbulen 3D · Aliran Kolong & Vorteks'
        : 'Aliran 3D Melekat · Kontur MeshBVH Presisi',
      airDensityKgM3: Number(rho.toFixed(3)),
      ambientTempC: tempC,
      maxSurfaceTempC: Number(maxSurfTemp.toFixed(1)),
      groundEffectBoostPct: boostPct,
      minUnderbodyCp: isAero ? 0 : Number((-0.45 - m.groundEffect * 1.35).toFixed(2)),
      stagnationPressureKpa: Number((q / 1000).toFixed(2)),
    });

    onTelemetryChangeRef.current?.({
      windSpeedMs: v,
      ambientTempC: tempC,
      cd: Number(effectiveCd.toFixed(3)),
      cl: Number(m.cl.toFixed(3)),
      dragForceN,
      liftForceN,
      reynolds,
      frontalAreaM2: m.frontalAreaM2,
      characteristicLengthM: m.charLenM,
      pitchDeg: signedAngleDeg(rotZRef.current),
      yawDeg: signedAngleDeg(rotYRef.current),
      rollDeg: signedAngleDeg(rotXRef.current),
      isGroundVehicle: !isAero,
      groundEffectIntensity: m.groundEffect,
      modelLabel: modelLabelRef.current,
      mode: '3d',
    });
  }, []);

  // Sync wind speed & ambient temperature (with debounced flow-adhesion update!)
  useEffect(() => {
    windSpeedRef.current = windSpeedMs;
    ambientTempRef.current = ambientTempC;
    recomputeTelemetryOnly(windSpeedMs, ambientTempC);

    if (surfaceModeRef.current === 'thermal' && sceneCtxRef.current?.activeModel) {
      sceneCtxRef.current.applyMaterialOrSurfaceModeOnly();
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

    // Debounced rebuild so higher windSpeedMs pulls streamlines tighter onto contours & underbody!
    if (speedDebounceTimerRef.current !== null) {
      window.clearTimeout(speedDebounceTimerRef.current);
    }
    speedDebounceTimerRef.current = window.setTimeout(() => {
      sceneCtxRef.current?.rebuildStreamlinesAndTelemetry();
    }, 150);

    return () => {
      if (speedDebounceTimerRef.current !== null) {
        window.clearTimeout(speedDebounceTimerRef.current);
      }
    };
  }, [windSpeedMs, ambientTempC, recomputeTelemetryOnly]);

  // Instant zero-lag material / surface CFD shader switching
  useEffect(() => {
    materialIdRef.current = activeMaterialId;
    surfaceModeRef.current = surfaceMapMode;
    sceneCtxRef.current?.applyMaterialOrSurfaceModeOnly();
    recomputeTelemetryOnly(windSpeedRef.current, ambientTempRef.current);
  }, [activeMaterialId, surfaceMapMode, recomputeTelemetryOnly]);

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

  // Instant CFD Slice Plane update without rebuilding MeshBVH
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

  // Mount persistent Three.js WebGL Wind Tunnel Studio Scene once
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
    renderer.toneMappingExposure = 1.18;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const matLib = createWindTunnelMaterialLibrary(Math.min(8, maxAniso));

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x050912);
    scene.fog = new THREE.FogExp2(0x050912, 0.032);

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
    controls.minDistance = 2.0;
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

    // 4-Point Aerospace Studio Lighting Rig tuned for monochrome raw Carbon Fiber & Brushed Metal
    const hemiLight = new THREE.HemisphereLight(0xb8d4f5, 0x0f172a, 1.05);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff8ee, 2.25);
    keyLight.position.set(-4.8, 9.2, 5.6);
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

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.48);
    rimLight.position.set(6.8, 4.4, -5.4);
    scene.add(rimLight);

    const underbodyBounce = new THREE.DirectionalLight(0x93c5fd, 0.92);
    underbodyBounce.position.set(0.6, -4.5, 2.2);
    scene.add(underbodyBounce);

    // Studio Floor with Specular Grid Texture
    const floorTex = createInductivaStudioFloorTexture();
    floorTex.anisotropy = Math.min(8, maxAniso);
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

    // Animated Rolling-Road Conveyor Belt (Ground Vehicles)
    const roadCanvas = document.createElement('canvas');
    roadCanvas.width = 256;
    roadCanvas.height = 128;
    const rCtx = roadCanvas.getContext('2d');
    if (rCtx) {
      rCtx.fillStyle = '#0A1120';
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
    roadBeltTex.anisotropy = Math.min(8, maxAniso);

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

    // Carbon-fiber floor trim strips flanking the rolling road
    const tunnelArchitectureGroup = new THREE.Group();
    [-1.72, 1.72].forEach((z) => {
      const trimStrip = new THREE.Mesh(
        new THREE.BoxGeometry(11.4, 0.025, 0.14),
        matLib.tunnelCarbonTrim
      );
      trimStrip.position.set(0.45, 0.004, z);
      tunnelArchitectureGroup.add(trimStrip);
    });

    // Underbody Venturi Ground Effect Suction Glow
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
      opacity: 0.72,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const suctionMesh = new THREE.Mesh(suctionGeo, suctionMat);
    suctionMesh.rotation.x = -Math.PI / 2;
    suctionMesh.position.set(0.18, 0.012, 0);
    scene.add(suctionMesh);

    // Carbon-Fiber Wind Tunnel Intake & Exhaust Structural Frame
    const intakeEdgeMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.95,
      roughness: 0.25,
      metalness: 0.55,
    });

    const buildCarbonTunnelFrame = (xPos: number, isIntake: boolean) => {
      const fGroup = new THREE.Group();
      const w = 5.8;
      const h = 3.55;
      const thick = 0.09;

      const topBar = new THREE.Mesh(new THREE.BoxGeometry(0.16, thick, w + 0.1), matLib.tunnelCarbonTrim);
      topBar.position.set(xPos, h, 0);
      fGroup.add(topBar);

      const botBar = new THREE.Mesh(new THREE.BoxGeometry(0.16, thick, w + 0.1), matLib.tunnelCarbonTrim);
      botBar.position.set(xPos, 0.04, 0);
      fGroup.add(botBar);

      [-w / 2, w / 2].forEach((z) => {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, h, thick), matLib.tunnelCarbonTrim);
        post.position.set(xPos, h / 2, z);
        fGroup.add(post);

        if (isIntake) {
          const glowStrip = new THREE.Mesh(
            new THREE.BoxGeometry(0.025, h - 0.18, 0.02),
            intakeEdgeMat
          );
          glowStrip.position.set(xPos + 0.088, h / 2, z * 0.985);
          fGroup.add(glowStrip);
        }
      });

      if (isIntake) {
        const topGlow = new THREE.Mesh(
          new THREE.BoxGeometry(0.025, 0.02, w - 0.14),
          intakeEdgeMat
        );
        topGlow.position.set(xPos + 0.088, h - 0.048, 0);
        fGroup.add(topGlow);
      }

      tunnelArchitectureGroup.add(fGroup);
    };

    buildCarbonTunnelFrame(-4.68, true);
    buildCarbonTunnelFrame(5.68, false);

    [-2.9, 2.9].forEach((z) => {
      const rail = new THREE.Mesh(
        new THREE.BoxGeometry(10.36, 0.045, 0.045),
        matLib.tunnelCarbonTrim
      );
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

    // InstancedMesh of 240 Crisp Luminous Airflow Micro-Streaks racing along filaments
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

    // Fast 60fps model orientation + grounding without rebuilding BVH
    const applyLiveOrientationOnly = () => {
      const ctx = sceneCtxRef.current;
      if (!ctx || !ctx.activeModel) return;
      const isGroundVeh = isPresetGroundVehicle3D(presetRef.current);

      const rRad = THREE.MathUtils.degToRad(rotXRef.current);
      const yRad = THREE.MathUtils.degToRad(rotYRef.current);
      const pRad = THREE.MathUtils.degToRad(-rotZRef.current);
      modelHolder.rotation.order = 'YXZ';
      modelHolder.rotation.set(rRad, yRad, pRad);
      modelHolder.position.set(0, 0, 0);
      modelHolder.updateMatrixWorld(true);

      const box = computePreciseWorldBox(modelHolder, ctx.activeModel);
      if (!box.isEmpty()) {
        if (isGroundVeh) {
          const rideLiftWorld = ((rideHeightRef.current - 15) / 105) * 0.24;
          modelHolder.position.y = -box.min.y + 0.008 + rideLiftWorld;
        } else {
          const midY = (box.min.y + box.max.y) * 0.5;
          modelHolder.position.y = 1.48 - midY;
        }
        modelHolder.updateMatrixWorld(true);
      }
    };

    // Instant <0.1ms raw material / GPU CFD heatmap switcher (preserves rubber tires for Carbon/Steel/Alu/Ti!)
    const applyMaterialOrSurfaceModeOnly = () => {
      const ctx = sceneCtxRef.current;
      if (!ctx || !ctx.activeModel) return;
      const matId = materialIdRef.current;
      const studioMat = ctx.matLib.materials[matId];
      const isGroundVeh = isPresetGroundVehicle3D(presetRef.current);
      const groundEffect = computeGroundEffectIntensity3D(presetRef.current, rideHeightRef.current);

      // Apply uniform raw monochrome body material while keeping black rubber tires & metallic wheel rims for Carbon/Steel/Alu/Ti
      const keepWheelAccents = shouldPreserveRubberTires(matId);
      applyUniformWindTunnelMaterial(ctx.activeModel, studioMat, {
        rubberMaterial: ctx.matLib.rubberTire,
        keepRubberTires: keepWheelAccents,
        metalRimMaterial: ctx.matLib.metalRim,
        keepMetalRims: keepWheelAccents,
      });

      if (surfaceModeRef.current !== 'studio') {
        applySurfaceCfdMap(ctx.activeModel, surfaceModeRef.current, {
          windDirWorld: new THREE.Vector3(1, 0, 0),
          windSpeedMs: windSpeedRef.current,
          ambientTempC: ambientTempRef.current,
          groundEffectIntensity: groundEffect,
          isGroundVehicle: isGroundVeh,
          studioMaterial: studioMat,
        });
      }
    };

    const rebuildStreamlinesAndTelemetry = () => {
      const ctx = sceneCtxRef.current;
      if (!ctx || !ctx.activeModel) return;

      const isGroundVeh = isPresetGroundVehicle3D(presetRef.current);
      const groundEffect = computeGroundEffectIntensity3D(presetRef.current, rideHeightRef.current);

      applyLiveOrientationOnly();
      const finalBox = computePreciseWorldBox(modelHolder, ctx.activeModel);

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
        ctx.suctionMat.opacity = Math.min(0.88, 0.2 + groundEffect * 0.65);
      } else {
        ctx.suctionMesh.visible = false;
      }

      applyMaterialOrSurfaceModeOnly();

      const targetMeshes: THREE.Mesh[] = [];
      ctx.activeModel.traverse((c) => {
        if ((c as THREE.Mesh).isMesh) {
          targetMeshes.push(c as THREE.Mesh);
        }
      });

      clearFlowVisuals();
      const signedPitch = signedAngleDeg(rotZRef.current);
      const signedYaw = signedAngleDeg(rotYRef.current);

      const built = buildBvhRk4FlowField({
        targetMeshes,
        modelBox: finalBox,
        pitchDeg: signedPitch,
        yawDeg: signedYaw,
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

      const pRad = THREE.MathUtils.degToRad(signedPitch);
      const yRad = THREE.MathUtils.degToRad(signedYaw);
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
          (presetRef.current === 'f1' ? 1.25 : presetRef.current === 'lemans' ? 0.95 : 0.62)
        : 0;
      const cl = presetMeta
        ? Math.max(
            -3.4,
            Math.min(2.4, presetMeta.baseCl + Math.sin(2 * pRad) * 1.15 + groundEffectClDelta)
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

    const rebuildModel = async (source: ModelSource3D) => {
      const ctx = sceneCtxRef.current;
      if (!ctx) return;

      const token = ++loadTokenRef.current;
      setIsLoadingModel(true);

      let nextModel: THREE.Group;
      try {
        if (source.kind === 'preset') {
          presetRef.current = source.presetId;
          // SpaceX cutaway uses the procedural satellite-bay cutaway; all others load the real licensed .glb!
          if (source.presetId === 'spacex' && (source.fairingCutaway ?? fairingCutawayRef.current)) {
            nextModel = buildPreset3DModel('spacex', { fairingCutaway: true });
          } else {
            try {
              nextModel = await loadGlbPresetModel(source.presetId);
            } catch (loadErr) {
              console.warn(`[WindTunnel3D] Fallback ke model prosedural untuk ${source.presetId}:`, loadErr);
              nextModel = buildPreset3DModel(source.presetId, {
                fairingCutaway: source.fairingCutaway ?? fairingCutawayRef.current,
              });
              tagRubberTireMeshes(nextModel, source.presetId);
            }
          }
        } else if (source.kind === 'extruded2d') {
          presetRef.current = 'extruded2d';
          nextModel = buildExtruded2DModel(source.contour);
        } else {
          presetRef.current = 'uploaded';
          nextModel = source.group;
        }
      } catch {
        nextModel = buildPreset3DModel('f1');
        tagRubberTireMeshes(nextModel, 'f1');
      }

      // Guard against stale async resolution if user already clicked another preset
      if (token !== loadTokenRef.current || !sceneCtxRef.current) {
        disposeObject3D(nextModel);
        return;
      }

      if (ctx.activeModel) {
        modelHolder.remove(ctx.activeModel);
        disposeObject3D(ctx.activeModel);
        ctx.activeModel = null;
      }

      // Immediately apply the selected raw monochrome material (with rubber tires & metallic wheel rims for Carbon/Steel/Alu/Ti!)
      const activeMatId = materialIdRef.current;
      const keepWheelAccents = shouldPreserveRubberTires(activeMatId);
      applyUniformWindTunnelMaterial(nextModel, ctx.matLib.materials[activeMatId], {
        rubberMaterial: ctx.matLib.rubberTire,
        keepRubberTires: keepWheelAccents,
        metalRimMaterial: ctx.matLib.metalRim,
        keepMetalRims: keepWheelAccents,
      });

      ctx.activeModel = nextModel;
      modelHolder.add(nextModel);
      rebuildStreamlinesAndTelemetry();

      const isGroundVeh = isPresetGroundVehicle3D(presetRef.current);
      cameraGoal.target.set(0.32, isGroundVeh ? 0.65 : 1.42, 0);
      if (!cameraGoal.active) {
        controls.target.copy(cameraGoal.target);
        controls.update();
      }
      setIsLoadingModel(false);
    };

    sceneCtxRef.current = {
      scene,
      camera,
      controls,
      matLib,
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
      applyLiveOrientationOnly,
      applyMaterialOrSurfaceModeOnly,
      rebuildModel,
      rebuildStreamlinesAndTelemetry,
      animateToCameraPreset,
    };

    if (extrudeSignal && extrudeSignal.contour.length >= 3) {
      setActivePreset('extruded2d');
      setModelLabel(`Extrude 3D: ${extrudeSignal.label}`);
      void rebuildModel({
        kind: 'extruded2d',
        contour: extrudeSignal.contour,
        label: extrudeSignal.label,
        nonce: extrudeSignal.nonce,
      });
    } else {
      void rebuildModel({ kind: 'preset', presetId: 'f1', label: PRESET_3D_LIST[0].label });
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

        if (ctx.roadBeltMesh.visible) {
          ctx.roadBeltTex.offset.x = (ctx.roadBeltTex.offset.x - dt * speedNorm * 1.45) % 1;
        }

        if (ctx.suctionMesh.visible) {
          const ge = lastAeroMetricsRef.current.groundEffect;
          const pulse = 0.92 + 0.08 * Math.sin(flowPhase * 3.2);
          ctx.suctionMat.opacity = Math.min(0.88, (0.2 + ge * 0.65) * pulse);
        }

        const flow = ctx.flowResult;
        if (flow) {
          const activeFlowColor =
            surfaceModeRef.current === 'thermal' ? 'thermal' : streamlineColorRef.current;
          const heatFactor = Math.min(1, 0.25 + Math.pow(speedMs / 100, 1.45) * 0.85);
          const modeInt =
            activeFlowColor === 'pressure' ? 1 : activeFlowColor === 'thermal' ? 2 : 0;

          flow.filamentMaterial.uniforms.uTime.value = flowPhase;
          flow.filamentMaterial.uniforms.uColorMode.value = modeInt;
          flow.filamentMaterial.uniforms.uHeatFactor.value = heatFactor;
          flow.vortexMaterial.uniforms.uTime.value = flowPhase;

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
      loadTokenRef.current++;
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      if (flowDebounceTimerRef.current !== null) window.clearTimeout(flowDebounceTimerRef.current);
      if (speedDebounceTimerRef.current !== null) window.clearTimeout(speedDebounceTimerRef.current);
      ro.disconnect();
      controls.removeEventListener('start', handleControlStart);
      controls.dispose();
      clearFlowVisuals();
      if (sceneCtxRef.current?.activeModel) {
        disposeObject3D(sceneCtxRef.current.activeModel);
      }
      // Dispose tunnel geometry without double-disposing shared matLib material
      tunnelArchitectureGroup.traverse((c) => {
        if ((c as THREE.Mesh).isMesh) {
          (c as THREE.Mesh).geometry?.dispose();
        }
      });
      intakeEdgeMat.dispose();
      matLib.dispose();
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
    setUploadNotice(`Bentuk 2D "${extrudeSignal.label}" di-extrude ke 3D dengan material polos & MeshBVH.`);
    void sceneCtxRef.current.rebuildModel({
      kind: 'extruded2d',
      contour: extrudeSignal.contour,
      label: extrudeSignal.label,
      nonce: extrudeSignal.nonce,
    });
  }, [extrudeSignal]);

  // Instant 60fps orientation preview + debounced zero-lag BVH flow rebuild
  useEffect(() => {
    rotXRef.current = rotXDeg;
    rotYRef.current = rotYDeg;
    rotZRef.current = rotZDeg;
    rideHeightRef.current = rideHeightMm;
    rakeModeRef.current = rakeMode;

    sceneCtxRef.current?.applyLiveOrientationOnly();

    if (flowDebounceTimerRef.current !== null) {
      window.clearTimeout(flowDebounceTimerRef.current);
    }
    flowDebounceTimerRef.current = window.setTimeout(() => {
      sceneCtxRef.current?.rebuildStreamlinesAndTelemetry();
    }, 105);

    return () => {
      if (flowDebounceTimerRef.current !== null) {
        window.clearTimeout(flowDebounceTimerRef.current);
      }
    };
  }, [rotXDeg, rotYDeg, rotZDeg, rideHeightMm, rakeMode]);

  // Toggle SpaceX payload fairing cutaway (switches between real Falcon 9 GLB and satellite cutaway)
  useEffect(() => {
    fairingCutawayRef.current = fairingCutaway;
    if (activePreset === 'spacex' && sceneCtxRef.current) {
      const meta = PRESET_3D_LIST.find((p) => p.id === 'spacex');
      void sceneCtxRef.current.rebuildModel({
        kind: 'preset',
        presetId: 'spacex',
        label: meta?.label ?? 'SpaceX Falcon 9 Block 5',
        fairingCutaway,
      });
    }
  }, [fairingCutaway, activePreset]);

  const handleSelectPreset3D = useCallback((presetId: Preset3DId) => {
    const meta = PRESET_3D_LIST.find((p) => p.id === presetId);
    const label = meta?.label ?? presetId;
    setActivePreset(presetId);
    setModelLabel(label);
    setRotXDeg(0);
    setRotYDeg(0);
    setRotZDeg(0);
    setUploadNotice(null);
    void sceneCtxRef.current?.rebuildModel({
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
    setRotXDeg(0);
    setRotYDeg(0);
    setRotZDeg(0);
    setUploadNotice(`Berhasil meng-extrude "${latest2DLabel}" ke terowongan angin 3D.`);
    void sceneCtxRef.current?.rebuildModel({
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
      setRotXDeg(0);
      setRotYDeg(0);
      setRotZDeg(0);
      setUploadNotice(
        `Model "${cleanName}" dimuat dalam material uji polos (${getWindTunnelMaterialSpec(materialIdRef.current).shortLabel}) & diindeks ke MeshBVH.`
      );
      await sceneCtxRef.current?.rebuildModel({
        kind: 'uploaded',
        group: loadedGroup,
        label: cleanName,
        nonce: Date.now(),
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal memuat model 3D.';
      setUploadNotice(msg);
      setIsLoadingModel(false);
    }
  }, []);

  const handleCameraPreset = useCallback((presetId: CameraPresetId3D) => {
    sceneCtxRef.current?.animateToCameraPreset(presetId);
  }, []);

  const setAxisAngle = (axis: RotationAxisId, deg: number) => {
    const val = normalizeDeg360(deg);
    if (axis === 'x') setRotXDeg(val);
    else if (axis === 'y') setRotYDeg(val);
    else setRotZDeg(val);
  };

  const getAxisAngle = (axis: RotationAxisId): number =>
    axis === 'x' ? rotXDeg : axis === 'y' ? rotYDeg : rotZDeg;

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
  const activePresetMeta =
    activePreset !== 'extruded2d' && activePreset !== 'uploaded'
      ? PRESET_3D_LIST.find((p) => p.id === activePreset) ?? null
      : null;

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Left 8 Cols: 3D WebGL Wind Tunnel Viewport + Material Selector Bar + Attribution */}
        <div className="lg:col-span-8 flex flex-col gap-3 min-w-0">
          {/* Surface Material Selector Ribbon (Carbon Fiber, Steel, Aluminium, Titanium, Plain Clay, Plastic) */}
          <div
            className="rounded-xl border border-slate-500/30 bg-[#080D1A]/95 px-3 py-2 flex flex-wrap items-center justify-between gap-2"
            style={CARBON_FIBER_UI_STYLE}
          >
            <div className="flex items-center gap-1.5 text-[11px] font-mono text-[#CBD5E1]">
              <Sparkles className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" />
              <span className="font-bold text-[#F4F1EA]">Material Model (Polos):</span>
            </div>
            <div className="flex flex-wrap items-center gap-1">
              {WIND_TUNNEL_MATERIALS.map((mat) => {
                const isSelected = activeMaterialId === mat.id;
                return (
                  <button
                    key={mat.id}
                    type="button"
                    title={mat.description}
                    onClick={() => {
                      handleSelectMaterial(mat.id);
                      if (surfaceMapMode !== 'studio') setSurfaceMapMode('studio');
                    }}
                    className={`px-2 py-1 rounded-lg text-[10.5px] font-mono font-semibold border flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                      isSelected
                        ? 'bg-[#2563EB]/30 border-[#38BDF8] text-white shadow-[0_2px_10px_rgba(56,189,248,0.28)]'
                        : 'bg-slate-950/80 border-white/10 text-[#CBD5E1] hover:border-white/30 hover:text-white'
                    }`}
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full border border-white/35 shrink-0"
                      style={{ backgroundColor: mat.swatchHex }}
                    />
                    <span>{mat.shortLabel}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3D WebGL Viewport (zero backdrop-filter over WebGL canvas) */}
          <div className="relative rounded-xl overflow-hidden border border-slate-500/35 bg-[#050912] h-[460px] sm:h-[540px]">
            <div
              ref={mountRef}
              className="w-full h-full"
              aria-label="Viewport 3D WebGL Wind Tunnel dengan model GLB polos, material PBR, MeshBVH dan aliran kolong"
            />

            {/* Left Vertical Dynamic CFD Legend Bar */}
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

            {/* Top-Right Compact Model & Filament Info */}
            <div className="pointer-events-none absolute top-2.5 right-2.5 z-10 rounded-lg bg-[#070B16]/94 border border-white/15 px-3 py-1.5 text-[11px] font-mono text-[#E2E8F0] flex items-center gap-2">
              <span className="font-bold text-[#FBBF24] truncate max-w-[190px]">{modelLabel}</span>
              <span aria-hidden="true" className="text-slate-500">·</span>
              <span className="text-[#7DD3FC] hidden sm:inline">
                {filamentCount} Filamen · {bvhTriCount.toLocaleString('id-ID')} tri
              </span>
              <span aria-hidden="true" className="text-slate-500 hidden md:inline">·</span>
              <span className="text-[#94A3B8] hidden md:inline">
                {getWindTunnelMaterialSpec(activeMaterialId).shortLabel}
              </span>
            </div>

            {/* Bottom-Left Quick 3D Camera Presets Bar */}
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

            {/* Bottom-Right Ground Effect / Underbody Flow Indicator */}
            {isGroundVehicle ? (
              <div className="pointer-events-none absolute bottom-2.5 right-2.5 z-10 rounded-lg bg-[#070B16]/94 border border-blue-400/40 px-2.5 py-1 text-[10px] font-mono text-[#93C5FD] hidden md:flex items-center gap-2 tabular-nums">
                <span>Kolong {rideHeightMm} mm</span>
                <span aria-hidden="true" className="text-slate-500">·</span>
                <span>Venturi Cp {telemetry.minUnderbodyCp.toFixed(2)}</span>
                <span aria-hidden="true" className="text-slate-500">·</span>
                <span className="text-[#38BDF8] font-bold">+{telemetry.groundEffectBoostPct}% Downforce</span>
              </div>
            ) : (
              <div className="pointer-events-none absolute bottom-2.5 right-2.5 z-10 rounded-lg bg-[#070B16]/94 border border-cyan-400/35 px-2.5 py-1 text-[10px] font-mono text-[#7DD3FC] hidden md:flex items-center gap-2">
                <span>Aliran Bebas · Melekat Kontur 3D</span>
              </div>
            )}

            {isLoadingModel && (
              <div className="absolute inset-0 z-20 bg-[#050912]/88 flex items-center justify-center gap-2.5 text-xs font-mono text-[#7DD3FC]">
                <Loader2 className="w-5 h-5 animate-spin" />
                <span>Memuat model 3D GLB polos &amp; mengindeks MeshBVH...</span>
              </div>
            )}
          </div>

          {uploadNotice && (
            <div className="text-xs font-mono text-[#FDE68A] bg-slate-900/80 border border-amber-400/30 rounded-lg px-3 py-2">
              {uploadNotice}
            </div>
          )}

          {/* Creative Commons Attribution Bar for Active Licensed 3D Model */}
          {activePresetMeta && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-950/85 border border-white/10 px-3 py-1.5 text-[11px] font-mono text-[#94A3B8]">
              <span className="truncate">
                Lisensi Model 3D:{' '}
                <strong className="text-[#E2E8F0]">&ldquo;{activePresetMeta.attribution.title}&rdquo;</strong> oleh{' '}
                <span className="text-[#CBD5E1]">{activePresetMeta.attribution.author}</span> (
                <a
                  href={activePresetMeta.attribution.licenseUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-[#7DD3FC] hover:underline"
                >
                  {activePresetMeta.attribution.licenseLabel}
                </a>
                )
              </span>
              <a
                href={activePresetMeta.attribution.sourceUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-[#38BDF8] hover:text-[#7DD3FC] shrink-0"
              >
                <span>Sketchfab</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          )}
        </div>

        {/* Right 4 Cols: 8 Licensed 3D Presets, 360° X/Y/Z Rotation + 45° Presets, CFD Controls & Upload */}
        <div
          className="lg:col-span-4 rounded-xl bg-[#090F1E]/95 border border-slate-500/30 p-3.5 flex flex-col justify-between gap-3"
          style={CARBON_FIBER_UI_STYLE}
        >
          <div className="space-y-3">
            {/* 8 Real Licensed 3D Models */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs font-semibold text-[#F4F1EA]">
                <span className="inline-flex items-center gap-1.5">
                  <Box className="w-3.5 h-3.5 text-[#F59E0B]" />
                  8 Model 3D Terowongan Angin
                </span>
                <span className="font-mono text-[10px] text-[#7DD3FC]">GLB Polos</span>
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
                          : 'bg-slate-950/75 border-white/10 text-[#CBD5E1] hover:border-white/25 hover:text-white'
                      }`}
                    >
                      <div className="truncate">{preset.shortLabel}</div>
                      <div className="text-[9.5px] font-mono text-[#94A3B8] truncate">
                        {preset.isGroundVehicle ? 'Ground + Kolong' : 'Dirgantara · Udara'}
                      </div>
                    </button>
                  );
                })}
              </div>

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
                    Mode Cutaway Fairing Satelit
                  </span>
                  <span className="font-mono text-[10px]">
                    {fairingCutaway ? 'CUTAWAY' : 'GLB UTUH'}
                  </span>
                </button>
              )}
            </div>

            {/* Full 360° X/Y/Z Rotation Controls + 45° Quick-Access Presets */}
            <div className="space-y-2 pt-2 border-t border-white/10">
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-xs font-semibold text-[#F4F1EA] inline-flex items-center gap-1.5">
                  <RotateCw className="w-3.5 h-3.5 text-[#38BDF8]" />
                  Rotasi 360° (X · Y · Z)
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setAxisAngle(activeRotAxis, getAxisAngle(activeRotAxis) - 45)}
                    className="px-1.5 py-0.5 rounded bg-slate-950/85 hover:bg-slate-800 border border-white/15 text-[10px] font-mono font-bold text-[#7DD3FC] cursor-pointer"
                  >
                    −45°
                  </button>
                  <button
                    type="button"
                    onClick={() => setAxisAngle(activeRotAxis, getAxisAngle(activeRotAxis) + 45)}
                    className="px-1.5 py-0.5 rounded bg-slate-950/85 hover:bg-slate-800 border border-white/15 text-[10px] font-mono font-bold text-[#7DD3FC] cursor-pointer"
                  >
                    +45°
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRotXDeg(0);
                      setRotYDeg(0);
                      setRotZDeg(0);
                    }}
                    className="px-1.5 py-0.5 rounded bg-slate-950/85 hover:bg-slate-800 border border-white/15 text-[10px] font-mono text-[#CBD5E1] cursor-pointer"
                  >
                    0°
                  </button>
                </div>
              </div>

              {/* Axis Selector Tabs for 45° Quick Buttons */}
              <div className="grid grid-cols-3 gap-1 font-mono text-[10px]">
                {(
                  [
                    { id: 'x', label: `X Roll ${rotXDeg}°`, color: 'text-rose-300' },
                    { id: 'y', label: `Y Yaw ${rotYDeg}°`, color: 'text-emerald-300' },
                    { id: 'z', label: `Z Pitch ${rotZDeg}°`, color: 'text-amber-300' },
                  ] as const
                ).map((ax) => (
                  <button
                    key={ax.id}
                    type="button"
                    onClick={() => setActiveRotAxis(ax.id)}
                    className={`px-1.5 py-1 rounded-lg border font-bold cursor-pointer transition-colors truncate ${
                      activeRotAxis === ax.id
                        ? 'bg-[#2563EB]/30 border-[#38BDF8] text-white'
                        : `bg-slate-950/75 border-white/10 ${ax.color} hover:border-white/25`
                    }`}
                  >
                    {ax.label}
                  </button>
                ))}
              </div>

              {/* Active Axis 0°–360° Fine Slider */}
              <input
                type="range"
                aria-label={`Rotasi sumbu ${activeRotAxis.toUpperCase()} 0 hingga 360 derajat`}
                min={0}
                max={360}
                step={1}
                value={getAxisAngle(activeRotAxis)}
                onChange={(e) => setAxisAngle(activeRotAxis, Number(e.target.value))}
                className="w-full h-1.5 rounded-lg cursor-pointer accent-[#38BDF8]"
              />

              {/* 45° Quick-Access Buttons (0° .. 315°) */}
              <div className="grid grid-cols-4 gap-1 font-mono text-[10px]">
                {QUICK_ANGLES_45.map((deg) => {
                  const isCurrent = getAxisAngle(activeRotAxis) === deg;
                  return (
                    <button
                      key={deg}
                      type="button"
                      onClick={() => setAxisAngle(activeRotAxis, deg)}
                      className={`py-1 rounded border font-semibold cursor-pointer transition-colors ${
                        isCurrent
                          ? 'bg-[#38BDF8] border-[#7DD3FC] text-slate-950 font-bold'
                          : 'bg-slate-950/75 border-white/10 text-[#CBD5E1] hover:border-white/30 hover:text-white'
                      }`}
                    >
                      {deg}°
                    </button>
                  );
                })}
              </div>
            </div>

            {/* CFD Surface Overlay, Slice Plane & Rake Controls */}
            <div className="space-y-2 pt-2 border-t border-white/10">
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-xs font-semibold text-[#F4F1EA] inline-flex items-center gap-1.5">
                  <Flame className="w-3.5 h-3.5 text-[#FB7185]" />
                  Tampilan Permukaan &amp; Aliran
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
                    Vortex: {showQCriterionVortices ? 'ON' : 'OFF'}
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

              {/* Surface Mode: Material Asli (Polos) | Surface Cp | Thermal °C */}
              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setSurfaceMapMode('studio');
                    setLegendOverride('velocity');
                  }}
                  className={`px-2 py-1 rounded-lg border text-[10.5px] font-bold cursor-pointer transition-colors whitespace-nowrap ${
                    surfaceMapMode === 'studio'
                      ? 'bg-slate-700/70 border-[#38BDF8] text-white'
                      : 'bg-slate-950/75 border-white/10 text-[#94A3B8] hover:text-white'
                  }`}
                >
                  Material Asli
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSurfaceMapMode('pressure');
                    setLegendOverride('pressure');
                  }}
                  className={`px-2 py-1 rounded-lg border text-[10.5px] font-bold cursor-pointer transition-colors whitespace-nowrap ${
                    surfaceMapMode === 'pressure'
                      ? 'bg-blue-600/35 border-blue-400 text-blue-100'
                      : 'bg-slate-950/75 border-white/10 text-[#94A3B8] hover:text-white'
                  }`}
                >
                  Surface Cp
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSurfaceMapMode('thermal');
                    setLegendOverride('thermal');
                  }}
                  className={`px-2 py-1 rounded-lg border text-[10.5px] font-bold cursor-pointer transition-colors whitespace-nowrap ${
                    surfaceMapMode === 'thermal'
                      ? 'bg-orange-500/30 border-orange-400 text-orange-100'
                      : 'bg-slate-950/75 border-white/10 text-[#94A3B8] hover:text-white'
                  }`}
                >
                  Thermal °C
                </button>
              </div>

              {/* 4 Seeding Rake Modes */}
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
                          : 'bg-slate-950/75 border-white/10 text-[#94A3B8] hover:text-white'
                      }`}
                    >
                      {rk.label}
                    </button>
                  );
                })}
              </div>

              {/* Slice Plane Compact Controls */}
              <div className="space-y-1 pt-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-[#CBD5E1] inline-flex items-center gap-1">
                    <ScanLine className="w-3 h-3 text-[#38BDF8]" />
                    Bidang Irisan CFD
                  </span>
                  <div className="inline-flex rounded-lg bg-slate-950/85 border border-white/12 p-0.5 text-[9.5px] font-mono">
                    {(['velocity', 'pressure', 'thermal'] as SliceFieldMode3D[]).map((fm) => (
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
                  {SLICE_AXES_3D.map((ax) => (
                    <button
                      key={ax.id}
                      type="button"
                      onClick={() => {
                        setSliceAxis(ax.id);
                        if (ax.id === 'wake_x') setSlicePosition(0.18);
                        else if (ax.id === 'horizontal_y') setSlicePosition(-0.55);
                        else if (ax.id === 'centerline_z') setSlicePosition(0);
                      }}
                      className={`px-1 py-1 rounded-lg border text-[10px] font-mono font-bold cursor-pointer transition-colors whitespace-nowrap ${
                        sliceAxis === ax.id
                          ? 'bg-cyan-500/25 border-cyan-400 text-cyan-100'
                          : 'bg-slate-950/75 border-white/10 text-[#94A3B8] hover:text-white'
                      }`}
                    >
                      {ax.label}
                    </button>
                  ))}
                </div>
                {sliceAxis !== 'off' && (
                  <input
                    type="range"
                    aria-label="Posisi bidang irisan CFD 3D"
                    min={-1}
                    max={1}
                    step={0.04}
                    value={slicePosition}
                    onChange={(e) => setSlicePosition(Number(e.target.value))}
                    className="w-full h-1.5 rounded-lg accent-[#38BDF8] cursor-pointer"
                  />
                )}
              </div>

              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="text-[#94A3B8] inline-flex items-center gap-1 whitespace-nowrap">
                  <Wind className="w-3 h-3 text-[#38BDF8]" />
                  Warna Filamen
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

            {/* Custom 3D Input Methods: Extrude 2D + Upload .glb/.gltf/.obj/.stl/.blend */}
            <div className="grid grid-cols-2 gap-1.5 pt-2 border-t border-white/10">
              <button
                type="button"
                onClick={handleExtrudeLatest2D}
                className={`px-2 py-1.5 rounded-lg border text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                  activePreset === 'extruded2d'
                    ? 'bg-[#F59E0B] border-[#FBBF24] text-slate-950'
                    : 'bg-slate-950/85 hover:bg-slate-800 border-amber-400/40 text-[#FDE68A]'
                }`}
              >
                <Layers className="w-3.5 h-3.5 shrink-0" />
                <span>Extrude 2D</span>
              </button>

              <input
                ref={fileInputRef}
                type="file"
                accept=".glb,.gltf,.obj,.stl,.blend"
                onChange={handleUpload3DModel}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className={`px-2 py-1.5 rounded-lg border text-[11px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                  activePreset === 'uploaded'
                    ? 'bg-[#2563EB]/30 border-[#38BDF8] text-white'
                    : 'bg-slate-950/85 hover:bg-slate-800 border-white/15 text-[#E2E8F0]'
                }`}
              >
                <Upload className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" />
                <span>Upload 3D / .blend</span>
              </button>
            </div>

            {/* Wind Speed, Ride Height & Ambient Temp Sliders */}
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
                    {ambientTempC > 0 ? `+${ambientTempC}°C` : `${ambientTempC}°C`} ·{' '}
                    {telemetry.airDensityKgM3.toFixed(3)}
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
            </div>
          </div>

          {/* Playback & Reset Controls */}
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
                setRotXDeg(0);
                setRotYDeg(0);
                setRotZDeg(0);
                handleCameraPreset('isometric');
              }}
              className="px-3 py-2 rounded-xl bg-slate-950/85 hover:bg-slate-800 border border-white/12 text-[#E2E8F0] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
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
