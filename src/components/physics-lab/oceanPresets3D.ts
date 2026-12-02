import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';
import { STLLoader } from 'three/addons/loaders/STLLoader.js';
import { OceanPresetId } from './oceanWavePhysics';

export interface OceanPresetAssemblyResult {
  group: THREE.Group;
  /** Local anchor position (in group coordinates) where the 1.75 m human stands */
  humanAnchor: THREE.Vector3;
  /** Optional lighthouse rotating beam mesh */
  rotatingBeam?: THREE.Object3D;
}

export interface OceanPreset3DAudit {
  presetId: Exclude<OceanPresetId, 'custom'>;
  partsCount: number;
  minY: number;
  maxY: number;
  hasHumanAnchor: boolean;
  isAnchoredDeepOrWaterline: boolean;
  lighthouseBeamApexAtLantern?: boolean;
}

function createHelipadTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(0, 0, 256, 256);
    // Yellow perimeter circle
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.arc(128, 128, 96, 0, Math.PI * 2);
    ctx.stroke();
    // Crisp white H
    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(82, 66, 20, 124);
    ctx.fillRect(154, 66, 20, 124);
    ctx.fillRect(82, 118, 92, 20);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createLighthouseStripeTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const bands = 6;
    const h = 256 / bands;
    for (let i = 0; i < bands; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#DC2626' : '#F8FAFC';
      ctx.fillRect(0, i * h, 128, h);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * High-contrast 1.75 m human reference figure (boots at y=0, helmet top at y=1.75 m).
 */
export function buildHumanScaleFigure3D(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'human_scale_175m';

  const bootMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.8, metalness: 0.1 });
  const suitMat = new THREE.MeshStandardMaterial({
    color: 0xf97316, // High-visibility offshore safety orange
    roughness: 0.55,
    metalness: 0.05,
    emissive: 0x7c2d12,
    emissiveIntensity: 0.35,
  });
  const stripeMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    roughness: 0.3,
    metalness: 0.1,
    emissive: 0xfde047,
    emissiveIntensity: 0.5,
  });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xf1c27d, roughness: 0.7 });
  const helmetMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    roughness: 0.25,
    metalness: 0.1,
    emissive: 0xca8a04,
    emissiveIntensity: 0.3,
  });

  // Left & Right Legs (0.0 .. 0.84 m)
  const legGeo = new THREE.CylinderGeometry(0.085, 0.075, 0.82, 8);
  const leftLeg = new THREE.Mesh(legGeo, suitMat);
  leftLeg.position.set(-0.12, 0.43, 0);
  const rightLeg = new THREE.Mesh(legGeo, suitMat);
  rightLeg.position.set(0.12, 0.43, 0);

  // Boots (0.0 .. 0.12 m)
  const bootGeo = new THREE.BoxGeometry(0.16, 0.12, 0.28);
  const leftBoot = new THREE.Mesh(bootGeo, bootMat);
  leftBoot.position.set(-0.12, 0.06, 0.04);
  const rightBoot = new THREE.Mesh(bootGeo, bootMat);
  rightBoot.position.set(0.12, 0.06, 0.04);

  // Torso (0.84 .. 1.42 m)
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.58, 0.24), suitMat);
  torso.position.set(0, 1.13, 0);

  // Reflective safety vest band
  const vestStripe = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.1, 0.26), stripeMat);
  vestStripe.position.set(0, 1.15, 0);

  // Arms
  const armGeo = new THREE.CylinderGeometry(0.065, 0.055, 0.54, 8);
  const leftArm = new THREE.Mesh(armGeo, suitMat);
  leftArm.position.set(-0.3, 1.1, 0);
  leftArm.rotation.z = 0.14;
  const rightArm = new THREE.Mesh(armGeo, suitMat);
  rightArm.position.set(0.3, 1.1, 0);
  rightArm.rotation.z = -0.14;

  // Head + Offshore Safety Helmet (top at y = 1.75 m)
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 10), skinMat);
  head.position.set(0, 1.56, 0);

  const helmet = new THREE.Mesh(
    new THREE.SphereGeometry(0.155, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.6),
    helmetMat
  );
  helmet.position.set(0, 1.595, 0);

  // Subtle glowing scale halo underfoot so human stands out clearly on big decks
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.45, 0.65, 20),
    new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.78,
    })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.04;

  group.add(
    leftLeg,
    rightLeg,
    leftBoot,
    rightBoot,
    torso,
    vestStripe,
    leftArm,
    rightArm,
    head,
    helmet,
    ring
  );

  group.traverse((c) => {
    if ((c as THREE.Mesh).isMesh) {
      c.castShadow = true;
      c.receiveShadow = true;
    }
  });

  return group;
}

