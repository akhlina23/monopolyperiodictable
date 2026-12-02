import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Home, Lock, RotateCcw } from 'lucide-react';
import {
  MicrometerCameraPreset,
  MicrometerDetailedReading,
  MicrometerInstrumentType,
  MicrometerScrewType,
  MicrometerTestObject,
  formatMicroId,
} from './micrometerData';
import {
  createBrushedSteelTextures,
  createCarbonFiberTextures,
  createHammeredFrameTexture,
  createKnurlTextures,
} from './metrologyMaterials3D';

interface Micrometer3DViewportProps {
  reading: MicrometerDetailedReading;
  isLocked: boolean;
  activeObject: MicrometerTestObject | null;
  cameraPreset: MicrometerCameraPreset;
  onChangeCameraPreset: (preset: MicrometerCameraPreset) => void;
  parallaxAngleDeg: number;
  onChangeParallaxAngle: (deg: number) => void;
  onToggleLock: () => void;
  hideReadingBadge?: boolean;
}

interface ProjectedLabel {
  id: string;
  label: string;
  anchorX: number;
  anchorY: number;
  boxX: number;
  boxY: number;
  visible: boolean;
}

interface ProjectedLockCallout {
  xPct: number;
  yPct: number;
  visible: boolean;
}

/* -------------------------------------------------------------------------- */
/* World Scale Constants (1 mm = 0.084 world units, 25 mm = 2.10 units)       */
/* -------------------------------------------------------------------------- */
const MM = 0.084;
const SLEEVE_LEN = 2.48; // Covers 0..25 mm comfortably
const SLEEVE_R = 0.44;
const SLEEVE_START_X = 0.42; // Left end of sleeve barrel in instrument local X
const SLEEVE_ZERO_OUT_X = SLEEVE_START_X + 0.22; // 0 mm mark for Outside
const SLEEVE_REV_25_X = SLEEVE_START_X + 0.18; // 25 mm mark for Depth/Inside
const SLEEVE_REV_0_X = SLEEVE_REV_25_X + 25 * MM; // 0 mm mark (right) for Depth/Inside

const THIMBLE_BEVEL_LEN = 0.64;
const THIMBLE_BODY_LEN = 1.95;
const THIMBLE_R = 0.56;
const RATCHET_LEN = 0.72;
const RATCHET_R = 0.34;

/**
 * Generates crisp engraved Sleeve cylinder texture (normal for Outside, reverse for Depth/Inside).
 * Cylinder axis runs along +X via rotation.z = -Math.PI/2.
 * Canvas X maps to cylinder circumference (with front +Z at center x = width/2),
 * Canvas Y maps along sleeve length (top = left end, bottom = right end).
 */
function createSleeveScaleTexture(
  isReverse: boolean,
  screwType: MicrometerScrewType,
  maxAniso: number
): THREE.CanvasTexture {
  const width = 1024;
  const height = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  // Satin brushed chrome metallic base (mid-toned so IBL never blows out to flat white)
  const grad = ctx.createLinearGradient(0, 0, width, 0);
  grad.addColorStop(0, '#9fb0c4');
  grad.addColorStop(0.25, '#cfd9e5');
  grad.addColorStop(0.5, '#dde5ef');
  grad.addColorStop(0.75, '#bac8d8');
  grad.addColorStop(1, '#9fb0c4');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Fine radial machining grain
  for (let i = 0; i < 240; i++) {
    const y = (i / 240) * height;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.09)' : 'rgba(15,23,42,0.065)';
    ctx.fillRect(0, y, width, 2);
  }

  // Front face (+Z) of CylinderGeometry rotated -PI/2 around Z sits at u = 0.5 (x = width * 0.5)
  // Upper side (+Y) sits toward u > 0.5 (left/right depending on rotation; verified carefully below)
  // For CylinderGeometry(r, r, h) rotated by rotation.z = -PI/2:
  // Local +Y maps to World +X (top of cylinder y=+h/2 -> right end +X, bottom y=-h/2 -> left end -X).
  // So canvas v=0 (top of canvas) maps to local +Y = World +X (RIGHT end of sleeve)!
  // And canvas v=1 (bottom of canvas) maps to local -Y = World -X (LEFT end of sleeve)!
  // Let's map world X relative to sleeve center -> canvas Y:
  const sleeveCenterX = SLEEVE_START_X + SLEEVE_LEN / 2;
  const worldXToCanvasY = (wx: number) => {
    const localY = wx - sleeveCenterX; // -SLEEVE_LEN/2 .. +SLEEVE_LEN/2
    const t = 0.5 - localY / SLEEVE_LEN; // 0 at right end, 1 at left end
    return t * height;
  };

  // Front +Z on default cylinder is theta = 0 => u = 0 (or 0.5 depending on rotation.x).
  // We will rotate sleeve mesh by rotation.x = -Math.PI/2? No: with rotation.z = -PI/2,
  // local X -> world -Y, local Y -> world +X, local Z -> world +Z.
  // On THREE.CylinderGeometry, theta=0 is (0, y, +r) -> world (y, 0, +r) = FRONT +Z!
  // Wait: in Three.js CylinderGeometry, vertex is (r*sin(theta), y, r*cos(theta)), u = theta/(2*PI).
  // So u=0 (and u=1) is at (0, y, +r) -> World +Z (FRONT)!
  // At u=0.25 (theta=PI/2): local (+r, y, 0) -> rotated z=-PI/2 -> World (y, -r, 0) = BOTTOM (-Y)!
  // At u=0.75 (theta=3PI/2): local (-r, y, 0) -> rotated z=-PI/2 -> World (y, +r, 0) = TOP (+Y)!
  // To avoid UV seam at front (+Z), we rotate sleeve mesh around its own Y axis by Math.PI (rotation.order or inner mesh rotation.y = Math.PI):
  // Then u=0.5 (theta=PI) is at FRONT (+Z)!
  // With inner rotation.y = Math.PI (then parent rotation.z = -PI/2):
  // u = 0.5 -> theta = PI -> local (0, y, -r) -> rotY(PI) -> (0, y, +r) -> rotZ(-PI/2) -> World (y, 0, +r) = FRONT (+Z)!
  // u = 0.25 -> theta = PI/2 -> local (+r, y, 0) -> rotY(PI) -> (-r, y, 0) -> rotZ(-PI/2) -> World (y, +r, 0) = TOP (+Y)!
  // u = 0.75 -> theta = 3PI/2 -> local (-r, y, 0) -> rotY(PI) -> (+r, y, 0) -> rotZ(-PI/2) -> World (y, -r, 0) = BOTTOM (-Y)!
  // That means canvas x = 0.5*W is FRONT datum line, x < 0.5*W is TOP (+Y), and x > 0.5*W is BOTTOM (-Y)!

  const datumX = width * 0.5;
  const yStart = worldXToCanvasY(SLEEVE_START_X + 0.08);
  const yEnd = worldXToCanvasY(SLEEVE_START_X + SLEEVE_LEN - 0.05);

  // Horizontal datum line (vertical line on canvas because cylinder is horizontal)
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(datumX, yEnd);
  ctx.lineTo(datumX, yStart);
  ctx.stroke();

  const showHalf = screwType === '0.5x50';

  for (let m = 0; m <= 25; m++) {
    const wx = isReverse
      ? SLEEVE_REV_0_X - m * MM
      : SLEEVE_ZERO_OUT_X + m * MM;
    const cy = worldXToCanvasY(wx);
    const isFive = m % 5 === 0;
    const tickLen = isFive ? 62 : 38;

    // Upper 1 mm ticks extend toward TOP (+Y) => canvas x < datumX
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = isFive ? 4.5 : 2.8;
    ctx.beginPath();
    ctx.moveTo(datumX, cy);
    ctx.lineTo(datumX - tickLen, cy);
    ctx.stroke();

    if (isFive) {
      ctx.save();
      ctx.translate(datumX - tickLen - 28, cy);
      // Rotate text upright when cylinder lies horizontally (+Y up, +X right)
      // On canvas, moving -Y goes toward +X in world; moving -X goes toward +Y in world.
      // So rotating canvas by -PI/2 aligns canvas +X with world +X and canvas -Y with world +Y!
      ctx.rotate(Math.PI / 2);
      ctx.fillStyle = '#0f172a';
      ctx.font = '800 32px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(m), 0, 0);
      ctx.restore();
    }

    // Lower +0.5 mm ticks extend toward BOTTOM (-Y) => canvas x > datumX
    if (showHalf && m < 25) {
      const hwx = isReverse
        ? SLEEVE_REV_0_X - (m + 0.5) * MM
        : SLEEVE_ZERO_OUT_X + (m + 0.5) * MM;
      const hcy = worldXToCanvasY(hwx);
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(datumX, hcy);
      ctx.lineTo(datumX + 42, hcy);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAniso);
  return tex;
}

/**
 * Generates crisp engraved Circular Scale texture wrapped around the beveled Thimble cone.
 * 50 divisions (0..49) or 100 divisions (0..99).
 */
