import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Camera, Crosshair, RotateCcw } from 'lucide-react';
import {
  CelestialBody,
  G_SIM,
  GravityTelemetry,
  computeGravityTelemetry,
  computeSpacetimeDepression,
  createLaunchedSatellite,
  stepGravitySystem,
} from './gravityPhysics';

export interface GravityLab3DProps {
  bodiesRef: React.MutableRefObject<CelestialBody[]>;
  trackedId: string | null;
  isPlaying: boolean;
  simSpeed: number;
  showTrails: boolean;
  launchCounterRef: React.MutableRefObject<number>;
  onSelectTracked: (id: string) => void;
  onTelemetryUpdate: (telemetry: GravityTelemetry) => void;
  onBodyLaunched: (id: string) => void;
}

const GRID_SIZE = 28;
const GRID_SEGMENTS = 54;
const MAX_TRAIL_POINTS = 260;

const _raycaster = new THREE.Raycaster();
const _ndc = new THREE.Vector2();
const _orbitPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const _hitPt = new THREE.Vector3();
const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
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

/**
 * Procedural swirling relativistic accretion disk texture for Black Hole mode.
 */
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

  // Relativistic spiral plasma filaments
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

function createPlanetBandTexture(baseHex: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 128, 64);

  for (let y = 0; y < 64; y += 6) {
    ctx.fillStyle = y % 12 === 0 ? 'rgba(255,255,255,0.16)' : 'rgba(15,23,42,0.16)';
    ctx.fillRect(0, y, 128, 3);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

interface BodyVisual3D {
  group: THREE.Group;
  trailLine: THREE.Line;
  trailPositions: Float32Array;
  trailColors: Float32Array;
  accretionDisk?: THREE.Mesh;
  lensingRing?: THREE.Mesh;
  selectionRing?: THREE.Mesh;
  dispose: () => void;
}

export const GravityLab3D: React.FC<GravityLab3DProps> = ({
  bodiesRef,
  trackedId,
  isPlaying,
  simSpeed,
  showTrails,
  launchCounterRef,
  onSelectTracked,
  onTelemetryUpdate,
  onBodyLaunched,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [interactionMode, setInteractionMode] = useState<'orbit' | 'launch'>('orbit');
  const [cameraPreset, setCameraPreset] = useState<'iso' | 'well' | 'top'>('iso');

  const propsRef = useRef({
    trackedId,
    isPlaying,
    simSpeed,
    showTrails,
    interactionMode,
    onSelectTracked,
    onTelemetryUpdate,
    onBodyLaunched,
  });
  propsRef.current = {
    trackedId,
    isPlaying,
    simSpeed,
    showTrails,
    interactionMode,
    onSelectTracked,
    onTelemetryUpdate,
    onBodyLaunched,
  };

  const controlsRef = useRef<OrbitControls | null>(null);
  const camAnimRef = useRef<{
    targetPos: THREE.Vector3 | null;
    targetLook: THREE.Vector3 | null;
  }>({ targetPos: null, targetLook: null });

  // Toggle OrbitControls enabled cleanly when switching between Camera Orbit and Satellite Launch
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
    scene.fog = new THREE.FogExp2(0x02040a, 0.014);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(45, initW / initH, 0.1, 180);
    camera.position.set(0, 11.8, 17.5);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, -1.2, 0);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.minDistance = 5.0;
    controls.maxDistance = 42.0;
    controls.maxPolarAngle = Math.PI * 0.495;
    controls.enabled = propsRef.current.interactionMode === 'orbit';
    controls.update();
    controlsRef.current = controls;

    const onControlStart = () => {
      camAnimRef.current.targetPos = null;
      camAnimRef.current.targetLook = null;
    };
    controls.addEventListener('start', onControlStart);

    // Warm/cool space lighting + central dynamic star point light
    const hemi = new THREE.HemisphereLight(0x93c5fd, 0x0f172a, 0.72);
    scene.add(hemi);
    const starLight = new THREE.PointLight(0xfff3c4, 3.2, 48, 0.9);
    starLight.position.set(0, 1.5, 0);
    scene.add(starLight);
    const rimDir = new THREE.DirectionalLight(0x38bdf8, 0.85);
    rimDir.position.set(-8, 12, -10);
    scene.add(rimDir);

    // Deep-Space Starfield (800 stars)
    const starCount = 800;
    const starPos = new Float32Array(starCount * 3);
    const starCol = new Float32Array(starCount * 3);
    let seed = 9187;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };
    for (let i = 0; i < starCount; i++) {
      const theta = rand() * Math.PI * 2;
      const phi = Math.acos(2 * rand() - 1);
      const r = 48 + rand() * 44;
      starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPos[i * 3 + 1] = r * Math.cos(phi);
      starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
      const tint = rand();
      _color.setHex(tint > 0.7 ? 0xbae6fd : tint > 0.35 ? 0xf8fafc : 0xfde68a);
      starCol[i * 3] = _color.r;
      starCol[i * 3 + 1] = _color.g;
      starCol[i * 3 + 2] = _color.b;
    }
    const starsGeo = new THREE.BufferGeometry();
    starsGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    starsGeo.setAttribute('color', new THREE.BufferAttribute(starCol, 3));
    const starsMat = new THREE.PointsMaterial({
      size: 0.24,
      vertexColors: true,
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
    });
    const starField = new THREE.Points(starsGeo, starsMat);
    scene.add(starField);

    // -----------------------------------------------------------------------
    // REAL-TIME 3D DEFORMED SPACETIME FABRIC WIREFRAME GRID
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
      opacity: 0.72,
    });
    const spacetimeWireMesh = new THREE.Mesh(gridGeo, wireMat);
    spacetimeWireMesh.position.y = -0.35;
    scene.add(spacetimeWireMesh);

    // Subtle translucent potential membrane directly below the wireframe for depth read
    const membraneMat = new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.14,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const spacetimeMembrane = new THREE.Mesh(gridGeo, membraneMat);
    spacetimeMembrane.position.y = -0.38;
    scene.add(spacetimeMembrane);

    // Shared procedural textures
    const starGlowTex = createGlowSpriteTexture('rgba(255,250,220,0.95)', 'rgba(245,158,11,0.38)');
    const blueGlowTex = createGlowSpriteTexture('rgba(224,242,254,0.95)', 'rgba(56,189,248,0.42)');
    const accretionTex = createAccretionDiskTexture();

    // Dynamic registry of 3D meshes & trails per CelestialBody.id
    const bodyVisuals = new Map<string, BodyVisual3D>();
    const bodiesGroup = new THREE.Group();
    const trailsGroup = new THREE.Group();
    scene.add(bodiesGroup);
    scene.add(trailsGroup);

    // 3D Launch preview line & origin marker (for Launch mode)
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
      new THREE.SphereGeometry(0.24, 16, 16),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
    );
    launchOriginMarker.visible = false;
    scene.add(launchOriginMarker);

    function createVisualForBody(b: CelestialBody): BodyVisual3D {
      const group = new THREE.Group();
      const disposables: Array<{ dispose: () => void }> = [];
      let accretionDisk: THREE.Mesh | undefined;
      let lensingRing: THREE.Mesh | undefined;
      let selectionRing: THREE.Mesh | undefined;

      if (b.kind === 'black_hole') {
        // 1. Pitch-black Event Horizon sphere
        const ehGeo = new THREE.SphereGeometry(b.radius, 32, 32);
        const ehMat = new THREE.MeshBasicMaterial({ color: 0x000000 });
        const ehMesh = new THREE.Mesh(ehGeo, ehMat);
        group.add(ehMesh);
        disposables.push(ehGeo, ehMat);

        // 2. Glowing golden-white Photon Ring
        const photonGeo = new THREE.TorusGeometry(b.radius * 1.14, 0.045, 16, 64);
        const photonMat = new THREE.MeshBasicMaterial({
          color: 0xfef3c7,
          transparent: true,
          opacity: 0.95,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        const photonMesh = new THREE.Mesh(photonGeo, photonMat);
        photonMesh.rotation.x = Math.PI / 2;
        group.add(photonMesh);
        disposables.push(photonGeo, photonMat);

        // 3. Swirling Relativistic Accretion Disk
        const diskGeo = new THREE.PlaneGeometry(b.radius * 7.4, b.radius * 7.4);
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

        // 4. Vertical Gravitational Lensing Halo Arch (Gargantua-style relativistic warp)
        const lensGeo = new THREE.RingGeometry(b.radius * 1.12, b.radius * 2.55, 64);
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
      } else if (b.kind === 'star') {
        const geo = new THREE.SphereGeometry(b.radius, 32, 32);
        const mat = new THREE.MeshStandardMaterial({
          color: b.colorHex,
          emissive: b.emissiveHex,
          emissiveIntensity: 1.85,
          roughness: 0.35,
          metalness: 0.05,
        });
        const mesh = new THREE.Mesh(geo, mat);
        group.add(mesh);
        disposables.push(geo, mat);

        // Coronal Glow Aura Sprite
        const sprMat = new THREE.SpriteMaterial({
          map: b.colorHex.toLowerCase().includes('60a5') ? blueGlowTex : starGlowTex,
          transparent: true,
          opacity: 0.85,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        const sprite = new THREE.Sprite(sprMat);
        sprite.scale.setScalar(b.radius * 4.4);
        group.add(sprite);
        disposables.push(sprMat);
      } else {
        // Planet or Satellite with procedural texture + subtle atmosphere rim
        const geo = new THREE.SphereGeometry(b.radius, 24, 24);
        const tex = createPlanetBandTexture(b.colorHex);
        const mat = new THREE.MeshStandardMaterial({
          map: tex,
          emissive: b.emissiveHex,
          emissiveIntensity: 0.38,
          roughness: 0.52,
          metalness: 0.14,
        });
        const mesh = new THREE.Mesh(geo, mat);
        group.add(mesh);
        disposables.push(geo, mat, tex);

        if (b.hasRings) {
          const rGeo = new THREE.RingGeometry(b.radius * 1.38, b.radius * 2.25, 48);
          const rMat = new THREE.MeshBasicMaterial({
            color: 0xfde68a,
            transparent: true,
            opacity: 0.58,
            side: THREE.DoubleSide,
            depthWrite: false,
          });
          const ring = new THREE.Mesh(rGeo, rMat);
          ring.rotation.x = -Math.PI / 2 + 0.32;
          group.add(ring);
          disposables.push(rGeo, rMat);
        }

        // Selection ring indicator
        const selGeo = new THREE.RingGeometry(b.radius * 1.45, b.radius * 1.72, 32);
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
        opacity: 0.9,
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

    // 3D Click-and-drag launch handlers on the orbital plane (active when interactionMode === 'launch')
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
      return hit ? _hitPt : null;
    };

    const onPointerDown = (ev: PointerEvent) => {
      if (propsRef.current.interactionMode !== 'launch') return;
      const pt = raycastPlane(ev);
      if (!pt) return;
      drag3D = { active: true, sx: pt.x, sz: pt.z, cx: pt.x, cz: pt.z };
      launchOriginMarker.position.set(pt.x, 0.2, pt.z);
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
      posAttr.setXYZ(0, drag3D.sx, 0.2, drag3D.sz);
      posAttr.setXYZ(1, drag3D.cx, 0.2, drag3D.cz);
      posAttr.needsUpdate = true;
    };

    const onPointerUp = (ev: PointerEvent) => {
      if (!drag3D.active) return;
      drag3D.active = false;
      launchOriginMarker.visible = false;
      launchPreviewLine.visible = false;
      renderer.domElement.releasePointerCapture(ev.pointerId);

      let vx = (drag3D.cx - drag3D.sx) * 0.85;
      let vz = (drag3D.cz - drag3D.sz) * 0.85;
      if (Math.hypot(vx, vz) < 0.2) {
        const primaries = bodiesRef.current.filter(
          (b) => b.kind === 'star' || b.kind === 'black_hole'
        );
        const totalM = primaries.reduce((acc, b) => acc + b.mass, 0) || 1.0;
        const r = Math.max(1.5, Math.hypot(drag3D.sx, drag3D.sz));
        const vCirc = Math.sqrt((G_SIM * totalM) / r);
        vx = (-drag3D.sz / r) * vCirc;
        vz = (drag3D.sx / r) * vCirc;
      }

      const idx = launchCounterRef.current++;
      const sat = createLaunchedSatellite(drag3D.sx, drag3D.sz, vx, vz, idx);
      bodiesRef.current = [...bodiesRef.current, sat];
      propsRef.current.onBodyLaunched(sat.id);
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
        onTelemetryUpdate: emitTelemetry,
      } = propsRef.current;

      // 1. Step N-Body Physics
      if (playing) {
        bodiesRef.current = stepGravitySystem(bodiesRef.current, dt * speed, 5);
      }

      const bodies = bodiesRef.current;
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
          camera.position.distanceTo(camAnimRef.current.targetPos) < 0.04 &&
          controls.target.distanceTo(camAnimRef.current.targetLook) < 0.04
        ) {
          camAnimRef.current.targetPos = null;
          camAnimRef.current.targetLook = null;
        }
      }

      // 3. Reconcile 3D Body Visuals (Add new / Remove absorbed or cleared)
      const aliveIds = new Set(bodies.map((b) => b.id));
      for (const [id, vis] of bodyVisuals.entries()) {
        if (!aliveIds.has(id)) {
          vis.dispose();
          bodyVisuals.delete(id);
        }
      }

      const primaryStar = bodies.find((b) => b.kind === 'star' || b.kind === 'black_hole');
      if (primaryStar) {
        starLight.position.set(primaryStar.x, primaryStar.y + 1.4, primaryStar.z);
      }

      for (const b of bodies) {
        let vis = bodyVisuals.get(b.id);
        if (!vis) {
          vis = createVisualForBody(b);
          bodyVisuals.set(b.id, vis);
        }

        // Hover bodies just above their local spacetime well depression (or at orbital plane)
        const dip = computeSpacetimeDepression(b.x, b.z, bodies);
        const yPos =
          b.kind === 'star' || b.kind === 'black_hole'
            ? Math.max(-2.1, dip * 0.42)
            : b.y + Math.max(-0.9, dip * 0.22) + 0.32;
        vis.group.position.set(b.x, yPos, b.z);

        // Animate Black Hole accretion disk spin & camera-facing gravitational lensing arch
        if (vis.accretionDisk) {
          vis.accretionDisk.rotation.z -= dt * 1.45;
        }
        if (vis.lensingRing) {
          _vA.copy(camera.position);
          _vB.copy(vis.group.position);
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
                ? Math.max(-2.1, ptDip * 0.42)
                : pt.y + Math.max(-0.9, ptDip * 0.22) + 0.32;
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

      // 4. Deform 3D Spacetime Fabric Wireframe Grid in Real Time
      const posAttr = gridGeo.attributes.position as THREE.BufferAttribute;
      const colAttr = gridGeo.attributes.color as THREE.BufferAttribute;
      for (let i = 0; i < vCount; i++) {
        const vx = posAttr.getX(i);
        const vz = posAttr.getZ(i);
        const yDip = computeSpacetimeDepression(vx, vz, bodies);
        posAttr.setY(i, yDip);

        // Color gradient by local gravitational well depth (0 = flat indigo -> 1 = deep amber/crimson)
        const depthNorm = Math.min(1, Math.abs(yDip) / 4.8);
        if (depthNorm < 0.32) {
          const t = depthNorm / 0.32;
          // Deep Indigo -> Electric Cyan
          colAttr.setXYZ(i, 0.14 + t * 0.04, 0.24 + t * 0.5, 0.48 + t * 0.48);
        } else if (depthNorm < 0.68) {
          const t = (depthNorm - 0.32) / 0.36;
          // Electric Cyan -> Warm Amber
          colAttr.setXYZ(i, 0.18 + t * 0.78, 0.74 - t * 0.14, 0.96 - t * 0.86);
        } else {
          const t = (depthNorm - 0.68) / 0.32;
          // Warm Amber -> Relativistic Crimson/White-Orange
          colAttr.setXYZ(i, 0.96 + t * 0.04, 0.6 - t * 0.34, 0.1 + t * 0.28);
        }
      }
      posAttr.needsUpdate = true;
      colAttr.needsUpdate = true;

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

      gridGeo.dispose();
      wireMat.dispose();
      membraneMat.dispose();
      starsGeo.dispose();
      starsMat.dispose();
      starGlowTex.dispose();
      blueGlowTex.dispose();
      accretionTex.dispose();
      launchLineGeo.dispose();
      launchLineMat.dispose();
      launchOriginMarker.geometry.dispose();
      (launchOriginMarker.material as THREE.Material).dispose();
      envRT.dispose();
      renderer.dispose();
    };
  }, [bodiesRef, launchCounterRef]);

  const applyCameraPreset = (preset: 'iso' | 'well' | 'top') => {
    setCameraPreset(preset);
    if (preset === 'iso') {
      camAnimRef.current.targetPos = new THREE.Vector3(0, 11.8, 17.5);
      camAnimRef.current.targetLook = new THREE.Vector3(0, -1.2, 0);
    } else if (preset === 'well') {
      camAnimRef.current.targetPos = new THREE.Vector3(0, 4.2, 13.8);
      camAnimRef.current.targetLook = new THREE.Vector3(0, -2.1, 0);
    } else {
      camAnimRef.current.targetPos = new THREE.Vector3(0, 24.5, 0.6);
      camAnimRef.current.targetLook = new THREE.Vector3(0, -0.5, 0);
    }
  };

  return (
    <div className="relative w-full h-[460px] sm:h-[510px] rounded-xl overflow-hidden border border-white/12 bg-[#02040A]">
      <div
        ref={mountRef}
        style={{ cursor: interactionMode === 'launch' ? 'crosshair' : 'grab', touchAction: 'none' }}
        className="w-full h-full"
      />

      {/* Top-Left Guidance Caption (Opaque — Zero backdrop-blur Over WebGL) */}
      <div className="pointer-events-none absolute top-3 left-3 px-2.5 py-1.5 rounded-lg bg-[#070B16]/92 border border-white/10 text-[11px] text-[#CBD5E1]">
        {interactionMode === 'orbit'
          ? 'Grid ruang-waktu 3D melengkung real-time mengikuti massa · Seret untuk orbit kamera'
          : 'Mode Peluncuran Aktif: Klik & seret pada bidang orbit untuk menembakkan satelit baru'}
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
          <span>{interactionMode === 'launch' ? 'Mode Luncur (Aktif)' : 'Luncurkan Satelit 3D'}</span>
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