/**
 * 1. Draupner Offshore Gas / Oil Rig (Fixed seabed steel jacket legs, cellar deck, derrick, crane, helipad).
 */
function buildDraupnerOilRig3D(): OceanPresetAssemblyResult {
  const group = new THREE.Group();
  group.name = 'preset_oil_rig';

  const steelLegMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    roughness: 0.55,
    metalness: 0.78,
  });
  const braceMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.62,
    metalness: 0.72,
  });
  const deckMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.78,
    metalness: 0.35,
  });
  const yellowAccentMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.4,
    metalness: 0.35,
  });
  const moduleWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xdbeafe,
    roughness: 0.6,
    metalness: 0.15,
  });
  const redSafetyMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    roughness: 0.42,
    metalness: 0.25,
  });
  const warmGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xf59e0b,
    emissiveIntensity: 2.2,
    roughness: 0.2,
  });

  // 4 Heavy Steel Jacket Legs anchored deep into seabed (y = -58 m .. +18 m)
  const legHeight = 76;
  const legGeo = new THREE.CylinderGeometry(1.15, 1.55, legHeight, 12);
  const legOffsets: Array<[number, number]> = [
    [-9, -9],
    [9, -9],
    [-9, 9],
    [9, 9],
  ];
  legOffsets.forEach(([lx, lz], i) => {
    const leg = new THREE.Mesh(legGeo, steelLegMat);
    leg.name = `jacket_leg_${i}`;
    leg.position.set(lx, -20, lz);
    group.add(leg);
  });

  // Cross-bracing horizontal + diagonal steel struts at 3 levels (y = -12, +1, +11)
  const horizGeo = new THREE.CylinderGeometry(0.42, 0.42, 18.2, 8);
  const diagGeo = new THREE.CylinderGeometry(0.32, 0.32, 21.8, 8);
  const levels = [-12, 1, 11];
  levels.forEach((ly) => {
    // Front/back X beams
    [-9, 9].forEach((zPos) => {
      const beam = new THREE.Mesh(horizGeo, braceMat);
      beam.rotation.z = Math.PI / 2;
      beam.position.set(0, ly, zPos);
      group.add(beam);
    });
    // Left/right Z beams
    [-9, 9].forEach((xPos) => {
      const beam = new THREE.Mesh(horizGeo, braceMat);
      beam.rotation.x = Math.PI / 2;
      beam.position.set(xPos, ly, 0);
      group.add(beam);
    });
  });

  // Diagonal X-bracing between y=1 and y=13
  const diagFrontA = new THREE.Mesh(diagGeo, braceMat);
  diagFrontA.position.set(0, 6.5, 9);
  diagFrontA.rotation.z = Math.atan2(18, 12);
  const diagFrontB = new THREE.Mesh(diagGeo, braceMat);
  diagFrontB.position.set(0, 6.5, 9);
  diagFrontB.rotation.z = -Math.atan2(18, 12);
  const diagBackA = new THREE.Mesh(diagGeo, braceMat);
  diagBackA.position.set(0, 6.5, -9);
  diagBackA.rotation.z = Math.atan2(18, 12);
  const diagBackB = new THREE.Mesh(diagGeo, braceMat);
  diagBackB.position.set(0, 6.5, -9);
  diagBackB.rotation.z = -Math.atan2(18, 12);
  group.add(diagFrontA, diagFrontB, diagBackA, diagBackB);

  // Cellar Deck (y = 17.5 m — historic Draupner deck impact elevation)
  const cellarDeck = new THREE.Mesh(new THREE.BoxGeometry(23, 2.0, 23), deckMat);
  cellarDeck.position.set(0, 17.5, 0);
  group.add(cellarDeck);

  // High-visibility safety yellow perimeter girder around main deck
  const girderBand = new THREE.Mesh(new THREE.BoxGeometry(23.6, 0.85, 23.6), yellowAccentMat);
  girderBand.position.set(0, 18.8, 0);
  group.add(girderBand);

  // Upper Production Deck (y = 20.6 m)
  const upperDeck = new THREE.Mesh(new THREE.BoxGeometry(24.2, 1.1, 24.2), deckMat);
  upperDeck.position.set(0, 20.6, 0);
  group.add(upperDeck);

  // Living Quarters & Control Room Block (back-left quadrant)
  const quarters = new THREE.Mesh(new THREE.BoxGeometry(9.5, 6.4, 11.5), moduleWhiteMat);
  quarters.position.set(-6.2, 24.3, -4.5);
  group.add(quarters);

  // Glowing warm cabin windows along quarters face
  const windowStrip = new THREE.Mesh(new THREE.BoxGeometry(7.8, 1.1, 0.2), warmGlowMat);
  windowStrip.position.set(-6.2, 25.4, 1.32);
  group.add(windowStrip);

  // Gas Processing Tanks / Separators
  const tankGeo = new THREE.CylinderGeometry(1.5, 1.5, 7.2, 12);
  const tank1 = new THREE.Mesh(tankGeo, yellowAccentMat);
  tank1.rotation.z = Math.PI / 2;
  tank1.position.set(5.5, 22.8, -5.5);
  const tank2 = new THREE.Mesh(tankGeo, redSafetyMat);
  tank2.rotation.z = Math.PI / 2;
  tank2.position.set(5.5, 22.8, -1.8);
  group.add(tank1, tank2);

  // Tall Drilling Derrick Tower (rising from y=21 to y=42)
  const derrickGroup = new THREE.Group();
  derrickGroup.position.set(2.5, 21.1, 4.2);
  const derrickPostGeo = new THREE.CylinderGeometry(0.24, 0.34, 21.5, 6);
  const postCoords: Array<[number, number]> = [
    [-2.1, -2.1],
    [2.1, -2.1],
    [-2.1, 2.1],
    [2.1, 2.1],
  ];
  postCoords.forEach(([px, pz]) => {
    const post = new THREE.Mesh(derrickPostGeo, redSafetyMat);
    post.position.set(px * 0.72, 10.6, pz * 0.72);
    post.rotation.z = px > 0 ? 0.08 : -0.08;
    post.rotation.x = pz > 0 ? -0.08 : 0.08;
    derrickGroup.add(post);
  });
  const crownBlock = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.2, 3.2), yellowAccentMat);
  crownBlock.position.set(0, 21.4, 0);
  const beacon = new THREE.Mesh(
    new THREE.SphereGeometry(0.55, 10, 10),
    new THREE.MeshBasicMaterial({ color: 0xff3b30 })
  );
  beacon.position.set(0, 22.7, 0);
  derrickGroup.add(crownBlock, beacon);
  group.add(derrickGroup);

  // Pedestal Crane on right deck corner
  const craneBase = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.3, 4.2, 10), yellowAccentMat);
  craneBase.position.set(10.2, 23.2, 8.8);
  const craneBoom = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.85, 16.5), yellowAccentMat);
  craneBoom.position.set(10.2, 28.4, 15.2);
  craneBoom.rotation.x = -0.52;
  group.add(craneBase, craneBoom);

  // Cantilevered Octagonal Helipad (front-left overhang, y = 21.6 m)
  const helipadTex = createHelipadTexture();
  const helipadSupport = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.8, 4.2), braceMat);
  helipadSupport.position.set(-13.5, 20.4, 6.2);
  const helipadPad = new THREE.Mesh(
    new THREE.CylinderGeometry(5.6, 5.2, 0.65, 8),
    [
      yellowAccentMat,
      new THREE.MeshStandardMaterial({
        color: helipadTex ? 0xffffff : 0x1e293b,
        map: helipadTex,
        roughness: 0.75,
        metalness: 0.1,
      }),
      deckMat,
    ]
  );
  helipadPad.position.set(-15.5, 21.3, 6.2);
  group.add(helipadSupport, helipadPad);

  // Flare Boom extending right-back
  const flareBoom = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.45, 16, 8), steelLegMat);
  flareBoom.position.set(16.2, 26.8, -10.5);
  flareBoom.rotation.z = -0.82;
  const flareFlame = new THREE.Mesh(
    new THREE.ConeGeometry(0.95, 2.8, 10),
    new THREE.MeshBasicMaterial({ color: 0xfb923c })
  );
  flareFlame.position.set(22.2, 32.8, -10.5);
  group.add(flareBoom, flareFlame);

  // Warm Sodium Deck Worklights (authentic North Sea atmosphere)
  const deckLight = new THREE.PointLight(0xffb454, 42, 48, 1.5);
  deckLight.position.set(-2, 26.5, 7);
  group.add(deckLight);

  group.traverse((c) => {
    if ((c as THREE.Mesh).isMesh) {
      c.castShadow = true;
      c.receiveShadow = true;
    }
  });

  // 1.75 m human stands clearly right on the front edge of the Helipad!
  return {
    group,
    humanAnchor: new THREE.Vector3(-15.5, 21.65, 6.2),
  };
}

