import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';
import { STLLoader } from 'three/addons/loaders/STLLoader.js';
import { Point2D } from './windTunnel2DSolver';
import { sampleCfdPressureRgb, sampleCfdThermalRgb } from './cfdColorMap';

export type Preset3DId =
  | 'f1'
  | 'f22'
  | 'civic'
  | 'nascar'
  | 'corvette'
  | 'lemans'
  | 'missile'
  | 'spacex';

export type ExtendedPreset3DId = Preset3DId | 'sphere';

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
}

export const PRESET_3D_LIST: Preset3DMeta[] = [
  {
    id: 'f1',
    label: 'Formula 1 (Ground Effect)',
    shortLabel: 'Formula 1',
    category: 'ground',
    isGroundVehicle: true,
    hasWingedVortices: true,
    characteristicLengthM: 5.5,
    frontalAreaM2: 1.52,
    baseCd: 0.78,
    baseCl: -2.25,
    recommendedSpeedMs: 75,
    description:
      'Wheelbase panjang & rendah (~4.8:1), hidung landai, sayap depan multi-elemen, sidepod undercut, Halo kokpit, sirip hiu, dan diffuser Venturi.',
  },
  {
    id: 'f22',
    label: 'Lockheed Martin F-22 Raptor',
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
      'Jet tempur siluman berhidung chine tajam, kanopi gelembung, sayap berlian trapesium, ekor vertikal miring ganda, dan nosel thrust-vectoring persegi.',
  },
  {
    id: 'civic',
    label: 'Honda Civic (Sedan)',
    shortLabel: 'Honda Civic',
    category: 'ground',
    isGroundVehicle: true,
    hasWingedVortices: false,
    characteristicLengthM: 4.67,
    frontalAreaM2: 2.18,
    baseCd: 0.27,
    baseCl: -0.05,
    recommendedSpeedMs: 36,
    description:
      'Sedan fastback modern dengan kap mesin landai, garis atap halus, bagasi deck bersih, dan 4 roda sejajar aspal.',
  },
  {
    id: 'nascar',
    label: 'NASCAR Camaro ZL1 (Gen 7)',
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
      'Mobil balap stock Next Gen rendah & lebar dengan splitter depan agresif, ventilasi kap mesin, spoiler belakang datar, dan diffuser kolong.',
  },
  {
    id: 'corvette',
    label: 'Corvette C8.R GT3',
    shortLabel: 'Corvette C8.R',
    category: 'ground',
    isGroundVehicle: true,
    hasWingedVortices: true,
    characteristicLengthM: 4.63,
    frontalAreaM2: 2.02,
    baseCd: 0.46,
    baseCl: -1.35,
    recommendedSpeedMs: 68,
    description:
      'Widebody mid-engine rendah dengan splitter & dive planes depan, intake aerodinamis samping, dek belakang berventilasi, dan sayap GT3 swan-neck.',
  },
  {
    id: 'lemans',
    label: 'Le Mans Hypercar (LMH/LMDh)',
    shortLabel: 'Le Mans LMH',
    category: 'ground',
    isGroundVehicle: true,
    hasWingedVortices: true,
    characteristicLengthM: 5.0,
    frontalAreaM2: 1.72,
    baseCd: 0.36,
    baseCl: -1.62,
    recommendedSpeedMs: 85,
    description:
      'Prototipe ketahanan dengan kanopi ramping, fender roda tinggi berventilasi louver, sirip dorsal panjang, dan sayap belakang lebar penuh.',
  },
  {
    id: 'missile',
    label: 'Tactical / Hypersonic Missile',
    shortLabel: 'Rudal Hipersonik',
    category: 'aerospace',
    isGroundVehicle: false,
    hasWingedVortices: true,
    characteristicLengthM: 6.4,
    frontalAreaM2: 0.24,
    baseCd: 0.16,
    baseCl: 0.04,
    recommendedSpeedMs: 100,
    description:
      'Hidung ogive ramping pembelah udara, badan silinder presisi, strake cruciform tengah, dan 4 sirip kendali ekor tanpa penyangga.',
  },
  {
    id: 'spacex',
    label: 'SpaceX Rocket & Payload',
    shortLabel: 'SpaceX Rocket',
    category: 'aerospace',
    isGroundVehicle: false,
    hasWingedVortices: true,
    characteristicLengthM: 70.0,
    frontalAreaM2: 10.75,
    baseCd: 0.21,
    baseCl: 0.0,
    recommendedSpeedMs: 95,
    description:
      'Booster Falcon 9 / Starship dengan sirip grid titanium, kaki pendarat, interstage, serta Payload Fairing cutaway yang menampilkan satelit internal.',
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
  if (id === 'extruded2d' || id === 'uploaded' || id === 'sphere') return false;
  return PRESET_3D_LIST.find((p) => p.id === id)?.isGroundVehicle ?? false;
}

export function normalizeModelGroup(
  group: THREE.Group,
  targetMaxDim = 3.85,
  groundAtZero = true
): void {
  group.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(group);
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
    const groundedBox = new THREE.Box3().setFromObject(group);
    if (!groundedBox.isEmpty()) {
      group.position.y -= groundedBox.min.y;
    }
    group.updateMatrixWorld(true);
  }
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
    rim.position.set(xPos, yPos, zPos);
    group.add(rim);

    if (brakeGlowMat) {
      const hub = new THREE.Mesh(hubGeo, brakeGlowMat);
      hub.position.set(xPos, yPos, zPos);
      group.add(hub);
    }
  });

  // Solid suspension axle connecting left & right hubs through chassis (zero floating gaps)
  const axleGeo = new THREE.CylinderGeometry(radius * 0.16, radius * 0.16, halfTrackZ * 2, 12);
  axleGeo.rotateX(Math.PI / 2);
  const axle = new THREE.Mesh(axleGeo, rimMat);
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

