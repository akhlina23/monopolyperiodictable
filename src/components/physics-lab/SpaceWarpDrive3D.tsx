import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  AlertTriangle,
  Camera,
  Clock,
  Compass,
  Eye,
  Flame,
  Gauge,
  Radio,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Zap,
} from 'lucide-react';
import {
  WarpDriveModeId,
  WarpSimParams,
  computeWarpTelemetry,
  evaluateAlcubierreExpansionTheta,
  evaluateAlcubierreShape,
} from './warpCosmologyPhysics';
import {
  detectSoftwareWebGL,
  disposeObject3DTree,
  scheduleSoftwareAfterDraw,
} from './threeLabUtils';

export interface SpaceWarpDrive3DProps {
  params: WarpSimParams;
  onParamsChange: (patch: Partial<WarpSimParams>) => void;
}

const WARP_MODE_OPTIONS: Array<{
  id: WarpDriveModeId;
  label: string;
  badge: string;
  accentHex: string;
}> = [
  {
    id: 'alcubierre',
    label: 'Alcubierre FTL',
    badge: 'v > c · T₀₀ < 0',
    accentHex: '#38BDF8',
  },
  {
    id: 'natario',
    label: 'Natário Zero-Expansion',
    badge: 'θ = 0 · Geser',
    accentHex: '#A78BFA',
  },
  {
    id: 'subluminal',
    label: 'Bobrick–Martire & Fuchs',
    badge: 'v < c · Materi +',
    accentHex: '#34D399',
  },
  {
    id: 'collapse',
    label: 'Runtuhnya Gelembung',
    badge: 'Clough 2024 GW',
    accentHex: '#FB7185',
  },
];

const _tmpColor = new THREE.Color();

function createRadialGlowTexture(inner: string, mid: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 2, 64, 64, 64);
  grad.addColorStop(0, inner);
  grad.addColorStop(0.35, mid);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Multi-part procedural NASA/Harold White IXS Enterprise ring starship oriented along +X.
 */