function createThimbleScaleTexture(
  divisions: number,
  maxAniso: number
): THREE.CanvasTexture {
  const width = 2048;
  const height = 256;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0, '#b5c3d4');
  grad.addColorStop(0.5, '#d8e1ec');
  grad.addColorStop(1, '#9db0c5');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  for (let i = 0; i < 64; i++) {
    const y = (i / 64) * height;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.07)' : 'rgba(15,23,42,0.05)';
    ctx.fillRect(0, y, width, 1.5);
  }

  // With same orientation as sleeve (rotY(PI) then rotZ(-PI/2)):
  // Canvas bottom (y = height) is left bevel edge (adjacent to sleeve)!
  // Canvas x = 0.5*width is FRONT datum line (0 division at theta=PI).
  // Moving UP (+Y) on front face corresponds to decreasing x (u < 0.5).
  // On a real micrometer, numbers 0 -> 5 -> 10 increase UPWARD above datum when csr=0.
  for (let i = 0; i < divisions; i++) {
    // Map division i so i=0 is at u=0.5, i=5 is above datum (u < 0.5)
    const u = ((0.5 - i / divisions) % 1 + 1) % 1;
    const cx = u * width;
    const isFive = i % 5 === 0;
    const isTen = i % 10 === 0;
    const tickLen = isFive ? 115 : 74;

    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = isFive ? (divisions === 100 ? 4.2 : 6.2) : divisions === 100 ? 2.4 : 3.6;
    ctx.beginPath();
    ctx.moveTo(cx, height);
    ctx.lineTo(cx, height - tickLen);
    ctx.stroke();

    const showNum = divisions === 100 ? isTen : isFive;
    if (showNum) {
      ctx.save();
      ctx.translate(cx, height - tickLen - 34);
      ctx.rotate(Math.PI / 2);
      ctx.fillStyle = '#0f172a';
      ctx.font =
        divisions === 100
          ? '800 32px ui-monospace, SFMono-Regular, Menlo, monospace'
          : '800 40px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(i), 0, 0);
      ctx.restore();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.anisotropy = Math.min(8, maxAniso);
  return tex;
}

/**
 * Generates procedural spiral screw-thread bump/color texture for the internal cutaway precision screw!
 */
function createHelicalThreadTextures(): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const width = 256;
  const height = 512;
  const cCanvas = document.createElement('canvas');
  cCanvas.width = width;
  cCanvas.height = height;
  const cCtx = cCanvas.getContext('2d')!;

  const bCanvas = document.createElement('canvas');
  bCanvas.width = width;
  bCanvas.height = height;
  const bCtx = bCanvas.getContext('2d')!;

  const pitchPx = 14;
  cCtx.fillStyle = '#64748b';
  cCtx.fillRect(0, 0, width, height);
  bCtx.fillStyle = '#404040';
  bCtx.fillRect(0, 0, width, height);

  for (let y = -pitchPx * 2; y < height + pitchPx * 2; y += pitchPx) {
    // Diagonal helical crest
    cCtx.strokeStyle = '#e2e8f0';
    cCtx.lineWidth = 4.5;
    cCtx.beginPath();
    cCtx.moveTo(0, y);
    cCtx.lineTo(width, y + pitchPx);
    cCtx.stroke();

    // Thread root shadow
    cCtx.strokeStyle = '#1e293b';
    cCtx.lineWidth = 3.5;
    cCtx.beginPath();
    cCtx.moveTo(0, y + pitchPx * 0.52);
    cCtx.lineTo(width, y + pitchPx * 1.52);
    cCtx.stroke();

    bCtx.strokeStyle = '#f0f0f0';
    bCtx.lineWidth = 5;
    bCtx.beginPath();
    bCtx.moveTo(0, y);
    bCtx.lineTo(width, y + pitchPx);
    bCtx.stroke();
  }

  const map = new THREE.CanvasTexture(cCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(1, 2.2);

  const bumpMap = new THREE.CanvasTexture(bCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(1, 2.2);

  return { map, bumpMap };
}

function evalCubicBezier2D(
  p0: [number, number],
  p1: [number, number],
  p2: [number, number],
  p3: [number, number],
  t: number
): [number, number] {
  const u = 1 - t;
  const u2 = u * u;
  const u3 = u2 * u;
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    u3 * p0[0] + 3 * u2 * t * p1[0] + 3 * u * t2 * p2[0] + t3 * p3[0],
    u3 * p0[1] + 3 * u2 * t * p1[1] + 3 * u * t2 * p2[1] + t3 * p3[1],
  ];
}

function createExtrudedShape(
  shape: THREE.Shape,
  depth: number,
  bevelSize = 0.03
): THREE.ExtrudeGeometry {
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevelSize,
    bevelSize,
    bevelSegments: 3,
    curveSegments: 28,
  });
  geo.translate(0, 0, -depth / 2);
  return geo;
}

function build3DMicrometerObject(
  obj: MicrometerTestObject,
  screwTravelMm: number,
  anvilFaceX: number
): THREE.Group {
  const group = new THREE.Group();
  const baseColor = new THREE.Color(obj.colorHex);
  const accentColor = new THREE.Color(obj.accentHex);

  const mat = new THREE.MeshStandardMaterial({
    color: baseColor,
    metalness: 0.65,
    roughness: 0.26,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    metalness: 0.5,
    roughness: 0.4,
  });

  if (obj.instrumentType === 'outside') {
    const gapW = Math.max(0.12, screwTravelMm * MM);
    const cx = anvilFaceX + gapW / 2;
    if (obj.id === 'steel-ball') {
      const r = Math.min(gapW / 2, 0.85);
      const sphere = new THREE.Mesh(new THREE.SphereGeometry(r, 32, 24), mat);
      sphere.position.set(cx, 0, 0);
      group.add(sphere);
    } else if (obj.id === 'copper-wire') {
      const r = Math.max(0.06, gapW / 2);
      const wire = new THREE.Mesh(
        new THREE.CylinderGeometry(r, r, 1.45, 24),
        mat
      );
      wire.position.set(cx, 0, 0);
      group.add(wire);
    } else if (obj.id === 'coin') {
      const coin = new THREE.Mesh(
        new THREE.CylinderGeometry(0.68, 0.68, gapW, 32),
        mat
      );
      coin.rotation.z = Math.PI / 2;
      coin.position.set(cx, 0, 0);
      group.add(coin);
    } else if (obj.id === 'shaft-pin') {
      const pin = new THREE.Mesh(
        new THREE.CylinderGeometry(gapW / 2, gapW / 2, 1.5, 28),
        mat
      );
      pin.position.set(cx, 0, 0);
      group.add(pin);
    } else {
      const block = new THREE.Mesh(
        new THREE.BoxGeometry(gapW, 0.95, 0.65),
        mat
      );
      block.position.set(cx, 0, 0);
      group.add(block);
    }
  } else if (obj.instrumentType === 'depth') {
    // Blind bore / step block resting flush against left face of depth base (x = -0.35)
    const depthW = Math.max(0.22, screwTravelMm * MM);
    const blockW = depthW + 0.35;
    const baseFaceX = -0.35;
    const topWall = new THREE.Mesh(
      new THREE.BoxGeometry(blockW, 0.42, 1.15),
      mat
    );
    topWall.position.set(baseFaceX - blockW / 2, 0.56, 0);
    const botWall = new THREE.Mesh(
      new THREE.BoxGeometry(blockW, 0.42, 1.15),
      mat
    );
    botWall.position.set(baseFaceX - blockW / 2, -0.56, 0);
    const floorWall = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 1.54, 1.15),
      accentMat
    );
    floorWall.position.set(baseFaceX - depthW - 0.16, 0, 0);
    group.add(topWall, botWall, floorWall);
  } else {
    // Inside Micrometer Bore Ring surrounding the expanding carbide caliper jaws
    const boreW = (5.0 + screwTravelMm) * MM;
    const innerR = boreW / 2;
    const outerR = innerR + 0.28;
    const ringShape = new THREE.Shape();
    ringShape.absarc(0, 0, outerR, 0, Math.PI * 2, false);
    const hole = new THREE.Path();
    hole.absarc(0, 0, innerR, 0, Math.PI * 2, true);
    ringShape.holes.push(hole);
    const geo = new THREE.ExtrudeGeometry(ringShape, {
      depth: 0.44,
      bevelEnabled: true,
      bevelSize: 0.015,
      bevelThickness: 0.015,
      bevelSegments: 2,
    });
    geo.translate(0, 0, -0.22);
    const ring = new THREE.Mesh(geo, mat);
    // Fixed jaw outer face is at x = -0.35, moving jaw outer face is at -0.35 - boreW
    ring.position.set(-0.35 - boreW / 2, 0.72, 0);
    group.add(ring);
  }

  return group;
}

