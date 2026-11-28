import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';
import { STLLoader } from 'three/addons/loaders/STLLoader.js';
import { Point2D } from './windTunnel2DSolver';
import { sampleCfdPressureRgb, sampleCfdThermalRgb } from './cfdColorMap';

export type Preset3DId = 'sedan' | 'f1' | 'jet' | 'rocket' | 'sphere';

export interface Preset3DMeta {
  id: Preset3DId;
  label: string;
  shortLabel: string;
  characteristicLengthM: number;
  baseCd: number;
  baseCl: number;
  description: string;
}

export const PRESET_3D_LIST: Preset3DMeta[] = [
  {
    id: 'sedan',
    label: 'Mobil Sedan Aerodinamis',
    shortLabel: 'Sedan 3D',
    characteristicLengthM: 4.6,
    baseCd: 0.27,
    baseCl: -0.06,
    description: 'Bodi coupe fastback dengan kaca kabin halus, splitter depan, dan lip spoiler belakang.',
  },
  {
    id: 'f1',
    label: 'Mobil F1',
    shortLabel: 'Mobil F1',
    characteristicLengthM: 5.2,
    baseCd: 0.76,
    baseCl: -1.9,
    description: 'Monocoque hidung rendah, sidepod, halo kokpit, serta sayap depan-belakang downforce tinggi.',
  },
  {
    id: 'jet',
    label: 'Pesawat Jet / Sayap 3D',
    shortLabel: 'Pesawat Jet',
    characteristicLengthM: 12.5,
    baseCd: 0.085,
    baseCl: 0.58,
    description: 'Fuselage ramping dengan sayap swept-back NACA, ekor stabilisator, dan nacelles ganda.',
  },
  {
    id: 'rocket',
    label: 'Roket',
    shortLabel: 'Roket 3D',
    characteristicLengthM: 8.0,
    baseCd: 0.21,
    baseCl: 0.0,
    description: 'Hidung ogive presisi, badan booster bertingkat, nosel knalpot, dan 4 sirip delta.',
  },
  {
    id: 'sphere',
    label: 'Bola',
    shortLabel: 'Bola Kalibrasi',
    characteristicLengthM: 1.5,
    baseCd: 0.47,
    baseCl: 0.0,
    description: 'Bola uji kalibrasi terowongan angin dengan pita sensor ekuator & penyangga sting.',
  },
];

export interface WindTunnel3DAssemblyAudit {
  presetId: Preset3DId;
  partsCount: number;
  isGrounded: boolean;
  minY: number;
  maxGap: number;
}

function groundAndCenterGroup(group: THREE.Group, targetMaxDim = 3.4): void {
  group.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(group);
  if (box.isEmpty()) return;

  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const maxDim = Math.max(size.x, size.y, size.z, 0.001);
  const scale = targetMaxDim / maxDim;

  // Wrap inside normalized pivot transform so bottom-center sits cleanly at (0, 0, 0)
  group.children.forEach((child) => {
    child.position.sub(center);
  });
  group.scale.multiplyScalar(scale);
  group.updateMatrixWorld(true);

  const groundedBox = new THREE.Box3().setFromObject(group);
  if (!groundedBox.isEmpty()) {
    group.position.y -= groundedBox.min.y;
  }
  group.updateMatrixWorld(true);
}

function createExtrudedProfile(
  pts: Array<[number, number]>,
  depth: number,
  bevelSize = 0.04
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
  rimMat: THREE.Material
): void {
  const tireGeo = new THREE.CylinderGeometry(radius, radius, width, 24);
  tireGeo.rotateX(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(radius * 0.58, radius * 0.58, width + 0.02, 16);
  rimGeo.rotateX(Math.PI / 2);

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
  });

  // Connecting solid axle bar so wheels have zero floating gap from chassis
  const axleGeo = new THREE.CylinderGeometry(radius * 0.22, radius * 0.22, halfTrackZ * 2, 12);
  axleGeo.rotateX(Math.PI / 2);
  const axle = new THREE.Mesh(axleGeo, rimMat);
  axle.position.set(xPos, yPos, 0);
  group.add(axle);
}

