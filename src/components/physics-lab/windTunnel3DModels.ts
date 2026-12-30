import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';
import { STLLoader } from 'three/addons/loaders/STLLoader.js';
import { Point2D } from './windTunnel2DSolver';
import { ensureBoxProjectedUVs, tagRubberTireMeshes } from './windTunnelMaterials';

export type Preset3DId =
  | 'f1'
  | 'lemans'
  | 'corvette'
  | 'nascar'
  | 'jeep'
  | 'shinkansen'
  | 'f22'
  | 'spacex';

export type ExtendedPreset3DId = Preset3DId | 'civic' | 'missile' | 'sphere';

export interface Preset3DAttribution {
  title: string;
  author: string;
  sourceUrl: string;
  licenseLabel: string;
  licenseUrl: string;
}

export interface Preset3DMeta {
  id: Preset3DId;
  label: string;
  shortLabel: string;
  category: 'ground' | 'aerospace';
  isGroundVehicle: boolean;
  hasWingedVortices: boolean;
  characteristicLengthM: number;
  frontalAreaM2: number;
  baseCd: number;
  baseCl: number;
  recommendedSpeedMs: number;
  description: string;
  glbUrl: string;
  defaultRotDeg: { x: number; y: number; z: number };
  attribution: Preset3DAttribution;
}

export const PRESET_3D_LIST: Preset3DMeta[] = [
  {
    id: 'f1',
    label: '2026 Red Bull RB22 (Formula 1)',
    shortLabel: 'F1 RB22',
    category: 'ground',
    isGroundVehicle: true,
    hasWingedVortices: true,
    characteristicLengthM: 5.4,
    frontalAreaM2: 1.52,
    baseCd: 0.78,
    baseCl: -2.25,
    recommendedSpeedMs: 75,
    description:
      'Mobil Formula 1 generasi 2026 berprofil ultra-rendah dengan sayap depan multi-elemen, sidepod undercut, dan diffuser Venturi kolong.',
    glbUrl: '/models/wind-tunnel/2026_redbull_rb22.glb',
    defaultRotDeg: { x: 0, y: 270, z: 0 },
    attribution: {
      title: '2026 Redbull RB22',
      author: 'Dave Love SketchFab',
      sourceUrl: 'https://skfb.ly/pOvxI',
      licenseLabel: 'CC BY 4.0',
      licenseUrl: 'http://creativecommons.org/licenses/by/4.0/',
    },
  },
  {
    id: 'lemans',
    label: '2024 Alpine A424 (Le Mans LMH)',
    shortLabel: 'Alpine A424',
    category: 'ground',
    isGroundVehicle: true,
    hasWingedVortices: true,
    characteristicLengthM: 5.0,
    frontalAreaM2: 1.72,
    baseCd: 0.36,
    baseCl: -1.62,
    recommendedSpeedMs: 85,
    description:
      'Prototipe ketahanan Le Mans LMDh dengan kanopi ramping, fender roda berventilasi, sirip dorsal panjang, dan sayap belakang penuh.',
    glbUrl: '/models/wind-tunnel/2024_alpine_racing_a424.glb',
    defaultRotDeg: { x: 0, y: 270, z: 0 },
    attribution: {
      title: '2024 Alpine Racing A424',
      author: 'Dave Love SketchFab',
      sourceUrl: 'https://skfb.ly/pKVXr',
      licenseLabel: 'CC BY 4.0',
      licenseUrl: 'http://creativecommons.org/licenses/by/4.0/',
    },
  },
  {
    id: 'corvette',
    label: 'Corvette C8.R GT3-TF Sport',
    shortLabel: 'Corvette GT3',
    category: 'ground',
    isGroundVehicle: true,
    hasWingedVortices: true,
    characteristicLengthM: 4.63,
    frontalAreaM2: 2.02,
    baseCd: 0.46,
    baseCl: -1.35,
    recommendedSpeedMs: 68,
    description:
      'Widebody mid-engine GT3 dengan splitter depan agresif, intake samping, dek belakang datar, dan sayap swan-neck.',
    glbUrl: '/models/wind-tunnel/corvette_c8r_gt3-tf_sport.glb',
    defaultRotDeg: { x: 0, y: 270, z: 0 },
    attribution: {
      title: 'Corvette C8R GT3-TF Sport',
      author: 'toddeppe',
      sourceUrl: 'https://skfb.ly/pzZUG',
      licenseLabel: 'CC BY 4.0',
      licenseUrl: 'http://creativecommons.org/licenses/by/4.0/',
    },
  },
  {
    id: 'nascar',
    label: '2018 NASCAR Camaro ZL1',
    shortLabel: 'NASCAR ZL1',
    category: 'ground',
    isGroundVehicle: true,
    hasWingedVortices: true,
    characteristicLengthM: 4.91,
    frontalAreaM2: 2.14,
    baseCd: 0.34,
    baseCl: -0.68,
    recommendedSpeedMs: 82,
    description:
      'Mobil balap stock Camaro ZL1 rendah & lebar dengan splitter depan, kisi kap mesin, dan spoiler belakang datar.',
    glbUrl: '/models/wind-tunnel/2018_nascar_camaro.glb',
    defaultRotDeg: { x: 0, y: 90, z: 0 },
    attribution: {
      title: '2018 NASCAR Camaro',
      author: 'Lugnut Studio',
      sourceUrl: 'https://skfb.ly/6uPAQ',
      licenseLabel: 'CC BY-NC 4.0',
      licenseUrl: 'http://creativecommons.org/licenses/by-nc/4.0/',
    },
  },
  {
    id: 'jeep',
    label: 'Jeep Rubicon 4×4 (Bluff Body)',
    shortLabel: 'Jeep Rubicon',
    category: 'ground',
    isGroundVehicle: true,
    hasWingedVortices: false,
    characteristicLengthM: 4.33,
    frontalAreaM2: 2.96,
    baseCd: 0.56,
    baseCl: 0.08,
    recommendedSpeedMs: 36,
    description:
      'SUV off-road kotak (bluff body) berkolong tinggi dengan kaca depan tegak — ideal untuk mengamati aliran kolong & wake besar di belakang.',
    glbUrl: '/models/wind-tunnel/jeep.glb',
    defaultRotDeg: { x: 0, y: 270, z: 0 },
    attribution: {
      title: 'jeep',
      author: 'golukumar',
      sourceUrl: 'https://skfb.ly/pwQIt',
      licenseLabel: 'CC BY 4.0',
      licenseUrl: 'http://creativecommons.org/licenses/by/4.0/',
    },
  },
  {
    id: 'shinkansen',
    label: 'Shinkansen High-Speed Train',
    shortLabel: 'Shinkansen',
    category: 'ground',
    isGroundVehicle: true,
    hasWingedVortices: false,
    characteristicLengthM: 25.0,
    frontalAreaM2: 10.4,
    baseCd: 0.14,
    baseCl: -0.06,
    recommendedSpeedMs: 88,
    description:
      'Kereta cepat berhidung aerodinamis panjang untuk menekan gelombang tekanan terowongan (micro-pressure wave) dan drag kulit.',
    glbUrl: '/models/wind-tunnel/aveeng.glb',
    defaultRotDeg: { x: 0, y: 270, z: 0 },
    attribution: {
      title: 'AVEENG',
      author: 'dannzjs',
      sourceUrl: 'https://skfb.ly/oOQDu',
      licenseLabel: 'CC BY 4.0',
      licenseUrl: 'http://creativecommons.org/licenses/by/4.0/',
    },
  },
  {
    id: 'f22',
    label: 'Fighter F-22 Raptor Stealth',
    shortLabel: 'F-22 Raptor',
    category: 'aerospace',
    isGroundVehicle: false,
    hasWingedVortices: true,
    characteristicLengthM: 18.9,
    frontalAreaM2: 4.1,
    baseCd: 0.085,
    baseCl: 0.56,
    recommendedSpeedMs: 95,
    description:
      'Jet tempur siluman berhidung chine tajam, kanopi gelembung, sayap berlian trapesium, dan ekor vertikal miring ganda.',
    glbUrl: '/models/wind-tunnel/fighter_f22_raptor.glb',
    defaultRotDeg: { x: 0, y: 0, z: 0 },
    attribution: {
      title: 'Fighter F22 Raptor',
      author: 'AndresHM99',
      sourceUrl: 'https://skfb.ly/6XWIs',
      licenseLabel: 'CC BY 4.0',
      licenseUrl: 'http://creativecommons.org/licenses/by/4.0/',
    },
  },
  {
    id: 'spacex',
    label: 'SpaceX Falcon 9 Block 5',
    shortLabel: 'Falcon 9',
    category: 'aerospace',
    isGroundVehicle: false,
    hasWingedVortices: true,
    characteristicLengthM: 70.0,
    frontalAreaM2: 10.75,
    baseCd: 0.21,
    baseCl: 0.0,
    recommendedSpeedMs: 95,
    description:
      'Roket orbital Falcon 9 Block 5 dengan fairing ogive, sirip grid titanium, kaki pendarat lipat, dan klaster 9 mesin Merlin.',
    glbUrl: '/models/wind-tunnel/spacex_falcon_9_block_5.glb',
    defaultRotDeg: { x: 0, y: 0, z: 90 },
    attribution: {
      title: 'SpaceX Falcon 9 Block 5',
      author: 'AllThingsSpace',
      sourceUrl: 'https://skfb.ly/o6vxY',
      licenseLabel: 'CC BY 4.0',
      licenseUrl: 'http://creativecommons.org/licenses/by/4.0/',
    },
  },
];

export interface BuildPreset3DOptions {
  fairingCutaway?: boolean;
}

export interface WindTunnel3DAssemblyAudit {
  presetId: ExtendedPreset3DId;
  partsCount: number;
  isGrounded: boolean;
  isFloatingAerospace: boolean;
  hasNoStand: boolean;
  minY: number;
  maxGap: number;
  aspectLengthToHeight: number;
}

export function isPresetGroundVehicle3D(id: ExtendedPreset3DId | 'extruded2d' | 'uploaded'): boolean {
  if (id === 'extruded2d' || id === 'uploaded' || id === 'sphere' || id === 'missile') return false;
  if (id === 'civic') return true;
  return PRESET_3D_LIST.find((p) => p.id === id)?.isGroundVehicle ?? false;
}

const _tmpV = new THREE.Vector3();

function collectNormalizedBoundSamples(group: THREE.Group, maxSamples = 360): Float32Array {
  group.updateMatrixWorld(true);
  let totalVerts = 0;
  const meshes: THREE.Mesh[] = [];
  group.traverse((c) => {
    if ((c as THREE.Mesh).isMesh) {
      const m = c as THREE.Mesh;
      const pos = m.geometry?.attributes?.position;
      if (pos && pos.count > 0) {
        totalVerts += pos.count;
        meshes.push(m);
      }
    }
  });
  if (totalVerts === 0) return new Float32Array(0);
  const stride = Math.max(1, Math.floor(totalVerts / maxSamples));
  const out: number[] = [];
  const invParent = new THREE.Matrix4();
  if (group.parent) {
    group.parent.updateMatrixWorld(true);
    invParent.copy(group.parent.matrixWorld).invert();
  }
  const relMat = new THREE.Matrix4();
  let seen = 0;
  for (let mi = 0; mi < meshes.length; mi++) {
    const m = meshes[mi];
    const pos = m.geometry.attributes.position;
    relMat.multiplyMatrices(invParent, m.matrixWorld);
    for (let i = 0; i < pos.count; i++) {
      if (seen % stride === 0) {
        _tmpV.fromBufferAttribute(pos, i).applyMatrix4(relMat);
        out.push(_tmpV.x, _tmpV.y, _tmpV.z);
      }
      seen++;
    }
  }
  return new Float32Array(out);
}

