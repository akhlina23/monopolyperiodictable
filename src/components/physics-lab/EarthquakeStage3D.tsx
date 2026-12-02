import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  BuildingConfig,
  BuildingRuntimeState,
  SOIL_SPECS,
  SoilType,
} from './earthquakePhysics';
import { EarthquakeStageSharedRef } from './EarthquakeStage2D';
import {
  detectSoftwareWebGL,
  disposeObject3DTree,
  scheduleSoftwareAfterDraw,
} from './threeLabUtils';

export interface EarthquakeStage3DProps {
  simRef: React.MutableRefObject<EarthquakeStageSharedRef>;
  configA: BuildingConfig;
  configB: BuildingConfig;
  soil: SoilType;
  compareMode: boolean;
}

interface StoryRig {
  group: THREE.Group;
  columnMat: THREE.MeshStandardMaterial;
  glassMat: THREE.MeshStandardMaterial;
  baseY: number;
}

interface TowerRig {
  root: THREE.Group;
  tiltPivot: THREE.Group;
  superGroup: THREE.Group;
  isoBearings: THREE.Mesh[];
  stories: StoryRig[];
  tmdGroup: THREE.Group | null;
  tmdBall: THREE.Mesh | null;
  tmdCableL: THREE.Mesh | null;
  tmdCableR: THREE.Mesh | null;
  roofGroup: THREE.Group;
  totalHeight: number;
  baseX: number;
  baseIsolation: boolean;
}

interface DebrisChunk {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  rot: THREE.Euler;
  rotVel: THREE.Vector3;
  scale: number;
  life: number;
}

const STORY_H_3D = 0.92;
const TOWER_W_3D = 3.1;
const TOWER_D_3D = 2.6;

function createLabelSprite(text: string, accentHex: string): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 112;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = 'rgba(6, 11, 24, 0.86)';
    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(14, 14, 484, 84, 18);
    ctx.fill();
    ctx.stroke();

    ctx.font = '700 34px ui-sans-serif, system-ui, sans-serif';
    ctx.fillStyle = '#F8FAFC';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 256, 58);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(4.5, 1.0, 1);
  return sprite;
}