/**
 * 2. Perahu Sampan / Nelayan (8.5 m wooden fishing boat — emphasizes dramatic 9-story Rogue Wave scale).
 */
function buildSampanBoat3D(): OceanPresetAssemblyResult {
  const group = new THREE.Group();
  group.name = 'preset_sampan';

  const hullWoodMat = new THREE.MeshStandardMaterial({
    color: 0x7c4a26,
    roughness: 0.78,
    metalness: 0.05,
  });
  const trimBlueMat = new THREE.MeshStandardMaterial({
    color: 0x0284c7,
    roughness: 0.5,
    metalness: 0.12,
  });
  const deckWoodMat = new THREE.MeshStandardMaterial({
    color: 0xb47b45,
    roughness: 0.85,
    metalness: 0.02,
  });
  const canopyMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.88,
    side: THREE.DoubleSide,
  });
  const buoyOrangeMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    roughness: 0.4,
  });

  // Curved wooden hull profile extruded across beam
  const hullShape = new THREE.Shape();
  hullShape.moveTo(-4.3, 0.9);
  hullShape.quadraticCurveTo(-3.4, -0.75, 0, -0.82);
  hullShape.quadraticCurveTo(3.4, -0.75, 4.6, 1.15);
  hullShape.lineTo(3.8, 1.25);
  hullShape.quadraticCurveTo(0, 0.45, -3.7, 1.0);
  hullShape.closePath();

  const hullGeo = new THREE.ExtrudeGeometry(hullShape, {
    depth: 2.5,
    bevelEnabled: true,
    bevelThickness: 0.18,
    bevelSize: 0.15,
    bevelSegments: 2,
  });
  hullGeo.translate(0, 0, -1.25);
  const hullMesh = new THREE.Mesh(hullGeo, hullWoodMat);
  group.add(hullMesh);

  // Painted blue gunwale trim rails (port & starboard)
  const railGeo = new THREE.BoxGeometry(7.9, 0.24, 0.16);
  const railL = new THREE.Mesh(railGeo, trimBlueMat);
  railL.position.set(0.1, 1.02, -1.32);
  const railR = new THREE.Mesh(railGeo, trimBlueMat);
  railR.position.set(0.1, 1.02, 1.32);
  group.add(railL, railR);

  // Inner Floorboard Deck & 3 Wooden Thwart Benches
  const floorDeck = new THREE.Mesh(new THREE.BoxGeometry(6.6, 0.16, 2.2), deckWoodMat);
  floorDeck.position.set(0, 0.22, 0);
  group.add(floorDeck);

  [-2.2, 0.1, 2.3].forEach((bx) => {
    const bench = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.12, 2.35), deckWoodMat);
    bench.position.set(bx, 0.72, 0);
    group.add(bench);
  });

  // Small Fisherman Wooden Wheelhouse / Canopy Frame at stern
  const postGeo = new THREE.CylinderGeometry(0.05, 0.05, 1.55, 6);
  [
    [-2.8, -1.0],
    [-2.8, 1.0],
    [-0.9, -1.0],
    [-0.9, 1.0],
  ].forEach(([px, pz]) => {
    const post = new THREE.Mesh(postGeo, deckWoodMat);
    post.position.set(px, 1.5, pz);
    group.add(post);
  });
  const roof = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.1, 2.3), canopyMat);
  roof.position.set(-1.85, 2.28, 0);
  group.add(roof);

  // Warm bow fishing lantern + life ring
  const lanternPole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.1, 6), hullWoodMat);
  lanternPole.position.set(3.8, 1.65, 0);
  const lanternBulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.18, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xfef08a })
  );
  lanternBulb.position.set(3.8, 2.25, 0);
  const lanternLight = new THREE.PointLight(0xfde047, 16, 18, 1.6);
  lanternLight.position.set(3.8, 2.3, 0);

  const lifeRing = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.09, 8, 16), buoyOrangeMat);
  lifeRing.position.set(-1.8, 1.1, 1.42);
  group.add(lanternPole, lanternBulb, lanternLight, lifeRing);

  group.traverse((c) => {
    if ((c as THREE.Mesh).isMesh) {
      c.castShadow = true;
      c.receiveShadow = true;
    }
  });

  return {
    group,
    humanAnchor: new THREE.Vector3(0.95, 0.3, 0),
  };
}

