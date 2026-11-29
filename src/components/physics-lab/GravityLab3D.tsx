import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Camera, Crosshair, RotateCcw } from 'lucide-react';
import {
  ARENA_HALF_EXTENT,
  ArenaBoundaryMode,
  CelestialBody,
  G_SIM,
  GravityFxEvent,
  GravityTelemetry,
  SANDBOX_SPAWNERS,
  computeGravityTelemetry,
  computeSpacetimeDepression,
  createLaunchedSatellite,
  createSandboxBody,
  stepGravitySystem,
} from './gravityPhysics';
import {
  createCelestialSurfaceTexture,
  createPlanetaryRingTexture,
} from './planetTextures';
import type { GravitySpawnConfig } from './GravityLab2D';

export interface GravityLab3DProps {
  bodiesRef: React.MutableRefObject<CelestialBody[]>;
  fxEventsRef: React.MutableRefObject<GravityFxEvent[]>;
  trackedId: string | null;
  isPlaying: boolean;
  simSpeed: number;
  showTrails: boolean;
  boundaryMode: ArenaBoundaryMode;
  spawnConfig: GravitySpawnConfig | null;
  launchCounterRef: React.MutableRefObject<number>;
  onSelectTracked: (id: string) => void;
  onTelemetryUpdate: (telemetry: GravityTelemetry) => void;
  onBodyLaunched: (id: string) => void;
  onRosterSync: () => void;
  onStatusBanner: (msg: string) => void;
}

const GRID_SIZE = ARENA_HALF_EXTENT * 2; // 44 units (~1.6x expanded)
const GRID_SEGMENTS = 64;
const MAX_TRAIL_POINTS = 260;

const _raycaster = new THREE.Raycaster();
const _ndc = new THREE.Vector2();
const _orbitPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const _hitPt = new THREE.Vector3();
const _vA = new THREE.Vector3();
const _color = new THREE.Color();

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
    return true;
  }
}

