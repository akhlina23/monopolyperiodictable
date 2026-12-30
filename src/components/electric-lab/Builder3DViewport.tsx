import React, { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  Focus,
  Maximize2,
  Minimize2,
  Move,
  RotateCw,
  User,
  Wrench,
  X,
} from 'lucide-react';
import { createCoolingTextureBundle } from './cooling3DMaterials';
import {
  BuilderWorldState,
  FacilityEvaluation,
  getEntityEffectiveGridPos,
  getEntityFootprint,
  getSiteRoomDimensions,
  GridPlacement,
  MovableEntityKind,
  normalizeGridRot,
  RackBuild,
  RigBuild,
  RigEvaluation,
  RoomFurnitureItem,
  snapToGrid,
  validateGridPlacement,
} from './builderEngine';
import { AI_GENERATIONS, getPart, SITE_BY_ID } from './builderCatalog';

export interface Builder3DViewportProps {
  world: BuilderWorldState;
  evaluation: FacilityEvaluation;
  selectedId: string | null;
  onSelectEntity: (id: string | null, kind: MovableEntityKind | null) => void;
  onMoveEntity?: (id: string, kind: MovableEntityKind, nextPos: GridPlacement) => void;
  onOpenWorkbench?: (id: string, kind: 'rig' | 'rack') => void;
  onHeavy3DChange?: (active: boolean) => void;
}

type CameraPresetId = 'overview' | 'focus' | 'aisle' | 'top';
type ControlMode = 'orbit' | 'avatar';

interface CarryingState {
  id: string;
  kind: MovableEntityKind;
  label: string;
  rot: 0 | 90 | 180 | 270;
  candidateX: number;
  candidateZ: number;
  valid: boolean;
  reason?: string;
}

interface NearbyEntityPrompt {
  id: string;
  kind: MovableEntityKind;
  label: string;
  canWorkbench: boolean;
}

const UP_AXIS = new THREE.Vector3(0, 1, 0);
const FLOOR_PLANE = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const _planeHit = new THREE.Vector3();

interface CameraGoal {
  pos: THREE.Vector3;
  target: THREE.Vector3;
  active: boolean;
}

const _mouse = new THREE.Vector2();
const _raycaster = new THREE.Raycaster();
const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

function detectSoftwareWebGL(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function createBadgeTexture(
  title: string,
  subtitle: string,
  accentHex: string,
  bgHex = '#0B101B'
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 6;
  ctx.strokeRect(6, 6, 244, 116);
  ctx.fillStyle = accentHex;
  ctx.font = 'bold 24px ui-monospace, monospace';
  ctx.fillText(title, 18, 48);
  ctx.fillStyle = '#F8FAFC';
  ctx.font = 'bold 34px ui-monospace, monospace';
  ctx.fillText(subtitle, 18, 98);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createWoodPlankTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#8B5E3C';
  ctx.fillRect(0, 0, 512, 512);
  const plankH = 64;
  for (let row = 0; row < 8; row++) {
    const y = row * plankH;
    ctx.fillStyle = row % 2 === 0 ? '#9C6B46' : '#855736';
    ctx.fillRect(0, y, 512, plankH - 2);
    ctx.strokeStyle = 'rgba(42, 24, 12, 0.35)';
    ctx.lineWidth = 2;
    ctx.strokeRect(0, y, 512, plankH);
    // Subtle grain lines
    ctx.strokeStyle = 'rgba(255, 224, 188, 0.08)';
    ctx.lineWidth = 1;
    for (let g = 8; g < plankH; g += 10) {
      ctx.beginPath();
      ctx.moveTo(0, y + g);
      ctx.lineTo(512, y + g + Math.sin(row + g) * 2);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  return tex;
}

function createConcreteTileTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#DCE3ED';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = 'rgba(100,116,139,0.22)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 256; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 256);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(256, i);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 16);
  return tex;
}

function createYellowTapeTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#FACC15';
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = '#1E293B';
  for (let x = -64; x < 320; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 22, 0);
    ctx.lineTo(x - 10, 64);
    ctx.lineTo(x - 32, 64);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 1);
  return tex;
}

function createDesertWindowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const sky = ctx.createLinearGradient(0, 0, 0, 170);
  sky.addColorStop(0, '#38BDF8');
  sky.addColorStop(0.65, '#BAE6FD');
  sky.addColorStop(1, '#FDE68A');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 512, 180);

  // Distant desert mesas
  ctx.fillStyle = '#C2410C';
  ctx.beginPath();
  ctx.moveTo(0, 180);
  ctx.lineTo(50, 118);
  ctx.lineTo(150, 118);
  ctx.lineTo(195, 162);
  ctx.lineTo(270, 102);
  ctx.lineTo(410, 102);
  ctx.lineTo(460, 148);
  ctx.lineTo(512, 140);
  ctx.lineTo(512, 180);
  ctx.closePath();
  ctx.fill();

  // Warm sand dunes
  ctx.fillStyle = '#EAB308';
  ctx.fillRect(0, 174, 512, 82);

  // Window mullions
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 504, 248);
  for (let x = 128; x < 512; x += 128) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 256);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSkylineWindowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#1E1B4B');
  grad.addColorStop(0.55, '#312E81');
  grad.addColorStop(1, '#0EA5E9');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  // City skyline silhouette
  const heights = [110, 160, 95, 190, 130, 175, 115, 150, 105];
  heights.forEach((h, i) => {
    const x = i * 56 + 6;
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(x, 256 - h, 46, h);
    ctx.fillStyle = '#FDE047';
    for (let wy = 256 - h + 12; wy < 246; wy += 16) {
      for (let wx = x + 6; wx < x + 38; wx += 12) {
        if ((wx + wy + i) % 3 !== 0) ctx.fillRect(wx, wy, 5, 7);
      }
    }
  });
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 504, 248);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function drawTelemetryCanvas(
  canvas: HTMLCanvasElement,
  world: BuilderWorldState,
  evaluation: FacilityEvaluation
) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  const genSpec = AI_GENERATIONS[Math.max(0, Math.min(AI_GENERATIONS.length - 1, world.aiGen - 1))];

  ctx.fillStyle = '#070D19';
  ctx.fillRect(0, 0, w, h);

  const statusColor = evaluation.breakerOverloaded
    ? '#F43F5E'
    : evaluation.overheatingCount > 0
    ? '#F59E0B'
    : '#22D3EE';

  ctx.strokeStyle = statusColor;
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, w - 16, h - 16);

  ctx.fillStyle = '#0F172A';
  ctx.fillRect(16, 16, w - 32, 42);

  ctx.fillStyle = statusColor;
  ctx.font = 'bold 20px ui-monospace, monospace';
  ctx.fillText(`SILICONFORGE AI · GEN ${world.aiGen}/9 (${genSpec?.name ?? 'AI'})`, 26, 44);

  ctx.fillStyle = '#F8FAFC';
  ctx.font = 'bold 42px ui-monospace, monospace';
  ctx.fillText(`${Math.floor(evaluation.smarts).toLocaleString('en-US')} SMARTS`, 26, 114);

  ctx.fillStyle = '#38BDF8';
  ctx.font = 'bold 24px ui-monospace, monospace';
  ctx.fillText(`${evaluation.totalEffectiveTF.toFixed(1)} TF`, 26, 158);

  ctx.fillStyle = evaluation.breakerOverloaded ? '#FB7185' : '#CBD5E1';
  ctx.fillText(
    `${(evaluation.totalSiteWatts / 1000).toFixed(2)}/${(evaluation.sitePowerLimitWatts / 1000).toFixed(1)} kW`,
    210,
    158
  );

  ctx.fillStyle = evaluation.overheatingCount > 0 ? '#FBBF24' : '#34D399';
  ctx.font = 'bold 20px ui-monospace, monospace';
  const statusLine = evaluation.breakerOverloaded
    ? 'PERINGATAN: BREAKER OVERLOAD'
    : evaluation.overheatingCount > 0
    ? `TERMAL TINGGI · RUANG ${evaluation.roomAmbientC}C · MAX ${evaluation.hottestChipC}C`
    : `OPTIMAL · RUANG ${evaluation.roomAmbientC}C · MAX ${evaluation.hottestChipC}C`;
  ctx.fillText(statusLine, 26, 202);

  // Subtle progress bar at bottom
  ctx.fillStyle = '#1E293B';
  ctx.fillRect(26, 218, w - 52, 14);
  const ratio = Math.max(0.06, Math.min(1, world.aiGen / 9));
  ctx.fillStyle = statusColor;
  ctx.fillRect(26, 218, (w - 52) * ratio, 14);
}

function getEntityDisplayLabel(world: BuilderWorldState, id: string, kind: MovableEntityKind): string {
  if (kind === 'rig') return world.rigs.find((r) => r.id === id)?.name ?? 'PC Rig';
  if (kind === 'rack') return world.racks.find((r) => r.id === id)?.name ?? 'Server Rack';
  if (kind === 'cooler') {
    const u = world.roomCoolers.find((c) => c.id === id);
    return (u && getPart(u.partId)?.name) || 'Pendingin Ruang';
  }
  const f = (world.furniture ?? []).find((item) => item.id === id);
  return f?.name ?? (f && getPart(f.partId)?.name) ?? 'Furnitur';
}

function disposeGroupResources(root: THREE.Object3D) {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) mesh.geometry.dispose();
    if (mesh.material) {
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      mats.forEach((m) => {
        if ((m as THREE.MeshStandardMaterial).map && (m as any).userData?.ownedMap) {
          (m as THREE.MeshStandardMaterial).map?.dispose();
        }
        if ((m as any).userData?.ownedMaterial) {
          m.dispose();
        }
      });
    }
  });
}

