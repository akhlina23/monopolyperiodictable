import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Home, Lock, RotateCcw } from 'lucide-react';
import {
  VernierCameraPreset,
  VernierDetailedReading,
  VernierTestObject,
  VernierUnit,
  formatIdNumber,
  getVernierScaleConfig,
} from './vernierCaliperData';
import {
  createBrushedSteelTextures,
  createCarbonFiberTextures,
  createKnurlTextures,
} from './metrologyMaterials3D';

interface VernierCaliper3DViewportProps {
  reading: VernierDetailedReading;
  unit: VernierUnit;
  showCoincidence: boolean;
  isLocked: boolean;
  activeObject: VernierTestObject | null;
  cameraPreset: VernierCameraPreset;
  onChangeCameraPreset: (preset: VernierCameraPreset) => void;
  parallaxAngleDeg: number;
  onChangeParallaxAngle: (deg: number) => void;
  onToggleLock: () => void;
  hideReadingBadge?: boolean;
}

interface ProjectedLabel {
  id: string;
  label: string;
  anchorX: number; // 0..100 %
  anchorY: number; // 0..100 %
  boxX: number; // 0..100 %
  boxY: number; // 0..100 %
  visible: boolean;
}

interface ProjectedScrewCallout {
  xPct: number;
  yPct: number;
  visible: boolean;
}

/* -------------------------------------------------------------------------- */
/* 1:1 Proportions Matched Directly to VernierCaliper2DCanvas (5.8 px = 1 mm) */
/* -------------------------------------------------------------------------- */
const MM = 0.086; // World units per mm
const ORIGIN_X = -4.62; // 0 mm reference on main beam
const BEAM_LEFT_MM = 10.35; // 60 px / 5.8
const BEAM_RIGHT_MM = 117.95; // 684 px / 5.8
const BEAM_START_X = ORIGIN_X - BEAM_LEFT_MM * MM;
const BEAM_END_X = ORIGIN_X + BEAM_RIGHT_MM * MM;
const BEAM_LEN = BEAM_END_X - BEAM_START_X; // 128.3 mm * MM
const BEAM_CENTER_X = (BEAM_START_X + BEAM_END_X) / 2;
const BEAM_H = 7.6 * MM; // 44 px / 5.8
const BEAM_T = 2.6 * MM; // Realistic stainless steel thickness

const INSIDE_JAW_H = 13.8 * MM; // 80 px / 5.8 above beam
const OUTSIDE_JAW_H = 25.9 * MM; // 150 px / 5.8 below beam
const TOP_RAIL_H = 2.95 * MM; // 17 px / 5.8
const VERNIER_BODY_H = 5.9 * MM; // 34 px / 5.8

function getCarriageLayoutMm(vernierSpanMm: number): {
  leftOverhangMm: number;
  rightEndMm: number;
  widthMm: number;
} {
  // Exact 2D formula: vernierScaleWidthPx = max(82, vernierSpanMm * 5.8 + 22)
  const vernierScaleWidthMm = Math.max(82, vernierSpanMm * 5.8 + 22) / 5.8;
  const leftOverhangMm = 1.05; // 6 px / 5.8
  const rightEndMm = vernierScaleWidthMm + 3.1; // +18 px / 5.8
  return {
    leftOverhangMm,
    rightEndMm,
    widthMm: leftOverhangMm + rightEndMm,
  };
}

function createMainScaleTexture(unit: VernierUnit, maxAniso: number): THREE.CanvasTexture {
  const width = 2048;
  const height = 256;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0, '#cfd8e4');
  grad.addColorStop(0.24, '#bdc9d8');
  grad.addColorStop(0.65, '#9eacc0');
  grad.addColorStop(1, '#7c8ba0');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  for (let i = 0; i < 220; i++) {
    const y = (i / 220) * height;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.09)' : 'rgba(15,23,42,0.07)';
    ctx.fillRect(0, y, width, 1.2);
  }

  const worldToCanvasX = (wx: number) => ((wx - BEAM_START_X) / BEAM_LEN) * width;

  // Engraved main scale ticks 0..114 mm matching 2D exact layout
  for (let m = 0; m <= 114; m++) {
    const cx = worldToCanvasX(ORIGIN_X + m * MM);
    const isCm = m % 10 === 0;
    const isFive = m % 5 === 0 && !isCm;
    const tickH = isCm ? 96 : isFive ? 68 : 46;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = isCm ? 4.4 : isFive ? 3.2 : 2.1;
    ctx.beginPath();
    ctx.moveTo(cx, height - 4);
    ctx.lineTo(cx, height - 4 - tickH);
    ctx.stroke();

    if (isCm && m <= 100) {
      ctx.fillStyle = '#0f172a';
      ctx.font = '700 46px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText(unit === 'mm' ? `${m}` : `${m / 10}`, cx, height - 112);
    }
  }

  ctx.fillStyle = '#1e293b';
  ctx.font = '700 42px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillText(unit, width - 26, height * 0.42);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAniso);
  return tex;
}