function buildIXSRingStarship(cyanGlowTex: THREE.CanvasTexture): {
  group: THREE.Group;
  ringOuter: THREE.Mesh;
  ringInner: THREE.Mesh;
  thrusterSprite: THREE.Sprite;
} {
  const ship = new THREE.Group();

  const hullMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    metalness: 0.72,
    roughness: 0.28,
  });
  const darkTrimMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.65,
    roughness: 0.36,
  });
  const glowCyanMat = new THREE.MeshStandardMaterial({
    color: 0x67e8f9,
    emissive: 0x06b6d4,
    emissiveIntensity: 2.0,
    roughness: 0.2,
    metalness: 0.1,
  });
  const ringAlloyMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    emissive: 0x1d4ed8,
    emissiveIntensity: 0.55,
    metalness: 0.78,
    roughness: 0.22,
  });

  // Main sleek central fuselage along X axis
  const coreGeo = new THREE.CylinderGeometry(0.16, 0.24, 1.85, 24);
  coreGeo.rotateZ(-Math.PI / 2);
  const coreMesh = new THREE.Mesh(coreGeo, hullMat);
  ship.add(coreMesh);

  // Tapered forward nosecone (+X)
  const noseGeo = new THREE.ConeGeometry(0.16, 0.72, 24);
  noseGeo.rotateZ(-Math.PI / 2);
  const noseMesh = new THREE.Mesh(noseGeo, hullMat);
  noseMesh.position.set(1.28, 0, 0);
  ship.add(noseMesh);

  // Glowing forward deflector tip
  const deflectorGeo = new THREE.SphereGeometry(0.085, 16, 16);
  const deflector = new THREE.Mesh(deflectorGeo, glowCyanMat);
  deflector.position.set(1.62, 0, 0);
  ship.add(deflector);

  // Dorsal command bridge module + illuminated viewport strip
  const bridgeGeo = new THREE.BoxGeometry(0.58, 0.14, 0.24);
  const bridge = new THREE.Mesh(bridgeGeo, darkTrimMat);
  bridge.position.set(0.35, 0.19, 0);
  ship.add(bridge);

  const visorGeo = new THREE.BoxGeometry(0.14, 0.05, 0.21);
  const visor = new THREE.Mesh(visorGeo, glowCyanMat);
  visor.position.set(0.62, 0.2, 0);
  ship.add(visor);

  // Aft impulse engine housing (-X)
  const aftGeo = new THREE.CylinderGeometry(0.24, 0.17, 0.38, 20);
  aftGeo.rotateZ(-Math.PI / 2);
  const aft = new THREE.Mesh(aftGeo, darkTrimMat);
  aft.position.set(-1.08, 0, 0);
  ship.add(aft);

  const nozzleGeo = new THREE.CylinderGeometry(0.11, 0.14, 0.12, 20);
  nozzleGeo.rotateZ(-Math.PI / 2);
  const nozzle = new THREE.Mesh(nozzleGeo, glowCyanMat);
  nozzle.position.set(-1.29, 0, 0);
  ship.add(nozzle);

  // Twin sculpted IXS concentric warp field rings perpendicular to travel axis (+X)
  const ringOuterGeo = new THREE.TorusGeometry(0.92, 0.075, 18, 64);
  ringOuterGeo.rotateY(Math.PI / 2);
  const ringOuter = new THREE.Mesh(ringOuterGeo, ringAlloyMat);
  ringOuter.position.set(-0.22, 0, 0);
  ship.add(ringOuter);

  const ringOuterGlowGeo = new THREE.TorusGeometry(0.92, 0.028, 12, 64);
  ringOuterGlowGeo.rotateY(Math.PI / 2);
  const ringOuterGlow = new THREE.Mesh(ringOuterGlowGeo, glowCyanMat);
  ringOuterGlow.position.set(-0.22, 0, 0);
  ship.add(ringOuterGlow);

  const ringInnerGeo = new THREE.TorusGeometry(0.76, 0.058, 16, 56);
  ringInnerGeo.rotateY(Math.PI / 2);
  const ringInner = new THREE.Mesh(ringInnerGeo, ringAlloyMat);
  ringInner.position.set(0.22, 0, 0);
  ship.add(ringInner);

  // 4 radial structural pylon struts anchoring fuselage to both rings
  const strutGeo = new THREE.BoxGeometry(0.14, 0.86, 0.045);
  const strutAngles = [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2];
  for (const ang of strutAngles) {
    const strut = new THREE.Mesh(strutGeo, darkTrimMat);
    strut.position.set(-0.02, Math.cos(ang) * 0.45, Math.sin(ang) * 0.45);
    strut.rotation.x = ang;
    ship.add(strut);
  }

  // Soft thruster additive glow sprite
  const thrusterMat = new THREE.SpriteMaterial({
    map: cyanGlowTex,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const thrusterSprite = new THREE.Sprite(thrusterMat);
  thrusterSprite.position.set(-1.42, 0, 0);
  thrusterSprite.scale.set(0.95, 0.95, 1);
  ship.add(thrusterSprite);

  return { group: ship, ringOuter, ringInner, thrusterSprite };
}

interface CollapseWave {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  age: number;
  maxAge: number;
}

export const SpaceWarpDrive3D: React.FC<SpaceWarpDrive3DProps> = ({
  params,
  onParamsChange,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [cameraPreset, setCameraPreset] = useState<'iso' | 'side' | 'top'>('iso');
  const [collapsePulseCount, setCollapsePulseCount] = useState(0);

  const paramsRef = useRef(params);
  paramsRef.current = params;

  const collapseTriggerRef = useRef(0);
  const camAnimRef = useRef<{
    targetPos: THREE.Vector3 | null;
    targetLook: THREE.Vector3 | null;
  }>({ targetPos: null, targetLook: null });

  const telemetry = useMemo(() => computeWarpTelemetry(params), [params]);

  const handleTriggerCollapse = () => {
    collapseTriggerRef.current += 1;
    setCollapsePulseCount((c) => c + 1);
    if (params.warpMode !== 'collapse') {
      onParamsChange({ warpMode: 'collapse' });
    }
  };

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
    renderer.toneMappingExposure = 1.18;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));

    const initW = Math.max(320, container.clientWidth);
    const initH = Math.max(320, container.clientHeight);
    renderer.setSize(initW, initH, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x02050d);
    scene.fog = new THREE.FogExp2(0x02050d, 0.014);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(44, initW / initH, 0.1, 220);
    camera.position.set(11.5, 9.2, 14.5);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 0.3, 0);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.minDistance = 5.5;
    controls.maxDistance = 38;
    controls.update();

    const onControlStart = () => {
      camAnimRef.current.targetPos = null;
      camAnimRef.current.targetLook = null;
    };
    controls.addEventListener('start', onControlStart);

    // Cinematic Deep-Space Lighting Rig
    const ambient = new THREE.AmbientLight(0x1e293b, 0.42);
    const hemi = new THREE.HemisphereLight(0x93c5fd, 0x090d16, 0.78);
    const keyLight = new THREE.PointLight(0xfff1c1, 3.8, 55, 0.9);
    keyLight.position.set(9, 10, 11);
    const rimCyan = new THREE.DirectionalLight(0x38bdf8, 1.3);
    rimCyan.position.set(-12, 14, -10);
    const warmBack = new THREE.DirectionalLight(0xf59e0b, 0.52);
    warmBack.position.set(-14, 5, 10);
    scene.add(ambient, hemi, keyLight, rimCyan, warmBack);

    const cyanGlowTex = createRadialGlowTexture(
      'rgba(224,242,254,1)',
      'rgba(56,189,248,0.52)'
    );
    const roseGlowTex = createRadialGlowTexture(
      'rgba(255,228,230,1)',
      'rgba(244,63,94,0.48)'
    );

    // Background parallax starfield
    const bgCount = 950;
    const bgPos = new Float32Array(bgCount * 3);
    const bgCol = new Float32Array(bgCount * 3);
    let seed = 4219;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };
    for (let i = 0; i < bgCount; i++) {
      const th = rand() * Math.PI * 2;
      const ph = Math.acos(2 * rand() - 1);
      const r = 46 + rand() * 54;
      bgPos[i * 3] = r * Math.sin(ph) * Math.cos(th);
      bgPos[i * 3 + 1] = r * Math.cos(ph);
      bgPos[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th);
      const t = rand();
      _tmpColor.setHex(t > 0.65 ? 0xbae6fd : t > 0.3 ? 0xf8fafc : 0xfde68a);
      bgCol[i * 3] = _tmpColor.r;
      bgCol[i * 3 + 1] = _tmpColor.g;
      bgCol[i * 3 + 2] = _tmpColor.b;
    }
    const bgGeo = new THREE.BufferGeometry();
    bgGeo.setAttribute('position', new THREE.BufferAttribute(bgPos, 3));
    bgGeo.setAttribute('color', new THREE.BufferAttribute(bgCol, 3));
    const bgMat = new THREE.PointsMaterial({
      size: 0.24,
      vertexColors: true,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const bgStars = new THREE.Points(bgGeo, bgMat);
    scene.add(bgStars);

    // Animated Doppler Starfield Warp Streaks (blueshift ahead, redshift behind)
    const streakCount = 140;
    const streakAnchors = new Float32Array(streakCount * 3);
    const streakSpeeds = new Float32Array(streakCount);
    const streakPos = new Float32Array(streakCount * 6);
    const streakCol = new Float32Array(streakCount * 6);
    for (let i = 0; i < streakCount; i++) {
      const ang = rand() * Math.PI * 2;
      const rad = 4.2 + rand() * 14.5;
      streakAnchors[i * 3] = (rand() - 0.5) * 38;
      streakAnchors[i * 3 + 1] = Math.sin(ang) * rad * 0.65;
      streakAnchors[i * 3 + 2] = Math.cos(ang) * rad;
      streakSpeeds[i] = 0.7 + rand() * 0.9;
    }
    const streakGeo = new THREE.BufferGeometry();
    streakGeo.setAttribute('position', new THREE.BufferAttribute(streakPos, 3));
    streakGeo.setAttribute('color', new THREE.BufferAttribute(streakCol, 3));
    const streakMat = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const streakLines = new THREE.LineSegments(streakGeo, streakMat);
    scene.add(streakLines);

    // -----------------------------------------------------------------------
    // REAL-TIME 3D SPACETIME METRIC MESH (Alcubierre / Natário / Sub-Luminal / Collapse)
    // -----------------------------------------------------------------------
    const MESH_SIZE = 24;
    const MESH_SEG = 68;
    const metricGeo = new THREE.PlaneGeometry(MESH_SIZE, MESH_SIZE, MESH_SEG, MESH_SEG);
    metricGeo.rotateX(-Math.PI / 2);
    const vCount = metricGeo.attributes.position.count;
    const metricColors = new Float32Array(vCount * 3);
    metricGeo.setAttribute('color', new THREE.BufferAttribute(metricColors, 3));

    const metricWireMat = new THREE.MeshBasicMaterial({
      vertexColors: true,
      wireframe: true,
      transparent: true,
      opacity: 0.76,
    });
    const metricWire = new THREE.Mesh(metricGeo, metricWireMat);
    metricWire.position.y = -1.6;
    scene.add(metricWire);

    const metricSkinMat = new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.16,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const metricSkin = new THREE.Mesh(metricGeo, metricSkinMat);
    metricSkin.position.y = -1.64;
    scene.add(metricSkin);

    // -----------------------------------------------------------------------
    // MULTI-PART IXS RING STARSHIP + CALM FLAT BUBBLE SHELL
    // -----------------------------------------------------------------------
    const starship = buildIXSRingStarship(cyanGlowTex);
    starship.group.position.set(0, 0.35, 0);
    scene.add(starship.group);

    // Calm passenger flat-space translucent bubble shell
    const bubbleGeo = new THREE.SphereGeometry(1, 36, 28);
    const bubbleMat = new THREE.MeshPhysicalMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.22,
      transparent: true,
      opacity: 0.11,
      roughness: 0.1,
      metalness: 0.05,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const bubbleShell = new THREE.Mesh(bubbleGeo, bubbleMat);
    bubbleShell.position.set(0, 0.35, 0);
    scene.add(bubbleShell);

    // Equatorial Negative-Energy Shear Torus Ring (perp to +X travel direction)
    const shearRingGeo = new THREE.TorusGeometry(1, 0.13, 24, 72);
    shearRingGeo.rotateY(Math.PI / 2);
    const shearRingMat = new THREE.MeshBasicMaterial({
      color: 0xf43f5e,
      transparent: true,
      opacity: 0.56,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const shearRing = new THREE.Mesh(shearRingGeo, shearRingMat);
    shearRing.position.set(0, 0.35, 0);
    scene.add(shearRing);

    const shearCoreGeo = new THREE.TorusGeometry(1, 0.042, 16, 72);
    shearCoreGeo.rotateY(Math.PI / 2);
    const shearCoreMat = new THREE.MeshBasicMaterial({
      color: 0xfda4af,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const shearCore = new THREE.Mesh(shearCoreGeo, shearCoreMat);
    shearCore.position.set(0, 0.35, 0);
    scene.add(shearCore);

    const shearHaloSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: roseGlowTex,
        transparent: true,
        opacity: 0.44,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    shearHaloSprite.position.set(0, 0.35, 0);
    scene.add(shearHaloSprite);

    // -----------------------------------------------------------------------
    // TOGGLEABLE RELATIVISTIC LIGHT CONES (Inside Bubble vs Wall Horizon)
    // -----------------------------------------------------------------------
    const lightConesGroup = new THREE.Group();
    const coneGeo = new THREE.ConeGeometry(0.65, 1.3, 24, 1, true);
    const coneMatInside = new THREE.MeshBasicMaterial({
      color: 0xfde047,
      transparent: true,
      opacity: 0.28,
      wireframe: true,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const coneMatWall = new THREE.MeshBasicMaterial({
      color: 0xfb7185,
      transparent: true,
      opacity: 0.34,
      wireframe: true,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    const buildDoubleCone = (mat: THREE.MeshBasicMaterial) => {
      const g = new THREE.Group();
      const topCone = new THREE.Mesh(coneGeo, mat);
      topCone.position.y = 0.65;
      topCone.rotation.x = Math.PI;
      const botCone = new THREE.Mesh(coneGeo, mat);
      botCone.position.y = -0.65;
      g.add(topCone, botCone);
      return g;
    };

    const innerCone = buildDoubleCone(coneMatInside);
    innerCone.position.set(0, 1.7, 0);
    const frontWallCone = buildDoubleCone(coneMatWall);
    frontWallCone.position.set(3.2, 1.7, 0);
    lightConesGroup.add(innerCone, frontWallCone);
    scene.add(lightConesGroup);

    // Forward travel direction indicator arrow (+X)
    const dirArrowGroup = new THREE.Group();
    const arrowShaftGeo = new THREE.CylinderGeometry(0.035, 0.035, 2.2, 12);
    arrowShaftGeo.rotateZ(-Math.PI / 2);
    const arrowMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.72,
    });
    const arrowShaft = new THREE.Mesh(arrowShaftGeo, arrowMat);
    arrowShaft.position.set(6.2, -1.35, 0);
    const arrowHeadGeo = new THREE.ConeGeometry(0.16, 0.5, 14);
    arrowHeadGeo.rotateZ(-Math.PI / 2);
    const arrowHead = new THREE.Mesh(arrowHeadGeo, arrowMat);
    arrowHead.position.set(7.45, -1.35, 0);
    dirArrowGroup.add(arrowShaft, arrowHead);
    scene.add(dirArrowGroup);

    // -----------------------------------------------------------------------
    // GRAVITATIONAL WAVE COLLAPSE RINGS (Clough et al. 2024)
    // -----------------------------------------------------------------------
    const collapseWavesGroup = new THREE.Group();
    scene.add(collapseWavesGroup);
    const gwRingGeo = new THREE.TorusGeometry(1, 0.045, 12, 64);
    gwRingGeo.rotateX(Math.PI / 2);
    const activeWaves: CollapseWave[] = [];
    let lastHandledCollapseTrigger = collapseTriggerRef.current;

    const spawnCollapseWaveBurst = () => {
      for (let k = 0; k < 3; k++) {
        const mat = new THREE.MeshBasicMaterial({
          color: k === 1 ? 0x38bdf8 : 0xfb7185,
          transparent: true,
          opacity: 0.92,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        const mesh = new THREE.Mesh(gwRingGeo, mat);
        mesh.position.set(0, -1.2 + k * 0.42, 0);
        collapseWavesGroup.add(mesh);
        activeWaves.push({ mesh, mat, age: -k * 0.14, maxAge: 2.3 });
      }
    };

    // ResizeObserver
    const ro = new ResizeObserver(() => {
      const w = Math.max(320, container.clientWidth);
      const h = Math.max(320, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    });
    ro.observe(container);

    let frameId = 0;
    let disposed = false;
    let prevTime = performance.now();
    let elapsed = 0;
    let autoCollapseTimer = 0;

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - prevTime) / 1000));
      prevTime = now;
      elapsed += dt;

      const p = paramsRef.current;
      const effectiveSpeed =
        p.warpMode === 'subluminal' ? Math.min(0.95, p.speedC) : p.speedC;

      // Smooth camera preset interpolation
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

      // Check manual or periodic collapse trigger
      if (collapseTriggerRef.current !== lastHandledCollapseTrigger) {
        lastHandledCollapseTrigger = collapseTriggerRef.current;
        spawnCollapseWaveBurst();
      }
      if (p.warpMode === 'collapse') {
        autoCollapseTimer += dt;
        if (autoCollapseTimer > 1.75) {
          autoCollapseTimer = 0;
          spawnCollapseWaveBurst();
        }
      } else {
        autoCollapseTimer = 0;
      }

      // Update IXS Starship motion & rings
      const instability = p.warpMode === 'collapse' ? Math.sin(elapsed * 18) * 0.14 : 0;
      starship.group.position.y = 0.35 + Math.sin(elapsed * 2.1) * 0.07 + instability * 0.4;
      starship.group.rotation.z = instability * 0.35;
      starship.ringOuter.rotation.x += dt * (0.8 + effectiveSpeed * 0.45);
      starship.ringInner.rotation.x -= dt * (1.1 + effectiveSpeed * 0.55);
      const thrustScale = 0.7 + Math.min(1.5, effectiveSpeed * 0.16) + Math.sin(elapsed * 12) * 0.08;
      starship.thrusterSprite.scale.set(thrustScale, thrustScale, 1);

      // Update Calm Passenger Bubble & Equatorial Shear Ring
      const bubbleScale = p.radiusR * 0.92;
      bubbleShell.scale.setScalar(bubbleScale);
      if (p.warpMode === 'subluminal') {
        bubbleMat.color.setHex(0x34d399);
        bubbleMat.emissive.setHex(0x10b981);
        bubbleMat.opacity = 0.18;
      } else if (p.warpMode === 'collapse') {
        bubbleMat.color.setHex(0xfb7185);
        bubbleMat.emissive.setHex(0xf43f5e);
        bubbleMat.opacity = 0.14 + Math.abs(Math.sin(elapsed * 12)) * 0.14;
      } else if (p.warpMode === 'natario') {
        bubbleMat.color.setHex(0xa78bfa);
        bubbleMat.emissive.setHex(0x8b5cf6);
        bubbleMat.opacity = 0.13;
      } else {
        bubbleMat.color.setHex(0x38bdf8);
        bubbleMat.emissive.setHex(0x0ea5e9);
        bubbleMat.opacity = 0.11;
      }

      const showRing = p.showShearRing;
      shearRing.visible = showRing;
      shearCore.visible = showRing;
      shearHaloSprite.visible = showRing;
      if (showRing) {
        const energyNorm = Math.min(1.8, (effectiveSpeed * effectiveSpeed * p.sharpnessSigma) / 28);
        const thicknessScale = 0.55 + energyNorm * 0.48;
        shearRing.scale.set(thicknessScale, p.radiusR, p.radiusR);
        shearCore.scale.set(thicknessScale * 0.8, p.radiusR, p.radiusR);
        shearHaloSprite.scale.setScalar(p.radiusR * 2.55);

        if (p.warpMode === 'subluminal') {
          shearRingMat.color.setHex(0x34d399);
          shearCoreMat.color.setHex(0xa7f3d0);
          shearRingMat.opacity = 0.42;
        } else if (p.warpMode === 'natario') {
          shearRingMat.color.setHex(0xa78bfa);
          shearCoreMat.color.setHex(0xddd6fe);
          shearRingMat.opacity = 0.48 + Math.min(0.35, energyNorm * 0.22);
        } else {
          shearRingMat.color.setHex(0xf43f5e);
          shearCoreMat.color.setHex(0xfda4af);
          shearRingMat.opacity = 0.44 + Math.min(0.42, energyNorm * 0.28);
        }
      }

      // Update Relativistic Light Cones
      lightConesGroup.visible = p.showLightCones;
      if (p.showLightCones) {
        frontWallCone.position.set(p.radiusR + 0.25, 1.55, 0);
        // Tilt the wall light cone forward as speed approaches/exceeds c (Krasnikov horizon visualization)
        const tiltRad =
          p.warpMode === 'subluminal'
            ? -Math.min(0.38, effectiveSpeed * 0.36)
            : -Math.min(1.02, 0.28 + effectiveSpeed * 0.14);
        frontWallCone.rotation.z = tiltRad;
        innerCone.rotation.z = 0; // Inside calm bubble: light cone stays strictly upright (45° local Minkowski)
      }

      // Update Expanding Gravitational Wave Collapse Rings
      for (let i = activeWaves.length - 1; i >= 0; i--) {
        const w = activeWaves[i];
        w.age += dt;
        if (w.age >= w.maxAge) {
          collapseWavesGroup.remove(w.mesh);
          w.mat.dispose();
          activeWaves.splice(i, 1);
          continue;
        }
        if (w.age < 0) {
          w.mesh.visible = false;
          continue;
        }
        w.mesh.visible = true;
        const frac = w.age / w.maxAge;
        const rad = p.radiusR * 0.8 + frac * 11.5;
        w.mesh.scale.set(rad, rad, 1);
        w.mat.opacity = (1 - frac) * (1 - frac) * 0.88;
      }

      // Update Starfield Warp Streaks (Doppler blueshift ahead +X, redshift behind -X)
      streakLines.visible = p.showStarStreaks;
      if (p.showStarStreaks) {
        const sPosAttr = streakGeo.attributes.position as THREE.BufferAttribute;
        const sColAttr = streakGeo.attributes.color as THREE.BufferAttribute;
        const vel = 4.5 + effectiveSpeed * 6.4;
        const streakLen = 0.55 + effectiveSpeed * 0.52;
        for (let i = 0; i < streakCount; i++) {
          let sx = streakAnchors[i * 3] - vel * streakSpeeds[i] * dt;
          if (sx < -19) sx += 38;
          streakAnchors[i * 3] = sx;
          const sy = streakAnchors[i * 3 + 1];
          const sz = streakAnchors[i * 3 + 2];

          const base = i * 6;
          streakPos[base] = sx;
          streakPos[base + 1] = sy;
          streakPos[base + 2] = sz;
          streakPos[base + 3] = sx + streakLen;
          streakPos[base + 4] = sy;
          streakPos[base + 5] = sz;

          // Ahead (+X) blueshifted cyan; behind (-X) redshifted amber/crimson
          const aheadFrac = Math.max(0, Math.min(1, (sx + 14) / 28));
          const rC = 0.96 * (1 - aheadFrac) + 0.35 * aheadFrac;
          const gC = 0.38 * (1 - aheadFrac) + 0.88 * aheadFrac;
          const bC = 0.42 * (1 - aheadFrac) + 1.0 * aheadFrac;
          streakCol[base] = rC * 0.25;
          streakCol[base + 1] = gC * 0.25;
          streakCol[base + 2] = bC * 0.25;
          streakCol[base + 3] = rC;
          streakCol[base + 4] = gC;
          streakCol[base + 5] = bC;
        }
        sPosAttr.needsUpdate = true;
        sColAttr.needsUpdate = true;
      }

      // ---------------------------------------------------------------------
      // DEFORM 3D SPACETIME METRIC MESH IN REAL TIME
      // ---------------------------------------------------------------------
      const posAttr = metricGeo.attributes.position as THREE.BufferAttribute;
      const colAttr = metricGeo.attributes.color as THREE.BufferAttribute;
      const speedVisualScale = Math.min(2.8, 0.55 + Math.log1p(effectiveSpeed) * 0.95);
      const R = p.radiusR;
      const sigma = p.sharpnessSigma;

      for (let i = 0; i < vCount; i++) {
        const vx = posAttr.getX(i);
        const vz = posAttr.getZ(i);
        const r = Math.hypot(vx, vz);

        let yDisp = 0;
        let cr = 0.14;
        let cg = 0.28;
        let cb = 0.52;

        if (p.warpMode === 'alcubierre') {
          const theta = evaluateAlcubierreExpansionTheta(vx, 0, vz, speedVisualScale, R, sigma);
          // Ahead (+X): θ < 0 (contraction trough -> deep cyan/blue dip)
          // Behind (-X): θ > 0 (expansion ridge -> bright amber/magenta peak)
          yDisp = Math.max(-3.1, Math.min(3.1, theta * 1.45));
          const mag = Math.min(1, Math.abs(yDisp) / 2.35);
          if (yDisp < -0.05) {
            // Contraction ahead -> electric cyan
            cr = 0.1 + mag * 0.18;
            cg = 0.34 + mag * 0.58;
            cb = 0.62 + mag * 0.38;
          } else if (yDisp > 0.05) {
            // Expansion behind -> hot amber/rose
            cr = 0.24 + mag * 0.74;
            cg = 0.26 + mag * 0.32;
            cb = 0.48 - mag * 0.12;
          } else {
            const inside = evaluateAlcubierreShape(r, R, sigma);
            cr = 0.14 + inside * 0.08;
            cg = 0.28 + inside * 0.38;
            cb = 0.52 + inside * 0.36;
          }
        } else if (p.warpMode === 'natario') {
          // Natário Zero-Expansion (θ = 0): space slides laterally around bubble without net volume expansion
          const wallBand = Math.exp(-Math.pow((r - R) * sigma * 0.68, 2));
          const lateralShear =
            Math.sin(vx * 0.85 - elapsed * (2.6 + effectiveSpeed * 0.6)) *
            (vz / Math.max(0.8, r)) *
            wallBand;
          yDisp = lateralShear * 1.35;
          const mag = Math.min(1, wallBand);
          cr = 0.16 + mag * 0.54;
          cg = 0.25 + mag * 0.28;
          cb = 0.56 + mag * 0.42;
        } else if (p.warpMode === 'subluminal') {
          // Bobrick–Martire & Fuchs et al. (2024): gentle positive-energy shell gravitational trough
          const shellDip = -1.65 * Math.exp(-Math.pow((r - R) * sigma * 0.55, 2));
          const innerFlat = -0.35 * evaluateAlcubierreShape(r, R, sigma);
          yDisp = shellDip + innerFlat;
          const mag = Math.min(1, Math.abs(yDisp) / 1.75);
          cr = 0.1 + mag * 0.12;
          cg = 0.3 + mag * 0.56;
          cb = 0.46 + mag * 0.24;
        } else {
          // Bubble Collapse (Clough et al. 2024): asymmetric wall decay + outgoing high-freq GW ripples
          const theta = evaluateAlcubierreExpansionTheta(vx, 0, vz, speedVisualScale * 0.75, R, sigma);
          const gwRipple =
            Math.sin(r * 2.2 - elapsed * 8.5) * Math.exp(-Math.abs(r - (R + 2.5)) * 0.18) * 0.85;
          yDisp = Math.max(-3.0, Math.min(3.0, theta * 0.85 + gwRipple));
          const mag = Math.min(1, Math.abs(yDisp) / 2.1);
          cr = 0.28 + mag * 0.7;
          cg = 0.18 + mag * 0.24;
          cb = 0.42 + (1 - mag) * 0.24;
        }

        posAttr.setY(i, yDisp);
        colAttr.setXYZ(i, cr, cg, cb);
      }
      posAttr.needsUpdate = true;
      colAttr.needsUpdate = true;

      bgStars.rotation.y += dt * 0.004;
      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        scheduleSoftwareAfterDraw(
          renderer,
          () => disposed,
          (id) => {
            frameId = id;
          },
          tick
        );
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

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
      controls.dispose();
      disposeObject3DTree(scene);
      cyanGlowTex.dispose();
      roseGlowTex.dispose();
      gwRingGeo.dispose();
      envRT.dispose();
      renderer.dispose();
    };
  }, []);

  const applyCameraPreset = (preset: 'iso' | 'side' | 'top') => {
    setCameraPreset(preset);
    if (preset === 'iso') {
      camAnimRef.current.targetPos = new THREE.Vector3(11.5, 9.2, 14.5);
      camAnimRef.current.targetLook = new THREE.Vector3(0, 0.3, 0);
    } else if (preset === 'side') {
      camAnimRef.current.targetPos = new THREE.Vector3(0.4, 3.2, 17.5);
      camAnimRef.current.targetLook = new THREE.Vector3(0, 0.0, 0);
    } else {
      camAnimRef.current.targetPos = new THREE.Vector3(0.2, 23.0, 0.6);
      camAnimRef.current.targetLook = new THREE.Vector3(0, -0.5, 0);
    }
  };

  const etaLabel =
    telemetry.proximaCentauriYears >= 1
      ? `${telemetry.proximaCentauriYears.toFixed(2)} tahun`
      : `${Math.round(telemetry.proximaCentauriDays)} hari`;

  return (
    <div className="space-y-4">
      {/* Warp Mode Selector + Collapse Trigger Row */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {WARP_MODE_OPTIONS.map((opt) => {
            const active = params.warpMode === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onParamsChange({ warpMode: opt.id })}
                className={`px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer transition-colors flex items-center gap-2 whitespace-nowrap ${
                  active
                    ? 'bg-slate-900 text-white shadow-md'
                    : 'bg-slate-900/65 border-white/10 text-[#CBD5E1] hover:border-white/25 hover:text-white'
                }`}
                style={
                  active
                    ? { borderColor: opt.accentHex, backgroundColor: `${opt.accentHex}24` }
                    : undefined
                }
              >
                <span>{opt.label}</span>
                <span
                  className="font-mono text-[10px]"
                  style={{ color: active ? opt.accentHex : '#94A3B8' }}
                >
                  {opt.badge}
                </span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={handleTriggerCollapse}
          className="px-3.5 py-1.5 rounded-lg bg-gradient-to-r from-[#F43F5E]/30 to-[#F97316]/30 hover:from-[#F43F5E]/45 hover:to-[#F97316]/45 border border-[#FB7185]/70 text-xs font-bold text-[#FFE4E6] inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
          title="Picu ketidakstabilan dinding gelembung & emisi gelombang gravitasi frekuensi tinggi (Clough et al. 2024)"
        >
          <Flame className="w-3.5 h-3.5 text-[#FB7185]" />
          <span>Picu Kegagalan Warp!</span>
          {collapsePulseCount > 0 && (
            <span className="font-mono text-[10px] text-[#FDA4AF]">#{collapsePulseCount}</span>
          )}
        </button>
      </div>

      {/* 5 Live Relativistic Telemetry Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
        <div className="rounded-xl bg-slate-900/75 border border-white/10 px-3.5 py-2.5 space-y-0.5">
          <div className="flex items-center gap-1.5 text-[11px] text-[#94A3B8]">
            <Gauge className="w-3.5 h-3.5 text-[#38BDF8]" />
            <span>Kecepatan Efektif (v_s)</span>
          </div>
          <div className="font-mono tabular-nums text-base font-bold text-[#38BDF8]">
            {telemetry.effectiveSpeedC.toFixed(2)} c
          </div>
          <div className="text-[10.5px] text-[#94A3B8]">
            {telemetry.effectiveSpeedC > 1
              ? 'Superluminal (ruang bergerak)'
              : 'Sub-luminal (dalam batas c)'}
          </div>
        </div>

        <div className="rounded-xl bg-slate-900/75 border border-white/10 px-3.5 py-2.5 space-y-0.5">
          <div className="flex items-center gap-1.5 text-[11px] text-[#94A3B8]">
            <Zap className="w-3.5 h-3.5 text-[#FB7185]" />
            <span>Kebutuhan Energi (∝ v_s²·σ)</span>
          </div>
          <div
            className={`font-mono tabular-nums text-xs font-bold leading-snug ${
              telemetry.energySign === 'positive'
                ? 'text-[#34D399]'
                : telemetry.energySign === 'collapsing'
                  ? 'text-[#F59E0B]'
                  : 'text-[#FB7185]'
            }`}
          >
            {telemetry.energyScaleLabel}
          </div>
          <div className="text-[10.5px] text-[#94A3B8]">
            {telemetry.energySign === 'positive'
              ? 'Tanpa materi eksotis negatif'
              : 'Memusat di cincin ekuator'}
          </div>
        </div>

        <div className="rounded-xl bg-slate-900/75 border border-white/10 px-3.5 py-2.5 space-y-0.5">
          <div className="flex items-center gap-1.5 text-[11px] text-[#94A3B8]">
            <Clock className="w-3.5 h-3.5 text-[#FDE047]" />
            <span>Dilatasi Waktu Lokal</span>
          </div>
          <div className="font-mono tabular-nums text-xs font-bold text-[#FDE68A] leading-snug">
            {telemetry.localTimeDilationLabel}
          </div>
          <div className="text-[10.5px] text-[#94A3B8]">
            {telemetry.standardLorentzGamma
              ? `Roket biasa γ = ${telemetry.standardLorentzGamma.toFixed(2)}×`
              : 'Penumpang diam lokal (0 G)'}
          </div>
        </div>

        <div className="rounded-xl bg-slate-900/75 border border-white/10 px-3.5 py-2.5 space-y-0.5">
          <div className="flex items-center gap-1.5 text-[11px] text-[#94A3B8]">
            {telemetry.causalityStatus === 'safe' ? (
              <ShieldCheck className="w-3.5 h-3.5 text-[#34D399]" />
            ) : telemetry.causalityStatus === 'gw_burst' ? (
              <Radio className="w-3.5 h-3.5 text-[#F59E0B]" />
            ) : (
              <ShieldAlert className="w-3.5 h-3.5 text-[#FB7185]" />
            )}
            <span>Status Kausalitas</span>
          </div>
          <div
            className={`text-xs font-bold leading-snug ${
              telemetry.causalityStatus === 'safe'
                ? 'text-[#34D399]'
                : telemetry.causalityStatus === 'gw_burst'
                  ? 'text-[#F59E0B]'
                  : 'text-[#FB7185]'
            }`}
          >
            {telemetry.causalityLabel}
          </div>
          <div className="text-[10.5px] text-[#94A3B8] line-clamp-1" title={telemetry.causalityDetail}>
            {telemetry.causalityDetail}
          </div>
        </div>

        <div className="rounded-xl bg-slate-900/75 border border-white/10 px-3.5 py-2.5 space-y-0.5">
          <div className="flex items-center gap-1.5 text-[11px] text-[#94A3B8]">
            <Compass className="w-3.5 h-3.5 text-[#A78BFA]" />
            <span>Proxima Centauri (4,25 ly)</span>
          </div>
          <div className="font-mono tabular-nums text-base font-bold text-[#DDD6FE]">
            {etaLabel}
          </div>
          <div className="text-[10.5px] text-[#94A3B8]">
            Cahaya biasa: 4,25 tahun
          </div>
        </div>
      </div>

      {/* Main 3D WebGL Warp Viewport (Zero backdrop-blur Over Canvas) */}
      <div className="relative w-full h-[460px] sm:h-[520px] rounded-xl overflow-hidden border border-white/12 bg-[#02050D]">
        <div ref={mountRef} style={{ cursor: 'grab', touchAction: 'none' }} className="w-full h-full" />

        {/* Top-Left Legend */}
        <div className="pointer-events-none absolute top-3 left-3 px-3 py-2 rounded-lg bg-[#070B16]/92 border border-white/12 text-[11px] text-[#CBD5E1] space-y-1 max-w-md">
          <div className="font-display font-bold text-[#F4F1EA]">
            {params.warpMode === 'alcubierre'
              ? 'Metrik Alcubierre (1994) · IXS Ring Starship'
              : params.warpMode === 'natario'
                ? 'Metrik Natário (2002) · Aliran Geser Tanpa Ekspansi (θ = 0)'
                : params.warpMode === 'subluminal'
                  ? 'Physical Warp Sub-Luminal (Bobrick–Martire & Fuchs 2024)'
                  : 'Simulasi Kegagalan Penahanan Gelembung (Clough et al. 2024)'}
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[10.5px]">
            <span className="text-[#38BDF8]">● Depan (+X): Kontraksi (θ &lt; 0)</span>
            <span className="text-[#FB923C]">● Belakang (−X): Ekspansi (θ &gt; 0)</span>
            <span className="text-[#FB7185]">● Cincin Ekuator: Densitas Energi</span>
          </div>
        </div>

        {/* Bottom-Center Camera & Visual Overlay Dock */}
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex flex-wrap items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#070B16]/94 border border-white/12 text-xs">
          <button
            type="button"
            onClick={() => onParamsChange({ showLightCones: !params.showLightCones })}
            className={`px-2.5 py-1 rounded-lg font-medium inline-flex items-center gap-1 cursor-pointer whitespace-nowrap ${
              params.showLightCones
                ? 'bg-[#FDE047]/22 text-[#FEF08A] border border-[#FDE047]/50'
                : 'text-[#94A3B8] hover:text-white bg-slate-900/80 border border-white/10'
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Kerucut Cahaya</span>
          </button>

          <button
            type="button"
            onClick={() => onParamsChange({ showShearRing: !params.showShearRing })}
            className={`px-2.5 py-1 rounded-lg font-medium inline-flex items-center gap-1 cursor-pointer whitespace-nowrap ${
              params.showShearRing
                ? 'bg-[#FB7185]/22 text-[#FFE4E6] border border-[#FB7185]/50'
                : 'text-[#94A3B8] hover:text-white bg-slate-900/80 border border-white/10'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Cincin Energi</span>
          </button>

          <button
            type="button"
            onClick={() => onParamsChange({ showStarStreaks: !params.showStarStreaks })}
            className={`px-2.5 py-1 rounded-lg font-medium inline-flex items-center gap-1 cursor-pointer whitespace-nowrap ${
              params.showStarStreaks
                ? 'bg-[#38BDF8]/22 text-[#E0F2FE] border border-[#38BDF8]/50'
                : 'text-[#94A3B8] hover:text-white bg-slate-900/80 border border-white/10'
            }`}
          >
            <Zap className="w-3.5 h-3.5" />
            <span>Garis Bintang</span>
          </button>

          <span className="text-white/20 px-0.5">|</span>

          <Camera className="w-3.5 h-3.5 text-[#F59E0B] shrink-0" />
          {(
            [
              { id: 'iso', label: 'Isometrik' },
              { id: 'side', label: 'Samping' },
              { id: 'top', label: 'Atas' },
            ] as const
          ).map((cam) => (
            <button
              key={cam.id}
              type="button"
              onClick={() => applyCameraPreset(cam.id)}
              className={`px-2 py-1 rounded-lg font-medium cursor-pointer whitespace-nowrap ${
                cameraPreset === cam.id
                  ? 'bg-[#F59E0B] text-slate-950 font-bold'
                  : 'text-[#CBD5E1] hover:bg-white/10'
              }`}
            >
              {cam.label}
            </button>
          ))}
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

      {/* Synced Parameter Sliders (Live-Synced with Tab 2 Alcubierre Math Plot Below) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3.5">
        <div className="rounded-xl bg-slate-900/70 border border-white/10 p-3.5 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-display font-bold text-[#F4F1EA]">
              Kecepatan Warp (v_s / c)
            </span>
            <span className="font-mono tabular-nums font-bold text-[#38BDF8]">
              {telemetry.effectiveSpeedC.toFixed(2)} c
            </span>
          </div>
          <input
            type="range"
            min={0.1}
            max={params.warpMode === 'subluminal' ? 0.95 : 10.0}
            step={0.05}
            value={Math.min(params.warpMode === 'subluminal' ? 0.95 : 10.0, params.speedC)}
            onChange={(e) => onParamsChange({ speedC: Number(e.target.value) })}
            className="w-full accent-[#38BDF8] cursor-pointer"
          />
          <div className="flex justify-between text-[10.5px] font-mono text-[#94A3B8]">
            <span>0.10c (Sub-Luminal)</span>
            <span>{params.warpMode === 'subluminal' ? '0.95c (Batas c)' : '10.0c (FTL)'}</span>
          </div>
        </div>

        <div className="rounded-xl bg-slate-900/70 border border-white/10 p-3.5 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-display font-bold text-[#F4F1EA]">
              Radius Gelembung (R) · Sinkron Tab 2
            </span>
            <span className="font-mono tabular-nums font-bold text-[#34D399]">
              R = {params.radiusR.toFixed(2)}
            </span>
          </div>
          <input
            type="range"
            min={1.6}
            max={5.0}
            step={0.1}
            value={params.radiusR}
            onChange={(e) => onParamsChange({ radiusR: Number(e.target.value) })}
            className="w-full accent-[#34D399] cursor-pointer"
          />
          <div className="flex justify-between text-[10.5px] font-mono text-[#94A3B8]">
            <span>1.6 (Rapat)</span>
            <span>Zona datar penumpang (r &lt; R)</span>
            <span>5.0 (Luas)</span>
          </div>
        </div>

        <div className="rounded-xl bg-slate-900/70 border border-white/10 p-3.5 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-display font-bold text-[#F4F1EA]">
              Ketajaman Dinding (σ) · Sinkron Tab 2
            </span>
            <span className="font-mono tabular-nums font-bold text-[#FB7185]">
              σ = {params.sharpnessSigma.toFixed(2)}
            </span>
          </div>
          <input
            type="range"
            min={0.6}
            max={4.0}
            step={0.1}
            value={params.sharpnessSigma}
            onChange={(e) => onParamsChange({ sharpnessSigma: Number(e.target.value) })}
            className="w-full accent-[#FB7185] cursor-pointer"
          />
          <div className="flex justify-between text-[10.5px] font-mono text-[#94A3B8]">
            <span>0.6 (Tebal / Hemat)</span>
            <span>Energi ∝ σ</span>
            <span>4.0 (Tipis / Ekstrem)</span>
          </div>
        </div>
      </div>

      {/* Causality & Energy Physics Footnote */}
      <div className="rounded-xl bg-slate-900/55 border border-white/10 px-3.5 py-2.5 flex items-start gap-2.5 text-xs text-[#CBD5E1]">
        <AlertTriangle className="w-4 h-4 text-[#F59E0B] shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          <strong className="text-[#F4F1EA]">Catatan Fisika Relativistik:</strong>{' '}
          {telemetry.causalityDetail} Mengubah slider <span className="font-mono text-[#34D399]">R</span>{' '}
          dan <span className="font-mono text-[#FB7185]">σ</span> di atas langsung memperbarui grafik
          derivasi fungsi bentuk <span className="font-mono">f(r_s)</span> &amp; ekspansi{' '}
          <span className="font-mono">θ(x)</span> pada <strong className="text-[#FDE68A]">Tab 2</strong>{' '}
          di panel teori bawah secara real-time.
        </p>
      </div>
    </div>
  );
};