/**
 * Loads a user-uploaded 3D model file (.glb, .gltf, .obj, .stl), auto-scales and centers it
 * ready for live three-mesh-bvh + RK4 3D streamline deflection.
 */
export async function loadUploaded3DModel(file: File): Promise<THREE.Group> {
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  const group = new THREE.Group();
  group.name = `uploaded_3d_${file.name}`;

  const defaultMat = new THREE.MeshPhysicalMaterial({
    color: 0xe2e8f0,
    metalness: 0.35,
    roughness: 0.3,
    clearcoat: 0.65,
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
    const mesh = new THREE.Mesh(geometry, defaultMat.clone());
    group.add(mesh);
  } else {
    throw new Error('Format tidak didukung. Gunakan file .glb, .gltf, .obj, atau .stl.');
  }

  let meshCount = 0;
  group.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      const m = child as THREE.Mesh;
      m.castShadow = true;
      m.receiveShadow = true;
      if (m.geometry && !m.geometry.attributes.normal) {
        m.geometry.computeVertexNormals();
      }
      meshCount++;
    }
  });

  if (meshCount === 0) {
    throw new Error('Model 3D tidak memiliki mesh geometri yang dapat diuji.');
  }

  normalizeModelGroup(group, 3.7, true);
  return group;
}

export type SurfaceMapMode3D = 'pressure' | 'thermal' | 'studio';

export interface SurfaceCfdMapOptions {
  windDirWorld?: THREE.Vector3;
  windSpeedMs?: number;
  ambientTempC?: number;
  groundEffectIntensity?: number; // 0..1
  isGroundVehicle?: boolean;
}

/**
 * Applies Pressure (Cp / kPa with Ground Effect Venturi underbody suction),
 * Thermal (aerodynamic stagnation & leading-edge friction heating), or Studio PBR
 * shading directly across every mesh of the active 3D model.
 */
