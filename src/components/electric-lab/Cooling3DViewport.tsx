import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Sparkles,
  Wind,
} from 'lucide-react';
import {
  CoolingSimulationMetrics,
  CoolingSystemSpec,
  HardwareBuildPreset,
  ImmersionFluidSpec,
} from './electricData';
import {
  RGB_THEME_OPTIONS,
  RgbThemeId,
  createCoolingMaterialPalette,
  createCoolingTextureBundle,
} from './cooling3DMaterials';

export interface Cooling3DViewportProps {
  build: HardwareBuildPreset;
  cooling: CoolingSystemSpec;
  fluid: ImmersionFluidSpec;
  metrics: CoolingSimulationMetrics;
  workloadPct: number;
  flowEfficiencyPct: number;
  isPaused: boolean;
}

type CameraPresetId = 'iso' | 'airflow' | 'top' | 'closeup';

const CAMERA_PRESETS: Record<
  CameraPresetId,
  { label: string; pos: [number, number, number]; target: [number, number, number] }
> = {
  iso: { label: 'Isometrik', pos: [4.6, 3.05, 5.25], target: [0, 1.35, 0] },
  airflow: { label: 'Intake/Exhaust', pos: [0.25, 1.8, 6.2], target: [0, 1.35, 0] },
  top: { label: 'Atas', pos: [0.2, 6.2, 2.2], target: [0, 1.1, 0] },
  closeup: { label: 'Close-Up Chip', pos: [1.85, 1.95, 2.55], target: [0, 1.32, 0] },
};

// Reusable zero-GC math scratchpads
const _dummy = new THREE.Object3D();
const _color = new THREE.Color();
const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _camGoalPos = new THREE.Vector3();
const _camGoalTarget = new THREE.Vector3();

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

interface FanUnit {
  rotor: THREE.Object3D;
  axis: 'x' | 'y' | 'z';
  speedMul: number;
}

interface FlowParticleSpec {
  path: THREE.CatmullRomCurve3;
  isHotFromT: number;
  offset: number;
  speed: number;
}

interface SparkState {
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
}

interface SmokePuffState {
  sprite: THREE.Sprite;
  originX: number;
  originY: number;
  originZ: number;
  phase: number;
  driftX: number;
  driftZ: number;
  speed: number;
  maxScale: number;
}

interface ArcBoltState {
  line: THREE.Line;
  start: THREE.Vector3;
  end: THREE.Vector3;
  seed: number;
}

interface BubbleState {
  x: number;
  z: number;
  yMin: number;
  yMax: number;
  phase: number;
  speed: number;
  radius: number;
  isDrip?: boolean;
}

interface DynamicSceneRig {
  root: THREE.Group;
  fans: FanUnit[];
  glassMeshes: THREE.Object3D[];
  airflowGroup: THREE.Group;
  flowParticles: FlowParticleSpec[];
  intakeInstanced: THREE.InstancedMesh | null;
  exhaustInstanced: THREE.InstancedMesh | null;
  coolantPulseMeshes: Array<{
    mesh: THREE.Mesh;
    curve: THREE.Curve<THREE.Vector3>;
    offset: number;
    speed: number;
  }>;
  immersionLiftGroup: THREE.Group | null;
  immersionLiquidMesh: THREE.Mesh | null;
  immersionSiltMesh: THREE.InstancedMesh | null;
  bubbles: BubbleState[];
  bubbleInstanced: THREE.InstancedMesh | null;
  arcs: ArcBoltState[];
  sparks: SparkState[];
  sparkInstanced: THREE.InstancedMesh | null;
  smokePuffs: SmokePuffState[];
  steamPuffs: SmokePuffState[];
  disposeGeometries: THREE.BufferGeometry[];
  disposeMaterials: THREE.Material[];
}

function makeFanAssembly(
  radius: number,
  axis: 'x' | 'y' | 'z',
  frameMat: THREE.Material,
  bladeMat: THREE.Material,
  rgbMat: THREE.Material,
  roleMat: THREE.Material | null,
  disposeGeoms: THREE.BufferGeometry[]
): { group: THREE.Group; rotor: THREE.Group } {
  const group = new THREE.Group();

  // Outer square housing frame
  const outerGeo = new THREE.TorusGeometry(radius, radius * 0.14, 10, 28);
  disposeGeoms.push(outerGeo);
  const outer = new THREE.Mesh(outerGeo, frameMat);
  group.add(outer);

  // Glowing RGB inner ring
  const rgbRingGeo = new THREE.TorusGeometry(radius * 0.88, radius * 0.065, 8, 28);
  disposeGeoms.push(rgbRingGeo);
  const rgbRing = new THREE.Mesh(rgbRingGeo, rgbMat);
  group.add(rgbRing);

  // Role indicator subtle rim (blue for intake / orange-red for exhaust)
  if (roleMat) {
    const roleGeo = new THREE.TorusGeometry(radius * 1.03, radius * 0.032, 6, 24);
    disposeGeoms.push(roleGeo);
    const roleRim = new THREE.Mesh(roleGeo, roleMat);
    group.add(roleRim);
  }

  // Spinning rotor hub + 7 curved blades
  const rotor = new THREE.Group();
  const hubGeo = new THREE.CylinderGeometry(radius * 0.24, radius * 0.24, radius * 0.22, 16);
  hubGeo.rotateX(Math.PI / 2);
  disposeGeoms.push(hubGeo);
  const hub = new THREE.Mesh(hubGeo, rgbMat);
  rotor.add(hub);

  const bladeGeo = new THREE.BoxGeometry(radius * 0.62, radius * 0.19, radius * 0.045);
  disposeGeoms.push(bladeGeo);
  for (let i = 0; i < 7; i++) {
    const angle = (i / 7) * Math.PI * 2;
    const pivot = new THREE.Group();
    pivot.rotation.z = angle;
    const blade = new THREE.Mesh(bladeGeo, bladeMat);
    blade.position.x = radius * 0.48;
    blade.rotation.x = 0.45;
    pivot.add(blade);
    rotor.add(pivot);
  }
  group.add(rotor);

  // Align local Z normal to desired axis
  if (axis === 'x') {
    group.rotation.y = Math.PI / 2;
  } else if (axis === 'y') {
    group.rotation.x = -Math.PI / 2;
  }

  return { group, rotor };
}

function createArrowStreamInstanced(
  count: number,
  mat: THREE.Material,
  disposeGeoms: THREE.BufferGeometry[]
): THREE.InstancedMesh {
  const coneGeo = new THREE.ConeGeometry(0.055, 0.19, 8);
  coneGeo.rotateX(Math.PI / 2);
  disposeGeoms.push(coneGeo);
  const mesh = new THREE.InstancedMesh(coneGeo, mat, count);
  mesh.frustumCulled = false; // dynamic per-frame trajectories
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  return mesh;
}

/**
 * Builds a dead-straight orthogonal hardline acrylic tube run with chrome 90-degree
 * rotary elbow fittings and compression collars at every vertex, returning a
 * CurvePath<Vector3> for linear coolant flow beads along the straight segments.
 */
function buildStraightHardlineRun(
  parent: THREE.Object3D,
  waypoints: [number, number, number][],
  tubeRadius: number,
  tubeMat: THREE.Material,
  fittingMat: THREE.Material,
  disposeGeoms: THREE.BufferGeometry[]
): THREE.CurvePath<THREE.Vector3> {
  const path = new THREE.CurvePath<THREE.Vector3>();
  const pts = waypoints.map((w) => new THREE.Vector3(w[0], w[1], w[2]));
  const up = new THREE.Vector3(0, 1, 0);

  const elbowGeo = new THREE.SphereGeometry(tubeRadius * 1.48, 12, 12);
  const collarGeo = new THREE.CylinderGeometry(tubeRadius * 1.52, tubeRadius * 1.52, tubeRadius * 1.8, 14);
  disposeGeoms.push(elbowGeo, collarGeo);

  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const dir = new THREE.Vector3().subVectors(b, a);
    const len = dir.length();
    if (len < 0.001) continue;

    path.add(new THREE.LineCurve3(a.clone(), b.clone()));

    const segGeo = new THREE.CylinderGeometry(tubeRadius, tubeRadius, len, 14);
    disposeGeoms.push(segGeo);
    const segMesh = new THREE.Mesh(segGeo, tubeMat);
    segMesh.position.copy(a).addScaledVector(dir, 0.5);
    segMesh.quaternion.setFromUnitVectors(up, dir.clone().normalize());
    parent.add(segMesh);

    // Chrome compression collars near both ends of longer straight spans
    if (len > tubeRadius * 5.2) {
      const unitDir = dir.clone().normalize();
      for (const dOff of [tubeRadius * 1.7, len - tubeRadius * 1.7]) {
        const collar = new THREE.Mesh(collarGeo, fittingMat);
        collar.position.copy(a).addScaledVector(unitDir, dOff);
        collar.quaternion.setFromUnitVectors(up, unitDir);
        parent.add(collar);
      }
    }
  }

  // Chrome port & 90-degree rotary elbow joint spheres at every waypoint
  for (let i = 0; i < pts.length; i++) {
    const elbow = new THREE.Mesh(elbowGeo, fittingMat);
    elbow.position.copy(pts[i]);
    parent.add(elbow);
  }

  return path;
}