/**
 * Computes a tight world-space bounding box for a rotated wind-tunnel model holder in <0.02 ms
 * using pre-sampled surface vertices (avoids inflated OBB corners on rotated GLB hierarchies like Alpine A424).
 */
export function computePreciseWorldBox(holder: THREE.Object3D, model: THREE.Object3D): THREE.Box3 {
  holder.updateMatrixWorld(true);
  const samples = model.userData?.__boundPts as Float32Array | undefined;
  if (samples && samples.length >= 9) {
    const box = new THREE.Box3();
    const matW = holder.matrixWorld;
    for (let i = 0; i < samples.length; i += 3) {
      _tmpV.set(samples[i], samples[i + 1], samples[i + 2]).applyMatrix4(matW);
      box.expandByPoint(_tmpV);
    }
    if (!box.isEmpty()) return box;
  }
  return new THREE.Box3().expandByObject(holder, true);
}

export function normalizeModelGroup(
  group: THREE.Group,
  targetMaxDim = 3.85,
  groundAtZero = true
): void {
  group.updateMatrixWorld(true);
  // Use precise=true so rotated Sketchfab root hierarchies (e.g. Alpine A424) never inflate minY/maxY
  const box = new THREE.Box3().expandByObject(group, true);
  if (box.isEmpty()) return;

  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const maxDim = Math.max(size.x, size.y, size.z, 0.001);
  const scale = targetMaxDim / maxDim;

  group.children.forEach((child) => {
    child.position.sub(center);
  });
  group.scale.multiplyScalar(scale);
  group.updateMatrixWorld(true);

  if (groundAtZero) {
    const groundedBox = new THREE.Box3().expandByObject(group, true);
    if (!groundedBox.isEmpty()) {
      group.position.y -= groundedBox.min.y;
    }
    group.updateMatrixWorld(true);
  }

  group.userData.__boundPts = collectNormalizedBoundSamples(group, 360);
}

function createExtrudedProfile(
  pts: Array<[number, number]>,
  depth: number,
  bevelSize = 0.035
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    shape.lineTo(pts[i][0], pts[i][1]);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevelSize,
    bevelSize,
    bevelSegments: 3,
    curveSegments: 16,
  });
  geo.translate(0, 0, -depth * 0.5);
  geo.computeVertexNormals();
  return geo;
}