export const Builder3DViewport: React.FC<Builder3DViewportProps> = ({
  world,
  evaluation,
  selectedId,
  onSelectEntity,
  onMoveEntity,
  onOpenWorkbench,
  onHeavy3DChange,
}) => {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [cameraPreset, setCameraPreset] = useState<CameraPresetId>('overview');
  const [dockCollapsed, setDockCollapsed] = useState<boolean>(false);
  const [controlMode, setControlMode] = useState<ControlMode>('orbit');
  const [moveMode, setMoveMode] = useState<boolean>(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [carrying, setCarrying] = useState<CarryingState | null>(null);
  const [nearbyPrompt, setNearbyPrompt] = useState<NearbyEntityPrompt | null>(null);

  const worldRef = useRef(world);
  const evalRef = useRef(evaluation);
  const selectedIdRef = useRef(selectedId);
  const onSelectRef = useRef(onSelectEntity);
  const onMoveRef = useRef(onMoveEntity);
  const onWorkbenchRef = useRef(onOpenWorkbench);
  const controlModeRef = useRef<ControlMode>(controlMode);
  const moveModeRef = useRef<boolean>(moveMode);
  const carryingRef = useRef<CarryingState | null>(carrying);

  worldRef.current = world;
  evalRef.current = evaluation;
  selectedIdRef.current = selectedId;
  onSelectRef.current = onSelectEntity;
  onMoveRef.current = onMoveEntity;
  onWorkbenchRef.current = onOpenWorkbench;
  controlModeRef.current = controlMode;
  moveModeRef.current = moveMode;
  carryingRef.current = carrying;

  const sceneSyncRef = useRef<(() => void) | null>(null);
  const telemetryUpdateRef = useRef<(() => void) | null>(null);
  const ghostSyncRef = useRef<((state: CarryingState | null) => void) | null>(null);
  const cameraGoalRef = useRef<CameraGoal>({
    pos: new THREE.Vector3(5.6, 3.8, 6.4),
    target: new THREE.Vector3(0, 0.9, 0),
    active: false,
  });
  const entityAnchorsRef = useRef<
    Map<string, { pos: THREE.Vector3; kind: MovableEntityKind; rot: 0 | 90 | 180 | 270 }>
  >(new Map());

  const selectedRig = world.rigs.find((r) => r.id === selectedId) ?? null;
  const selectedRack = world.racks.find((r) => r.id === selectedId) ?? null;

  const structuralKey = JSON.stringify({
    siteTier: world.siteTier,
    networkSwitches: world.networkSwitches,
    selectedId,
    breakerOverloaded: evaluation.breakerOverloaded,
    rigs: world.rigs.map((r) => ({
      id: r.id,
      c: r.chassisId,
      b: r.boardId,
      cpu: r.cpuId,
      cool: r.cpuCoolerId,
      g: r.gpuIds.length,
      ram: r.ramIds.length,
      s: r.storageIds.length,
      p: r.psuIds.length,
      f: r.fanIds.length,
      pw: r.powerConnected,
      nw: r.networkConnected,
      on: r.poweredOn,
      gp: r.gridPos ? `${r.gridPos.x},${r.gridPos.z},${r.gridPos.rot}` : '',
      th: evaluation.rigEvaluations.find((e) => e.rigId === r.id)?.thermalStatus ?? 'offline',
      ok: evaluation.rigEvaluations.find((e) => e.rigId === r.id)?.canBoot ?? false,
    })),
    racks: world.racks.map((rk) => ({
      id: rk.id,
      t: rk.rackPartId,
      pw: rk.powerConnected,
      fb: rk.fiberConnected,
      cl: rk.coolantConnected,
      gp: rk.gridPos ? `${rk.gridPos.x},${rk.gridPos.z},${rk.gridPos.rot}` : '',
      nCount: rk.nodes.length,
      nSig: rk.nodes.map((n) => `${n.chassisId}:${n.gpuIds.length}:${n.poweredOn ? 1 : 0}`).join(','),
      ok:
        evaluation.rackEvaluations
          .find((re) => re.rackId === rk.id)
          ?.nodeEvaluations.filter((ne) => ne.canBoot).length ?? 0,
      hot:
        evaluation.rackEvaluations
          .find((re) => re.rackId === rk.id)
          ?.nodeEvaluations.some(
            (ne) => ne.thermalStatus === 'overheating' || ne.thermalStatus === 'throttling'
          ) ?? false,
    })),
    coolers: world.roomCoolers.map(
      (c) => `${c.id}:${c.partId}:${c.poweredOn}:${c.gridPos ? `${c.gridPos.x},${c.gridPos.z},${c.gridPos.rot}` : ''}`
    ),
    furniture: (world.furniture ?? []).map(
      (f) => `${f.id}:${f.partId}:${f.gridPos.x},${f.gridPos.z},${f.gridPos.rot}`
    ),
  });

  const beginCarry = useCallback((id: string, kind: MovableEntityKind) => {
    const w = worldRef.current;
    // Wall-mounted industrial fans cannot be carried on the floor grid
    if (kind === 'cooler') {
      const unit = w.roomCoolers.find((c) => c.id === id);
      if (unit?.partId === 'aerocyclone-wall') return;
    }
    const cur = getEntityEffectiveGridPos(w, id, kind);
    const check = validateGridPlacement(w, id, kind, cur);
    const nextCarry: CarryingState = {
      id,
      kind,
      label: getEntityDisplayLabel(w, id, kind),
      rot: cur.rot,
      candidateX: cur.x,
      candidateZ: cur.z,
      valid: check.valid,
      reason: check.reason,
    };
    carryingRef.current = nextCarry;
    setCarrying(nextCarry);
    ghostSyncRef.current?.(nextCarry);
    onSelectRef.current(id, kind);
  }, []);

  const rotateCarrying = useCallback(() => {
    const cur = carryingRef.current;
    if (!cur) return;
    const nextRot = normalizeGridRot(cur.rot + 90);
    const check = validateGridPlacement(worldRef.current, cur.id, cur.kind, {
      x: cur.candidateX,
      z: cur.candidateZ,
      rot: nextRot,
    });
    const updated: CarryingState = {
      ...cur,
      rot: nextRot,
      valid: check.valid,
      reason: check.reason,
    };
    carryingRef.current = updated;
    setCarrying(updated);
    ghostSyncRef.current?.(updated);
  }, []);

  const cancelCarrying = useCallback(() => {
    carryingRef.current = null;
    setCarrying(null);
    ghostSyncRef.current?.(null);
  }, []);

  const confirmCarrying = useCallback(() => {
    const cur = carryingRef.current;
    if (!cur || !cur.valid) return;
    onMoveRef.current?.(cur.id, cur.kind, {
      x: cur.candidateX,
      z: cur.candidateZ,
      rot: cur.rot,
    });
    carryingRef.current = null;
    setCarrying(null);
    ghostSyncRef.current?.(null);
  }, []);

  const toggleFullscreen = useCallback(() => {
    const el = wrapperRef.current;
    if (!el) return;
    if (document.fullscreenElement === el) {
      document.exitFullscreen?.().catch(() => setIsFullscreen(false));
      setIsFullscreen(false);
    } else if (isFullscreen) {
      setIsFullscreen(false);
    } else if (el.requestFullscreen) {
      el.requestFullscreen()
        .then(() => setIsFullscreen(true))
        .catch(() => setIsFullscreen(true));
    } else {
      setIsFullscreen(true);
    }
  }, [isFullscreen]);

  useEffect(() => {
    const onFsChange = () => {
      const el = wrapperRef.current;
      if (!document.fullscreenElement) {
        setIsFullscreen((prev) => (prev && el ? false : prev));
      } else if (document.fullscreenElement === el) {
        setIsFullscreen(true);
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const moveCameraToPreset = (preset: CameraPresetId) => {
    setCameraPreset(preset);
    const goal = cameraGoalRef.current;
    const site = worldRef.current.siteTier;
    const rackCount = worldRef.current.racks.length;

    if (preset === 'focus' && selectedIdRef.current) {
      const anchor = entityAnchorsRef.current.get(selectedIdRef.current)?.pos;
      if (anchor) {
        goal.target.set(anchor.x, anchor.y + 0.85, anchor.z);
        goal.pos.set(anchor.x + 2.1, anchor.y + 1.65, anchor.z + 2.6);
        goal.active = true;
        return;
      }
    }

    if (preset === 'aisle') {
      const zOff = rackCount > 12 ? 6.5 : 3.2;
      goal.target.set(0, 1.25, -4.5);
      goal.pos.set(0, 2.3, zOff);
      goal.active = true;
      return;
    }

    if (preset === 'top') {
      const span = site === 'desert-hall' ? 22 : site === 'large-warehouse' ? 17 : 9.5;
      goal.target.set(0, 0.5, -1.5);
      goal.pos.set(0.2, span, 6.2);
      goal.active = true;
      return;
    }

    // Overview tailored to room size
    const scale =
      site === 'desert-hall'
        ? 2.1
        : site === 'large-warehouse'
        ? 1.75
        : site === 'small-warehouse'
        ? 1.2
        : site === 'apartment-studio'
        ? 1.0
        : 0.86;
    goal.target.set(0, 0.95, site === 'large-warehouse' || site === 'desert-hall' ? -2.2 : -0.4);
    goal.pos.set(5.4 * scale, 3.8 * scale, 5.8 * scale);
    goal.active = true;
  };

  useEffect(() => {
    onHeavy3DChange?.(true);
    return () => {
      onHeavy3DChange?.(false);
    };
  }, [onHeavy3DChange]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const width = Math.max(320, container.clientWidth);
    const height = Math.max(320, container.clientHeight);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b1220);
    scene.fog = new THREE.FogExp2(0x0b1220, 0.015);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envRT = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(44, width / height, 0.12, 160);
    camera.position.set(4.8, 3.3, 5.2);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 0.85, -0.35);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.maxPolarAngle = Math.PI * 0.485;
    controls.minDistance = 1.4;
    controls.maxDistance = 42;
    controls.addEventListener('start', () => {
      cameraGoalRef.current.active = false;
    });

    // Studio & Facility Lighting Rig
    const hemiLight = new THREE.HemisphereLight(0xe0f2fe, 0x1e293b, 1.05);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff5e4, 1.55);
    keyLight.position.set(10, 16, 12);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 55;
      keyLight.shadow.camera.left = -16;
      keyLight.shadow.camera.right = 16;
      keyLight.shadow.camera.top = 16;
      keyLight.shadow.camera.bottom = -16;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.025;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.65);
    rimLight.position.set(-10, 8, -9);
    scene.add(rimLight);

    // Shared procedural textures & materials
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const sharedTextures = createCoolingTextureBundle(maxAniso);
    const woodTex = createWoodPlankTexture();
    woodTex.anisotropy = maxAniso;
    const concreteTex = createConcreteTileTexture();
    concreteTex.anisotropy = maxAniso;
    const tapeTex = createYellowTapeTexture();
    tapeTex.anisotropy = maxAniso;
    const desertWinTex = createDesertWindowTexture();
    const skylineWinTex = createSkylineWindowTexture();
    const vf1200Tex = createBadgeTexture('VOLTFORGE', '1200 W', '#F43F5E', '#12090D');
    const vf6000Tex = createBadgeTexture('VOLTFORGE', '6000 W', '#38BDF8', '#09131F');

    const mats = {
      floorWood: new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.62, metalness: 0.05 }),
      floorConcrete: new THREE.MeshStandardMaterial({
        map: concreteTex,
        color: 0xdbe4ef,
        roughness: 0.68,
        metalness: 0.08,
      }),
      floorDesertWhite: new THREE.MeshStandardMaterial({
        map: concreteTex,
        color: 0xf1f5f9,
        roughness: 0.42,
        metalness: 0.14,
      }),
      rugHome: new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.92, metalness: 0.02 }),
      wallHome: new THREE.MeshStandardMaterial({ color: 0x3a4558, roughness: 0.88, metalness: 0.04 }),
      wallApartment: new THREE.MeshStandardMaterial({ color: 0x263143, roughness: 0.82, metalness: 0.08 }),
      wallWarehouse: new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.72, metalness: 0.35 }),
      wallDesert: new THREE.MeshStandardMaterial({ color: 0xd6cfc2, roughness: 0.78, metalness: 0.1 }),
      ceilingMat: new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.85, metalness: 0.2 }),
      trussSteel: new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.75 }),
      desertWindow: new THREE.MeshBasicMaterial({ map: desertWinTex }),
      skylineWindow: new THREE.MeshBasicMaterial({ map: skylineWinTex }),
      daylightWindow: new THREE.MeshStandardMaterial({
        color: 0xbae6fd,
        emissive: new THREE.Color(0x7dd3fc),
        emissiveIntensity: 0.75,
        roughness: 0.2,
      }),
      tapeMat: new THREE.MeshStandardMaterial({
        map: tapeTex,
        roughness: 0.6,
        metalness: 0.05,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
      darkSteel: new THREE.MeshStandardMaterial({ color: 0x11151d, roughness: 0.4, metalness: 0.7 }),
      rackBodyInst: new THREE.MeshStandardMaterial({ color: 0x151b26, roughness: 0.38, metalness: 0.72 }),
      whiteMonolith: new THREE.MeshPhysicalMaterial({
        color: 0xf1eee6,
        roughness: 0.32,
        metalness: 0.14,
        clearcoat: 0.32,
      }),
      aluminum: new THREE.MeshStandardMaterial({
        color: 0xd4dde9,
        map: sharedTextures.brushedMetalMap,
        roughness: 0.24,
        metalness: 0.88,
      }),
      copperTrim: new THREE.MeshStandardMaterial({ color: 0xc26614, roughness: 0.3, metalness: 0.68 }),
      pcbBlue: new THREE.MeshStandardMaterial({
        color: 0x1d4ed8,
        map: sharedTextures.pcbMap,
        roughness: 0.6,
        metalness: 0.18,
      }),
      ramGreen: new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.38, metalness: 0.35 }),
      gpuShroud: new THREE.MeshStandardMaterial({ color: 0x171e2b, roughness: 0.3, metalness: 0.76 }),
      gpuSilver: new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.26, metalness: 0.84 }),
      cyanGlow: new THREE.MeshStandardMaterial({
        color: 0x22d3ee,
        emissive: new THREE.Color(0x06b6d4),
        emissiveIntensity: 1.85,
        roughness: 0.2,
      }),
      cyanFanBlade: new THREE.MeshStandardMaterial({
        color: 0x2dd4bf,
        emissive: new THREE.Color(0x0d9488),
        emissiveIntensity: 0.42,
        roughness: 0.32,
        metalness: 0.22,
      }),
      industrialBlade: new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.28, metalness: 0.82 }),
      amberGlow: new THREE.MeshStandardMaterial({
        color: 0xfbbf24,
        emissive: new THREE.Color(0xf59e0b),
        emissiveIntensity: 2.0,
        roughness: 0.2,
      }),
      fiberGoldGlow: new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: new THREE.Color(0x0ea5e9),
        emissiveIntensity: 2.1,
        roughness: 0.16,
      }),
      fiberYellowSpine: new THREE.MeshStandardMaterial({
        color: 0xfde047,
        emissive: new THREE.Color(0xeab308),
        emissiveIntensity: 1.5,
        roughness: 0.22,
      }),
      magentaGlow: new THREE.MeshStandardMaterial({
        color: 0xf43f5e,
        emissive: new THREE.Color(0xe11d48),
        emissiveIntensity: 2.2,
        roughness: 0.18,
      }),
      emeraldGlow: new THREE.MeshStandardMaterial({
        color: 0x34d399,
        emissive: new THREE.Color(0x10b981),
        emissiveIntensity: 1.8,
        roughness: 0.2,
      }),
      nodeInstMat: new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: new THREE.Color(0x222222),
        emissiveIntensity: 0.9,
        roughness: 0.25,
        metalness: 0.35,
      }),
      coolantPipeGlow: new THREE.MeshPhysicalMaterial({
        color: 0x38bdf8,
        emissive: new THREE.Color(0x0284c7),
        emissiveIntensity: 1.35,
        roughness: 0.18,
        metalness: 0.15,
        clearcoat: 0.85,
      }),
      coolantManifoldPink: new THREE.MeshStandardMaterial({
        color: 0xf472b6,
        emissive: new THREE.Color(0xdb2777),
        emissiveIntensity: 0.65,
        roughness: 0.28,
        metalness: 0.45,
      }),
      cablePower: new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.85, metalness: 0.08 }),
      cableLan: new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.55, metalness: 0.12 }),
      vf1200Mat: new THREE.MeshStandardMaterial({
        map: vf1200Tex,
        emissive: new THREE.Color(0xef4444),
        emissiveMap: vf1200Tex,
        emissiveIntensity: 0.55,
      }),
      vf6000Mat: new THREE.MeshStandardMaterial({
        map: vf6000Tex,
        emissive: new THREE.Color(0x38bdf8),
        emissiveMap: vf6000Tex,
        emissiveIntensity: 0.55,
      }),
      selectRing: new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.88,
        side: THREE.DoubleSide,
      }),
      contactShadow: new THREE.MeshBasicMaterial({
        map: sharedTextures.contactShadowMap,
        transparent: true,
        depthWrite: false,
        opacity: 0.45,
      }),
      overheatGlow: new THREE.MeshStandardMaterial({
        color: 0xef4444,
        emissive: new THREE.Color(0xdc2626),
        emissiveIntensity: 2.4,
        roughness: 0.25,
      }),
      warningDiamond: new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        emissive: new THREE.Color(0xd97706),
        emissiveIntensity: 1.6,
        roughness: 0.25,
      }),
      ceilingLamp: new THREE.MeshStandardMaterial({
        color: 0xf8fafc,
        emissive: new THREE.Color(0xe0f2fe),
        emissiveIntensity: 2.2,
      }),
    };

    const dynamicRoot = new THREE.Group();
    scene.add(dynamicRoot);

    const spinningFans: Array<{ obj: THREE.Object3D; axis: 'x' | 'y' | 'z'; speed: number }> = [];
    const warningBeacons: THREE.Object3D[] = [];
    const overheatSmokeSources: THREE.Vector3[] = [];
    const clickableProxies: THREE.Object3D[] = [];

    // Overheat smoke particle pool
    const SMOKE_COUNT = 54;
    const smokePositions = new Float32Array(SMOKE_COUNT * 3);
    const smokePhases = new Float32Array(SMOKE_COUNT);
    for (let i = 0; i < SMOKE_COUNT; i++) {
      smokePositions[i * 3 + 1] = -30;
      smokePhases[i] = Math.random();
    }
    const smokeGeo = new THREE.BufferGeometry();
    smokeGeo.setAttribute('position', new THREE.BufferAttribute(smokePositions, 3));
    const smokeMat = new THREE.PointsMaterial({
      map: sharedTextures.smokePuffMap,
      color: 0xfca5a5,
      size: 0.52,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
    });
    const smokePoints = new THREE.Points(smokeGeo, smokeMat);
    smokePoints.frustumCulled = false;
    scene.add(smokePoints);

    const addCable = (
      parent: THREE.Group,
      p0: THREE.Vector3,
      p1: THREE.Vector3,
      mat: THREE.Material,
      radius = 0.016,
      droopY = 0.05
    ) => {
      const mid1 = new THREE.Vector3().lerpVectors(p0, p1, 0.35);
      mid1.y = Math.min(p0.y, p1.y) * 0.4 + droopY;
      const mid2 = new THREE.Vector3().lerpVectors(p0, p1, 0.7);
      mid2.y = droopY;
      const curve = new THREE.CatmullRomCurve3([p0, mid1, mid2, p1]);
      const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 12, radius, 6, false), mat);
      parent.add(mesh);
    };

    const buildFan = (
      radius: number,
      active: boolean,
      axis: 'x' | 'z' = 'x',
      bladeMat: THREE.Material = mats.cyanFanBlade,
      bladeCount = 6,
      speed = 9.0
    ) => {
      const g = new THREE.Group();
      const t = Math.max(0.045, radius * 0.22);
      const frame = new THREE.Mesh(
        new THREE.BoxGeometry(axis === 'x' ? t : radius * 2.15, radius * 2.15, axis === 'z' ? t : radius * 2.15),
        mats.darkSteel
      );
      g.add(frame);

      const rotor = new THREE.Group();
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.26, radius * 0.26, t + 0.012, 12), bladeMat);
      if (axis === 'x') hub.rotation.z = Math.PI / 2;
      else hub.rotation.x = Math.PI / 2;
      rotor.add(hub);

      for (let b = 0; b < bladeCount; b++) {
        const blade = new THREE.Mesh(
          new THREE.BoxGeometry(axis === 'x' ? 0.014 : radius * 0.85, radius * 0.22, axis === 'z' ? 0.014 : radius * 0.85),
          bladeMat
        );
        const angle = (b / bladeCount) * Math.PI * 2;
        if (axis === 'x') {
          blade.position.set(0, Math.sin(angle) * radius * 0.45, Math.cos(angle) * radius * 0.45);
          blade.rotation.x = angle + 0.38;
        } else {
          blade.position.set(Math.cos(angle) * radius * 0.45, Math.sin(angle) * radius * 0.45, 0);
          blade.rotation.z = angle + 0.38;
        }
        rotor.add(blade);
      }
      g.add(rotor);
      if (active) spinningFans.push({ obj: rotor, axis, speed });
      return g;
    };

    // High-Detail Vektor Compact / Pro Tower PC
    const buildPcTower = (
      rig: RigBuild,
      evalInfo: RigEvaluation | undefined,
      pos: THREE.Vector3,
      rotY: number,
      isSelected: boolean,
      wallOutletPos: THREE.Vector3,
      switchPos: THREE.Vector3
    ) => {
      const root = new THREE.Group();
      root.position.copy(pos);
      root.rotation.y = rotY;
      const isPro = rig.chassisId === 'vektor-pro-tower';
      const w = isPro ? 0.92 : 0.76;
      const h = isPro ? 1.06 : 0.88;
      const d = 0.48;
      const running = Boolean(evalInfo?.canBoot);
      const isHot = evalInfo?.thermalStatus === 'overheating' || evalInfo?.thermalStatus === 'throttling';

      const shadow = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.45, d * 1.7), mats.contactShadow);
      shadow.rotation.x = -Math.PI / 2;
      shadow.position.y = 0.008;
      root.add(shadow);

      if (isSelected) {
        const ring = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.72, 28), mats.selectRing);
        ring.rotation.x = -Math.PI / 2;
        ring.position.y = 0.015;
        root.add(ring);
      }

      // Open-left architectural chassis so installed components are unmistakably visible
      const bottom = new THREE.Mesh(new THREE.BoxGeometry(w, 0.04, d), mats.darkSteel);
      bottom.position.y = 0.02;
      bottom.castShadow = !isSoftwareGl;
      root.add(bottom);

      const top = new THREE.Mesh(new THREE.BoxGeometry(w, 0.04, d), mats.darkSteel);
      top.position.y = h - 0.02;
      root.add(top);

      const backWall = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.03), mats.darkSteel);
      backWall.position.set(0, h / 2, -d / 2 + 0.015);
      root.add(backWall);

      const rearPanel = new THREE.Mesh(new THREE.BoxGeometry(0.03, h, d), mats.darkSteel);
      rearPanel.position.set(-w / 2 + 0.015, h / 2, 0);
      root.add(rearPanel);

      const frontPanel = new THREE.Mesh(new THREE.BoxGeometry(0.045, h, d), mats.darkSteel);
      frontPanel.position.set(w / 2 - 0.02, h / 2, 0);
      root.add(frontPanel);

      if (isPro) {
        const copperStrip = new THREE.Mesh(new THREE.BoxGeometry(0.024, h * 0.52, 0.035), mats.copperTrim);
        copperStrip.position.set(w / 2 + 0.008, h * 0.3, d / 2 - 0.02);
        root.add(copperStrip);

        const amberLed = new THREE.Mesh(
          new THREE.BoxGeometry(0.022, h * 0.22, 0.025),
          running ? mats.amberGlow : mats.darkSteel
        );
        amberLed.position.set(w / 2 + 0.01, h * 0.68, d / 2 - 0.02);
        root.add(amberLed);
      }

      const shroud = new THREE.Mesh(new THREE.BoxGeometry(w - 0.06, 0.02, d - 0.06), mats.darkSteel);
      shroud.position.set(0, 0.25, 0);
      root.add(shroud);

      if (rig.boardId) {
        const mobo = new THREE.Mesh(new THREE.BoxGeometry(w * 0.48, h * 0.56, 0.022), mats.pcbBlue);
        mobo.position.set(-w * 0.14, h * 0.6, -d / 2 + 0.045);
        root.add(mobo);
      }

      rig.ramIds.slice(0, 4).forEach((_, idx) => {
        const ram = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.22, 0.045), mats.ramGreen);
        ram.position.set(-w * 0.01 + idx * 0.042, h * 0.72, -d / 2 + 0.075);
        root.add(ram);
      });

      if (rig.cpuId) {
        const cpuPlate = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.025), mats.aluminum);
        cpuPlate.position.set(-w * 0.19, h * 0.73, -d / 2 + 0.065);
        root.add(cpuPlate);
      }
      if (rig.cpuCoolerId) {
        const heatsink = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.21, 0.16), mats.aluminum);
        heatsink.position.set(-w * 0.19, h * 0.73, -d / 2 + 0.15);
        root.add(heatsink);
        const coolerFan = buildFan(0.082, running, 'x');
        coolerFan.position.set(-w * 0.09, h * 0.73, -d / 2 + 0.15);
        root.add(coolerFan);
      }

      rig.gpuIds.slice(0, 2).forEach((gpuId, idx) => {
        const gpuPart = getPart(gpuId);
        const gpuGroup = new THREE.Group();
        const gpuBody = new THREE.Mesh(new THREE.BoxGeometry(w * 0.52, 0.085, 0.24), mats.gpuShroud);
        gpuGroup.add(gpuBody);

        const accentMat = isHot
          ? mats.overheatGlow
          : running
          ? gpuPart?.id === 'kinetix-studio-110'
            ? mats.magentaGlow
            : mats.cyanGlow
          : mats.darkSteel;
        const ledStrip = new THREE.Mesh(new THREE.BoxGeometry(w * 0.44, 0.014, 0.014), accentMat);
        ledStrip.position.set(0.01, -0.028, 0.122);
        gpuGroup.add(ledStrip);

        gpuGroup.position.set(-w * 0.12, h * 0.49 - idx * 0.135, -d / 2 + 0.17);
        root.add(gpuGroup);
      });

      if (rig.psuIds.length > 0) {
        const psu = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.17, 0.28), mats.darkSteel);
        psu.position.set(-w * 0.27, 0.125, 0);
        root.add(psu);
        const badge = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.11), mats.vf1200Mat);
        badge.position.set(-w * 0.27, 0.125, 0.142);
        root.add(badge);
      }

      if (rig.storageIds.length > 0) {
        const ssd = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.045, 0.16), mats.aluminum);
        ssd.position.set(w * 0.12, 0.18, 0.04);
        root.add(ssd);
      }

      rig.fanIds.slice(0, 3).forEach((_, idx) => {
        const f = buildFan(0.095, running, 'x');
        if (idx === 0) f.position.set(-w / 2 + 0.055, h * 0.74, 0);
        else f.position.set(w / 2 - 0.065, h * 0.65 - (idx - 1) * 0.25, 0);
        root.add(f);
      });

      if (rig.powerConnected) {
        const pStart = new THREE.Vector3(-w / 2, 0.14, -0.05).applyAxisAngle(UP_AXIS, rotY).add(pos);
        addCable(dynamicRoot, pStart, wallOutletPos, mats.cablePower, 0.016, 0.04);
      }
      if (rig.networkConnected) {
        const nStart = new THREE.Vector3(-w / 2, 0.56, -0.08).applyAxisAngle(UP_AXIS, rotY).add(pos);
        addCable(dynamicRoot, nStart, switchPos, mats.cableLan, 0.013, 0.03);
      }

      if (!running || (evalInfo?.issues.some((i) => i.severity === 'error') ?? false)) {
        const diamond = new THREE.Mesh(new THREE.OctahedronGeometry(0.08), mats.warningDiamond);
        diamond.position.set(0, h + 0.22, 0);
        root.add(diamond);
        warningBeacons.push(diamond);
      }
      if (isHot) overheatSmokeSources.push(new THREE.Vector3(pos.x, pos.y + h * 0.9, pos.z));

      const proxy = new THREE.Mesh(
        new THREE.BoxGeometry(w + 0.18, h + 0.18, d + 0.24),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      proxy.position.y = h / 2;
      proxy.userData = { entityId: rig.id, entityKind: 'rig' as MovableEntityKind };
      root.add(proxy);
      clickableProxies.push(proxy);
      entityAnchorsRef.current.set(rig.id, {
        pos: pos.clone(),
        kind: 'rig',
        rot: normalizeGridRot((rotY * 180) / Math.PI),
      });

      dynamicRoot.add(root);
    };

    // High-Detail Vektor Frame-6 Open-Frame Multi-GPU Lattice Rig
    const buildOpenFrameRig = (
      rig: RigBuild,
      evalInfo: RigEvaluation | undefined,
      pos: THREE.Vector3,
      rotY: number,
      isSelected: boolean,
      wallOutletPos: THREE.Vector3,
      switchPos: THREE.Vector3
    ) => {
      const root = new THREE.Group();
      root.position.copy(pos);
      root.rotation.y = rotY;
      const w = 1.24;
      const h = 0.86;
      const d = 0.68;
      const running = Boolean(evalInfo?.canBoot);
      const isHot = evalInfo?.thermalStatus === 'overheating' || evalInfo?.thermalStatus === 'throttling';

      const shadow = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.3, d * 1.45), mats.contactShadow);
      shadow.rotation.x = -Math.PI / 2;
      shadow.position.y = 0.008;
      root.add(shadow);

      if (isSelected) {
        const ring = new THREE.Mesh(new THREE.RingGeometry(0.76, 0.86, 28), mats.selectRing);
        ring.rotation.x = -Math.PI / 2;
        ring.position.y = 0.015;
        root.add(ring);
      }

      const railT = 0.032;
      const railGeoX = new THREE.BoxGeometry(w, railT, railT);
      const railGeoY = new THREE.BoxGeometry(railT, h, railT);
      const railGeoZ = new THREE.BoxGeometry(railT, railT, d);

      [-1, 1].forEach((sy) => {
        [-1, 1].forEach((sz) => {
          const rx = new THREE.Mesh(railGeoX, mats.aluminum);
          rx.position.set(0, sy < 0 ? railT / 2 : h - railT / 2, (sz * d) / 2);
          root.add(rx);
        });
      });
      [-1, 1].forEach((sx) => {
        [-1, 1].forEach((sz) => {
          const ry = new THREE.Mesh(railGeoY, mats.aluminum);
          ry.position.set((sx * w) / 2, h / 2, (sz * d) / 2);
          root.add(ry);
        });
      });
      [-1, 1].forEach((sx) => {
        [-1, 1].forEach((sy) => {
          const rz = new THREE.Mesh(railGeoZ, mats.aluminum);
          rz.position.set((sx * w) / 2, sy < 0 ? railT / 2 : h - railT / 2, 0);
          root.add(rz);
        });
      });

      const copperBar = new THREE.Mesh(new THREE.BoxGeometry(w - 0.08, 0.035, 0.04), mats.copperTrim);
      copperBar.position.set(0, h - 0.14, d / 2 - 0.08);
      root.add(copperBar);

      if (rig.boardId) {
        const mobo = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.025, 0.46), mats.pcbBlue);
        mobo.position.set(0.22, 0.06, 0);
        root.add(mobo);
      }
      rig.ramIds.slice(0, 4).forEach((_, idx) => {
        const ram = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.11, 0.2), mats.ramGreen);
        ram.position.set(0.02 + idx * 0.036, 0.12, 0.04);
        root.add(ram);
      });
      if (rig.cpuCoolerId) {
        const cooler = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.22, 0.16), mats.aluminum);
        cooler.position.set(0.28, 0.18, 0.02);
        root.add(cooler);
      }
      rig.psuIds.slice(0, 2).forEach((_, idx) => {
        const psu = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.18, 0.24), mats.darkSteel);
        psu.position.set(-0.36, 0.13, -0.14 + idx * 0.28);
        root.add(psu);
      });

      const gpuCount = Math.min(6, rig.gpuIds.length);
      for (let i = 0; i < gpuCount; i++) {
        const gx = -w * 0.39 + i * (w * 0.156);
        const gpu = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.34, 0.44), mats.gpuSilver);
        gpu.position.set(gx, h - 0.26, 0);
        gpu.castShadow = !isSoftwareGl;
        root.add(gpu);

        const led = new THREE.Mesh(
          new THREE.BoxGeometry(0.018, 0.018, 0.36),
          isHot ? mats.overheatGlow : running ? mats.cyanGlow : mats.darkSteel
        );
        led.position.set(gx, h - 0.085, 0);
        root.add(led);
      }

      if (rig.powerConnected) {
        const pStart = new THREE.Vector3(-0.36, 0.12, -d / 2).applyAxisAngle(UP_AXIS, rotY).add(pos);
        addCable(dynamicRoot, pStart, wallOutletPos, mats.cablePower, 0.016, 0.03);
      }
      if (rig.networkConnected) {
        const nStart = new THREE.Vector3(0.25, 0.08, -d / 2).applyAxisAngle(UP_AXIS, rotY).add(pos);
        addCable(dynamicRoot, nStart, switchPos, mats.cableLan, 0.013, 0.025);
      }

      if (!running || (evalInfo?.issues.some((i) => i.severity === 'error') ?? false)) {
        const diamond = new THREE.Mesh(new THREE.OctahedronGeometry(0.085), mats.warningDiamond);
        diamond.position.set(0, h + 0.22, 0);
        root.add(diamond);
        warningBeacons.push(diamond);
      }
      if (isHot) overheatSmokeSources.push(new THREE.Vector3(pos.x, pos.y + h, pos.z));

      const proxy = new THREE.Mesh(
        new THREE.BoxGeometry(w + 0.16, h + 0.16, d + 0.16),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      proxy.position.y = h / 2;
      proxy.userData = { entityId: rig.id, entityKind: 'rig' as MovableEntityKind };
      root.add(proxy);
      clickableProxies.push(proxy);
      entityAnchorsRef.current.set(rig.id, {
        pos: pos.clone(),
        kind: 'rig',
        rot: normalizeGridRot((rotY * 180) / Math.PI),
      });

      dynamicRoot.add(root);
    };

    // Detailed Hero Monolith R4-Air / R4-Hydro Server Rack (used for small counts & selected rack)
    const buildDetailedServerRack = (
      rack: RackBuild,
      pos: THREE.Vector3,
      rotY: number,
      isSelected: boolean,
      ceilingY: number
    ) => {
      const root = new THREE.Group();
      root.position.copy(pos);
      root.rotation.y = rotY;
      const isLiquid = rack.rackPartId === 'monolith-r4-hydro';
      const w = 1.05;
      const h = 2.38;
      const d = 1.05;

      const rackEval = evalRef.current.rackEvaluations.find((re) => re.rackId === rack.id);
      const anyRunning = rackEval?.nodeEvaluations.some((n) => n.canBoot) ?? false;
      const anyOverheat =
        rackEval?.nodeEvaluations.some(
          (n) => n.thermalStatus === 'overheating' || n.thermalStatus === 'throttling'
        ) ?? false;

      if (isSelected) {
        const ring = new THREE.Mesh(new THREE.RingGeometry(0.84, 0.96, 28), mats.selectRing);
        ring.rotation.x = -Math.PI / 2;
        ring.position.y = 0.018;
        root.add(ring);
      }

      const cabinet = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mats.darkSteel);
      cabinet.position.y = h / 2;
      cabinet.castShadow = !isSoftwareGl;
      cabinet.receiveShadow = !isSoftwareGl;
      root.add(cabinet);

      if (isLiquid) {
        [-1, 1].forEach((sx) => {
          const rail = new THREE.Mesh(
            new THREE.BoxGeometry(0.028, h - 0.14, 0.028),
            rack.coolantConnected ? mats.cyanGlow : mats.amberGlow
          );
          rail.position.set(sx * (w / 2 - 0.03), h / 2, d / 2 + 0.01);
          root.add(rail);
        });
      }

      for (let slot = 0; slot < 4; slot++) {
        const node = rack.nodes[slot];
        const y = 0.42 + slot * 0.48;
        if (!node) {
          const blank = new THREE.Mesh(new THREE.BoxGeometry(w - 0.16, 0.36, 0.04), mats.gpuShroud);
          blank.position.set(0, y, d / 2 - 0.01);
          root.add(blank);
          continue;
        }
        const nEval = rackEval?.nodeEvaluations.find((ne) => ne.rigId === node.id);
        const nodeOk = Boolean(nEval?.canBoot);
        const is8Z = node.chassisId === 'monolith-hydro-8z';

        const face = new THREE.Mesh(
          new THREE.BoxGeometry(w - 0.14, 0.4, 0.08),
          is8Z ? mats.whiteMonolith : mats.gpuShroud
        );
        face.position.set(0, y, d / 2 + 0.01);
        root.add(face);

        const ventMat =
          nEval?.thermalStatus === 'overheating'
            ? mats.overheatGlow
            : !nodeOk
            ? mats.darkSteel
            : node.chassisId === 'monolith-hydro-8z' || node.chassisId === 'monolith-hydro-8x'
            ? mats.magentaGlow
            : node.chassisId === 'monolith-hydro-8a'
            ? mats.cyanGlow
            : mats.emeraldGlow;

        for (let b = 0; b < 6; b++) {
          const bar = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.16, 0.025), ventMat);
          bar.position.set(-0.27 + b * 0.108, y + 0.03, d / 2 + 0.055);
          bar.rotation.z = -0.22;
          root.add(bar);
        }
      }

      const dropH = Math.max(0.6, ceilingY - h - 0.25);
      if (rack.powerConnected) {
        const drop = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, dropH, 8), mats.cablePower);
        drop.position.set(-0.22, h + dropH / 2, -0.15);
        root.add(drop);
      }
      if (rack.fiberConnected) {
        const fiber = new THREE.Mesh(
          new THREE.CylinderGeometry(0.018, 0.018, dropH, 8),
          worldRef.current.siteTier === 'desert-hall' ? mats.fiberYellowSpine : mats.fiberGoldGlow
        );
        fiber.position.set(0.0, h + dropH / 2, -0.15);
        root.add(fiber);
      }
      if (isLiquid && rack.coolantConnected) {
        const pipeSupply = new THREE.Mesh(
          new THREE.CylinderGeometry(0.034, 0.034, dropH, 8),
          mats.coolantPipeGlow
        );
        pipeSupply.position.set(0.24, h + dropH / 2, -0.15);
        root.add(pipeSupply);

        const pipeReturn = new THREE.Mesh(
          new THREE.CylinderGeometry(0.028, 0.028, dropH, 8),
          mats.coolantManifoldPink
        );
        pipeReturn.position.set(0.35, h + dropH / 2, -0.15);
        root.add(pipeReturn);
      }

      if ((rackEval?.rackIssues.length ?? 0) > 0 || (!anyRunning && rack.nodes.length > 0)) {
        const diamond = new THREE.Mesh(new THREE.OctahedronGeometry(0.11), mats.warningDiamond);
        diamond.position.set(0, h + 0.25, d / 2);
        root.add(diamond);
        warningBeacons.push(diamond);
      }
      if (anyOverheat) overheatSmokeSources.push(new THREE.Vector3(pos.x, pos.y + h + 0.1, pos.z));

      const proxy = new THREE.Mesh(
        new THREE.BoxGeometry(w + 0.18, h + 0.15, d + 0.18),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      proxy.position.y = h / 2;
      proxy.userData = { entityId: rack.id, entityKind: 'rack' as MovableEntityKind };
      root.add(proxy);
      clickableProxies.push(proxy);
      entityAnchorsRef.current.set(rack.id, {
        pos: pos.clone(),
        kind: 'rack',
        rot: normalizeGridRot((rotY * 180) / Math.PI),
      });

      dynamicRoot.add(root);
    };

    // High-Performance InstancedMesh Rack Hall Renderer (handles 10 to 120+ racks in ~5 draw calls!)
    const buildInstancedRackHall = (
      items: Array<{ rack: RackBuild; pos: THREE.Vector3; rotY: number }>,
      ceilingY: number
    ) => {
      if (items.length === 0) return;
      const w = 1.05;
      const h = 2.38;
      const d = 1.05;
      const dropH = Math.max(0.6, ceilingY - h - 0.25);

      const cabGeo = new THREE.BoxGeometry(w, h, d);
      const cabInst = new THREE.InstancedMesh(cabGeo, mats.rackBodyInst, items.length);
      cabInst.frustumCulled = false;

      const railGeo = new THREE.BoxGeometry(0.032, h - 0.14, 0.032);
      const railInst = new THREE.InstancedMesh(railGeo, mats.cyanGlow, items.length * 2);
      railInst.frustumCulled = false;

      const nodeGeo = new THREE.BoxGeometry(w - 0.18, 0.34, 0.07);
      const nodeInst = new THREE.InstancedMesh(nodeGeo, mats.nodeInstMat, items.length * 4);
      nodeInst.frustumCulled = false;

      const pipeGeo = new THREE.CylinderGeometry(0.032, 0.032, dropH, 6);
      const pipeInst = new THREE.InstancedMesh(pipeGeo, mats.coolantPipeGlow, items.length);
      pipeInst.frustumCulled = false;

      const fiberGeo = new THREE.CylinderGeometry(0.018, 0.018, dropH, 6);
      const fiberInst = new THREE.InstancedMesh(
        fiberGeo,
        worldRef.current.siteTier === 'desert-hall' ? mats.fiberYellowSpine : mats.fiberGoldGlow,
        items.length
      );
      fiberInst.frustumCulled = false;

      let railIdx = 0;
      let nodeIdx = 0;
      const _localOff = new THREE.Vector3();

      items.forEach(({ rack, pos, rotY }, i) => {
        const rackEval = evalRef.current.rackEvaluations.find((re) => re.rackId === rack.id);
        const isLiquid = rack.rackPartId === 'monolith-r4-hydro';

        // Cabinet body
        _dummy.position.set(pos.x, h / 2, pos.z);
        _dummy.rotation.set(0, rotY, 0);
        _dummy.scale.set(1, 1, 1);
        _dummy.updateMatrix();
        cabInst.setMatrixAt(i, _dummy.matrix);

        // Twin cyan edge LED rails if liquid rack
        [-1, 1].forEach((sx) => {
          if (isLiquid && rack.coolantConnected) {
            _localOff.set(sx * (w / 2 - 0.03), h / 2, d / 2 + 0.01).applyAxisAngle(UP_AXIS, rotY);
            _dummy.position.set(pos.x + _localOff.x, _localOff.y, pos.z + _localOff.z);
            _dummy.rotation.set(0, rotY, 0);
            _dummy.scale.set(1, 1, 1);
          } else {
            _dummy.position.set(0, -50, 0);
            _dummy.scale.set(0.001, 0.001, 0.001);
          }
          _dummy.updateMatrix();
          railInst.setMatrixAt(railIdx++, _dummy.matrix);
        });

        // Overhead chilled water pipe
        if (isLiquid && rack.coolantConnected) {
          _localOff.set(0.24, h + dropH / 2, -0.15).applyAxisAngle(UP_AXIS, rotY);
          _dummy.position.set(pos.x + _localOff.x, _localOff.y, pos.z + _localOff.z);
          _dummy.rotation.set(0, rotY, 0);
          _dummy.scale.set(1, 1, 1);
        } else {
          _dummy.position.set(0, -50, 0);
          _dummy.scale.set(0.001, 0.001, 0.001);
        }
        _dummy.updateMatrix();
        pipeInst.setMatrixAt(i, _dummy.matrix);

        // Overhead Fiber Spine drop
        if (rack.fiberConnected) {
          _localOff.set(0, h + dropH / 2, -0.15).applyAxisAngle(UP_AXIS, rotY);
          _dummy.position.set(pos.x + _localOff.x, _localOff.y, pos.z + _localOff.z);
          _dummy.rotation.set(0, rotY, 0);
          _dummy.scale.set(1, 1, 1);
        } else {
          _dummy.position.set(0, -50, 0);
          _dummy.scale.set(0.001, 0.001, 0.001);
        }
        _dummy.updateMatrix();
        fiberInst.setMatrixAt(i, _dummy.matrix);

        // 4 Node Front Slots with status color
        for (let s = 0; s < 4; s++) {
          const node = rack.nodes[s];
          const y = 0.42 + s * 0.48;
          _localOff.set(0, y, d / 2 + 0.02).applyAxisAngle(UP_AXIS, rotY);
          _dummy.position.set(pos.x + _localOff.x, _localOff.y, pos.z + _localOff.z);
          _dummy.rotation.set(0, rotY, 0);
          _dummy.scale.set(1, 1, 1);
          _dummy.updateMatrix();
          nodeInst.setMatrixAt(nodeIdx, _dummy.matrix);

          if (!node) {
            _color.setHex(0x1f2937);
          } else {
            const nEval = rackEval?.nodeEvaluations.find((ne) => ne.rigId === node.id);
            if (nEval?.thermalStatus === 'overheating') _color.setHex(0xef4444);
            else if (!nEval?.canBoot) _color.setHex(0x475569);
            else if (node.chassisId === 'monolith-hydro-8z' || node.chassisId === 'monolith-hydro-8x')
              _color.setHex(0xf43f5e);
            else if (node.chassisId === 'monolith-hydro-8a') _color.setHex(0x06b6d4);
            else _color.setHex(0x10b981);
          }
          nodeInst.setColorAt(nodeIdx, _color);
          nodeIdx++;
        }

        // Clickable invisible proxy per rack
        const proxy = new THREE.Mesh(
          new THREE.BoxGeometry(w + 0.14, h + 0.1, d + 0.14),
          new THREE.MeshBasicMaterial({ visible: false })
        );
        proxy.position.set(pos.x, h / 2, pos.z);
        proxy.rotation.y = rotY;
        proxy.userData = { entityId: rack.id, entityKind: 'rack' as MovableEntityKind };
        dynamicRoot.add(proxy);
        clickableProxies.push(proxy);
        entityAnchorsRef.current.set(rack.id, {
          pos: pos.clone(),
          kind: 'rack',
          rot: normalizeGridRot((rotY * 180) / Math.PI),
        });
      });

      cabInst.instanceMatrix.needsUpdate = true;
      railInst.instanceMatrix.needsUpdate = true;
      nodeInst.instanceMatrix.needsUpdate = true;
      if (nodeInst.instanceColor) nodeInst.instanceColor.needsUpdate = true;
      pipeInst.instanceMatrix.needsUpdate = true;
      fiberInst.instanceMatrix.needsUpdate = true;

      dynamicRoot.add(cabInst, railInst, nodeInst, pipeInst, fiberInst);
    };

    // Room Cooling Units (AeroBox Floor Fan / AeroCryo 30kW CRAC / AeroCyclone Giant Wall Exhaust Fan)
    const buildRoomCooler = (
      unitId: string,
      partId: 'aerobox-fan' | 'aerocryo-30' | 'aerocyclone-wall',
      poweredOn: boolean,
      pos: THREE.Vector3,
      rotY = 0,
      isSelected = false
    ) => {
      const root = new THREE.Group();
      root.position.copy(pos);
      root.rotation.y = rotY;

      if (isSelected && partId !== 'aerocyclone-wall') {
        const ring = new THREE.Mesh(new THREE.RingGeometry(0.56, 0.66, 24), mats.selectRing);
        ring.rotation.x = -Math.PI / 2;
        ring.position.y = 0.016;
        root.add(ring);
      }

      if (partId === 'aerobox-fan') {
        const base = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.04, 0.34), mats.darkSteel);
        base.position.y = 0.02;
        root.add(base);
        const box = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.58, 0.2), mats.whiteMonolith);
        box.position.y = 0.33;
        box.castShadow = !isSoftwareGl;
        root.add(box);
        const fan = buildFan(0.23, poweredOn, 'z', mats.cyanFanBlade, 5, 11);
        fan.position.set(0, 0.33, 0.08);
        root.add(fan);

        const proxy = new THREE.Mesh(
          new THREE.BoxGeometry(0.75, 0.72, 0.5),
          new THREE.MeshBasicMaterial({ visible: false })
        );
        proxy.position.y = 0.36;
        proxy.userData = { entityId: unitId, entityKind: 'cooler' as MovableEntityKind };
        root.add(proxy);
        clickableProxies.push(proxy);
        entityAnchorsRef.current.set(unitId, {
          pos: pos.clone(),
          kind: 'cooler',
          rot: normalizeGridRot((rotY * 180) / Math.PI),
        });
      } else if (partId === 'aerocryo-30') {
        const body = new THREE.Mesh(new THREE.BoxGeometry(1.12, 2.2, 0.88), mats.whiteMonolith);
        body.position.y = 1.1;
        body.castShadow = !isSoftwareGl;
        root.add(body);

        const vent = new THREE.Mesh(
          new THREE.BoxGeometry(0.86, 0.65, 0.045),
          poweredOn ? mats.coolantPipeGlow : mats.darkSteel
        );
        vent.position.set(0, 1.6, 0.44);
        root.add(vent);

        const baseGrill = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.72, 0.045), mats.darkSteel);
        baseGrill.position.set(0, 0.6, 0.44);
        root.add(baseGrill);

        const proxy = new THREE.Mesh(
          new THREE.BoxGeometry(1.26, 2.28, 1.02),
          new THREE.MeshBasicMaterial({ visible: false })
        );
        proxy.position.y = 1.14;
        proxy.userData = { entityId: unitId, entityKind: 'cooler' as MovableEntityKind };
        root.add(proxy);
        clickableProxies.push(proxy);
        entityAnchorsRef.current.set(unitId, {
          pos: pos.clone(),
          kind: 'cooler',
          rot: normalizeGridRot((rotY * 180) / Math.PI),
        });
      } else {
        // Giant AeroCyclone Industrial Warehouse Wall Exhaust Fan!
        const housing = new THREE.Mesh(new THREE.BoxGeometry(1.75, 1.75, 0.28), mats.trussSteel);
        root.add(housing);
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.055, 8, 24), mats.copperTrim);
        ring.position.z = 0.14;
        root.add(ring);
        const giantRotor = buildFan(0.72, poweredOn, 'z', mats.industrialBlade, 6, 4.5);
        giantRotor.position.z = 0.12;
        root.add(giantRotor);
      }

      dynamicRoot.add(root);
    };

    // Composite Room Furniture Models (all grounded cleanly at y = 0)
    const buildFurnitureItem = (
      item: RoomFurnitureItem,
      pos: THREE.Vector3,
      rotY: number,
      isSelected: boolean
    ) => {
      const root = new THREE.Group();
      root.position.copy(pos);
      root.rotation.y = rotY;
      const spec = getPart(item.partId)?.furnitureSpec ?? { width: 1.0, depth: 0.7, height: 0.8 };
      const { width: fw, depth: fd, height: fh } = spec;

      if (isSelected) {
        const ringR = Math.max(fw, fd) * 0.62;
        const ring = new THREE.Mesh(new THREE.RingGeometry(ringR, ringR + 0.08, 28), mats.selectRing);
        ring.rotation.x = -Math.PI / 2;
        ring.position.y = 0.018;
        root.add(ring);
      }

      if (item.partId === 'furn-pc-desk') {
        const top = new THREE.Mesh(new THREE.BoxGeometry(fw, 0.06, fd), mats.floorWood);
        top.position.y = fh - 0.03;
        top.castShadow = !isSoftwareGl;
        top.receiveShadow = !isSoftwareGl;
        root.add(top);

        const legGeo = new THREE.BoxGeometry(0.06, fh - 0.06, 0.06);
        [
          [-fw / 2 + 0.08, -fd / 2 + 0.08],
          [fw / 2 - 0.08, -fd / 2 + 0.08],
          [-fw / 2 + 0.08, fd / 2 - 0.08],
          [fw / 2 - 0.08, fd / 2 - 0.08],
        ].forEach(([lx, lz]) => {
          const leg = new THREE.Mesh(legGeo, mats.darkSteel);
          leg.position.set(lx, (fh - 0.06) / 2, lz);
          root.add(leg);
        });

        const brace = new THREE.Mesh(new THREE.BoxGeometry(fw - 0.2, 0.05, 0.05), mats.trussSteel);
        brace.position.set(0, 0.24, -fd / 2 + 0.08);
        root.add(brace);

        const ledStrip = new THREE.Mesh(new THREE.BoxGeometry(fw - 0.16, 0.018, 0.02), mats.cyanGlow);
        ledStrip.position.set(0, fh - 0.065, -fd / 2 + 0.02);
        root.add(ledStrip);
      } else if (item.partId === 'furn-storage-shelf') {
        const postGeo = new THREE.BoxGeometry(0.055, fh, 0.055);
        [
          [-fw / 2 + 0.04, -fd / 2 + 0.04],
          [fw / 2 - 0.04, -fd / 2 + 0.04],
          [-fw / 2 + 0.04, fd / 2 - 0.04],
          [fw / 2 - 0.04, fd / 2 - 0.04],
        ].forEach(([px, pz]) => {
          const post = new THREE.Mesh(postGeo, mats.darkSteel);
          post.position.set(px, fh / 2, pz);
          root.add(post);
        });
        [0.16, 0.72, 1.28, 1.84].forEach((sy, idx) => {
          const shelf = new THREE.Mesh(new THREE.BoxGeometry(fw - 0.04, 0.035, fd - 0.04), mats.trussSteel);
          shelf.position.y = sy;
          shelf.castShadow = !isSoftwareGl;
          root.add(shelf);
          if (idx < 3) {
            const boxA = new THREE.Mesh(
              new THREE.BoxGeometry(0.42, 0.28, 0.34),
              idx === 0 ? mats.whiteMonolith : idx === 1 ? mats.gpuShroud : mats.pcbBlue
            );
            boxA.position.set(-0.28, sy + 0.16, 0);
            root.add(boxA);
            const boxB = new THREE.Mesh(
              new THREE.BoxGeometry(0.38, 0.22, 0.32),
              idx === 0 ? mats.copperTrim : idx === 1 ? mats.aluminum : mats.ramGreen
            );
            boxB.position.set(0.28, sy + 0.13, 0);
            root.add(boxB);
          }
        });
      } else if (item.partId === 'furn-ai-console') {
        // Desk body + dual angled glowing monitors + keyboard
        const top = new THREE.Mesh(new THREE.BoxGeometry(fw, 0.055, fd), mats.darkSteel);
        top.position.y = 0.76;
        top.castShadow = !isSoftwareGl;
        root.add(top);

        [-fw / 2 + 0.09, fw / 2 - 0.09].forEach((lx) => {
          const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.74, fd - 0.14), mats.trussSteel);
          leg.position.set(lx, 0.37, 0);
          root.add(leg);
        });

        [-0.36, 0.36].forEach((mx, i) => {
          const stand = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.22, 0.06), mats.aluminum);
          stand.position.set(mx, 0.89, -0.14);
          root.add(stand);

          const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.38, 0.035), mats.darkSteel);
          bezel.position.set(mx, 1.12, -0.14);
          bezel.rotation.y = i === 0 ? 0.18 : -0.18;
          root.add(bezel);

          const screen = new THREE.Mesh(
            new THREE.BoxGeometry(0.56, 0.32, 0.012),
            i === 0 ? mats.cyanGlow : mats.emeraldGlow
          );
          screen.position.set(mx + (i === 0 ? 0.004 : -0.004), 1.12, -0.118);
          screen.rotation.y = i === 0 ? 0.18 : -0.18;
          root.add(screen);
        });

        const kb = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.025, 0.16), mats.gpuShroud);
        kb.position.set(0, 0.8, 0.14);
        root.add(kb);
      } else if (item.partId === 'furn-power-strip') {
        const body = new THREE.Mesh(new THREE.BoxGeometry(fw, fh, fd), mats.darkSteel);
        body.position.y = fh / 2;
        root.add(body);
        for (let s = 0; s < 5; s++) {
          const sock = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.02, 0.11), mats.trussSteel);
          sock.position.set(-0.24 + s * 0.12, fh + 0.005, 0);
          root.add(sock);
        }
        const sw = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.025, 0.09), mats.amberGlow);
        sw.position.set(0.32, fh + 0.008, 0);
        root.add(sw);
      } else if (item.partId === 'furn-esd-mat') {
        const matMesh = new THREE.Mesh(new THREE.BoxGeometry(fw, 0.016, fd), mats.rugHome);
        matMesh.position.y = 0.009;
        root.add(matMesh);
        const border = new THREE.Mesh(new THREE.BoxGeometry(fw - 0.1, 0.018, fd - 0.1), mats.pcbBlue);
        border.position.y = 0.01;
        root.add(border);
        const snap = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.022, 12), mats.amberGlow);
        snap.position.set(fw / 2 - 0.14, 0.014, -fd / 2 + 0.14);
        root.add(snap);
      } else if (item.partId === 'furn-floor-lamp') {
        const base = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.05, 16), mats.darkSteel);
        base.position.y = 0.025;
        root.add(base);
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, fh - 0.14, 10), mats.aluminum);
        pole.position.y = (fh - 0.14) / 2 + 0.04;
        root.add(pole);
        const head = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.06, 0.14), mats.darkSteel);
        head.position.set(0.1, fh - 0.06, 0);
        root.add(head);
        const emitter = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.024, 0.1), mats.ceilingLamp);
        emitter.position.set(0.1, fh - 0.095, 0);
        root.add(emitter);
      } else if (item.partId === 'furn-mini-fridge') {
        const body = new THREE.Mesh(new THREE.BoxGeometry(fw, fh, fd), mats.whiteMonolith);
        body.position.y = fh / 2;
        body.castShadow = !isSoftwareGl;
        root.add(body);
        const glassWindow = new THREE.Mesh(
          new THREE.BoxGeometry(fw - 0.12, fh * 0.62, 0.025),
          mats.cyanGlow
        );
        glassWindow.position.set(0, fh * 0.56, fd / 2 + 0.008);
        root.add(glassWindow);
        const handle = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.34, 0.05), mats.darkSteel);
        handle.position.set(fw / 2 - 0.08, fh * 0.56, fd / 2 + 0.03);
        root.add(handle);
      }

      const proxy = new THREE.Mesh(
        new THREE.BoxGeometry(fw + 0.14, Math.max(0.28, fh + 0.12), fd + 0.14),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      proxy.position.y = Math.max(0.14, fh / 2);
      proxy.userData = { entityId: item.id, entityKind: 'furniture' as MovableEntityKind };
      root.add(proxy);
      clickableProxies.push(proxy);
      entityAnchorsRef.current.set(item.id, {
        pos: pos.clone(),
        kind: 'furniture',
        rot: normalizeGridRot((rotY * 180) / Math.PI),
      });

      dynamicRoot.add(root);
    };

    // ==================== PERSISTENT INTERACTIVE OVERLAYS (AVATAR + GHOST + GRID + TELEMETRY) ====================
    const telemetryCanvas = document.createElement('canvas');
    telemetryCanvas.width = 512;
    telemetryCanvas.height = 256;
    drawTelemetryCanvas(telemetryCanvas, worldRef.current, evalRef.current);
    const telemetryTex = new THREE.CanvasTexture(telemetryCanvas);
    telemetryTex.colorSpace = THREE.SRGBColorSpace;
    const telemetryMat = new THREE.MeshBasicMaterial({ map: telemetryTex });

    telemetryUpdateRef.current = () => {
      drawTelemetryCanvas(telemetryCanvas, worldRef.current, evalRef.current);
      telemetryTex.needsUpdate = true;
    };

    // Snapped 0.5-unit Floor Grid Overlay (shown during Move Mode / Carrying)
    const gridHelper = new THREE.GridHelper(32, 64, 0x38bdf8, 0x1e293b);
    gridHelper.position.y = 0.02;
    gridHelper.visible = false;
    scene.add(gridHelper);

    // Ghost Placement Preview Box (Green = valid, Red = blocked)
    const ghostGroup = new THREE.Group();
    ghostGroup.visible = false;
    const ghostFillMat = new THREE.MeshBasicMaterial({
      color: 0x10b981,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    });
    const ghostFillMesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), ghostFillMat);
    ghostGroup.add(ghostFillMesh);

    const ghostWireGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1));
    const ghostWireMat = new THREE.LineBasicMaterial({ color: 0x34d399 });
    const ghostWireMesh = new THREE.LineSegments(ghostWireGeo, ghostWireMat);
    ghostGroup.add(ghostWireMesh);

    // Direction arrow pointing toward local +Z (front of object)
    const ghostArrowMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    const ghostArrow = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.3, 4), ghostArrowMat);
    ghostArrow.rotation.x = Math.PI / 2;
    ghostGroup.add(ghostArrow);
    scene.add(ghostGroup);

    const syncGhostBox = (state: CarryingState | null) => {
      if (!state) {
        ghostGroup.visible = false;
        return;
      }
      const fp = getEntityFootprint(worldRef.current, state.id, state.kind, state.rot);
      ghostGroup.visible = true;
      ghostGroup.position.set(state.candidateX, 0.02, state.candidateZ);
      ghostFillMesh.scale.set(fp.w, fp.h, fp.d);
      ghostFillMesh.position.y = fp.h / 2;
      ghostWireMesh.scale.set(fp.w + 0.02, fp.h + 0.02, fp.d + 0.02);
      ghostWireMesh.position.y = fp.h / 2;

      const rotRad = (state.rot * Math.PI) / 180;
      const frontDist = (state.rot === 90 || state.rot === 270 ? fp.w : fp.d) * 0.5 + 0.22;
      ghostArrow.position.set(Math.sin(rotRad) * frontDist, 0.16, Math.cos(rotRad) * frontDist);
      ghostArrow.rotation.set(Math.PI / 2, 0, -rotRad);

      if (state.valid) {
        ghostFillMat.color.setHex(0x10b981);
        ghostWireMat.color.setHex(0x34d399);
      } else {
        ghostFillMat.color.setHex(0xf43f5e);
        ghostWireMat.color.setHex(0xfb7185);
      }
    };
    ghostSyncRef.current = syncGhostBox;

    // Procedural Roblox-Style Technician Avatar (grounded cleanly at y = 0)
    const avatarGroup = new THREE.Group();
    avatarGroup.visible = false;

    const avatarSkinMat = new THREE.MeshStandardMaterial({ color: 0xf1c27d, roughness: 0.65 });
    const avatarPantsMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.72 });
    const avatarVestMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.48, metalness: 0.18 });
    const avatarBootMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.55 });
    const avatarHairMat = new THREE.MeshStandardMaterial({ color: 0x1e1b24, roughness: 0.7 });
    const avatarCarryMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: new THREE.Color(0x0284c7),
      emissiveIntensity: 0.8,
      transparent: true,
      opacity: 0.7,
    });

    const avShadow = new THREE.Mesh(new THREE.CircleGeometry(0.42, 20), mats.contactShadow);
    avShadow.rotation.x = -Math.PI / 2;
    avShadow.position.y = 0.014;
    avatarGroup.add(avShadow);

    const avBodyRoot = new THREE.Group();
    avatarGroup.add(avBodyRoot);

    const makeLeg = (xOff: number) => {
      const pivot = new THREE.Group();
      pivot.position.set(xOff, 0.62, 0);
      const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.48, 0.19), avatarPantsMat);
      thigh.position.y = -0.24;
      thigh.castShadow = !isSoftwareGl;
      pivot.add(thigh);
      const boot = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.24), avatarBootMat);
      boot.position.set(0, -0.55, 0.02);
      pivot.add(boot);
      return pivot;
    };
    const leftLegPivot = makeLeg(-0.11);
    const rightLegPivot = makeLeg(0.11);
    avBodyRoot.add(leftLegPivot, rightLegPivot);

    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.56, 0.26), avatarVestMat);
    torso.position.y = 0.9;
    torso.castShadow = !isSoftwareGl;
    avBodyRoot.add(torso);

    const chestStripe = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.06, 0.27), mats.cyanGlow);
    chestStripe.position.y = 0.94;
    avBodyRoot.add(chestStripe);

    const backpack = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.34, 0.14), mats.darkSteel);
    backpack.position.set(0, 0.94, -0.18);
    avBodyRoot.add(backpack);

    const makeArm = (xOff: number) => {
      const pivot = new THREE.Group();
      pivot.position.set(xOff, 1.14, 0);
      const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.42, 0.16), avatarVestMat);
      sleeve.position.y = -0.21;
      sleeve.castShadow = !isSoftwareGl;
      pivot.add(sleeve);
      const hand = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.12, 0.14), avatarSkinMat);
      hand.position.y = -0.46;
      pivot.add(hand);
      return pivot;
    };
    const leftArmPivot = makeArm(-0.3);
    const rightArmPivot = makeArm(0.3);
    avBodyRoot.add(leftArmPivot, rightArmPivot);

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.34, 0.34), avatarSkinMat);
    head.position.y = 1.38;
    head.castShadow = !isSoftwareGl;
    avBodyRoot.add(head);

    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.13, 0.37), avatarHairMat);
    cap.position.set(0, 1.54, 0.01);
    avBodyRoot.add(cap);

    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.09, 0.04), mats.cyanGlow);
    visor.position.set(0, 1.4, 0.17);
    avBodyRoot.add(visor);

    const avatarCarryCrate = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.32, 0.36), avatarCarryMat);
    avatarCarryCrate.position.set(0, 0.95, 0.46);
    avatarCarryCrate.visible = false;
    avBodyRoot.add(avatarCarryCrate);

    avatarGroup.position.set(0, 0, 2.2);
    scene.add(avatarGroup);

    const avatarState = {
      x: 0,
      y: 0,
      z: 2.2,
      vy: 0,
      yaw: Math.PI, // facing back wall (-Z)
      camYaw: Math.PI,
      camPitch: 0.34,
      camDist: 4.2,
      walkPhase: 0,
      lastNearbyKey: '',
    };

    // ==================== REBUILD ENCLOSED ROOM & HARDWARE SCENE ====================
    const rebuildScene = () => {
      disposeGroupResources(dynamicRoot);
      dynamicRoot.clear();
      spinningFans.length = 0;
      warningBeacons.length = 0;
      overheatSmokeSources.length = 0;
      clickableProxies.length = 0;
      entityAnchorsRef.current.clear();

      const w = worldRef.current;
      const ev = evalRef.current;
      const sel = selectedIdRef.current;
      const tier = w.siteTier;

      // Dynamic room footprint synced 1:1 with collision validator (getSiteRoomDimensions)
      const rackCount = w.racks.length;
      const { roomW, roomD, roomH, rackRows } = getSiteRoomDimensions(tier, rackCount);

      // 1. ARCHITECTURAL FLOOR
      const floorMat =
        tier === 'home-room'
          ? mats.floorWood
          : tier === 'desert-hall'
          ? mats.floorDesertWhite
          : mats.floorConcrete;
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(roomW, roomD), floorMat);
      floor.rotation.x = -Math.PI / 2;
      floor.receiveShadow = !isSoftwareGl;
      dynamicRoot.add(floor);

      // Room-specific floor accent (Home cozy rug vs Warehouse hazard bay lines)
      if (tier === 'home-room') {
        const rug = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 3.2), mats.rugHome);
        rug.rotation.x = -Math.PI / 2;
        rug.position.set(0, 0.006, 0.8);
        dynamicRoot.add(rug);
      } else {
        const frontTape = new THREE.Mesh(new THREE.PlaneGeometry(roomW * 0.78, 0.16), mats.tapeMat);
        frontTape.rotation.x = -Math.PI / 2;
        frontTape.position.set(0, 0.008, roomD / 2 - 1.4);
        dynamicRoot.add(frontTape);
      }

      // 2. ENCLOSED WALLS (Back Wall, Left Wall, Right Wall + Ceiling Beams/Roof Canopy)
      const wallMat =
        tier === 'home-room'
          ? mats.wallHome
          : tier === 'apartment-studio'
          ? mats.wallApartment
          : tier === 'desert-hall'
          ? mats.wallDesert
          : mats.wallWarehouse;

      const backZ = -roomD / 2;
      const backWall = new THREE.Mesh(new THREE.BoxGeometry(roomW, roomH, 0.22), wallMat);
      backWall.position.set(0, roomH / 2, backZ);
      backWall.receiveShadow = !isSoftwareGl;
      dynamicRoot.add(backWall);

      const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.22, roomH, roomD), wallMat);
      leftWall.position.set(-roomW / 2, roomH / 2, 0);
      leftWall.receiveShadow = !isSoftwareGl;
      dynamicRoot.add(leftWall);

      const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.22, roomH, roomD), wallMat);
      rightWall.position.set(roomW / 2, roomH / 2, 0);
      rightWall.receiveShadow = !isSoftwareGl;
      dynamicRoot.add(rightWall);

      // Ceiling steel beams & high-bay overhead lamps (leaves clear open camera sightline!)
      const beamCount = tier === 'home-room' ? 2 : tier === 'apartment-studio' ? 3 : 5;
      for (let i = 0; i < beamCount; i++) {
        const bz = backZ + 1.5 + (i / Math.max(1, beamCount - 1)) * (roomD - 3.2);
        const beam = new THREE.Mesh(new THREE.BoxGeometry(roomW - 0.3, 0.18, 0.16), mats.trussSteel);
        beam.position.set(0, roomH - 0.12, bz);
        dynamicRoot.add(beam);

        const lamp = new THREE.Mesh(
          new THREE.BoxGeometry(Math.min(6.5, roomW * 0.42), 0.05, 0.14),
          mats.ceilingLamp
        );
        lamp.position.set(0, roomH - 0.22, bz);
        dynamicRoot.add(lamp);
      }

      // Windows / Architectural Signature per Site Tier
      if (tier === 'home-room') {
        const winFrame = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.5, 2.2), mats.darkSteel);
        winFrame.position.set(-roomW / 2 + 0.14, 1.95, -0.4);
        dynamicRoot.add(winFrame);
        const winPane = new THREE.Mesh(new THREE.BoxGeometry(0.09, 1.32, 2.02), mats.daylightWindow);
        winPane.position.set(-roomW / 2 + 0.15, 1.95, -0.4);
        dynamicRoot.add(winPane);
      } else if (tier === 'apartment-studio') {
        const skylineWin = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 2.0), mats.skylineWindow);
        skylineWin.position.set(2.2, 2.05, backZ + 0.13);
        dynamicRoot.add(skylineWin);
      } else if (tier === 'desert-hall') {
        const winW = Math.min(18, roomW * 0.72);
        const desertWin = new THREE.Mesh(new THREE.PlaneGeometry(winW, 2.2), mats.desertWindow);
        desertWin.position.set(0, roomH - 1.35, backZ + 0.14);
        dynamicRoot.add(desertWin);
      }

      // Live AI Telemetry Wall Display (Mounted cleanly on Back Wall)
      const boardFrame = new THREE.Mesh(new THREE.BoxGeometry(2.74, 1.42, 0.09), mats.darkSteel);
      const boardX = tier === 'apartment-studio' ? -2.6 : 0;
      const boardY = tier === 'desert-hall' ? 2.45 : Math.min(roomH - 1.15, 2.35);
      boardFrame.position.set(boardX, boardY, backZ + 0.14);
      dynamicRoot.add(boardFrame);

      const boardScreen = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.3), telemetryMat);
      boardScreen.position.set(boardX, boardY, backZ + 0.195);
      dynamicRoot.add(boardScreen);

      // Wall Electrical Breaker Box & Network Switch
      const wallOutletPos = new THREE.Vector3(-roomW * 0.34, 1.05, backZ + 0.18);
      const outletBox = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.48, 0.12), mats.aluminum);
      outletBox.position.copy(wallOutletPos);
      dynamicRoot.add(outletBox);

      const breakerLed = new THREE.Mesh(
        new THREE.BoxGeometry(0.22, 0.06, 0.03),
        ev.breakerOverloaded ? mats.overheatGlow : mats.emeraldGlow
      );
      breakerLed.position.set(wallOutletPos.x, wallOutletPos.y + 0.14, wallOutletPos.z + 0.065);
      dynamicRoot.add(breakerLed);

      const switchPos = new THREE.Vector3(-roomW * 0.22, 0.95, backZ + 0.2);
      const switchBox = new THREE.Mesh(
        new THREE.BoxGeometry(0.46, 0.15, 0.18),
        w.networkSwitches > 0 ? mats.cableLan : mats.darkSteel
      );
      switchBox.position.copy(switchPos);
      dynamicRoot.add(switchBox);

      // 3. OVERHEAD INFRASTRUCTURE (Power Busway + Chilled Water Header + Desert Hall Fiber Spine)
      const infraY = Math.min(roomH - 0.55, 3.85);
      if (tier === 'small-warehouse' || tier === 'large-warehouse' || tier === 'desert-hall') {
        for (let r = 0; r < rackRows; r++) {
          const rowZ = backZ + 2.3 + r * 3.05;
          const busway = new THREE.Mesh(new THREE.BoxGeometry(roomW * 0.86, 0.11, 0.16), mats.darkSteel);
          busway.position.set(0, infraY, rowZ - 0.15);
          dynamicRoot.add(busway);

          if (tier === 'large-warehouse' || tier === 'desert-hall') {
            const waterHeader = new THREE.Mesh(
              new THREE.CylinderGeometry(0.06, 0.06, roomW * 0.86, 8),
              mats.coolantPipeGlow
            );
            waterHeader.rotation.z = Math.PI / 2;
            waterHeader.position.set(0, infraY, rowZ + 0.12);
            dynamicRoot.add(waterHeader);
          }

          if (tier === 'desert-hall') {
            const fiberTray = new THREE.Mesh(
              new THREE.BoxGeometry(roomW * 0.88, 0.055, 0.22),
              mats.fiberYellowSpine
            );
            fiberTray.position.set(0, infraY + 0.16, rowZ);
            dynamicRoot.add(fiberTray);
          }
        }

        if (tier === 'desert-hall') {
          const mainSpine = new THREE.Mesh(
            new THREE.BoxGeometry(0.28, 0.07, roomD * 0.8),
            mats.fiberGoldGlow
          );
          mainSpine.position.set(-roomW * 0.42, infraY + 0.22, -0.5);
          dynamicRoot.add(mainSpine);
        }
      }

      // 4. STANDALONE PCs & OPEN-FRAME LATTICE RIGS (Synced to live gridPos!)
      w.rigs.forEach((rig) => {
        const gp = getEntityEffectiveGridPos(w, rig.id, 'rig');
        const rotY = (gp.rot * Math.PI) / 180;
        const rigEval = ev.rigEvaluations.find((re) => re.rigId === rig.id);
        const pos = new THREE.Vector3(gp.x, 0, gp.z);
        if (rig.chassisId === 'vektor-frame-6') {
          buildOpenFrameRig(rig, rigEval, pos, rotY, sel === rig.id, wallOutletPos, switchPos);
        } else {
          buildPcTower(rig, rigEval, pos, rotY, sel === rig.id, wallOutletPos, switchPos);
        }
      });

      // 5. SERVER RACK HALL (Detailed when <= 8 racks; GPU-batched InstancedMesh for 9..120+ racks!)
      const useInstanced = rackCount > 8;
      const instancedBatch: Array<{ rack: RackBuild; pos: THREE.Vector3; rotY: number }> = [];

      w.racks.forEach((rack) => {
        const gp = getEntityEffectiveGridPos(w, rack.id, 'rack');
        const rotY = (gp.rot * Math.PI) / 180;
        const pos = new THREE.Vector3(gp.x, 0, gp.z);

        if (!useInstanced || sel === rack.id) {
          buildDetailedServerRack(rack, pos, rotY, sel === rack.id, infraY);
        } else {
          instancedBatch.push({ rack, pos, rotY });
        }
      });

      if (instancedBatch.length > 0) {
        buildInstancedRackHall(instancedBatch, infraY);
      }

      // 6. ROOM COOLERS (Box Fans, CRAC 30kW Chillers, and Giant Wall-Mounted Industrial Fans)
      let wallFanIdx = 0;
      w.roomCoolers.forEach((unit) => {
        if (unit.partId === 'aerocyclone-wall') {
          const xPos = -roomW * 0.34 + wallFanIdx * 3.1;
          buildRoomCooler(
            unit.id,
            'aerocyclone-wall',
            unit.poweredOn,
            new THREE.Vector3(Math.min(roomW * 0.36, xPos), roomH - 1.5, backZ + 0.24),
            0,
            false
          );
          wallFanIdx++;
        } else {
          const gp = getEntityEffectiveGridPos(w, unit.id, 'cooler');
          buildRoomCooler(
            unit.id,
            unit.partId,
            unit.poweredOn,
            new THREE.Vector3(gp.x, 0, gp.z),
            (gp.rot * Math.PI) / 180,
            sel === unit.id
          );
        }
      });

      // 7. ROOM FURNITURE (Desks, Shelves, AI Console, Power Strips, ESD Mats, Lamps, Mini-Fridge)
      (w.furniture ?? []).forEach((item) => {
        const gp = getEntityEffectiveGridPos(w, item.id, 'furniture');
        buildFurnitureItem(
          item,
          new THREE.Vector3(gp.x, 0, gp.z),
          (gp.rot * Math.PI) / 180,
          sel === item.id
        );
      });

      // Clamp avatar inside room boundaries if site shrank
      avatarState.x = Math.max(-roomW / 2 + 0.65, Math.min(roomW / 2 - 0.65, avatarState.x));
      avatarState.z = Math.max(-roomD / 2 + 0.65, Math.min(roomD / 2 - 0.65, avatarState.z));
    };

    sceneSyncRef.current = rebuildScene;
    rebuildScene();

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // ==================== INPUT: POINTER + KEYBOARD (ORBIT GRID + AVATAR WASD) ====================
    const pressedKeys = new Set<string>();
    let pointerDownPos = { x: 0, y: 0 };
    let avatarOrbitDragging = false;
    let lastAvatarPointer = { x: 0, y: 0 };

    const isTextInputFocused = () => {
      const el = document.activeElement;
      if (!el) return false;
      const tag = el.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (el as HTMLElement).isContentEditable;
    };

    const updateCarryCandidate = (rawX: number, rawZ: number) => {
      const cur = carryingRef.current;
      if (!cur) return;
      const sx = snapToGrid(rawX);
      const sz = snapToGrid(rawZ);
      if (sx === cur.candidateX && sz === cur.candidateZ) return;
      const check = validateGridPlacement(worldRef.current, cur.id, cur.kind, {
        x: sx,
        z: sz,
        rot: cur.rot,
      });
      const updated: CarryingState = {
        ...cur,
        candidateX: sx,
        candidateZ: sz,
        valid: check.valid,
        reason: check.reason,
      };
      carryingRef.current = updated;
      setCarrying(updated);
      syncGhostBox(updated);
    };

    const findNearestInteractable = (): NearbyEntityPrompt | null => {
      const w = worldRef.current;
      let bestDist = 2.35;
      let best: NearbyEntityPrompt | null = null;
      entityAnchorsRef.current.forEach((info, id) => {
        const dist = Math.hypot(info.pos.x - avatarState.x, info.pos.z - avatarState.z);
        if (dist < bestDist) {
          bestDist = dist;
          best = {
            id,
            kind: info.kind,
            label: getEntityDisplayLabel(w, id, info.kind),
            canWorkbench: info.kind === 'rig' || info.kind === 'rack',
          };
        }
      });
      return best;
    };

    const handlePointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
      if (e.button === 2 && carryingRef.current) {
        cancelCarrying();
        return;
      }
      if (controlModeRef.current === 'avatar') {
        avatarOrbitDragging = true;
        lastAvatarPointer = { x: e.clientX, y: e.clientY };
      }
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (controlModeRef.current === 'avatar' && avatarOrbitDragging) {
        const dx = e.clientX - lastAvatarPointer.x;
        const dy = e.clientY - lastAvatarPointer.y;
        lastAvatarPointer = { x: e.clientX, y: e.clientY };
        avatarState.camYaw -= dx * 0.007;
        avatarState.camPitch = Math.max(0.12, Math.min(1.15, avatarState.camPitch + dy * 0.005));
        return;
      }

      if (controlModeRef.current === 'orbit' && carryingRef.current) {
        const rect = renderer.domElement.getBoundingClientRect();
        _mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        _mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        _raycaster.setFromCamera(_mouse, camera);
        if (_raycaster.ray.intersectPlane(FLOOR_PLANE, _planeHit)) {
          updateCarryCandidate(_planeHit.x, _planeHit.z);
        }
      }
    };

    const handlePointerUp = (e: PointerEvent) => {
      avatarOrbitDragging = false;
      if (e.button !== 0) return;
      if (Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y) > 6) return;

      const rect = renderer.domElement.getBoundingClientRect();
      _mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      _mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      _raycaster.setFromCamera(_mouse, camera);

      // If currently carrying in Orbit Grid mode -> click floor to confirm drop!
      if (controlModeRef.current === 'orbit' && carryingRef.current) {
        if (_raycaster.ray.intersectPlane(FLOOR_PLANE, _planeHit)) {
          updateCarryCandidate(_planeHit.x, _planeHit.z);
        }
        if (carryingRef.current.valid) {
          confirmCarrying();
        }
        return;
      }

      // Raycast clickable hardware & furniture proxies
      const hits = _raycaster.intersectObjects(clickableProxies, false);
      if (hits.length > 0) {
        const ud = hits[0].object.userData as { entityId?: string; entityKind?: MovableEntityKind };
        if (ud.entityId && ud.entityKind) {
          if (controlModeRef.current === 'orbit' && moveModeRef.current) {
            beginCarry(ud.entityId, ud.entityKind);
          } else {
            onSelectRef.current(ud.entityId, ud.entityKind);
          }
        }
      }
    };

    const handleContextMenu = (e: MouseEvent) => {
      if (carryingRef.current || controlModeRef.current === 'avatar') {
        e.preventDefault();
      }
    };

    const handleWheel = (e: WheelEvent) => {
      if (controlModeRef.current === 'avatar') {
        e.preventDefault();
        avatarState.camDist = Math.max(2.2, Math.min(7.8, avatarState.camDist + e.deltaY * 0.004));
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (isTextInputFocused()) return;
      pressedKeys.add(e.code);

      if (e.code === 'Escape') {
        if (carryingRef.current) {
          cancelCarrying();
        } else if (moveModeRef.current) {
          setMoveMode(false);
        } else if (document.fullscreenElement === wrapperRef.current) {
          document.exitFullscreen?.().catch(() => setIsFullscreen(false));
        } else {
          setIsFullscreen(false);
        }
        return;
      }

      if (e.code === 'KeyR' && carryingRef.current) {
        e.preventDefault();
        rotateCarrying();
        return;
      }

      if (e.code === 'KeyM' && controlModeRef.current === 'orbit') {
        e.preventDefault();
        if (carryingRef.current) cancelCarrying();
        setMoveMode((prev) => !prev);
        return;
      }

      if (e.code === 'KeyE' && controlModeRef.current === 'avatar') {
        e.preventDefault();
        if (carryingRef.current) {
          if (carryingRef.current.valid) confirmCarrying();
        } else {
          const near = findNearestInteractable();
          if (near) beginCarry(near.id, near.kind);
        }
        return;
      }

      if (e.code === 'KeyF' && controlModeRef.current === 'avatar') {
        e.preventDefault();
        const near = findNearestInteractable();
        if (near && near.canWorkbench && onWorkbenchRef.current) {
          onWorkbenchRef.current(near.id, near.kind as 'rig' | 'rack');
        }
      }

      if (e.code === 'Space' && controlModeRef.current === 'avatar') {
        e.preventDefault();
        if (avatarState.y <= 0.005) {
          avatarState.vy = 4.5;
        }
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      pressedKeys.delete(e.code);
    };

    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    renderer.domElement.addEventListener('contextmenu', handleContextMenu);
    renderer.domElement.addEventListener('wheel', handleWheel, { passive: false });
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const cw = Math.max(300, entry.contentRect.width);
        const ch = Math.max(300, entry.contentRect.height);
        camera.aspect = cw / ch;
        camera.updateProjectionMatrix();
        renderer.setSize(cw, ch);
      }
    });
    resizeObserver.observe(container);

    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const st = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (st === gl.UNSIGNALED) frameId = window.setTimeout(poll, 5);
        else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const avatarCollidesAt = (nx: number, nz: number): boolean => {
      const w = worldRef.current;
      const { roomW, roomD } = getSiteRoomDimensions(w.siteTier, w.racks.length);
      const pad = 0.46;
      if (Math.abs(nx) > roomW / 2 - pad || Math.abs(nz) > roomD / 2 - pad) return true;
      const avR = 0.34;
      const carryId = carryingRef.current?.id;

      for (const [id, info] of entityAnchorsRef.current.entries()) {
        if (id === carryId) continue;
        const fp = getEntityFootprint(w, id, info.kind, info.rot);
        if (fp.walkable) continue;
        const halfW = fp.w / 2 + avR;
        const halfD = fp.d / 2 + avR;
        if (Math.abs(nx - info.pos.x) < halfW && Math.abs(nz - info.pos.z) < halfD) {
          return true;
        }
      }
      return false;
    };

    const tick = () => {
      if (disposed) return;
      const dt = Math.min(0.1, clock.getDelta());
      const elapsed = clock.elapsedTime;

      for (let i = 0; i < spinningFans.length; i++) {
        const f = spinningFans[i];
        f.obj.rotation[f.axis] += f.speed * dt;
      }

      for (let i = 0; i < warningBeacons.length; i++) {
        const b = warningBeacons[i];
        b.rotation.y += 2.2 * dt;
        b.position.y += Math.sin(elapsed * 4 + i) * 0.0018;
      }

      if (overheatSmokeSources.length > 0) {
        const posArr = smokeGeo.attributes.position.array as Float32Array;
        for (let i = 0; i < SMOKE_COUNT; i++) {
          smokePhases[i] = (smokePhases[i] + dt * 0.55) % 1;
          const src = overheatSmokeSources[i % overheatSmokeSources.length];
          const p = smokePhases[i];
          posArr[i * 3] = src.x + Math.sin(elapsed * 2 + i) * 0.22 * p;
          posArr[i * 3 + 1] = src.y + p * 1.45;
          posArr[i * 3 + 2] = src.z + Math.cos(elapsed * 1.7 + i) * 0.22 * p;
        }
        smokeGeo.attributes.position.needsUpdate = true;
      } else {
        const posArr = smokeGeo.attributes.position.array as Float32Array;
        if (posArr[1] > -10) {
          for (let i = 0; i < SMOKE_COUNT; i++) posArr[i * 3 + 1] = -30;
          smokeGeo.attributes.position.needsUpdate = true;
        }
      }

      // Sync Grid Overlay visibility
      gridHelper.visible = moveModeRef.current || Boolean(carryingRef.current);

      if (controlModeRef.current === 'avatar') {
        controls.enabled = false;
        avatarGroup.visible = true;

        // WASD / Arrow movement relative to camera yaw
        let moveForward = 0;
        let moveRight = 0;
        if (pressedKeys.has('KeyW') || pressedKeys.has('ArrowUp')) moveForward += 1;
        if (pressedKeys.has('KeyS') || pressedKeys.has('ArrowDown')) moveForward -= 1;
        if (pressedKeys.has('KeyD') || pressedKeys.has('ArrowRight')) moveRight += 1;
        if (pressedKeys.has('KeyA') || pressedKeys.has('ArrowLeft')) moveRight -= 1;

        const isMoving = moveForward !== 0 || moveRight !== 0;
        if (isMoving) {
          const len = Math.hypot(moveForward, moveRight);
          moveForward /= len;
          moveRight /= len;
          const speed = pressedKeys.has('ShiftLeft') || pressedKeys.has('ShiftRight') ? 4.8 : 2.9;

          const fwdX = Math.sin(avatarState.camYaw);
          const fwdZ = Math.cos(avatarState.camYaw);
          const rightX = -Math.cos(avatarState.camYaw);
          const rightZ = Math.sin(avatarState.camYaw);

          const vx = (fwdX * moveForward + rightX * moveRight) * speed * dt;
          const vz = (fwdZ * moveForward + rightZ * moveRight) * speed * dt;

          // Sliding AABB collision per axis
          if (!avatarCollidesAt(avatarState.x + vx, avatarState.z)) {
            avatarState.x += vx;
          }
          if (!avatarCollidesAt(avatarState.x, avatarState.z + vz)) {
            avatarState.z += vz;
          }

          const targetYaw = Math.atan2(vx, vz);
          let diff = targetYaw - avatarState.yaw;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          avatarState.yaw += diff * Math.min(1, dt * 12);
          avatarState.walkPhase += dt * (speed * 3.1);
        } else {
          avatarState.walkPhase = 0;
        }

        // Hop physics
        if (avatarState.y > 0 || avatarState.vy !== 0) {
          avatarState.y += avatarState.vy * dt;
          avatarState.vy -= 13.5 * dt;
          if (avatarState.y <= 0) {
            avatarState.y = 0;
            avatarState.vy = 0;
          }
        }

        avatarGroup.position.set(avatarState.x, 0, avatarState.z);
        avBodyRoot.position.y = avatarState.y;
        avBodyRoot.rotation.y = avatarState.yaw;

        // Limb animation
        const swing = isMoving ? Math.sin(avatarState.walkPhase) * 0.58 : 0;
        leftLegPivot.rotation.x = swing;
        rightLegPivot.rotation.x = -swing;

        const isCarrying = Boolean(carryingRef.current);
        avatarCarryCrate.visible = isCarrying;
        if (isCarrying) {
          leftArmPivot.rotation.x = -1.15;
          rightArmPivot.rotation.x = -1.15;
          // Project carried object 1.35 units in front of avatar onto snapped grid
          const frontX = avatarState.x + Math.sin(avatarState.yaw) * 1.45;
          const frontZ = avatarState.z + Math.cos(avatarState.yaw) * 1.45;
          updateCarryCandidate(frontX, frontZ);
        } else {
          leftArmPivot.rotation.x = -swing * 0.7;
          rightArmPivot.rotation.x = swing * 0.7;
        }

        // Smooth Third-Person Roblox Chase Camera behind avatar
        const horizDist = Math.cos(avatarState.camPitch) * avatarState.camDist;
        const vertDist = Math.sin(avatarState.camPitch) * avatarState.camDist + 1.35;
        const desiredCamX = avatarState.x - Math.sin(avatarState.camYaw) * horizDist;
        const desiredCamZ = avatarState.z - Math.cos(avatarState.camYaw) * horizDist;
        const desiredCamY = Math.max(0.75, avatarState.y + vertDist);

        const camAlpha = 1 - Math.exp(-9 * dt);
        camera.position.x += (desiredCamX - camera.position.x) * camAlpha;
        camera.position.y += (desiredCamY - camera.position.y) * camAlpha;
        camera.position.z += (desiredCamZ - camera.position.z) * camAlpha;
        camera.lookAt(avatarState.x, avatarState.y + 1.15, avatarState.z);

        // Update proximity prompt (throttled by key equality)
        const near = isCarrying ? null : findNearestInteractable();
        const nextKey = near ? `${near.id}:${near.kind}` : '';
        if (nextKey !== avatarState.lastNearbyKey) {
          avatarState.lastNearbyKey = nextKey;
          setNearbyPrompt(near);
        }
      } else {
        controls.enabled = true;
        avatarGroup.visible = false;
        if (avatarState.lastNearbyKey !== '') {
          avatarState.lastNearbyKey = '';
          setNearbyPrompt(null);
        }

        const goal = cameraGoalRef.current;
        if (goal.active) {
          const lerpAlpha = 1 - Math.exp(-5.5 * dt);
          camera.position.lerp(goal.pos, lerpAlpha);
          controls.target.lerp(goal.target, lerpAlpha);
          if (camera.position.distanceTo(goal.pos) < 0.04) goal.active = false;
        }
        controls.update();
      }

      renderer.render(scene, camera);

      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };
    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      renderer.domElement.removeEventListener('contextmenu', handleContextMenu);
      renderer.domElement.removeEventListener('wheel', handleWheel);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      controls.dispose();
      disposeGroupResources(dynamicRoot);
      disposeGroupResources(avatarGroup);
      avatarSkinMat.dispose();
      avatarPantsMat.dispose();
      avatarVestMat.dispose();
      avatarBootMat.dispose();
      avatarHairMat.dispose();
      avatarCarryMat.dispose();
      ghostFillMesh.geometry.dispose();
      ghostFillMat.dispose();
      ghostWireGeo.dispose();
      ghostWireMat.dispose();
      ghostArrow.geometry.dispose();
      ghostArrowMat.dispose();
      gridHelper.geometry.dispose();
      (gridHelper.material as THREE.Material).dispose();
      telemetryTex.dispose();
      telemetryMat.dispose();
      smokeGeo.dispose();
      smokeMat.dispose();
      Object.values(mats).forEach((m) => m.dispose());
      woodTex.dispose();
      concreteTex.dispose();
      tapeTex.dispose();
      desertWinTex.dispose();
      skylineWinTex.dispose();
      vf1200Tex.dispose();
      vf6000Tex.dispose();
      sharedTextures.dispose();
      envRT.dispose();
      renderer.dispose();
    };
  }, [beginCarry, cancelCarrying, confirmCarrying, rotateCarrying]);

  useEffect(() => {
    sceneSyncRef.current?.();
  }, [structuralKey]);

  // Lightweight live canvas redraw for the 3D Wall Telemetry Billboard (zero mesh rebuilds!)
  useEffect(() => {
    telemetryUpdateRef.current?.();
  }, [
    world.aiGen,
    Math.floor(evaluation.smarts),
    evaluation.totalEffectiveTF,
    evaluation.totalSiteWatts,
    evaluation.roomAmbientC,
    evaluation.hottestChipC,
    evaluation.breakerOverloaded,
    evaluation.overheatingCount,
  ]);

  const site = SITE_BY_ID[world.siteTier];

  return (
    <div
      ref={wrapperRef}
      className={
        isFullscreen
          ? 'fixed inset-0 z-50 h-screen w-screen bg-[#0B1220] select-none overflow-hidden'
          : 'relative rounded-2xl overflow-hidden border border-slate-700/80 bg-[#0B1220] h-[470px] sm:h-[540px] select-none'
      }
    >
      <div
        ref={mountRef}
        className={`w-full h-full ${
          carrying
            ? 'cursor-crosshair'
            : moveMode
            ? 'cursor-pointer'
            : 'cursor-grab active:cursor-grabbing'
        }`}
      />

      {/* Top-Left Room Badge (Solid dark bg, NO backdrop-blur over WebGL) */}
      <div className="absolute top-3 left-3 pointer-events-none flex flex-col gap-1.5">
        <div className="bg-slate-950/92 border border-slate-700 rounded-xl px-3 py-1.5 text-[11px] font-mono text-slate-200">
          <div className="font-bold text-cyan-300">
            ROOM 3D · {site.name.toUpperCase()} · {controlMode === 'avatar' ? 'AVATAR WASD' : moveMode ? 'TATA RUANG' : 'ORBIT GRID'}
          </div>
          <div className="text-[10px] text-slate-400">
            {controlMode === 'avatar'
              ? 'WASD Jalan · Shift Lari · Space Lompat · Drag Kamera · E Angkat/Taruh · R Putar · F Rakit'
              : moveMode
              ? 'Klik PC/Rak/Furnitur/Kipas untuk memindah di grid 0.5m · R Putar 90° · Esc Batal'
              : `Klik unit untuk inspeksi · Drag orbit · Scroll zoom · ${world.rigs.length} PC · ${world.racks.length} Rak · ${(world.furniture ?? []).length} Furnitur`}
          </div>
        </div>
      </div>

      {/* Top-Right Quick Actions: Workbench + Fullscreen */}
      <div className="absolute top-3 right-3 flex items-center gap-2">
        {(selectedRig || selectedRack) && onOpenWorkbench && (
          <button
            type="button"
            onClick={() => {
              if (isFullscreen) toggleFullscreen();
              onOpenWorkbench(
                selectedRig ? selectedRig.id : selectedRack!.id,
                selectedRig ? 'rig' : 'rack'
              );
            }}
            className="px-3 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 border border-cyan-300/60 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-lg"
          >
            <Wrench className="w-3.5 h-3.5" />
            <span>Meja PC Parts</span>
          </button>
        )}

        <button
          type="button"
          onClick={toggleFullscreen}
          title={isFullscreen ? 'Keluar Layar Penuh (Esc)' : 'Layar Penuh'}
          className="px-2.5 py-2 rounded-xl bg-slate-950/92 hover:bg-slate-800 border border-slate-700 text-slate-200 hover:text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
        >
          {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          <span className="hidden sm:inline">{isFullscreen ? 'Keluar' : 'Layar Penuh'}</span>
        </button>
      </div>

      {/* Bottom-Left Live Power & Thermal Telemetry */}
      <div className="absolute bottom-3 left-3 pointer-events-none bg-slate-950/92 border border-slate-700 rounded-xl px-3 py-2 text-[11px] font-mono space-y-0.5 tabular-nums">
        <div className="text-emerald-300 font-bold">
          {evaluation.totalEffectiveTF.toFixed(1)} TF Aktif
        </div>
        <div className={evaluation.breakerOverloaded ? 'text-rose-400 font-bold' : 'text-slate-300'}>
          Daya: {(evaluation.totalSiteWatts / 1000).toFixed(2)} / {(evaluation.sitePowerLimitWatts / 1000).toFixed(1)} kW
        </div>
        <div className={evaluation.overheatingCount > 0 ? 'text-amber-300 font-bold' : 'text-sky-300'}>
          Ruang: {evaluation.roomAmbientC}°C · Max Chip: {evaluation.hottestChipC}°C
        </div>
      </div>

      {/* Contextual Carrying / Avatar Proximity Action Bar */}
      {(carrying || nearbyPrompt) && (
        <div className="absolute bottom-[78px] left-1/2 -translate-x-1/2 flex items-center gap-2 bg-slate-950/95 border border-cyan-500/50 rounded-xl px-3 py-1.5 text-[11px] font-mono text-slate-100 shadow-lg whitespace-nowrap">
          {carrying ? (
            <>
              <span className={carrying.valid ? 'text-emerald-300 font-bold' : 'text-rose-400 font-bold'}>
                {carrying.valid
                  ? `Pindah: ${carrying.label} (${carrying.candidateX.toFixed(1)}, ${carrying.candidateZ.toFixed(1)} · ${carrying.rot}°)`
                  : `Terhalang: ${carrying.reason ?? 'Posisi tidak valid'}`}
              </span>
              <button
                type="button"
                onClick={rotateCarrying}
                className="px-2 py-0.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-cyan-200 flex items-center gap-1 cursor-pointer"
              >
                <RotateCw className="w-3 h-3" />
                <span>Putar 90° (R)</span>
              </button>
              <button
                type="button"
                disabled={!carrying.valid}
                onClick={confirmCarrying}
                className="px-2 py-0.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white font-bold cursor-pointer"
              >
                Taruh ({controlMode === 'avatar' ? 'E' : 'Klik'})
              </button>
              <button
                type="button"
                onClick={cancelCarrying}
                className="px-2 py-0.5 rounded-lg bg-rose-950 hover:bg-rose-900 border border-rose-500/40 text-rose-200 flex items-center gap-1 cursor-pointer"
              >
                <X className="w-3 h-3" />
                <span>Batal</span>
              </button>
            </>
          ) : nearbyPrompt ? (
            <>
              <span className="text-cyan-300 font-bold">{nearbyPrompt.label}</span>
              <button
                type="button"
                onClick={() => beginCarry(nearbyPrompt.id, nearbyPrompt.kind)}
                className="px-2 py-0.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-bold cursor-pointer"
              >
                [E] Pindah
              </button>
              {nearbyPrompt.canWorkbench && onOpenWorkbench && (
                <button
                  type="button"
                  onClick={() => {
                    if (isFullscreen) toggleFullscreen();
                    onOpenWorkbench(nearbyPrompt.id, nearbyPrompt.kind as 'rig' | 'rack');
                  }}
                  className="px-2 py-0.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white font-bold cursor-pointer"
                >
                  [F] Rakit PC
                </button>
              )}
            </>
          ) : null}
        </div>
      )}

      {/* Bottom-Center Unified Collapsible Control Dock */}
      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1">
        <button
          type="button"
          onClick={() => setDockCollapsed((c) => !c)}
          className="px-2.5 py-0.5 rounded-full bg-slate-950/92 border border-slate-700 text-[10px] font-mono text-slate-300 hover:text-white flex items-center gap-1 cursor-pointer"
        >
          {dockCollapsed ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
          <span>{dockCollapsed ? 'Kontrol 3D' : 'Sembunyikan'}</span>
        </button>

        {!dockCollapsed && (
          <div className="flex flex-wrap items-center justify-center gap-1.5 bg-slate-950/92 border border-slate-700 rounded-xl p-1.5">
            {/* Control Mode Toggle: Orbit Grid vs Roblox Avatar WASD */}
            <button
              type="button"
              onClick={() => {
                cancelCarrying();
                setControlMode('orbit');
              }}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold flex items-center gap-1 cursor-pointer transition-colors ${
                controlMode === 'orbit'
                  ? 'bg-cyan-600 text-white'
                  : 'bg-slate-900 text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <Camera className="w-3 h-3" />
              <span>Orbit Grid</span>
            </button>

            <button
              type="button"
              onClick={() => {
                cancelCarrying();
                setMoveMode(false);
                setControlMode('avatar');
              }}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold flex items-center gap-1 cursor-pointer transition-colors ${
                controlMode === 'avatar'
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-900 text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <User className="w-3 h-3" />
              <span>Avatar WASD</span>
            </button>

            {controlMode === 'orbit' && (
              <>
                <span className="h-4 w-px bg-slate-700 mx-0.5" />
                <button
                  type="button"
                  onClick={() => {
                    if (carrying) cancelCarrying();
                    setMoveMode((m) => !m);
                  }}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold flex items-center gap-1 cursor-pointer transition-colors ${
                    moveMode
                      ? 'bg-amber-600 text-white'
                      : 'bg-slate-900 text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  <Move className="w-3 h-3" />
                  <span>Tata Ruang (M)</span>
                </button>

                <span className="h-4 w-px bg-slate-700 mx-0.5" />

                {(
                  [
                    { id: 'overview', label: 'Overview', icon: null },
                    { id: 'focus', label: 'Fokus', icon: Focus },
                    { id: 'aisle', label: 'Lorong', icon: null },
                    { id: 'top', label: 'Atas', icon: null },
                  ] as const
                ).map((btn) => {
                  const Icon = btn.icon;
                  const active = cameraPreset === btn.id;
                  return (
                    <button
                      key={btn.id}
                      type="button"
                      onClick={() => moveCameraToPreset(btn.id)}
                      className={`px-2 py-1 rounded-lg text-[11px] font-semibold flex items-center gap-1 cursor-pointer transition-colors ${
                        active
                          ? 'bg-sky-600 text-white'
                          : 'bg-slate-900 text-slate-300 hover:bg-slate-800 hover:text-white'
                      }`}
                    >
                      {Icon && <Icon className="w-3 h-3" />}
                      <span>{btn.label}</span>
                    </button>
                  );
                })}
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