function buildTowerRig(
  config: BuildingConfig,
  baseX: number,
  label: string,
  accentHex: string,
  castShadows: boolean
): TowerRig {
  const root = new THREE.Group();
  root.position.set(baseX, 0, 0);

  const tiltPivot = new THREE.Group();
  root.add(tiltPivot);

  // Reinforced concrete foundation pad
  const padGeo = new THREE.BoxGeometry(TOWER_W_3D + 0.9, 0.45, TOWER_D_3D + 0.9);
  const padMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.78,
    metalness: 0.15,
  });
  const padMesh = new THREE.Mesh(padGeo, padMat);
  padMesh.position.y = 0.22;
  padMesh.receiveShadow = castShadows;
  padMesh.castShadow = castShadows;
  tiltPivot.add(padMesh);

  let yCursor = 0.45;
  const isoBearings: THREE.Mesh[] = [];

  // Optional Elastomeric Lead-Rubber Base Isolation Bearings
  if (config.baseIsolation) {
    const isoH = 0.56;
    const bearingGeo = new THREE.CylinderGeometry(0.32, 0.34, isoH, 16);
    const bearingMat = new THREE.MeshStandardMaterial({
      color: 0x111827,
      roughness: 0.52,
      metalness: 0.35,
    });
    const shimGeo = new THREE.CylinderGeometry(0.355, 0.355, 0.06, 16);
    const shimMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      roughness: 0.3,
      metalness: 0.85,
    });

    const corners: Array<[number, number]> = [
      [-TOWER_W_3D * 0.42, -TOWER_D_3D * 0.4],
      [TOWER_W_3D * 0.42, -TOWER_D_3D * 0.4],
      [-TOWER_W_3D * 0.42, TOWER_D_3D * 0.4],
      [TOWER_W_3D * 0.42, TOWER_D_3D * 0.4],
    ];
    for (const [cx, cz] of corners) {
      const b = new THREE.Mesh(bearingGeo, bearingMat);
      b.position.set(cx, yCursor + isoH * 0.5, cz);
      const shim1 = new THREE.Mesh(shimGeo, shimMat);
      shim1.position.y = -0.14;
      const shim2 = new THREE.Mesh(shimGeo, shimMat);
      shim2.position.y = 0.14;
      b.add(shim1, shim2);
      tiltPivot.add(b);
      isoBearings.push(b);
    }
    yCursor += isoH;
  }

  const superGroup = new THREE.Group();
  tiltPivot.add(superGroup);

  // Transfer girder if base-isolated
  if (config.baseIsolation) {
    const deckGeo = new THREE.BoxGeometry(TOWER_W_3D + 0.35, 0.22, TOWER_D_3D + 0.35);
    const deckMat = new THREE.MeshStandardMaterial({
      color: 0x0ea5e9,
      roughness: 0.4,
      metalness: 0.65,
    });
    const deck = new THREE.Mesh(deckGeo, deckMat);
    deck.position.y = yCursor + 0.11;
    superGroup.add(deck);
    yCursor += 0.22;
  }

  const stories: StoryRig[] = [];
  const colThickness = config.material === 'flexible-steel' ? 0.17 : 0.24;
  const colGeo = new THREE.BoxGeometry(colThickness, STORY_H_3D, colThickness);
  const slabGeo = new THREE.BoxGeometry(TOWER_W_3D + 0.12, 0.14, TOWER_D_3D + 0.12);
  const glassGeo = new THREE.BoxGeometry(TOWER_W_3D - 0.14, STORY_H_3D - 0.16, TOWER_D_3D - 0.14);

  const diagLen = Math.hypot(TOWER_W_3D - 0.28, STORY_H_3D - 0.16);
  const diagAngle = Math.atan2(STORY_H_3D - 0.16, TOWER_W_3D - 0.28);
  const braceGeo = new THREE.CylinderGeometry(0.042, 0.042, diagLen, 8);
  const braceMat = new THREE.MeshStandardMaterial({
    color: 0x7dd3fc,
    roughness: 0.26,
    metalness: 0.88,
  });

  const slabColor =
    config.material === 'unreinforced-concrete'
      ? 0x64748b
      : config.material === 'flexible-steel'
      ? 0x334155
      : 0x475569;
  const slabMat = new THREE.MeshStandardMaterial({
    color: slabColor,
    roughness: 0.68,
    metalness: config.material === 'flexible-steel' ? 0.65 : 0.2,
  });

  const colCorners: Array<[number, number]> = [
    [-TOWER_W_3D * 0.46, -TOWER_D_3D * 0.46],
    [TOWER_W_3D * 0.46, -TOWER_D_3D * 0.46],
    [-TOWER_W_3D * 0.46, TOWER_D_3D * 0.46],
    [TOWER_W_3D * 0.46, TOWER_D_3D * 0.46],
  ];

  const n = Math.max(2, Math.min(15, Math.round(config.floors)));
  for (let i = 0; i < n; i++) {
    const storyGroup = new THREE.Group();
    const baseY = yCursor + i * STORY_H_3D;
    storyGroup.position.set(0, baseY, 0);

    const columnMat = new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x083344,
      emissiveIntensity: 0.22,
      roughness: config.material === 'flexible-steel' ? 0.28 : 0.52,
      metalness: config.material === 'flexible-steel' ? 0.82 : 0.35,
    });

    for (const [cx, cz] of colCorners) {
      const col = new THREE.Mesh(colGeo, columnMat);
      col.position.set(cx, STORY_H_3D * 0.5, cz);
      col.castShadow = castShadows;
      storyGroup.add(col);
    }

    const slab = new THREE.Mesh(slabGeo, slabMat);
    slab.position.y = STORY_H_3D;
    slab.castShadow = castShadows;
    slab.receiveShadow = castShadows;
    storyGroup.add(slab);

    const glassMat = new THREE.MeshStandardMaterial({
      color: i >= n - 2 && config.tmd ? 0x1e3a5f : 0x0f172a,
      roughness: 0.14,
      metalness: 0.72,
      transparent: true,
      opacity: i >= n - 2 && config.tmd ? 0.16 : 0.32,
    });
    const glass = new THREE.Mesh(glassGeo, glassMat);
    glass.position.y = STORY_H_3D * 0.5;
    storyGroup.add(glass);

    // Optional Cross-Bracing (Steel X-Braces on Front & Back facades)
    if (config.crossBracing) {
      for (const zSign of [-1, 1]) {
        const zPos = zSign * (TOWER_D_3D * 0.47);
        const b1 = new THREE.Mesh(braceGeo, braceMat);
        b1.position.set(0, STORY_H_3D * 0.5, zPos);
        b1.rotation.z = Math.PI * 0.5 - diagAngle;
        const b2 = new THREE.Mesh(braceGeo, braceMat);
        b2.position.set(0, STORY_H_3D * 0.5, zPos);
        b2.rotation.z = -(Math.PI * 0.5 - diagAngle);
        storyGroup.add(b1, b2);
      }
    }

    superGroup.add(storyGroup);
    stories.push({ group: storyGroup, columnMat, glassMat, baseY });
  }

  // Rooftop Parapet & Spire
  const roofGroup = new THREE.Group();
  const topY = yCursor + n * STORY_H_3D;
  roofGroup.position.set(0, topY, 0);

  const parapetGeo = new THREE.BoxGeometry(TOWER_W_3D + 0.18, 0.22, TOWER_D_3D + 0.18);
  const parapetMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.45,
    metalness: 0.5,
  });
  const parapet = new THREE.Mesh(parapetGeo, parapetMat);
  parapet.position.y = 0.11;
  roofGroup.add(parapet);

  const spireGeo = new THREE.CylinderGeometry(0.03, 0.08, 1.35, 10);
  const spireMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.25,
    metalness: 0.85,
  });
  const spire = new THREE.Mesh(spireGeo, spireMat);
  spire.position.y = 0.78;
  roofGroup.add(spire);

  const labelSprite = createLabelSprite(label, accentHex);
  labelSprite.position.set(0, 2.25, 0);
  roofGroup.add(labelSprite);

  superGroup.add(roofGroup);

  // Tuned Mass Damper (Taipei 101 Golden Pendulum Sphere inside top cavity)
  let tmdGroup: THREE.Group | null = null;
  let tmdBall: THREE.Mesh | null = null;
  let tmdCableL: THREE.Mesh | null = null;
  let tmdCableR: THREE.Mesh | null = null;

  if (config.tmd) {
    tmdGroup = new THREE.Group();
    tmdGroup.position.set(0, topY, 0);

    const sphereGeo = new THREE.SphereGeometry(0.58, 28, 22);
    const sphereMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0x854d0e,
      emissiveIntensity: 0.35,
      metalness: 0.92,
      roughness: 0.16,
    });
    tmdBall = new THREE.Mesh(sphereGeo, sphereMat);
    tmdBall.position.set(0, -1.35, 0);
    tmdBall.castShadow = castShadows;
    tmdGroup.add(tmdBall);

    // Metallic equatorial band on golden TMD sphere
    const ringGeo = new THREE.TorusGeometry(0.59, 0.045, 10, 28);
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      metalness: 0.95,
      roughness: 0.12,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = Math.PI * 0.5;
    tmdBall.add(ring);

    const cableGeo = new THREE.CylinderGeometry(0.032, 0.032, 1.45, 8);
    const cableMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      metalness: 0.85,
      roughness: 0.2,
    });
    tmdCableL = new THREE.Mesh(cableGeo, cableMat);
    tmdCableL.position.set(-0.22, -0.68, 0);
    tmdCableR = new THREE.Mesh(cableGeo, cableMat);
    tmdCableR.position.set(0.22, -0.68, 0);
    tmdGroup.add(tmdCableL, tmdCableR);

    superGroup.add(tmdGroup);
  }

  return {
    root,
    tiltPivot,
    superGroup,
    isoBearings,
    stories,
    tmdGroup,
    tmdBall,
    tmdCableL,
    tmdCableR,
    roofGroup,
    totalHeight: topY,
    baseX,
    baseIsolation: config.baseIsolation,
  };
}