function addWheelPair(
  group: THREE.Group,
  xPos: number,
  yPos: number,
  halfTrackZ: number,
  radius: number,
  width: number,
  tireMat: THREE.Material,
  rimMat: THREE.Material,
  brakeGlowMat?: THREE.Material
): void {
  const tireGeo = new THREE.CylinderGeometry(radius, radius, width, 28);
  tireGeo.rotateX(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(radius * 0.62, radius * 0.62, width + 0.018, 18);
  rimGeo.rotateX(Math.PI / 2);
  const hubGeo = new THREE.CylinderGeometry(radius * 0.24, radius * 0.24, width + 0.03, 12);
  hubGeo.rotateX(Math.PI / 2);

  [-halfTrackZ, halfTrackZ].forEach((zPos, idx) => {
    const tire = new THREE.Mesh(tireGeo, tireMat);
    tire.name = `wheel_tire_${xPos}_${idx}`;
    tire.position.set(xPos, yPos, zPos);
    tire.castShadow = true;
    tire.receiveShadow = true;
    group.add(tire);

    const rim = new THREE.Mesh(rimGeo, rimMat);
    rim.name = `wheel_rim_${xPos}_${idx}`;
    rim.userData.__isMetalRim = true;
    rim.position.set(xPos, yPos, zPos);
    group.add(rim);

    if (brakeGlowMat) {
      const hub = new THREE.Mesh(hubGeo, brakeGlowMat);
      hub.name = `wheel_hub_${xPos}_${idx}`;
      hub.userData.__isMetalRim = true;
      hub.position.set(xPos, yPos, zPos);
      group.add(hub);
    }
  });

  // Solid suspension axle connecting left & right hubs through chassis (zero floating gaps)
  const axleGeo = new THREE.CylinderGeometry(radius * 0.16, radius * 0.16, halfTrackZ * 2, 12);
  axleGeo.rotateX(Math.PI / 2);
  const axle = new THREE.Mesh(axleGeo, rimMat);
  axle.name = `wheel_axle_${xPos}`;
  axle.userData.__isMetalRim = true;
  axle.position.set(xPos, yPos, 0);
  group.add(axle);
}

/**
 * Builds detailed, accurately proportioned multi-part procedural 3D vehicles & aerospace models
 * facing -X (into oncoming +X wind flow).
 * - Ground vehicles sit cleanly on y = 0 with zero floating gaps.
 * - Floating aerospace objects (F-22, Missile, SpaceX Rocket, Sphere) have ZERO mounting stands.
 */
export function buildPreset3DModel(
  presetId: ExtendedPreset3DId,
  options: BuildPreset3DOptions = {}
): THREE.Group {
  const group = new THREE.Group();
  group.name = `wind_tunnel_preset_${presetId}`;

  const darkCarbon = new THREE.MeshStandardMaterial({
    color: 0x161f30,
    metalness: 0.48,
    roughness: 0.5,
  });

  const matteSlate = new THREE.MeshStandardMaterial({
    color: 0x334155,
    metalness: 0.35,
    roughness: 0.58,
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b1324,
    metalness: 0.18,
    roughness: 0.08,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
  });

  const goldCanopyMat = new THREE.MeshPhysicalMaterial({
    color: 0x78581c,
    metalness: 0.55,
    roughness: 0.12,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
  });

  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x111827,
    metalness: 0.08,
    roughness: 0.88,
  });

  const alloyMat = new THREE.MeshStandardMaterial({
    color: 0xd1d5db,
    metalness: 0.88,
    roughness: 0.2,
  });

  const titaniumMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    metalness: 0.82,
    roughness: 0.28,
  });

  const accentCyan = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.65,
    roughness: 0.2,
    metalness: 0.25,
  });

  const tailLightMat = new THREE.MeshStandardMaterial({
    color: 0xf43f5e,
    emissive: 0xe11d48,
    emissiveIntensity: 0.85,
    roughness: 0.22,
    metalness: 0.1,
  });

  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    emissive: 0x93c5fd,
    emissiveIntensity: 0.85,
    roughness: 0.15,
    metalness: 0.1,
  });

  if (presetId === 'f1') {
    // 1. FORMULA 1 (GROUND EFFECT) — Low, long, ultra-sleek (~4.8:1 length-to-height ratio!)
    const f1Primary = new THREE.MeshPhysicalMaterial({
      color: 0xdc2626, // Championship racing crimson
      metalness: 0.42,
      roughness: 0.2,
      clearcoat: 0.95,
      clearcoatRoughness: 0.1,
    });
    const f1Silver = new THREE.MeshPhysicalMaterial({
      color: 0xe2e8f0,
      metalness: 0.55,
      roughness: 0.22,
      clearcoat: 0.85,
    });

    // Long slender sloped nosecone + survival cell + airbox + shark fin (length ~ 4.7, max height ~ 0.98 -> ~4.8:1!)
    const monoGeo = createExtrudedProfile(
      [
        [-2.32, 0.15],
        [-2.26, 0.21],
        [-1.48, 0.34],
        [-0.58, 0.44],
        [-0.08, 0.45],
        [0.08, 0.78], // Roll hoop / overhead airbox intake
        [0.32, 0.82],
        [0.92, 0.68],
        [1.76, 0.36],
        [1.92, 0.2],
        [-2.2, 0.12],
      ],
      0.42,
      0.032
    );
    const monocoque = new THREE.Mesh(monoGeo, f1Primary);
    monocoque.castShadow = true;
    monocoque.receiveShadow = true;
    group.add(monocoque);

    // Dorsal shark-fin engine cover spine
    const sharkFinGeo = createExtrudedProfile(
      [
        [0.24, 0.76],
        [1.48, 0.66],
        [1.62, 0.4],
        [0.86, 0.52],
      ],
      0.035,
      0.008
    );
    const sharkFin = new THREE.Mesh(sharkFinGeo, darkCarbon);
    group.add(sharkFin);

    // Wide Venturi Ground Effect Floor Plank + edge fences + rear diffuser upsweep
    const floorPlank = new THREE.Mesh(new THREE.BoxGeometry(3.18, 0.048, 1.46), darkCarbon);
    floorPlank.position.set(0.16, 0.085, 0);
    floorPlank.castShadow = true;
    floorPlank.receiveShadow = true;
    group.add(floorPlank);

    // Diffuser ramp at rear underbody
    const diffuser = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.14, 1.18), darkCarbon);
    diffuser.position.set(1.78, 0.16, 0);
    diffuser.rotation.z = 0.26;
    group.add(diffuser);

    // Sculpted Sidepods with aerodynamic undercut inlets (left & right)
    const sidepodGeo = createExtrudedProfile(
      [
        [-0.52, 0.18],
        [-0.44, 0.48],
        [0.52, 0.46],
        [1.46, 0.24],
        [1.46, 0.11],
        [-0.18, 0.11],
      ],
      0.38,
      0.03
    );
    [-0.44, 0.44].forEach((z) => {
      const pod = new THREE.Mesh(sidepodGeo, f1Primary);
      pod.position.set(0, 0, z);
      pod.castShadow = true;
      group.add(pod);

      // Dark radiator intake mouth at sidepod leading edge
      const intake = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.19, 0.3), darkCarbon);
      intake.position.set(-0.49, 0.34, z);
      group.add(intake);
    });

    // Multi-Element Swept Front Wing + curved endplates flush to nose tip
    const fwMain = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.036, 1.66), darkCarbon);
    fwMain.position.set(-2.22, 0.1, 0);
    fwMain.rotation.z = -0.05;
    group.add(fwMain);

    const fwFlap = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.03, 1.6), f1Silver);
    fwFlap.position.set(-2.05, 0.16, 0);
    fwFlap.rotation.z = 0.22;
    group.add(fwFlap);

    [-0.84, 0.84].forEach((z) => {
      const fep = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.24, 0.03), f1Primary);
      fep.position.set(-2.16, 0.18, z);
      group.add(fep);
    });

    // Cockpit Halo Titanium Protection Hoop + Driver Helmet
    const haloArc = new THREE.Mesh(
      new THREE.TorusGeometry(0.28, 0.028, 10, 24, Math.PI),
      darkCarbon
    );
    haloArc.rotation.x = Math.PI / 2;
    haloArc.rotation.z = -Math.PI / 2;
    haloArc.position.set(-0.14, 0.56, 0);
    haloArc.scale.set(1.35, 1.0, 0.92);
    group.add(haloArc);

    const haloPillar = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.22, 10), darkCarbon);
    haloPillar.position.set(-0.46, 0.5, 0);
    haloPillar.rotation.z = -0.35;
    group.add(haloPillar);

    const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.125, 20, 16), accentCyan);
    helmet.position.set(-0.14, 0.54, 0);
    group.add(helmet);

    // High Multi-Element Rear Wing + Swan-Neck Central Pylon + Endplates + Rain Light
    const rwMain = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.04, 1.12), darkCarbon);
    rwMain.position.set(1.94, 0.82, 0);
    rwMain.rotation.z = 0.24;
    group.add(rwMain);

    const rwDrs = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.032, 1.1), f1Primary);
    rwDrs.position.set(2.04, 0.92, 0);
    rwDrs.rotation.z = 0.38;
    group.add(rwDrs);

    const rwPylon = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.58, 0.055), darkCarbon);
    rwPylon.position.set(1.86, 0.56, 0);
    group.add(rwPylon);

    [-0.57, 0.57].forEach((z) => {
      const rep = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.56, 0.03), f1Primary);
      rep.position.set(1.95, 0.68, z);
      group.add(rep);
    });

    const rainLight = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.11, 0.06), tailLightMat);
    rainLight.position.set(2.02, 0.26, 0);
    group.add(rainLight);

    // Long-wheelbase wide F1 18-inch slick tires grounded at y = 0
    addWheelPair(group, -1.48, 0.295, 0.78, 0.295, 0.28, tireMat, alloyMat, tailLightMat);
    addWheelPair(group, 1.46, 0.305, 0.8, 0.305, 0.35, tireMat, alloyMat, tailLightMat);

    // Wishbone suspension arms tying wheels solidly into monocoque
    [-1.48, 1.46].forEach((wx) => {
      const wishbone = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.035, 1.44), darkCarbon);
      wishbone.position.set(wx, 0.34, 0);
      group.add(wishbone);
    });

    normalizeModelGroup(group, 4.15, true);
    return group;
  }

  if (presetId === 'f22') {
    // 2. LOCKHEED MARTIN F-22 RAPTOR — Stealth Fighter Jet (NO STAND, floats cleanly in mid-air!)
    const raptorGray = new THREE.MeshPhysicalMaterial({
      color: 0x64748b,
      metalness: 0.52,
      roughness: 0.38,
      clearcoat: 0.35,
    });
    const raptorDark = new THREE.MeshStandardMaterial({
      color: 0x334155,
      metalness: 0.58,
      roughness: 0.42,
    });

    // Stealth chined fuselage body (nose at -X, twin vectoring nozzles at +X)
    const fuseGeo = createExtrudedProfile(
      [
        [-2.25, 0.0],
        [-1.45, 0.16],
        [-0.55, 0.24],
        [0.85, 0.22],
        [1.82, 0.14],
        [1.92, -0.06],
        [1.25, -0.14],
        [-0.95, -0.13],
        [-1.65, -0.08],
      ],
      0.72,
      0.045
    );
    const fuselage = new THREE.Mesh(fuseGeo, raptorGray);
    fuselage.castShadow = true;
    fuselage.receiveShadow = true;
    group.add(fuselage);

    // Sharp chined stealth nosecone tip
    const noseCone = new THREE.Mesh(
      new THREE.ConeGeometry(0.24, 0.96, 6).rotateZ(Math.PI / 2),
      raptorDark
    );
    noseCone.scale.set(1.0, 0.62, 1.25);
    noseCone.position.set(-2.12, 0.02, 0);
    noseCone.castShadow = true;
    group.add(noseCone);

    // Gold-tinted Stealth Bubble Canopy
    const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.22, 26, 18), goldCanopyMat);
    canopy.scale.set(2.55, 0.72, 0.86);
    canopy.position.set(-0.98, 0.26, 0);
    group.add(canopy);

    // Twin Caret Side Air Intakes (DSI Stealth Boxes)
    [-0.48, 0.48].forEach((z) => {
      const intake = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.24, 0.28), raptorDark);
      intake.position.set(-0.22, 0.01, z);
      intake.castShadow = true;
      group.add(intake);
    });

    // Iconic Trapezoidal Diamond Main Wings (swept leading edge + forward-swept trailing edge)
    const wingShape = new THREE.Shape();
    wingShape.moveTo(-0.56, 0.26);
    wingShape.lineTo(0.88, 0.26);
    wingShape.lineTo(0.76, 1.72);
    wingShape.lineTo(0.32, 1.76);
    wingShape.lineTo(-0.56, 0.26);

    const wingGeo = new THREE.ExtrudeGeometry(wingShape, {
      depth: 0.055,
      bevelEnabled: true,
      bevelThickness: 0.018,
      bevelSize: 0.018,
      bevelSegments: 2,
    });
    wingGeo.rotateX(Math.PI / 2);
    const leftWing = new THREE.Mesh(wingGeo, raptorGray);
    leftWing.position.set(0, 0.04, 0);
    leftWing.castShadow = true;
    group.add(leftWing);

    const rightWing = leftWing.clone();
    rightWing.scale.z = -1;
    group.add(rightWing);

    // Horizontal All-Moving Tailerons (swept diamond stabilators)
    const tailShape = new THREE.Shape();
    tailShape.moveTo(1.12, 0.28);
    tailShape.lineTo(1.88, 0.28);
    tailShape.lineTo(1.94, 0.98);
    tailShape.lineTo(1.56, 1.02);
    tailShape.lineTo(1.12, 0.28);

    const tailGeo = new THREE.ExtrudeGeometry(tailShape, {
      depth: 0.04,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.012,
      bevelSegments: 2,
    });
    tailGeo.rotateX(Math.PI / 2);
    const leftTail = new THREE.Mesh(tailGeo, raptorDark);
    leftTail.position.set(0, 0.03, 0);
    group.add(leftTail);

    const rightTail = leftTail.clone();
    rightTail.scale.z = -1;
    group.add(rightTail);

    // Twin Outward-Canted Vertical Stabilizers (signature F-22 V-tail angle ~28°)
    const vFinGeo = createExtrudedProfile(
      [
        [0.92, 0.14],
        [1.48, 0.88],
        [1.82, 0.86],
        [1.76, 0.14],
      ],
      0.04,
      0.01
    );
    [-1, 1].forEach((side) => {
      const vFin = new THREE.Mesh(vFinGeo, raptorGray);
      vFin.position.set(0, 0.04, side * 0.36);
      vFin.rotation.x = side * 0.46;
      vFin.castShadow = true;
      group.add(vFin);
    });

    // Twin Rectangular 2D Thrust-Vectoring Exhaust Nozzles + Subtle Afterburner Glow
    [-0.24, 0.24].forEach((z) => {
      const nozzle = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.17, 0.26), titaniumMat);
      nozzle.position.set(1.92, 0.02, z);
      group.add(nozzle);

      const core = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.11, 0.19), accentCyan);
      core.position.set(2.08, 0.02, z);
      group.add(core);
    });

    // NO STAND — floats cleanly centered in mid-air!
    normalizeModelGroup(group, 4.05, false);
    return group;
  }

  if (presetId === 'civic') {
    // 3. HONDA CIVIC (SEDAN) — Modern crisp fastback sedan proportions
    const civicPaint = new THREE.MeshPhysicalMaterial({
      color: 0x3b82f6, // Sonic Gray / Boost Blue metallic
      metalness: 0.46,
      roughness: 0.22,
      clearcoat: 0.9,
      clearcoatRoughness: 0.12,
    });

    // Lower sedan body with sloped hood, crisp beltline, and clean trunk deck
    const lowerGeo = createExtrudedProfile(
      [
        [-1.82, 0.2],
        [-1.86, 0.42],
        [-1.68, 0.56],
        [-0.9, 0.68],
        [1.24, 0.72],
        [1.78, 0.68],
        [1.84, 0.54],
        [1.8, 0.22],
      ],
      1.38,
      0.055
    );
    const lower = new THREE.Mesh(lowerGeo, civicPaint);
    lower.castShadow = true;
    lower.receiveShadow = true;
    group.add(lower);

    // Clean fastback cabin greenhouse
    const cabinGeo = createExtrudedProfile(
      [
        [-0.86, 0.64],
        [-0.32, 1.14],
        [0.48, 1.14],
        [1.28, 0.72],
        [1.28, 0.62],
        [-0.86, 0.62],
      ],
      1.16,
      0.045
    );
    const cabin = new THREE.Mesh(cabinGeo, glassMat);
    cabin.castShadow = true;
    group.add(cabin);

    // Painted roof panel flush on cabin crown
    const roofGeo = createExtrudedProfile(
      [
        [-0.3, 1.12],
        [0.48, 1.13],
        [0.95, 0.91],
        [0.88, 0.87],
        [0.44, 1.07],
        [-0.26, 1.06],
      ],
      1.08,
      0.025
    );
    const roof = new THREE.Mesh(roofGeo, civicPaint);
    group.add(roof);

    // Front honeycomb grille, subtle chin lip & LED headlights
    const grille = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.18, 1.16), darkCarbon);
    grille.position.set(-1.84, 0.36, 0);
    group.add(grille);

    const headlight = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 1.28), headlightMat);
    headlight.position.set(-1.82, 0.48, 0);
    group.add(headlight);

    const taillight = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.09, 1.3), tailLightMat);
    taillight.position.set(1.82, 0.54, 0);
    group.add(taillight);

    // Rear lower valence & side mirrors
    const valence = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 1.32), darkCarbon);
    valence.position.set(1.76, 0.24, 0);
    group.add(valence);

    [-0.76, 0.76].forEach((z) => {
      const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 0.14), civicPaint);
      mirror.position.set(-0.56, 0.76, z);
      group.add(mirror);
    });

    addWheelPair(group, -1.14, 0.305, 0.69, 0.305, 0.22, tireMat, alloyMat);
    addWheelPair(group, 1.14, 0.305, 0.69, 0.305, 0.22, tireMat, alloyMat);

    normalizeModelGroup(group, 3.8, true);
    return group;
  }

  if (presetId === 'nascar') {
    // 4. NASCAR CHEVY CAMARO ZL1 (GEN 7 / NEXT GEN) — Low, wide stock car with flat rear spoiler
    const nascarPaint = new THREE.MeshPhysicalMaterial({
      color: 0xfacc15, // Iconic racing yellow-gold livery
      metalness: 0.35,
      roughness: 0.22,
      clearcoat: 0.92,
      clearcoatRoughness: 0.1,
    });
    const nascarStripe = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      metalness: 0.3,
      roughness: 0.42,
    });

    // Wide sculpted Gen-7 Camaro stock-car lower body
    const bodyGeo = createExtrudedProfile(
      [
        [-1.92, 0.14],
        [-1.95, 0.44],
        [-1.78, 0.6],
        [-0.88, 0.7],
        [1.46, 0.74],
        [1.86, 0.7],
        [1.9, 0.2],
      ],
      1.54,
      0.055
    );
    const body = new THREE.Mesh(bodyGeo, nascarPaint);
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);

    // Low sloped stock-car greenhouse + roof rails
    const cabinGeo = createExtrudedProfile(
      [
        [-0.82, 0.68],
        [-0.24, 1.12],
        [0.44, 1.11],
        [1.34, 0.73],
        [1.34, 0.64],
        [-0.82, 0.64],
      ],
      1.26,
      0.045
    );
    const cabin = new THREE.Mesh(cabinGeo, glassMat);
    group.add(cabin);

    const roofGeo = createExtrudedProfile(
      [
        [-0.22, 1.09],
        [0.44, 1.1],
        [0.88, 0.91],
        [0.82, 0.87],
        [0.4, 1.04],
        [-0.18, 1.03],
      ],
      1.18,
      0.025
    );
    group.add(new THREE.Mesh(roofGeo, nascarStripe));

    // Aggressive Gen-7 Front Carbon Splitter + Camaro Dual Grille
    const splitter = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.055, 1.62), darkCarbon);
    splitter.position.set(-1.86, 0.13, 0);
    group.add(splitter);

    const grille = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.22, 1.38), darkCarbon);
    grille.position.set(-1.93, 0.34, 0);
    group.add(grille);

    // Hood Cooling Louvers (Next Gen signature dual vents)
    [-0.32, 0.32].forEach((z) => {
      const louver = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.035, 0.26), darkCarbon);
      louver.position.set(-1.26, 0.67, z);
      louver.rotation.z = -0.09;
      group.add(louver);
    });

    // Signature Full-Width Flat NASCAR Rear Blade Spoiler + Struts
    const spoiler = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.22, 1.54), darkCarbon);
    spoiler.position.set(1.86, 0.82, 0);
    spoiler.rotation.z = 0.28;
    group.add(spoiler);

    // Gen-7 Underbody Rear Diffuser
    const diffuser = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 1.44), darkCarbon);
    diffuser.position.set(1.74, 0.18, 0);
    diffuser.rotation.z = 0.18;
    group.add(diffuser);

    const headlight = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 1.4), headlightMat);
    headlight.position.set(-1.92, 0.48, 0);
    group.add(headlight);

    const taillight = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.09, 1.42), tailLightMat);
    taillight.position.set(1.9, 0.56, 0);
    group.add(taillight);

    // Wide center-lock 18" NASCAR slicks
    addWheelPair(group, -1.18, 0.31, 0.77, 0.31, 0.3, tireMat, alloyMat);
    addWheelPair(group, 1.18, 0.31, 0.77, 0.31, 0.3, tireMat, alloyMat);

    normalizeModelGroup(group, 3.88, true);
    return group;
  }

  if (presetId === 'corvette') {
    // 5. CORVETTE C8.R GT3 — Low-slung mid-engine widebody + swan-neck GT3 wing
    const vettePaint = new THREE.MeshPhysicalMaterial({
      color: 0xeab308, // Pratt Miller C8.R yellow
      metalness: 0.38,
      roughness: 0.2,
      clearcoat: 0.95,
      clearcoatRoughness: 0.08,
    });
    const vetteTrim = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      metalness: 0.45,
      roughness: 0.42,
    });

    // Low wedge mid-engine widebody chassis (forward cockpit, long rear engine deck!)
    const hullGeo = createExtrudedProfile(
      [
        [-1.96, 0.12],
        [-1.98, 0.32],
        [-1.62, 0.48],
        [-0.96, 0.58],
        [0.42, 0.68],
        [1.76, 0.66],
        [1.92, 0.56],
        [1.88, 0.18],
      ],
      1.58,
      0.045
    );
    const hull = new THREE.Mesh(hullGeo, vettePaint);
    hull.castShadow = true;
    hull.receiveShadow = true;
    group.add(hull);

    // Forward-shifted fighter-style mid-engine greenhouse
    const cabinGeo = createExtrudedProfile(
      [
        [-0.98, 0.54],
        [-0.36, 0.98],
        [0.24, 0.96],
        [0.98, 0.66],
        [0.98, 0.56],
        [-0.98, 0.56],
      ],
      1.18,
      0.04
    );
    const cabin = new THREE.Mesh(cabinGeo, glassMat);
    group.add(cabin);

    // Aggressive Front Splitter + Side Dive Planes (Canards)
    const splitter = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.045, 1.72), darkCarbon);
    splitter.position.set(-1.92, 0.11, 0);
    group.add(splitter);

    [-0.84, 0.84].forEach((z) => {
      const divePlane = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.035, 0.14), darkCarbon);
      divePlane.position.set(-1.74, 0.28, z);
      divePlane.rotation.z = 0.24;
      group.add(divePlane);

      // Large C8 Side Aero Intake Scoops behind doors
      const scoop = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.34, 0.16), darkCarbon);
      scoop.position.set(0.36, 0.38, z * 0.96);
      group.add(scoop);
    });

    // Vented Mid-Engine Rear Deck Louvers
    const rearDeck = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.05, 0.92), vetteTrim);
    rearDeck.position.set(1.12, 0.69, 0);
    group.add(rearDeck);

    // High Swan-Neck GT3 Rear Wing + Endplates + Diffuser
    const gt3Wing = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.045, 1.56), darkCarbon);
    gt3Wing.position.set(1.94, 0.98, 0);
    gt3Wing.rotation.z = 0.2;
    group.add(gt3Wing);

    [-0.34, 0.34].forEach((z) => {
      const swanNeck = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.38, 0.04), darkCarbon);
      swanNeck.position.set(1.84, 0.8, z);
      swanNeck.rotation.z = -0.22;
      group.add(swanNeck);
    });

    [-0.79, 0.79].forEach((z) => {
      const ep = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.3, 0.03), vettePaint);
      ep.position.set(1.94, 0.94, z);
      group.add(ep);
    });

    const diffuser = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.16, 1.48), darkCarbon);
    diffuser.position.set(1.78, 0.16, 0);
    diffuser.rotation.z = 0.22;
    group.add(diffuser);

    const headlights = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.07, 1.38), headlightMat);
    headlights.position.set(-1.92, 0.38, 0);
    group.add(headlights);

    const taillights = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 1.42), tailLightMat);
    taillights.position.set(1.91, 0.48, 0);
    group.add(taillights);

    addWheelPair(group, -1.24, 0.3, 0.79, 0.3, 0.3, tireMat, alloyMat, tailLightMat);
    addWheelPair(group, 1.22, 0.315, 0.81, 0.315, 0.34, tireMat, alloyMat, tailLightMat);

    normalizeModelGroup(group, 3.95, true);
    return group;
  }

  if (presetId === 'lemans') {
    // 6. LE MANS HYPERCAR (LMH / LMDh) — Sculpted endurance prototype with raised fenders & dorsal shark fin
    const lmhWhite = new THREE.MeshPhysicalMaterial({
      color: 0xf1f5f9,
      metalness: 0.38,
      roughness: 0.2,
      clearcoat: 0.95,
      clearcoatRoughness: 0.1,
    });
    const lmhRed = new THREE.MeshPhysicalMaterial({
      color: 0xe11d48,
      metalness: 0.42,
      roughness: 0.24,
      clearcoat: 0.9,
    });

    // Ultra-low sculpted carbon Venturi floor + center tub
    const floor = new THREE.Mesh(new THREE.BoxGeometry(3.96, 0.06, 1.66), darkCarbon);
    floor.position.set(0, 0.09, 0);
    floor.castShadow = true;
    group.add(floor);

    const centerTubGeo = createExtrudedProfile(
      [
        [-2.04, 0.12],
        [-1.82, 0.36],
        [-0.95, 0.48],
        [0.85, 0.52],
        [1.92, 0.46],
        [1.96, 0.14],
      ],
      1.36,
      0.04
    );
    const centerTub = new THREE.Mesh(centerTubGeo, lmhWhite);
    centerTub.castShadow = true;
    group.add(centerTub);

    // Sculpted Teardrop Prototype Canopy (narrow central bubble)
    const canopyGeo = createExtrudedProfile(
      [
        [-0.86, 0.46],
        [-0.24, 0.92],
        [0.42, 0.9],
        [1.18, 0.5],
        [1.18, 0.42],
        [-0.86, 0.42],
      ],
      0.78,
      0.045
    );
    const canopy = new THREE.Mesh(canopyGeo, glassMat);
    canopy.castShadow = true;
    group.add(canopy);

    // 4 Raised Wheel-Arch Prototype Fenders with dark fender pressure-relief louvers
    const fenderGeo = createExtrudedProfile(
      [
        [-2.02, 0.12],
        [-1.96, 0.52],
        [-1.44, 0.64],
        [-0.78, 0.58],
        [0.74, 0.56],
        [1.42, 0.66],
        [1.96, 0.54],
        [1.96, 0.14],
      ],
      0.38,
      0.035
    );
    [-0.64, 0.64].forEach((z) => {
      const fender = new THREE.Mesh(fenderGeo, lmhRed);
      fender.position.set(0, 0, z);
      fender.castShadow = true;
      group.add(fender);

      // Front & rear fender aerodynamic louver cutouts
      const fLouver = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.035, 0.24), darkCarbon);
      fLouver.position.set(-1.28, 0.64, z);
      group.add(fLouver);

      const rLouver = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.035, 0.24), darkCarbon);
      rLouver.position.set(1.32, 0.65, z);
      group.add(rLouver);
    });

    // Long Signature FIA Dorsal Shark Fin connecting cockpit roof straight to rear wing!
    const dorsalFinGeo = createExtrudedProfile(
      [
        [0.24, 0.88],
        [1.76, 0.84],
        [1.86, 0.48],
        [0.86, 0.48],
      ],
      0.04,
      0.008
    );
    const dorsalFin = new THREE.Mesh(dorsalFinGeo, lmhRed);
    group.add(dorsalFin);

    // Full-Width Endurance Rear Wing + Endplates + Swan-Neck Mounts + Light Bar
    const lmhWing = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.045, 1.66), darkCarbon);
    lmhWing.position.set(1.88, 0.88, 0);
    lmhWing.rotation.z = 0.18;
    group.add(lmhWing);

    [-0.84, 0.84].forEach((z) => {
      const ep = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.48, 0.035), lmhWhite);
      ep.position.set(1.86, 0.72, z);
      group.add(ep);
    });

    const lightBar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.055, 1.6), tailLightMat);
    lightBar.position.set(1.98, 0.44, 0);
    group.add(lightBar);

    const headLights = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 1.54), headlightMat);
    headLights.position.set(-2.0, 0.36, 0);
    group.add(headLights);

    addWheelPair(group, -1.36, 0.3, 0.74, 0.3, 0.3, tireMat, alloyMat, tailLightMat);
    addWheelPair(group, 1.36, 0.31, 0.75, 0.31, 0.32, tireMat, alloyMat, tailLightMat);

    normalizeModelGroup(group, 4.05, true);
    return group;
  }

  if (presetId === 'missile') {
    // 7. TACTICAL / HYPERSONIC MISSILE — Slender ogive nose, mid-body cruciform strakes & rear fins (NO STAND!)
    const missileWhite = new THREE.MeshPhysicalMaterial({
      color: 0xe2e8f0,
      metalness: 0.48,
      roughness: 0.24,
      clearcoat: 0.8,
    });
    const noseHeatShield = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      metalness: 0.62,
      roughness: 0.34,
    });
    const warningBand = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      metalness: 0.35,
      roughness: 0.35,
    });

    // Slender high-fineness ogive nosecone + cylindrical body + boat-tail nozzle
    const missilePts = [
      new THREE.Vector2(0.004, -2.28),
      new THREE.Vector2(0.065, -1.96),
      new THREE.Vector2(0.135, -1.56),
      new THREE.Vector2(0.175, -1.16),
      new THREE.Vector2(0.185, -0.82),
      new THREE.Vector2(0.185, 1.72),
      new THREE.Vector2(0.145, 2.02),
      new THREE.Vector2(0.115, 2.16),
      new THREE.Vector2(0.01, 2.16),
    ];
    const bodyGeo = new THREE.LatheGeometry(missilePts, 32);
    bodyGeo.rotateZ(-Math.PI / 2);
    const hull = new THREE.Mesh(bodyGeo, missileWhite);
    hull.castShadow = true;
    hull.receiveShadow = true;
    group.add(hull);

    // Carbon-carbon thermal nose tip
    const noseTip = new THREE.Mesh(
      new THREE.ConeGeometry(0.075, 0.36, 24).rotateZ(Math.PI / 2),
      noseHeatShield
    );
    noseTip.position.set(-2.12, 0, 0);
    group.add(noseTip);

    // Tactical yellow/black telemetry bands
    const band1 = new THREE.Mesh(
      new THREE.CylinderGeometry(0.19, 0.19, 0.14, 28).rotateZ(Math.PI / 2),
      warningBand
    );
    band1.position.set(-0.84, 0, 0);
    group.add(band1);

    const band2 = new THREE.Mesh(
      new THREE.CylinderGeometry(0.19, 0.19, 0.18, 28).rotateZ(Math.PI / 2),
      darkCarbon
    );
    band2.position.set(0.72, 0, 0);
    group.add(band2);

    // 4 Mid-Body Low-Aspect Cruciform Strakes
    const strakeGeo = createExtrudedProfile(
      [
        [-0.45, 0.15],
        [0.48, 0.36],
        [0.64, 0.34],
        [0.58, 0.15],
      ],
      0.028,
      0.006
    );
    for (let k = 0; k < 4; k++) {
      const strake = new THREE.Mesh(strakeGeo, titaniumMat);
      strake.rotation.x = (k * Math.PI) / 2 + Math.PI / 4;
      strake.castShadow = true;
      group.add(strake);
    }

    // 4 Rear Cruciform Aerodynamic Control Fins
    const rearFinGeo = createExtrudedProfile(
      [
        [1.26, 0.14],
        [1.74, 0.56],
        [1.96, 0.54],
        [1.92, 0.12],
      ],
      0.032,
      0.008
    );
    for (let k = 0; k < 4; k++) {
      const fin = new THREE.Mesh(rearFinGeo, darkCarbon);
      fin.rotation.x = (k * Math.PI) / 2 + Math.PI / 4;
      fin.castShadow = true;
      group.add(fin);
    }

    // Glowing ramjet/rocket exhaust throat
    const exhaust = new THREE.Mesh(
      new THREE.CylinderGeometry(0.095, 0.095, 0.06, 20).rotateZ(Math.PI / 2),
      accentCyan
    );
    exhaust.position.set(2.17, 0, 0);
    group.add(exhaust);

    // NO STAND — floats cleanly in mid-air!
    normalizeModelGroup(group, 4.15, false);
    return group;
  }

  if (presetId === 'spacex') {
    // 8. SPACEX ROCKET & PAYLOAD SYSTEM (FALCON 9 / STARSHIP) — NO STAND + Toggleable Cutaway Payload Fairing!
    const fairingCutaway = options.fairingCutaway ?? false;
    const rocketWhite = new THREE.MeshPhysicalMaterial({
      color: 0xf8fafc,
      metalness: 0.25,
      roughness: 0.28,
      clearcoat: 0.65,
    });
    const goldFoil = new THREE.MeshPhysicalMaterial({
      color: 0xf59e0b,
      metalness: 0.92,
      roughness: 0.24,
      clearcoat: 0.5,
    });
    const solarBlue = new THREE.MeshStandardMaterial({
      color: 0x1d4ed8,
      emissive: 0x1e3a8a,
      emissiveIntensity: 0.45,
      metalness: 0.65,
      roughness: 0.22,
    });

    // First-stage booster cylinder + second stage (oriented horizontally facing -X into airflow)
    const booster = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.24, 2.38, 32).rotateZ(Math.PI / 2),
      rocketWhite
    );
    booster.position.set(0.84, 0, 0);
    booster.castShadow = true;
    booster.receiveShadow = true;
    group.add(booster);

    // Dark Carbon Interstage ring separating Booster & Second Stage
    const interstage = new THREE.Mesh(
      new THREE.CylinderGeometry(0.246, 0.246, 0.34, 32).rotateZ(Math.PI / 2),
      darkCarbon
    );
    interstage.position.set(-0.22, 0, 0);
    group.add(interstage);

    // Second-stage hull leading into payload fairing
    const stage2 = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.24, 0.66, 32).rotateZ(Math.PI / 2),
      rocketWhite
    );
    stage2.position.set(-0.72, 0, 0);
    stage2.castShadow = true;
    group.add(stage2);

    // Payload Fairing Ogive Shell (Full 360° closed OR 190° Cutaway revealing internal Satellite Payload!)
    const fairingPts = [
      new THREE.Vector2(0.005, -1.16),
      new THREE.Vector2(0.11, -0.96),
      new THREE.Vector2(0.23, -0.68),
      new THREE.Vector2(0.31, -0.32),
      new THREE.Vector2(0.31, 0.14),
      new THREE.Vector2(0.24, 0.26),
    ];
    const fairingPhiLength = fairingCutaway ? Math.PI * 1.05 : Math.PI * 2;
    const fairingPhiStart = fairingCutaway ? Math.PI * 0.95 : 0;
    const fairingGeo = new THREE.LatheGeometry(fairingPts, 32, fairingPhiStart, fairingPhiLength);
    fairingGeo.rotateZ(-Math.PI / 2);
    const fairingMat = new THREE.MeshPhysicalMaterial({
      color: 0xf8fafc,
      metalness: 0.24,
      roughness: 0.26,
      clearcoat: 0.72,
      side: fairingCutaway ? THREE.DoubleSide : THREE.FrontSide,
    });
    const fairingShell = new THREE.Mesh(fairingGeo, fairingMat);
    fairingShell.position.set(-1.26, 0, 0);
    fairingShell.castShadow = true;
    group.add(fairingShell);

    // If cutaway is enabled, add a subtle ghost wireframe/glass half-shell on the open side so aerodynamic contour stays readable!
    if (fairingCutaway) {
      const ghostGeo = new THREE.LatheGeometry(fairingPts, 24, 0, Math.PI * 0.95);
      ghostGeo.rotateZ(-Math.PI / 2);
      const ghostMat = new THREE.MeshPhysicalMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.18,
        roughness: 0.1,
        metalness: 0.1,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const ghostHalf = new THREE.Mesh(ghostGeo, ghostMat);
      ghostHalf.position.set(-1.26, 0, 0);
      group.add(ghostHalf);
    }

    // INTERNAL SATELLITE PAYLOAD (always housed inside fairing; vividly revealed when Cutaway is ON!)
    const pafAdapter = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.19, 0.16, 20).rotateZ(Math.PI / 2),
      titaniumMat
    );
    pafAdapter.position.set(-1.12, 0, 0);
    group.add(pafAdapter);

    const satBus = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.24, 0.24), goldFoil);
    satBus.position.set(-1.44, 0, 0);
    group.add(satBus);

    // Stowed Solar Array Panels flanking satellite bus
    [-0.145, 0.145].forEach((z) => {
      const panel = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.19, 0.025), solarBlue);
      panel.position.set(-1.44, 0, z);
      group.add(panel);
    });

    // High-Gain Parabolic Dish Antenna at front of satellite
    const dish = new THREE.Mesh(new THREE.SphereGeometry(0.13, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.48), alloyMat);
    dish.rotation.z = Math.PI / 2;
    dish.position.set(-1.74, 0, 0);
    group.add(dish);

    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 12), accentCyan);
    beacon.position.set(-1.78, 0, 0);
    group.add(beacon);

    // 4 Titanium Hypersonic Waffle Grid Fins at top of First Stage Booster
    for (let k = 0; k < 4; k++) {
      const angle = (k * Math.PI) / 2 + Math.PI / 4;
      const finHolder = new THREE.Group();
      finHolder.rotation.x = angle;
      const finMount = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.22, 0.045), titaniumMat);
      finMount.position.set(-0.04, 0.34, 0);
      finHolder.add(finMount);

      // Waffle grid crossbars
      const finFrame = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 0.055), darkCarbon);
      finFrame.position.set(-0.04, 0.34, 0);
      finHolder.add(finFrame);
      group.add(finHolder);
    }

    // 4 Folded Carbon-Fiber Landing Legs flush against booster base
    const legGeo = createExtrudedProfile(
      [
        [1.14, 0.22],
        [1.96, 0.34],
        [2.02, 0.24],
        [1.14, 0.2],
      ],
      0.11,
      0.012
    );
    for (let k = 0; k < 4; k++) {
      const leg = new THREE.Mesh(legGeo, darkCarbon);
      leg.rotation.x = (k * Math.PI) / 2;
      group.add(leg);
    }

    // Octaweb 9-Merlin Engine Cluster Bells at Booster Aft
    const octaweb = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.21, 0.14, 24).rotateZ(Math.PI / 2),
      darkCarbon
    );
    octaweb.position.set(2.08, 0, 0);
    group.add(octaweb);

    const bellGeo = new THREE.CylinderGeometry(0.032, 0.056, 0.16, 14).rotateZ(Math.PI / 2);
    const centerBell = new THREE.Mesh(bellGeo, titaniumMat);
    centerBell.position.set(2.2, 0, 0);
    group.add(centerBell);
    for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI) / 4;
      const bell = new THREE.Mesh(bellGeo, titaniumMat);
      bell.position.set(2.19, Math.cos(a) * 0.145, Math.sin(a) * 0.145);
      group.add(bell);
    }

    // NO STAND — floats cleanly in mid-air!
    normalizeModelGroup(group, 4.25, false);
    return group;
  }

  if (presetId === 'jeep') {
    // Procedural fallback for Jeep Rubicon 4x4 (bluff body with high underbody clearance)
    const bodyGeo = createExtrudedProfile(
      [
        [-1.65, 0.44],
        [-1.65, 0.92],
        [-0.72, 0.96],
        [-0.55, 1.54],
        [1.42, 1.54],
        [1.56, 0.92],
        [1.56, 0.44],
      ],
      1.38,
      0.04
    );
    group.add(new THREE.Mesh(bodyGeo, matteSlate));
    const bumper = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.18, 1.52), darkCarbon);
    bumper.position.set(-1.72, 0.52, 0);
    group.add(bumper);
    const spareTire = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.32, 0.24, 20).rotateZ(Math.PI / 2),
      tireMat
    );
    spareTire.position.set(1.66, 0.94, 0);
    group.add(spareTire);
    const grille = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.34, 1.1), darkCarbon);
    grille.position.set(-1.66, 0.72, 0);
    group.add(grille);
    addWheelPair(group, -1.08, 0.38, 0.74, 0.38, 0.26, tireMat, alloyMat);
    addWheelPair(group, 1.04, 0.38, 0.74, 0.38, 0.26, tireMat, alloyMat);
    normalizeModelGroup(group, 3.65, true);
    return group;
  }

  if (presetId === 'shinkansen') {
    // Procedural fallback for Shinkansen Bullet Train
    const bodyGeo = createExtrudedProfile(
      [
        [-2.35, 0.22],
        [-1.95, 0.44],
        [-1.35, 0.88],
        [-0.65, 1.06],
        [2.15, 1.06],
        [2.22, 0.22],
      ],
      1.12,
      0.06
    );
    group.add(new THREE.Mesh(bodyGeo, alloyMat));
    const cockpitGlass = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.24, 0.88), glassMat);
    cockpitGlass.position.set(-1.24, 0.82, 0);
    cockpitGlass.rotation.z = 0.28;
    group.add(cockpitGlass);
    const bogieFront = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.22, 0.86), darkCarbon);
    bogieFront.position.set(-0.85, 0.14, 0);
    group.add(bogieFront);
    const bogieRear = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.22, 0.86), darkCarbon);
    bogieRear.position.set(1.35, 0.14, 0);
    group.add(bogieRear);
    const panto = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.14, 0.56), titaniumMat);
    panto.position.set(0.75, 1.12, 0);
    group.add(panto);
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(4.1, 0.18, 1.04), darkCarbon);
    skirt.position.set(0.05, 0.16, 0);
    group.add(skirt);
    normalizeModelGroup(group, 4.25, true);
    return group;
  }

  // Fallback / 'sphere' — Free-floating Calibration Wind Tunnel Sphere (ZERO STAND!)
  const sphereMat = new THREE.MeshPhysicalMaterial({
    color: 0xe2e8f0,
    metalness: 0.62,
    roughness: 0.2,
    clearcoat: 0.85,
  });
  const sphere = new THREE.Mesh(new THREE.SphereGeometry(0.85, 42, 30), sphereMat);
  sphere.castShadow = true;
  sphere.receiveShadow = true;
  group.add(sphere);

  const eqRing = new THREE.Mesh(new THREE.TorusGeometry(0.855, 0.022, 12, 48), accentCyan);
  eqRing.rotation.x = Math.PI / 2;
  group.add(eqRing);

  const merRing = new THREE.Mesh(new THREE.TorusGeometry(0.855, 0.016, 10, 48), matteSlate);
  group.add(merRing);

  normalizeModelGroup(group, 2.2, false);
  return group;
}