export const Micrometer3DViewport: React.FC<Micrometer3DViewportProps> = ({
  reading,
  isLocked,
  activeObject,
  cameraPreset,
  onChangeCameraPreset,
  parallaxAngleDeg,
  onChangeParallaxAngle,
  onToggleLock,
  hideReadingBadge = false,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglLost, setWebglLost] = useState(false);
  const [projectedLabels, setProjectedLabels] = useState<ProjectedLabel[]>([]);
  const [lockHovered, setLockHovered] = useState(false);
  const [lockCallout, setLockCallout] = useState<ProjectedLockCallout>({
    xPct: 45,
    yPct: 45,
    visible: false,
  });

  const readingRef = useRef(reading);
  readingRef.current = reading;
  const isLockedRef = useRef(isLocked);
  isLockedRef.current = isLocked;
  const activeObjectRef = useRef(activeObject);
  activeObjectRef.current = activeObject;
  const presetRef = useRef(cameraPreset);
  presetRef.current = cameraPreset;
  const parallaxRef = useRef(parallaxAngleDeg);
  parallaxRef.current = parallaxAngleDeg;
  const onToggleLockRef = useRef(onToggleLock);
  onToggleLockRef.current = onToggleLock;
  const lockHoverRef = useRef(false);

  const sceneApiRef = useRef<{
    syncInstrumentAndScales: () => void;
    syncObject: () => void;
    applyCameraPreset: (preset: MicrometerCameraPreset, instant?: boolean) => void;
    requestRender: () => void;
  } | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = Math.max(320, container.clientWidth);
    const height = Math.max(280, container.clientHeight);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglLost(true);
      return;
    }

    const gl = renderer.getContext();
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const rawRendererStr = dbg
      ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '')
      : '';
    const isSoftwareGl = /SwiftShader|llvmpipe|Software|Mesa OffScreen/i.test(
      rawRendererStr
    );

    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
    );
    renderer.setSize(width, height, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.98;
    renderer.shadowMap.enabled = !isSoftwareGl;
    if (!isSoftwareGl) {
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    }

    const canvas = renderer.domElement;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    container.innerHTML = '';
    container.appendChild(canvas);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setWebglLost(true);
    };
    const handleContextRestored = () => {
      setWebglLost(false);
      requestRender();
    };
    canvas.addEventListener('webglcontextlost', handleContextLost, false);
    canvas.addEventListener('webglcontextrestored', handleContextRestored, false);

    // 1. Scene, Studio Lighting, and RoomEnvironment IBL
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0B101B');

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;

    const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x0f172a, 0.62);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff7ed, 1.32);
    keyLight.position.set(4.5, 6.8, 8.2);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x93c5fd, 0.92);
    rimLight.position.set(-7.2, -2.8, 5.4);
    scene.add(rimLight);

    const fillLight = new THREE.DirectionalLight(0xcbd5e1, 0.45);
    fillLight.position.set(0.5, -5.5, 6.0);
    scene.add(fillLight);

    // 2. Camera & OrbitControls
    const camera = new THREE.PerspectiveCamera(32, width / height, 0.1, 80);
    camera.position.set(1.2, 0.4, 9.6);

    const controls = new OrbitControls(camera, canvas);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.minDistance = 1.5;
    controls.maxDistance = 22;
    controls.target.set(1.1, -0.35, 0);

    // 3. Shared Procedural PBR Materials (Textured Brushed Steel, Cast Metallic C-Frame, Diamond Knurling, Glossy 2x2 Twill Carbon Fiber)
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const {
      map: steelMap,
      bumpMap: steelBump,
      roughnessMap: steelRough,
    } = createBrushedSteelTextures(maxAniso);
    const {
      map: frameMap,
      bumpMap: frameBump,
      roughnessMap: frameRough,
    } = createHammeredFrameTexture(maxAniso);
    // Calibrated repeat for ExtrudeGeometry C-Frame plates (world-unit UVs)
    const carbonPlateTex = createCarbonFiberTextures(2.3, 2.3, maxAniso);
    // Calibrated repeat for cylindrical Thimble & Inside collar bands (0..1 cylinder UVs)
    const carbonRingTex = createCarbonFiberTextures(6.5, 1.0, maxAniso);
    const { map: threadMap, bumpMap: threadBump } = createHelicalThreadTextures();
    const {
      map: knurlMap,
      bumpMap: knurlBump,
      roughnessMap: knurlRough,
    } = createKnurlTextures('diamond', 5.5, 2.2, maxAniso);

    const steelMat = new THREE.MeshStandardMaterial({
      color: 0xd0dae6,
      map: steelMap,
      bumpMap: steelBump,
      bumpScale: 0.026,
      roughnessMap: steelRough,
      metalness: 0.9,
      roughness: 0.36,
      envMapIntensity: 1.38,
    });
    const satinChromeMat = new THREE.MeshStandardMaterial({
      color: 0xd8e2ed,
      map: steelMap,
      bumpMap: steelBump,
      bumpScale: 0.018,
      roughnessMap: steelRough,
      metalness: 0.86,
      roughness: 0.32,
      envMapIntensity: 1.32,
    });
    const carbideMat = new THREE.MeshStandardMaterial({
      color: 0x2a3648,
      metalness: 0.92,
      roughness: 0.18,
      envMapIntensity: 1.45,
    });
    const frameMat = new THREE.MeshPhysicalMaterial({
      color: 0x7e8e8c,
      map: frameMap,
      bumpMap: frameBump,
      bumpScale: 0.056,
      roughnessMap: frameRough,
      metalness: 0.8,
      roughness: 0.44,
      clearcoat: 0.32,
      clearcoatRoughness: 0.28,
      envMapIntensity: 1.45,
    });
    const carbonFiberMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: carbonPlateTex.map,
      bumpMap: carbonPlateTex.bumpMap,
      bumpScale: 0.048,
      roughnessMap: carbonPlateTex.roughnessMap,
      emissive: 0x7b91ad,
      emissiveMap: carbonPlateTex.emissiveMap,
      emissiveIntensity: 0.45,
      metalness: 0.48,
      roughness: 0.34,
      clearcoat: 1.0,
      clearcoatRoughness: 0.1,
      envMapIntensity: 1.75,
    });
    const carbonRingMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: carbonRingTex.map,
      bumpMap: carbonRingTex.bumpMap,
      bumpScale: 0.048,
      roughnessMap: carbonRingTex.roughnessMap,
      emissive: 0x7b91ad,
      emissiveMap: carbonRingTex.emissiveMap,
      emissiveIntensity: 0.45,
      metalness: 0.48,
      roughness: 0.34,
      clearcoat: 1.0,
      clearcoatRoughness: 0.1,
      envMapIntensity: 1.75,
    });
    const knurlMat = new THREE.MeshStandardMaterial({
      color: 0xd6e0ec,
      map: knurlMap,
      bumpMap: knurlBump,
      bumpScale: 0.068,
      roughnessMap: knurlRough,
      metalness: 0.88,
      roughness: 0.42,
      envMapIntensity: 1.38,
    });
    const threadSteelMat = new THREE.MeshStandardMaterial({
      color: 0xdbe4ef,
      map: threadMap,
      bumpMap: threadBump,
      bumpScale: 0.06,
      metalness: 0.88,
      roughness: 0.28,
    });
    const brassNutMat = new THREE.MeshStandardMaterial({
      color: 0xd4a348,
      metalness: 0.84,
      roughness: 0.3,
    });
    const crimsonCutMat = new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      emissive: 0x450a0a,
      emissiveIntensity: 0.35,
      metalness: 0.18,
      roughness: 0.42,
      side: THREE.DoubleSide,
    });
    const darkBoltMat = new THREE.MeshStandardMaterial({
      color: 0x161f2e,
      metalness: 0.88,
      roughness: 0.28,
      envMapIntensity: 1.3,
    });
    const lockLeverMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      map: steelMap,
      bumpMap: steelBump,
      bumpScale: 0.015,
      metalness: 0.86,
      roughness: 0.26,
      envMapIntensity: 1.35,
    });

    // Root Assembly (rotates +90° around Z when Depth instrument is active so it stands vertically!)
    const instrumentRoot = new THREE.Group();
    scene.add(instrumentRoot);

    /* ====================================================================== */
    /* A. OUTSIDE MICROMETER C-FRAME + CARBON FIBER THERMAL GRIP PLATES       */
    /* ====================================================================== */
    const outsideAssembly = new THREE.Group();
    instrumentRoot.add(outsideAssembly);

    const ANVIL_FACE_X = -2.28; // 0 mm spindle closes right to x = -2.28; 25 mm opens to -0.18

    // Sculpted C-Frame bow matching reference curvature
    const cShape = new THREE.Shape();
    cShape.moveTo(-2.82, 0.42);
    cShape.lineTo(-2.36, 0.42);
    cShape.lineTo(-2.36, -0.42);
    cShape.lineTo(-2.46, -0.42);
    cShape.bezierCurveTo(-2.62, -1.62, -2.02, -2.22, -1.16, -2.22);
    cShape.bezierCurveTo(-0.34, -2.22, 0.14, -1.66, 0.02, -0.46);
    cShape.lineTo(0.46, -0.46);
    cShape.lineTo(0.46, 0.46);
    cShape.lineTo(-0.16, 0.46);
    cShape.lineTo(-0.16, -0.52);
    cShape.bezierCurveTo(0.32, -1.78, -0.18, -2.74, -1.18, -2.74);
    cShape.bezierCurveTo(-2.38, -2.74, -3.12, -1.86, -3.02, -0.42);
    cShape.bezierCurveTo(-3.0, 0.08, -2.95, 0.42, -2.82, 0.42);
    cShape.closePath();

    // Clean smooth solid C-frame via outer contour + inner U-arch
    const cleanC = new THREE.Shape();
    cleanC.moveTo(-2.82, 0.45);
    cleanC.lineTo(-2.38, 0.45);
    cleanC.lineTo(-2.38, -0.45);
    cleanC.lineTo(-2.46, -0.45);
    cleanC.bezierCurveTo(-2.55, -1.52, -1.96, -2.06, -1.15, -2.06);
    cleanC.bezierCurveTo(-0.36, -2.06, 0.04, -1.48, -0.02, -0.45);
    cleanC.lineTo(-0.08, -0.45);
    cleanC.lineTo(-0.08, 0.45);
    cleanC.lineTo(0.46, 0.45);
    cleanC.lineTo(0.46, -0.68);
    cleanC.bezierCurveTo(0.46, -2.04, -0.26, -2.68, -1.18, -2.68);
    cleanC.bezierCurveTo(-2.22, -2.68, -2.96, -1.98, -2.96, -0.62);
    cleanC.lineTo(-2.96, 0.25);
    cleanC.quadraticCurveTo(-2.96, 0.45, -2.82, 0.45);

    const cFrameGeo = createExtrudedShape(cleanC, 0.56, 0.045);
    const cFrameMesh = new THREE.Mesh(cFrameGeo, frameMat);
    outsideAssembly.add(cFrameMesh);

    // Subtle Realistic 2x2 Twill Carbon-Fiber Heat-Insulating Grip Plates bolted to Front & Back of C-Frame!
    const carbonPlateShape = new THREE.Shape();
    carbonPlateShape.moveTo(-2.74, -0.82);
    carbonPlateShape.bezierCurveTo(-2.72, -1.86, -2.08, -2.46, -1.18, -2.46);
    carbonPlateShape.bezierCurveTo(-0.36, -2.46, 0.22, -1.92, 0.24, -0.86);
    carbonPlateShape.lineTo(0.06, -0.86);
    carbonPlateShape.bezierCurveTo(0.04, -1.72, -0.46, -2.22, -1.18, -2.22);
    carbonPlateShape.bezierCurveTo(-1.96, -2.22, -2.52, -1.72, -2.54, -0.82);
    carbonPlateShape.closePath();

    const carbonPlateGeo = createExtrudedShape(carbonPlateShape, 0.055, 0.015);
    const frontCarbonPlate = new THREE.Mesh(carbonPlateGeo, carbonFiberMat);
    frontCarbonPlate.position.z = 0.305;
    const backCarbonPlate = new THREE.Mesh(carbonPlateGeo, carbonFiberMat);
    backCarbonPlate.position.z = -0.305;
    outsideAssembly.add(frontCarbonPlate, backCarbonPlate);

    // Precision Machined Fastener Bolts centered mathematically along the Carbon-Fiber strip centerline
    const leftOuterPt = evalCubicBezier2D(
      [-2.74, -0.82],
      [-2.72, -1.86],
      [-2.08, -2.46],
      [-1.18, -2.46],
      0.42
    );
    const leftInnerPt = evalCubicBezier2D(
      [-2.54, -0.82],
      [-2.52, -1.72],
      [-1.96, -2.22],
      [-1.18, -2.22],
      0.42
    );
    const rightOuterPt = evalCubicBezier2D(
      [-1.18, -2.46],
      [-0.36, -2.46],
      [0.22, -1.92],
      [0.24, -0.86],
      0.58
    );
    const rightInnerPt = evalCubicBezier2D(
      [-1.18, -2.22],
      [-0.46, -2.22],
      [0.04, -1.72],
      [0.06, -0.86],
      0.58
    );

    const boltCenters: [number, number][] = [
      [(leftOuterPt[0] + leftInnerPt[0]) / 2, (leftOuterPt[1] + leftInnerPt[1]) / 2],
      [-1.18, -2.34],
      [(rightOuterPt[0] + rightInnerPt[0]) / 2, (rightOuterPt[1] + rightInnerPt[1]) / 2],
    ];

    boltCenters.forEach(([bx, by]) => {
      [-1, 1].forEach((side) => {
        const bz = side * 0.342;
        const boltHead = new THREE.Mesh(
          new THREE.CylinderGeometry(0.044, 0.048, 0.026, 20),
          satinChromeMat
        );
        boltHead.rotation.x = Math.PI / 2;
        boltHead.position.set(bx, by, bz);

        const boltSocket = new THREE.Mesh(
          new THREE.CylinderGeometry(0.02, 0.02, 0.012, 6),
          darkBoltMat
        );
        boltSocket.rotation.x = Math.PI / 2;
        boltSocket.position.set(bx, by, bz + side * 0.011);

        outsideAssembly.add(boltHead, boltSocket);
      });
    });

    // Anvil (Fixed Left Contact with Carbide Tip)
    const anvilBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.24, 0.16, 28),
      steelMat
    );
    anvilBody.rotation.z = Math.PI / 2;
    anvilBody.position.set(ANVIL_FACE_X - 0.08, 0, 0);
    const anvilCarbide = new THREE.Mesh(
      new THREE.CylinderGeometry(0.245, 0.245, 0.03, 28),
      carbideMat
    );
    anvilCarbide.rotation.z = Math.PI / 2;
    anvilCarbide.position.set(ANVIL_FACE_X - 0.015, 0, 0);
    outsideAssembly.add(anvilBody, anvilCarbide);

    // Moving Outside Spindle Rod
    const outsideSpindle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.22, 2.35, 28),
      steelMat
    );
    outsideSpindle.rotation.z = Math.PI / 2;
    outsideAssembly.add(outsideSpindle);

    // Knurled Lock Collar Ring on C-Frame Shoulder
    const outLockRing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.49, 0.49, 0.28, 32),
      knurlMat
    );
    outLockRing.rotation.z = Math.PI / 2;
    outLockRing.position.set(0.2, 0, 0);
    outsideAssembly.add(outLockRing);

    /* ====================================================================== */
    /* B. DEPTH MICROMETER HARDENED BASE + CARBON INLAYS + EXTENDING ROD      */
    /* ====================================================================== */
    const depthAssembly = new THREE.Group();
    instrumentRoot.add(depthAssembly);

    // Hardened T-Base Block (measuring face at x = -0.35, spans vertically along Y)
    const depthBase = new THREE.Mesh(
      new THREE.BoxGeometry(0.48, 3.65, 0.88),
      steelMat
    );
    depthBase.position.set(-0.11, 0, 0);
    depthAssembly.add(depthBase);

    // Subtle Carbon-Fiber Thermal Grip Inlays recessed into Upper & Lower Depth Base Wings
    [-1.18, 1.18].forEach((wy) => {
      const cfInlay = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.92, 0.91),
        carbonFiberMat
      );
      cfInlay.position.set(-0.08, wy, 0);
      depthAssembly.add(cfInlay);
    });

    // Depth Base Collar Hub
    const depthHub = new THREE.Mesh(
      new THREE.CylinderGeometry(0.48, 0.54, 0.42, 32),
      frameMat
    );
    depthHub.rotation.z = Math.PI / 2;
    depthHub.position.set(0.26, 0, 0);
    depthAssembly.add(depthHub);

    // Extending Depth Measuring Rod protruding to -X from base face (-0.35)
    const depthRod = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.11, 2.5, 24),
      satinChromeMat
    );
    depthRod.rotation.z = Math.PI / 2;
    depthAssembly.add(depthRod);

    /* ====================================================================== */
    /* C. INSIDE MICROMETER CALIPER JAWS + CARBON THERMAL COLLAR              */
    /* ====================================================================== */
    const insideAssembly = new THREE.Group();
    instrumentRoot.add(insideAssembly);

    const makeInsideJawGeo = (flipX: number) => {
      const s = new THREE.Shape();
      s.moveTo(0, -0.35);
      s.lineTo(0, 1.32);
      s.quadraticCurveTo(flipX * 0.24, 1.32, flipX * 0.32, 0.88);
      s.lineTo(flipX * 0.34, -0.35);
      s.closePath();
      return createExtrudedShape(s, 0.34, 0.02);
    };

    const fixedInsideJaw = new THREE.Mesh(makeInsideJawGeo(-1), steelMat);
    fixedInsideJaw.position.set(-0.35, 0, 0);
    insideAssembly.add(fixedInsideJaw);

    const movingInsideJawGroup = new THREE.Group();
    const movingInsideJaw = new THREE.Mesh(makeInsideJawGeo(1), steelMat);
    movingInsideJawGroup.add(movingInsideJaw);
    insideAssembly.add(movingInsideJawGroup);

    // Inside Guide Spindle connecting moving jaw to hub
    const insideSpindle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.18, 2.8, 24),
      steelMat
    );
    insideSpindle.rotation.z = Math.PI / 2;
    insideSpindle.position.set(-1.35, 0, 0);
    insideAssembly.add(insideSpindle);

    // Inside Frame Shoulder with Subtle Carbon-Fiber Thermal Grip Collar
    const insideHub = new THREE.Mesh(
      new THREE.CylinderGeometry(0.49, 0.49, 0.78, 32),
      frameMat
    );
    insideHub.rotation.z = Math.PI / 2;
    insideHub.position.set(0.04, 0, 0);
    const insideCarbonBand = new THREE.Mesh(
      new THREE.CylinderGeometry(0.505, 0.505, 0.38, 32),
      carbonRingMat
    );
    insideCarbonBand.rotation.z = Math.PI / 2;
    insideCarbonBand.position.set(-0.08, 0, 0);
    insideAssembly.add(insideHub, insideCarbonBand);

    /* ====================================================================== */
    /* D. DIRECT CLICK-TO-LOCK PIVOTING LOCK LEVER (SHARED ACROSS ALL 3)      */
    /* ====================================================================== */
    const lockLeverPivot = new THREE.Group();
    lockLeverPivot.position.set(0.2, -0.45, 0.36);
    instrumentRoot.add(lockLeverPivot);

    const leverBoss = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.14, 0.14, 24),
      lockLeverMat
    );
    leverBoss.rotation.x = Math.PI / 2;
    const leverArmShape = new THREE.Shape();
    leverArmShape.absarc(0, 0, 0.13, 0, Math.PI, false);
    leverArmShape.lineTo(-0.085, -0.58);
    leverArmShape.absarc(0, -0.58, 0.085, Math.PI, Math.PI * 2, false);
    leverArmShape.closePath();
    const leverArm = new THREE.Mesh(
      createExtrudedShape(leverArmShape, 0.1, 0.015),
      lockLeverMat
    );
    // Generous invisible hitbox for effortless clicking in 3D
    const lockHitMat = new THREE.MeshBasicMaterial({ visible: false });
    const lockHitMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.52, 14, 14),
      lockHitMat
    );
    lockHitMesh.position.set(0.08, -0.22, 0.05);
    lockLeverPivot.add(leverBoss, leverArm, lockHitMesh);

    /* ====================================================================== */
    /* E. SLEEVE ASSEMBLY (FULL MODE + CRIMSON SECTION CUTAWAY MODE)          */
    /* ====================================================================== */
    const sleeveGroup = new THREE.Group();
    sleeveGroup.position.set(SLEEVE_START_X + SLEEVE_LEN / 2, 0, 0);
    instrumentRoot.add(sleeveGroup);

    const isRevInit =
      readingRef.current.instrumentType === 'depth' ||
      readingRef.current.instrumentType === 'inside';
    let sleeveScaleTex = createSleeveScaleTexture(
      isRevInit,
      readingRef.current.screwType,
      maxAniso
    );
    const sleeveScaleMat = new THREE.MeshStandardMaterial({
      map: sleeveScaleTex,
      bumpMap: steelBump,
      bumpScale: 0.008,
      metalness: 0.56,
      roughness: 0.32,
      envMapIntensity: 1.25,
    });

    // Full 360° Sleeve Barrel
    const sleeveFullMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(SLEEVE_R, SLEEVE_R, SLEEVE_LEN, 48, 1, false),
      [sleeveScaleMat, satinChromeMat, satinChromeMat]
    );
    sleeveFullMesh.rotation.z = -Math.PI / 2;
    sleeveFullMesh.rotation.x = 0;
    // Rotate around local cylinder axis so u=0.5 faces FRONT (+Z)
    const sleeveFullWrapper = new THREE.Group();
    sleeveFullMesh.rotation.set(0, Math.PI, 0);
    sleeveFullWrapper.rotation.z = -Math.PI / 2;
    sleeveFullWrapper.add(sleeveFullMesh);
    sleeveGroup.add(sleeveFullWrapper);

    // Cutaway Half-Sleeve Barrel (back half visible, front +Z cut open with crimson faces!)
    const sleeveCutawayGroup = new THREE.Group();
    sleeveCutawayGroup.visible = false;
    // Outer half cylinder (back half: theta from PI/2 to 3*PI/2 => -Z side!)
    const sleeveCutOuter = new THREE.Mesh(
      new THREE.CylinderGeometry(
        SLEEVE_R,
        SLEEVE_R,
        SLEEVE_LEN,
        36,
        1,
        true,
        Math.PI / 2,
        Math.PI
      ),
      satinChromeMat
    );
    const sleeveCutInner = new THREE.Mesh(
      new THREE.CylinderGeometry(
        SLEEVE_R * 0.72,
        SLEEVE_R * 0.72,
        SLEEVE_LEN,
        36,
        1,
        true,
        Math.PI / 2,
        Math.PI
      ),
      new THREE.MeshStandardMaterial({
        color: 0x334155,
        metalness: 0.65,
        roughness: 0.45,
        side: THREE.BackSide,
      })
    );
    // Crimson engineering cut wall planes (top +Y and bottom -Y cut edges on z=0 plane)
    const wallThick = SLEEVE_R - SLEEVE_R * 0.72;
    const cutFaceTop = new THREE.Mesh(
      new THREE.PlaneGeometry(SLEEVE_LEN, wallThick),
      crimsonCutMat
    );
    cutFaceTop.position.set(0, SLEEVE_R * 0.86, 0);
    const cutFaceBot = new THREE.Mesh(
      new THREE.PlaneGeometry(SLEEVE_LEN, wallThick),
      crimsonCutMat
    );
    cutFaceBot.position.set(0, -SLEEVE_R * 0.86, 0);

    const sleeveCutCylGroup = new THREE.Group();
    sleeveCutCylGroup.rotation.z = -Math.PI / 2;
    sleeveCutCylGroup.add(sleeveCutOuter, sleeveCutInner);
    sleeveCutawayGroup.add(sleeveCutCylGroup, cutFaceTop, cutFaceBot);

    // Internal Fixed Brass Split Nut inside Sleeve Cutaway
    const brassNut = new THREE.Mesh(
      new THREE.CylinderGeometry(
        SLEEVE_R * 0.7,
        SLEEVE_R * 0.7,
        0.78,
        28,
        1,
        true,
        Math.PI / 2,
        Math.PI
      ),
      brassNutMat
    );
    const brassNutWrap = new THREE.Group();
    brassNutWrap.rotation.z = -Math.PI / 2;
    brassNutWrap.position.x = -0.35;
    brassNutWrap.add(brassNut);
    sleeveCutawayGroup.add(brassNutWrap);

    sleeveGroup.add(sleeveCutawayGroup);

    /* ====================================================================== */
    /* F. ROTATING INTERNAL HELICAL PRECISION SCREW (VISIBLE IN CUTAWAY!)     */
    /* ====================================================================== */
    const internalScrew = new THREE.Mesh(
      new THREE.CylinderGeometry(0.21, 0.21, 3.15, 28),
      threadSteelMat
    );
    internalScrew.rotation.z = -Math.PI / 2;
    internalScrew.visible = false;
    instrumentRoot.add(internalScrew);

    /* ====================================================================== */
    /* G. ROTATING THIMBLE + CARBON THERMAL RING + RATCHET STOP ASSEMBLY      */
    /* ====================================================================== */
    const thimbleGroup = new THREE.Group();
    instrumentRoot.add(thimbleGroup);

    let thimbleScaleTex = createThimbleScaleTexture(
      readingRef.current.thimbleDivisions,
      maxAniso
    );
    const thimbleScaleMat = new THREE.MeshStandardMaterial({
      map: thimbleScaleTex,
      bumpMap: steelBump,
      bumpScale: 0.008,
      metalness: 0.56,
      roughness: 0.3,
      envMapIntensity: 1.25,
    });

    // Rotating sub-group (rotates around X axis proportionally to csrIndex!)
    const thimbleRotateGroup = new THREE.Group();
    thimbleGroup.add(thimbleRotateGroup);

    // Full Thimble Meshes (hidden in Cutaway)
    const thimbleFullGroup = new THREE.Group();
    thimbleRotateGroup.add(thimbleFullGroup);

    // 1. Beveled Nose Cone with Engraved Circular Scale (left edge at x=0 in thimbleGroup)
    const bevelMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(THIMBLE_R, SLEEVE_R + 0.015, THIMBLE_BEVEL_LEN, 48, 1, false),
      [thimbleScaleMat, satinChromeMat, satinChromeMat]
    );
    bevelMesh.rotation.y = Math.PI;
    const bevelWrap = new THREE.Group();
    bevelWrap.rotation.z = -Math.PI / 2;
    bevelWrap.position.x = THIMBLE_BEVEL_LEN / 2;
    bevelWrap.add(bevelMesh);
    thimbleFullGroup.add(bevelWrap);

    // 2. Main Knurled Thimble Barrel
    const thimbleKnurlMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(THIMBLE_R, THIMBLE_R, 1.25, 44),
      knurlMat
    );
    thimbleKnurlMesh.rotation.z = -Math.PI / 2;
    thimbleKnurlMesh.position.x = THIMBLE_BEVEL_LEN + 0.625;
    thimbleFullGroup.add(thimbleKnurlMesh);

    // 3. Glossy Woven 2x2 Twill Carbon-Fiber Grip Band on Rear Thimble
    const thimbleCarbonBand = new THREE.Mesh(
      new THREE.CylinderGeometry(THIMBLE_R + 0.008, THIMBLE_R + 0.008, 0.42, 44),
      carbonRingMat
    );
    thimbleCarbonBand.rotation.z = -Math.PI / 2;
    thimbleCarbonBand.position.x = THIMBLE_BEVEL_LEN + 1.46;
    thimbleFullGroup.add(thimbleCarbonBand);

    // 4. Polished Rear Thimble Cap
    const thimbleCap = new THREE.Mesh(
      new THREE.CylinderGeometry(THIMBLE_R * 0.88, THIMBLE_R, 0.28, 36),
      satinChromeMat
    );
    thimbleCap.rotation.z = -Math.PI / 2;
    thimbleCap.position.x = THIMBLE_BEVEL_LEN + 1.81;
    thimbleFullGroup.add(thimbleCap);

    // Cutaway Half-Thimble Shell (static back-half shell so section faces stay cleanly facing camera!)
    const thimbleCutawayGroup = new THREE.Group();
    thimbleCutawayGroup.visible = false;
    const thCutBevel = new THREE.Mesh(
      new THREE.CylinderGeometry(
        THIMBLE_R,
        SLEEVE_R + 0.015,
        THIMBLE_BEVEL_LEN,
        36,
        1,
        true,
        Math.PI / 2,
        Math.PI
      ),
      satinChromeMat
    );
    const thCutBody = new THREE.Mesh(
      new THREE.CylinderGeometry(
        THIMBLE_R,
        THIMBLE_R,
        THIMBLE_BODY_LEN,
        36,
        1,
        true,
        Math.PI / 2,
        Math.PI
      ),
      knurlMat
    );
    thCutBody.position.y = THIMBLE_BEVEL_LEN / 2 + THIMBLE_BODY_LEN / 2;

    const thCutCylWrap = new THREE.Group();
    thCutCylWrap.rotation.z = -Math.PI / 2;
    thCutCylWrap.position.x = THIMBLE_BEVEL_LEN / 2;
    thCutCylWrap.add(thCutBevel, thCutBody);

    // Crimson cutaway cross-section walls on Thimble
    const thWallH = 0.14;
    const thCutTop = new THREE.Mesh(
      new THREE.PlaneGeometry(THIMBLE_BEVEL_LEN + THIMBLE_BODY_LEN, thWallH),
      crimsonCutMat
    );
    thCutTop.position.set((THIMBLE_BEVEL_LEN + THIMBLE_BODY_LEN) / 2, THIMBLE_R - thWallH / 2, 0);
    const thCutBot = new THREE.Mesh(
      new THREE.PlaneGeometry(THIMBLE_BEVEL_LEN + THIMBLE_BODY_LEN, thWallH),
      crimsonCutMat
    );
    thCutBot.position.set((THIMBLE_BEVEL_LEN + THIMBLE_BODY_LEN) / 2, -(THIMBLE_R - thWallH / 2), 0);

    thimbleCutawayGroup.add(thCutCylWrap, thCutTop, thCutBot);
    thimbleGroup.add(thimbleCutawayGroup);

    // 5. Ratchet Stop Assembly at Rear of Thimble
    const ratchetNeck = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.24, 0.22, 24),
      satinChromeMat
    );
    ratchetNeck.rotation.z = -Math.PI / 2;
    ratchetNeck.position.x = THIMBLE_BEVEL_LEN + THIMBLE_BODY_LEN + 0.08;

    const ratchetKnob = new THREE.Mesh(
      new THREE.CylinderGeometry(RATCHET_R, RATCHET_R, RATCHET_LEN, 32),
      knurlMat
    );
    ratchetKnob.rotation.z = -Math.PI / 2;
    ratchetKnob.position.x = THIMBLE_BEVEL_LEN + THIMBLE_BODY_LEN + 0.18 + RATCHET_LEN / 2;
    thimbleRotateGroup.add(ratchetNeck, ratchetKnob);

    // Dynamic 3D Test Object Container
    const objectGroup = new THREE.Group();
    instrumentRoot.add(objectGroup);

    const disposeObjectGroup = () => {
      while (objectGroup.children.length > 0) {
        const child = objectGroup.children[0];
        objectGroup.remove(child);
        child.traverse((node) => {
          if (node instanceof THREE.Mesh) {
            node.geometry.dispose();
            if (Array.isArray(node.material)) {
              node.material.forEach((m) => m.dispose());
            } else {
              node.material.dispose();
            }
          }
        });
      }
    };

    /* ====================================================================== */
    /* H. RAYCASTER FOR DIRECT CLICK-TO-LOCK ON 3D LOCK LEVER                 */
    /* ====================================================================== */
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let pointerDownPos: { x: number; y: number } | null = null;

    const hitTestLockLever = (clientX: number, clientY: number): boolean => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return false;
      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      return raycaster.intersectObject(lockHitMesh, false).length > 0;
    };

    const handlePointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const handlePointerMove = (e: PointerEvent) => {
      const hit = hitTestLockLever(e.clientX, e.clientY);
      if (hit !== lockHoverRef.current) {
        lockHoverRef.current = hit;
        setLockHovered(hit);
        canvas.style.cursor = hit ? 'pointer' : 'grab';
        updateLockLeverAppearance();
        requestRender();
      }
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (!pointerDownPos) return;
      const dist = Math.hypot(
        e.clientX - pointerDownPos.x,
        e.clientY - pointerDownPos.y
      );
      pointerDownPos = null;
      if (dist <= 6 && hitTestLockLever(e.clientX, e.clientY)) {
        onToggleLockRef.current();
      }
    };

    const handlePointerLeave = () => {
      pointerDownPos = null;
      if (lockHoverRef.current) {
        lockHoverRef.current = false;
        setLockHovered(false);
        canvas.style.cursor = 'grab';
        updateLockLeverAppearance();
        requestRender();
      }
    };

    canvas.addEventListener('pointerdown', handlePointerDown);
    canvas.addEventListener('pointermove', handlePointerMove);
    canvas.addEventListener('pointerup', handlePointerUp);
    canvas.addEventListener('pointerleave', handlePointerLeave);

    /* ====================================================================== */
    /* I. SYNC INSTRUMENT GEOMETRY, CUTAWAY, SCALES & CAMERA PRESETS          */
    /* ====================================================================== */
    const desiredCamPos = new THREE.Vector3().copy(camera.position);
    const desiredTarget = new THREE.Vector3().copy(controls.target);
    let transitioning = false;
    let rafId = 0;
    let lastTime = performance.now();
    let lastSleeveSig = `${isRevInit}|${readingRef.current.screwType}`;
    let lastThimbleDivs = readingRef.current.thimbleDivisions;
    const tempVec = new THREE.Vector3();

    const afterDraw = () => {
      if (!isSoftwareGl) return;
      if (gl instanceof WebGL2RenderingContext) {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        if (sync) {
          gl.flush();
          gl.deleteSync(sync);
        }
      } else {
        gl.flush();
      }
    };

    const updateLockLeverAppearance = () => {
      const locked = isLockedRef.current;
      const hovered = lockHoverRef.current;
      lockLeverPivot.rotation.z = locked ? 0.92 : 0;
      if (locked) {
        lockLeverMat.color.set(0xd99b26);
        lockLeverMat.emissive.set(hovered ? 0xb45309 : 0x78350f);
        lockLeverMat.emissiveIntensity = hovered ? 0.38 : 0.2;
      } else if (hovered) {
        lockLeverMat.color.set(0x60a5fa);
        lockLeverMat.emissive.set(0x0284c7);
        lockLeverMat.emissiveIntensity = 0.32;
      } else {
        lockLeverMat.color.set(0x8a99ad);
        lockLeverMat.emissive.set(0x000000);
        lockLeverMat.emissiveIntensity = 0;
      }
    };

    const getThimbleEdgeLocalX = (r: MicrometerDetailedReading) => {
      const isRev = r.instrumentType === 'depth' || r.instrumentType === 'inside';
      return isRev
        ? SLEEVE_REV_0_X - r.observedScrewMm * MM
        : SLEEVE_ZERO_OUT_X + r.observedScrewMm * MM;
    };

    const projectOverlays = () => {
      const r = readingRef.current;
      const isCutaway = presetRef.current === 'cutaway';

      // Project Lock Lever Callout when locked or hovered
      if (isLockedRef.current || lockHoverRef.current) {
        lockLeverPivot.getWorldPosition(tempVec);
        tempVec.y += 0.45;
        tempVec.project(camera);
        const xPct = (tempVec.x * 0.5 + 0.5) * 100;
        const yPct = (-tempVec.y * 0.5 + 0.5) * 100;
        const visible =
          tempVec.z >= -1 &&
          tempVec.z <= 1 &&
          xPct >= 4 &&
          xPct <= 96 &&
          yPct >= 6 &&
          yPct <= 92;
        setLockCallout({ xPct, yPct, visible });
      } else {
        setLockCallout((prev) => (prev.visible ? { ...prev, visible: false } : prev));
      }

      if (presetRef.current !== 'labels') {
        setProjectedLabels([]);
        return;
      }

      const thX = getThimbleEdgeLocalX(r);
      const localAnchors: {
        id: string;
        label: string;
        local: [number, number, number];
        dxPct: number;
        dyPct: number;
      }[] =
        r.instrumentType === 'depth'
          ? [
              { id: 'base', label: 'Landasan Datar (Base)', local: [-0.15, 1.35, 0.25], dxPct: 12, dyPct: 2 },
              { id: 'rod', label: 'Batang Ukur Kedalaman', local: [-0.95, 0, 0.15], dxPct: -14, dyPct: 4 },
              { id: 'lock', label: 'Tuas Pengunci (Klik)', local: [0.22, -0.5, 0.45], dxPct: 14, dyPct: -4 },
              { id: 'sleeve', label: 'Selubung Skala Terbalik', local: [1.55, 0.35, 0.45], dxPct: 14, dyPct: -6 },
              { id: 'thimble', label: 'Thimble + Carbon Band', local: [thX + 1.2, 0.45, 0.5], dxPct: 14, dyPct: -8 },
              { id: 'ratchet', label: 'Ratchet Stop', local: [thX + 3.0, 0, 0.3], dxPct: 14, dyPct: -6 },
            ]
          : r.instrumentType === 'inside'
          ? [
              { id: 'jaws', label: 'Rahang Dalam Karbida (5–30 mm)', local: [-0.65, 1.1, 0.2], dxPct: -6, dyPct: -12 },
              { id: 'spindle', label: 'Poros Geser Internal', local: [-1.1, -0.1, 0.2], dxPct: -10, dyPct: 14 },
              { id: 'lock', label: 'Tuas Pengunci (Klik)', local: [0.2, -0.65, 0.4], dxPct: -2, dyPct: 14 },
              { id: 'sleeve', label: 'Selubung Skala Terbalik', local: [1.45, 0.45, 0.45], dxPct: 4, dyPct: -14 },
              { id: 'thimble', label: 'Thimble + Skala Putar', local: [thX + 1.15, 0.52, 0.5], dxPct: 6, dyPct: -12 },
              { id: 'ratchet', label: 'Ratchet Stop', local: [thX + 3.0, 0, 0.3], dxPct: 6, dyPct: 12 },
            ]
          : [
              { id: 'frame', label: 'Rangka C + Carbon Insulator', local: [-1.45, -2.3, 0.35], dxPct: -10, dyPct: 4 },
              { id: 'anvil', label: 'Landasan (Anvil)', local: [-2.35, 0.25, 0.25], dxPct: -6, dyPct: -14 },
              { id: 'spindle', label: 'Poros Geser (Spindle)', local: [-1.15, 0.22, 0.25], dxPct: -2, dyPct: -14 },
              { id: 'lock', label: 'Tuas Pengunci (Klik)', local: [0.2, -0.68, 0.42], dxPct: 4, dyPct: 14 },
              { id: 'sleeve', label: isCutaway ? 'Ulir Internal' : 'Selubung Skala Utama', local: [1.35, 0.42, 0.45], dxPct: 2, dyPct: -15 },
              { id: 'thimble', label: 'Thimble + Carbon Band', local: [thX + 1.25, 0.55, 0.52], dxPct: 8, dyPct: -12 },
              { id: 'ratchet', label: 'Ratchet Stop', local: [thX + 3.05, 0, 0.35], dxPct: 6, dyPct: 12 },
            ];

      instrumentRoot.updateMatrixWorld(true);
      const next: ProjectedLabel[] = localAnchors.map((item) => {
        tempVec.set(item.local[0], item.local[1], item.local[2]);
        instrumentRoot.localToWorld(tempVec);
        tempVec.project(camera);
        const anchorX = (tempVec.x * 0.5 + 0.5) * 100;
        const anchorY = (-tempVec.y * 0.5 + 0.5) * 100;
        const visible =
          tempVec.z >= -1 &&
          tempVec.z <= 1 &&
          anchorX >= 2 &&
          anchorX <= 98 &&
          anchorY >= 4 &&
          anchorY <= 94;
        return {
          id: item.id,
          label: item.label,
          anchorX,
          anchorY,
          boxX: Math.max(10, Math.min(86, anchorX + item.dxPct)),
          boxY: Math.max(10, Math.min(86, anchorY + item.dyPct)),
          visible,
        };
      });
      setProjectedLabels(next);
    };

    const syncInstrumentAndScales = () => {
      const r = readingRef.current;
      const isCutaway = presetRef.current === 'cutaway';
      const isRev = r.instrumentType === 'depth' || r.instrumentType === 'inside';

      // Show only active instrument geometry
      outsideAssembly.visible = r.instrumentType === 'outside';
      depthAssembly.visible = r.instrumentType === 'depth';
      insideAssembly.visible = r.instrumentType === 'inside';

      // Depth micrometer stands vertically in 3D (matching MechSimulator reference) unless in Cutaway/Reading/Parallax close-up!
      const standVertical =
        r.instrumentType === 'depth' &&
        (presetRef.current === 'whole' || presetRef.current === 'labels');
      instrumentRoot.rotation.z = standVertical ? Math.PI / 2 : 0;

      // Update moving parts per instrument
      const gapWorld = r.screwTravelMm * MM;
      outsideSpindle.position.set(ANVIL_FACE_X + gapWorld + 2.35 / 2, 0, 0);

      const depthExt = Math.max(0.18, r.screwTravelMm * MM);
      depthRod.position.set(-0.35 - depthExt + 2.5 / 2, 0, 0);

      const boreWorld = (5.0 + r.screwTravelMm) * MM;
      movingInsideJawGroup.position.set(-0.35 - boreWorld, 0, 0);

      // Update Sleeve & Thimble Cutaway visibility
      sleeveFullWrapper.visible = !isCutaway;
      sleeveCutawayGroup.visible = isCutaway;
      thimbleFullGroup.visible = !isCutaway;
      thimbleCutawayGroup.visible = isCutaway;
      internalScrew.visible = isCutaway;

      // Position & Rotate Thimble + Internal Helical Screw
      const thimbleEdgeX = getThimbleEdgeLocalX(r);
      thimbleGroup.position.x = thimbleEdgeX;

      // Rotate circular scale around X so csrIndex sits cleanly at front datum line (+Z)!
      const fracRev = r.csrIndex / r.thimbleDivisions;
      const totalRotRad = (r.observedScrewMm / r.pitchMm) * Math.PI * 2;
      // Rotate thimbleRotateGroup around X so tick csrIndex aligns with horizontal datum
      thimbleRotateGroup.rotation.x = -fracRev * Math.PI * 2;

      // Rotate and translate internal helical precision screw inside sleeve/thimble cutaway
      internalScrew.position.set(thimbleEdgeX - 0.15, 0, 0);
      internalScrew.rotation.x = -totalRotRad;

      updateLockLeverAppearance();

      // Rebuild sleeve scale texture if instrument reverse mode or screw type changed
      const sleeveSig = `${isRev}|${r.screwType}`;
      if (lastSleeveSig !== sleeveSig) {
        const nextTex = createSleeveScaleTexture(isRev, r.screwType, maxAniso);
        sleeveScaleMat.map = nextTex;
        sleeveScaleMat.needsUpdate = true;
        sleeveScaleTex.dispose();
        sleeveScaleTex = nextTex;
        lastSleeveSig = sleeveSig;
      }

      // Rebuild thimble scale texture if divisions changed (50 vs 100)
      if (lastThimbleDivs !== r.thimbleDivisions) {
        const nextTTex = createThimbleScaleTexture(r.thimbleDivisions, maxAniso);
        thimbleScaleMat.map = nextTTex;
        thimbleScaleMat.needsUpdate = true;
        thimbleScaleTex.dispose();
        thimbleScaleTex = nextTTex;
        lastThimbleDivs = r.thimbleDivisions;
      }
    };

    const syncObject = () => {
      disposeObjectGroup();
      const obj = activeObjectRef.current;
      if (obj && obj.instrumentType === readingRef.current.instrumentType) {
        const built = build3DMicrometerObject(
          obj,
          readingRef.current.screwTravelMm,
          ANVIL_FACE_X
        );
        objectGroup.add(built);
      }
    };

    const computePresetPose = (preset: MicrometerCameraPreset) => {
      const r = readingRef.current;
      const thX = getThimbleEdgeLocalX(r);

      if (preset === 'reading') {
        desiredTarget.set(thX - 0.18, 0, 0.35);
        desiredCamPos.set(thX - 0.12, 0.08, 3.05);
      } else if (preset === 'cutaway') {
        desiredTarget.set(thX - 0.15, 0, 0);
        desiredCamPos.set(thX + 0.35, 0.65, 4.15);
      } else if (preset === 'parallax') {
        const rad = (parallaxRef.current * Math.PI) / 180;
        const dist = 2.75;
        desiredTarget.set(thX - 0.05, 0, 0.36);
        // Vertical angle tilt above/below datum line demonstrates authentic micrometer bevel parallax!
        desiredCamPos.set(
          thX + 0.05,
          Math.sin(rad) * dist,
          0.36 + Math.cos(rad) * dist
        );
      } else if (preset === 'labels') {
        if (r.instrumentType === 'depth') {
          desiredTarget.set(0, 1.35, 0);
          desiredCamPos.set(1.2, 1.9, 9.6);
        } else {
          desiredTarget.set(0.85, -0.45, 0);
          desiredCamPos.set(0.55, 0.8, 10.6);
        }
      } else {
        // whole
        if (r.instrumentType === 'depth') {
          desiredTarget.set(0, 1.25, 0);
          desiredCamPos.set(1.4, 2.2, 8.8);
        } else if (r.instrumentType === 'inside') {
          desiredTarget.set(1.15, 0.25, 0);
          desiredCamPos.set(1.3, 0.7, 9.2);
        } else {
          desiredTarget.set(0.85, -0.55, 0);
          desiredCamPos.set(1.05, 0.35, 9.8);
        }
      }
    };

    const applyCameraPreset = (preset: MicrometerCameraPreset, instant = false) => {
      computePresetPose(preset);
      if (instant || isSoftwareGl) {
        camera.position.copy(desiredCamPos);
        controls.target.copy(desiredTarget);
        controls.update();
        transitioning = false;
      } else {
        transitioning = true;
      }
      requestRender();
    };

    const renderFrame = (now: number) => {
      rafId = 0;
      const dt = Math.min((now - lastTime) / 1000, 0.1);
      lastTime = now;

      let needsAnother = false;

      if (transitioning) {
        camera.position.x = THREE.MathUtils.damp(camera.position.x, desiredCamPos.x, 7.5, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, desiredCamPos.y, 7.5, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, desiredCamPos.z, 7.5, dt);
        controls.target.x = THREE.MathUtils.damp(controls.target.x, desiredTarget.x, 7.5, dt);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, desiredTarget.y, 7.5, dt);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, desiredTarget.z, 7.5, dt);

        if (
          camera.position.distanceTo(desiredCamPos) < 0.015 &&
          controls.target.distanceTo(desiredTarget) < 0.015
        ) {
          camera.position.copy(desiredCamPos);
          controls.target.copy(desiredTarget);
          transitioning = false;
        } else {
          needsAnother = true;
        }
      }

      if (controls.update() && !isSoftwareGl) {
        needsAnother = true;
      }

      renderer.render(scene, camera);
      afterDraw();
      projectOverlays();

      if (needsAnother) {
        requestRender();
      }
    };

    const requestRender = () => {
      if (rafId !== 0) return;
      rafId = requestAnimationFrame(renderFrame);
    };

    controls.addEventListener('start', () => {
      transitioning = false;
    });
    controls.addEventListener('change', () => {
      requestRender();
    });

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(300, Math.floor(entry.contentRect.width));
        const h = Math.max(260, Math.floor(entry.contentRect.height));
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h, false);
        requestRender();
      }
    });
    resizeObserver.observe(container);

    syncInstrumentAndScales();
    syncObject();
    applyCameraPreset(presetRef.current, true);

    sceneApiRef.current = {
      syncInstrumentAndScales,
      syncObject,
      applyCameraPreset,
      requestRender,
    };

    return () => {
      sceneApiRef.current = null;
      if (rafId) cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      controls.dispose();
      canvas.removeEventListener('webglcontextlost', handleContextLost);
      canvas.removeEventListener('webglcontextrestored', handleContextRestored);
      canvas.removeEventListener('pointerdown', handlePointerDown);
      canvas.removeEventListener('pointermove', handlePointerMove);
      canvas.removeEventListener('pointerup', handlePointerUp);
      canvas.removeEventListener('pointerleave', handlePointerLeave);

      disposeObjectGroup();
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material.dispose();
          }
        }
      });
      steelMap.dispose();
      steelBump.dispose();
      steelRough.dispose();
      frameMap.dispose();
      frameBump.dispose();
      frameRough.dispose();
      carbonPlateTex.map.dispose();
      carbonPlateTex.bumpMap.dispose();
      carbonPlateTex.roughnessMap.dispose();
      carbonPlateTex.emissiveMap.dispose();
      carbonRingTex.map.dispose();
      carbonRingTex.bumpMap.dispose();
      carbonRingTex.roughnessMap.dispose();
      carbonRingTex.emissiveMap.dispose();
      threadMap.dispose();
      threadBump.dispose();
      knurlMap.dispose();
      knurlBump.dispose();
      knurlRough.dispose();
      sleeveScaleTex.dispose();
      thimbleScaleTex.dispose();
      envRT.dispose();
      pmrem.dispose();
      renderer.dispose();
    };
  }, []);

  useEffect(() => {
    const api = sceneApiRef.current;
    if (!api) return;
    api.syncInstrumentAndScales();
    api.syncObject();
    if (
      cameraPreset === 'reading' ||
      cameraPreset === 'cutaway' ||
      cameraPreset === 'parallax'
    ) {
      api.applyCameraPreset(cameraPreset, cameraPreset === 'parallax');
    } else {
      api.requestRender();
    }
  }, [
    reading.instrumentType,
    reading.screwType,
    reading.screwTravelMm,
    reading.observedScrewMm,
    reading.csrIndex,
    reading.thimbleDivisions,
    reading.zeroErrorMm,
    isLocked,
    activeObject,
    parallaxAngleDeg,
    cameraPreset,
  ]);

  useEffect(() => {
    const api = sceneApiRef.current;
    if (!api) return;
    api.syncInstrumentAndScales();
    api.applyCameraPreset(cameraPreset, false);
    if (cameraPreset !== 'labels') {
      setProjectedLabels([]);
    }
  }, [cameraPreset, reading.instrumentType]);

  const cameraButtons: { id: MicrometerCameraPreset; label: string }[] = [
    { id: 'reading', label: 'Reading' },
    { id: 'whole', label: 'Whole' },
    { id: 'cutaway', label: 'Cutaway' },
    { id: 'parallax', label: 'Parallax' },
    { id: 'labels', label: 'Labels' },
  ];

  const instrBadgeLabel: Record<MicrometerInstrumentType, string> = {
    outside: 'Luar',
    depth: 'Kedalaman',
    inside: 'Dalam',
  };

  return (
    <div className="relative w-full h-[360px] sm:h-[420px] rounded-xl overflow-hidden bg-[#0B101B] border border-white/12 select-none">
      {/* WebGL Canvas Mount */}
      <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

      {/* Context-loss fallback */}
      {webglLost && (
        <div className="absolute inset-0 bg-[#0B101B] flex flex-col items-center justify-center p-6 text-center gap-3 z-30">
          <p className="text-sm font-semibold text-amber-200">
            Konteks WebGL 3D sementara terputus pada perangkat ini.
          </p>
          <p className="text-xs text-[#94A3B8] max-w-md">
            Gunakan mode 2D di kanan atas untuk melanjutkan simulasi Mikrometer Sekrup.
          </p>
        </div>
      )}

      {/* Top-Left Live Reading Chip */}
      {!hideReadingBadge && (
        <div className="absolute top-3 left-3 z-20 px-3 py-1.5 rounded-lg bg-[#090F1E]/95 border border-white/20 text-xs font-mono font-bold text-[#F4F1EA] tabular-nums shadow-lg pointer-events-none">
          {instrBadgeLabel[reading.instrumentType]} · {formatMicroId(reading.correctedMm, 2)} mm
        </div>
      )}

      {/* Projected Direct Click-to-Lock Callout over 3D Lock Lever */}
      {lockCallout.visible && (isLocked || lockHovered) && (
        <button
          type="button"
          onClick={onToggleLock}
          style={{
            left: `${lockCallout.xPct}%`,
            top: `${lockCallout.yPct}%`,
            transform: 'translate(-50%, -100%)',
          }}
          className={`absolute z-20 px-2.5 py-1 rounded-md border text-[11px] font-mono font-bold whitespace-nowrap shadow-lg flex items-center gap-1.5 cursor-pointer ${
            isLocked
              ? 'bg-[#090F1E]/95 border-amber-400/80 text-amber-200 hover:bg-amber-500/25'
              : 'bg-[#090F1E]/95 border-sky-400/80 text-sky-200 pointer-events-none'
          }`}
        >
          <Lock className="w-3 h-3 shrink-0" />
          <span>{isLocked ? 'Klik tuas untuk buka' : 'Klik tuas untuk kunci'}</span>
        </button>
      )}

      {/* Top-Right FRONT Camera Reset */}
      <div className="absolute top-3 right-3 z-20">
        <button
          type="button"
          onClick={() => {
            onChangeCameraPreset('whole');
            sceneApiRef.current?.applyCameraPreset('whole', false);
          }}
          title="Reset Kamera 3D ke Depan"
          className="px-2.5 py-1.5 rounded-lg bg-[#11192E]/95 border border-white/18 text-[11px] font-mono font-bold text-[#CBD5E1] hover:text-white hover:border-sky-400/65 flex items-center gap-1.5 cursor-pointer"
        >
          <Home className="w-3.5 h-3.5 text-sky-300" />
          <span>FRONT</span>
        </button>
      </div>

      {/* Projected 3D Labels Overlay */}
      {cameraPreset === 'labels' && projectedLabels.length > 0 && (
        <div className="absolute inset-0 pointer-events-none z-10 overflow-hidden">
          <svg
            className="w-full h-full absolute inset-0"
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
          >
            {projectedLabels.map(
              (item) =>
                item.visible && (
                  <g key={`mline-${item.id}`}>
                    <line
                      x1={item.anchorX}
                      y1={item.anchorY}
                      x2={item.boxX}
                      y2={item.boxY}
                      stroke="#E2E8F0"
                      strokeOpacity="0.82"
                      strokeWidth="0.22"
                    />
                    <circle cx={item.anchorX} cy={item.anchorY} r="0.45" fill="#F8FAFC" />
                  </g>
                )
            )}
          </svg>
          {projectedLabels.map(
            (item) =>
              item.visible && (
                <div
                  key={item.id}
                  style={{
                    left: `${item.boxX}%`,
                    top: `${item.boxY}%`,
                    transform: 'translate(-50%, -50%)',
                  }}
                  className="absolute px-2 py-0.5 rounded-md bg-[#0B1120]/95 border border-white/35 text-[10px] sm:text-[11px] font-semibold text-[#F4F1EA] whitespace-nowrap shadow-md"
                >
                  {item.label}
                </div>
              )
          )}
        </div>
      )}

      {/* Cutaway Mode Info Banner */}
      {cameraPreset === 'cutaway' && (
        <div className="absolute bottom-14 left-1/2 -translate-x-1/2 z-20 max-w-[92%] px-3.5 py-1.5 rounded-lg bg-[#090F1E]/95 border border-rose-500/60 text-[11px] font-mono text-[#F4F1EA] whitespace-nowrap overflow-x-auto shadow-lg">
          <strong className="text-rose-300">Potongan Cutaway 3D:</strong>{' '}
          Geser slider untuk melihat ulir sekrup presisi internal berputar 1 putaran ={' '}
          <strong className="text-amber-300">{formatMicroId(reading.pitchMm, 1)} mm</strong>
        </div>
      )}

      {/* Parallax Mode Live Diagnostic Banner */}
      {cameraPreset === 'parallax' && (
        <div className="absolute bottom-14 left-1/2 -translate-x-1/2 z-20 max-w-[92%] px-3.5 py-1.5 rounded-lg bg-[#090F1E]/95 border border-amber-400/55 text-[11px] font-mono text-[#F4F1EA] tabular-nums whitespace-nowrap overflow-x-auto shadow-lg">
          {parallaxAngleDeg === 0 ? (
            <span className="text-emerald-300">
              Mata sejajar garis datum (0°) · Tanpa galat paralaks · Terbaca tepat{' '}
              {formatMicroId(reading.totalObservedMm, 2)} mm
            </span>
          ) : (
            <span>
              Sudut mata{' '}
              <strong className="text-amber-300">
                {parallaxAngleDeg > 0 ? `+${parallaxAngleDeg}°` : `${parallaxAngleDeg}°`}
              </strong>{' '}
              · Terbaca semu{' '}
              <strong className="text-rose-300">
                {formatMicroId(reading.parallaxApparentMm, 2)} mm
              </strong>{' '}
              · Sejajar datum{' '}
              <strong className="text-emerald-300">
                {formatMicroId(reading.totalObservedMm, 2)} mm
              </strong>{' '}
              · meleset{' '}
              <strong className="text-amber-200">
                {Math.abs(reading.parallaxDivisionsOff)} strip
              </strong>
            </span>
          )}
        </div>
      )}

      {/* Bottom-Left 5-Preset Camera Bar + Parallax Eye-Angle Slider */}
      <div className="absolute bottom-3 left-3 z-20 flex flex-wrap items-center gap-1.5 max-w-[82%]">
        <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#090F1E]/95 border border-white/15">
          {cameraButtons.map((btn) => {
            const active = cameraPreset === btn.id;
            return (
              <button
                key={btn.id}
                type="button"
                onClick={() => onChangeCameraPreset(btn.id)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? btn.id === 'cutaway'
                      ? 'bg-rose-500 text-white font-bold'
                      : 'bg-sky-500 text-slate-950 font-bold'
                    : 'text-[#CBD5E1] hover:text-white hover:bg-white/10'
                }`}
              >
                {btn.label}
              </button>
            );
          })}
        </div>

        {cameraPreset === 'parallax' && (
          <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-lg bg-[#090F1E]/95 border border-amber-400/40">
            <span className="text-[10px] font-mono text-amber-200 whitespace-nowrap">
              Sudut Mata:
            </span>
            <input
              type="range"
              min={-25}
              max={25}
              step={1}
              value={parallaxAngleDeg}
              onChange={(e) => onChangeParallaxAngle(Number(e.target.value))}
              aria-label="Sudut pandang mata untuk simulasi kesalahan paralaks mikrometer"
              className="w-24 sm:w-28 accent-sky-400 cursor-pointer"
            />
            {parallaxAngleDeg !== 0 && (
              <button
                type="button"
                onClick={() => onChangeParallaxAngle(0)}
                title="Reset sudut mata ke 0°"
                className="text-sky-300 hover:text-white cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