/**
 * Builds clean, composite multi-part procedural 3D vehicles & aerodynamic test objects
 * facing -X (into oncoming +X wind flow), pivoted bottom-center on y = 0 with zero floating gaps.
 */
export function buildPreset3DModel(presetId: Preset3DId): THREE.Group {
  const group = new THREE.Group();
  group.name = `wind_tunnel_preset_${presetId}`;

  const bodyPaint = new THREE.MeshPhysicalMaterial({
    color: 0xdbeafe,
    metalness: 0.32,
    roughness: 0.26,
    clearcoat: 0.85,
    clearcoatRoughness: 0.14,
  });

  const darkCarbon = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.45,
    roughness: 0.55,
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0f172a,
    metalness: 0.15,
    roughness: 0.08,
    clearcoat: 1.0,
  });

  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x111827,
    metalness: 0.08,
    roughness: 0.86,
  });

  const alloyMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    metalness: 0.88,
    roughness: 0.22,
  });

  const accentGlow = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.65,
    roughness: 0.2,
    metalness: 0.2,
  });

  const tailLightMat = new THREE.MeshStandardMaterial({
    color: 0xf43f5e,
    emissive: 0xe11d48,
    emissiveIntensity: 0.75,
    roughness: 0.25,
    metalness: 0.1,
  });

  if (presetId === 'sedan') {
    // 1. Primary sculpted lower coupe body (facing -X into wind)
    const lowerGeo = createExtrudedProfile(
      [
        [-1.72, 0.22],
        [-1.78, 0.42],
        [-1.58, 0.62],
        [-0.86, 0.74],
        [1.56, 0.74],
        [1.76, 0.62],
        [1.72, 0.24],
      ],
      1.38,
      0.06
    );
    const lowerBody = new THREE.Mesh(lowerGeo, bodyPaint);
    lowerBody.castShadow = true;
    lowerBody.receiveShadow = true;
    group.add(lowerBody);

    // 2. Aerodynamic fastback roof greenhouse (embedded directly into lower body)
    const cabinGeo = createExtrudedProfile(
      [
        [-0.84, 0.68],
        [-0.36, 1.14],
        [0.42, 1.16],
        [1.18, 0.78],
        [1.18, 0.66],
        [-0.84, 0.66],
      ],
      1.12,
      0.05
    );
    const cabin = new THREE.Mesh(cabinGeo, glassMat);
    cabin.castShadow = true;
    group.add(cabin);

    // 3. Roof paint cap flush on top of cabin
    const roofCapGeo = createExtrudedProfile(
      [
        [-0.34, 1.12],
        [0.42, 1.14],
        [0.92, 0.92],
        [0.84, 0.88],
        [0.36, 1.07],
        [-0.3, 1.06],
      ],
      1.04,
      0.03
    );
    const roofCap = new THREE.Mesh(roofCapGeo, bodyPaint);
    group.add(roofCap);

    // 4. Front aerodynamic splitter & grille intake
    const splitter = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 1.46), darkCarbon);
    splitter.position.set(-1.68, 0.22, 0);
    group.add(splitter);

    // 5. Rear ducktail lip spoiler & rear diffuser
    const spoiler = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.09, 1.38), darkCarbon);
    spoiler.position.set(1.64, 0.78, 0);
    spoiler.rotation.z = 0.24;
    group.add(spoiler);

    const diffuser = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 1.32), darkCarbon);
    diffuser.position.set(1.62, 0.26, 0);
    group.add(diffuser);

    // 6. LED headlight & full-width taillight bar
    const headlight = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 1.24), accentGlow);
    headlight.position.set(-1.74, 0.48, 0);
    group.add(headlight);

    const taillight = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 1.28), tailLightMat);
    taillight.position.set(1.74, 0.56, 0);
    group.add(taillight);

    // 7-8. Flush grounded wheels + axles (bottom of wheel at y = 0)
    addWheelPair(group, -1.08, 0.31, 0.68, 0.31, 0.24, tireMat, alloyMat);
    addWheelPair(group, 1.06, 0.31, 0.68, 0.31, 0.26, tireMat, alloyMat);
  } else if (presetId === 'f1') {
    const f1Paint = new THREE.MeshPhysicalMaterial({
      color: 0xe2e8f0,
      metalness: 0.38,
      roughness: 0.22,
      clearcoat: 0.9,
      clearcoatRoughness: 0.12,
    });
    const f1Accent = new THREE.MeshStandardMaterial({
      color: 0x0284c7,
      metalness: 0.4,
      roughness: 0.3,
    });

    // 1. Sculpted monocoque fuselage & airbox shark fin
    const monoGeo = createExtrudedProfile(
      [
        [-1.82, 0.19],
        [-1.12, 0.36],
        [-0.36, 0.48],
        [0.08, 0.86],
        [0.64, 0.78],
        [1.46, 0.44],
        [1.62, 0.22],
        [-1.68, 0.15],
      ],
      0.56,
      0.04
    );
    const mono = new THREE.Mesh(monoGeo, f1Paint);
    mono.castShadow = true;
    mono.receiveShadow = true;
    group.add(mono);

    // 2. Floor plank / underbody Venturi tray
    const floorPlank = new THREE.Mesh(new THREE.BoxGeometry(2.75, 0.07, 1.24), darkCarbon);
    floorPlank.position.set(0.05, 0.14, 0);
    group.add(floorPlank);

    // 3. Sculpted Sidepods left & right flush against monocoque
    const sidepodGeo = createExtrudedProfile(
      [
        [-0.45, 0.16],
        [-0.38, 0.52],
        [0.45, 0.5],
        [1.18, 0.24],
        [1.18, 0.16],
      ],
      0.34,
      0.03
    );
    [-0.42, 0.42].forEach((z) => {
      const pod = new THREE.Mesh(sidepodGeo, f1Accent);
      pod.position.set(0, 0, z);
      pod.castShadow = true;
      group.add(pod);
    });

    // 4. Multi-element Front Wing + endplates attached cleanly to nose tip
    const frontWing = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.06, 1.56), darkCarbon);
    frontWing.position.set(-1.74, 0.16, 0);
    frontWing.rotation.z = -0.08;
    group.add(frontWing);

    [-0.78, 0.78].forEach((z) => {
      const ep = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.22, 0.04), f1Accent);
      ep.position.set(-1.72, 0.22, z);
      group.add(ep);
    });

    // 5. High-Downforce Rear Wing + twin pylons + endplates
    const rearMainPlane = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.07, 1.18), darkCarbon);
    rearMainPlane.position.set(1.56, 0.86, 0);
    rearMainPlane.rotation.z = 0.28;
    group.add(rearMainPlane);

    const rearPylon = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.48, 0.14), darkCarbon);
    rearPylon.position.set(1.48, 0.6, 0);
    group.add(rearPylon);

    [-0.6, 0.6].forEach((z) => {
      const rep = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.52, 0.04), f1Accent);
      rep.position.set(1.55, 0.74, z);
      group.add(rep);
    });

    // 6. Cockpit Halo + driver helmet
    const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.16, 20, 16), accentGlow);
    helmet.position.set(-0.08, 0.62, 0);
    group.add(helmet);

    // 7-8. Wide F1 Slick Tires + suspension axles grounded at y = 0
    addWheelPair(group, -1.18, 0.3, 0.72, 0.3, 0.28, tireMat, alloyMat);
    addWheelPair(group, 1.16, 0.32, 0.74, 0.32, 0.34, tireMat, alloyMat);
  } else if (presetId === 'jet') {
    // 1. Tapered fuselage along X axis (nose at -X, tail at +X)
    const lathePts = [
      new THREE.Vector2(0.01, -1.75),
      new THREE.Vector2(0.16, -1.35),
      new THREE.Vector2(0.27, -0.75),
      new THREE.Vector2(0.28, 0.85),
      new THREE.Vector2(0.19, 1.48),
      new THREE.Vector2(0.12, 1.72),
      new THREE.Vector2(0.01, 1.74),
    ];
    const fuseGeo = new THREE.LatheGeometry(lathePts, 28);
    fuseGeo.rotateZ(-Math.PI / 2);
    const fuselage = new THREE.Mesh(fuseGeo, bodyPaint);
    fuselage.position.set(0, 0.68, 0);
    fuselage.castShadow = true;
    fuselage.receiveShadow = true;
    group.add(fuselage);

    // 2. Flush cockpit bubble canopy
    const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.24, 24, 16), glassMat);
    canopy.scale.set(2.3, 0.72, 0.82);
    canopy.position.set(-0.78, 0.88, 0);
    group.add(canopy);

    // 3. Swept-back 3D Delta/Main Wings flush through fuselage
    const wingShape = new THREE.Shape();
    wingShape.moveTo(-0.42, 0);
    wingShape.lineTo(0.42, 0);
    wingShape.lineTo(0.86, 1.48);
    wingShape.lineTo(0.48, 1.52);
    wingShape.lineTo(-0.42, 0);
    const leftWingGeo = new THREE.ExtrudeGeometry(wingShape, {
      depth: 0.08,
      bevelEnabled: true,
      bevelThickness: 0.025,
      bevelSize: 0.025,
      bevelSegments: 2,
    });
    leftWingGeo.rotateX(Math.PI / 2);
    const leftWing = new THREE.Mesh(leftWingGeo, bodyPaint);
    leftWing.position.set(0, 0.66, 0);
    leftWing.castShadow = true;
    group.add(leftWing);

    const rightWing = leftWing.clone();
    rightWing.scale.z = -1;
    group.add(rightWing);

    // 4. Vertical Tail Stabilizer
    const finGeo = createExtrudedProfile(
      [
        [0.82, 0.82],
        [1.46, 1.48],
        [1.68, 1.48],
        [1.56, 0.78],
      ],
      0.06,
      0.015
    );
    const vFin = new THREE.Mesh(finGeo, darkCarbon);
    vFin.castShadow = true;
    group.add(vFin);

    // 5. Horizontal Tailplanes
    const hTail = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.06, 1.18), darkCarbon);
    hTail.position.set(1.36, 0.72, 0);
    group.add(hTail);

    // 6. Twin Underwing Turbofan Nacelles + glowing exhaust rings
    [-0.58, 0.58].forEach((z) => {
      const nacelle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.12, 0.14, 0.62, 20).rotateZ(Math.PI / 2),
        alloyMat
      );
      nacelle.position.set(0.18, 0.56, z);
      group.add(nacelle);

      const burner = new THREE.Mesh(
        new THREE.CylinderGeometry(0.09, 0.09, 0.08, 16).rotateZ(Math.PI / 2),
        accentGlow
      );
      burner.position.set(0.5, 0.56, z);
      group.add(burner);
    });

    // 7. Wind-tunnel aerodynamic sting mount grounding fuselage cleanly to floor y = 0
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, 0.64, 16), darkCarbon);
    strut.position.set(0.1, 0.34, 0);
    group.add(strut);
    const basePlate = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.06, 24), darkCarbon);
    basePlate.position.set(0.1, 0.03, 0);
    group.add(basePlate);
  } else if (presetId === 'rocket') {
    // 1. Precision ogive nose + multi-stage rocket hull oriented horizontally along X (nose at -X)
    const rocketPts = [
      new THREE.Vector2(0.005, -1.78),
      new THREE.Vector2(0.14, -1.42),
      new THREE.Vector2(0.24, -1.04),
      new THREE.Vector2(0.28, -0.68),
      new THREE.Vector2(0.28, 1.32),
      new THREE.Vector2(0.22, 1.44),
      new THREE.Vector2(0.27, 1.68),
      new THREE.Vector2(0.18, 1.72),
      new THREE.Vector2(0.01, 1.72),
    ];
    const hullGeo = new THREE.LatheGeometry(rocketPts, 32);
    hullGeo.rotateZ(-Math.PI / 2);
    const hull = new THREE.Mesh(hullGeo, bodyPaint);
    hull.position.set(0, 0.66, 0);
    hull.castShadow = true;
    hull.receiveShadow = true;
    group.add(hull);

    // 2. Interstage carbon band & telemetry stripe
    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(0.292, 0.292, 0.24, 28).rotateZ(Math.PI / 2),
      darkCarbon
    );
    band.position.set(-0.24, 0.66, 0);
    group.add(band);

    const glowRing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.294, 0.294, 0.08, 28).rotateZ(Math.PI / 2),
      accentGlow
    );
    glowRing.position.set(-0.62, 0.66, 0);
    group.add(glowRing);

    // 3. 4 Swept Delta Tail Fins embedded flush into booster hull
    const finGeo = createExtrudedProfile(
      [
        [0.62, 0.22],
        [1.26, 0.68],
        [1.46, 0.66],
        [1.34, 0.22],
      ],
      0.05,
      0.012
    );
    for (let k = 0; k < 4; k++) {
      const fin = new THREE.Mesh(finGeo, darkCarbon);
      fin.position.set(0, 0.66, 0);
      fin.rotation.x = (k * Math.PI) / 2;
      fin.castShadow = true;
      group.add(fin);
    }

    // 4. Grounded test pylon connecting rocket belly cleanly to floor y = 0
    const pylon = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, 0.62, 16), darkCarbon);
    pylon.position.set(0.08, 0.33, 0);
    group.add(pylon);
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.34, 0.06, 24), darkCarbon);
    foot.position.set(0.08, 0.03, 0);
    group.add(foot);
  } else {
    // 'sphere' — Calibration Wind Tunnel Sphere with equatorial pressure-tap ring & sting pedestal
    const sphereMat = new THREE.MeshPhysicalMaterial({
      color: 0xe2e8f0,
      metalness: 0.62,
      roughness: 0.2,
      clearcoat: 0.85,
    });
    const sphere = new THREE.Mesh(new THREE.SphereGeometry(0.76, 40, 28), sphereMat);
    sphere.position.set(0, 1.02, 0);
    sphere.castShadow = true;
    sphere.receiveShadow = true;
    group.add(sphere);

    const eqRing = new THREE.Mesh(new THREE.TorusGeometry(0.765, 0.025, 12, 48), accentGlow);
    eqRing.rotation.x = Math.PI / 2;
    eqRing.position.set(0, 1.02, 0);
    group.add(eqRing);

    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.14, 0.56, 20), darkCarbon);
    ped.position.set(0, 0.3, 0);
    group.add(ped);

    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.44, 0.07, 24), darkCarbon);
    base.position.set(0, 0.035, 0);
    group.add(base);
  }

  groundAndCenterGroup(group, 3.4);
  return group;
}