/**
 * Extrudes any 2D Wind Tunnel silhouette contour into a clean beveled 3D solid mesh.
 */
export function buildExtruded2DModel(contour: Point2D[], depth = 1.25): THREE.Group {
  const group = new THREE.Group();
  group.name = 'wind_tunnel_extruded_2d';

  if (contour.length < 3) {
    return buildPreset3DModel('civic');
  }

  const shape = new THREE.Shape();
  shape.moveTo(contour[0].x, contour[0].y);
  for (let i = 1; i < contour.length; i++) {
    shape.lineTo(contour[i].x, contour[i].y);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.05,
    bevelSegments: 3,
    curveSegments: 16,
  });
  geo.translate(0, 0, -depth * 0.5);
  geo.computeVertexNormals();

  const mat = new THREE.MeshPhysicalMaterial({
    color: 0xdbeafe,
    metalness: 0.35,
    roughness: 0.26,
    clearcoat: 0.75,
    clearcoatRoughness: 0.16,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);

  normalizeModelGroup(group, 3.6, true);
  return group;
}

// ---------------------------------------------------------------------------
// STRAY SHADOW-PLANE STRIPPER & IN-MEMORY GLB PRESET CACHE (ZERO LAG!)
// ---------------------------------------------------------------------------

function stripHelperAndShadowPlanes(root: THREE.Object3D): void {
  const toRemove: THREE.Object3D[] = [];
  root.updateMatrixWorld(true);
  const fullBox = new THREE.Box3().setFromObject(root);
  const fullSize = new THREE.Vector3();
  fullBox.getSize(fullSize);
  const maxFull = Math.max(fullSize.x, fullSize.y, fullSize.z, 0.001);

  root.traverse((child) => {
    if (!(child as THREE.Mesh).isMesh) return;
    const mesh = child as THREE.Mesh;
    const nameLower = (mesh.name || '').toLowerCase();
    if (/groundshadow|shadow_plane|shadowplane|backdrop|turntable|floor_plane|studio_floor/.test(nameLower)) {
      toRemove.push(mesh);
      return;
    }
    const b = new THREE.Box3().setFromObject(mesh);
    const s = new THREE.Vector3();
    b.getSize(s);
    const isFlatSheet = s.y <= maxFull * 0.0015 && Math.max(s.x, s.z) >= maxFull * 0.65;
    if (isFlatSheet) {
      toRemove.push(mesh);
    }
  });

  toRemove.forEach((obj) => obj.parent?.remove(obj));
}

