import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Camera, CheckCircle2, Hand, RotateCcw, Sparkles } from 'lucide-react';
import { createCoolingTextureBundle } from './cooling3DMaterials';
import { CatalogPart, getPart } from './builderCatalog';
import {
  BenchPartItem,
  canSnapPartToRig,
  getAssemblyStepHint,
  RigBuild,
} from './builderEngine';

export interface Workbench3DViewportProps {
  rig: RigBuild;
  benchParts: BenchPartItem[];
  heldBenchUid: string | null;
  onSelectHeldBenchUid: (uid: string | null) => void;
  onSnapHeldPart: (benchUid: string) => void;
  onHeavy3DChange?: (active: boolean) => void;
}

const _mouse = new THREE.Vector2();
const _raycaster = new THREE.Raycaster();
const _dragPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -0.35);
const _planeHit = new THREE.Vector3();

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

function createEsdMatTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#0F2B3C';
  ctx.fillRect(0, 0, 512, 256);
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.28)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= 512; x += 16) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 256);
    ctx.stroke();
  }
  for (let y = 0; y <= 256; y += 16) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.65)';
  ctx.lineWidth = 3;
  ctx.strokeRect(10, 10, 492, 236);
  ctx.fillStyle = 'rgba(186, 230, 253, 0.72)';
  ctx.font = 'bold 14px ui-monospace, monospace';
  ctx.fillText('SILICONFORGE ESD ANTI-STATIC ASSEMBLY MAT · 10mm GRID', 22, 30);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createPegboardTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#1E293B';
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = '#090E17';
  for (let y = 12; y < 256; y += 24) {
    for (let x = 12; x < 256; x += 24) {
      ctx.beginPath();
      ctx.arc(x, y, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 3);
  return tex;
}

function createPsuScreenTexture(wattsLabel: string, accent: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#090D16';
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 5;
  ctx.strokeRect(6, 6, 244, 116);
  ctx.fillStyle = accent;
  ctx.font = 'bold 24px ui-monospace, monospace';
  ctx.fillText('VOLTFORGE', 18, 44);
  ctx.fillStyle = '#F8FAFC';
  ctx.font = 'bold 40px ui-monospace, monospace';
  ctx.fillText(wattsLabel, 18, 98);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function disposeChildren(root: THREE.Object3D) {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) mesh.geometry.dispose();
    if (mesh.material) {
      const arr = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      arr.forEach((m) => {
        if ((m as any).userData?.owned) {
          if ((m as THREE.MeshStandardMaterial).map && (m as any).userData?.ownedMap) {
            (m as THREE.MeshStandardMaterial).map?.dispose();
          }
          m.dispose();
        }
      });
    }
  });
}