export function applySurfaceCfdMap(
  root: THREE.Object3D,
  mode: SurfaceMapMode3D,
  options: SurfaceCfdMapOptions = {}
): void {
  root.updateMatrixWorld(true);
  const invNormalMat = new THREE.Matrix3();
  const worldNormal = new THREE.Vector3();
  const worldPos = new THREE.Vector3();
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

  root.traverse((child) => {
    if (!(child as THREE.Mesh).isMesh) return;
    const mesh = child as THREE.Mesh;
    const geo = mesh.geometry;
    if (!geo || !geo.attributes.position) return;

    // Preserve transparent cutaway ghost shells untouched
    const curMat = mesh.material as THREE.MeshPhysicalMaterial;
    if (curMat && curMat.transparent && curMat.opacity < 0.35 && !mesh.userData.__origMaterial) {
      return;
    }

    if (mode === 'studio') {
      if (mesh.userData.__origMaterial) {
        if (mesh.userData.__heatmapMaterial) {
          mesh.userData.__heatmapMaterial.dispose();
          delete mesh.userData.__heatmapMaterial;
        }
        mesh.material = mesh.userData.__origMaterial;
        delete mesh.userData.__origMaterial;
      }
      return;
    }

    if (!geo.attributes.normal) {
      geo.computeVertexNormals();
    }

    const posAttr = geo.attributes.position;
    const normAttr = geo.attributes.normal;
    const count = posAttr.count;
    const colors = new Float32Array(count * 3);

    invNormalMat.getNormalMatrix(mesh.matrixWorld);

    for (let i = 0; i < count; i++) {
      worldNormal.set(normAttr.getX(i), normAttr.getY(i), normAttr.getZ(i));
      worldNormal.applyMatrix3(invNormalMat).normalize();

      worldPos.set(posAttr.getX(i), posAttr.getY(i), posAttr.getZ(i));
      worldPos.applyMatrix4(mesh.matrixWorld);

      const xFrac = (worldPos.x - minX) / lenX;
      const yFrac = (worldPos.y - minY) / hY;
      const facing = -worldNormal.dot(wind); // +1 facing directly into oncoming wind

      if (mode === 'pressure') {
        const noseBoost = xFrac < 0.25 && facing > 0.12 ? 0.62 * (1 - xFrac / 0.25) : 0;
        const windshieldOrRearWingHighP =
          (xFrac > 0.26 && xFrac < 0.56 && facing > 0.22 && worldNormal.y > 0.15 ? 0.46 : 0) +
          (xFrac > 0.72 && yFrac > 0.55 && worldNormal.y > 0.25 ? 0.56 : 0);

        const roofSuction =
          yFrac > 0.45 && worldNormal.y > 0.5 && facing < 0.25 ? 0.58 * worldNormal.y : 0;

        const isUnderbody = isGroundVehicle && (yFrac < 0.26 || worldNormal.y < -0.22);
        const isRearDiffuser = isGroundVehicle && xFrac > 0.68 && yFrac < 0.42;
        const underbodySuction = isUnderbody
          ? (0.52 + groundEffect * 0.88) * (0.55 + Math.max(0, -worldNormal.y) * 0.6)
          : isRearDiffuser
          ? 0.36 + groundEffect * 0.56
          : 0;

        const wakeDrop = xFrac > 0.84 && facing < -0.25 ? 0.34 : 0;

        const cp = Math.max(
          -1,
          Math.min(
            1,
            facing * 1.02 + noseBoost + windshieldOrRearWingHighP - roofSuction - underbodySuction - wakeDrop
          )
        );
        const rgb = sampleCfdPressureRgb(cp);
        colors[i * 3] = rgb.r / 255;
        colors[i * 3 + 1] = rgb.g / 255;
        colors[i * 3 + 2] = rgb.b / 255;
      } else {
        const noseHeat = xFrac < 0.24 ? (1 - xFrac / 0.24) * Math.max(0.28, facing + 0.36) * 0.98 : 0;
        const leadingEdgeHeat = Math.max(0, facing) * 0.74;
        const wingtipShear =
          (xFrac < 0.24 || xFrac > 0.74) && Math.abs(worldPos.z) > 0.42 ? 0.46 : 0;
        const exhaustWakeHeat = xFrac > 0.78 && yFrac > 0.16 && yFrac < 0.64 ? 0.52 : 0;
        const rawThermal = Math.max(noseHeat, leadingEdgeHeat * 0.88, wingtipShear, exhaustWakeHeat);
        const thermalNorm = Math.max(0.06, Math.min(1.0, rawThermal * speedHeatScale + 0.08));
        const rgb = sampleCfdThermalRgb(thermalNorm);
        colors[i * 3] = rgb.r / 255;
        colors[i * 3 + 1] = rgb.g / 255;
        colors[i * 3 + 2] = rgb.b / 255;
      }
    }

    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    if (!mesh.userData.__origMaterial) {
      mesh.userData.__origMaterial = mesh.material;
    }
    if (!mesh.userData.__heatmapMaterial) {
      mesh.userData.__heatmapMaterial = new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.34,
        metalness: 0.16,
        side: curMat?.side ?? THREE.FrontSide,
      });
    }
    mesh.material = mesh.userData.__heatmapMaterial;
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
  root.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      const m = child as THREE.Mesh;
      m.geometry?.dispose();
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      mats.forEach((mat) => mat?.dispose?.());
      if (m.userData.__origMaterial) {
        const origs = Array.isArray(m.userData.__origMaterial)
          ? m.userData.__origMaterial
          : [m.userData.__origMaterial];
        origs.forEach((mat: THREE.Material) => mat?.dispose?.());
      }
      if (m.userData.__heatmapMaterial) {
        m.userData.__heatmapMaterial.dispose?.();
      }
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