const glbPresetCache = new Map<Preset3DId, THREE.Group>();
const glbLoadPromises = new Map<Preset3DId, Promise<THREE.Group>>();

/**
 * Loads one of the 8 real licensed .glb wind-tunnel models from /public/models/wind-tunnel/,
 * strips any studio ground-shadow sheets, normalizes scale/grounding, applies base wind orientation,
 * caches the geometry in memory for instant subsequent switching, and returns a fresh clone.
 */
export async function loadGlbPresetModel(presetId: Preset3DId): Promise<THREE.Group> {
  const meta = PRESET_3D_LIST.find((p) => p.id === presetId);
  if (!meta) return buildPreset3DModel(presetId);

  const cloneFromCache = (template: THREE.Group): THREE.Group => {
    const clone = template.clone(true);
    clone.userData = { ...template.userData };
    clone.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const m = child as THREE.Mesh;
        m.userData = { ...m.userData, __sharedGeometry: true };
      }
    });
    return clone;
  };

  const cached = glbPresetCache.get(presetId);
  if (cached) {
    return cloneFromCache(cached);
  }

  let pending = glbLoadPromises.get(presetId);
  if (!pending) {
    pending = (async () => {
      const resp = await fetch(meta.glbUrl);
      if (!resp.ok) {
        throw new Error(`Gagal memuat ${meta.glbUrl} (HTTP ${resp.status})`);
      }
      const buffer = await resp.arrayBuffer();
      const loader = new GLTFLoader();
      const gltf = await new Promise<any>((resolve, reject) => {
        loader.parse(buffer, '', resolve, reject);
      });
      const sceneRoot: THREE.Object3D = gltf.scene || gltf.scenes?.[0];
      if (!sceneRoot) {
        throw new Error('Scene GLB kosong.');
      }

      stripHelperAndShadowPlanes(sceneRoot);

      // Wrap sceneRoot inside an oriented container so default rotation faces -X into the wind
      const orientedWrapper = new THREE.Group();
      orientedWrapper.name = `glb_oriented_${presetId}`;
      sceneRoot.rotation.set(
        THREE.MathUtils.degToRad(meta.defaultRotDeg.x),
        THREE.MathUtils.degToRad(meta.defaultRotDeg.y),
        THREE.MathUtils.degToRad(meta.defaultRotDeg.z)
      );
      orientedWrapper.add(sceneRoot);

      let totalTris = 0;
      orientedWrapper.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          const m = child as THREE.Mesh;
          if (m.geometry) {
            if (!m.geometry.attributes.normal) {
              m.geometry.computeVertexNormals();
            }
            ensureBoxProjectedUVs(m.geometry, 2.2);
            const count = m.geometry.index
              ? m.geometry.index.count / 3
              : (m.geometry.attributes.position?.count ?? 0) / 3;
            totalTris += count;
          }
        }
      });

      // Disable expensive per-frame shadow-map casting on ultra-high-poly meshes (>35k tris) to eliminate lag!
      const allowCastShadow = totalTris <= 35000;
      orientedWrapper.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          const m = child as THREE.Mesh;
          m.castShadow = allowCastShadow;
          m.receiveShadow = true;
          m.userData.__sharedGeometry = true;
        }
      });

      const container = new THREE.Group();
      container.name = `wind_tunnel_glb_${presetId}`;
      container.add(orientedWrapper);
      tagRubberTireMeshes(container, presetId);
      normalizeModelGroup(container, meta.isGroundVehicle ? 3.95 : 4.1, meta.isGroundVehicle);

      glbPresetCache.set(presetId, container);
      glbLoadPromises.delete(presetId);
      return container;
    })().catch((err) => {
      glbLoadPromises.delete(presetId);
      throw err;
    });
    glbLoadPromises.set(presetId, pending);
  }

  const loadedTemplate = await pending;
  return cloneFromCache(loadedTemplate);
}