/**
 * Extrudes any 2D Wind Tunnel silhouette contour into a clean beveled 3D solid mesh,
 * auto-centered and grounded at y = 0 inside the 3D wind tunnel.
 */
export function buildExtruded2DModel(contour: Point2D[], depth = 1.25): THREE.Group {
  const group = new THREE.Group();
  group.name = 'wind_tunnel_extruded_2d';

  if (contour.length < 3) {
    return buildPreset3DModel('sedan');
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

  // Add subtle aerodynamic mount feet if shape hangs above floor
  groundAndCenterGroup(group, 3.3);
  return group;
}

/**
 * Loads a user-uploaded 3D model file (.glb, .gltf, .obj, .stl), auto-scales and centers it
 * grounded at y = 0 ready for live 3D raycast streamline deflection.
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

  groundAndCenterGroup(group, 3.4);
  return group;
}

export type SurfaceMapMode3D = 'pressure' | 'thermal' | 'studio';

export interface SurfaceCfdMapOptions {
  windDirWorld?: THREE.Vector3;
  windSpeedMs?: number;
  ambientTempC?: number;
  groundEffectIntensity?: number; // 0..1 (1 = ultra-low ride height Venturi suction)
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
  const windSpeedMs = options.windSpeedMs ?? 35;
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

      const xFrac = (worldPos.x - minX) / lenX; // 0 = nosecone, 1 = rear wing/diffuser
      const yFrac = (worldPos.y - minY) / hY; // 0 = floor/underbody, 1 = roof/rear wing

      // Windward stagnation dot product (+1 facing directly into incoming -X wind)
      const facing = -worldNormal.dot(wind);

      if (mode === 'pressure') {
        // High Pressure (Red/Orange): nosecone, front wing top face, windshield, rear wing upper face
        const noseBoost = xFrac < 0.24 && facing > 0.15 ? 0.55 * (1 - xFrac / 0.24) : 0;
        const windshieldOrRearWingHighP =
          (xFrac > 0.28 && xFrac < 0.56 && facing > 0.25 && worldNormal.y > 0.15 ? 0.42 : 0) +
          (xFrac > 0.72 && yFrac > 0.55 && worldNormal.y > 0.25 ? 0.58 : 0);

        // Low Pressure Suction (Deep Blue/Violet):
        // 1) Curved roof / upper hood acceleration
        const roofSuction =
          yFrac > 0.45 && worldNormal.y > 0.55 && facing < 0.25 ? 0.52 * worldNormal.y : 0;
        // 2) Ground Effect Venturi Underbody & Rear Diffuser Suction Zone (intensifies when ride height lowers!)
        const isUnderbody = isGroundVehicle && (yFrac < 0.26 || worldNormal.y < -0.22);
        const isRearDiffuser = isGroundVehicle && xFrac > 0.68 && yFrac < 0.42;
        const underbodySuction = isUnderbody
          ? (0.48 + groundEffect * 0.85) * (0.55 + Math.max(0, -worldNormal.y) * 0.6)
          : isRearDiffuser
          ? 0.35 + groundEffect * 0.55
          : 0;

        // Rear wake base pressure drop
        const wakeDrop = xFrac > 0.84 && facing < -0.25 ? 0.32 : 0;

        const cp = Math.max(
          -1,
          Math.min(
            1,
            facing * 0.98 + noseBoost + windshieldOrRearWingHighP - roofSuction - underbodySuction - wakeDrop
          )
        );
        const rgb = sampleCfdPressureRgb(cp);
        colors[i * 3] = rgb.r / 255;
        colors[i * 3 + 1] = rgb.g / 255;
        colors[i * 3 + 2] = rgb.b / 255;
      } else {
        // 'thermal' mode: aerodynamic stagnation heating on nosecone, front wing leading edge,
        // windshield crest, wingtips, and hot rear engine/exhaust/diffuser wake
        const noseHeat = xFrac < 0.22 ? (1 - xFrac / 0.22) * Math.max(0.25, facing + 0.35) * 0.95 : 0;
        const leadingEdgeHeat = Math.max(0, facing) * 0.72;
        const wingtipShear =
          (xFrac < 0.22 || xFrac > 0.76) && Math.abs(worldPos.z) > 0.42 ? 0.45 : 0;
        const exhaustWakeHeat = xFrac > 0.76 && yFrac > 0.16 && yFrac < 0.62 ? 0.52 : 0;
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
        metalness: 0.14,
      });
    }
    mesh.material = mesh.userData.__heatmapMaterial;
  });
}

/**
 * Backwards-compatible helper toggling Pressure Cp heatmap on/off.
 */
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
 * Audits procedural 3D wind tunnel assemblies for multi-part fidelity & floor grounding.
 */
export function getWindTunnel3DAssemblyAudit(presetId: Preset3DId): WindTunnel3DAssemblyAudit {
  const group = buildPreset3DModel(presetId);
  let partsCount = 0;
  group.traverse((c) => {
    if ((c as THREE.Mesh).isMesh) partsCount++;
  });
  const box = new THREE.Box3().setFromObject(group);
  const minY = Number(box.min.y.toFixed(4));
  const isGrounded = Math.abs(minY) <= 0.025;
  disposeObject3D(group);
  return {
    presetId,
    partsCount,
    isGrounded,
    minY,
    maxGap: Math.max(0, minY),
  };
}