function createVernierScaleTexture(
  reading: VernierDetailedReading,
  showCoincidence: boolean,
  maxAniso: number
): THREE.CanvasTexture {
  const layout = getCarriageLayoutMm(reading.vernierSpanMm);
  const width = 1024;
  const height = 256;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0, '#d6dfe9');
  grad.addColorStop(0.28, '#c2cedb');
  grad.addColorStop(0.75, '#a8b7c9');
  grad.addColorStop(1, '#8596ab');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  for (let i = 0; i < 160; i++) {
    const y = (i / 160) * height;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.06)';
    ctx.fillRect(0, y, width, 1.2);
  }

  // Exact mapping from mm offset relative to Vernier 0 onto the dynamic carriage width
  const plateStartMm = -layout.leftOverhangMm;
  const plateLenMm = layout.widthMm;
  const mmToCx = (mmOffset: number) => ((mmOffset - plateStartMm) / plateLenMm) * width;

  if (showCoincidence) {
    const cxAlign = mmToCx(reading.vsrIndex * reading.vernierStepMm);
    const glowHalf = reading.precisionMm === 0.02 ? 14 : 24;
    const glowGrad = ctx.createLinearGradient(
      cxAlign - glowHalf,
      0,
      cxAlign + glowHalf,
      0
    );
    glowGrad.addColorStop(0, 'rgba(250,204,21,0)');
    glowGrad.addColorStop(0.5, 'rgba(250,204,21,0.55)');
    glowGrad.addColorStop(1, 'rgba(250,204,21,0)');
    ctx.fillStyle = glowGrad;
    ctx.fillRect(cxAlign - glowHalf, 0, glowHalf * 2, 148);
  }

  // Draw Vernier graduation ticks matching 2D exact density
  for (let i = 0; i <= reading.divisions; i++) {
    const mmPos = i * reading.vernierStepMm;
    const cx = mmToCx(mmPos);
    const isZero = i === 0;
    const isMajor =
      reading.precisionMm === 0.02
        ? i % 5 === 0
        : reading.precisionMm === 0.05
        ? i % 2 === 0
        : true;
    const isAligned = showCoincidence && i === reading.vsrIndex;
    const tickH = isZero || i === reading.divisions ? 104 : isMajor ? 92 : 60;

    ctx.strokeStyle = isAligned ? '#d97706' : isZero ? '#0284c7' : '#0f172a';
    ctx.lineWidth = isAligned
      ? reading.precisionMm === 0.02
        ? 6.5
        : 9.5
      : isMajor
      ? reading.precisionMm === 0.02
        ? 3.8
        : 6.2
      : 2.5;
    ctx.beginPath();
    ctx.moveTo(cx, 0);
    ctx.lineTo(cx, tickH);
    ctx.stroke();

    if (isMajor) {
      const numeral =
        reading.precisionMm === 0.02
          ? (i / 5) % 10
          : reading.precisionMm === 0.05
          ? (i / 2) % 10
          : i % 10;
      ctx.fillStyle = isAligned ? '#b45309' : isZero ? '#0369a1' : '#0f172a';
      ctx.font =
        reading.precisionMm === 0.02
          ? '700 42px ui-monospace, SFMono-Regular, Menlo, monospace'
          : reading.precisionMm === 0.05
          ? '700 46px ui-monospace, SFMono-Regular, Menlo, monospace'
          : '700 50px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(String(numeral), cx, 112);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAniso);
  return tex;
}

function createExtrudedJaw(
  points: [number, number][],
  depth: number,
  bevelSize = 0.014
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  points.forEach(([x, y], idx) => {
    if (idx === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  });
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevelSize,
    bevelSize,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -depth / 2);
  return geo;
}

function build3DTestObject(
  obj: VernierTestObject,
  sizeMm: number
): THREE.Group {
  const group = new THREE.Group();
  const w = Math.max(0.2, sizeMm * MM);
  const baseColor = new THREE.Color(obj.colorHex);
  const accentColor = new THREE.Color(obj.accentHex);

  const mat = new THREE.MeshStandardMaterial({
    color: baseColor,
    metalness: 0.58,
    roughness: 0.3,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    metalness: 0.45,
    roughness: 0.42,
  });

  if (obj.zone === 'outside') {
    const centerX = ORIGIN_X + w / 2;
    const centerY = -BEAM_H / 2 - OUTSIDE_JAW_H * 0.54;
    if (obj.id === 'ball') {
      const mesh = new THREE.Mesh(
        new THREE.SphereGeometry(Math.min(w / 2, 0.85), 32, 24),
        mat
      );
      mesh.position.set(centerX, centerY, 0);
      group.add(mesh);
    } else if (obj.id === 'cylinder-v') {
      const mesh = new THREE.Mesh(
        new THREE.CylinderGeometry(w / 2, w / 2, 1.15, 32),
        mat
      );
      mesh.position.set(centerX, centerY, 0);
      group.add(mesh);
    } else if (obj.id === 'cylinder-h') {
      const mesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.32, w, 28),
        mat
      );
      mesh.rotation.z = Math.PI / 2;
      mesh.position.set(centerX, centerY, 0);
      group.add(mesh);
    } else if (obj.id === 'hex-nut') {
      const r = Math.min(w / 2, 0.72);
      const mesh = new THREE.Mesh(
        new THREE.CylinderGeometry(r, r, 0.55, 6),
        mat
      );
      mesh.rotation.x = Math.PI / 2;
      mesh.position.set(centerX, centerY, 0);
      const hole = new THREE.Mesh(
        new THREE.CylinderGeometry(r * 0.46, r * 0.46, 0.6, 20),
        accentMat
      );
      hole.rotation.x = Math.PI / 2;
      hole.position.set(centerX, centerY, 0);
      group.add(mesh, hole);
    } else if (obj.id === 'drill') {
      const shank = new THREE.Mesh(
        new THREE.CylinderGeometry(w / 2, w / 2, 1.35, 24),
        mat
      );
      shank.position.set(centerX, centerY, 0);
      const tip = new THREE.Mesh(
        new THREE.ConeGeometry(w / 2, 0.36, 24),
        accentMat
      );
      tip.rotation.x = Math.PI;
      tip.position.set(centerX, centerY - 0.85, 0);
      group.add(shank, tip);
    } else if (obj.id === 'plate') {
      const plate = new THREE.Mesh(new THREE.BoxGeometry(w, 1.3, 0.42), mat);
      plate.position.set(centerX, centerY, 0);
      group.add(plate);
    } else if (obj.id === 'cube') {
      const cube = new THREE.Mesh(
        new THREE.BoxGeometry(w, Math.min(1.25, w), Math.min(0.85, w)),
        mat
      );
      cube.position.set(centerX, centerY, 0);
      group.add(cube);
    } else {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(w, 0.68, 0.5), mat);
      bar.position.set(centerX, centerY, 0);
      group.add(bar);
    }
  } else if (obj.zone === 'inside') {
    const innerR = w / 2;
    const outerR = innerR + 0.24;
    const ringShape = new THREE.Shape();
    ringShape.absarc(0, 0, outerR, 0, Math.PI * 2, false);
    const holePath = new THREE.Path();
    holePath.absarc(0, 0, innerR, 0, Math.PI * 2, true);
    ringShape.holes.push(holePath);
    const geo = new THREE.ExtrudeGeometry(ringShape, {
      depth: 0.36,
      bevelEnabled: true,
      bevelSize: 0.015,
      bevelThickness: 0.015,
      bevelSegments: 2,
    });
    geo.translate(0, 0, -0.18);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(ORIGIN_X + w / 2, BEAM_H / 2 + INSIDE_JAW_H * 0.65, 0);
    group.add(mesh);
  } else {
    // Depth block sitting flush against right tail of the main beam
    const depthExt = Math.max(0.28, w);
    const blockLen = depthExt + 0.35;
    const topWall = new THREE.Mesh(
      new THREE.BoxGeometry(blockLen, 0.24, 0.64),
      mat
    );
    topWall.position.set(BEAM_END_X + blockLen / 2, 0.26, 0);

    const botWall = new THREE.Mesh(
      new THREE.BoxGeometry(blockLen, 0.24, 0.64),
      mat
    );
    botWall.position.set(BEAM_END_X + blockLen / 2, -0.26, 0);

    const endWall = new THREE.Mesh(
      new THREE.BoxGeometry(0.35, 0.76, 0.64),
      accentMat
    );
    endWall.position.set(BEAM_END_X + depthExt + 0.175, 0, 0);

    group.add(topWall, botWall, endWall);
  }

  return group;
}