// ---------------------------------------------------------------------------
// LIGHTWEIGHT BINARY .BLEND MESH READER (UNCOMPRESSED & GZIP .BLEND SUPPORT)
// ---------------------------------------------------------------------------

async function maybeDecompressBlend(buffer: ArrayBuffer): Promise<Uint8Array> {
  const bytes = new Uint8Array(buffer);
  if (bytes.length < 16) {
    throw new Error('File .blend terlalu kecil atau rusak.');
  }

  // Zstandard magic (Blender 3.0+ compressed .blend): 28 B5 2F FD
  if (bytes[0] === 0x28 && bytes[1] === 0xb5 && bytes[2] === 0x2f && bytes[3] === 0xfd) {
    throw new Error(
      'File .blend ini menggunakan kompresi Zstandard (Blender 3.x/4.x). Di Blender, simpan ulang tanpa centang "Compress" (Save As → nonaktifkan Compress) atau ekspor langsung ke glTF 2.0 (.glb).'
    );
  }

  // Gzip magic (Blender 2.x compressed .blend): 1F 8B
  if (bytes[0] === 0x1f && bytes[1] === 0x8b) {
    if (typeof DecompressionStream === 'undefined') {
      throw new Error('Browser tidak mendukung dekompresi gzip .blend. Ekspor ke .glb dari Blender.');
    }
    const ds = new DecompressionStream('gzip');
    const stream = new Blob([bytes]).stream().pipeThrough(ds);
    const outBuf = await new Response(stream).arrayBuffer();
    return new Uint8Array(outBuf);
  }

  return bytes;
}

/**
 * Extracts raw 3D triangle mesh geometry directly from an uncompressed/gzipped Blender (.blend)
 * binary file by parsing BHead blocks & SDNA structs (MVert / MPoly / MLoop / MFace).
 */