/**
 * 3. Kapal Kargo / Tanker Besar (Multi-deck container vessel with hull, bridge superstructure, and cargo stacks).
 */
function buildCargoShip3D(): OceanPresetAssemblyResult {
  const group = new THREE.Group();
  group.name = 'preset_cargo_ship';

  const lowerHullMat = new THREE.MeshStandardMaterial({
    color: 0x991b1b, // Anti-fouling oxide red
    roughness: 0.65,
    metalness: 0.25,
  });
  const upperHullMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a, // Dark maritime slate hull
    roughness: 0.48,
    metalness: 0.45,
  });
  const deckMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.75,
    metalness: 0.3,
  });
  const bridgeWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    roughness: 0.42,
    metalness: 0.12,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x020617,
    roughness: 0.12,
    metalness: 0.85,
  });
  const funnelOrangeMat = new THREE.MeshStandardMaterial({
    color: 0xea580c,
    roughness: 0.45,
    metalness: 0.2,
  });

  // Main Hull Body (length 48 m, beam 11.5 m)
  const lowerHull = new THREE.Mesh(new THREE.BoxGeometry(44, 3.2, 11.2), lowerHullMat);
  lowerHull.position.set(-1, -1.4, 0);
  const upperHull = new THREE.Mesh(new THREE.BoxGeometry(46, 4.4, 11.8), upperHullMat);
  upperHull.position.set(-0.5, 2.2, 0);

  // Flared Pointed Bow Wedge (+X)
  const bowGeo = new THREE.ConeGeometry(7.9, 10.5, 4);
  bowGeo.rotateY(Math.PI / 4);
  bowGeo.rotateZ(-Math.PI / 2);
  const bowMesh = new THREE.Mesh(bowGeo, upperHullMat);
  bowMesh.scale.set(1, 0.56, 1.05);
  bowMesh.position.set(27.0, 2.1, 0);

  // Bulbous Bow underwater
  const bulbBow = new THREE.Mesh(new THREE.SphereGeometry(2.3, 12, 10), lowerHullMat);
  bulbBow.scale.set(1.8, 0.85, 0.9);
  bulbBow.position.set(26.2, -1.5, 0);

  // Main Deck Plate
  const mainDeck = new THREE.Mesh(new THREE.BoxGeometry(46.2, 0.5, 11.9), deckMat);
  mainDeck.position.set(-0.5, 4.5, 0);

  group.add(lowerHull, upperHull, bowMesh, bulbBow, mainDeck);

  // Aft Multi-Deck Bridge Superstructure (at x = -16)
  const tier1 = new THREE.Mesh(new THREE.BoxGeometry(8.5, 5.2, 10.6), bridgeWhiteMat);
  tier1.position.set(-16.2, 7.2, 0);
  const tier2 = new THREE.Mesh(new THREE.BoxGeometry(6.8, 3.6, 9.8), bridgeWhiteMat);
  tier2.position.set(-16.5, 11.5, 0);
  const bridgeWing = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.1, 13.6), bridgeWhiteMat);
  bridgeWing.position.set(-15.2, 14.1, 0);
  const bridgeWindow = new THREE.Mesh(new THREE.BoxGeometry(0.3, 1.15, 12.6), glassMat);
  bridgeWindow.position.set(-13.55, 14.3, 0);

  // Smokestack Funnel + Radar Mast
  const funnel = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.5, 4.8, 10), funnelOrangeMat);
  funnel.position.set(-19.5, 14.2, 0);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.28, 6.2, 8), bridgeWhiteMat);
  mast.position.set(-15.5, 18.2, 0);
  const radarBar = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.35, 3.8), bridgeWhiteMat);
  radarBar.position.set(-15.5, 20.6, 0);

  // Port (Red) and Starboard (Green) Navigation Lights
  const navRed = new THREE.Mesh(
    new THREE.SphereGeometry(0.35, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xef4444 })
  );
  navRed.position.set(-15.0, 15.2, -6.9);
  const navGreen = new THREE.Mesh(
    new THREE.SphereGeometry(0.35, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0x22c55e })
  );
  navGreen.position.set(-15.0, 15.2, 6.9);

  group.add(tier1, tier2, bridgeWing, bridgeWindow, funnel, mast, radarBar, navRed, navGreen);

  // Colorful Cargo Container Stacks along fore/mid deck (varied PBR roughness)
  const containerColors = [0x0284c7, 0xd97706, 0x059669, 0xb91c1c, 0x475569, 0xca8a04];
  const containerMats = containerColors.map(
    (hex, idx) =>
      new THREE.MeshStandardMaterial({
        color: hex,
        roughness: 0.45 + (idx % 3) * 0.16,
        metalness: 0.32,
      })
  );
  const contGeo = new THREE.BoxGeometry(6.8, 2.35, 2.35);
  const bays = [-6.5, 1.2, 8.9, 16.4];
  bays.forEach((bx, bIdx) => {
    const tiers = bIdx === 3 ? 2 : 3;
    for (let t = 0; t < tiers; t++) {
      for (let col = -1; col <= 1; col++) {
        const mat = containerMats[(bIdx * 5 + t * 3 + col + 4) % containerMats.length];
        const box = new THREE.Mesh(contGeo, mat);
        box.position.set(bx, 5.95 + t * 2.4, col * 2.65);
        group.add(box);
      }
    }
  });

  // Warm bridge floodlight illuminating cargo containers in North Sea storm
  const deckSpot = new THREE.PointLight(0xfde68a, 34, 42, 1.4);
  deckSpot.position.set(-12, 16.5, 0);
  group.add(deckSpot);

  group.traverse((c) => {
    if ((c as THREE.Mesh).isMesh) {
      c.castShadow = true;
      c.receiveShadow = true;
    }
  });

  // Place 1.75 m human on the open bow deck / cargo catwalk where wave scale is dramatic
  return {
    group,
    humanAnchor: new THREE.Vector3(21.8, 4.76, 0),
  };
}