export const Cooling3DViewport: React.FC<Cooling3DViewportProps> = ({
  build,
  cooling,
  fluid,
  metrics,
  workloadPct,
  flowEfficiencyPct,
  isPaused,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);

  const [rgbTheme, setRgbTheme] = useState<RgbThemeId>('crimson');
  const [cameraPreset, setCameraPreset] = useState<CameraPresetId>('iso');
  const [showAirflow, setShowAirflow] = useState<boolean>(true);
  const [showGlass, setShowGlass] = useState<boolean>(true);
  const [isSubmerged, setIsSubmerged] = useState<boolean>(true);
  const [dockCollapsed, setDockCollapsed] = useState<boolean>(false);

  // Sync mutable props/UI state into ref so WebGL renderer never unmounts on slider/state changes
  const stateRef = useRef({
    build,
    cooling,
    fluid,
    metrics,
    workloadPct,
    flowEfficiencyPct,
    isPaused,
    rgbTheme,
    showAirflow,
    showGlass,
    isSubmerged,
    cameraPreset,
    cameraTransitionActive: false,
  });

  stateRef.current.build = build;
  stateRef.current.cooling = cooling;
  stateRef.current.fluid = fluid;
  stateRef.current.metrics = metrics;
  stateRef.current.workloadPct = workloadPct;
  stateRef.current.flowEfficiencyPct = flowEfficiencyPct;
  stateRef.current.isPaused = isPaused;
  stateRef.current.rgbTheme = rgbTheme;
  stateRef.current.showAirflow = showAirflow;
  stateRef.current.showGlass = showGlass;
  stateRef.current.isSubmerged = isSubmerged;

  // Trigger camera transition when user clicks a preset button
  const handleSelectCameraPreset = (preset: CameraPresetId) => {
    setCameraPreset(preset);
    stateRef.current.cameraPreset = preset;
    stateRef.current.cameraTransitionActive = true;
  };

  // Trigger scene rebuild key when cooling topology or build category changes
  const sceneTopologyKey = `${cooling.id}:${build.category}:${fluid.id}`;
  const rebuildFnRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    rebuildFnRef.current?.();
  }, [sceneTopologyKey]);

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
    renderer.toneMappingExposure = 1.14;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth || 640, container.clientHeight || 420);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x070c17);
    scene.fog = new THREE.FogExp2(0x070c17, 0.042);

    // Mandatory studio environment reflection map (makes white satin, aluminum, copper & glass shine!)
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(
      42,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.1,
      65
    );
    camera.position.set(...CAMERA_PRESETS.iso.pos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...CAMERA_PRESETS.iso.target);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.minDistance = 2.0;
    controls.maxDistance = 13.5;
    controls.maxPolarAngle = Math.PI * 0.49;
    controls.addEventListener('start', () => {
      stateRef.current.cameraTransitionActive = false;
    });

    // Studio 3-point warm/cool lighting rig + dynamic RGB bounce light + short-circuit arc flash light
    const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x0f172a, 0.9);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff7ed, 1.85);
    keyLight.position.set(5.5, 8.5, 6.0);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 22;
      keyLight.shadow.camera.left = -5.5;
      keyLight.shadow.camera.right = 5.5;
      keyLight.shadow.camera.top = 5.5;
      keyLight.shadow.camera.bottom = -5.5;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.95);
    rimLight.position.set(-6.0, 4.5, -5.0);
    scene.add(rimLight);

    const rgbPointLight = new THREE.PointLight(0xff1e56, 3.0, 7.5, 1.6);
    rgbPointLight.position.set(0, 1.5, 0.4);
    scene.add(rgbPointLight);

    const arcFlashLight = new THREE.PointLight(0xfef08a, 0, 8.0, 1.5);
    arcFlashLight.position.set(0, 1.4, 0.2);
    scene.add(arcFlashLight);

    // Textures & shared PBR palette
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const textures = createCoolingTextureBundle(maxAniso);
    const palette = createCoolingMaterialPalette(textures, isSoftwareGl);

    // Calibrated Engineering Lab Floor + Contact Shadow Grounding
    const floorGeo = new THREE.PlaneGeometry(34, 34);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x0a101d,
      roughness: 0.78,
      metalness: 0.18,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.01;
    floor.receiveShadow = !isSoftwareGl;
    scene.add(floor);

    const gridHelper = new THREE.GridHelper(22, 28, 0x1e293b, 0x111827);
    gridHelper.position.y = 0.005;
    scene.add(gridHelper);

    const contactShadowGeo = new THREE.PlaneGeometry(5.6, 5.6);
    const contactShadowMat = new THREE.MeshBasicMaterial({
      map: textures.contactShadowMap,
      transparent: true,
      depthWrite: false,
      opacity: 0.65,
    });
    const contactShadow = new THREE.Mesh(contactShadowGeo, contactShadowMat);
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.y = 0.012;
    scene.add(contactShadow);

    let currentRig: DynamicSceneRig | null = null;
    let currentLiftOffset = 0;

    const disposeRig = (rig: DynamicSceneRig | null) => {
      if (!rig) return;
      scene.remove(rig.root);
      rig.disposeGeometries.forEach((g) => g.dispose());
      rig.disposeMaterials.forEach((m) => m.dispose());
    };

    const buildActiveScene = () => {
      disposeRig(currentRig);
      const s = stateRef.current;
      const mode = s.cooling.id;
      const root = new THREE.Group();
      const fans: FanUnit[] = [];
      const glassMeshes: THREE.Object3D[] = [];
      const airflowGroup = new THREE.Group();
      const flowParticles: FlowParticleSpec[] = [];
      const coolantPulseMeshes: DynamicSceneRig['coolantPulseMeshes'] = [];
      const disposeGeometries: THREE.BufferGeometry[] = [];
      const disposeMaterials: THREE.Material[] = [];
      const bubbles: BubbleState[] = [];
      const arcs: ArcBoltState[] = [];
      const sparks: SparkState[] = [];
      const smokePuffs: SmokePuffState[] = [];
      const steamPuffs: SmokePuffState[] = [];

      let intakeInstanced: THREE.InstancedMesh | null = null;
      let exhaustInstanced: THREE.InstancedMesh | null = null;
      let immersionLiftGroup: THREE.Group | null = null;
      let immersionLiquidMesh: THREE.Mesh | null = null;
      let immersionSiltMesh: THREE.InstancedMesh | null = null;
      let bubbleInstanced: THREE.InstancedMesh | null = null;
      let sparkInstanced: THREE.InstancedMesh | null = null;

      const addBox = (
        parent: THREE.Object3D,
        w: number,
        h: number,
        d: number,
        x: number,
        y: number,
        z: number,
        mat: THREE.Material,
        castShadow = true
      ) => {
        const g = new THREE.BoxGeometry(w, h, d);
        disposeGeometries.push(g);
        const m = new THREE.Mesh(g, mat);
        m.position.set(x, y, z);
        if (!isSoftwareGl && castShadow) {
          m.castShadow = true;
          m.receiveShadow = true;
        }
        parent.add(m);
        return m;
      };

      // =====================================================================
      // 1. WHITE PANORAMIC HIGH-END PC (AIR COOLING PC & WATERCOOLING PC)
      //    Inspired by BuildCores White Fishtank + Intake/Exhaust Diagram
      // =====================================================================
      if (mode === 'air-pc' || mode === 'water-pc') {
        const isWater = mode === 'water-pc';
        const caseW = 2.7;
        const caseH = 2.65;
        const caseD = 1.45;
        const baseY = 0.14;

        // 4 rubber/aluminum feet
        for (const fx of [-1.05, 1.05]) {
          for (const fz of [-0.52, 0.52]) {
            addBox(root, 0.28, 0.14, 0.24, fx, 0.07, fz, palette.whiteCaseTrim);
          }
        }

        // Matte White Satin Panoramic Chassis Shell (Bottom, Top, Back, Right Spine)
        addBox(root, caseW, 0.14, caseD, 0, baseY + 0.07, 0, palette.whiteCaseSatin);
        addBox(root, caseW, 0.14, caseD, 0, baseY + caseH - 0.07, 0, palette.whiteCaseSatin);
        // Back wall behind motherboard
        addBox(root, caseW, caseH, 0.12, 0, baseY + caseH / 2, -caseD / 2 + 0.06, palette.whiteCaseSatin);
        // Rear left I/O frame
        addBox(root, 0.1, caseH, caseD, -caseW / 2 + 0.05, baseY + caseH / 2, 0, palette.whiteCaseTrim);
        // Bottom PSU Chamber perforated deck
        addBox(root, caseW - 0.22, 0.04, caseD - 0.22, 0, baseY + 0.16, 0, palette.perforatedMesh, false);
        // Top exhaust perforated mesh
        addBox(root, caseW - 0.36, 0.04, caseD - 0.3, 0, baseY + caseH + 0.01, 0, palette.perforatedMesh, false);

        // Rear-right perforated intake vent cutout on back wall (directly behind the 3 side intake fans)
        addBox(root, 0.66, 2.08, 0.14, 0.96, baseY + 1.24, -caseD / 2 + 0.06, palette.perforatedMesh, false);
        // Rear-left perforated exhaust vent cutout (directly behind the rear exhaust fan)
        addBox(root, 0.12, 0.66, 0.66, -caseW / 2 + 0.05, baseY + 1.62, -0.06, palette.perforatedMesh, false);

        // Front-Right I/O chamfered base accents
        addBox(root, 0.55, 0.12, 0.12, 0.85, baseY + 0.07, caseD / 2 - 0.04, palette.darkChassisSteel);

        // Motherboard PCB mounted on back tray
        addBox(root, 1.38, 1.62, 0.06, -0.35, baseY + 1.35, -0.52, palette.pcbBoard);
        // White/Silver VRM Heatsink armor on motherboard
        addBox(root, 0.22, 0.72, 0.16, -0.92, baseY + 1.56, -0.44, palette.brushedAluminum);
        addBox(root, 0.62, 0.18, 0.16, -0.44, baseY + 1.98, -0.44, palette.brushedAluminum);

        // 4× Vertical RGB RAM Sticks
        for (let r = 0; r < 4; r++) {
          const rx = 0.06 + r * 0.075;
          addBox(root, 0.032, 0.54, 0.14, rx, baseY + 1.54, -0.42, palette.gunmetalShroud);
          addBox(root, 0.034, 0.54, 0.045, rx, baseY + 1.54, -0.33, palette.rgbAccent, false);
        }

        // Bottom PSU Unit tucked in rear chamber (keeps bottom intake fan path clear)
        addBox(root, 0.62, 0.3, 0.42, -0.9, baseY + 0.34, -0.38, palette.darkChassisSteel);
        addBox(root, 0.36, 0.14, 0.03, -0.9, baseY + 0.34, -0.16, palette.lcdScreen, false);

        if (!isWater) {
          // AIR COOLING PC: Flagship Vertically-Mounted Triple-Fan GPU
          const gpuGroup = new THREE.Group();
          gpuGroup.position.set(-0.22, baseY + 0.72, 0.12);
          addBox(gpuGroup, 1.52, 0.54, 0.22, 0, 0, 0, palette.gunmetalShroud);
          addBox(gpuGroup, 1.54, 0.045, 0.24, 0, 0.28, 0, palette.brushedAluminum);
          addBox(gpuGroup, 1.44, 0.035, 0.04, 0, 0.28, 0.12, palette.rgbAccent, false);
          addBox(gpuGroup, 1.28, 0.04, 0.05, 0, 0.23, -0.08, palette.polishedCopper);
          addBox(gpuGroup, 0.46, 0.28, 0.05, -0.1, 0, -0.12, palette.chipDieHeat, false);

          for (let gf = -1; gf <= 1; gf++) {
            const fan = makeFanAssembly(
              0.2,
              'z',
              palette.darkChassisSteel,
              palette.rubberBlack,
              palette.rgbSecondary,
              null,
              disposeGeometries
            );
            fan.group.position.set(gf * 0.46, 0, 0.12);
            gpuGroup.add(fan.group);
            fans.push({ rotor: fan.rotor, axis: 'z', speedMul: 1.2 });
          }
          root.add(gpuGroup);

          // Dual-Tower Brushed Aluminum CPU Heatsink with InstancedMesh Fin Stack (28 fins)
          const finGeo = new THREE.BoxGeometry(0.56, 0.012, 0.44);
          disposeGeometries.push(finGeo);
          const finCount = 28;
          const finInst = new THREE.InstancedMesh(finGeo, palette.brushedAluminum, finCount);
          for (let i = 0; i < finCount; i++) {
            _dummy.position.set(-0.44, baseY + 1.24 + i * 0.022, -0.16);
            _dummy.rotation.set(0, 0, 0);
            _dummy.scale.set(1, 1, 1);
            _dummy.updateMatrix();
            finInst.setMatrixAt(i, _dummy.matrix);
          }
          finInst.instanceMatrix.needsUpdate = true;
          finInst.computeBoundingSphere();
          root.add(finInst);

          // 4 Polished Copper Heatpipes
          for (let hp = 0; hp < 4; hp++) {
            const curve = new THREE.CatmullRomCurve3([
              new THREE.Vector3(-0.56 + hp * 0.08, baseY + 1.48, -0.46),
              new THREE.Vector3(-0.56 + hp * 0.08, baseY + 1.28, -0.22),
              new THREE.Vector3(-0.56 + hp * 0.08, baseY + 1.88, -0.16),
            ]);
            const pipeGeo = new THREE.TubeGeometry(curve, 14, 0.022, 8, false);
            disposeGeometries.push(pipeGeo);
            root.add(new THREE.Mesh(pipeGeo, palette.polishedCopper));
          }
          // Glowing CPU thermal die block
          addBox(root, 0.28, 0.28, 0.09, -0.44, baseY + 1.52, -0.44, palette.chipDieHeat, false);

          // CPU Tower Push Fan (pushes air right -> left toward rear exhaust)
          const cpuFan = makeFanAssembly(
            0.25,
            'x',
            palette.whiteCaseTrim,
            palette.whiteCaseSatin,
            palette.rgbAccent,
            null,
            disposeGeometries
          );
          cpuFan.group.position.set(-0.12, baseY + 1.55, -0.16);
          root.add(cpuFan.group);
          fans.push({ rotor: cpuFan.rotor, axis: 'x', speedMul: 1.35 });
        } else {
          // =================================================================
          // CUSTOM OPEN-LOOP HARDLINE WATERCOOLING PC (Radium PCs Style!)
          // Top 360mm Radiator + Fans -> Straight Pipe -> Pump/Reservoir
          // -> Straight Pipe -> GPU Waterblock -> Straight Pipe -> CPU Block
          // -> Straight Pipe -> Back to Top 360mm Radiator! (ZERO ZIGZAG!)
          // =================================================================
          const radY = baseY + caseH - 0.2; // 2.59
          const radBotY = radY - 0.07; // 2.52

          // 360mm White Top Radiator + Instanced Aluminum Fin Core
          addBox(root, 2.04, 0.14, 0.56, -0.06, radY, -0.06, palette.whiteCaseSatin);
          const radFinGeo = new THREE.BoxGeometry(0.014, 0.1, 0.48);
          disposeGeometries.push(radFinGeo);
          const radFinCount = 48;
          const radFins = new THREE.InstancedMesh(radFinGeo, palette.brushedAluminum, radFinCount);
          for (let i = 0; i < radFinCount; i++) {
            _dummy.position.set(-1.0 + i * 0.04, radY, -0.06);
            _dummy.rotation.set(0, 0, 0);
            _dummy.scale.set(1, 1, 1);
            _dummy.updateMatrix();
            radFins.setMatrixAt(i, _dummy.matrix);
          }
          radFins.instanceMatrix.needsUpdate = true;
          radFins.computeBoundingSphere();
          root.add(radFins);

          // Horizontal Flagship GPU with Full-Cover Acrylic + Copper Waterblock
          const gpuY = baseY + 0.84; // 0.98
          const gpuGroup = new THREE.Group();
          gpuGroup.position.set(-0.34, gpuY, -0.04);
          // White brushed backplate + PCB + acrylic coolant block
          addBox(gpuGroup, 1.36, 0.04, 0.54, 0, 0.06, 0, palette.whiteCaseSatin);
          addBox(gpuGroup, 1.32, 0.07, 0.5, 0, 0.0, 0, palette.coolantHotMat, false);
          addBox(gpuGroup, 0.36, 0.08, 0.34, -0.08, -0.01, 0, palette.polishedCopper);
          addBox(gpuGroup, 1.34, 0.03, 0.04, 0, 0.05, 0.27, palette.rgbAccent, false);
          addBox(gpuGroup, 0.32, 0.04, 0.24, -0.08, 0.01, -0.04, palette.chipDieHeat, false);
          // Acrylic manifold terminal block at front-left of GPU (x = -0.44 world, z = +0.16 world)
          addBox(gpuGroup, 0.22, 0.16, 0.18, -0.1, 0, 0.2, palette.chromeFitting);
          root.add(gpuGroup);

          // Acrylic + Nickel CPU Waterblock mounted cleanly on motherboard
          const cpuY = baseY + 1.56; // 1.70
          addBox(root, 0.44, 0.4, 0.18, -0.44, cpuY, -0.34, palette.chromeFitting);
          addBox(root, 0.34, 0.3, 0.06, -0.44, cpuY, -0.24, palette.coolantHotMat, false);
          addBox(root, 0.46, 0.03, 0.2, -0.44, cpuY + 0.21, -0.34, palette.rgbAccent, false);
          addBox(root, 0.26, 0.26, 0.07, -0.44, cpuY, -0.45, palette.chipDieHeat, false);

          // Vertical Cylindrical Pump / Reservoir Combo on Right Showcase Spine (x = 0.78, z = 0.16)
          const resX = 0.78;
          const resZ = 0.16;
          // D5 Pump Housing Base
          addBox(root, 0.34, 0.24, 0.34, resX, baseY + 0.46, resZ, palette.darkChassisSteel);
          addBox(root, 0.36, 0.03, 0.36, resX, baseY + 0.58, resZ, palette.rgbSecondary, false);
          // Cylindrical Coolant Column
          const resGeo = new THREE.CylinderGeometry(0.145, 0.145, 0.84, 24);
          disposeGeometries.push(resGeo);
          const resCore = new THREE.Mesh(resGeo, palette.coolantColdMat);
          resCore.position.set(resX, baseY + 1.02, resZ);
          root.add(resCore);
          // Outer acrylic wall + chrome caps
          const capGeo = new THREE.CylinderGeometry(0.165, 0.165, 0.08, 24);
          disposeGeometries.push(capGeo);
          const topCap = new THREE.Mesh(capGeo, palette.chromeFitting);
          topCap.position.set(resX, baseY + 1.46, resZ);
          root.add(topCap);
          const botCap = new THREE.Mesh(capGeo, palette.chromeFitting);
          botCap.position.set(resX, baseY + 0.6, resZ);
          root.add(botCap);

          // 4 DEAD-STRAIGHT ORTHOGONAL HARDLINE RUNS WITH CHROME 90° FITTINGS:
          // Run 1: Top Radiator (Right Outlet) -> Straight Down & Forward -> Pump/Reservoir Top Inlet
          const runRadToRes = buildStraightHardlineRun(
            root,
            [
              [resX, radBotY, -0.06],
              [resX, baseY + 1.78, -0.06],
              [resX, baseY + 1.78, resZ],
              [resX, baseY + 1.5, resZ],
            ],
            0.036,
            palette.coolantColdMat,
            palette.chromeFitting,
            disposeGeometries
          );

          // Run 2: Pump/Reservoir Bottom Outlet -> Straight Horizontal Left -> Straight Up -> GPU Waterblock Inlet
          const gpuPortX = -0.44;
          const runResToGpu = buildStraightHardlineRun(
            root,
            [
              [resX - 0.16, baseY + 0.46, resZ],
              [gpuPortX, baseY + 0.46, resZ],
              [gpuPortX, gpuY - 0.08, resZ],
            ],
            0.036,
            palette.coolantColdMat,
            palette.chromeFitting,
            disposeGeometries
          );

          // Run 3: GPU Waterblock Top Outlet -> Straight Up -> Straight Back -> CPU Waterblock Inlet
          const runGpuToCpu = buildStraightHardlineRun(
            root,
            [
              [gpuPortX, gpuY + 0.08, resZ],
              [gpuPortX, cpuY - 0.04, resZ],
              [gpuPortX, cpuY - 0.04, -0.22],
            ],
            0.036,
            palette.coolantHotMat,
            palette.chromeFitting,
            disposeGeometries
          );

          // Run 4: CPU Waterblock Left Outlet -> Straight Left -> Straight Up -> Top Radiator Left Inlet
          const radLeftX = -0.94;
          const runCpuToRad = buildStraightHardlineRun(
            root,
            [
              [-0.58, cpuY + 0.04, -0.22],
              [radLeftX, cpuY + 0.04, -0.22],
              [radLeftX, cpuY + 0.04, -0.06],
              [radLeftX, radBotY, -0.06],
            ],
            0.036,
            palette.coolantHotMat,
            palette.chromeFitting,
            disposeGeometries
          );

          // Animated glowing coolant beads gliding cleanly along each straight hardline run
          const beadGeo = new THREE.SphereGeometry(0.052, 10, 10);
          disposeGeometries.push(beadGeo);
          const coldRuns = [runRadToRes, runResToGpu];
          const hotRuns = [runGpuToCpu, runCpuToRad];
          coldRuns.forEach((curve, rIdx) => {
            for (let b = 0; b < 3; b++) {
              const cm = new THREE.Mesh(beadGeo, palette.coolantColdMat);
              root.add(cm);
              coolantPulseMeshes.push({
                mesh: cm,
                curve,
                offset: (b / 3 + rIdx * 0.17) % 1,
                speed: 0.45,
              });
            }
          });
          hotRuns.forEach((curve, rIdx) => {
            for (let b = 0; b < 3; b++) {
              const hm = new THREE.Mesh(beadGeo, palette.coolantHotMat);
              root.add(hm);
              coolantPulseMeshes.push({
                mesh: hm,
                curve,
                offset: (b / 3 + rIdx * 0.17) % 1,
                speed: 0.45,
              });
            }
          });
        }

        // COMPLETE INTAKE & EXHAUST RGB CASE FANS:
        // 3× Rear-Right Side INTAKE RGB Fans (pull cool air from perforated back-right mesh -Z into case +Z)
        for (let i = 0; i < 3; i++) {
          const fy = baseY + 0.56 + i * 0.66;
          const fan = makeFanAssembly(
            0.28,
            'z',
            palette.darkChassisSteel,
            palette.whiteCaseSatin,
            palette.rgbAccent,
            palette.intakeArrowMat,
            disposeGeometries
          );
          fan.group.position.set(0.96, fy, -0.56);
          root.add(fan.group);
          fans.push({ rotor: fan.rotor, axis: 'z', speedMul: 1.0 });
        }

        // 2× Bottom INTAKE RGB Fans on perforated floor deck (pull cool air UP from underneath case)
        for (const bx of [-0.26, 0.34]) {
          const fan = makeFanAssembly(
            0.25,
            'y',
            palette.whiteCaseTrim,
            palette.whiteCaseSatin,
            palette.rgbAccent,
            palette.intakeArrowMat,
            disposeGeometries
          );
          fan.group.position.set(bx, baseY + 0.2, 0.08);
          root.add(fan.group);
          fans.push({ rotor: fan.rotor, axis: 'y', speedMul: 1.05 });
        }

        // 3× Top EXHAUST RGB Fans (mounted right under Top 360mm Radiator in water-pc, exhausting UP +Y)
        for (let i = 0; i < 3; i++) {
          const fx = -0.68 + i * 0.62;
          const fan = makeFanAssembly(
            0.27,
            'y',
            palette.whiteCaseTrim,
            palette.whiteCaseSatin,
            palette.rgbAccent,
            palette.exhaustArrowMat,
            disposeGeometries
          );
          fan.group.position.set(fx, baseY + caseH - (isWater ? 0.34 : 0.2), -0.06);
          root.add(fan.group);
          fans.push({ rotor: fan.rotor, axis: 'y', speedMul: 1.15 });
        }

        // 1× Rear EXHAUST RGB Fan (Left Wall, exhausting LEFT -X)
        const rearFan = makeFanAssembly(
          0.28,
          'x',
          palette.darkChassisSteel,
          palette.whiteCaseSatin,
          palette.rgbAccent,
          palette.exhaustArrowMat,
          disposeGeometries
        );
        rearFan.group.position.set(-caseW / 2 + 0.14, baseY + 1.62, -0.06);
        root.add(rearFan.group);
        fans.push({ rotor: rearFan.rotor, axis: 'x', speedMul: 1.25 });

        // Panoramic Chamfered Tempered Glass Side + Front Panels (Toggleable Cutaway!)
        const frontGlass = addBox(
          root,
          2.15,
          caseH - 0.28,
          0.03,
          -0.24,
          baseY + caseH / 2,
          caseD / 2 - 0.02,
          palette.temperedGlass,
          false
        );
        frontGlass.renderOrder = 10;
        const cornerGlass = addBox(
          root,
          0.56,
          caseH - 0.28,
          0.03,
          1.08,
          baseY + caseH / 2,
          caseD / 2 - 0.22,
          palette.temperedGlass,
          false
        );
        cornerGlass.rotation.y = Math.PI / 4;
        cornerGlass.renderOrder = 11;
        const rightGlass = addBox(
          root,
          0.03,
          caseH - 0.28,
          0.95,
          caseW / 2 - 0.02,
          baseY + caseH / 2,
          -0.18,
          palette.temperedGlass,
          false
        );
        rightGlass.renderOrder = 12;
        glassMeshes.push(frontGlass, cornerGlass, rightGlass);

        // PHYSICALLY ACCURATE 3D AIRFLOW STREAMLINES:
        // Cold Blue INTAKE enters STRICTLY through the 3 Rear-Right Side Fans (-Z -> +Z)
        // and 2 Bottom Intake Fans (y=0 -> +Y) — NEVER through the solid glass panels!
        // Warm Orange/Red EXHAUST exits STRICTLY through the Rear Exhaust Fan (-X) & 3 Top Exhaust Fans (+Y)!
        const pcPaths: Array<{ pts: [number, number, number][]; hotAt: number }> = [
          // Side Intake Fan #1 (bottom) -> sweeps forward then left across GPU -> Rear Exhaust Fan
          {
            pts: [
              [0.96, baseY + 0.56, -1.16],
              [0.96, baseY + 0.56, -0.52],
              [0.45, baseY + 0.68, 0.06],
              [-0.48, baseY + 1.12, -0.02],
              [-1.25, baseY + 1.56, -0.06],
              [-1.92, baseY + 1.62, -0.06],
            ],
            hotAt: 0.54,
          },
          // Side Intake Fan #2 (middle) -> sweeps through CPU heatsink/block -> Rear Exhaust Fan
          {
            pts: [
              [0.96, baseY + 1.22, -1.16],
              [0.96, baseY + 1.22, -0.52],
              [0.32, baseY + 1.38, -0.18],
              [-0.44, baseY + 1.56, -0.16],
              [-1.25, baseY + 1.64, -0.06],
              [-1.92, baseY + 1.68, -0.06],
            ],
            hotAt: 0.52,
          },
          // Side Intake Fan #3 (top) -> feeds right-most Top Exhaust Fan / Top Radiator
          {
            pts: [
              [0.96, baseY + 1.88, -1.16],
              [0.96, baseY + 1.88, -0.52],
              [0.56, baseY + 2.08, -0.1],
              [0.56, baseY + caseH - 0.06, -0.06],
              [0.56, baseY + caseH + 0.78, -0.06],
            ],
            hotAt: 0.58,
          },
          // Bottom Intake Fan (left) -> rises through GPU & CPU -> Left Top Exhaust Fan / Top Radiator
          {
            pts: [
              [-0.26, 0.02, 0.08],
              [-0.26, baseY + 0.24, 0.08],
              [-0.3, baseY + 0.96, 0.02],
              [-0.64, baseY + 2.02, -0.06],
              [-0.68, baseY + caseH + 0.78, -0.06],
            ],
            hotAt: 0.54,
          },
          // Bottom Intake Fan (right) -> rises past GPU/RAM -> Center Top Exhaust Fan / Top Radiator
          {
            pts: [
              [0.34, 0.02, 0.08],
              [0.34, baseY + 0.24, 0.08],
              [0.14, baseY + 1.06, 0.0],
              [-0.06, baseY + 2.04, -0.06],
              [-0.06, baseY + caseH + 0.78, -0.06],
            ],
            hotAt: 0.55,
          },
        ];

        pcPaths.forEach((p, idx) => {
          const curve = new THREE.CatmullRomCurve3(p.pts.map((v) => new THREE.Vector3(...v)));
          const ribbonGeo = new THREE.TubeGeometry(curve, 24, 0.012, 6, false);
          disposeGeometries.push(ribbonGeo);
          const ribbonMat = new THREE.MeshBasicMaterial({
            color: idx < 2 ? 0x38bdf8 : 0xfb923c,
            transparent: true,
            opacity: 0.22,
          });
          disposeMaterials.push(ribbonMat);
          airflowGroup.add(new THREE.Mesh(ribbonGeo, ribbonMat));

          for (let k = 0; k < 5; k++) {
            flowParticles.push({
              path: curve,
              isHotFromT: p.hotAt,
              offset: (k / 5 + idx * 0.11) % 1,
              speed: 0.38,
            });
          }
        });
      }

      // =====================================================================
      // 2. AIR COOLING SERVER & DIRECT-TO-CHIP (D2C)
      //    Inspired by White-and-Black 8× GPU Open-Lid AI Node + Corbel R4L Racks!
      // =====================================================================
      else if (mode === 'air-server' || mode === 'direct-to-chip') {
        const isD2C = mode === 'direct-to-chip';

        // Raised perforated datacenter Cold Aisle floor deck
        addBox(root, 6.2, 0.12, 3.6, 0, 0.06, 0, palette.perforatedMesh);

        // WHITE-AND-BLACK OPEN-LID 8× GPU AI SERVER NODE (Center-Left, matching image_1142395c & image_11b46315!)
        const nodeGroup = new THREE.Group();
        nodeGroup.position.set(isD2C ? -1.05 : 0, 0.12, 0.25);

        // Satin White Outer Server Chassis
        addBox(nodeGroup, 2.95, 0.62, 2.05, 0, 0.31, 0, palette.whiteCaseSatin);
        // Hollow Dark Interior Tub
        addBox(nodeGroup, 2.75, 0.44, 1.82, 0, 0.42, 0.02, palette.darkChassisSteel);
        // Dark Hinged Open Top Lid with White Accent Panel & Glowing Diagonal RGB Stripes!
        const lidPivot = new THREE.Group();
        lidPivot.position.set(0, 0.62, -1.02);
        lidPivot.rotation.x = -1.12;
        addBox(lidPivot, 2.95, 0.08, 2.02, 0, 0.04, 1.01, palette.darkChassisSteel);
        addBox(lidPivot, 1.85, 0.02, 1.15, -0.22, 0.09, 1.0, palette.whiteCaseTrim);
        for (let st = 0; st < 8; st++) {
          addBox(lidPivot, 0.11, 0.025, 0.78, -0.94 + st * 0.2, 0.105, 1.0, palette.rgbAccent, false);
        }
        glassMeshes.push(lidPivot);
        nodeGroup.add(lidPivot);

        // Front White/Black Server Bezel + Status Power Button
        addBox(nodeGroup, 2.96, 0.24, 0.34, 0, 0.56, 0.86, palette.whiteCaseSatin);
        addBox(nodeGroup, 1.9, 0.08, 0.12, 0, 0.68, 0.86, palette.darkChassisSteel);

        // 8 PARALLEL HIGH-END AI GPUs (White Shrouds + Glowing Magenta/RGB Top Spines!)
        for (let g = 0; g < 8; g++) {
          const gx = -1.15 + g * 0.225;
          addBox(nodeGroup, 0.165, 0.42, 1.16, gx, 0.58, -0.02, palette.whiteCaseSatin);
          addBox(nodeGroup, 0.06, 0.04, 0.98, gx, 0.805, -0.02, palette.rgbAccent, false);
          // Glowing die indicator on side of each GPU
          addBox(nodeGroup, 0.17, 0.14, 0.24, gx, 0.56, -0.1, palette.chipDieHeat, false);
        }

        // Right-side Dual CPU Tower Heatsinks + ECC RAM + 6000W PSU OLED Module
        addBox(nodeGroup, 0.62, 0.34, 0.68, 0.96, 0.52, -0.45, palette.darkChassisSteel);
        addBox(nodeGroup, 0.42, 0.03, 0.48, 0.96, 0.7, -0.45, palette.lcdScreen, false);
        for (let c = 0; c < 2; c++) {
          addBox(nodeGroup, 0.34, 0.38, 0.26, 0.92, 0.55, 0.14 + c * 0.34, palette.brushedAluminum);
        }

        // Front Intake Fans (Air Cooling Server) vs Direct-to-Chip Copper/Pink Coolant Manifolds (D2C)
        if (!isD2C) {
          for (let f = 0; f < 4; f++) {
            const fan = makeFanAssembly(
              0.2,
              'z',
              palette.darkChassisSteel,
              palette.gunmetalShroud,
              palette.rgbSecondary,
              palette.intakeArrowMat,
              disposeGeometries
            );
            fan.group.position.set(-1.0 + f * 0.66, 0.32, 1.05);
            nodeGroup.add(fan.group);
            fans.push({ rotor: fan.rotor, axis: 'z', speedMul: 1.65 });
          }

          // Rear Hot Aisle Exhaust Fans
          for (let f = 0; f < 4; f++) {
            const fan = makeFanAssembly(
              0.19,
              'z',
              palette.darkChassisSteel,
              palette.gunmetalShroud,
              palette.rgbAccent,
              palette.exhaustArrowMat,
              disposeGeometries
            );
            fan.group.position.set(-1.0 + f * 0.66, 0.32, -1.04);
            nodeGroup.add(fan.group);
            fans.push({ rotor: fan.rotor, axis: 'z', speedMul: 1.75 });
          }

          // Cold Aisle -> Strictly through 4 Front Intake Fans -> 8× GPU -> Strictly out 4 Rear Exhaust Fans (cleanly below open top lid)
          for (let i = 0; i < 4; i++) {
            const fx = -1.0 + i * 0.66;
            const curve = new THREE.CatmullRomCurve3([
              new THREE.Vector3(fx, 0.44, 2.08),
              new THREE.Vector3(fx, 0.44, 1.3),
              new THREE.Vector3(fx, 0.52, 0.25),
              new THREE.Vector3(fx, 0.44, -0.79),
              new THREE.Vector3(fx, 0.44, -1.78),
            ]);
            for (let k = 0; k < 4; k++) {
              flowParticles.push({
                path: curve,
                isHotFromT: 0.5,
                offset: (k / 4 + i * 0.14) % 1,
                speed: 0.52,
              });
            }
          }
        } else {
          // DIRECT-TO-CHIP LIQUID MANIFOLD PIPES across all 8 GPUs (matching image_1142395c pink/copper twin manifolds!)
          const coldManifold = new THREE.CatmullRomCurve3([
            new THREE.Vector3(-1.22, 0.85, -0.52),
            new THREE.Vector3(0.55, 0.85, -0.52),
            new THREE.Vector3(1.55, 0.85, -0.52),
            new THREE.Vector3(1.85, 0.42, -0.4),
          ]);
          const hotManifold = new THREE.CatmullRomCurve3([
            new THREE.Vector3(-1.22, 0.85, -0.34),
            new THREE.Vector3(0.55, 0.85, -0.34),
            new THREE.Vector3(1.55, 0.85, -0.34),
            new THREE.Vector3(1.85, 0.92, -0.2),
          ]);
          const coldGeo = new THREE.TubeGeometry(coldManifold, 24, 0.036, 10, false);
          const hotGeo = new THREE.TubeGeometry(hotManifold, 24, 0.036, 10, false);
          disposeGeometries.push(coldGeo, hotGeo);
          nodeGroup.add(new THREE.Mesh(coldGeo, palette.coolantColdMat));
          nodeGroup.add(new THREE.Mesh(hotGeo, palette.coolantHotMat));

          // Chrome quick-disconnect fittings into each of the 8 GPUs
          for (let g = 0; g < 8; g++) {
            const gx = -1.15 + g * 0.225;
            addBox(nodeGroup, 0.06, 0.1, 0.06, gx, 0.81, -0.52, palette.chromeFitting);
            addBox(nodeGroup, 0.06, 0.1, 0.06, gx, 0.81, -0.34, palette.chromeFitting);
          }

          // Companion CDU Cabinet + External Dry Cooler (Zero Evaporation!) on the Right
          const cduGroup = new THREE.Group();
          cduGroup.position.set(1.38, 0.12, -0.05);
          addBox(cduGroup, 0.95, 2.05, 1.25, 0, 1.025, 0, palette.darkChassisSteel);
          addBox(cduGroup, 0.98, 0.04, 0.05, 0, 1.98, 0.63, palette.rgbSecondary, false);
          addBox(cduGroup, 0.04, 1.96, 0.04, -0.47, 1.02, 0.63, palette.rgbSecondary, false);
          addBox(cduGroup, 0.04, 1.96, 0.04, 0.47, 1.02, 0.63, palette.rgbSecondary, false);
          addBox(cduGroup, 0.62, 0.34, 0.04, 0, 1.56, 0.63, palette.lcdScreen, false);
          root.add(cduGroup);

          // External Dry Cooler Unit beside CDU
          const dryGroup = new THREE.Group();
          dryGroup.position.set(2.58, 0.12, -0.05);
          addBox(dryGroup, 1.05, 1.75, 1.25, 0, 0.875, 0, palette.whiteCaseSatin);
          addBox(dryGroup, 0.92, 0.06, 1.12, 0, 1.78, 0, palette.perforatedMesh);
          for (let df = 0; df < 2; df++) {
            const fan = makeFanAssembly(
              0.36,
              'z',
              palette.darkChassisSteel,
              palette.brushedAluminum,
              palette.rgbSecondary,
              palette.exhaustArrowMat,
              disposeGeometries
            );
            fan.group.position.set(0, 0.52 + df * 0.78, 0.64);
            dryGroup.add(fan.group);
            fans.push({ rotor: fan.rotor, axis: 'z', speedMul: 1.25 });
          }
          root.add(dryGroup);

          // Animated coolant pulses flowing Node <-> CDU <-> Dry Cooler
          const beadGeo = new THREE.SphereGeometry(0.058, 10, 10);
          disposeGeometries.push(beadGeo);
          const worldHot = new THREE.CatmullRomCurve3([
            new THREE.Vector3(-2.1, 0.98, -0.1),
            new THREE.Vector3(0.45, 0.98, -0.1),
            new THREE.Vector3(1.38, 1.05, -0.05),
            new THREE.Vector3(2.58, 1.32, -0.05),
          ]);
          const worldCold = new THREE.CatmullRomCurve3([
            new THREE.Vector3(2.58, 0.45, -0.05),
            new THREE.Vector3(1.38, 0.45, -0.05),
            new THREE.Vector3(0.45, 0.96, -0.28),
            new THREE.Vector3(-2.1, 0.96, -0.28),
          ]);
          for (let b = 0; b < 5; b++) {
            const hm = new THREE.Mesh(beadGeo, palette.coolantHotMat);
            root.add(hm);
            coolantPulseMeshes.push({ mesh: hm, curve: worldHot, offset: b / 5, speed: 0.35 });
            const cm = new THREE.Mesh(beadGeo, palette.coolantColdMat);
            root.add(cm);
            coolantPulseMeshes.push({ mesh: cm, curve: worldCold, offset: b / 5, speed: 0.35 });
          }

          // Dry Cooler exhaust airflow arrows
          for (let df = 0; df < 2; df++) {
            const curve = new THREE.CatmullRomCurve3([
              new THREE.Vector3(2.58, 0.65 + df * 0.78, -0.9),
              new THREE.Vector3(2.58, 0.65 + df * 0.78, 0.0),
              new THREE.Vector3(2.58, 0.8 + df * 0.78, 1.35),
            ]);
            for (let k = 0; k < 3; k++) {
              flowParticles.push({
                path: curve,
                isHotFromT: 0.52,
                offset: (k / 3 + df * 0.2) % 1,
                speed: 0.45,
              });
            }
          }
        }

        root.add(nodeGroup);
      }

      // =====================================================================
      // 3. EVAPORATIVE COOLING TOWERS (DATACENTER HALL + COOLING TOWER + STEAM)
      // =====================================================================
      else if (mode === 'evaporative-tower') {
        addBox(root, 6.4, 0.1, 3.4, 0, 0.05, 0, palette.perforatedMesh);

        // 3 Corbel-Style Datacenter Racks (Left, matching image_24335442!)
        for (let r = 0; r < 3; r++) {
          const rx = -2.25 + r * 0.92;
          const rack = new THREE.Group();
          rack.position.set(rx, 0.1, 0);
          addBox(rack, 0.8, 2.25, 1.2, 0, 1.125, 0, palette.darkChassisSteel);
          // Cyan vertical & top RGB edge strips
          addBox(rack, 0.82, 0.035, 0.04, 0, 2.18, 0.61, palette.rgbSecondary, false);
          addBox(rack, 0.03, 2.15, 0.04, -0.39, 1.1, 0.61, palette.rgbSecondary, false);
          addBox(rack, 0.03, 2.15, 0.04, 0.39, 1.1, 0.61, palette.rgbSecondary, false);
          // 5 White-Trimmed Server Blades with glowing Magenta/Red RGB diagonal slots
          for (let b = 0; b < 5; b++) {
            const by = 0.32 + b * 0.38;
            addBox(rack, 0.68, 0.28, 0.06, 0, by, 0.59, palette.whiteCaseSatin);
            addBox(rack, 0.48, 0.12, 0.07, 0.04, by, 0.6, palette.rgbAccent, false);
          }
          root.add(rack);
        }

        // Evaporative Cooling Tower (Right)
        const towerX = 1.68;
        // Chilled Water Basin
        addBox(root, 2.1, 0.36, 2.1, towerX, 0.28, 0, palette.whiteCaseTrim);
        const basinWaterMat = new THREE.MeshPhysicalMaterial({
          color: 0x0ea5e9,
          roughness: 0.12,
          metalness: 0.08,
          transparent: true,
          opacity: 0.78,
        });
        disposeMaterials.push(basinWaterMat);
        addBox(root, 1.92, 0.24, 1.92, towerX, 0.38, 0, basinWaterMat, false);

        // Tapered Cooling Tower Shell
        const shellGeo = new THREE.CylinderGeometry(0.76, 1.02, 1.85, 24, 1, true);
        disposeGeometries.push(shellGeo);
        const shell = new THREE.Mesh(shellGeo, palette.whiteCaseSatin);
        shell.position.set(towerX, 1.38, 0);
        root.add(shell);

        // Top Fan Shroud Ring & Huge Induced-Draft Exhaust Fan
        const topFan = makeFanAssembly(
          0.66,
          'y',
          palette.darkChassisSteel,
          palette.brushedAluminum,
          palette.rgbSecondary,
          palette.exhaustArrowMat,
          disposeGeometries
        );
        topFan.group.position.set(towerX, 2.28, 0);
        root.add(topFan.group);
        fans.push({ rotor: topFan.rotor, axis: 'y', speedMul: 0.85 });

        // Hot Water Supply Pipe (Top) & Chilled Return Pipe (Bottom)
        const hotPipeCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(-0.35, 1.95, 0),
          new THREE.Vector3(0.45, 1.95, 0),
          new THREE.Vector3(towerX - 0.82, 1.75, 0),
        ]);
        const coldPipeCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(towerX - 0.98, 0.34, 0),
          new THREE.Vector3(0.45, 0.34, 0),
          new THREE.Vector3(-0.35, 0.34, 0),
        ]);
        const hotPipeGeo = new THREE.TubeGeometry(hotPipeCurve, 18, 0.075, 10, false);
        const coldPipeGeo = new THREE.TubeGeometry(coldPipeCurve, 18, 0.075, 10, false);
        disposeGeometries.push(hotPipeGeo, coldPipeGeo);
        root.add(new THREE.Mesh(hotPipeGeo, palette.coolantHotMat));
        root.add(new THREE.Mesh(coldPipeGeo, palette.coolantColdMat));

        const beadGeo = new THREE.SphereGeometry(0.095, 10, 10);
        disposeGeometries.push(beadGeo);
        for (let b = 0; b < 4; b++) {
          const hm = new THREE.Mesh(beadGeo, palette.coolantHotMat);
          root.add(hm);
          coolantPulseMeshes.push({ mesh: hm, curve: hotPipeCurve, offset: b / 4, speed: 0.42 });
          const cm = new THREE.Mesh(beadGeo, palette.coolantColdMat);
          root.add(cm);
          coolantPulseMeshes.push({ mesh: cm, curve: coldPipeCurve, offset: b / 4, speed: 0.42 });
        }

        // Rising White Evaporative Steam Plume (visualizing continuous freshwater evaporation!)
        for (let p = 0; p < 18; p++) {
          const sMat = new THREE.SpriteMaterial({
            map: textures.smokePuffMap,
            color: 0xe2e8f0,
            transparent: true,
            opacity: 0.35,
            depthWrite: false,
          });
          disposeMaterials.push(sMat);
          const sp = new THREE.Sprite(sMat);
          root.add(sp);
          steamPuffs.push({
            sprite: sp,
            originX: towerX + (Math.random() - 0.5) * 0.42,
            originY: 2.38,
            originZ: (Math.random() - 0.5) * 0.42,
            phase: p / 18,
            driftX: 0.32 + Math.random() * 0.25,
            driftZ: (Math.random() - 0.5) * 0.25,
            speed: 0.28 + Math.random() * 0.14,
            maxScale: 1.55 + Math.random() * 0.65,
          });
        }
      }

      // =====================================================================
      // 4. 3D IMMERSION COOLING (SINGLE-PHASE & TWO-PHASE WATERLESS)
      //    WITH HYDRAULIC SUBMERGING HARDWARE + LIVE SHORT-CIRCUIT ARCS & SMOKE!
      // =====================================================================
      else {
        const isTwoPhase = mode === 'two-phase-waterless';
        const tankW = 3.25;
        const tankH = 2.05;
        const tankD = 1.95;
        const liquidH = isTwoPhase ? 1.28 : 1.65;

        // Satin White & Brushed Aluminum Tank Base Pedestal + Corner Pillars
        addBox(root, tankW + 0.18, 0.22, tankD + 0.18, 0, 0.11, 0, palette.whiteCaseSatin);
        addBox(root, tankW + 0.12, 0.1, tankD + 0.12, 0, 0.22 + tankH, 0, palette.whiteCaseTrim);
        for (const px of [-tankW / 2, tankW / 2]) {
          for (const pz of [-tankD / 2, tankD / 2]) {
            addBox(root, 0.12, tankH, 0.12, px, 0.22 + tankH / 2, pz, palette.brushedAluminum);
          }
        }

        // Overhead Copper Condenser Coils (for Two-Phase Waterless Immersion!)
        if (isTwoPhase) {
          for (let c = 0; c < 5; c++) {
            const cz = -0.68 + c * 0.34;
            const coilGeo = new THREE.CylinderGeometry(0.055, 0.055, tankW - 0.28, 12);
            coilGeo.rotateZ(Math.PI / 2);
            disposeGeometries.push(coilGeo);
            const coil = new THREE.Mesh(coilGeo, palette.polishedCopper);
            coil.position.set(0, 0.22 + tankH - 0.22, cz);
            root.add(coil);
          }
        }

        // Hydraulic Lift Rails on Left & Right of Tank
        for (const lx of [-tankW / 2 - 0.16, tankW / 2 + 0.16]) {
          addBox(root, 0.08, 2.75, 0.08, lx, 1.38, 0, palette.chromeFitting);
        }

        // SUBMERSIBLE 3D HARDWARE ASSEMBLY (Detailed White/Dark Motherboard + Dual GPUs + VRM + RGB RAM)
        immersionLiftGroup = new THREE.Group();
        // Top crossbar carrying the submerged hardware
        addBox(immersionLiftGroup, tankW + 0.36, 0.08, 0.12, 0, 2.15, 0, palette.brushedAluminum);
        addBox(immersionLiftGroup, 0.05, 0.95, 0.05, -1.25, 1.66, 0, palette.chromeFitting);
        addBox(immersionLiftGroup, 0.05, 0.95, 0.05, 1.25, 1.66, 0, palette.chromeFitting);

        // Submerged Motherboard + 3 Parallel High-End White/Dark GPU Blades (No Fans Needed!)
        addBox(immersionLiftGroup, 2.48, 0.12, 1.35, 0, 0.56, 0, palette.pcbBoard);
        for (let b = -1; b <= 1; b++) {
          const bx = b * 0.78;
          // Vertical GPU/Server Compute Blade with white anodized shroud & copper VRM
          addBox(immersionLiftGroup, 0.26, 0.98, 1.18, bx, 1.08, 0, palette.whiteCaseSatin);
          addBox(immersionLiftGroup, 0.28, 0.28, 0.38, bx, 1.06, 0, palette.chipDieHeat, false);
          addBox(immersionLiftGroup, 0.28, 0.05, 1.08, bx, 1.58, 0, palette.rgbAccent, false);
          // Exposed Copper VRM MOSFETs & 12V Power Rails (where short-circuit arcs strike!)
          addBox(immersionLiftGroup, 0.3, 0.12, 0.18, bx, 1.38, 0.34, palette.polishedCopper);
          addBox(immersionLiftGroup, 0.3, 0.12, 0.18, bx, 1.38, -0.34, palette.polishedCopper);
        }
        // 4× Glowing RAM modules on the submerged board
        for (let r = 0; r < 4; r++) {
          addBox(immersionLiftGroup, 0.04, 0.42, 0.62, -0.34 + r * 0.08, 0.84, 0.22, palette.rgbSecondary, false);
        }
        root.add(immersionLiftGroup);

        // Translucent / Turbid Immersion Liquid Volume (driven by selected fluid!)
        const fl = s.fluid;
        const fluidHex =
          fl.id === 'muddy-water'
            ? 0x7c5329
            : fl.id === 'pdam-tap'
            ? 0x64748b
            : fl.id === 'drinking-water'
            ? 0x38bdf8
            : fl.id === 'distilled-water'
            ? 0xbae6fd
            : 0x0ea5e9;
        const liquidMat = new THREE.MeshPhysicalMaterial({
          color: fluidHex,
          roughness: fl.id === 'muddy-water' ? 0.65 : 0.08,
          metalness: 0.04,
          transparent: true,
          opacity: fl.id === 'muddy-water' ? 0.62 : fl.id === 'pdam-tap' ? 0.44 : 0.32,
          clearcoat: fl.id === 'muddy-water' ? 0.2 : 0.9,
          depthWrite: false,
        });
        disposeMaterials.push(liquidMat);
        const liqGeo = new THREE.BoxGeometry(tankW - 0.12, liquidH, tankD - 0.12);
        disposeGeometries.push(liqGeo);
        immersionLiquidMesh = new THREE.Mesh(liqGeo, liquidMat);
        immersionLiquidMesh.position.set(0, 0.22 + liquidH / 2, 0);
        immersionLiquidMesh.renderOrder = 6;
        root.add(immersionLiquidMesh);

        // Suspended Mud / Silt Particles for Muddy or Tap Water
        if (fl.turbidity > 0.15) {
          const siltCount = Math.round(fl.turbidity * 90);
          const siltGeo = new THREE.DodecahedronGeometry(fl.id === 'muddy-water' ? 0.036 : 0.018, 0);
          disposeGeometries.push(siltGeo);
          const siltMat = new THREE.MeshStandardMaterial({
            color: fl.id === 'muddy-water' ? 0x92400e : 0xcbd5e1,
            roughness: 0.9,
          });
          disposeMaterials.push(siltMat);
          immersionSiltMesh = new THREE.InstancedMesh(siltGeo, siltMat, siltCount);
          for (let i = 0; i < siltCount; i++) {
            _dummy.position.set(
              (Math.random() - 0.5) * (tankW - 0.4),
              0.32 + Math.random() * (liquidH - 0.22),
              (Math.random() - 0.5) * (tankD - 0.4)
            );
            _dummy.scale.setScalar(0.7 + Math.random() * 0.7);
            _dummy.updateMatrix();
            immersionSiltMesh.setMatrixAt(i, _dummy.matrix);
          }
          immersionSiltMesh.instanceMatrix.needsUpdate = true;
          immersionSiltMesh.computeBoundingSphere();
          root.add(immersionSiltMesh);
        }

        // Front & Side Reflective Glass Tank Walls
        const frontTankGlass = addBox(
          root,
          tankW - 0.12,
          tankH - 0.1,
          0.03,
          0,
          0.22 + tankH / 2,
          tankD / 2,
          palette.temperedGlass,
          false
        );
        frontTankGlass.renderOrder = 12;
        const backTankGlass = addBox(
          root,
          tankW - 0.12,
          tankH - 0.1,
          0.03,
          0,
          0.22 + tankH / 2,
          -tankD / 2,
          palette.temperedGlass,
          false
        );
        backTankGlass.renderOrder = 11;
        glassMeshes.push(frontTankGlass, backTankGlass);

        // External Side Heat Exchanger with Spinning Fan (Right of Tank)
        addBox(root, 0.85, 1.55, 1.25, tankW / 2 + 0.95, 0.92, 0, palette.darkChassisSteel);
        const hxFan = makeFanAssembly(
          0.38,
          'z',
          palette.whiteCaseTrim,
          palette.brushedAluminum,
          palette.rgbSecondary,
          null,
          disposeGeometries
        );
        hxFan.group.position.set(tankW / 2 + 0.95, 0.95, 0.65);
        root.add(hxFan.group);
        fans.push({ rotor: hxFan.rotor, axis: 'z', speedMul: 1.05 });

        // Bubbles Pool (Two-Phase Boiling + Condenser Drips OR Conductive Water Electrolysis Fizz)
        const bubCount = 72;
        const bubGeo = new THREE.SphereGeometry(0.034, 8, 8);
        disposeGeometries.push(bubGeo);
        const bubMat = new THREE.MeshStandardMaterial({
          color: 0xe0f2fe,
          emissive: new THREE.Color(isTwoPhase ? 0xa855f7 : 0x38bdf8),
          emissiveIntensity: 0.7,
          transparent: true,
          opacity: 0.78,
        });
        disposeMaterials.push(bubMat);
        bubbleInstanced = new THREE.InstancedMesh(bubGeo, bubMat, bubCount);
        bubbleInstanced.frustumCulled = false;
        bubbleInstanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        root.add(bubbleInstanced);

        for (let i = 0; i < bubCount; i++) {
          const isDrip = isTwoPhase && i >= 54;
          const bladeIndex = (i % 3) - 1;
          bubbles.push({
            x: bladeIndex * 0.78 + (Math.random() - 0.5) * 0.34,
            z: (Math.random() - 0.5) * 0.95,
            yMin: isDrip ? 0.22 + liquidH : 0.72,
            yMax: isDrip ? 0.22 + tankH - 0.24 : 0.22 + (isTwoPhase ? tankH - 0.26 : liquidH - 0.04),
            phase: Math.random(),
            speed: isDrip ? 0.65 + Math.random() * 0.3 : 0.42 + Math.random() * 0.4,
            radius: isDrip ? 0.85 : 0.65 + Math.random() * 0.8,
            isDrip,
          });
        }

        // SHORT-CIRCUIT 3D ELECTRIC ARC BOLTS (8 jagged lightning paths across submerged VRM & GPUs)
        const arcPoints: Array<[THREE.Vector3, THREE.Vector3]> = [
          [new THREE.Vector3(-0.78, 1.38, 0.34), new THREE.Vector3(-0.78, 0.92, -0.15)],
          [new THREE.Vector3(-0.78, 1.38, -0.34), new THREE.Vector3(0.0, 1.36, -0.25)],
          [new THREE.Vector3(0.0, 1.38, 0.34), new THREE.Vector3(0.0, 0.84, 0.05)],
          [new THREE.Vector3(0.0, 1.25, -0.18), new THREE.Vector3(0.78, 1.38, -0.34)],
          [new THREE.Vector3(0.78, 1.38, 0.34), new THREE.Vector3(0.78, 0.88, -0.2)],
          [new THREE.Vector3(-0.78, 1.05, 0.3), new THREE.Vector3(0.0, 1.05, 0.32)],
          [new THREE.Vector3(0.0, 1.08, 0.26), new THREE.Vector3(0.78, 1.12, 0.22)],
          [new THREE.Vector3(-0.32, 0.86, 0.22), new THREE.Vector3(0.25, 1.28, 0.15)],
        ];
        arcPoints.forEach(([start, end], idx) => {
          const segs = 10;
          const positions = new Float32Array((segs + 1) * 3);
          const geo = new THREE.BufferGeometry();
          geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
          disposeGeometries.push(geo);
          const mat = new THREE.LineBasicMaterial({
            color: idx % 2 === 0 ? 0xfef08a : 0x7dd3fc,
            transparent: true,
            opacity: 0.95,
          });
          disposeMaterials.push(mat);
          const line = new THREE.Line(geo, mat);
          line.visible = false;
          line.frustumCulled = false;
          root.add(line);
          arcs.push({ line, start, end, seed: idx * 3.7 + 1.1 });
        });

        // FLYING INCANDESCENT SPARKS (InstancedMesh)
        const sparkCount = 46;
        const sparkGeo = new THREE.OctahedronGeometry(0.032, 0);
        disposeGeometries.push(sparkGeo);
        const sparkMat = new THREE.MeshBasicMaterial({ color: 0xfde047 });
        disposeMaterials.push(sparkMat);
        sparkInstanced = new THREE.InstancedMesh(sparkGeo, sparkMat, sparkCount);
        sparkInstanced.frustumCulled = false;
        sparkInstanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        sparkInstanced.visible = false;
        root.add(sparkInstanced);
        for (let i = 0; i < sparkCount; i++) {
          sparks.push({
            pos: new THREE.Vector3(0, 1.2, 0),
            vel: new THREE.Vector3(0, 1, 0),
            life: Math.random(),
            maxLife: 0.45 + Math.random() * 0.45,
          });
        }

        // BILLOWING VOLUMETRIC SHORT-CIRCUIT SMOKE PLUMES (24 layered sprites rising out of tank!)
        for (let p = 0; p < 24; p++) {
          const isCharred = fl.id === 'muddy-water' || fl.id === 'pdam-tap';
          const sMat = new THREE.SpriteMaterial({
            map: textures.smokePuffMap,
            color: isCharred ? (p % 3 === 0 ? 0x334155 : 0x475569) : 0xcbd5e1,
            transparent: true,
            opacity: 0,
            depthWrite: false,
          });
          disposeMaterials.push(sMat);
          const sp = new THREE.Sprite(sMat);
          sp.visible = false;
          sp.renderOrder = 20;
          root.add(sp);
          const bladeX = ((p % 3) - 1) * 0.72;
          smokePuffs.push({
            sprite: sp,
            originX: bladeX + (Math.random() - 0.5) * 0.35,
            originY: 0.22 + liquidH - 0.05,
            originZ: (Math.random() - 0.5) * 0.65,
            phase: p / 24,
            driftX: (Math.random() - 0.5) * 0.55,
            driftZ: (Math.random() - 0.5) * 0.45,
            speed: 0.26 + Math.random() * 0.2,
            maxScale: isCharred ? 1.75 + Math.random() * 0.85 : 1.05 + Math.random() * 0.5,
          });
        }
      }

      // Build InstancedMesh arrow pools for Intake (Blue) & Exhaust (Red/Orange) airflow streams
      if (flowParticles.length > 0) {
        intakeInstanced = createArrowStreamInstanced(
          flowParticles.length,
          palette.intakeArrowMat,
          disposeGeometries
        );
        exhaustInstanced = createArrowStreamInstanced(
          flowParticles.length,
          palette.exhaustArrowMat,
          disposeGeometries
        );
        airflowGroup.add(intakeInstanced);
        airflowGroup.add(exhaustInstanced);
        root.add(airflowGroup);
      }

      scene.add(root);
      currentRig = {
        root,
        fans,
        glassMeshes,
        airflowGroup,
        flowParticles,
        intakeInstanced,
        exhaustInstanced,
        coolantPulseMeshes,
        immersionLiftGroup,
        immersionLiquidMesh,
        immersionSiltMesh,
        bubbles,
        bubbleInstanced,
        arcs,
        sparks,
        sparkInstanced,
        smokePuffs,
        steamPuffs,
        disposeGeometries,
        disposeMaterials,
      };
    };

    buildActiveScene();
    rebuildFnRef.current = buildActiveScene;

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // ResizeObserver for crisp responsive viewport
    const resizeObserver = new ResizeObserver(() => {
      const w = Math.max(280, container.clientWidth);
      const h = Math.max(240, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    // Animation loop with software-WebGL fence pacing
    let frameId = 0;
    let disposed = false;
    let lastNow = performance.now();
    let simTime = 0;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (status === gl.UNSIGNALED) {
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
      const dt = Math.min(0.05, Math.max(0.004, (now - lastNow) / 1000));
      lastNow = now;

      const s = stateRef.current;
      const flowSpeed = 0.55 + (s.flowEfficiencyPct / 100) * 1.45;
      if (!s.isPaused) {
        simTime += dt * flowSpeed;
      }

      // Smooth damped camera preset transitions
      if (s.cameraTransitionActive) {
        const preset = CAMERA_PRESETS[s.cameraPreset];
        _camGoalPos.set(...preset.pos);
        _camGoalTarget.set(...preset.target);
        const lambda = 6.5;
        camera.position.x = THREE.MathUtils.damp(camera.position.x, _camGoalPos.x, lambda, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _camGoalPos.y, lambda, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _camGoalPos.z, lambda, dt);
        controls.target.x = THREE.MathUtils.damp(controls.target.x, _camGoalTarget.x, lambda, dt);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, _camGoalTarget.y, lambda, dt);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, _camGoalTarget.z, lambda, dt);
        if (camera.position.distanceTo(_camGoalPos) < 0.03) {
          s.cameraTransitionActive = false;
        }
      }
      controls.update();

      const rig = currentRig;
      if (rig) {
        // 1. Live RGB Lighting Color & Short-Circuit Flicker
        const isImmersionShort =
          s.metrics.shortCircuitActive && (!rig.immersionLiftGroup || s.isSubmerged);

        if (isImmersionShort) {
          // Severe short-circuit flickers RGB erratically or kills power to dark burnt red
          const glitch = Math.sin(simTime * 38) * Math.cos(simTime * 19);
          const alive = s.fluid.shortCircuitRisk === 'instant' ? glitch > 0.72 : glitch > 0.25;
          _color.setHex(alive ? 0xef4444 : 0x18181b);
          palette.rgbAccent.color.copy(_color);
          palette.rgbAccent.emissive.copy(_color);
          palette.rgbAccent.emissiveIntensity = alive ? 2.4 : 0.05;
          palette.rgbSecondary.emissive.setHex(alive ? 0xf59e0b : 0x111827);
          palette.rgbSecondary.emissiveIntensity = alive ? 1.5 : 0.05;
          rgbPointLight.color.setHex(0xef4444);
          rgbPointLight.intensity = alive ? 2.2 : 0.2;
        } else if (s.rgbTheme === 'off') {
          palette.rgbAccent.color.setHex(0x334155);
          palette.rgbAccent.emissive.setHex(0x000000);
          palette.rgbAccent.emissiveIntensity = 0;
          palette.rgbSecondary.emissive.setHex(0x000000);
          palette.rgbSecondary.emissiveIntensity = 0;
          rgbPointLight.intensity = 0;
        } else if (s.rgbTheme === 'rainbow') {
          const hue = (simTime * 0.14) % 1;
          _color.setHSL(hue, 0.92, 0.54);
          palette.rgbAccent.color.copy(_color);
          palette.rgbAccent.emissive.copy(_color);
          palette.rgbAccent.emissiveIntensity = 2.15;
          rgbPointLight.color.copy(_color);
          rgbPointLight.intensity = 3.1;

          _color.setHSL((hue + 0.35) % 1, 0.9, 0.56);
          palette.rgbSecondary.color.copy(_color);
          palette.rgbSecondary.emissive.copy(_color);
          palette.rgbSecondary.emissiveIntensity = 1.9;
        } else {
          const opt = RGB_THEME_OPTIONS.find((o) => o.id === s.rgbTheme) ?? RGB_THEME_OPTIONS[0];
          const pulse = 1.85 + Math.sin(simTime * 2.4) * 0.35;
          palette.rgbAccent.color.setHex(opt.baseColorHex);
          palette.rgbAccent.emissive.setHex(opt.baseColorHex);
          palette.rgbAccent.emissiveIntensity = pulse;
          rgbPointLight.color.setHex(opt.baseColorHex);
          rgbPointLight.intensity = 2.8 + Math.sin(simTime * 2.4) * 0.4;

          palette.rgbSecondary.color.setHex(s.rgbTheme === 'cyan' ? 0x38bdf8 : 0x06b6d4);
          palette.rgbSecondary.emissive.setHex(s.rgbTheme === 'cyan' ? 0x38bdf8 : 0x06b6d4);
          palette.rgbSecondary.emissiveIntensity = 1.65;
        }

        // 2. Chip Die Thermal Glow (Blue 30°C -> Amber 72°C -> Red/White 100°C+)
        const heatT = Math.max(0, Math.min(1, (s.metrics.chipJunctionTempC - 32) / 70));
        _color.setHSL(0.55 - heatT * 0.55, 0.95, 0.48 + heatT * 0.12);
        palette.chipDieHeat.color.copy(_color);
        palette.chipDieHeat.emissive.copy(_color);
        palette.chipDieHeat.emissiveIntensity = 0.75 + heatT * 1.9;

        // 3. Spin All Fans
        if (!s.isPaused) {
          for (let i = 0; i < rig.fans.length; i++) {
            const f = rig.fans[i];
            f.rotor.rotation.z -= dt * (7.5 + (s.flowEfficiencyPct / 100) * 11) * f.speedMul;
          }
        }

        // 4. Toggle Glass / Lid Cutaway & Airflow Visibility
        for (let i = 0; i < rig.glassMeshes.length; i++) {
          rig.glassMeshes[i].visible = s.showGlass;
        }
        rig.airflowGroup.visible = s.showAirflow;

        // 5. Animate 3D Curved Intake (Cold Blue) & Exhaust (Warm Orange/Red) Airflow Arrows
        if (s.showAirflow && rig.intakeInstanced && rig.exhaustInstanced) {
          for (let i = 0; i < rig.flowParticles.length; i++) {
            const fp = rig.flowParticles[i];
            const t = (simTime * fp.speed + fp.offset) % 1;
            const tNext = Math.min(0.999, t + 0.02);
            fp.path.getPointAt(t, _vA);
            fp.path.getPointAt(tNext, _vB);
            const isHot = t >= fp.isHotFromT;

            _dummy.position.copy(_vA);
            _dummy.lookAt(_vB);
            const edgeFade = Math.sin(t * Math.PI);
            _dummy.scale.setScalar(0.6 + edgeFade * 0.65);
            _dummy.updateMatrix();

            if (isHot) {
              rig.exhaustInstanced.setMatrixAt(i, _dummy.matrix);
              _dummy.scale.setScalar(0);
              _dummy.updateMatrix();
              rig.intakeInstanced.setMatrixAt(i, _dummy.matrix);
            } else {
              rig.intakeInstanced.setMatrixAt(i, _dummy.matrix);
              _dummy.scale.setScalar(0);
              _dummy.updateMatrix();
              rig.exhaustInstanced.setMatrixAt(i, _dummy.matrix);
            }
          }
          rig.intakeInstanced.instanceMatrix.needsUpdate = true;
          rig.exhaustInstanced.instanceMatrix.needsUpdate = true;
        }

        // 6. Animate Coolant Pulses inside Closed-Loop Watercooling / D2C / Evaporative Pipes
        for (let i = 0; i < rig.coolantPulseMeshes.length; i++) {
          const cp = rig.coolantPulseMeshes[i];
          const t = (simTime * cp.speed + cp.offset) % 1;
          cp.curve.getPointAt(t, cp.mesh.position);
        }

        // 7. Evaporative Cooling Tower Rising Steam Plume
        for (let i = 0; i < rig.steamPuffs.length; i++) {
          const sp = rig.steamPuffs[i];
          const t = (simTime * sp.speed + sp.phase) % 1;
          sp.sprite.position.set(
            sp.originX + t * sp.driftX + Math.sin(t * 5 + i) * 0.14,
            sp.originY + t * 2.25,
            sp.originZ + t * sp.driftZ
          );
          const sc = 0.42 + t * sp.maxScale;
          sp.sprite.scale.set(sc, sc, 1);
          (sp.sprite.material as THREE.SpriteMaterial).opacity =
            Math.sin(t * Math.PI) * (0.24 + (s.workloadPct / 100) * 0.25);
        }

        // 8. Immersion Hydraulic Lift Animation + Bubbles + Short-Circuit Lightning, Sparks & Smoke!
        if (rig.immersionLiftGroup) {
          const targetLift = s.isSubmerged ? 0 : 1.18;
          currentLiftOffset = THREE.MathUtils.damp(currentLiftOffset, targetLift, 5.5, dt);
          rig.immersionLiftGroup.position.y = currentLiftOffset;
        }

        const hardwareIsInLiquid = rig.immersionLiftGroup ? currentLiftOffset < 0.55 : false;
        const activeShort = s.metrics.shortCircuitActive && hardwareIsInLiquid;

        // Bubbles (Nucleate boiling in Two-Phase OR Electrolysis bubbles during Short-Circuit)
        if (rig.bubbleInstanced && rig.bubbles.length > 0) {
          const showBubbles =
            hardwareIsInLiquid &&
            (s.cooling.id === 'two-phase-waterless' || activeShort || s.workloadPct > 40);
          rig.bubbleInstanced.visible = showBubbles;
          if (showBubbles) {
            for (let i = 0; i < rig.bubbles.length; i++) {
              const b = rig.bubbles[i];
              const speedFactor = activeShort ? 1.9 : 0.7 + (s.workloadPct / 100) * 0.7;
              const t = (simTime * b.speed * speedFactor + b.phase) % 1;
              const y = b.isDrip
                ? b.yMax - t * (b.yMax - b.yMin)
                : b.yMin + t * (b.yMax - b.yMin);
              _dummy.position.set(
                b.x + Math.sin(simTime * 5 + i) * 0.04,
                y,
                b.z + Math.cos(simTime * 4 + i) * 0.04
              );
              const sc = b.radius * (b.isDrip ? 0.9 : 0.5 + t * 0.9);
              _dummy.scale.setScalar(sc);
              _dummy.updateMatrix();
              rig.bubbleInstanced.setMatrixAt(i, _dummy.matrix);
            }
            rig.bubbleInstanced.instanceMatrix.needsUpdate = true;
          }
        }

        // Short-Circuit 3D Electric Arcs, Sparks, Strobe Flash & Volumetric Smoke!
        if (activeShort) {
          const severity =
            s.fluid.shortCircuitRisk === 'instant'
              ? 1.0
              : s.fluid.shortCircuitRisk === 'fast'
              ? 0.78
              : s.fluid.shortCircuitRisk === 'moderate'
              ? 0.52
              : 0.28;

          // Strobing arc flash PointLight
          const flashPulse = Math.max(0, Math.sin(simTime * 34) * Math.sin(simTime * 17 + 1.2));
          arcFlashLight.intensity = (2.5 + flashPulse * 11.5) * severity;
          arcFlashLight.color.setHex(
            s.fluid.shortCircuitRisk === 'instant' ? 0xfef08a : 0x7dd3fc
          );

          // Update jagged 3D lightning vertices
          const activeArcCount = Math.max(2, Math.round(rig.arcs.length * severity));
          for (let i = 0; i < rig.arcs.length; i++) {
            const arc = rig.arcs[i];
            const firing =
              i < activeArcCount &&
              Math.sin(simTime * (16 + i * 3.1) + arc.seed) > (1 - severity * 1.15);
            arc.line.visible = firing;
            if (firing) {
              const attr = arc.line.geometry.getAttribute('position') as THREE.BufferAttribute;
              const segs = attr.count - 1;
              for (let k = 0; k <= segs; k++) {
                const f = k / segs;
                const env = Math.sin(f * Math.PI);
                const jitter = 0.14 * env * (0.6 + severity * 0.8);
                const px =
                  THREE.MathUtils.lerp(arc.start.x, arc.end.x, f) +
                  Math.sin(simTime * 65 + k * 7.1 + arc.seed) * jitter;
                const py =
                  THREE.MathUtils.lerp(arc.start.y, arc.end.y, f) +
                  currentLiftOffset +
                  Math.cos(simTime * 53 + k * 5.3 + arc.seed) * jitter;
                const pz =
                  THREE.MathUtils.lerp(arc.start.z, arc.end.z, f) +
                  Math.sin(simTime * 47 + k * 9.7 + arc.seed) * jitter;
                attr.setXYZ(k, px, py, pz);
              }
              attr.needsUpdate = true;
            }
          }

          // Flying incandescent sparks with gravity
          if (rig.sparkInstanced) {
            rig.sparkInstanced.visible = true;
            const activeSparks = Math.round(rig.sparks.length * severity);
            for (let i = 0; i < rig.sparks.length; i++) {
              const sp = rig.sparks[i];
              if (i >= activeSparks) {
                _dummy.scale.setScalar(0);
                _dummy.updateMatrix();
                rig.sparkInstanced.setMatrixAt(i, _dummy.matrix);
                continue;
              }
              if (!s.isPaused) {
                sp.life += dt;
                if (sp.life >= sp.maxLife) {
                  sp.life = 0;
                  const bladeX = ((i % 3) - 1) * 0.76;
                  sp.pos.set(
                    bladeX + (Math.random() - 0.5) * 0.24,
                    1.32 + currentLiftOffset,
                    (Math.random() - 0.5) * 0.7
                  );
                  sp.vel.set(
                    (Math.random() - 0.5) * 3.4,
                    1.8 + Math.random() * 2.8,
                    (Math.random() - 0.5) * 3.4
                  );
                } else {
                  sp.vel.y -= 7.8 * dt;
                  sp.pos.addScaledVector(sp.vel, dt);
                }
              }
              const lifeRatio = 1 - sp.life / sp.maxLife;
              _dummy.position.copy(sp.pos);
              _dummy.scale.setScalar(Math.max(0.01, lifeRatio * 1.15));
              _dummy.updateMatrix();
              rig.sparkInstanced.setMatrixAt(i, _dummy.matrix);
            }
            rig.sparkInstanced.instanceMatrix.needsUpdate = true;
          }

          // Rising Volumetric Smoke Plumes (from burning VRM/PCB & boiling conductive water!)
          for (let i = 0; i < rig.smokePuffs.length; i++) {
            const sm = rig.smokePuffs[i];
            sm.sprite.visible = true;
            const t = (simTime * sm.speed * (0.75 + severity * 0.65) + sm.phase) % 1;
            sm.sprite.position.set(
              sm.originX + t * sm.driftX + Math.sin(t * 5.2 + i) * 0.18,
              sm.originY + t * (1.8 + severity * 1.4),
              sm.originZ + t * sm.driftZ
            );
            const sc = (0.38 + t * sm.maxScale) * (0.55 + severity * 0.65);
            sm.sprite.scale.set(sc, sc, 1);
            (sm.sprite.material as THREE.SpriteMaterial).opacity =
              Math.sin(t * Math.PI) * (0.28 + severity * 0.54);
          }
        } else {
          arcFlashLight.intensity = 0;
          for (let i = 0; i < rig.arcs.length; i++) rig.arcs[i].line.visible = false;
          if (rig.sparkInstanced) rig.sparkInstanced.visible = false;
          for (let i = 0; i < rig.smokePuffs.length; i++) rig.smokePuffs[i].sprite.visible = false;
        }
      }

      renderer.render(scene, camera);
      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = window.requestAnimationFrame(tick);
      }
    };

    if (isSoftwareGl) {
      renderer.render(scene, camera);
      afterDraw(tick);
    } else {
      frameId = window.requestAnimationFrame(tick);
    }

    return () => {
      disposed = true;
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      resizeObserver.disconnect();
      controls.dispose();
      disposeRig(currentRig);
      floorGeo.dispose();
      floorMat.dispose();
      contactShadowGeo.dispose();
      contactShadowMat.dispose();
      palette.dispose();
      textures.dispose();
      envTarget.dispose();
      renderer.dispose();
    };
  }, []);

  const isImmersionMode = cooling.supportsImmersionFluidTest;

  return (
    <div className="relative w-full h-[410px] sm:h-[470px] rounded-xl overflow-hidden border border-slate-700/80 bg-[#070C17] select-none">
      {/* Isolated WebGL Canvas Container */}
      <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

      {/* Minimal Top-Left Live Status Strip (No backdrop-blur over WebGL, no pulsing dots) */}
      <div
        className={`absolute top-3 left-3 max-w-[calc(100%-24px)] px-3 py-1.5 rounded-lg border text-[11px] font-mono pointer-events-none ${
          metrics.shortCircuitActive && isSubmerged
            ? 'bg-[#2A0A10]/95 border-rose-500/80 text-rose-200'
            : 'bg-[#070C17]/90 border-slate-700/80 text-slate-200'
        }`}
      >
        {metrics.shortCircuitActive && isSubmerged ? (
          <span>
            ✖ SHORT CIRCUIT &amp; ASAP · {fluid.shortName} ({fluid.conductivityUsCm} µS/cm) · Arus Bocor{' '}
            {fluid.leakageCurrentMaAt12V.toFixed(0)} mA
          </span>
        ) : (
          <span>
            3D WebGL · {cooling.shortName} · Tj {metrics.chipJunctionTempC.toFixed(1)}°C · Drag untuk
            Orbit / Scroll Zoom
          </span>
        )}
      </div>

      {/* Top-Right Compact Legend for Intake vs Exhaust */}
      {showAirflow && !isImmersionMode && (
        <div className="hidden sm:flex absolute top-3 right-3 items-center gap-3 px-2.5 py-1.5 rounded-lg bg-[#070C17]/90 border border-slate-700/80 text-[10px] font-mono pointer-events-none">
          <span className="flex items-center gap-1.5 text-sky-300">
            <span className="w-2.5 h-2.5 rounded-sm bg-sky-400 inline-block" />
            INTAKE (Dingin)
          </span>
          <span className="flex items-center gap-1.5 text-orange-300">
            <span className="w-2.5 h-2.5 rounded-sm bg-orange-500 inline-block" />
            EXHAUST (Panas)
          </span>
        </div>
      )}

      {/* Unified Collapsible Bottom Control Dock (Zero Viewport Center Occlusion) */}
      <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 w-[calc(100%-20px)] max-w-[780px] flex flex-col items-center pointer-events-none">
        <button
          type="button"
          onClick={() => setDockCollapsed((c) => !c)}
          className="pointer-events-auto px-3 py-1 rounded-t-lg bg-[#0B1120]/95 border border-b-0 border-slate-700 text-[10px] font-mono text-slate-300 hover:text-white flex items-center gap-1 cursor-pointer"
        >
          {dockCollapsed ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
          <span>{dockCollapsed ? 'Tampilkan Kontrol 3D' : 'Sembunyikan Kontrol 3D'}</span>
        </button>

        {!dockCollapsed && (
          <div className="pointer-events-auto w-full rounded-xl bg-[#0B1120]/95 border border-slate-700/90 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
            {/* Camera Presets */}
            <div className="flex items-center gap-1">
              {(Object.keys(CAMERA_PRESETS) as CameraPresetId[]).map((id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => handleSelectCameraPreset(id)}
                  className={`px-2 py-1 rounded-md font-mono text-[10px] cursor-pointer transition-colors ${
                    cameraPreset === id
                      ? 'bg-cyan-600 text-white font-semibold'
                      : 'bg-slate-900 text-slate-300 hover:bg-slate-800 border border-slate-800'
                  }`}
                >
                  {CAMERA_PRESETS[id].label}
                </button>
              ))}
            </div>

            {/* RGB Swatches */}
            <div className="flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              {RGB_THEME_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  title={opt.label}
                  aria-label={opt.label}
                  onClick={() => setRgbTheme(opt.id)}
                  className={`w-4 h-4 rounded-full border cursor-pointer transition-transform ${
                    rgbTheme === opt.id
                      ? 'border-white scale-115'
                      : 'border-slate-600 hover:scale-105'
                  }`}
                  style={{
                    background:
                      opt.id === 'rainbow'
                        ? 'conic-gradient(#EF4444, #F59E0B, #10B981, #38BDF8, #A855F7, #EF4444)'
                        : opt.swatchHex,
                  }}
                />
              ))}
            </div>

            {/* Interactive Visibility & Hydraulic Submerge Toggles */}
            <div className="flex items-center gap-1.5">
              {!isImmersionMode && (
                <button
                  type="button"
                  onClick={() => setShowAirflow((v) => !v)}
                  className={`px-2 py-1 rounded-md text-[10px] font-mono flex items-center gap-1 cursor-pointer border ${
                    showAirflow
                      ? 'bg-sky-500/20 border-sky-400/60 text-sky-200'
                      : 'bg-slate-900 border-slate-800 text-slate-400'
                  }`}
                >
                  <Wind className="w-3 h-3" />
                  <span>Airflow</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setShowGlass((v) => !v)}
                className={`px-2 py-1 rounded-md text-[10px] font-mono flex items-center gap-1 cursor-pointer border ${
                  showGlass
                    ? 'bg-slate-800 border-slate-600 text-slate-200'
                    : 'bg-slate-900 border-slate-800 text-slate-400'
                }`}
              >
                {showGlass ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                <span>{showGlass ? 'Kaca/Tutup' : 'Buka Panel'}</span>
              </button>

              {isImmersionMode && (
                <button
                  type="button"
                  onClick={() => setIsSubmerged((v) => !v)}
                  className={`px-2.5 py-1 rounded-md text-[10px] font-mono font-bold flex items-center gap-1 cursor-pointer border ${
                    isSubmerged
                      ? 'bg-amber-500/20 border-amber-400/70 text-amber-200'
                      : 'bg-cyan-600 border-cyan-400 text-white'
                  }`}
                >
                  {isSubmerged ? (
                    <>
                      <ArrowUpFromLine className="w-3 h-3" />
                      <span>Angkat Part</span>
                    </>
                  ) : (
                    <>
                      <ArrowDownToLine className="w-3 h-3" />
                      <span>Celupkan ke Cairan</span>
                    </>
                  )}
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