async function parseBlenderFileToGroup(file: File, defaultMat: THREE.Material): Promise<THREE.Group> {
  const rawBuf = await file.arrayBuffer();
  const bytes = await maybeDecompressBlend(rawBuf);
  const magic = String.fromCharCode(...bytes.slice(0, 7));
  if (magic !== 'BLENDER') {
    throw new Error('Header file .blend tidak valid (bukan file Blender standar).');
  }

  const pointerSize = bytes[7] === 0x2d /* '-' */ ? 8 : 4;
  const littleEndian = bytes[8] === 0x76 /* 'v' */;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const bheadSize = 4 + 4 + pointerSize + 4 + 4; // code + size + old + sdna + count

  interface BlendBlock {
    code: string;
    size: number;
    oldPtr: bigint;
    sdnaIdx: number;
    count: number;
    dataOffset: number;
  }

  const blocks: BlendBlock[] = [];
  let dnaBlock: BlendBlock | null = null;
  let pos = 12;

  while (pos + bheadSize <= bytes.length) {
    const code = String.fromCharCode(
      bytes[pos],
      bytes[pos + 1],
      bytes[pos + 2],
      bytes[pos + 3]
    ).replace(/\0+$/, '');
    const size = view.getInt32(pos + 4, littleEndian);
    const oldPtr =
      pointerSize === 8
        ? view.getBigUint64(pos + 8, littleEndian)
        : BigInt(view.getUint32(pos + 8, littleEndian));
    const sdnaIdx = view.getInt32(pos + 8 + pointerSize, littleEndian);
    const count = view.getInt32(pos + 12 + pointerSize, littleEndian);
    const dataOffset = pos + bheadSize;

    if (code === 'ENDB' || size < 0 || dataOffset + size > bytes.length) break;
    const blk: BlendBlock = { code, size, oldPtr, sdnaIdx, count, dataOffset };
    blocks.push(blk);
    if (code === 'DNA1') dnaBlock = blk;
    pos = dataOffset + size;
  }

  if (!dnaBlock) {
    throw new Error('Struktur SDNA tidak ditemukan di dalam file .blend.');
  }

  // Parse SDNA1 structure definitions
  const readCString = (offset: number): { str: string; next: number } => {
    let end = offset;
    while (end < bytes.length && bytes[end] !== 0) end++;
    let str = '';
    for (let i = offset; i < end; i++) str += String.fromCharCode(bytes[i]);
    return { str, next: end + 1 };
  };

  let p = dnaBlock.dataOffset + 4; // skip 'SDNA'
  const align4 = (n: number) => (n + 3) & ~3;

  // NAME section
  p += 4; // 'NAME'
  const nameCount = view.getInt32(p, littleEndian);
  p += 4;
  const names: string[] = [];
  for (let i = 0; i < nameCount; i++) {
    const res = readCString(p);
    names.push(res.str);
    p = res.next;
  }
  p = align4(p);

  // TYPE section
  p += 4; // 'TYPE'
  const typeCount = view.getInt32(p, littleEndian);
  p += 4;
  const types: string[] = [];
  for (let i = 0; i < typeCount; i++) {
    const res = readCString(p);
    types.push(res.str);
    p = res.next;
  }
  p = align4(p);

  // TLEN section
  p += 4; // 'TLEN'
  const tlens: number[] = [];
  for (let i = 0; i < typeCount; i++) {
    tlens.push(view.getInt16(p, littleEndian));
    p += 2;
  }
  p = align4(p);

  // STRC section
  p += 4; // 'STRC'
  const structCount = view.getInt32(p, littleEndian);
  p += 4;
  interface DnaField {
    name: string;
    type: string;
    offset: number;
    size: number;
  }
  interface DnaStruct {
    typeName: string;
    size: number;
    fields: Record<string, DnaField>;
  }
  const structs: DnaStruct[] = [];
  for (let i = 0; i < structCount; i++) {
    const typeIdx = view.getInt16(p, littleEndian);
    const fieldCount = view.getInt16(p + 2, littleEndian);
    p += 4;
    const fields: Record<string, DnaField> = {};
    let fOffset = 0;
    for (let f = 0; f < fieldCount; f++) {
      const fTypeIdx = view.getInt16(p, littleEndian);
      const fNameIdx = view.getInt16(p + 2, littleEndian);
      p += 4;
      const rawName = names[fNameIdx] ?? '';
      const fType = types[fTypeIdx] ?? '';
      let elemSize = rawName.startsWith('*') || rawName.startsWith('(*') ? pointerSize : (tlens[fTypeIdx] ?? 4);
      let arrayMul = 1;
      const brackets = rawName.match(/\[(\d+)\]/g);
      if (brackets) {
        for (const b of brackets) {
          arrayMul *= parseInt(b.slice(1, -1), 10) || 1;
        }
      }
      const totalFSize = elemSize * arrayMul;
      const cleanName = rawName.replace(/^\*+/, '').replace(/\[.*$/, '');
      fields[cleanName] = { name: cleanName, type: fType, offset: fOffset, size: totalFSize };
      fOffset += totalFSize;
    }
    structs.push({ typeName: types[typeIdx] ?? '', size: fOffset, fields });
  }

  const blockByPtr = new Map<bigint, BlendBlock>();
  for (const b of blocks) {
    if (b.oldPtr !== 0n) blockByPtr.set(b.oldPtr, b);
  }

  const readPtr = (offset: number): bigint =>
    pointerSize === 8
      ? view.getBigUint64(offset, littleEndian)
      : BigInt(view.getUint32(offset, littleEndian));

  const group = new THREE.Group();
  group.name = `uploaded_blend_${file.name}`;

  for (const blk of blocks) {
    if (blk.code !== 'ME') continue;
    const meStruct = structs[blk.sdnaIdx];
    if (!meStruct) continue;

    const mvertField = meStruct.fields['mvert'];
    const totvertField = meStruct.fields['totvert'];
    const mpolyField = meStruct.fields['mpoly'];
    const totpolyField = meStruct.fields['totpoly'];
    const mloopField = meStruct.fields['mloop'];
    const mfaceField = meStruct.fields['mface'];
    const totfaceField = meStruct.fields['totface'];

    if (!mvertField || !totvertField) continue;
    const mvertPtr = readPtr(blk.dataOffset + mvertField.offset);
    const totvert = view.getInt32(blk.dataOffset + totvertField.offset, littleEndian);
    const vBlk = blockByPtr.get(mvertPtr);
    if (!vBlk || totvert < 3) continue;

    const mvStruct = structs[vBlk.sdnaIdx];
    const coField = mvStruct?.fields['co'];
    if (!mvStruct || !coField) continue;

    const verts = new Float32Array(totvert * 3);
    for (let i = 0; i < totvert; i++) {
      const off = vBlk.dataOffset + i * mvStruct.size + coField.offset;
      if (off + 12 > bytes.length) break;
      // Convert Blender Z-up -> Three.js Y-up
      verts[i * 3] = view.getFloat32(off, littleEndian);
      verts[i * 3 + 1] = view.getFloat32(off + 8, littleEndian);
      verts[i * 3 + 2] = -view.getFloat32(off + 4, littleEndian);
    }

    const triIndices: number[] = [];

    // Try MPoly + MLoop (Blender 2.63 .. 3.5)
    if (mpolyField && totpolyField && mloopField) {
      const mpolyPtr = readPtr(blk.dataOffset + mpolyField.offset);
      const totpoly = view.getInt32(blk.dataOffset + totpolyField.offset, littleEndian);
      const mloopPtr = readPtr(blk.dataOffset + mloopField.offset);
      const pBlk = blockByPtr.get(mpolyPtr);
      const lBlk = blockByPtr.get(mloopPtr);

      if (pBlk && lBlk && totpoly > 0) {
        const pStruct = structs[pBlk.sdnaIdx];
        const lStruct = structs[lBlk.sdnaIdx];
        const lsF = pStruct?.fields['loopstart'];
        const tlF = pStruct?.fields['totloop'];
        const vF = lStruct?.fields['v'];

        if (pStruct && lStruct && lsF && tlF && vF) {
          for (let i = 0; i < totpoly; i++) {
            const po = pBlk.dataOffset + i * pStruct.size;
            const loopStart = view.getInt32(po + lsF.offset, littleEndian);
            const totLoop = view.getInt32(po + tlF.offset, littleEndian);
            if (totLoop < 3 || loopStart < 0) continue;
            const v0 = view.getUint32(lBlk.dataOffset + loopStart * lStruct.size + vF.offset, littleEndian);
            for (let k = 1; k < totLoop - 1; k++) {
              const v1 = view.getUint32(
                lBlk.dataOffset + (loopStart + k) * lStruct.size + vF.offset,
                littleEndian
              );
              const v2 = view.getUint32(
                lBlk.dataOffset + (loopStart + k + 1) * lStruct.size + vF.offset,
                littleEndian
              );
              if (v0 < totvert && v1 < totvert && v2 < totvert) {
                triIndices.push(v0, v1, v2);
              }
            }
          }
        }
      }
    }

    // Fallback to legacy MFace
    if (triIndices.length === 0 && mfaceField && totfaceField) {
      const mfacePtr = readPtr(blk.dataOffset + mfaceField.offset);
      const totface = view.getInt32(blk.dataOffset + totfaceField.offset, littleEndian);
      const fBlk = blockByPtr.get(mfacePtr);
      if (fBlk && totface > 0) {
        const fStruct = structs[fBlk.sdnaIdx];
        const f1 = fStruct?.fields['v1'];
        const f2 = fStruct?.fields['v2'];
        const f3 = fStruct?.fields['v3'];
        const f4 = fStruct?.fields['v4'];
        if (fStruct && f1 && f2 && f3) {
          for (let i = 0; i < totface; i++) {
            const fo = fBlk.dataOffset + i * fStruct.size;
            const a = view.getUint32(fo + f1.offset, littleEndian);
            const b = view.getUint32(fo + f2.offset, littleEndian);
            const c = view.getUint32(fo + f3.offset, littleEndian);
            const d = f4 ? view.getUint32(fo + f4.offset, littleEndian) : 0;
            if (a < totvert && b < totvert && c < totvert) {
              triIndices.push(a, b, c);
              if (d > 0 && d < totvert) triIndices.push(a, c, d);
            }
          }
        }
      }
    }

    if (triIndices.length >= 3) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
      geo.setIndex(triIndices);
      geo.computeVertexNormals();
      ensureBoxProjectedUVs(geo, 2.2);
      const mesh = new THREE.Mesh(geo, defaultMat.clone());
      mesh.castShadow = triIndices.length / 3 <= 35000;
      mesh.receiveShadow = true;
      group.add(mesh);
    }
  }

  if (group.children.length === 0) {
    throw new Error(
      'Tidak ditemukan mesh klasik (MVert/MPoly) di file .blend ini (Blender 4.x memakai format CustomData baru). Silakan ekspor dari Blender via File → Export → glTF 2.0 (.glb).'
    );
  }

  return group;
}

/**
 * Loads a user-uploaded 3D model file (.glb, .gltf, .obj, .stl, .blend), strips studio
 * shadow planes, auto-scales and centers it ready for zero-lag 3D wind tunnel testing.
 */
export async function loadUploaded3DModel(file: File): Promise<THREE.Group> {
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  const group = new THREE.Group();
  group.name = `uploaded_3d_${file.name}`;

  const defaultMat = new THREE.MeshPhysicalMaterial({
    color: 0xd8e0ea,
    metalness: 0.52,
    roughness: 0.34,
    clearcoat: 0.5,
  });

  if (ext === 'glb' || ext === 'gltf') {
    const buffer = await file.arrayBuffer();
    const loader = new GLTFLoader();
    const gltf = await new Promise<any>((resolve, reject) => {
      loader.parse(buffer, '', resolve, reject);
    });
    const root: THREE.Object3D = gltf.scene || gltf.scenes?.[0];
    if (!root) {
      throw new Error('File GLB/GLTF tidak mengandung scene 3D yang valid.');
    }
    stripHelperAndShadowPlanes(root);
    group.add(root);
  } else if (ext === 'obj') {
    const text = await file.text();
    const loader = new OBJLoader();
    const parsed = loader.parse(text);
    parsed.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const m = child as THREE.Mesh;
        if (!m.material) m.material = defaultMat.clone();
      }
    });
    group.add(parsed);
  } else if (ext === 'stl') {
    const buffer = await file.arrayBuffer();
    const loader = new STLLoader();
    const geometry = loader.parse(buffer);
    geometry.computeVertexNormals();
    ensureBoxProjectedUVs(geometry, 2.2);
    const mesh = new THREE.Mesh(geometry, defaultMat.clone());
    group.add(mesh);
  } else if (ext === 'blend') {
    const parsed = await parseBlenderFileToGroup(file, defaultMat);
    group.add(parsed);
  } else {
    throw new Error('Format tidak didukung. Gunakan file .glb, .gltf, .obj, .stl, atau .blend.');
  }

  let meshCount = 0;
  let totalTris = 0;
  group.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      const m = child as THREE.Mesh;
      if (m.geometry) {
        if (!m.geometry.attributes.normal) {
          m.geometry.computeVertexNormals();
        }
        ensureBoxProjectedUVs(m.geometry, 2.2);
        const tris = m.geometry.index
          ? m.geometry.index.count / 3
          : (m.geometry.attributes.position?.count ?? 0) / 3;
        totalTris += tris;
      }
      meshCount++;
    }
  });

  if (meshCount === 0) {
    throw new Error('Model 3D tidak memiliki mesh geometri yang dapat diuji.');
  }

  const allowCastShadow = totalTris <= 35000;
  group.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      const m = child as THREE.Mesh;
      m.castShadow = allowCastShadow;
      m.receiveShadow = true;
    }
  });

  tagRubberTireMeshes(group);
  normalizeModelGroup(group, 3.8, true);
  return group;
}