export const EarthquakeStage3D: React.FC<EarthquakeStage3DProps> = ({
  simRef,
  configA,
  configB,
  soil,
  compareMode,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const soilRef = useRef<SoilType>(soil);
  soilRef.current = soil;

  // Serialize tower geometry signature so Three.js rebuilds only when structural topology changes
  const rigKey = `${compareMode ? 'cmp' : 'sgl'}|A:${configA.floors}-${configA.material}-${Number(
    configA.baseIsolation
  )}-${Number(configA.crossBracing)}-${Number(configA.tmd)}|B:${configB.floors}-${configB.material}-${Number(
    configB.baseIsolation
  )}-${Number(configB.crossBracing)}-${Number(configB.tmd)}`;

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const isSoftware = detectSoftwareWebGL();
    let disposed = false;
    let rafId = 0;

    const width = Math.max(320, container.clientWidth);
    const height = Math.max(380, container.clientHeight);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x060b18);
    scene.fog = new THREE.FogExp2(0x060b18, 0.0115);

    const maxFloors = compareMode ? Math.max(configA.floors, configB.floors) : configA.floors;
    const targetY = Math.max(3.6, maxFloors * STORY_H_3D * 0.45);
    const camDist = Math.max(15.5, maxFloors * 1.18 + (compareMode ? 7.5 : 3.2));

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.2, 180);
    camera.position.set(0, targetY + 4.2, camDist);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftware,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftware ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = !isSoftware;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // Studio metallic reflection environment via PMREM + RoomEnvironment
    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();

    // 3-Point Engineering Stage Lighting
    const hemiLight = new THREE.HemisphereLight(0x93c5fd, 0x1e293b, 0.85);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff4e0, 2.1);
    keyLight.position.set(14, 24, 16);
    if (!isSoftware) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 2;
      keyLight.shadow.camera.far = 65;
      keyLight.shadow.camera.left = -16;
      keyLight.shadow.camera.right = 16;
      keyLight.shadow.camera.top = 20;
      keyLight.shadow.camera.bottom = -8;
      keyLight.shadow.bias = -0.0005;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.65);
    rimLight.position.set(-16, 12, -14);
    scene.add(rimLight);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, targetY, 0);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.minDistance = 8;
    controls.maxDistance = 42;
    controls.maxPolarAngle = Math.PI * 0.49;
    controls.update();

    // Layered Geological Cross-Section Shake Table
    const shakeTableGroup = new THREE.Group();
    scene.add(shakeTableGroup);

    const tableW = compareMode ? 17.5 : 11.5;
    const tableD = 8.4;

    // Layer 1: Upper Soil Stratum (Alluvial / Saturated Sand / Bedrock)
    const soilGeo = new THREE.BoxGeometry(tableW, 1.5, tableD);
    const soilMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(SOIL_SPECS[soilRef.current].colorTopHex),
      roughness: 0.78,
      metalness: 0.12,
    });
    const soilBlock = new THREE.Mesh(soilGeo, soilMat);
    soilBlock.position.y = -0.75;
    soilBlock.receiveShadow = !isSoftware;
    shakeTableGroup.add(soilBlock);

    // Layer 2: Deep Granite Bedrock Stratum
    const bedrockGeo = new THREE.BoxGeometry(tableW + 0.3, 1.65, tableD + 0.3);
    const bedrockMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.9,
      metalness: 0.08,
    });
    const bedrockBlock = new THREE.Mesh(bedrockGeo, bedrockMat);
    bedrockBlock.position.y = -2.32;
    shakeTableGroup.add(bedrockBlock);

    // Engineering grid overlay on surface
    const gridHelper = new THREE.GridHelper(tableW, Math.round(tableW), 0x38bdf8, 0x1e293b);
    gridHelper.position.y = 0.015;
    const gridMats = Array.isArray(gridHelper.material) ? gridHelper.material : [gridHelper.material];
    gridMats.forEach((m) => {
      m.transparent = true;
      m.opacity = 0.28;
    });
    shakeTableGroup.add(gridHelper);

    // Travelling Seismic Wave Indicator Ribbon embedded in the front geological cross-section
    const waveSegs = 40;
    const wavePositions = new Float32Array((waveSegs + 1) * 3);
    const waveGeo = new THREE.BufferGeometry();
    waveGeo.setAttribute('position', new THREE.BufferAttribute(wavePositions, 3));
    const waveMat = new THREE.LineBasicMaterial({ color: 0xf59e0b });
    const waveLine = new THREE.Line(waveGeo, waveMat);
    waveLine.position.set(0, -0.75, tableD * 0.5 + 0.05);
    shakeTableGroup.add(waveLine);

    // Build Composite 3D Towers (A alone or A & B side-by-side)
    const xA = compareMode ? -4.1 : 0;
    const towerA = buildTowerRig(
      configA,
      xA,
      compareMode ? 'GEDUNG A (STANDAR)' : 'GEDUNG UJI',
      '#38BDF8',
      !isSoftware
    );
    shakeTableGroup.add(towerA.root);

    let towerB: TowerRig | null = null;
    if (compareMode) {
      towerB = buildTowerRig(configB, 4.1, 'GEDUNG B (PEREDAM)', '#34D399', !isSoftware);
      shakeTableGroup.add(towerB.root);
    }

    // Pre-Allocated Debris / Dust InstancedMesh Pool (Zero per-frame allocations)
    const DEBRIS_COUNT = 96;
    const debrisGeo = new THREE.DodecahedronGeometry(0.24, 0);
    const debrisMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      roughness: 0.85,
      metalness: 0.1,
    });
    const debrisMesh = new THREE.InstancedMesh(debrisGeo, debrisMat, DEBRIS_COUNT);
    debrisMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(debrisMesh);

    const debrisPool: DebrisChunk[] = Array.from({ length: DEBRIS_COUNT }, () => ({
      active: false,
      pos: new THREE.Vector3(0, -50, 0),
      vel: new THREE.Vector3(),
      rot: new THREE.Euler(),
      rotVel: new THREE.Vector3(),
      scale: 0,
      life: 0,
    }));

    const tmpMatrix = new THREE.Matrix4();
    const tmpQuat = new THREE.Quaternion();
    const tmpScale = new THREE.Vector3();
    const tmpColor = new THREE.Color();
    const colCyan = new THREE.Color(0x22d3ee);
    const colEmerald = new THREE.Color(0x10b981);
    const colAmber = new THREE.Color(0xf59e0b);
    const colRed = new THREE.Color(0xef4444);
    const colCollapse = new THREE.Color(0xfb7185);
    const targetSoilColor = new THREE.Color();

    // Hide all debris initially
    tmpScale.set(0, 0, 0);
    for (let i = 0; i < DEBRIS_COUNT; i++) {
      tmpMatrix.compose(debrisPool[i].pos, tmpQuat, tmpScale);
      debrisMesh.setMatrixAt(i, tmpMatrix);
    }
    debrisMesh.instanceMatrix.needsUpdate = true;

    let burstDoneA = false;
    let burstDoneB = false;

    const triggerDebrisBurst = (originX: number, originY: number) => {
      let spawned = 0;
      for (let i = 0; i < DEBRIS_COUNT && spawned < 42; i++) {
        const d = debrisPool[i];
        if (!d.active) {
          d.active = true;
          d.pos.set(
            originX + (Math.random() - 0.5) * 3.0,
            Math.max(0.5, originY + (Math.random() - 0.5) * 2.5),
            (Math.random() - 0.5) * 2.6
          );
          d.vel.set(
            (Math.random() - 0.5) * 6.2,
            2.2 + Math.random() * 5.2,
            (Math.random() - 0.5) * 5.2
          );
          d.rot.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
          d.rotVel.set(
            (Math.random() - 0.5) * 7,
            (Math.random() - 0.5) * 7,
            (Math.random() - 0.5) * 7
          );
          d.scale = 0.55 + Math.random() * 1.15;
          d.life = 1.0;
          spawned++;
        }
      }
    };

    const updateTowerFromState = (rig: TowerRig, state: BuildingRuntimeState) => {
      const dispScale3D = 2.55; // amplify meters to dramatic architectural visibility

      // Liquefaction tilt & sink
      rig.tiltPivot.position.y = -state.liquefactionSinkM * 0.48;
      rig.tiltPivot.rotation.z = -state.liquefactionTiltRad;

      // Base isolator shearing
      if (rig.baseIsolation) {
        const shearX = state.uBase * dispScale3D;
        rig.superGroup.position.x = shearX;
        const shearAngle = Math.atan2(shearX, 0.56) * 0.55;
        for (let b = 0; b < rig.isoBearings.length; b++) {
          rig.isoBearings[b].rotation.z = -shearAngle;
        }
      } else {
        rig.superGroup.position.x = 0;
      }

      const n = Math.min(rig.stories.length, state.floors);
      let prevFloorX = 0;
      let prevFloorY = rig.stories[0]?.baseY ?? 0.45;

      for (let i = 0; i < n; i++) {
        const storyRig = rig.stories[i];
        const relFloorX = (state.u[i] - (rig.baseIsolation ? state.uBase : 0)) * dispScale3D;
        let xPos = relFloorX;
        let yPos = storyRig.baseY;
        let rotZ = -(relFloorX - prevFloorX) * 0.14;

        if (state.collapsed && i >= Math.max(0, state.collapsedAtFloor)) {
          const p = state.collapseProgress;
          const above = i - Math.max(0, state.collapsedAtFloor);
          yPos = prevFloorY + STORY_H_3D * (1 - p * 0.68);
          xPos += state.collapseDirection * p * (0.45 + above * 0.28);
          rotZ = -state.collapseDirection * p * (0.14 + above * 0.045);
        } else {
          yPos = storyRig.baseY;
        }

        storyRig.group.position.set(xPos, yPos, 0);
        storyRig.group.rotation.z = rotZ;

        // Live stress color-coding (Cyan -> Emerald -> Amber -> Red -> Collapse Rose)
        const s = state.storyStress[i] ?? 0;
        if (state.collapsed) {
          tmpColor.copy(colCollapse);
        } else if (s < 0.34) {
          tmpColor.lerpColors(colCyan, colEmerald, s / 0.34);
        } else if (s < 0.72) {
          tmpColor.lerpColors(colEmerald, colAmber, (s - 0.34) / 0.38);
        } else {
          tmpColor.lerpColors(colAmber, colRed, Math.min(1, (s - 0.72) / 0.28));
        }

        storyRig.columnMat.color.copy(tmpColor);
        storyRig.columnMat.emissive.copy(tmpColor);
        storyRig.columnMat.emissiveIntensity = state.collapsed ? 0.55 : 0.18 + s * 0.52;

        prevFloorX = xPos;
        prevFloorY = yPos;
      }

      // Roof tracks top story
      rig.roofGroup.position.set(prevFloorX, prevFloorY + STORY_H_3D, 0);
      rig.roofGroup.rotation.z = state.collapsed ? -state.collapseDirection * state.collapseProgress * 0.32 : 0;

      // TMD Pendulum counter-phase swing inside upper skyscraper
      if (rig.tmdGroup && rig.tmdBall && rig.tmdCableL && rig.tmdCableR) {
        rig.tmdGroup.position.set(prevFloorX, prevFloorY + STORY_H_3D, 0);
        const swingX = Math.max(-1.05, Math.min(1.05, state.uTmd * dispScale3D * 0.85));
        const cableLen = 1.45;
        const dropY = -Math.sqrt(Math.max(0.4, cableLen * cableLen - swingX * swingX * 0.35));
        rig.tmdBall.position.set(swingX, dropY, 0);

        const swingAngle = Math.atan2(swingX, Math.abs(dropY));
        rig.tmdCableL.position.set(-0.2 + swingX * 0.5, dropY * 0.5, 0);
        rig.tmdCableL.rotation.z = swingAngle;
        rig.tmdCableR.position.set(0.2 + swingX * 0.5, dropY * 0.5, 0);
        rig.tmdCableR.rotation.z = swingAngle;
      }
    };

    const resizeObserver = new ResizeObserver(() => {
      if (disposed || !container) return;
      const w = Math.max(320, container.clientWidth);
      const h = Math.max(380, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    let lastNow = performance.now();

    const animate = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.004, (now - lastNow) / 1000));
      lastNow = now;

      const sim = simRef.current;

      // Synchronized geological shake-table motion
      shakeTableGroup.position.x = sim.ground.dispX * 2.15;
      shakeTableGroup.position.y = sim.ground.dispY * 1.1;

      // Dynamic soil appearance (liquefaction water saturation sheen)
      const curSoil = soilRef.current;
      const maxPore = Math.max(sim.buildingA.porePressure, towerB ? sim.buildingB.porePressure : 0);
      targetSoilColor.set(SOIL_SPECS[curSoil].colorTopHex);
      if (curSoil === 'liquefaction' && maxPore > 0.1) {
        targetSoilColor.lerp(colCyan, maxPore * 0.38);
        soilMat.roughness = Math.max(0.22, 0.78 - maxPore * 0.55);
      } else {
        soilMat.roughness = curSoil === 'bedrock' ? 0.88 : 0.76;
      }
      soilMat.color.lerp(targetSoilColor, 0.12);

      // Update underground seismic wave ribbon
      const posAttr = waveGeo.getAttribute('position') as THREE.BufferAttribute;
      const waveAmp = sim.isRunning ? Math.min(0.52, 0.08 + sim.ground.pgaG * 0.42) : 0.02;
      const phaseColor =
        sim.ground.phase === 'p-wave'
          ? 0x38bdf8
          : sim.ground.phase === 'surface'
          ? 0xfb7185
          : sim.ground.phase === 'resonance'
          ? 0xa78bfa
          : 0xf59e0b;
      waveMat.color.setHex(phaseColor);

      for (let i = 0; i <= waveSegs; i++) {
        const frac = i / waveSegs;
        const x = (frac - 0.5) * (tableW - 0.4);
        const y = Math.sin(frac * Math.PI * 6 - sim.simTime * 11) * waveAmp;
        posAttr.setXYZ(i, x, y, 0);
      }
      posAttr.needsUpdate = true;

      // Update Towers from MDOF Physics Engine
      updateTowerFromState(towerA, sim.buildingA);
      if (sim.buildingA.collapsed && !burstDoneA) {
        triggerDebrisBurst(towerA.baseX, Math.max(1.2, sim.buildingA.collapsedAtFloor * STORY_H_3D));
        burstDoneA = true;
      } else if (!sim.buildingA.collapsed) {
        burstDoneA = false;
      }

      if (towerB) {
        updateTowerFromState(towerB, sim.buildingB);
        if (sim.buildingB.collapsed && !burstDoneB) {
          triggerDebrisBurst(towerB.baseX, Math.max(1.2, sim.buildingB.collapsedAtFloor * STORY_H_3D));
          burstDoneB = true;
        } else if (!sim.buildingB.collapsed) {
          burstDoneB = false;
        }
      }

      // Step debris physics pool
      let anyDebrisDirty = false;
      for (let i = 0; i < DEBRIS_COUNT; i++) {
        const d = debrisPool[i];
        if (!d.active) continue;
        anyDebrisDirty = true;
        d.vel.y -= 14.5 * dt;
        d.pos.addScaledVector(d.vel, dt);
        d.rot.x += d.rotVel.x * dt;
        d.rot.y += d.rotVel.y * dt;
        d.rot.z += d.rotVel.z * dt;
        if (d.pos.y < 0.2) {
          d.pos.y = 0.2;
          d.vel.y *= -0.28;
          d.vel.x *= 0.65;
          d.vel.z *= 0.65;
        }
        d.life -= 0.22 * dt;
        if (d.life <= 0) {
          d.active = false;
          tmpScale.set(0, 0, 0);
          tmpMatrix.compose(d.pos, tmpQuat, tmpScale);
          debrisMesh.setMatrixAt(i, tmpMatrix);
        } else {
          const s = d.scale * Math.min(1, d.life * 2.2);
          tmpQuat.setFromEuler(d.rot);
          tmpScale.set(s, s, s);
          tmpMatrix.compose(d.pos, tmpQuat, tmpScale);
          debrisMesh.setMatrixAt(i, tmpMatrix);
        }
      }
      if (anyDebrisDirty) {
        debrisMesh.instanceMatrix.needsUpdate = true;
      }

      controls.update();
      renderer.render(scene, camera);

      if (isSoftware) {
        scheduleSoftwareAfterDraw(
          renderer,
          () => disposed,
          (id) => {
            rafId = id;
          },
          animate
        );
      } else {
        rafId = window.requestAnimationFrame(animate);
      }
    };

    animate();

    return () => {
      disposed = true;
      if (isSoftware) {
        window.clearTimeout(rafId);
      } else {
        window.cancelAnimationFrame(rafId);
      }
      resizeObserver.disconnect();
      controls.dispose();
      disposeObject3DTree(scene);
      envTarget.dispose();
      pmrem.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [rigKey, simRef, compareMode, configA, configB]);

  return (
    <div className="space-y-2">
      <div
        ref={containerRef}
        className="w-full h-[400px] sm:h-[450px] rounded-xl overflow-hidden border border-white/12 bg-[#060B18]"
        aria-label="3D WebGL Earthquake Structural Dynamics Viewport"
      />

      {/* Clean Legend & Camera Hint Strip Outside Canvas (Zero overlays over WebGL) */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[11px] text-[#94A3B8]">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#22D3EE]" />
            <span>Kolom Aman</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#F59E0B]" />
            <span>Retak / Leleh</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#EF4444]" />
            <span>Kritis / Runtuh</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#FACC15]" />
            <span>Bandul TMD (Emas)</span>
          </span>
        </div>
        <span className="font-mono text-[10.5px] text-[#64748B]">
          Drag Orbit · Scroll Zoom · 3D Studio MDOF
        </span>
      </div>
    </div>
  );
};