function createGlowSpriteTexture(innerHex: string, midHex: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 2, 64, 64, 64);
  grad.addColorStop(0, innerHex);
  grad.addColorStop(0.32, midHex);
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createAccretionDiskTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  const cx = 256;
  const cy = 256;

  ctx.clearRect(0, 0, 512, 512);
  const grad = ctx.createRadialGradient(cx, cy, 62, cx, cy, 248);
  grad.addColorStop(0, 'rgba(0,0,0,0)');
  grad.addColorStop(0.14, 'rgba(255, 251, 235, 0.98)');
  grad.addColorStop(0.28, 'rgba(251, 191, 36, 0.92)');
  grad.addColorStop(0.52, 'rgba(249, 115, 22, 0.72)');
  grad.addColorStop(0.76, 'rgba(185, 28, 28, 0.32)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, 248, 0, Math.PI * 2);
  ctx.fill();

  for (let arm = 0; arm < 26; arm++) {
    const startAngle = (arm / 26) * Math.PI * 2;
    ctx.strokeStyle =
      arm % 3 === 0 ? 'rgba(255, 247, 214, 0.45)' : 'rgba(251, 146, 60, 0.35)';
    ctx.lineWidth = 2 + (arm % 4);
    ctx.beginPath();
    for (let t = 0; t <= 1; t += 0.04) {
      const r = 74 + t * 165;
      const a = startAngle + t * 2.15;
      const px = cx + Math.cos(a) * r;
      const py = cy + Math.sin(a) * r;
      if (t === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

interface BodyVisual3D {
  group: THREE.Group;
  baseRadius: number;
  planetMesh?: THREE.Mesh;
  pulsarJets?: THREE.Group;
  trailLine: THREE.Line;
  trailPositions: Float32Array;
  trailColors: Float32Array;
  accretionDisk?: THREE.Mesh;
  lensingRing?: THREE.Mesh;
  selectionRing?: THREE.Mesh;
  dispose: () => void;
}

interface FxVisual3D {
  group: THREE.Group;
  ringMesh: THREE.Mesh;
  ringMat: THREE.MeshBasicMaterial;
  coreMesh?: THREE.Mesh;
  coreMat?: THREE.MeshBasicMaterial;
  dispose: () => void;
}

export const GravityLab3D: React.FC<GravityLab3DProps> = ({
  bodiesRef,
  fxEventsRef,
  trackedId,
  isPlaying,
  simSpeed,
  showTrails,
  boundaryMode,
  spawnConfig,
  launchCounterRef,
  onSelectTracked,
  onTelemetryUpdate,
  onBodyLaunched,
  onRosterSync,
  onStatusBanner,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [interactionMode, setInteractionMode] = useState<'orbit' | 'launch'>('orbit');
  const [cameraPreset, setCameraPreset] = useState<'iso' | 'well' | 'top'>('iso');

  const propsRef = useRef({
    trackedId,
    isPlaying,
    simSpeed,
    showTrails,
    boundaryMode,
    spawnConfig,
    interactionMode,
    onSelectTracked,
    onTelemetryUpdate,
    onBodyLaunched,
    onRosterSync,
    onStatusBanner,
  });
  propsRef.current = {
    trackedId,
    isPlaying,
    simSpeed,
    showTrails,
    boundaryMode,
    spawnConfig,
    interactionMode,
    onSelectTracked,
    onTelemetryUpdate,
    onBodyLaunched,
    onRosterSync,
    onStatusBanner,
  };

  const controlsRef = useRef<OrbitControls | null>(null);
  const camAnimRef = useRef<{
    targetPos: THREE.Vector3 | null;
    targetLook: THREE.Vector3 | null;
  }>({ targetPos: null, targetLook: null });

  useEffect(() => {
    if (controlsRef.current) {
      controlsRef.current.enabled = interactionMode === 'orbit';
    }
  }, [interactionMode]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));

    const initW = Math.max(320, container.clientWidth);
    const initH = Math.max(300, container.clientHeight);
    renderer.setSize(initW, initH, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x02040a);
    scene.fog = new THREE.FogExp2(0x02040a, 0.0072);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(45, initW / initH, 0.1, 240);
    camera.position.set(0, 18.5, 27.5);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, -1.0, 0);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.minDistance = 6.0;
    controls.maxDistance = 68.0;
    controls.maxPolarAngle = Math.PI * 0.495;
    controls.enabled = propsRef.current.interactionMode === 'orbit';
    controls.update();
    controlsRef.current = controls;

    const onControlStart = () => {
      camAnimRef.current.targetPos = null;
      camAnimRef.current.targetLook = null;
    };
    controls.addEventListener('start', onControlStart);

    // Cinematic Deep-Space Lighting Rig: balanced ambient + hemisphere + warm stellar key + cool cosmic rim + amber back-fill
    const ambientLight = new THREE.AmbientLight(0x1e293b, 0.36);
    scene.add(ambientLight);
    const hemi = new THREE.HemisphereLight(0x93c5fd, 0x090d16, 0.72);
    scene.add(hemi);
    const starLight = new THREE.PointLight(0xfff1c1, 4.2, 95, 0.8);
    starLight.position.set(0, 2.2, 0);
    scene.add(starLight);
    const rimDir = new THREE.DirectionalLight(0x38bdf8, 1.15);
    rimDir.position.set(-16, 20, -18);
    scene.add(rimDir);
    const warmFillDir = new THREE.DirectionalLight(0xf59e0b, 0.42);
    warmFillDir.position.set(18, 8, 16);
    scene.add(warmFillDir);

    // Layered Depth-Parallax Starfield Skybox (Near luminous stars + Far cosmic dust)
    let seed = 9187;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };

    const nearStarCount = 650;
    const nearPos = new Float32Array(nearStarCount * 3);
    const nearCol = new Float32Array(nearStarCount * 3);
    for (let i = 0; i < nearStarCount; i++) {
      const theta = rand() * Math.PI * 2;
      const phi = Math.acos(2 * rand() - 1);
      const r = 64 + rand() * 34;
      nearPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      nearPos[i * 3 + 1] = r * Math.cos(phi);
      nearPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
      const tint = rand();
      _color.setHex(tint > 0.72 ? 0xbae6fd : tint > 0.36 ? 0xf8fafc : 0xfde68a);
      nearCol[i * 3] = _color.r;
      nearCol[i * 3 + 1] = _color.g;
      nearCol[i * 3 + 2] = _color.b;
    }
    const starsGeo = new THREE.BufferGeometry();
    starsGeo.setAttribute('position', new THREE.BufferAttribute(nearPos, 3));
    starsGeo.setAttribute('color', new THREE.BufferAttribute(nearCol, 3));
    const starsMat = new THREE.PointsMaterial({
      size: 0.32,
      vertexColors: true,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const nearStarsPoints = new THREE.Points(starsGeo, starsMat);
    scene.add(nearStarsPoints);

    const farStarCount = 1100;
    const farPos = new Float32Array(farStarCount * 3);
    const farCol = new Float32Array(farStarCount * 3);
    for (let i = 0; i < farStarCount; i++) {
      const theta = rand() * Math.PI * 2;
      const phi = Math.acos(2 * rand() - 1);
      const r = 105 + rand() * 65;
      farPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      farPos[i * 3 + 1] = r * Math.cos(phi);
      farPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
      const tint = rand();
      _color.setHex(tint > 0.65 ? 0x7dd3fc : tint > 0.3 ? 0xcbd5e1 : 0xc4b5fd);
      farCol[i * 3] = _color.r;
      farCol[i * 3 + 1] = _color.g;
      farCol[i * 3 + 2] = _color.b;
    }
    const farStarsGeo = new THREE.BufferGeometry();
    farStarsGeo.setAttribute('position', new THREE.BufferAttribute(farPos, 3));
    farStarsGeo.setAttribute('color', new THREE.BufferAttribute(farCol, 3));
    const farStarsMat = new THREE.PointsMaterial({
      size: 0.2,
      vertexColors: true,
      transparent: true,
      opacity: 0.56,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const farStarsPoints = new THREE.Points(farStarsGeo, farStarsMat);
    scene.add(farStarsPoints);

    // -----------------------------------------------------------------------
    // REAL-TIME 3D DEFORMED SPACETIME FABRIC WIREFRAME GRID (44 x 44)
    // -----------------------------------------------------------------------
    const gridGeo = new THREE.PlaneGeometry(GRID_SIZE, GRID_SIZE, GRID_SEGMENTS, GRID_SEGMENTS);
    gridGeo.rotateX(-Math.PI / 2);
    const vCount = gridGeo.attributes.position.count;
    const gridColors = new Float32Array(vCount * 3);
    gridGeo.setAttribute('color', new THREE.BufferAttribute(gridColors, 3));

    const wireMat = new THREE.MeshBasicMaterial({
      vertexColors: true,
      wireframe: true,
      transparent: true,
      opacity: 0.74,
    });
    const spacetimeWireMesh = new THREE.Mesh(gridGeo, wireMat);
    spacetimeWireMesh.position.y = -0.35;
    scene.add(spacetimeWireMesh);

    const membraneMat = new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.13,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const spacetimeMembrane = new THREE.Mesh(gridGeo, membraneMat);
    spacetimeMembrane.position.y = -0.38;
    scene.add(spacetimeMembrane);

    // -----------------------------------------------------------------------
    // LUMINOUS 3D ARENA CONTAINMENT PERIMETER BORDER (±22)
    // -----------------------------------------------------------------------
    const H = ARENA_HALF_EXTENT;
    const borderPts = [
      new THREE.Vector3(-H, 0.05, -H),
      new THREE.Vector3(H, 0.05, -H),
      new THREE.Vector3(H, 0.05, H),
      new THREE.Vector3(-H, 0.05, H),
    ];
    const borderGeo = new THREE.BufferGeometry().setFromPoints(borderPts);
    const borderMat = new THREE.LineBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.88,
    });
    const borderLoop = new THREE.LineLoop(borderGeo, borderMat);
    scene.add(borderLoop);

    const upperBorderGeo = new THREE.BufferGeometry().setFromPoints(
      borderPts.map((p) => new THREE.Vector3(p.x, 1.1, p.z))
    );
    const upperBorderMat = new THREE.LineBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.28,
    });
    const upperBorderLoop = new THREE.LineLoop(upperBorderGeo, upperBorderMat);
    scene.add(upperBorderLoop);

    // Subtle glowing containment wall ribbon around perimeter
    const wallGeo = new THREE.PlaneGeometry(GRID_SIZE, 1.1);
    const wallMat = new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.06,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const wallGroup = new THREE.Group();
    const wallConfigs = [
      { pos: [0, 0.52, -H] as const, rotY: 0 },
      { pos: [0, 0.52, H] as const, rotY: 0 },
      { pos: [-H, 0.52, 0] as const, rotY: Math.PI / 2 },
      { pos: [H, 0.52, 0] as const, rotY: Math.PI / 2 },
    ];
    for (const wc of wallConfigs) {
      const m = new THREE.Mesh(wallGeo, wallMat);
      m.position.set(wc.pos[0], wc.pos[1], wc.pos[2]);
      m.rotation.y = wc.rotY;
      wallGroup.add(m);
    }
    scene.add(wallGroup);

    // Shared procedural textures & cache for celestial surface textures
    const starGlowTex = createGlowSpriteTexture('rgba(255,250,220,0.95)', 'rgba(245,158,11,0.38)');
    const blueGlowTex = createGlowSpriteTexture('rgba(224,242,254,0.95)', 'rgba(56,189,248,0.44)');
    const cyanGlowTex = createGlowSpriteTexture('rgba(236,254,255,0.98)', 'rgba(34,211,238,0.46)');
    const accretionTex = createAccretionDiskTexture();

    const surfaceTexCache = new Map<string, THREE.CanvasTexture>();
    const ringTexCache = new Map<string, THREE.CanvasTexture>();
    const getSurfaceTex = (b: CelestialBody) => {
      const key = `${b.textureId ?? 'fallback'}:${b.colorHex}`;
      let tex = surfaceTexCache.get(key);
      if (!tex) {
        tex = createCelestialSurfaceTexture(b.textureId, b.colorHex);
        surfaceTexCache.set(key, tex);
      }
      return tex;
    };
    const getRingTex = (style?: 'saturn' | 'crystallis' | 'default') => {
      const key = style ?? 'default';
      let tex = ringTexCache.get(key);
      if (!tex) {
        tex = createPlanetaryRingTexture(style);
        ringTexCache.set(key, tex);
      }
      return tex;
    };

    const bodyVisuals = new Map<string, BodyVisual3D>();
    const fxVisuals = new Map<string, FxVisual3D>();
    const bodiesGroup = new THREE.Group();
    const trailsGroup = new THREE.Group();
    const fxGroup = new THREE.Group();
    scene.add(bodiesGroup);
    scene.add(trailsGroup);
    scene.add(fxGroup);

    // Shared FX geometries
    const fxRingGeo = new THREE.RingGeometry(0.76, 1.0, 48);
    fxRingGeo.rotateX(-Math.PI / 2);
    const fxSphereGeo = new THREE.SphereGeometry(0.55, 20, 20);

    // 3D Launch preview line & origin marker
    const launchLineGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(),
      new THREE.Vector3(),
    ]);
    const launchLineMat = new THREE.LineBasicMaterial({
      color: 0x34d399,
      transparent: true,
      opacity: 0.95,
    });
    const launchPreviewLine = new THREE.Line(launchLineGeo, launchLineMat);
    launchPreviewLine.visible = false;
    scene.add(launchPreviewLine);

    const launchOriginMarker = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 16, 16),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
    );
    launchOriginMarker.visible = false;
    scene.add(launchOriginMarker);

    function createVisualForBody(b: CelestialBody): BodyVisual3D {
      const group = new THREE.Group();
      const baseRadius = Math.max(0.08, b.radius);
      const disposables: Array<{ dispose: () => void }> = [];
      let planetMesh: THREE.Mesh | undefined;
      let pulsarJets: THREE.Group | undefined;
      let accretionDisk: THREE.Mesh | undefined;
      let lensingRing: THREE.Mesh | undefined;
      let selectionRing: THREE.Mesh | undefined;

      if (b.kind === 'black_hole') {
        const ehGeo = new THREE.SphereGeometry(baseRadius, 32, 32);
        const ehMat = new THREE.MeshBasicMaterial({ color: 0x000000 });
        group.add(new THREE.Mesh(ehGeo, ehMat));
        disposables.push(ehGeo, ehMat);

        const photonGeo = new THREE.TorusGeometry(baseRadius * 1.14, baseRadius * 0.055, 16, 64);
        const photonMat = new THREE.MeshBasicMaterial({
          color: 0xfef3c7,
          transparent: true,
          opacity: 0.96,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        const photonMesh = new THREE.Mesh(photonGeo, photonMat);
        photonMesh.rotation.x = Math.PI / 2;
        group.add(photonMesh);
        disposables.push(photonGeo, photonMat);

        const diskGeo = new THREE.PlaneGeometry(baseRadius * 7.4, baseRadius * 7.4);
        const diskMat = new THREE.MeshBasicMaterial({
          map: accretionTex,
          transparent: true,
          opacity: 0.94,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        accretionDisk = new THREE.Mesh(diskGeo, diskMat);
        accretionDisk.rotation.x = -Math.PI / 2 + 0.14;
        accretionDisk.renderOrder = 4;
        group.add(accretionDisk);
        disposables.push(diskGeo, diskMat);

        const lensGeo = new THREE.RingGeometry(baseRadius * 1.12, baseRadius * 2.55, 64);
        const lensMat = new THREE.MeshBasicMaterial({
          color: 0xfb923c,
          transparent: true,
          opacity: 0.34,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        lensingRing = new THREE.Mesh(lensGeo, lensMat);
        lensingRing.renderOrder = 4;
        group.add(lensingRing);
        disposables.push(lensGeo, lensMat);

        // Volumetric additive accretion corona glow around black hole
        const bhHaloMat = new THREE.SpriteMaterial({
          map: starGlowTex,
          transparent: true,
          opacity: 0.64,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        const bhHalo = new THREE.Sprite(bhHaloMat);
        bhHalo.scale.setScalar(baseRadius * 7.8);
        group.add(bhHalo);
        disposables.push(bhHaloMat);
      } else if (b.kind === 'star' || b.kind === 'white_dwarf') {
        const geo = new THREE.SphereGeometry(baseRadius, 32, 32);
        const surfTex = getSurfaceTex(b);
        const mat = new THREE.MeshStandardMaterial({
          map: surfTex,
          color: '#ffffff',
          emissive: b.emissiveHex,
          emissiveIntensity: b.kind === 'white_dwarf' ? 2.2 : 1.55,
          roughness: 0.32,
          metalness: 0.04,
        });
        planetMesh = new THREE.Mesh(geo, mat);
        group.add(planetMesh);
        disposables.push(geo, mat);

        const isBlue = b.textureId === 'blue_giant' || b.kind === 'white_dwarf';
        const sprMat = new THREE.SpriteMaterial({
          map: b.kind === 'white_dwarf' ? cyanGlowTex : isBlue ? blueGlowTex : starGlowTex,
          transparent: true,
          opacity: 0.88,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        const sprite = new THREE.Sprite(sprMat);
        sprite.scale.setScalar(baseRadius * (b.kind === 'white_dwarf' ? 5.6 : 4.5));
        group.add(sprite);
        disposables.push(sprMat);
      } else if (b.kind === 'neutron_star') {
        const geo = new THREE.SphereGeometry(baseRadius, 24, 24);
        const mat = new THREE.MeshStandardMaterial({
          color: 0xecfeff,
          emissive: 0x22d3ee,
          emissiveIntensity: 2.4,
          roughness: 0.15,
          metalness: 0.1,
        });
        planetMesh = new THREE.Mesh(geo, mat);
        group.add(planetMesh);
        disposables.push(geo, mat);

        const sprMat = new THREE.SpriteMaterial({
          map: cyanGlowTex,
          transparent: true,
          opacity: 0.9,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        const sprite = new THREE.Sprite(sprMat);
        sprite.scale.setScalar(baseRadius * 5.2);
        group.add(sprite);
        disposables.push(sprMat);

        // Twin Relativistic Pulsar Polar Jets
        pulsarJets = new THREE.Group();
        const jetLen = baseRadius * 11.5;
        const jetGeo = new THREE.CylinderGeometry(baseRadius * 0.65, baseRadius * 0.14, jetLen, 16, 1, true);
        const jetMat = new THREE.MeshBasicMaterial({
          color: 0x67e8f9,
          transparent: true,
          opacity: 0.56,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        const topJet = new THREE.Mesh(jetGeo, jetMat);
        topJet.position.y = jetLen * 0.5;
        const botJet = new THREE.Mesh(jetGeo, jetMat);
        botJet.rotation.z = Math.PI;
        botJet.position.y = -jetLen * 0.5;
        pulsarJets.add(topJet, botJet);
        pulsarJets.rotation.z = 0.42;
        group.add(pulsarJets);
        disposables.push(jetGeo, jetMat);
      } else if (b.kind === 'debris') {
        const geo = new THREE.SphereGeometry(baseRadius, 10, 10);
        const mat = new THREE.MeshBasicMaterial({
          color: b.colorHex,
          transparent: true,
          opacity: 0.92,
          blending: THREE.AdditiveBlending,
        });
        group.add(new THREE.Mesh(geo, mat));
        disposables.push(geo, mat);
      } else {
        const geo = new THREE.SphereGeometry(baseRadius, 28, 28);
        const surfTex = getSurfaceTex(b);
        const mat = new THREE.MeshStandardMaterial({
          map: surfTex,
          emissive: b.emissiveHex,
          emissiveIntensity: b.textureId === 'pyros' || b.textureId === 'aqualon' ? 0.55 : 0.26,
          roughness: 0.52,
          metalness: 0.12,
        });
        planetMesh = new THREE.Mesh(geo, mat);
        group.add(planetMesh);
        disposables.push(geo, mat);

        if (b.hasRings) {
          const rGeo = new THREE.RingGeometry(baseRadius * 1.38, baseRadius * 2.45, 64);
          // Remap RingGeometry UVs radially so our 1D radial ring texture maps cleanly!
          const pos = rGeo.attributes.position;
          const uv = rGeo.attributes.uv;
          const innerR = baseRadius * 1.38;
          const outerR = baseRadius * 2.45;
          for (let i = 0; i < pos.count; i++) {
            const rx = pos.getX(i);
            const ry = pos.getY(i);
            const dist = Math.hypot(rx, ry);
            const u = (dist - innerR) / Math.max(0.001, outerR - innerR);
            uv.setXY(i, u, 0.5);
          }
          const rMat = new THREE.MeshBasicMaterial({
            map: getRingTex(b.ringStyle),
            transparent: true,
            opacity: 0.88,
            side: THREE.DoubleSide,
            depthWrite: false,
          });
          const ring = new THREE.Mesh(rGeo, rMat);
          ring.rotation.x = -Math.PI / 2 + 0.34;
          group.add(ring);
          disposables.push(rGeo, rMat);
        }

        const selGeo = new THREE.RingGeometry(baseRadius * 1.48, baseRadius * 1.75, 32);
        const selMat = new THREE.MeshBasicMaterial({
          color: 0x38bdf8,
          transparent: true,
          opacity: 0.85,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        selectionRing = new THREE.Mesh(selGeo, selMat);
        selectionRing.rotation.x = -Math.PI / 2;
        selectionRing.visible = false;
        group.add(selectionRing);
        disposables.push(selGeo, selMat);
      }

      // Luminous 3D Orbital Trail Line
      const trailPositions = new Float32Array(MAX_TRAIL_POINTS * 3);
      const trailColors = new Float32Array(MAX_TRAIL_POINTS * 3);
      const trailGeo = new THREE.BufferGeometry();
      trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPositions, 3));
      trailGeo.setAttribute('color', new THREE.BufferAttribute(trailColors, 3));
      trailGeo.setDrawRange(0, 0);

      const trailMat = new THREE.LineBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: b.kind === 'debris' ? 0.6 : 0.88,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const trailLine = new THREE.Line(trailGeo, trailMat);
      trailLine.frustumCulled = false;
      disposables.push(trailGeo, trailMat);

      bodiesGroup.add(group);
      trailsGroup.add(trailLine);

      return {
        group,
        baseRadius,
        planetMesh,
        pulsarJets,
        trailLine,
        trailPositions,
        trailColors,
        accretionDisk,
        lensingRing,
        selectionRing,
        dispose: () => {
          bodiesGroup.remove(group);
          trailsGroup.remove(trailLine);
          disposables.forEach((d) => d.dispose());
        },
      };
    }

    function createVisualForFx(ev: GravityFxEvent): FxVisual3D {
      const group = new THREE.Group();
      const ringMat = new THREE.MeshBasicMaterial({
        color: ev.colorHex,
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const ringMesh = new THREE.Mesh(fxRingGeo, ringMat);
      if (ev.kind === 'boundary_flash') {
        ringMesh.rotation.x = Math.PI / 2;
        if (ev.edge === 'left' || ev.edge === 'right') {
          ringMesh.rotation.y = Math.PI / 2;
        }
      }
      group.add(ringMesh);

      let coreMesh: THREE.Mesh | undefined;
      let coreMat: THREE.MeshBasicMaterial | undefined;
      if (
        ev.kind === 'supernova' ||
        ev.kind === 'hypernova' ||
        ev.kind === 'planetary_nebula' ||
        ev.kind === 'black_hole_consume' ||
        ev.kind === 'collision_shatter'
      ) {
        coreMat = new THREE.MeshBasicMaterial({
          color: ev.colorHex,
          transparent: true,
          opacity: 0.42,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        coreMesh = new THREE.Mesh(fxSphereGeo, coreMat);
        group.add(coreMesh);
      }

      group.position.set(ev.x, ev.y + 0.3, ev.z);
      fxGroup.add(group);

      return {
        group,
        ringMesh,
        ringMat,
        coreMesh,
        coreMat,
        dispose: () => {
          fxGroup.remove(group);
          ringMat.dispose();
          coreMat?.dispose();
        },
      };
    }

    // 3D Click-and-drag launch handlers on the orbital plane
    let drag3D: { active: boolean; sx: number; sz: number; cx: number; cz: number } = {
      active: false,
      sx: 0,
      sz: 0,
      cx: 0,
      cz: 0,
    };

    const raycastPlane = (ev: PointerEvent): THREE.Vector3 | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      _ndc.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      _ndc.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      _raycaster.setFromCamera(_ndc, camera);
      const hit = _raycaster.ray.intersectPlane(_orbitPlane, _hitPt);
      if (!hit) return null;
      _hitPt.x = Math.max(-H + 0.8, Math.min(H - 0.8, _hitPt.x));
      _hitPt.z = Math.max(-H + 0.8, Math.min(H - 0.8, _hitPt.z));
      return _hitPt;
    };

    const onPointerDown = (ev: PointerEvent) => {
      if (propsRef.current.interactionMode !== 'launch') return;
      const pt = raycastPlane(ev);
      if (!pt) return;
      drag3D = { active: true, sx: pt.x, sz: pt.z, cx: pt.x, cz: pt.z };
      launchOriginMarker.position.set(pt.x, 0.25, pt.z);
      launchOriginMarker.visible = true;
      launchPreviewLine.visible = true;
      renderer.domElement.setPointerCapture(ev.pointerId);
    };

    const onPointerMove = (ev: PointerEvent) => {
      if (!drag3D.active) return;
      const pt = raycastPlane(ev);
      if (!pt) return;
      drag3D.cx = pt.x;
      drag3D.cz = pt.z;
      const posAttr = launchLineGeo.attributes.position as THREE.BufferAttribute;
      posAttr.setXYZ(0, drag3D.sx, 0.25, drag3D.sz);
      posAttr.setXYZ(1, drag3D.cx, 0.25, drag3D.cz);
      posAttr.needsUpdate = true;
    };

    const onPointerUp = (ev: PointerEvent) => {
      if (!drag3D.active) return;
      drag3D.active = false;
      launchOriginMarker.visible = false;
      launchPreviewLine.visible = false;
      renderer.domElement.releasePointerCapture(ev.pointerId);

      let vx = (drag3D.cx - drag3D.sx) * 0.75;
      let vz = (drag3D.cz - drag3D.sz) * 0.75;
      const activeSpawn = propsRef.current.spawnConfig;
      if (Math.hypot(vx, vz) < 0.22) {
        const primaries = bodiesRef.current.filter(
          (b) =>
            b.kind === 'star' ||
            b.kind === 'black_hole' ||
            b.kind === 'neutron_star' ||
            b.kind === 'white_dwarf'
        );
        const totalM = primaries.reduce((acc, b) => acc + b.mass, 0);
        const r = Math.max(1.5, Math.hypot(drag3D.sx, drag3D.sz));
        if (totalM > 0.05 && activeSpawn?.kind !== 'star' && activeSpawn?.kind !== 'black_hole') {
          const vCirc = Math.sqrt((G_SIM * totalM) / r);
          vx = (-drag3D.sz / r) * vCirc;
          vz = (drag3D.sx / r) * vCirc;
        } else {
          vx = 0;
          vz = 0;
        }
      }

      const idx = launchCounterRef.current++;
      const spawned = activeSpawn
        ? createSandboxBody(activeSpawn.kind, drag3D.sx, drag3D.sz, vx, vz, activeSpawn.mass, idx)
        : createLaunchedSatellite(drag3D.sx, drag3D.sz, vx, vz, idx);
      bodiesRef.current = [...bodiesRef.current, spawned];
      propsRef.current.onBodyLaunched(spawned.id);
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    const onResize = () => {
      if (!container) return;
      const w = Math.max(320, container.clientWidth);
      const h = Math.max(300, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    const ro = new ResizeObserver(onResize);
    ro.observe(container);

    let frameId = 0;
    let disposed = false;
    let prevTime = performance.now();
    let lastTelTime = 0;
    let lastBodySig = '';

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.04, (now - prevTime) / 1000);
      prevTime = now;

      const {
        trackedId: activeTracked,
        isPlaying: playing,
        simSpeed: speed,
        showTrails: trailsOn,
        boundaryMode: bMode,
        onTelemetryUpdate: emitTelemetry,
        onRosterSync: syncRoster,
        onStatusBanner: pushBanner,
      } = propsRef.current;

      // 1. Step N-Body Physics
      if (playing) {
        bodiesRef.current = stepGravitySystem(bodiesRef.current, dt * speed, 5, {
          boundaryMode: bMode,
          arenaHalfExtent: ARENA_HALF_EXTENT,
          onEvent: (ev) => {
            fxEventsRef.current.push(ev);
            if (fxEventsRef.current.length > 48) fxEventsRef.current.shift();
            if (ev.label && ev.kind !== 'boundary_flash') {
              pushBanner(ev.label);
            }
          },
        });
      }

      // Advance FX events
      const fxList = fxEventsRef.current;
      let hasBoundaryFlash = false;
      for (let i = fxList.length - 1; i >= 0; i--) {
        fxList[i].age += dt;
        if (fxList[i].kind === 'boundary_flash') hasBoundaryFlash = true;
        if (fxList[i].age >= fxList[i].duration) {
          fxList.splice(i, 1);
        }
      }

      // Update Containment Border visual appearance
      borderLoop.visible = true;
      upperBorderLoop.visible = bMode === 'bounce';
      wallGroup.visible = bMode === 'bounce';
      if (bMode === 'bounce') {
        borderMat.color.setHex(hasBoundaryFlash ? 0xa5f3fc : 0x22d3ee);
        borderMat.opacity = hasBoundaryFlash ? 1.0 : 0.78;
        wallMat.opacity = hasBoundaryFlash ? 0.14 : 0.055;
      } else {
        borderMat.color.setHex(0x64748b);
        borderMat.opacity = 0.28;
      }

      const bodies = bodiesRef.current;
      const sig = bodies
        .filter((b) => b.kind !== 'debris')
        .map((b) => b.id)
        .join(',');
      if (sig !== lastBodySig) {
        lastBodySig = sig;
        syncRoster();
      }

      if (now - lastTelTime > 120) {
        lastTelTime = now;
        emitTelemetry(computeGravityTelemetry(bodies, activeTracked));
      }

      // 2. Smooth Camera Preset Interpolation
      if (camAnimRef.current.targetPos && camAnimRef.current.targetLook) {
        const alpha = 1 - Math.exp(-6 * dt);
        camera.position.lerp(camAnimRef.current.targetPos, alpha);
        controls.target.lerp(camAnimRef.current.targetLook, alpha);
        if (
          camera.position.distanceTo(camAnimRef.current.targetPos) < 0.05 &&
          controls.target.distanceTo(camAnimRef.current.targetLook) < 0.05
        ) {
          camAnimRef.current.targetPos = null;
          camAnimRef.current.targetLook = null;
        }
      }

      // 3. Reconcile 3D Body Visuals
      const aliveIds = new Set(bodies.map((b) => b.id));
      for (const [id, vis] of bodyVisuals.entries()) {
        if (!aliveIds.has(id)) {
          vis.dispose();
          bodyVisuals.delete(id);
        }
      }

      const primaryStar = bodies.find(
        (b) => b.kind === 'star' || b.kind === 'black_hole' || b.kind === 'white_dwarf'
      );
      if (primaryStar) {
        starLight.position.set(primaryStar.x, primaryStar.y + 2.0, primaryStar.z);
      }

      for (const b of bodies) {
        let vis = bodyVisuals.get(b.id);
        if (!vis) {
          vis = createVisualForBody(b);
          bodyVisuals.set(b.id, vis);
        }

        // Dynamically scale mesh whenever Black Hole or merged planet grows in radius!
        const scaleRatio = Math.max(0.25, b.radius / vis.baseRadius);
        vis.group.scale.setScalar(scaleRatio);

        const dip = computeSpacetimeDepression(b.x, b.z, bodies);
        const yPos =
          b.kind === 'star' || b.kind === 'black_hole'
            ? Math.max(-2.6, dip * 0.42)
            : b.y + Math.max(-1.0, dip * 0.22) + 0.36;
        vis.group.position.set(b.x, yPos, b.z);

        if (vis.planetMesh) {
          vis.planetMesh.rotation.y += dt * (b.kind === 'star' ? 0.22 : 0.65);
        }
        if (vis.pulsarJets) {
          vis.pulsarJets.rotation.y += dt * 6.5;
        }
        if (vis.accretionDisk) {
          vis.accretionDisk.rotation.z -= dt * 1.6;
        }
        if (vis.lensingRing) {
          _vA.copy(camera.position);
          vis.lensingRing.lookAt(_vA);
        }
        if (vis.selectionRing) {
          vis.selectionRing.visible = b.id === activeTracked;
          if (vis.selectionRing.visible) {
            vis.selectionRing.rotation.z += dt * 1.5;
          }
        }

        // Update 3D Luminous Orbital Trail
        vis.trailLine.visible = trailsOn && b.trail.length >= 2;
        if (vis.trailLine.visible) {
          const trail = b.trail;
          const count = Math.min(MAX_TRAIL_POINTS, trail.length);
          const startIdx = trail.length - count;
          _color.set(b.colorHex);

          for (let i = 0; i < count; i++) {
            const pt = trail[startIdx + i];
            const frac = i / Math.max(1, count - 1);
            const fade = frac * frac;
            const ptDip = computeSpacetimeDepression(pt.x, pt.z, bodies);
            const ptY =
              b.kind === 'star' || b.kind === 'black_hole'
                ? Math.max(-2.6, ptDip * 0.42)
                : pt.y + Math.max(-1.0, ptDip * 0.22) + 0.36;
            vis.trailPositions[i * 3] = pt.x;
            vis.trailPositions[i * 3 + 1] = ptY;
            vis.trailPositions[i * 3 + 2] = pt.z;

            vis.trailColors[i * 3] = _color.r * fade;
            vis.trailColors[i * 3 + 1] = _color.g * fade;
            vis.trailColors[i * 3 + 2] = _color.b * fade;
          }
          const geo = vis.trailLine.geometry;
          geo.attributes.position.needsUpdate = true;
          geo.attributes.color.needsUpdate = true;
          geo.setDrawRange(0, count);
        }
      }

      // 4. Reconcile & Animate 3D Shockwave / Supernova / Boundary Flash FX
      const aliveFx = new Set(fxList.map((e) => e.id));
      for (const [id, fvis] of fxVisuals.entries()) {
        if (!aliveFx.has(id)) {
          fvis.dispose();
          fxVisuals.delete(id);
        }
      }
      for (const ev of fxList) {
        let fvis = fxVisuals.get(ev.id);
        if (!fvis) {
          fvis = createVisualForFx(ev);
          fxVisuals.set(ev.id, fvis);
        }
        const t = Math.min(1, ev.age / Math.max(0.01, ev.duration));
        const r = 0.4 + Math.pow(t, 0.7) * ev.maxRadius;
        const fade = (1 - t) * (1 - t);
        fvis.ringMesh.scale.setScalar(r);
        fvis.ringMat.opacity = fade * 0.9;
        if (fvis.coreMesh && fvis.coreMat) {
          fvis.coreMesh.scale.setScalar(0.45 + Math.pow(t, 0.65) * ev.maxRadius * 0.65);
          fvis.coreMat.opacity = fade * 0.36;
        }
      }

      // 5. Deform 3D Spacetime Fabric Wireframe Grid in Real Time
      const posAttr = gridGeo.attributes.position as THREE.BufferAttribute;
      const colAttr = gridGeo.attributes.color as THREE.BufferAttribute;
      for (let i = 0; i < vCount; i++) {
        const vx = posAttr.getX(i);
        const vz = posAttr.getZ(i);
        const yDip = computeSpacetimeDepression(vx, vz, bodies);
        posAttr.setY(i, yDip);

        const depthNorm = Math.min(1, Math.abs(yDip) / 5.2);
        if (depthNorm < 0.32) {
          const t = depthNorm / 0.32;
          colAttr.setXYZ(i, 0.14 + t * 0.04, 0.24 + t * 0.5, 0.48 + t * 0.48);
        } else if (depthNorm < 0.68) {
          const t = (depthNorm - 0.32) / 0.36;
          colAttr.setXYZ(i, 0.18 + t * 0.78, 0.74 - t * 0.14, 0.96 - t * 0.86);
        } else {
          const t = (depthNorm - 0.68) / 0.32;
          colAttr.setXYZ(i, 0.96 + t * 0.04, 0.6 - t * 0.34, 0.1 + t * 0.28);
        }
      }
      posAttr.needsUpdate = true;
      colAttr.needsUpdate = true;

      // Subtle depth-parallax drift on layered starfields
      nearStarsPoints.rotation.y += dt * 0.008;
      farStarsPoints.rotation.y += dt * 0.0025;

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    }

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }
    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      ro.disconnect();
      controls.removeEventListener('start', onControlStart);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      controls.dispose();
      controlsRef.current = null;

      for (const vis of bodyVisuals.values()) vis.dispose();
      bodyVisuals.clear();
      for (const fvis of fxVisuals.values()) fvis.dispose();
      fxVisuals.clear();
      for (const tex of surfaceTexCache.values()) tex.dispose();
      surfaceTexCache.clear();
      for (const tex of ringTexCache.values()) tex.dispose();
      ringTexCache.clear();

      gridGeo.dispose();
      wireMat.dispose();
      membraneMat.dispose();
      borderGeo.dispose();
      borderMat.dispose();
      upperBorderGeo.dispose();
      upperBorderMat.dispose();
      wallGeo.dispose();
      wallMat.dispose();
      fxRingGeo.dispose();
      fxSphereGeo.dispose();
      starsGeo.dispose();
      starsMat.dispose();
      farStarsGeo.dispose();
      farStarsMat.dispose();
      starGlowTex.dispose();
      blueGlowTex.dispose();
      cyanGlowTex.dispose();
      accretionTex.dispose();
      launchLineGeo.dispose();
      launchLineMat.dispose();
      launchOriginMarker.geometry.dispose();
      (launchOriginMarker.material as THREE.Material).dispose();
      envRT.dispose();
      renderer.dispose();
    };
  }, [bodiesRef, fxEventsRef, launchCounterRef]);

  const applyCameraPreset = (preset: 'iso' | 'well' | 'top') => {
    setCameraPreset(preset);
    if (preset === 'iso') {
      camAnimRef.current.targetPos = new THREE.Vector3(0, 18.5, 27.5);
      camAnimRef.current.targetLook = new THREE.Vector3(0, -1.0, 0);
    } else if (preset === 'well') {
      camAnimRef.current.targetPos = new THREE.Vector3(0, 5.8, 17.5);
      camAnimRef.current.targetLook = new THREE.Vector3(0, -2.2, 0);
    } else {
      camAnimRef.current.targetPos = new THREE.Vector3(0, 42.0, 0.8);
      camAnimRef.current.targetLook = new THREE.Vector3(0, -0.5, 0);
    }
  };

  const activeSpawnerLabel = spawnConfig
    ? SANDBOX_SPAWNERS.find((s) => s.id === spawnConfig.kind)?.label ?? 'Objek'
    : 'Satelit';

  return (
    <div className="relative w-full h-[480px] sm:h-[530px] rounded-xl overflow-hidden border border-white/12 bg-[#02040A]">
      <div
        ref={mountRef}
        style={{ cursor: interactionMode === 'launch' ? 'crosshair' : 'grab', touchAction: 'none' }}
        className="w-full h-full"
      />

      {/* Top-Left Guidance Caption (Opaque — Zero backdrop-blur Over WebGL) */}
      <div className="pointer-events-none absolute top-3 left-3 px-2.5 py-1.5 rounded-lg bg-[#070B16]/92 border border-white/10 text-[11px] text-[#CBD5E1]">
        {interactionMode === 'orbit'
          ? `Grid ruang-waktu 3D (±22) · Batas: ${boundaryMode === 'bounce' ? 'Pantul Elastis' : 'Terbuka'} · Seret untuk orbit kamera`
          : `Mode Luncur (${activeSpawnerLabel}): Klik & seret pada bidang orbit untuk meluncurkan`}
      </div>

      {/* Bottom-Center Unified Camera & Launch Mode Dock */}
      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex flex-wrap items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#070B16]/92 border border-white/12 text-xs">
        <button
          type="button"
          onClick={() => setInteractionMode(interactionMode === 'orbit' ? 'launch' : 'orbit')}
          className={`px-2.5 py-1 rounded-lg font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
            interactionMode === 'launch'
              ? 'bg-[#10B981] text-slate-950'
              : 'bg-slate-800/90 text-[#E2E8F0] hover:bg-slate-700'
          }`}
        >
          <Crosshair className="w-3.5 h-3.5" />
          <span>
            {interactionMode === 'launch'
              ? `Luncurkan ${activeSpawnerLabel} (Aktif)`
              : `Mode Luncur 3D`}
          </span>
        </button>

        <span className="text-white/20 px-0.5">|</span>

        <Camera className="w-3.5 h-3.5 text-[#F59E0B] shrink-0" />
        <button
          type="button"
          onClick={() => applyCameraPreset('iso')}
          className={`px-2 py-1 rounded-lg font-medium cursor-pointer whitespace-nowrap ${
            cameraPreset === 'iso' ? 'bg-[#F59E0B] text-slate-950 font-bold' : 'text-[#CBD5E1] hover:bg-white/10'
          }`}
        >
          Isometrik
        </button>
        <button
          type="button"
          onClick={() => applyCameraPreset('well')}
          className={`px-2 py-1 rounded-lg font-medium cursor-pointer whitespace-nowrap ${
            cameraPreset === 'well' ? 'bg-[#F59E0B] text-slate-950 font-bold' : 'text-[#CBD5E1] hover:bg-white/10'
          }`}
        >
          Sumur Gravitasi
        </button>
        <button
          type="button"
          onClick={() => applyCameraPreset('top')}
          className={`px-2 py-1 rounded-lg font-medium cursor-pointer whitespace-nowrap ${
            cameraPreset === 'top' ? 'bg-[#F59E0B] text-slate-950 font-bold' : 'text-[#CBD5E1] hover:bg-white/10'
          }`}
        >
          Atas
        </button>
        <button
          type="button"
          onClick={() => applyCameraPreset('iso')}
          title="Reset Kamera"
          className="p-1 rounded-lg text-[#94A3B8] hover:text-white hover:bg-white/10 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