export const VernierCaliper3DViewport: React.FC<VernierCaliper3DViewportProps> = ({
  reading,
  unit,
  showCoincidence,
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
  const [screwHovered, setScrewHovered] = useState(false);
  const [screwCallout, setScrewCallout] = useState<ProjectedScrewCallout>({
    xPct: 50,
    yPct: 30,
    visible: false,
  });

  const readingRef = useRef(reading);
  readingRef.current = reading;
  const unitRef = useRef(unit);
  unitRef.current = unit;
  const showCoincidenceRef = useRef(showCoincidence);
  showCoincidenceRef.current = showCoincidence;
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
  const screwHoverRef = useRef(false);

  const sceneApiRef = useRef<{
    syncSliderAndScales: () => void;
    syncObject: () => void;
    applyCameraPreset: (preset: VernierCameraPreset, instant?: boolean) => void;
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

    // 2. Scene, Studio Lighting, and RoomEnvironment IBL
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0B101B');

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;

    const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x0f172a, 0.62);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff7ed, 1.32);
    keyLight.position.set(4.5, 7, 8.6);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x93c5fd, 0.9);
    rimLight.position.set(-7.2, -3, 5.2);
    scene.add(rimLight);

    const fillLight = new THREE.DirectionalLight(0xcbd5e1, 0.42);
    fillLight.position.set(0.5, -5.5, 6.0);
    scene.add(fillLight);

    // 3. Camera & OrbitControls
    const camera = new THREE.PerspectiveCamera(32, width / height, 0.1, 80);
    camera.position.set(0.35, 0.35, 10.6);

    const controls = new OrbitControls(camera, canvas);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.minDistance = 1.4;
    controls.maxDistance = 22;
    controls.target.set(0.3, -0.35, 0);

    // 4. Composite Textured Metallic Brushed Stainless-Steel + Glossy Carbon-Fiber Vernier Caliper
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const {
      map: steelMap,
      bumpMap: steelBump,
      roughnessMap: steelRough,
    } = createBrushedSteelTextures(maxAniso);
    const carbonRailTex = createCarbonFiberTextures(5.2, 0.55, maxAniso);
    const carbonPlateTex = createCarbonFiberTextures(3.6, 1.6, maxAniso);
    const {
      map: knurlMap,
      bumpMap: knurlBump,
      roughnessMap: knurlRough,
    } = createKnurlTextures('diamond', 4.5, 2.0, maxAniso);

    const steelMat = new THREE.MeshStandardMaterial({
      color: 0xcad5e2,
      map: steelMap,
      bumpMap: steelBump,
      bumpScale: 0.028,
      roughnessMap: steelRough,
      metalness: 0.9,
      roughness: 0.36,
      envMapIntensity: 1.4,
    });
    const satinMat = new THREE.MeshStandardMaterial({
      color: 0xd5dfeb,
      map: steelMap,
      bumpMap: steelBump,
      bumpScale: 0.02,
      roughnessMap: steelRough,
      metalness: 0.86,
      roughness: 0.32,
      envMapIntensity: 1.35,
    });
    const carbonRailMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: carbonRailTex.map,
      bumpMap: carbonRailTex.bumpMap,
      bumpScale: 0.048,
      roughnessMap: carbonRailTex.roughnessMap,
      emissive: 0x7b91ad,
      emissiveMap: carbonRailTex.emissiveMap,
      emissiveIntensity: 0.45,
      metalness: 0.48,
      roughness: 0.34,
      clearcoat: 1.0,
      clearcoatRoughness: 0.1,
      envMapIntensity: 1.75,
    });
    const carbonPlateMat = new THREE.MeshPhysicalMaterial({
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
    const darkScrewMat = new THREE.MeshStandardMaterial({
      color: 0x1a2230,
      metalness: 0.86,
      roughness: 0.3,
      envMapIntensity: 1.3,
    });
    const knurlMat = new THREE.MeshStandardMaterial({
      color: 0xd4dfec,
      map: knurlMap,
      bumpMap: knurlBump,
      bumpScale: 0.062,
      roughnessMap: knurlRough,
      metalness: 0.88,
      roughness: 0.42,
      envMapIntensity: 1.38,
    });
    const lockScrewMat = knurlMat.clone();

    const caliperRoot = new THREE.Group();
    scene.add(caliperRoot);

    // 4a. Fixed Main Beam (exact 128.3 mm length × 7.6 mm height)
    const beamMesh = new THREE.Mesh(
      new THREE.BoxGeometry(BEAM_LEN, BEAM_H, BEAM_T),
      steelMat
    );
    beamMesh.position.set(BEAM_CENTER_X, 0, 0);
    caliperRoot.add(beamMesh);

    let mainScaleTex = createMainScaleTexture(unitRef.current, maxAniso);
    const mainScaleMat = new THREE.MeshStandardMaterial({
      map: mainScaleTex,
      bumpMap: steelBump,
      bumpScale: 0.008,
      metalness: 0.54,
      roughness: 0.34,
      envMapIntensity: 1.25,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    const mainScalePlane = new THREE.Mesh(
      new THREE.PlaneGeometry(BEAM_LEN - 0.03, BEAM_H - 0.03),
      mainScaleMat
    );
    mainScalePlane.position.set(BEAM_CENTER_X, 0, BEAM_T / 2 + 0.004);
    caliperRoot.add(mainScalePlane);

    // Glossy 2x2 Twill Carbon-Fiber Composite Spine Inlay along top edge of main beam (non-graduated)
    const beamSpineCarbon = new THREE.Mesh(
      new THREE.BoxGeometry(BEAM_LEN - 0.16, 0.032, BEAM_T * 0.66),
      carbonRailMat
    );
    beamSpineCarbon.position.set(BEAM_CENTER_X, BEAM_H / 2 + 0.01, 0);
    caliperRoot.add(beamSpineCarbon);

    // 4b. Fixed Outside Jaw (matching exact 2D curved taper + stepped measuring tip!)
    const fixedOutJawGeo = createExtrudedJaw(
      [
        [BEAM_START_X, -BEAM_H / 2 + 0.03],
        [ORIGIN_X, -BEAM_H / 2 + 0.03],
        [ORIGIN_X, -BEAM_H / 2 - OUTSIDE_JAW_H + 0.35],
        [ORIGIN_X - 0.06, -BEAM_H / 2 - OUTSIDE_JAW_H + 0.25],
        [ORIGIN_X, -BEAM_H / 2 - OUTSIDE_JAW_H],
        [ORIGIN_X - 2.75 * MM, -BEAM_H / 2 - OUTSIDE_JAW_H],
        [BEAM_START_X + 2.75 * MM, -BEAM_H / 2 - 13.8 * MM],
        [BEAM_START_X, -BEAM_H / 2 - 3.5 * MM],
      ],
      BEAM_T * 0.94
    );
    caliperRoot.add(new THREE.Mesh(fixedOutJawGeo, steelMat));

    // 4c. Fixed Inside Jaw (matching exact 2D upper knife-edge profile)
    const fixedInJawGeo = createExtrudedJaw(
      [
        [ORIGIN_X - 4.5 * MM, BEAM_H / 2 - 0.03],
        [ORIGIN_X, BEAM_H / 2 - 0.03],
        [ORIGIN_X, BEAM_H / 2 + 3.1 * MM],
        [ORIGIN_X - 3.3 * MM, BEAM_H / 2 + INSIDE_JAW_H],
        [ORIGIN_X - 4.5 * MM, BEAM_H / 2 + INSIDE_JAW_H],
      ],
      BEAM_T * 0.86
    );
    caliperRoot.add(new THREE.Mesh(fixedInJawGeo, steelMat));

    // 4d. Sliding Carriage Group (translates by trueValueMm * MM)
    const sliderGroup = new THREE.Group();
    caliperRoot.add(sliderGroup);

    // Unit-width (1.0) scalable meshes for carriage rails/plates so carriage width matches 2D dynamically!
    const topRail = new THREE.Mesh(
      new THREE.BoxGeometry(1, TOP_RAIL_H, BEAM_T + 0.11),
      satinMat
    );
    sliderGroup.add(topRail);

    // Glossy Woven Carbon-Fiber Inlay Strip inset along the Top Sliding Carriage Rail
    const topRailCarbonInlay = new THREE.Mesh(
      new THREE.BoxGeometry(1, TOP_RAIL_H * 0.58, BEAM_T + 0.132),
      carbonRailMat
    );
    sliderGroup.add(topRailCarbonInlay);

    const backBridge = new THREE.Mesh(
      new THREE.BoxGeometry(1, BEAM_H + TOP_RAIL_H + VERNIER_BODY_H - 0.06, 0.085),
      steelMat
    );
    sliderGroup.add(backBridge);

    // Rear Carbon-Fiber Reinforcement Backplate on Slider Bridge
    const backBridgeCarbon = new THREE.Mesh(
      new THREE.BoxGeometry(1, BEAM_H + 0.12, 0.028),
      carbonPlateMat
    );
    sliderGroup.add(backBridgeCarbon);

    const vernierBodyZ = BEAM_T / 2 + 0.068;
    const vernierBody = new THREE.Mesh(
      new THREE.BoxGeometry(1, VERNIER_BODY_H, 0.115),
      satinMat
    );
    sliderGroup.add(vernierBody);

    let vernierScaleTex = createVernierScaleTexture(
      readingRef.current,
      showCoincidenceRef.current,
      maxAniso
    );
    const vernierScaleMat = new THREE.MeshStandardMaterial({
      map: vernierScaleTex,
      bumpMap: steelBump,
      bumpScale: 0.008,
      metalness: 0.52,
      roughness: 0.34,
      envMapIntensity: 1.25,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    const vernierScalePlane = new THREE.Mesh(
      new THREE.PlaneGeometry(1, VERNIER_BODY_H - 0.015),
      vernierScaleMat
    );
    sliderGroup.add(vernierScalePlane);

    // Luminous Amber Coincidence Marker
    const coincidenceMat = new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0.94,
    });
    const coincidenceBar = new THREE.Mesh(
      new THREE.BoxGeometry(0.022, BEAM_H * 0.65 + VERNIER_BODY_H * 0.45, 0.018),
      coincidenceMat
    );
    coincidenceBar.position.set(ORIGIN_X, -BEAM_H / 2 + 0.08, vernierBodyZ + 0.068);
    sliderGroup.add(coincidenceBar);

    // Retainer screws (dynamically spaced along bottom vernier flange)
    const retainerScrews: THREE.Mesh[] = [0, 1].map(() => {
      const s = new THREE.Mesh(
        new THREE.CylinderGeometry(0.055, 0.055, 0.04, 16),
        darkScrewMat
      );
      s.rotation.x = Math.PI / 2;
      sliderGroup.add(s);
      return s;
    });

    // Sliding Outside Jaw (matching exact 2D profile)
    const slidingOutJawGeo = createExtrudedJaw(
      [
        [ORIGIN_X, -BEAM_H / 2 - 3.6 * MM],
        [ORIGIN_X + 9.3 * MM, -BEAM_H / 2 - 3.6 * MM],
        [ORIGIN_X + 7.6 * MM, -BEAM_H / 2 - 13.8 * MM],
        [ORIGIN_X + 2.75 * MM, -BEAM_H / 2 - OUTSIDE_JAW_H],
        [ORIGIN_X, -BEAM_H / 2 - OUTSIDE_JAW_H],
        [ORIGIN_X + 0.06, -BEAM_H / 2 - OUTSIDE_JAW_H + 0.25],
        [ORIGIN_X, -BEAM_H / 2 - OUTSIDE_JAW_H + 0.35],
      ],
      BEAM_T * 0.94
    );
    sliderGroup.add(new THREE.Mesh(slidingOutJawGeo, steelMat));

    // Sliding Inside Jaw (matching exact 2D knife-edge profile)
    const slidingInJawGeo = createExtrudedJaw(
      [
        [ORIGIN_X, BEAM_H / 2 - 0.03],
        [ORIGIN_X + 7.9 * MM, BEAM_H / 2 - 0.03],
        [ORIGIN_X + 7.9 * MM, BEAM_H / 2 + 2.4 * MM],
        [ORIGIN_X + 4.65 * MM, BEAM_H / 2 + 2.4 * MM],
        [ORIGIN_X + 4.65 * MM, BEAM_H / 2 + INSIDE_JAW_H],
        [ORIGIN_X + 3.45 * MM, BEAM_H / 2 + INSIDE_JAW_H],
        [ORIGIN_X, BEAM_H / 2 + 3.1 * MM],
      ],
      BEAM_T * 0.86
    );
    sliderGroup.add(new THREE.Mesh(slidingInJawGeo, steelMat));

    // Knurled Locking Screw on Top of Upper Rail (directly clickable via Raycaster!)
    const lockScrewGroup = new THREE.Group();
    const lockStem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.068, 0.068, 0.24, 16),
      satinMat
    );
    const lockCollarCarbon = new THREE.Mesh(
      new THREE.CylinderGeometry(0.145, 0.16, 0.065, 24),
      carbonPlateMat
    );
    lockCollarCarbon.position.y = -0.05;
    const lockKnob = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.24, 0.24, 28),
      lockScrewMat
    );
    lockKnob.position.y = 0.2;
    // Generous invisible hitbox cylinder so clicking the screw in 3D is effortless
    const lockHitMat = new THREE.MeshBasicMaterial({
      visible: false,
    });
    const lockHitMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.42, 0.62, 14),
      lockHitMat
    );
    lockHitMesh.position.y = 0.16;
    lockScrewGroup.add(lockStem, lockCollarCarbon, lockKnob, lockHitMesh);
    lockScrewGroup.position.set(
      ORIGIN_X + 7.6 * MM,
      BEAM_H / 2 + TOP_RAIL_H + 0.12,
      0.01
    );
    sliderGroup.add(lockScrewGroup);

    // Knurled Thumb Roller tucked under right edge of vernier carriage
    const thumbRoller = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.18, 0.16, 26),
      knurlMat
    );
    thumbRoller.rotation.x = Math.PI / 2;
    sliderGroup.add(thumbRoller);

    // Depth Rod protruding from right tail (scaled dynamically to match 2D tail length)
    const depthRod = new THREE.Mesh(
      new THREE.BoxGeometry(1, 1.65 * MM, 0.06),
      satinMat
    );
    caliperRoot.add(depthRod);

    // Dynamic 3D Test Object Container
    const objectGroup = new THREE.Group();
    caliperRoot.add(objectGroup);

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

    // 5. Raycaster for Direct Click-to-Lock on the 3D Locking Screw
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let pointerDownPos: { x: number; y: number } | null = null;

    const hitTestLockScrew = (clientX: number, clientY: number): boolean => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return false;
      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObject(lockHitMesh, false);
      return hits.length > 0;
    };

    const handleCanvasPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const handleCanvasPointerMove = (e: PointerEvent) => {
      const isHit = hitTestLockScrew(e.clientX, e.clientY);
      if (isHit !== screwHoverRef.current) {
        screwHoverRef.current = isHit;
        setScrewHovered(isHit);
        canvas.style.cursor = isHit ? 'pointer' : 'grab';
        updateLockScrewAppearance();
        requestRender();
      }
    };

    const handleCanvasPointerUp = (e: PointerEvent) => {
      if (!pointerDownPos) return;
      const dist = Math.hypot(
        e.clientX - pointerDownPos.x,
        e.clientY - pointerDownPos.y
      );
      pointerDownPos = null;
      if (dist <= 6 && hitTestLockScrew(e.clientX, e.clientY)) {
        onToggleLockRef.current();
      }
    };

    const handleCanvasPointerLeave = () => {
      pointerDownPos = null;
      if (screwHoverRef.current) {
        screwHoverRef.current = false;
        setScrewHovered(false);
        canvas.style.cursor = 'grab';
        updateLockScrewAppearance();
        requestRender();
      }
    };

    canvas.addEventListener('pointerdown', handleCanvasPointerDown);
    canvas.addEventListener('pointermove', handleCanvasPointerMove);
    canvas.addEventListener('pointerup', handleCanvasPointerUp);
    canvas.addEventListener('pointerleave', handleCanvasPointerLeave);

    // 6. Camera Transition + Coalesced On-Demand Render Loop
    const desiredCamPos = new THREE.Vector3().copy(camera.position);
    const desiredTarget = new THREE.Vector3().copy(controls.target);
    let transitioning = false;
    let rafId = 0;
    let lastTime = performance.now();
    let lastMainUnit: VernierUnit = unitRef.current;
    let lastVernierSig = '';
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

    const updateLockScrewAppearance = () => {
      const locked = isLockedRef.current;
      const hovered = screwHoverRef.current;
      lockScrewGroup.position.y = locked
        ? BEAM_H / 2 + TOP_RAIL_H + 0.04
        : BEAM_H / 2 + TOP_RAIL_H + 0.13;
      if (locked) {
        lockScrewMat.color.set(0xfbbf24);
        lockScrewMat.emissive.set(hovered ? 0xb45309 : 0x78350f);
        lockScrewMat.emissiveIntensity = hovered ? 0.55 : 0.25;
      } else if (hovered) {
        lockScrewMat.color.set(0x7dd3fc);
        lockScrewMat.emissive.set(0x0284c7);
        lockScrewMat.emissiveIntensity = 0.45;
      } else {
        lockScrewMat.color.set(0xcbd5e1);
        lockScrewMat.emissive.set(0x000000);
        lockScrewMat.emissiveIntensity = 0;
      }
    };

    const projectOverlays = () => {
      const r = readingRef.current;
      const sx = r.trueValueMm * MM;
      const layout = getCarriageLayoutMm(r.vernierSpanMm);

      // Always project lock screw callout position when locked or hovered
      if (isLockedRef.current || screwHoverRef.current) {
        tempVec.set(
          ORIGIN_X + sx + 7.6 * MM,
          BEAM_H / 2 + TOP_RAIL_H + 0.58,
          0.02
        );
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
        setScrewCallout({ xPct, yPct, visible });
      } else {
        setScrewCallout((prev) => (prev.visible ? { ...prev, visible: false } : prev));
      }

      if (presetRef.current !== 'labels') {
        setProjectedLabels([]);
        return;
      }

      const depthExt =
        activeObjectRef.current?.zone === 'depth'
          ? Math.max(0.35, r.trueValueMm * MM)
          : Math.min(11.4, 2.1 + r.trueValueMm * 0.28) * MM;

      const anchors: {
        id: string;
        label: string;
        world: [number, number, number];
        dxPct: number;
        dyPct: number;
      }[] = [
        {
          id: 'fixed-jaw',
          label: 'Rahang Tetap (Fixed jaw)',
          world: [ORIGIN_X - 0.3, -1.65, 0.12],
          dxPct: 9,
          dyPct: 2,
        },
        {
          id: 'inside-jaws',
          label: 'Rahang Dalam (Inside jaws)',
          world: [ORIGIN_X + sx + 0.28, BEAM_H / 2 + INSIDE_JAW_H * 0.78, 0.08],
          dxPct: 10,
          dyPct: -11,
        },
        {
          id: 'lock-screw',
          label: 'Sekrup Pengunci (Klik untuk kunci)',
          world: [ORIGIN_X + sx + 7.6 * MM, BEAM_H / 2 + TOP_RAIL_H + 0.36, 0.04],
          dxPct: 10,
          dyPct: -13,
        },
        {
          id: 'slider',
          label: 'Kereta Geser (Slider)',
          world: [
            ORIGIN_X + sx + (layout.rightEndMm - 1.5) * MM,
            BEAM_H / 2 + TOP_RAIL_H * 0.6,
            0.12,
          ],
          dxPct: 9,
          dyPct: -8,
        },
        {
          id: 'main-scale',
          label: 'Skala Utama (Main scale)',
          world: [ORIGIN_X + 86 * MM, 0.08, 0.12],
          dxPct: 8,
          dyPct: -11,
        },
        {
          id: 'vernier-scale',
          label: 'Skala Nonius (Vernier scale)',
          world: [
            ORIGIN_X + sx + layout.widthMm * 0.42 * MM,
            -BEAM_H / 2 - VERNIER_BODY_H * 0.5,
            0.22,
          ],
          dxPct: 8,
          dyPct: -4,
        },
        {
          id: 'sliding-jaw',
          label: 'Rahang Geser (Sliding jaw)',
          world: [ORIGIN_X + sx + 0.28, -1.85, 0.12],
          dxPct: 9,
          dyPct: 4,
        },
        {
          id: 'thumb-roller',
          label: 'Roda Ibu Jari (Thumb roller)',
          world: [
            ORIGIN_X + sx + (layout.rightEndMm - 3.1) * MM,
            -BEAM_H / 2 - VERNIER_BODY_H - 0.08,
            0.2,
          ],
          dxPct: 9,
          dyPct: 6,
        },
        {
          id: 'depth-rod',
          label: 'Tangkai Kedalaman (Depth rod)',
          world: [BEAM_END_X + depthExt * 0.65, 0, -0.08],
          dxPct: -8,
          dyPct: -10,
        },
      ];

      const next: ProjectedLabel[] = anchors.map((item) => {
        tempVec.set(item.world[0], item.world[1], item.world[2]);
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
        const boxX = Math.max(8, Math.min(86, anchorX + item.dxPct));
        const boxY = Math.max(10, Math.min(84, anchorY + item.dyPct));
        return {
          id: item.id,
          label: item.label,
          anchorX,
          anchorY,
          boxX,
          boxY,
          visible,
        };
      });
      setProjectedLabels(next);
    };

    const syncSliderAndScales = () => {
      const r = readingRef.current;
      const u = unitRef.current;
      const showC = showCoincidenceRef.current;
      const obj = activeObjectRef.current;

      // Exact 2D-matched dynamic slider carriage width (18.3 mm / 26.9 mm / 56.9 mm)
      const layout = getCarriageLayoutMm(r.vernierSpanMm);
      const carriageW = layout.widthMm * MM;
      const carriageStartX = ORIGIN_X - layout.leftOverhangMm * MM;
      const carriageCenterX = carriageStartX + carriageW / 2;

      sliderGroup.position.x = r.trueValueMm * MM;

      topRail.scale.x = carriageW;
      topRail.position.set(carriageCenterX, BEAM_H / 2 + TOP_RAIL_H / 2 - 0.015, 0.015);

      topRailCarbonInlay.scale.x = Math.max(0.25, carriageW - 0.18);
      topRailCarbonInlay.position.set(
        carriageCenterX,
        BEAM_H / 2 + TOP_RAIL_H / 2 - 0.012,
        0.016
      );

      backBridge.scale.x = carriageW;
      backBridge.position.set(
        carriageCenterX,
        (TOP_RAIL_H - VERNIER_BODY_H) / 2,
        -BEAM_T / 2 - 0.055
      );

      backBridgeCarbon.scale.x = Math.max(0.25, carriageW - 0.22);
      backBridgeCarbon.position.set(
        carriageCenterX,
        0,
        -BEAM_T / 2 - 0.105
      );

      vernierBody.scale.x = carriageW;
      vernierBody.position.set(
        carriageCenterX,
        -BEAM_H / 2 - VERNIER_BODY_H / 2 + 0.02,
        vernierBodyZ
      );

      vernierScalePlane.scale.x = Math.max(0.1, carriageW - 0.02);
      vernierScalePlane.position.set(
        carriageCenterX + r.zeroErrorMm * MM,
        -BEAM_H / 2 - VERNIER_BODY_H / 2 + 0.02,
        vernierBodyZ + 0.062
      );

      // Position retainer screws symmetrically inside dynamic carriage width
      retainerScrews[0].position.set(
        carriageStartX + Math.min(0.45, carriageW * 0.22),
        -BEAM_H / 2 - VERNIER_BODY_H + 0.14,
        vernierBodyZ + 0.065
      );
      retainerScrews[1].position.set(
        carriageStartX + carriageW - Math.min(0.65, carriageW * 0.26),
        -BEAM_H / 2 - VERNIER_BODY_H + 0.14,
        vernierBodyZ + 0.065
      );

      // Thumb roller sits at exact 2D offset from carriage right end & rotates proportionally
      thumbRoller.position.set(
        ORIGIN_X + (layout.rightEndMm - 3.1) * MM,
        -BEAM_H / 2 - VERNIER_BODY_H + 0.02,
        vernierBodyZ - 0.01
      );
      thumbRoller.rotation.y = -r.trueValueMm * 0.28;

      // Coincidence marker
      coincidenceBar.visible = showC;
      coincidenceBar.position.x =
        ORIGIN_X + (r.zeroErrorMm + r.vsrIndex * r.vernierStepMm) * MM;

      // Depth rod length matched 1:1 to 2D protrusion (or full depth when measuring depth object)
      const depthExt =
        obj?.zone === 'depth'
          ? Math.max(0.28, r.trueValueMm * MM)
          : Math.min(11.4, 2.1 + r.trueValueMm * 0.28) * MM;
      depthRod.scale.x = depthExt + 0.35;
      depthRod.position.set(
        BEAM_END_X + (depthExt - 0.35) / 2,
        0,
        -BEAM_T / 2 + 0.04
      );

      updateLockScrewAppearance();

      if (lastMainUnit !== u) {
        const nextTex = createMainScaleTexture(u, maxAniso);
        mainScaleMat.map = nextTex;
        mainScaleMat.needsUpdate = true;
        mainScaleTex.dispose();
        mainScaleTex = nextTex;
        lastMainUnit = u;
      }

      const sig = `${r.precisionMm}|${showC}|${r.vsrIndex}`;
      if (lastVernierSig !== sig) {
        const nextVTex = createVernierScaleTexture(r, showC, maxAniso);
        vernierScaleMat.map = nextVTex;
        vernierScaleMat.needsUpdate = true;
        vernierScaleTex.dispose();
        vernierScaleTex = nextVTex;
        lastVernierSig = sig;
      }
    };

    const syncObject = () => {
      disposeObjectGroup();
      const obj = activeObjectRef.current;
      if (obj) {
        const built = build3DTestObject(obj, readingRef.current.trueValueMm);
        objectGroup.add(built);
      }
    };

    const computePresetPose = (preset: VernierCameraPreset) => {
      const r = readingRef.current;
      const obj = activeObjectRef.current;
      const sx = r.trueValueMm * MM;

      if (preset === 'reading') {
        const focusX =
          ORIGIN_X +
          (r.observedMm + Math.min(r.vernierSpanMm * 0.5, 16)) * MM;
        const zoomZ = r.precisionMm === 0.02 ? 3.8 : r.precisionMm === 0.05 ? 2.85 : 2.35;
        desiredTarget.set(focusX, -0.22, 0.14);
        desiredCamPos.set(focusX, -0.22, zoomZ);
      } else if (preset === 'measure') {
        const zone = obj?.zone ?? 'outside';
        if (zone === 'inside') {
          const midX = ORIGIN_X + sx / 2;
          desiredTarget.set(midX, BEAM_H / 2 + INSIDE_JAW_H * 0.58, 0);
          desiredCamPos.set(
            midX,
            BEAM_H / 2 + INSIDE_JAW_H * 0.72,
            Math.max(4.0, sx * 1.4 + 2.8)
          );
        } else if (zone === 'depth') {
          const midX = BEAM_END_X + Math.max(0.4, sx * 0.5);
          desiredTarget.set(midX, 0, 0);
          desiredCamPos.set(midX + 0.35, 0.5, Math.max(3.8, sx * 1.3 + 2.6));
        } else {
          const midX = ORIGIN_X + sx / 2;
          desiredTarget.set(midX, -BEAM_H / 2 - OUTSIDE_JAW_H * 0.5, 0);
          desiredCamPos.set(
            midX,
            -BEAM_H / 2 - OUTSIDE_JAW_H * 0.42,
            Math.max(4.6, sx * 1.35 + 3.2)
          );
        }
      } else if (preset === 'parallax') {
        const focusX =
          ORIGIN_X + (r.observedMm + r.vsrIndex * r.vernierStepMm) * MM;
        const rad = (parallaxRef.current * Math.PI) / 180;
        const dist = r.precisionMm === 0.02 ? 3.2 : 2.4;
        desiredTarget.set(focusX, -0.26, 0.14);
        desiredCamPos.set(
          focusX + Math.sin(rad) * dist,
          -0.22,
          0.14 + Math.cos(rad) * dist
        );
      } else if (preset === 'labels') {
        desiredTarget.set(0.35, -0.25, 0);
        desiredCamPos.set(-0.25, 0.85, 11.4);
      } else {
        // whole — matches 2D framing & sleek length
        desiredTarget.set(0.35, -0.35, 0);
        desiredCamPos.set(0.45, 0.35, 10.6);
      }
    };

    const applyCameraPreset = (preset: VernierCameraPreset, instant = false) => {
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
        camera.position.x = THREE.MathUtils.damp(
          camera.position.x,
          desiredCamPos.x,
          7.5,
          dt
        );
        camera.position.y = THREE.MathUtils.damp(
          camera.position.y,
          desiredCamPos.y,
          7.5,
          dt
        );
        camera.position.z = THREE.MathUtils.damp(
          camera.position.z,
          desiredCamPos.z,
          7.5,
          dt
        );
        controls.target.x = THREE.MathUtils.damp(
          controls.target.x,
          desiredTarget.x,
          7.5,
          dt
        );
        controls.target.y = THREE.MathUtils.damp(
          controls.target.y,
          desiredTarget.y,
          7.5,
          dt
        );
        controls.target.z = THREE.MathUtils.damp(
          controls.target.z,
          desiredTarget.z,
          7.5,
          dt
        );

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

    syncSliderAndScales();
    syncObject();
    applyCameraPreset(presetRef.current, true);

    sceneApiRef.current = {
      syncSliderAndScales,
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
      canvas.removeEventListener('pointerdown', handleCanvasPointerDown);
      canvas.removeEventListener('pointermove', handleCanvasPointerMove);
      canvas.removeEventListener('pointerup', handleCanvasPointerUp);
      canvas.removeEventListener('pointerleave', handleCanvasPointerLeave);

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
      carbonRailTex.map.dispose();
      carbonRailTex.bumpMap.dispose();
      carbonRailTex.roughnessMap.dispose();
      carbonRailTex.emissiveMap.dispose();
      carbonPlateTex.map.dispose();
      carbonPlateTex.bumpMap.dispose();
      carbonPlateTex.roughnessMap.dispose();
      carbonPlateTex.emissiveMap.dispose();
      knurlMap.dispose();
      knurlBump.dispose();
      knurlRough.dispose();
      mainScaleTex.dispose();
      vernierScaleTex.dispose();
      envRT.dispose();
      pmrem.dispose();
      renderer.dispose();
    };
  }, []);

  useEffect(() => {
    const api = sceneApiRef.current;
    if (!api) return;
    api.syncSliderAndScales();
    api.syncObject();
    if (
      cameraPreset === 'reading' ||
      cameraPreset === 'parallax' ||
      cameraPreset === 'measure'
    ) {
      api.applyCameraPreset(cameraPreset, cameraPreset === 'parallax');
    } else {
      api.requestRender();
    }
  }, [
    reading.trueValueMm,
    reading.observedMm,
    reading.precisionMm,
    reading.vsrIndex,
    reading.zeroErrorMm,
    unit,
    showCoincidence,
    isLocked,
    activeObject,
    parallaxAngleDeg,
    cameraPreset,
  ]);

  useEffect(() => {
    const api = sceneApiRef.current;
    if (!api) return;
    api.applyCameraPreset(cameraPreset, false);
    if (cameraPreset !== 'labels') {
      setProjectedLabels([]);
    }
  }, [cameraPreset]);

  const cfg = getVernierScaleConfig(reading.precisionMm);
  const displayObserved =
    unit === 'mm'
      ? `${formatIdNumber(reading.totalObservedMm, cfg.decimalsMm)} mm`
      : `${formatIdNumber(reading.totalObservedMm / 10, cfg.decimalsCm)} cm`;
  const displayParallaxApparent =
    unit === 'mm'
      ? `${formatIdNumber(reading.parallaxApparentMm, cfg.decimalsMm)} mm`
      : `${formatIdNumber(reading.parallaxApparentMm / 10, cfg.decimalsCm)} cm`;

  const cameraButtons: { id: VernierCameraPreset; label: string }[] = [
    { id: 'reading', label: 'Reading' },
    { id: 'whole', label: 'Whole' },
    { id: 'measure', label: 'Measure' },
    { id: 'parallax', label: 'Parallax' },
    { id: 'labels', label: 'Labels' },
  ];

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
            Gunakan mode 2D di kanan atas atau klik muat ulang tampilan untuk mengaktifkan ulang kanvas 3D.
          </p>
        </div>
      )}

      {/* Top-Left Live Reading Chip (Hidden during Practice/Quiz) */}
      {!hideReadingBadge && (
        <div className="absolute top-3 left-3 z-20 px-3 py-1.5 rounded-lg bg-[#090F1E]/95 border border-white/20 text-xs font-mono font-bold text-[#F4F1EA] tabular-nums shadow-lg pointer-events-none">
          Pembacaan {displayObserved}
        </div>
      )}

      {/* Projected Direct Click-to-Lock Callout over 3D Locking Screw */}
      {screwCallout.visible && (isLocked || screwHovered) && (
        <button
          type="button"
          onClick={onToggleLock}
          style={{
            left: `${screwCallout.xPct}%`,
            top: `${screwCallout.yPct}%`,
            transform: 'translate(-50%, -100%)',
          }}
          className={`absolute z-20 px-2.5 py-1 rounded-md border text-[11px] font-mono font-bold whitespace-nowrap shadow-lg flex items-center gap-1.5 cursor-pointer ${
            isLocked
              ? 'bg-[#090F1E]/95 border-amber-400/80 text-amber-200 hover:bg-amber-500/25'
              : 'bg-[#090F1E]/95 border-sky-400/80 text-sky-200 pointer-events-none'
          }`}
        >
          <Lock className="w-3 h-3 shrink-0" />
          <span>{isLocked ? 'Klik sekrup untuk buka' : 'Klik sekrup untuk kunci'}</span>
        </button>
      )}

      {/* Top-Right Home / Front Reset Button */}
      <div className="absolute top-3 right-3 z-20 flex flex-col items-end gap-1.5">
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

      {/* Projected 3D Labels Overlay (Camera Preset: Labels) */}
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
                  <g key={`line-${item.id}`}>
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

      {/* Parallax Live Diagnostic Banner */}
      {cameraPreset === 'parallax' && (
        <div className="absolute bottom-14 left-1/2 -translate-x-1/2 z-20 max-w-[92%] px-3.5 py-1.5 rounded-lg bg-[#090F1E]/95 border border-amber-400/55 text-[11px] font-mono text-[#F4F1EA] tabular-nums whitespace-nowrap overflow-x-auto shadow-lg">
          {parallaxAngleDeg === 0 ? (
            <span className="text-emerald-300">
              Mata tegak lurus (0°) · Tanpa galat paralaks · Terbaca tepat {displayObserved}
            </span>
          ) : (
            <span>
              Sudut mata{' '}
              <strong className="text-amber-300">
                {parallaxAngleDeg > 0 ? `+${parallaxAngleDeg}°` : `${parallaxAngleDeg}°`}
              </strong>{' '}
              · Terbaca semu <strong className="text-rose-300">{displayParallaxApparent}</strong> ·
              Tegak lurus <strong className="text-emerald-300">{displayObserved}</strong> · meleset{' '}
              <strong className="text-amber-200">
                {Math.abs(reading.parallaxDivisionsOff)} strip
              </strong>
            </span>
          )}
        </div>
      )}

      {/* Bottom-Left 3D Camera Preset Bar + Parallax Slider */}
      <div className="absolute bottom-3 left-3 z-20 flex flex-wrap items-center gap-1.5 max-w-[78%]">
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
                    ? 'bg-sky-500 text-slate-950 font-bold'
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
              aria-label="Sudut pandang mata untuk simulasi kesalahan paralaks"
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