/**
 * 4. Pulau Kecil & Mercusuar (Rising rocky cliff island anchored to seabed + striped lighthouse with rotating beam).
 */
function buildIslandLighthouse3D(): OceanPresetAssemblyResult {
  const group = new THREE.Group();
  group.name = 'preset_island_lighthouse';

  const basaltMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.92,
    metalness: 0.05,
    flatShading: true,
  });
  const grassMat = new THREE.MeshStandardMaterial({
    color: 0x1e4631,
    roughness: 0.9,
    metalness: 0.02,
  });
  const cottageMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.72,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: 0x991b1b,
    roughness: 0.6,
  });
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.35,
    metalness: 0.85,
  });

  // Deep underwater seabed slope & rocky island base (y = -48 .. +10.2)
  const mainRock = new THREE.Mesh(new THREE.CylinderGeometry(16, 36, 58, 12), basaltMat);
  mainRock.position.set(0, -18.8, 0);
  group.add(mainRock);

  // Secondary rocky sea-stacks / coastal reef boulders facing oncoming waves (-X)
  const boulder1 = new THREE.Mesh(new THREE.DodecahedronGeometry(6.8, 1), basaltMat);
  boulder1.scale.set(1.2, 0.85, 1.3);
  boulder1.position.set(-13.5, 2.2, 6.2);
  const boulder2 = new THREE.Mesh(new THREE.DodecahedronGeometry(5.2, 1), basaltMat);
  boulder2.scale.set(1.1, 0.75, 1.1);
  boulder2.position.set(-14.2, 1.4, -7.8);
  group.add(boulder1, boulder2);

  // Coastal Grass Cap Plateau (y = 10.2 m)
  const grassCap = new THREE.Mesh(new THREE.CylinderGeometry(14.8, 16.2, 1.6, 12), grassMat);
  grassCap.position.set(0, 10.3, 0);
  group.add(grassCap);

  // Keeper's Stone Cottage
  const cottage = new THREE.Mesh(new THREE.BoxGeometry(6.2, 3.6, 4.8), cottageMat);
  cottage.position.set(5.8, 12.8, 4.2);
  const cottageRoof = new THREE.Mesh(new THREE.ConeGeometry(4.8, 2.4, 4), roofMat);
  cottageRoof.rotation.y = Math.PI / 4;
  cottageRoof.position.set(5.8, 15.8, 4.2);
  const cottageWin = new THREE.Mesh(
    new THREE.BoxGeometry(1.1, 1.1, 0.18),
    new THREE.MeshBasicMaterial({ color: 0xfef08a })
  );
  cottageWin.position.set(5.8, 13.0, 6.65);
  group.add(cottage, cottageRoof, cottageWin);

  // Striped Lighthouse Tower (y = 11 .. 27.5 m)
  const stripeTex = createLighthouseStripeTexture();
  const tower = new THREE.Mesh(
    new THREE.CylinderGeometry(2.0, 3.1, 16.5, 16),
    new THREE.MeshStandardMaterial({
      color: stripeTex ? 0xffffff : 0xdc2626,
      map: stripeTex,
      roughness: 0.65,
      metalness: 0.08,
    })
  );
  tower.position.set(-2.2, 19.2, -1.5);

  const gallery = new THREE.Mesh(new THREE.CylinderGeometry(2.75, 2.5, 0.75, 16), ironMat);
  gallery.position.set(-2.2, 27.6, -1.5);

  const lanternGlass = new THREE.Mesh(
    new THREE.CylinderGeometry(1.75, 1.75, 2.8, 14),
    new THREE.MeshStandardMaterial({
      color: 0xfef9c3,
      emissive: 0xfacc15,
      emissiveIntensity: 2.6,
      roughness: 0.15,
    })
  );
  lanternGlass.position.set(-2.2, 29.3, -1.5);

  const domeRoof = new THREE.Mesh(new THREE.ConeGeometry(2.2, 2.4, 14), roofMat);
  domeRoof.position.set(-2.2, 31.8, -1.5);

  // Rotating Volumetric Light Beam Cone — FIXED 180° orientation:
  // Narrow apex originates directly inside the lantern room at local (0, 0, 0)
  // and flares wide outward across the stormy sea (-X) with a gentle downward sea-sweep tilt.
  const beamPivot = new THREE.Group();
  beamPivot.name = 'lighthouse_beam_pivot';
  beamPivot.position.set(-2.2, 29.3, -1.5);

  const buildOutwardFlareConeGeo = (farRadius: number, length: number, radialSegs: number) => {
    const geo = new THREE.ConeGeometry(farRadius, length, radialSegs, 1, true);
    // ConeGeometry places apex at +length/2 and wide open base at -length/2.
    // Translate by -length/2 along Y so apex sits at (0, 0, 0) and wide base at y = -length.
    geo.translate(0, -length / 2, 0);
    // Rotate -90° around Z so -Y (wide flaring mouth) points outward along -X while apex remains at (0, 0, 0).
    geo.rotateZ(-Math.PI / 2);
    return geo;
  };

  const outerBeamMat = new THREE.MeshBasicMaterial({
    color: 0xfef08a,
    transparent: true,
    opacity: 0.11,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const outerBeamCone = new THREE.Mesh(buildOutwardFlareConeGeo(10.5, 56, 24), outerBeamMat);
  outerBeamCone.name = 'lighthouse_beam_cone';
  outerBeamCone.rotation.z = 0.085; // Gentle downward tilt sweeping across stormy crests

  const innerBeamMat = new THREE.MeshBasicMaterial({
    color: 0xfffbeb,
    transparent: true,
    opacity: 0.22,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const innerBeamCone = new THREE.Mesh(buildOutwardFlareConeGeo(4.8, 50, 20), innerBeamMat);
  innerBeamCone.name = 'lighthouse_beam_core';
  innerBeamCone.rotation.z = 0.085;

  // Bright fresnel lens core right at the apex inside the lantern room
  const lensCore = new THREE.Mesh(
    new THREE.SphereGeometry(0.9, 12, 10),
    new THREE.MeshBasicMaterial({
      color: 0xfffbeb,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  lensCore.name = 'lighthouse_lens_core';

  const lighthousePoint = new THREE.PointLight(0xfde047, 58, 72, 1.35);
  beamPivot.add(outerBeamCone, innerBeamCone, lensCore, lighthousePoint);

  group.add(tower, gallery, lanternGlass, domeRoof, beamPivot);

  group.traverse((c) => {
    if (
      (c as THREE.Mesh).isMesh &&
      c !== outerBeamCone &&
      c !== innerBeamCone &&
      c !== lensCore
    ) {
      c.castShadow = true;
      c.receiveShadow = true;
    }
  });

  // 1.75 m human stands right on the seaward cliff ledge looking out at oncoming shoaling waves
  return {
    group,
    humanAnchor: new THREE.Vector3(-9.5, 11.12, 2.4),
    rotatingBeam: beamPivot,
  };
}

export function buildOceanPreset3D(
  presetId: Exclude<OceanPresetId, 'custom'>
): OceanPresetAssemblyResult {
  switch (presetId) {
    case 'oil_rig':
      return buildDraupnerOilRig3D();
    case 'sampan':
      return buildSampanBoat3D();
    case 'cargo_ship':
      return buildCargoShip3D();
    case 'island_lighthouse':
      return buildIslandLighthouse3D();
  }
}

/**
 * Load & auto-normalize user-uploaded .GLB, .GLTF, .OBJ, or .STL 3D model onto the ocean surface.
 */
export async function loadOceanCustom3DModel(
  file: File
): Promise<{ group: THREE.Group; humanAnchor: THREE.Vector3; label: string }> {
  const lower = file.name.toLowerCase();
  const ext = lower.split('.').pop() ?? '';
  if (!['glb', 'gltf', 'obj', 'stl'].includes(ext)) {
    throw new Error('Format file tidak didukung. Gunakan .GLB, .GLTF, .OBJ, atau .STL.');
  }
  if (file.size > 35 * 1024 * 1024) {
    throw new Error('Ukuran file terlalu besar (maks 35 MB).');
  }

  let rawObject: THREE.Object3D;

  if (ext === 'glb' || ext === 'gltf') {
    const loader = new GLTFLoader();
    const buffer = await file.arrayBuffer();
    rawObject = await new Promise<THREE.Object3D>((resolve, reject) => {
      loader.parse(
        buffer,
        '',
        (gltf) => resolve(gltf.scene),
        (err) => reject(err instanceof Error ? err : new Error('Gagal memproses file GLB/GLTF.'))
      );
    });
  } else if (ext === 'obj') {
    const loader = new OBJLoader();
    const text = await file.text();
    rawObject = loader.parse(text);
  } else {
    const loader = new STLLoader();
    const buffer = await file.arrayBuffer();
    const geom = loader.parse(buffer);
    geom.computeVertexNormals();
    rawObject = new THREE.Mesh(
      geom,
      new THREE.MeshStandardMaterial({
        color: 0xcbd5e1,
        roughness: 0.42,
        metalness: 0.48,
      })
    );
  }

  // Normalize scale so horizontal footprint sits around 20 m and waterline draft is realistic
  const wrapper = new THREE.Group();
  wrapper.name = 'custom_uploaded_3d_vessel';

  rawObject.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(rawObject);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const maxSpan = Math.max(0.001, size.x, size.y, size.z);
  const targetSpanM = 22;
  const scale = targetSpanM / maxSpan;
  rawObject.scale.multiplyScalar(scale);

  // Re-measure after scaling
  rawObject.updateMatrixWorld(true);
  const scaledBox = new THREE.Box3().setFromObject(rawObject);
  const scaledCenter = new THREE.Vector3();
  const scaledSize = new THREE.Vector3();
  scaledBox.getCenter(scaledCenter);
  scaledBox.getSize(scaledSize);

  // Center X/Z at 0, place bottom slightly submerged (-22% height) so it rides naturally on waves
  rawObject.position.x -= scaledCenter.x;
  rawObject.position.z -= scaledCenter.z;
  rawObject.position.y -= scaledBox.min.y + scaledSize.y * 0.22;

  rawObject.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      const m = child as THREE.Mesh;
      m.castShadow = true;
      m.receiveShadow = true;
      if (!m.material) {
        m.material = new THREE.MeshStandardMaterial({
          color: 0x94a3b8,
          roughness: 0.5,
          metalness: 0.3,
        });
      }
    }
  });

  wrapper.add(rawObject);

  const topDeckY = Math.max(1.2, scaledSize.y * 0.78);
  return {
    group: wrapper,
    humanAnchor: new THREE.Vector3(0, topDeckY, 0),
    label: file.name,
  };
}

/**
 * Audit helper for Vitest unit tests verifying multi-part geometry & grounding across all 4 ocean presets.
 */
export function getOceanPreset3DAssemblyAudit(
  presetId: Exclude<OceanPresetId, 'custom'>
): OceanPreset3DAudit {
  const { group, humanAnchor } = buildOceanPreset3D(presetId);
  let partsCount = 0;
  let lighthouseBeamApexAtLantern: boolean | undefined;

  group.traverse((c) => {
    const m = c as THREE.Mesh;
    if (m.isMesh) {
      partsCount++;
      if (m.name === 'lighthouse_beam_cone') {
        const pos = m.geometry.attributes.position as THREE.BufferAttribute;
        let maxNearLanternRadius = 0;
        let maxFarEndRadius = 0;
        for (let i = 0; i < pos.count; i++) {
          const vx = pos.getX(i);
          const vy = pos.getY(i);
          const vz = pos.getZ(i);
          const radial = Math.hypot(vy, vz);
          if (Math.abs(vx) < 2) {
            if (radial > maxNearLanternRadius) maxNearLanternRadius = radial;
          } else if (vx < -40) {
            if (radial > maxFarEndRadius) maxFarEndRadius = radial;
          }
        }
        // Apex right inside lantern (radius ~ 0) and flaring wide outward across the sea (> 6 m)
        lighthouseBeamApexAtLantern = maxNearLanternRadius < 0.5 && maxFarEndRadius > 6.0;
      }
    }
  });
  const box = new THREE.Box3().setFromObject(group);
  const minY = Number(box.min.y.toFixed(2));
  const maxY = Number(box.max.y.toFixed(2));
  // Fixed structures must extend deep below waterline (minY <= -30); floating boats sit at waterline (minY <= -0.3)
  const isAnchoredDeepOrWaterline =
    presetId === 'oil_rig' || presetId === 'island_lighthouse' ? minY <= -30 : minY <= -0.3;

  // Clean up test meshes
  group.traverse((c) => {
    const m = c as THREE.Mesh;
    if (m.isMesh) {
      m.geometry?.dispose();
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      mats.forEach((mat) => mat?.dispose?.());
    }
  });

  return {
    presetId,
    partsCount,
    minY,
    maxY,
    hasHumanAnchor: Number.isFinite(humanAnchor.y),
    isAnchoredDeepOrWaterline,
    ...(lighthouseBeamApexAtLantern !== undefined ? { lighthouseBeamApexAtLantern } : {}),
  };
}