export const Workbench3DViewport: React.FC<Workbench3DViewportProps> = ({
  rig,
  benchParts,
  heldBenchUid,
  onSelectHeldBenchUid,
  onSnapHeldPart,
  onHeavy3DChange,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [camView, setCamView] = useState<'front' | 'angle' | 'top'>('angle');
  const [hoveredLabel, setHoveredLabel] = useState<string | null>(null);

  const rigRef = useRef(rig);
  const benchRef = useRef(benchParts);
  const heldRef = useRef(heldBenchUid);
  const onSelectRef = useRef(onSelectHeldBenchUid);
  const onSnapRef = useRef(onSnapHeldPart);
  rigRef.current = rig;
  benchRef.current = benchParts;
  heldRef.current = heldBenchUid;
  onSelectRef.current = onSelectHeldBenchUid;
  onSnapRef.current = onSnapHeldPart;

  const rebuildRef = useRef<(() => void) | null>(null);
  const camGoalRef = useRef({
    pos: new THREE.Vector3(0.4, 2.05, 2.75),
    target: new THREE.Vector3(0, 0.92, 0),
    active: false,
  });

  const heldItem = benchParts.find((b) => b.uid === heldBenchUid) ?? null;
  const heldPart = heldItem ? getPart(heldItem.partId) : undefined;
  const snapCheck = heldPart ? canSnapPartToRig(rig, heldPart) : null;
  const stepHint = getAssemblyStepHint(rig);

  const structuralSig = JSON.stringify({
    rig,
    benchParts,
    heldBenchUid,
  });

  const setCameraPreset = (preset: 'front' | 'angle' | 'top') => {
    setCamView(preset);
    const g = camGoalRef.current;
    if (preset === 'front') {
      g.pos.set(0, 1.38, 2.45);
      g.target.set(0, 1.02, 0);
    } else if (preset === 'top') {
      g.pos.set(0, 3.15, 1.15);
      g.target.set(0, 0.85, 0);
    } else {
      g.pos.set(0.55, 1.92, 2.68);
      g.target.set(0, 0.94, 0);
    }
    g.active = true;
  };

  useEffect(() => {
    onHeavy3DChange?.(true);
    return () => {
      onHeavy3DChange?.(false);
    };
  }, [onHeavy3DChange]);

  // Escape key drops held part neatly back onto the workbench
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && heldRef.current) {
        onSelectRef.current(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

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
    renderer.toneMappingExposure = 1.14;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x111827);
    scene.fog = new THREE.FogExp2(0x111827, 0.055);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.08, 40);
    camera.position.set(0.55, 1.92, 2.68);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 0.94, 0);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.maxPolarAngle = Math.PI * 0.47;
    controls.minDistance = 1.15;
    controls.maxDistance = 5.2;
    controls.addEventListener('start', () => {
      camGoalRef.current.active = false;
    });

    // Crisp Tech Workbench 3-Point Studio Lighting
    const hemi = new THREE.HemisphereLight(0xe0f2fe, 0x1e293b, 1.05);
    scene.add(hemi);

    const overheadKey = new THREE.DirectionalLight(0xfff7ed, 1.75);
    overheadKey.position.set(2.2, 4.5, 2.6);
    if (!isSoftwareGl) {
      overheadKey.castShadow = true;
      overheadKey.shadow.mapSize.set(1024, 1024);
      overheadKey.shadow.camera.left = -3.2;
      overheadKey.shadow.camera.right = 3.2;
      overheadKey.shadow.camera.top = 3.2;
      overheadKey.shadow.camera.bottom = -3.2;
      overheadKey.shadow.bias = -0.0005;
      overheadKey.shadow.normalBias = 0.02;
    }
    scene.add(overheadKey);

    const rimCyan = new THREE.DirectionalLight(0x38bdf8, 0.72);
    rimCyan.position.set(-3.2, 2.4, -2.2);
    scene.add(rimCyan);

    // Procedural Textures & Shared Materials
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const sharedTex = createCoolingTextureBundle(maxAniso);
    const esdMatTex = createEsdMatTexture();
    esdMatTex.anisotropy = maxAniso;
    const pegTex = createPegboardTexture();
    pegTex.anisotropy = maxAniso;

    const M = {
      deskWood: new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.52, metalness: 0.22 }),
      deskEdge: new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.28, metalness: 0.85 }),
      esdMat: new THREE.MeshStandardMaterial({ map: esdMatTex, roughness: 0.75, metalness: 0.08 }),
      pegboard: new THREE.MeshStandardMaterial({ map: pegTex, roughness: 0.78, metalness: 0.25 }),
      trayBase: new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.65, metalness: 0.25 }),
      trayRim: new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.35, metalness: 0.55 }),
      darkSteel: new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.38, metalness: 0.72 }),
      chassisInner: new THREE.MeshStandardMaterial({ color: 0x1e2532, roughness: 0.48, metalness: 0.55 }),
      whiteCorbel: new THREE.MeshPhysicalMaterial({ color: 0xf1efe7, roughness: 0.3, metalness: 0.14, clearcoat: 0.35 }),
      aluminum: new THREE.MeshStandardMaterial({
        color: 0xdbe3ee,
        map: sharedTex.brushedMetalMap,
        roughness: 0.22,
        metalness: 0.9,
      }),
      copper: new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.18, metalness: 0.94 }),
      goldPins: new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.2, metalness: 0.95 }),
      pcbBlue: new THREE.MeshStandardMaterial({
        color: 0x1e40af,
        map: sharedTex.pcbMap,
        roughness: 0.58,
        metalness: 0.18,
      }),
      pcbDark: new THREE.MeshStandardMaterial({
        color: 0x132033,
        map: sharedTex.pcbMap,
        roughness: 0.55,
        metalness: 0.2,
      }),
      ramGreen: new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.32, metalness: 0.45 }),
      gpuShroud: new THREE.MeshStandardMaterial({ color: 0x18202c, roughness: 0.28, metalness: 0.78 }),
      gpuSilver: new THREE.MeshStandardMaterial({ color: 0xd5dde8, roughness: 0.24, metalness: 0.85 }),
      cyanGlow: new THREE.MeshStandardMaterial({
        color: 0x22d3ee,
        emissive: new THREE.Color(0x06b6d4),
        emissiveIntensity: 1.9,
        roughness: 0.2,
      }),
      magentaGlow: new THREE.MeshStandardMaterial({
        color: 0xf43f5e,
        emissive: new THREE.Color(0xe11d48),
        emissiveIntensity: 2.1,
        roughness: 0.2,
      }),
      amberGlow: new THREE.MeshStandardMaterial({
        color: 0xfbbf24,
        emissive: new THREE.Color(0xf59e0b),
        emissiveIntensity: 1.8,
        roughness: 0.2,
      }),
      fanBlade: new THREE.MeshStandardMaterial({
        color: 0x2dd4bf,
        emissive: new THREE.Color(0x0d9488),
        emissiveIntensity: 0.35,
        roughness: 0.3,
        metalness: 0.2,
      }),
      lampBar: new THREE.MeshStandardMaterial({
        color: 0xf8fafc,
        emissive: new THREE.Color(0xe0f2fe),
        emissiveIntensity: 2.4,
      }),
      snapValid: new THREE.MeshStandardMaterial({
        color: 0x10b981,
        emissive: new THREE.Color(0x10b981),
        emissiveIntensity: 1.4,
        transparent: true,
        opacity: 0.36,
        depthWrite: false,
      }),
      snapBlocked: new THREE.MeshStandardMaterial({
        color: 0xf43f5e,
        emissive: new THREE.Color(0xe11d48),
        emissiveIntensity: 1.1,
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
      }),
      heldHighlight: new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        wireframe: true,
        transparent: true,
        opacity: 0.45,
      }),
    };

    // ==================== STATIC WORKBENCH ENVIRONMENT ====================
    const BENCH_Y = 0.62;
    const staticEnv = new THREE.Group();

    // Heavy ESD Tech Workbench Top
    const deskTop = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.08, 2.2), M.deskWood);
    deskTop.position.set(0, BENCH_Y - 0.04, 0);
    deskTop.receiveShadow = !isSoftwareGl;
    staticEnv.add(deskTop);

    const deskTrim = new THREE.Mesh(new THREE.BoxGeometry(5.22, 0.084, 0.04), M.deskEdge);
    deskTrim.position.set(0, BENCH_Y - 0.04, 1.1);
    staticEnv.add(deskTrim);

    // 4 Steel Desk Legs
    [
      [-2.35, -0.85],
      [2.35, -0.85],
      [-2.35, 0.85],
      [2.35, 0.85],
    ].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.09, BENCH_Y, 0.09), M.darkSteel);
      leg.position.set(lx, BENCH_Y / 2 - 0.04, lz);
      staticEnv.add(leg);
    });

    // Central ESD Anti-Static Mat
    const mat = new THREE.Mesh(new THREE.PlaneGeometry(1.78, 1.25), M.esdMat);
    mat.rotation.x = -Math.PI / 2;
    mat.position.set(0, BENCH_Y + 0.004, 0.06);
    mat.receiveShadow = !isSoftwareGl;
    staticEnv.add(mat);

    // Left & Right ESD Component Trays (where bought parts sit around the table!)
    [-1.58, 1.58].forEach((tx) => {
      const tray = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.025, 1.32), M.trayBase);
      tray.position.set(tx, BENCH_Y + 0.012, 0.08);
      tray.receiveShadow = !isSoftwareGl;
      staticEnv.add(tray);

      const border = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.03, 0.02), M.trayRim);
      border.position.set(tx, BENCH_Y + 0.015, 0.74);
      staticEnv.add(border);
    });

    // Perforated Tool Pegboard Backwall + Overhead Studio LED Work-Lamp
    const backwall = new THREE.Mesh(new THREE.BoxGeometry(5.4, 2.6, 0.08), M.pegboard);
    backwall.position.set(0, BENCH_Y + 1.25, -1.06);
    staticEnv.add(backwall);

    const lampHousing = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.07, 0.18), M.darkSteel);
    lampHousing.position.set(0, BENCH_Y + 2.2, -0.35);
    staticEnv.add(lampHousing);

    const lampTube = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.03, 0.1), M.lampBar);
    lampTube.position.set(0, BENCH_Y + 2.16, -0.35);
    staticEnv.add(lampTube);

    // Magnetic Screw Bowl Prop
    const screwBowl = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.07, 0.03, 18), M.aluminum);
    screwBowl.position.set(-0.76, BENCH_Y + 0.015, 0.58);
    staticEnv.add(screwBowl);

    scene.add(staticEnv);

    // ==================== DETAILED COMPOSITE PART BUILDERS ====================
    const dynamicRoot = new THREE.Group();
    scene.add(dynamicRoot);

    const spinningRotors: Array<{ obj: THREE.Object3D; axis: 'x' | 'y' | 'z'; speed: number }> = [];
    const clickableTargets: THREE.Object3D[] = [];
    let floatingHeldMesh: THREE.Group | null = null;
    let snapTargetPulseMesh: THREE.Mesh | null = null;
    const heldDesiredPos = new THREE.Vector3(0, BENCH_Y + 0.95, 0.45);

    const buildDetailedFan = (r: number, axis: 'x' | 'z' = 'x', spin = true) => {
      const g = new THREE.Group();
      const t = 0.038;
      const frame = new THREE.Mesh(
        new THREE.BoxGeometry(axis === 'x' ? t : r * 2.1, r * 2.1, axis === 'z' ? t : r * 2.1),
        M.darkSteel
      );
      g.add(frame);

      const rotor = new THREE.Group();
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.28, r * 0.28, t + 0.008, 12), M.fanBlade);
      if (axis === 'x') hub.rotation.z = Math.PI / 2;
      else hub.rotation.x = Math.PI / 2;
      rotor.add(hub);

      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2;
        const blade = new THREE.Mesh(
          new THREE.BoxGeometry(axis === 'x' ? 0.009 : r * 0.8, r * 0.2, axis === 'z' ? 0.009 : r * 0.8),
          M.fanBlade
        );
        if (axis === 'x') {
          blade.position.set(0, Math.sin(a) * r * 0.45, Math.cos(a) * r * 0.45);
          blade.rotation.x = a + 0.4;
        } else {
          blade.position.set(Math.cos(a) * r * 0.45, Math.sin(a) * r * 0.45, 0);
          blade.rotation.z = a + 0.4;
        }
        rotor.add(blade);
      }
      g.add(rotor);
      if (spin) spinningRotors.push({ obj: rotor, axis, speed: 6.5 });
      return g;
    };

    const buildDetailedMotherboard = (isServer: boolean) => {
      const g = new THREE.Group();
      const bw = isServer ? 0.56 : 0.44;
      const bh = isServer ? 0.52 : 0.54;
      const pcb = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, 0.02), isServer ? M.pcbDark : M.pcbBlue);
      g.add(pcb);

      // Metallic VRM Heatsinks (top + left)
      const vrmL = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.16, 0.036), M.aluminum);
      vrmL.position.set(-bw * 0.34, bh * 0.18, 0.022);
      g.add(vrmL);

      const vrmT = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.038, 0.034), M.aluminum);
      vrmT.position.set(-bw * 0.12, bh * 0.39, 0.022);
      g.add(vrmT);

      // LGA CPU Socket with metallic retention frame
      const socketBase = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.014), M.darkSteel);
      socketBase.position.set(-bw * 0.12, bh * 0.18, 0.016);
      g.add(socketBase);

      const socketPins = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.088, 0.016), M.goldPins);
      socketPins.position.set(-bw * 0.12, bh * 0.18, 0.017);
      g.add(socketPins);

      // Empty DIMM RAM slots (4 vertical rails)
      for (let i = 0; i < 4; i++) {
        const slot = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.19, 0.018), M.darkSteel);
        slot.position.set(bw * 0.14 + i * 0.034, bh * 0.18, 0.017);
        g.add(slot);
      }

      // Reinforced Metal PCIe x16 Slots (2 horizontal)
      for (let i = 0; i < 2; i++) {
        const pcie = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.018, 0.018), M.aluminum);
        pcie.position.set(-bw * 0.1, -bh * 0.12 - i * 0.125, 0.018);
        g.add(pcie);
      }

      // Chipset Heatsink + CMOS Battery
      const chipset = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.08, 0.025), M.gpuShroud);
      chipset.position.set(bw * 0.22, -bh * 0.22, 0.02);
      g.add(chipset);

      const cmos = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.008, 12), M.aluminum);
      cmos.rotation.x = Math.PI / 2;
      cmos.position.set(0.06, -bh * 0.34, 0.015);
      g.add(cmos);

      return g;
    };

    const buildDetailedCpu = () => {
      const g = new THREE.Group();
      const substrate = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.088, 0.012), M.ramGreen);
      g.add(substrate);
      const ihs = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.072, 0.018), M.aluminum);
      ihs.position.z = 0.01;
      g.add(ihs);
      const coreMark = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.026, 0.005), M.cyanGlow);
      coreMark.position.z = 0.021;
      g.add(coreMark);
      return g;
    };

    const buildDetailedCpuCooler = (spin = true) => {
      const g = new THREE.Group();
      // 9 Stacked Aluminum Cooling Fins
      for (let f = 0; f < 9; f++) {
        const fin = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.01, 0.15), M.aluminum);
        fin.position.y = -0.08 + f * 0.02;
        g.add(fin);
      }
      // 4 Copper Heatpipes protruding through top
      [-0.045, -0.015, 0.015, 0.045].forEach((hx) => {
        const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.21, 8), M.copper);
        pipe.position.set(hx, 0.005, 0);
        g.add(pipe);
      });
      // Side cyan fan
      const f = buildDetailedFan(0.078, 'x', spin);
      f.position.set(0.095, 0, 0);
      g.add(f);
      return g;
    };

    const buildDetailedGpu = (part: CatalogPart, scale = 1) => {
      const g = new THREE.Group();
      const isFlagship = (part.teraflops ?? 0) >= 100;
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(0.46, 0.082, 0.21),
        isFlagship ? M.gpuSilver : M.gpuShroud
      );
      g.add(body);

      // Brushed metallic top backplate
      const backplate = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.008, 0.2), M.aluminum);
      backplate.position.y = 0.043;
      g.add(backplate);

      // Rear stainless PCIe I/O bracket
      const io = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.105, 0.21), M.aluminum);
      io.position.set(-0.232, 0, 0);
      g.add(io);

      // Exposed copper heatpipe along side
      const hp = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.36, 8), M.copper);
      hp.rotation.z = Math.PI / 2;
      hp.position.set(0.02, 0.02, 0.106);
      g.add(hp);

      // Glowing Kinetix LED Edge Accent Strip
      const ledMat =
        part.gpuTarget === 'hydro-8z' || part.gpuTarget === 'hydro-8x'
          ? M.magentaGlow
          : M.cyanGlow;
      const led = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.014, 0.012), ledMat);
      led.position.set(0.02, -0.02, 0.108);
      g.add(led);

      g.scale.setScalar(scale);
      return g;
    };

    const buildDetailedRam = (part: CatalogPart) => {
      const g = new THREE.Group();
      const stick = new THREE.Mesh(
        new THREE.BoxGeometry(0.018, 0.19, 0.044),
        part.isEccServerRam ? M.gpuShroud : M.ramGreen
      );
      g.add(stick);
      const topBar = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.185, 0.012), M.cyanGlow);
      topBar.position.z = 0.024;
      g.add(topBar);
      return g;
    };

    const buildDetailedStorage = () => {
      const g = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.032, 0.13), M.aluminum);
      g.add(body);
      const label = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.005, 0.085), M.magentaGlow);
      label.position.y = 0.018;
      g.add(label);
      return g;
    };

    const buildDetailedPsu = (part: CatalogPart) => {
      const g = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.17, 0.26), M.darkSteel);
      g.add(body);
      const tex = createPsuScreenTexture(`${part.psuWatts ?? 550} W`, part.accentHex);
      const screenMat = new THREE.MeshStandardMaterial({
        map: tex,
        emissive: new THREE.Color(part.accentHex),
        emissiveMap: tex,
        emissiveIntensity: 0.55,
      });
      (screenMat as any).userData = { owned: true, ownedMap: true };
      const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.21, 0.1), screenMat);
      screen.position.set(0, 0, 0.132);
      g.add(screen);
      return g;
    };

    const buildMiniatureBenchPart = (part: CatalogPart): THREE.Group => {
      if (part.category === 'boards') {
        const m = buildDetailedMotherboard(part.boardTarget === 'server');
        m.rotation.x = -Math.PI / 2;
        m.scale.setScalar(0.55);
        return m;
      }
      if (part.category === 'cpus') {
        const c = buildDetailedCpu();
        c.rotation.x = -Math.PI / 2;
        c.scale.setScalar(1.45);
        return c;
      }
      if (part.category === 'cooling' && part.coolingRole === 'cpu-cooler') {
        const cl = buildDetailedCpuCooler(false);
        cl.scale.setScalar(0.85);
        return cl;
      }
      if (part.category === 'cooling') {
        const fn = buildDetailedFan(0.085, 'x', false);
        fn.rotation.z = Math.PI / 2;
        return fn;
      }
      if (part.category === 'graphics') {
        return buildDetailedGpu(part, 0.65);
      }
      if (part.category === 'memory') {
        const rm = buildDetailedRam(part);
        rm.rotation.z = Math.PI / 2;
        rm.scale.setScalar(1.1);
        return rm;
      }
      if (part.category === 'storage') {
        return buildDetailedStorage();
      }
      if (part.category === 'psus') {
        const ps = buildDetailedPsu(part);
        ps.scale.setScalar(0.75);
        return ps;
      }
      const box = new THREE.Group();
      box.add(new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.1, 0.18), M.aluminum));
      return box;
    };

    // ==================== REBUILD WORKBENCH SCENE ====================
    const rebuildWorkbench = () => {
      disposeChildren(dynamicRoot);
      dynamicRoot.clear();
      spinningRotors.length = 0;
      clickableTargets.length = 0;
      floatingHeldMesh = null;
      snapTargetPulseMesh = null;

      const curRig = rigRef.current;
      const curBench = benchRef.current;
      const curHeldUid = heldRef.current;
      const chassis = getPart(curRig.chassisId);
      const isOpenFrame = chassis?.formFactor === 'open-frame';
      const isServer = chassis?.formFactor === 'server-air' || chassis?.formFactor === 'server-liquid';
      const isLiquid = chassis?.formFactor === 'server-liquid';

      const caseGroup = new THREE.Group();
      caseGroup.position.set(0, BENCH_Y + 0.01, 0.04);

      const cw = isOpenFrame ? 1.18 : isServer ? 1.16 : 0.94;
      const ch = isOpenFrame ? 0.84 : isServer ? 0.36 : 1.04;
      const cd = isOpenFrame ? 0.62 : isServer ? 0.84 : 0.48;

      if (isServer) {
        // High-detail open-lid Server Node on the ESD Workbench!
        const tray = new THREE.Mesh(
          new THREE.BoxGeometry(cw, ch, cd),
          curRig.chassisId === 'monolith-hydro-8z' ? M.whiteCorbel : M.darkSteel
        );
        tray.position.y = ch / 2;
        tray.castShadow = !isSoftwareGl;
        caseGroup.add(tray);

        const cavity = new THREE.Mesh(new THREE.BoxGeometry(cw - 0.08, 0.16, cd - 0.1), M.chassisInner);
        cavity.position.set(0, ch - 0.06, 0);
        caseGroup.add(cavity);

        // Hinged open top lid
        const lid = new THREE.Mesh(new THREE.BoxGeometry(cw - 0.02, cd * 0.88, 0.024), M.darkSteel);
        lid.position.set(0, ch + cd * 0.42, -cd / 2 + 0.02);
        lid.rotation.x = -0.15;
        caseGroup.add(lid);

        if (curRig.boardId) {
          const mb = buildDetailedMotherboard(true);
          mb.rotation.x = -Math.PI / 2;
          mb.position.set(-0.1, ch - 0.02, 0.04);
          caseGroup.add(mb);
        }
        if (curRig.cpuId) {
          const cpu = buildDetailedCpu();
          cpu.rotation.x = -Math.PI / 2;
          cpu.position.set(-0.24, ch + 0.01, -0.05);
          caseGroup.add(cpu);
        }
        curRig.gpuIds.slice(0, 8).forEach((gId, i) => {
          const gp = getPart(gId);
          if (!gp) return;
          const card = buildDetailedGpu(gp, 0.82);
          card.rotation.y = Math.PI / 2;
          card.rotation.z = Math.PI / 2;
          card.position.set(-0.42 + i * 0.095, ch + 0.09, 0.06);
          caseGroup.add(card);
        });
        if (isLiquid) {
          [-0.22, -0.16].forEach((mz) => {
            const manifold = new THREE.Mesh(
              new THREE.CylinderGeometry(0.014, 0.014, 0.82, 8),
              M.magentaGlow
            );
            manifold.rotation.z = Math.PI / 2;
            manifold.position.set(-0.1, ch + 0.21, mz);
            caseGroup.add(manifold);
          });
        }
        curRig.psuIds.slice(0, 2).forEach((pId, idx) => {
          const pp = getPart(pId);
          if (!pp) return;
          const psu = buildDetailedPsu(pp);
          psu.scale.setScalar(0.82);
          psu.position.set(0.41, ch + 0.05, -0.1 + idx * 0.22);
          caseGroup.add(psu);
        });
      } else if (isOpenFrame) {
        // High-detail Vektor Frame-6 Aluminum Open Frame
        const rt = 0.03;
        [-1, 1].forEach((sy) => {
          [-1, 1].forEach((sz) => {
            const rx = new THREE.Mesh(new THREE.BoxGeometry(cw, rt, rt), M.aluminum);
            rx.position.set(0, sy < 0 ? rt / 2 : ch - rt / 2, (sz * cd) / 2);
            caseGroup.add(rx);
          });
        });
        [-1, 1].forEach((sx) => {
          [-1, 1].forEach((sz) => {
            const ry = new THREE.Mesh(new THREE.BoxGeometry(rt, ch, rt), M.aluminum);
            ry.position.set((sx * cw) / 2, ch / 2, (sz * cd) / 2);
            caseGroup.add(ry);
          });
        });
        const woodBar = new THREE.Mesh(new THREE.BoxGeometry(cw - 0.06, 0.032, 0.038), M.copper);
        woodBar.position.set(0, ch - 0.14, cd / 2 - 0.06);
        caseGroup.add(woodBar);

        if (curRig.boardId) {
          const mb = buildDetailedMotherboard(false);
          mb.rotation.x = -Math.PI / 2;
          mb.position.set(0.18, 0.05, 0.02);
          caseGroup.add(mb);
        }
        if (curRig.cpuId) {
          const cpu = buildDetailedCpu();
          cpu.rotation.x = -Math.PI / 2;
          cpu.position.set(0.12, 0.075, -0.06);
          caseGroup.add(cpu);
        }
        if (curRig.cpuCoolerId) {
          const cl = buildDetailedCpuCooler(curRig.poweredOn);
          cl.position.set(0.12, 0.18, -0.06);
          caseGroup.add(cl);
        }
        curRig.ramIds.slice(0, 4).forEach((rId, idx) => {
          const rp = getPart(rId);
          if (!rp) return;
          const ram = buildDetailedRam(rp);
          ram.rotation.x = -Math.PI / 2;
          ram.position.set(0.24 + idx * 0.032, 0.1, -0.06);
          caseGroup.add(ram);
        });
        curRig.gpuIds.slice(0, 6).forEach((gId, idx) => {
          const gp = getPart(gId);
          if (!gp) return;
          const gpu = buildDetailedGpu(gp, 0.92);
          gpu.rotation.y = Math.PI / 2;
          gpu.rotation.z = Math.PI / 2;
          gpu.position.set(-0.42 + idx * 0.168, ch - 0.25, 0);
          caseGroup.add(gpu);
        });
        curRig.psuIds.slice(0, 2).forEach((pId, idx) => {
          const pp = getPart(pId);
          if (!pp) return;
          const psu = buildDetailedPsu(pp);
          psu.scale.setScalar(0.85);
          psu.position.set(-0.34, 0.12, -0.14 + idx * 0.28);
          caseGroup.add(psu);
        });
      } else {
        // High-detail PC Tower (Vektor Compact / Pro Tower) with open side & visible brass standoffs!
        const bottom = new THREE.Mesh(new THREE.BoxGeometry(cw, 0.04, cd), M.darkSteel);
        bottom.position.y = 0.02;
        bottom.castShadow = !isSoftwareGl;
        caseGroup.add(bottom);

        const top = new THREE.Mesh(new THREE.BoxGeometry(cw, 0.04, cd), M.darkSteel);
        top.position.y = ch - 0.02;
        caseGroup.add(top);

        const backTray = new THREE.Mesh(new THREE.BoxGeometry(cw, ch, 0.03), M.chassisInner);
        backTray.position.set(0, ch / 2, -cd / 2 + 0.015);
        caseGroup.add(backTray);

        const rearWall = new THREE.Mesh(new THREE.BoxGeometry(0.032, ch, cd), M.darkSteel);
        rearWall.position.set(-cw / 2 + 0.016, ch / 2, 0);
        caseGroup.add(rearWall);

        const frontBezel = new THREE.Mesh(new THREE.BoxGeometry(0.048, ch, cd), M.darkSteel);
        frontBezel.position.set(cw / 2 - 0.024, ch / 2, 0);
        caseGroup.add(frontBezel);

        // Copper accent strip + amber LED on Vektor Pro Tower
        const copperAccent = new THREE.Mesh(new THREE.BoxGeometry(0.024, ch * 0.52, 0.036), M.copper);
        copperAccent.position.set(cw / 2 + 0.008, ch * 0.3, cd / 2 - 0.025);
        caseGroup.add(copperAccent);

        const powerLed = new THREE.Mesh(
          new THREE.BoxGeometry(0.02, ch * 0.18, 0.024),
          curRig.poweredOn ? M.amberGlow : M.darkSteel
        );
        powerLed.position.set(cw / 2 + 0.009, ch * 0.68, cd / 2 - 0.025);
        caseGroup.add(powerLed);

        // PSU Shroud
        const shroud = new THREE.Mesh(new THREE.BoxGeometry(cw - 0.06, 0.022, cd - 0.06), M.darkSteel);
        shroud.position.set(0, 0.25, 0);
        caseGroup.add(shroud);

        // Brass motherboard standoffs visible when board is not installed
        [
          [-0.31, 0.86],
          [0.05, 0.86],
          [-0.31, 0.38],
          [0.05, 0.38],
        ].forEach(([sx, sy]) => {
          const standoff = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.02, 8), M.goldPins);
          standoff.rotation.x = Math.PI / 2;
          standoff.position.set(sx, sy, -cd / 2 + 0.038);
          caseGroup.add(standoff);
        });

        // Installed Motherboard
        if (curRig.boardId) {
          const mb = buildDetailedMotherboard(false);
          mb.position.set(-0.13, 0.62, -cd / 2 + 0.05);
          caseGroup.add(mb);
        }

        // Installed CPU
        if (curRig.cpuId) {
          const cpu = buildDetailedCpu();
          cpu.position.set(-0.185, 0.72, -cd / 2 + 0.072);
          caseGroup.add(cpu);
        }

        // Installed CPU Cooler
        if (curRig.cpuCoolerId) {
          const cl = buildDetailedCpuCooler(curRig.poweredOn);
          cl.position.set(-0.185, 0.72, -cd / 2 + 0.165);
          caseGroup.add(cl);
        }

        // Installed RAM Sticks
        curRig.ramIds.slice(0, 4).forEach((rId, idx) => {
          const rp = getPart(rId);
          if (!rp) return;
          const ram = buildDetailedRam(rp);
          ram.position.set(-0.07 + idx * 0.034, 0.72, -cd / 2 + 0.085);
          caseGroup.add(ram);
        });

        // Installed GPUs
        curRig.gpuIds.slice(0, 2).forEach((gId, idx) => {
          const gp = getPart(gId);
          if (!gp) return;
          const gpu = buildDetailedGpu(gp, 1.0);
          gpu.position.set(-0.14, 0.51 - idx * 0.13, -cd / 2 + 0.175);
          caseGroup.add(gpu);
        });

        // Installed PSU
        if (curRig.psuIds[0]) {
          const pp = getPart(curRig.psuIds[0]);
          if (pp) {
            const psu = buildDetailedPsu(pp);
            psu.position.set(-0.26, 0.125, 0);
            caseGroup.add(psu);
          }
        }

        // Installed Storage
        if (curRig.storageIds[0]) {
          const ssd = buildDetailedStorage();
          ssd.position.set(0.16, 0.17, 0.05);
          caseGroup.add(ssd);
        }

        // Installed Fans
        curRig.fanIds.slice(0, 3).forEach((_, idx) => {
          const fan = buildDetailedFan(0.095, 'x', curRig.poweredOn);
          if (idx === 0) {
            fan.position.set(-cw / 2 + 0.055, 0.74, 0);
          } else {
            fan.position.set(cw / 2 - 0.068, 0.66 - (idx - 1) * 0.25, 0);
          }
          caseGroup.add(fan);
        });
      }

      // ==================== MAGNETIC SNAP-TO-SOCKET TARGET ZONE ====================
      if (curHeldUid) {
        const heldEntry = curBench.find((b) => b.uid === curHeldUid);
        const hPart = heldEntry ? getPart(heldEntry.partId) : undefined;
        if (hPart) {
          const check = canSnapPartToRig(curRig, hPart);
          let szPos = new THREE.Vector3(-0.13, 0.62, 0.02);
          let szDim = new THREE.Vector3(0.46, 0.54, 0.14);

          if (isServer) {
            szPos.set(0, ch + 0.1, 0);
            szDim.set(0.85, 0.22, 0.55);
          } else if (isOpenFrame) {
            if (hPart.category === 'graphics') {
              szPos.set(-0.42 + curRig.gpuIds.length * 0.168, ch - 0.25, 0);
              szDim.set(0.14, 0.42, 0.48);
            } else if (hPart.category === 'psus') {
              szPos.set(-0.34, 0.14, 0);
              szDim.set(0.32, 0.22, 0.36);
            } else {
              szPos.set(0.18, 0.16, 0);
              szDim.set(0.48, 0.22, 0.46);
            }
          } else {
            // Tower exact socket positions!
            if (hPart.category === 'boards') {
              szPos.set(-0.13, 0.62, -cd / 2 + 0.07);
              szDim.set(0.48, 0.56, 0.08);
            } else if (hPart.category === 'cpus') {
              szPos.set(-0.185, 0.72, -cd / 2 + 0.09);
              szDim.set(0.14, 0.14, 0.09);
            } else if (hPart.category === 'cooling' && hPart.coolingRole === 'cpu-cooler') {
              szPos.set(-0.185, 0.72, -cd / 2 + 0.17);
              szDim.set(0.22, 0.22, 0.2);
            } else if (hPart.category === 'memory') {
              szPos.set(-0.04, 0.72, -cd / 2 + 0.095);
              szDim.set(0.16, 0.22, 0.09);
            } else if (hPart.category === 'graphics') {
              szPos.set(-0.14, 0.51 - curRig.gpuIds.length * 0.13, -cd / 2 + 0.18);
              szDim.set(0.5, 0.12, 0.26);
            } else if (hPart.category === 'psus') {
              szPos.set(-0.26, 0.125, 0);
              szDim.set(0.32, 0.2, 0.3);
            } else if (hPart.category === 'storage') {
              szPos.set(0.16, 0.17, 0.05);
              szDim.set(0.24, 0.09, 0.18);
            } else if (hPart.category === 'cooling') {
              szPos.set(cw / 2 - 0.07, 0.62, 0);
              szDim.set(0.1, 0.45, 0.26);
            }
          }

          const snapBox = new THREE.Mesh(
            new THREE.BoxGeometry(szDim.x, szDim.y, szDim.z),
            check.allowed ? M.snapValid : M.snapBlocked
          );
          snapBox.position.copy(szPos);
          snapBox.userData = {
            kind: 'snap-zone',
            benchUid: curHeldUid,
            label: check.allowed
              ? `Klik untuk tempel ${hPart.name} ke slot!`
              : check.reason || 'Tidak cocok',
          };
          caseGroup.add(snapBox);
          clickableTargets.push(snapBox);
          snapTargetPulseMesh = snapBox;

          // Build Floating Carried 3D Part hovering smoothly in front of its target socket!
          const carried = buildMiniatureBenchPart(hPart);
          const worldSocket = szPos.clone().add(caseGroup.position);
          heldDesiredPos.set(worldSocket.x, worldSocket.y + 0.08, worldSocket.z + 0.45);
          carried.position.copy(heldDesiredPos);
          dynamicRoot.add(carried);
          floatingHeldMesh = carried;
        }
      }

      dynamicRoot.add(caseGroup);

      // ==================== PHYSICAL PARTS SITTING AROUND THE WORKBENCH ====================
      curBench.forEach((entry, idx) => {
        if (entry.uid === curHeldUid) return; // Currently being carried!
        const part = getPart(entry.partId);
        if (!part) return;

        // Arrange on Left tray (even indices) & Right tray (odd indices)
        const side = idx % 2 === 0 ? -1 : 1;
        const slotIndex = Math.floor(idx / 2);
        const col = slotIndex % 2;
        const row = Math.floor(slotIndex / 2);
        const px = side * (1.32 + col * 0.46);
        const pz = -0.38 + row * 0.42;

        const partObj = buildMiniatureBenchPart(part);
        partObj.position.set(px, BENCH_Y + 0.11, pz);
        dynamicRoot.add(partObj);

        // Clickable proxy around each table part
        const proxy = new THREE.Mesh(
          new THREE.BoxGeometry(0.42, 0.24, 0.36),
          new THREE.MeshBasicMaterial({ visible: false })
        );
        proxy.position.set(px, BENCH_Y + 0.12, pz);
        proxy.userData = {
          kind: 'bench-part',
          benchUid: entry.uid,
          label: `Ambil ${part.name} dari meja`,
        };
        dynamicRoot.add(proxy);
        clickableTargets.push(proxy);
      });
    };

    rebuildRef.current = rebuildWorkbench;
    rebuildWorkbench();

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // ==================== POINTER PICK / HOVER / SNAP INTERACTION ====================
    let downPt = { x: 0, y: 0 };
    let lastMoveTs = 0;

    const handlePointerDown = (e: PointerEvent) => {
      downPt = { x: e.clientX, y: e.clientY };
    };

    const handlePointerMove = (e: PointerEvent) => {
      const now = performance.now();
      if (now - lastMoveTs < 40) return;
      lastMoveTs = now;

      const rect = renderer.domElement.getBoundingClientRect();
      _mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      _mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      _raycaster.setFromCamera(_mouse, camera);

      // Move floating carried part smoothly toward pointer on assembly plane
      if (floatingHeldMesh && _raycaster.ray.intersectPlane(_dragPlane, _planeHit)) {
        heldDesiredPos.set(
          THREE.MathUtils.clamp(_planeHit.x, -1.6, 1.6),
          THREE.MathUtils.clamp(_planeHit.y, BENCH_Y + 0.18, BENCH_Y + 1.4),
          0.42
        );
      }

      const hits = _raycaster.intersectObjects(clickableTargets, false);
      if (hits.length > 0) {
        const label = hits[0].object.userData?.label as string | undefined;
        setHoveredLabel(label ?? null);
        renderer.domElement.style.cursor = 'pointer';
      } else {
        setHoveredLabel(null);
        renderer.domElement.style.cursor = heldRef.current ? 'crosshair' : 'grab';
      }
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - downPt.x, e.clientY - downPt.y) > 7) return;
      const rect = renderer.domElement.getBoundingClientRect();
      _mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      _mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      _raycaster.setFromCamera(_mouse, camera);

      const hits = _raycaster.intersectObjects(clickableTargets, false);
      if (hits.length > 0) {
        const ud = hits[0].object.userData as { kind?: string; benchUid?: string };
        if (ud.kind === 'snap-zone' && ud.benchUid) {
          onSnapRef.current(ud.benchUid);
          return;
        }
        if (ud.kind === 'bench-part' && ud.benchUid) {
          onSelectRef.current(ud.benchUid);
          return;
        }
      }
    };

    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointermove', handlePointerMove);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);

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

    const tick = () => {
      if (disposed) return;
      const dt = Math.min(0.1, clock.getDelta());
      const elapsed = clock.elapsedTime;

      for (let i = 0; i < spinningRotors.length; i++) {
        const r = spinningRotors[i];
        r.obj.rotation[r.axis] += r.speed * dt;
      }

      if (floatingHeldMesh) {
        const k = 1 - Math.exp(-9 * dt);
        floatingHeldMesh.position.lerp(heldDesiredPos, k);
        floatingHeldMesh.position.y += Math.sin(elapsed * 4.5) * 0.002;
        floatingHeldMesh.rotation.y = Math.sin(elapsed * 1.8) * 0.12;
      }

      if (snapTargetPulseMesh) {
        const s = 1 + Math.sin(elapsed * 6) * 0.035;
        snapTargetPulseMesh.scale.set(s, s, s);
      }

      const g = camGoalRef.current;
      if (g.active) {
        const k = 1 - Math.exp(-6 * dt);
        camera.position.lerp(g.pos, k);
        controls.target.lerp(g.target, k);
        if (camera.position.distanceTo(g.pos) < 0.03) g.active = false;
      }

      controls.update();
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
      renderer.domElement.removeEventListener('pointermove', handlePointerMove);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      controls.dispose();
      disposeChildren(dynamicRoot);
      disposeChildren(staticEnv);
      Object.values(M).forEach((m) => m.dispose());
      esdMatTex.dispose();
      pegTex.dispose();
      sharedTex.dispose();
      envRT.dispose();
      renderer.dispose();
    };
  }, []);

  useEffect(() => {
    rebuildRef.current?.();
  }, [structuralSig]);

  return (
    <div className="relative rounded-2xl overflow-hidden border border-cyan-500/35 bg-[#111827] h-[470px] sm:h-[540px] select-none">
      <div ref={mountRef} className="w-full h-full" />

      {/* Top-Left Assembly Sequence Step Guide (Solid dark background, NO backdrop-blur) */}
      <div className="absolute top-3 left-3 bg-slate-950/92 border border-slate-700 rounded-xl px-3 py-2 text-[11px] max-w-[300px] space-y-1 pointer-events-none">
        <div className="font-mono font-bold text-cyan-300 flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5" />
          <span>MEJA PERAKITAN 3D · {rig.name}</span>
        </div>
        <div className={stepHint.done ? 'text-emerald-300 font-semibold' : 'text-amber-200 font-semibold'}>
          {stepHint.label}
        </div>
        <div className="text-[10px] text-slate-400">
          Klik part di kiri/kanan meja → bawa &amp; klik slot menyala di dalam casing!
        </div>
      </div>

      {/* Hover / Carried Part Prompt Banner */}
      {(heldPart || hoveredLabel) && (
        <div className="absolute top-3 right-3 bg-slate-950/95 border border-cyan-400/60 rounded-xl px-3 py-2 text-xs max-w-[270px] space-y-1.5">
          {heldPart ? (
            <>
              <div className="font-bold text-cyan-300 flex items-center gap-1.5">
                <Hand className="w-3.5 h-3.5" />
                <span>Membawa: {heldPart.name}</span>
              </div>
              {snapCheck?.allowed ? (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => heldBenchUid && onSnapHeldPart(heldBenchUid)}
                    className="flex-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Tempel ke Slot</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelectHeldBenchUid(null)}
                    className="px-2 py-1.5 rounded-lg bg-slate-800 text-slate-300 text-[11px] cursor-pointer"
                  >
                    Taruh
                  </button>
                </div>
              ) : (
                <div className="space-y-1">
                  <div className="text-[11px] text-rose-300 leading-snug">{snapCheck?.reason}</div>
                  <button
                    type="button"
                    onClick={() => onSelectHeldBenchUid(null)}
                    className="px-2 py-1 rounded-lg bg-slate-800 text-slate-200 text-[10px] cursor-pointer"
                  >
                    Taruh Kembali ke Meja
                  </button>
                </div>
              )}
            </>
          ) : (
            <div className="text-[11px] font-mono text-slate-200">{hoveredLabel}</div>
          )}
        </div>
      )}

      {/* Bottom Camera Controls Dock */}
      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 bg-slate-950/95 border border-slate-700 rounded-xl px-2 py-1.5 flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => setCameraPreset('angle')}
          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer ${
            camView === 'angle' ? 'bg-cyan-600 text-white' : 'bg-slate-900 text-slate-300'
          }`}
        >
          <Camera className="w-3.5 h-3.5" />
          <span>Meja 3/4</span>
        </button>
        <button
          type="button"
          onClick={() => setCameraPreset('front')}
          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
            camView === 'front' ? 'bg-cyan-600 text-white' : 'bg-slate-900 text-slate-300'
          }`}
        >
          <span>Close-Up Slot</span>
        </button>
        <button
          type="button"
          onClick={() => setCameraPreset('top')}
          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
            camView === 'top' ? 'bg-cyan-600 text-white' : 'bg-slate-900 text-slate-300'
          }`}
        >
          <span>Atas Meja</span>
        </button>
        {heldBenchUid && (
          <button
            type="button"
            onClick={() => onSelectHeldBenchUid(null)}
            className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-amber-600 text-white flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Batal Bawa</span>
          </button>
        )}
      </div>
    </div>
  );
};