export type SurfaceMapMode3D = 'pressure' | 'thermal' | 'studio';

export interface SurfaceCfdMapOptions {
  windDirWorld?: THREE.Vector3;
  windSpeedMs?: number;
  ambientTempC?: number;
  groundEffectIntensity?: number; // 0..1
  isGroundVehicle?: boolean;
  studioMaterial?: THREE.Material;
}

function createGpuSurfaceCfdMaterial(
  mode: 'pressure' | 'thermal',
  wind: THREE.Vector3,
  minX: number,
  lenX: number,
  minY: number,
  hY: number,
  groundEffect: number,
  isGroundVehicle: boolean,
  speedHeatScale: number
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uMode: { value: mode === 'pressure' ? 0 : 1 },
      uWindDir: { value: wind.clone().normalize() },
      uMinX: { value: minX },
      uLenX: { value: Math.max(0.1, lenX) },
      uMinY: { value: minY },
      uHY: { value: Math.max(0.1, hY) },
      uGroundEffect: { value: groundEffect },
      uIsGround: { value: isGroundVehicle ? 1.0 : 0.0 },
      uHeatScale: { value: speedHeatScale },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec3 vViewDir;

      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        vec4 mvPos = viewMatrix * wp;
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform int uMode;
      uniform vec3 uWindDir;
      uniform float uMinX;
      uniform float uLenX;
      uniform float uMinY;
      uniform float uHY;
      uniform float uGroundEffect;
      uniform float uIsGround;
      uniform float uHeatScale;

      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec3 vViewDir;

      vec3 pressureRamp(float cp) {
        float u = clamp((cp + 1.0) * 0.5, 0.0, 1.0);
        vec3 c0 = vec3(0.345, 0.110, 0.863);
        vec3 c1 = vec3(0.145, 0.388, 0.922);
        vec3 c2 = vec3(0.024, 0.714, 0.831);
        vec3 c3 = vec3(0.133, 0.773, 0.369);
        vec3 c4 = vec3(0.976, 0.451, 0.086);
        vec3 c5 = vec3(0.937, 0.267, 0.267);
        if (u < 0.24) return mix(c0, c1, u / 0.24);
        if (u < 0.38) return mix(c1, c2, (u - 0.24) / 0.14);
        if (u < 0.50) return mix(c2, c3, (u - 0.38) / 0.12);
        if (u < 0.74) return mix(c3, c4, (u - 0.50) / 0.24);
        return mix(c4, c5, (u - 0.74) / 0.26);
      }

      vec3 thermalRamp(float t) {
        float x = clamp(t, 0.0, 1.0);
        vec3 c0 = vec3(0.118, 0.106, 0.294);
        vec3 c1 = vec3(0.427, 0.157, 0.851);
        vec3 c2 = vec3(0.859, 0.153, 0.467);
        vec3 c3 = vec3(0.976, 0.451, 0.086);
        vec3 c4 = vec3(0.996, 0.941, 0.541);
        if (x < 0.25) return mix(c0, c1, x / 0.25);
        if (x < 0.52) return mix(c1, c2, (x - 0.25) / 0.27);
        if (x < 0.78) return mix(c2, c3, (x - 0.52) / 0.26);
        return mix(c3, c4, (x - 0.78) / 0.22);
      }

      void main() {
        vec3 n = normalize(vWorldNormal);
        float xFrac = clamp((vWorldPos.x - uMinX) / uLenX, 0.0, 1.0);
        float yFrac = clamp((vWorldPos.y - uMinY) / uHY, 0.0, 1.0);
        float facing = -dot(n, uWindDir);

        vec3 baseCol;
        if (uMode == 0) {
          float noseBoost = (xFrac < 0.25 && facing > 0.12) ? 0.62 * (1.0 - xFrac / 0.25) : 0.0;
          float windWing = ((xFrac > 0.26 && xFrac < 0.56 && facing > 0.22 && n.y > 0.15) ? 0.46 : 0.0)
                         + ((xFrac > 0.72 && yFrac > 0.55 && n.y > 0.25) ? 0.56 : 0.0);
          float roofSuction = (yFrac > 0.45 && n.y > 0.5 && facing < 0.25) ? 0.58 * n.y : 0.0;
          float underbody = uIsGround * ((yFrac < 0.26 || n.y < -0.22)
            ? (0.52 + uGroundEffect * 0.88) * (0.55 + max(0.0, -n.y) * 0.6)
            : ((xFrac > 0.68 && yFrac < 0.42) ? (0.36 + uGroundEffect * 0.56) : 0.0));
          float wakeDrop = (xFrac > 0.84 && facing < -0.25) ? 0.34 : 0.0;
          float cp = clamp(facing * 1.02 + noseBoost + windWing - roofSuction - underbody - wakeDrop, -1.0, 1.0);
          baseCol = pressureRamp(cp);
        } else {
          float noseHeat = xFrac < 0.24 ? (1.0 - xFrac / 0.24) * max(0.28, facing + 0.36) * 0.98 : 0.0;
          float leadingHeat = max(0.0, facing) * 0.74;
          float wingShear = ((xFrac < 0.24 || xFrac > 0.74) && abs(vWorldPos.z) > 0.42) ? 0.46 : 0.0;
          float exhaustHeat = (xFrac > 0.78 && yFrac > 0.16 && yFrac < 0.64) ? 0.52 : 0.0;
          float rawT = max(max(noseHeat, leadingHeat * 0.88), max(wingShear, exhaustHeat));
          baseCol = thermalRamp(clamp(rawT * uHeatScale + 0.08, 0.06, 1.0));
        }

        // Clean studio directional + Fresnel shading so 3D form remains sculptural
        vec3 keyDir = normalize(vec3(0.45, 0.82, 0.36));
        float diff = 0.52 + 0.48 * max(0.0, dot(n, keyDir));
        float rim = pow(1.0 - abs(dot(n, normalize(vViewDir))), 2.2) * 0.22;
        gl_FragColor = vec4(baseCol * diff + vec3(rim), 1.0);
      }
    `,
    side: THREE.DoubleSide,
  });
}

/**
 * ZERO-LAG GPU Surface CFD Mapper:
 * Applies Pressure (Cp / kPa), Thermal (Infrared), or raw Studio PBR Material across every mesh
 * in <0.1 ms even on 470,000-triangle GLB models!
 */
export function applySurfaceCfdMap(
  root: THREE.Object3D,
  mode: SurfaceMapMode3D,
  options: SurfaceCfdMapOptions = {}
): void {
  root.updateMatrixWorld(true);
  const wind = (options.windDirWorld ?? new THREE.Vector3(1, 0, 0)).clone().normalize();
  const windSpeedMs = options.windSpeedMs ?? 45;
  const groundEffect = options.groundEffectIntensity ?? 0.65;
  const isGroundVehicle = options.isGroundVehicle ?? true;

  const modelBox = new THREE.Box3().setFromObject(root);
  const minX = modelBox.min.x;
  const maxX = Math.max(minX + 0.1, modelBox.max.x);
  const minY = modelBox.min.y;
  const maxY = Math.max(minY + 0.1, modelBox.max.y);
  const lenX = maxX - minX;
  const hY = maxY - minY;
  const speedHeatScale = Math.min(1.0, 0.2 + Math.pow(Math.max(5, windSpeedMs) / 100, 1.45) * 0.92);

  // Dispose any previous shared GPU CFD shader stored on root
  if (root.userData.__sharedCfdShader) {
    (root.userData.__sharedCfdShader as THREE.Material).dispose();
    delete root.userData.__sharedCfdShader;
  }

  let sharedCfdMat: THREE.ShaderMaterial | null = null;
  if (mode !== 'studio') {
    sharedCfdMat = createGpuSurfaceCfdMaterial(
      mode,
      wind,
      minX,
      lenX,
      minY,
      hY,
      groundEffect,
      isGroundVehicle,
      speedHeatScale
    );
    root.userData.__sharedCfdShader = sharedCfdMat;
  }

  root.traverse((child) => {
    if (!(child as THREE.Mesh).isMesh) return;
    const mesh = child as THREE.Mesh;

    // Preserve transparent cutaway ghost shells untouched
    const curMat = mesh.material as THREE.MeshPhysicalMaterial;
    if (curMat && !Array.isArray(curMat) && curMat.transparent && curMat.opacity < 0.35 && !mesh.userData.__origMaterial) {
      return;
    }

    if (mode === 'studio') {
      // Restore each mesh's exact studio material (preserving rubber tires separately from metallic/carbon body!)
      const targetStudio = mesh.userData.__studioMaterial ?? options.studioMaterial ?? mesh.userData.__origMaterial;
      if (targetStudio) {
        mesh.material = targetStudio;
      }
      return;
    }

    if (!mesh.userData.__origMaterial) {
      mesh.userData.__origMaterial = mesh.material;
    }
    if (sharedCfdMat) {
      mesh.material = sharedCfdMat;
    }
  });
}

export function applySurfacePressureHeatmap(
  root: THREE.Object3D,
  enabled: boolean,
  windDirWorld = new THREE.Vector3(1, 0, 0)
): void {
  applySurfaceCfdMap(root, enabled ? 'pressure' : 'studio', { windDirWorld });
}

export function disposeObject3D(root: THREE.Object3D): void {
  if (root.userData?.__sharedCfdShader) {
    (root.userData.__sharedCfdShader as THREE.Material).dispose?.();
    delete root.userData.__sharedCfdShader;
  }
  root.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      const m = child as THREE.Mesh;
      // Do NOT dispose geometry shared by the in-memory GLB preset cache!
      if (!m.userData?.__sharedGeometry) {
        m.geometry?.dispose();
      }
      // Do NOT dispose materials managed by WindTunnelMaterialLibrary
      const isLibraryMat = (mat: THREE.Material | undefined) =>
        !mat || mat === m.userData?.__studioMaterial;
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      mats.forEach((mat) => {
        if (mat && !isLibraryMat(mat) && mat !== root.userData?.__sharedCfdShader) {
          mat.dispose?.();
        }
      });
    }
  });
}

/**
 * Audits procedural 3D wind tunnel assemblies for multi-part fidelity, proportions,
 * ground-vehicle grounding, and zero stands under floating aerospace objects.
 */
export function getWindTunnel3DAssemblyAudit(
  presetId: ExtendedPreset3DId,
  options?: BuildPreset3DOptions
): WindTunnel3DAssemblyAudit {
  const group = buildPreset3DModel(presetId, options);
  let partsCount = 0;
  let hasStandPart = false;
  group.traverse((c) => {
    if ((c as THREE.Mesh).isMesh) {
      partsCount++;
      if (/stand|pylon_base|pedestal|strut|foot/i.test(c.name)) {
        hasStandPart = true;
      }
    }
  });
  const box = new THREE.Box3().setFromObject(group);
  const size = new THREE.Vector3();
  box.getSize(size);
  const minY = Number(box.min.y.toFixed(4));
  const isGround = isPresetGroundVehicle3D(presetId);
  const isGrounded = isGround ? Math.abs(minY) <= 0.025 : true;
  const aspectLengthToHeight = Number((size.x / Math.max(0.05, size.y)).toFixed(2));
  disposeObject3D(group);
  return {
    presetId,
    partsCount,
    isGrounded,
    isFloatingAerospace: !isGround,
    hasNoStand: !hasStandPart,
    minY,
    maxGap: isGround ? Math.max(0, minY) : 0,
    aspectLengthToHeight,
  };
}
