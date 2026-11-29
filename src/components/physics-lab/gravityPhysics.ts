import type { PlanetTextureId } from './planetTextures';

/**
 * Real-time N-Body Orbital Mechanics, Arena Containment, Black Hole Accretion,
 * Energy-Based Collisions, Astrophysical Stellar Death & 3D Spacetime Curvature Engine.
 * Uses symplectic Velocity-Verlet integration for long-term energy stability.
 * Scaled astronomical units:
 *   - 1 distance unit = 0.25 AU (so r = 4.0 units corresponds to 1.0 AU)
 *   - G_SIM = 16.0 so circular velocity at r = 4.0 around 1.0 M☉ is v = 2.0 sim-units = 29.78 km/s
 */

export type GravityPresetId =
  | 'solar_system'
  | 'kepler_nova'
  | 'binary_stars'
  | 'slingshot'
  | 'black_hole'
  | 'sandbox';

export type ArenaBoundaryMode = 'bounce' | 'open';

export type SandboxSpawnKind =
  | 'rocky'
  | 'gas_giant'
  | 'ringed'
  | 'star'
  | 'neutron_star'
  | 'black_hole';

export interface GravityPresetSpec {
  id: GravityPresetId;
  label: string;
  subtitle: string;
  defaultCentralMass: number;
}

export const GRAVITY_PRESETS: GravityPresetSpec[] = [
  {
    id: 'solar_system',
    label: 'Tata Surya Kita (Realistis)',
    subtitle: 'Matahari + 8 planet bertekstur (Merkurius hingga Neptunus)',
    defaultCentralMass: 1.0,
  },
  {
    id: 'kepler_nova',
    label: 'Sistem Fiksi (Kepler-Nova)',
    subtitle: 'Bintang Raksasa Biru + Pyros, Aqualon, Crystallis & Vortexia',
    defaultCentralMass: 2.8,
  },
  {
    id: 'binary_stars',
    label: 'Bintang Ganda',
    subtitle: 'Dua bintang saling mengorbit pusat massa + planet sirkumbiner',
    defaultCentralMass: 1.6,
  },
  {
    id: 'slingshot',
    label: 'Gravitational Slingshot',
    subtitle: 'Wahana antariksa memanfaatkan ketapel gravitasi planet raksasa',
    defaultCentralMass: 1.2,
  },
  {
    id: 'black_hole',
    label: 'Lubang Hitam / Black Hole',
    subtitle: 'Cakrawala peristiwa, piringan akresi & pertumbuhan massa',
    defaultCentralMass: 5.5,
  },
  {
    id: 'sandbox',
    label: 'Sandbox Bebas',
    subtitle: 'Ciptakan planet, bintang 1–25 M☉, pulsar, lubang hitam & supernova',
    defaultCentralMass: 1.0,
  },
];

export interface SandboxSpawnerSpec {
  id: SandboxSpawnKind;
  label: string;
  defaultMass: number;
  minMass: number;
  maxMass: number;
  step: number;
  colorHex: string;
}

export const SANDBOX_SPAWNERS: SandboxSpawnerSpec[] = [
  { id: 'rocky', label: 'Planet Berbatu', defaultMass: 0.002, minMass: 0.0005, maxMass: 0.02, step: 0.0005, colorHex: '#38BDF8' },
  { id: 'gas_giant', label: 'Raksasa Gas', defaultMass: 0.04, minMass: 0.01, maxMass: 0.25, step: 0.01, colorHex: '#F59E0B' },
  { id: 'ringed', label: 'Planet Bercincin', defaultMass: 0.03, minMass: 0.01, maxMass: 0.2, step: 0.01, colorHex: '#FDE047' },
  { id: 'star', label: 'Bintang (1–25 M☉)', defaultMass: 10.0, minMass: 1.0, maxMass: 25.0, step: 0.5, colorHex: '#FBBF24' },
  { id: 'neutron_star', label: 'Bintang Neutron', defaultMass: 1.8, minMass: 1.2, maxMass: 2.8, step: 0.1, colorHex: '#67E8F9' },
  { id: 'black_hole', label: 'Lubang Hitam', defaultMass: 8.0, minMass: 3.0, maxMass: 25.0, step: 0.5, colorHex: '#F97316' },
];

export type CelestialKind =
  | 'star'
  | 'black_hole'
  | 'white_dwarf'
  | 'neutron_star'
  | 'planet'
  | 'satellite'
  | 'debris';

export interface CelestialBody {
  id: string;
  name: string;
  kind: CelestialKind;
  /** Mass in Solar Masses (M☉) for stars/remnants/black holes, or effective mass for planets */
  mass: number;
  /** Visual radius in world units */
  radius: number;
  x: number;
  y: number; // Vertical (3D inclination)
  z: number; // Planar Y in 2D top-down view
  vx: number;
  vy: number;
  vz: number;
  ax: number;
  ay: number;
  az: number;
  colorHex: string;
  emissiveHex: string;
  textureId?: PlanetTextureId;
  ringStyle?: 'saturn' | 'crystallis' | 'default';
  isPrimaryCentral?: boolean;
  hasRings?: boolean;
  hasPulsarJets?: boolean;
  /** Optional TTL in sim-seconds for glowing collision/supernova debris sparks */
  ttlSec?: number;
  trail: Array<{ x: number; y: number; z: number }>;
  maxTrail: number;
  // Tracked extrema relative to primary center for Aphelion / Perihelion markers
  minDist: number;
  maxDist: number;
  perihelionPos: { x: number; z: number } | null;
  aphelionPos: { x: number; z: number } | null;
}

export type GravityFxKind =
  | 'boundary_flash'
  | 'black_hole_consume'
  | 'collision_merge'
  | 'collision_shatter'
  | 'planetary_nebula'
  | 'supernova'
  | 'hypernova';

export interface GravityFxEvent {
  id: string;
  kind: GravityFxKind;
  x: number;
  y: number;
  z: number;
  colorHex: string;
  maxRadius: number;
  age: number;
  duration: number;
  label?: string;
  edge?: 'left' | 'right' | 'top' | 'bottom';
}

export interface GravityTelemetry {
  trackedName: string;
  orbitalSpeedKms: number;
  escapeVelocityKms: number;
  eccentricity: number;
  orbitClass: 'Melingkar' | 'Elips Stabil' | 'Parabola' | 'Hiperbola (Lepas)';
  kineticEnergyMjKg: number;
  potentialEnergyMjKg: number;
  totalEnergyMjKg: number;
  distanceAu: number;
  perihelionAu: number;
  aphelionAu: number;
  bodyCount: number;
}

export interface StepGravityOptions {
  boundaryMode?: ArenaBoundaryMode;
  arenaHalfExtent?: number;
  onEvent?: (ev: GravityFxEvent) => void;
}

/** Simulation gravitational constant */
export const G_SIM = 16.0;
/** Distance conversion: 4.0 world units = 1.0 AU */
export const UNITS_PER_AU = 4.0;
/** Velocity conversion: 2.0 sim-units = 29.78 km/s (Earth orbital speed at 1 AU) */
export const SIM_VEL_TO_KMS = 14.89;
/** Expanded ~1.6x arena half-extent (total width 44 units vs legacy 28) */
export const ARENA_HALF_EXTENT = 22.0;
/** Softening length to avoid numerical singularity */
const SOFTENING_SQ = 0.085;

let fxCounter = 0;
function nextFxId(prefix: string): string {
  fxCounter += 1;
  return `${prefix}-${Date.now().toString(36)}-${fxCounter}`;
}

export function computeBlackHoleRadius(massSolar: number): number {
  return Math.min(2.6, 0.65 + Math.pow(Math.max(0.5, massSolar), 0.28) * 0.27);
}

export function computeStarRadius(massSolar: number): number {
  return Math.min(2.15, 0.64 + Math.pow(Math.max(0.2, massSolar), 0.24) * 0.24);
}

function makeBody(
  partial: Omit<
    CelestialBody,
    'ax' | 'ay' | 'az' | 'trail' | 'minDist' | 'maxDist' | 'perihelionPos' | 'aphelionPos'
  >
): CelestialBody {
  return {
    ...partial,
    ax: 0,
    ay: 0,
    az: 0,
    trail: [{ x: partial.x, y: partial.y, z: partial.z }],
    minDist: Infinity,
    maxDist: 0,
    perihelionPos: null,
    aphelionPos: null,
  };
}

export function createGravityPreset(
  presetId: GravityPresetId,
  centralMassOverride?: number
): { bodies: CelestialBody[]; trackedId: string; centralMass: number } {
  const spec = GRAVITY_PRESETS.find((p) => p.id === presetId) ?? GRAVITY_PRESETS[0];
  const M = centralMassOverride ?? spec.defaultCentralMass;

  if (presetId === 'solar_system') {
    const vCirc = (r: number) => Math.sqrt((G_SIM * M) / r);
    const bodies: CelestialBody[] = [
      makeBody({
        id: 'sun',
        name: 'Matahari',
        kind: 'star',
        mass: M,
        radius: 0.94,
        x: 0,
        y: 0,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        colorHex: '#FDE047',
        emissiveHex: '#F59E0B',
        textureId: 'sun',
        isPrimaryCentral: true,
        maxTrail: 36,
      }),
      makeBody({
        id: 'mercury',
        name: 'Merkurius',
        kind: 'planet',
        mass: 0.0004,
        radius: 0.19,
        x: 2.0,
        y: 0.04,
        z: 0,
        vx: 0,
        vy: 0.08,
        vz: vCirc(2.0) * 1.03,
        colorHex: '#94A3B8',
        emissiveHex: '#64748B',
        textureId: 'mercury',
        maxTrail: 140,
      }),
      makeBody({
        id: 'venus',
        name: 'Venus',
        kind: 'planet',
        mass: 0.0014,
        radius: 0.27,
        x: 0,
        y: -0.05,
        z: 3.05,
        vx: -vCirc(3.05),
        vy: 0.04,
        vz: 0,
        colorHex: '#FCD34D',
        emissiveHex: '#D97706',
        textureId: 'venus',
        maxTrail: 180,
      }),
      makeBody({
        id: 'earth',
        name: 'Bumi',
        kind: 'planet',
        mass: 0.002,
        radius: 0.32,
        x: 4.1,
        y: 0,
        z: 0,
        vx: 0,
        vy: 0,
        vz: vCirc(4.1),
        colorHex: '#38BDF8',
        emissiveHex: '#0284C7',
        textureId: 'earth',
        maxTrail: 240,
      }),
      makeBody({
        id: 'mars',
        name: 'Mars',
        kind: 'planet',
        mass: 0.001,
        radius: 0.24,
        x: -5.6,
        y: 0.08,
        z: 0,
        vx: 0,
        vy: -0.06,
        vz: -vCirc(5.6) * 0.94,
        colorHex: '#EF4444',
        emissiveHex: '#B91C1C',
        textureId: 'mars',
        maxTrail: 240,
      }),
      makeBody({
        id: 'jupiter',
        name: 'Jupiter',
        kind: 'planet',
        mass: 0.018,
        radius: 0.58,
        x: 0,
        y: -0.1,
        z: -8.6,
        vx: vCirc(8.6),
        vy: 0.04,
        vz: 0,
        colorHex: '#F59E0B',
        emissiveHex: '#B45309',
        textureId: 'jupiter',
        maxTrail: 280,
      }),
      makeBody({
        id: 'saturn',
        name: 'Saturnus',
        kind: 'planet',
        mass: 0.014,
        radius: 0.5,
        x: 11.8,
        y: 0.14,
        z: 0,
        vx: 0,
        vy: -0.05,
        vz: vCirc(11.8),
        colorHex: '#FDE68A',
        emissiveHex: '#CA8A04',
        textureId: 'saturn',
        hasRings: true,
        ringStyle: 'saturn',
        maxTrail: 300,
      }),
      makeBody({
        id: 'uranus',
        name: 'Uranus',
        kind: 'planet',
        mass: 0.006,
        radius: 0.39,
        x: -15.2,
        y: -0.12,
        z: 2.2,
        vx: -vCirc(15.36) * 0.14,
        vy: 0.03,
        vz: -vCirc(15.36) * 0.99,
        colorHex: '#22D3EE',
        emissiveHex: '#0891B2',
        textureId: 'uranus',
        maxTrail: 280,
      }),
      makeBody({
        id: 'neptune',
        name: 'Neptunus',
        kind: 'planet',
        mass: 0.0065,
        radius: 0.38,
        x: 0,
        y: 0.1,
        z: 18.2,
        vx: -vCirc(18.2),
        vy: -0.03,
        vz: 0,
        colorHex: '#3B82F6',
        emissiveHex: '#1D4ED8',
        textureId: 'neptune',
        maxTrail: 280,
      }),
    ];
    computeAccelerations(bodies);
    return { bodies, trackedId: 'earth', centralMass: M };
  }

  if (presetId === 'kepler_nova') {
    const vCirc = (r: number) => Math.sqrt((G_SIM * M) / r);
    const vortexR = 14.8;
    const vortexV = vCirc(vortexR);
    const vortexMass = 0.055;
    // Local circular moon orbital velocity around Vortexia
    const moonDist1 = 1.25;
    const moonDist2 = 1.95;
    const vMoon1 = Math.sqrt((G_SIM * vortexMass) / moonDist1);
    const vMoon2 = Math.sqrt((G_SIM * vortexMass) / moonDist2);

    const bodies: CelestialBody[] = [
      makeBody({
        id: 'kepler-star',
        name: 'Kepler-Nova (Raksasa Biru)',
        kind: 'star',
        mass: M,
        radius: 1.18,
        x: 0,
        y: 0,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        colorHex: '#60A5FA',
        emissiveHex: '#2563EB',
        textureId: 'blue_giant',
        isPrimaryCentral: true,
        maxTrail: 36,
      }),
      makeBody({
        id: 'pyros',
        name: 'Pyros (Vulkanik Magma)',
        kind: 'planet',
        mass: 0.0022,
        radius: 0.34,
        x: 3.9,
        y: 0.06,
        z: 0,
        vx: 0,
        vy: 0.06,
        vz: vCirc(3.9) * 1.03,
        colorHex: '#F97316',
        emissiveHex: '#DC2626',
        textureId: 'pyros',
        maxTrail: 220,
      }),
      makeBody({
        id: 'aqualon',
        name: 'Aqualon (Samudra Biolum.)',
        kind: 'planet',
        mass: 0.0032,
        radius: 0.42,
        x: -6.9,
        y: -0.06,
        z: 0,
        vx: 0,
        vy: 0.05,
        vz: -vCirc(6.9),
        colorHex: '#2DD4BF',
        emissiveHex: '#0D9488',
        textureId: 'aqualon',
        maxTrail: 260,
      }),
      makeBody({
        id: 'crystallis',
        name: 'Crystallis (Es Bercincin)',
        kind: 'planet',
        mass: 0.015,
        radius: 0.54,
        x: 0,
        y: 0.14,
        z: -10.6,
        vx: vCirc(10.6),
        vy: -0.05,
        vz: 0,
        colorHex: '#A855F7',
        emissiveHex: '#7C3AED',
        textureId: 'crystallis',
        hasRings: true,
        ringStyle: 'crystallis',
        maxTrail: 280,
      }),
      makeBody({
        id: 'vortexia',
        name: 'Vortexia (Raksasa Zamrud)',
        kind: 'planet',
        mass: vortexMass,
        radius: 0.62,
        x: vortexR,
        y: 0,
        z: 0,
        vx: 0,
        vy: 0,
        vz: vortexV,
        colorHex: '#10B981',
        emissiveHex: '#059669',
        textureId: 'vortexia',
        maxTrail: 300,
      }),
      makeBody({
        id: 'vortex-moon-1',
        name: 'Bulan Vortex-I',
        kind: 'satellite',
        mass: 0.00015,
        radius: 0.16,
        x: vortexR + moonDist1,
        y: 0.06,
        z: 0,
        vx: 0,
        vy: 0.05,
        vz: vortexV + vMoon1,
        colorHex: '#A7F3D0',
        emissiveHex: '#34D399',
        textureId: 'moon',
        maxTrail: 140,
      }),
      makeBody({
        id: 'vortex-moon-2',
        name: 'Bulan Vortex-II',
        kind: 'satellite',
        mass: 0.00018,
        radius: 0.18,
        x: vortexR - moonDist2,
        y: -0.06,
        z: 0,
        vx: 0,
        vy: -0.04,
        vz: vortexV - vMoon2,
        colorHex: '#6EE7B7',
        emissiveHex: '#10B981',
        textureId: 'moon',
        maxTrail: 140,
      }),
    ];
    computeAccelerations(bodies);
    return { bodies, trackedId: 'aqualon', centralMass: M };
  }

  if (presetId === 'binary_stars') {
    const m1 = M;
    const m2 = M * 0.72;
    const sep = 4.6;
    const totalM = m1 + m2;
    const r1 = (sep * m2) / totalM;
    const r2 = (sep * m1) / totalM;
    const omega = Math.sqrt((G_SIM * totalM) / (sep * sep * sep));
    const vPlanet = Math.sqrt((G_SIM * totalM) / 10.2);

    const bodies: CelestialBody[] = [
      makeBody({
        id: 'star-alpha',
        name: 'Bintang Alpha',
        kind: 'star',
        mass: m1,
        radius: 0.84,
        x: -r1,
        y: 0,
        z: 0,
        vx: 0,
        vy: 0,
        vz: -omega * r1,
        colorHex: '#60A5FA',
        emissiveHex: '#2563EB',
        textureId: 'blue_giant',
        isPrimaryCentral: true,
        maxTrail: 200,
      }),
      makeBody({
        id: 'star-beta',
        name: 'Bintang Beta',
        kind: 'star',
        mass: m2,
        radius: 0.72,
        x: r2,
        y: 0,
        z: 0,
        vx: 0,
        vy: 0,
        vz: omega * r2,
        colorHex: '#FBBF24',
        emissiveHex: '#EA580C',
        textureId: 'sun',
        maxTrail: 200,
      }),
      makeBody({
        id: 'circumbinary-1',
        name: 'Planet Sirkumbiner',
        kind: 'planet',
        mass: 0.002,
        radius: 0.34,
        x: 10.2,
        y: 0.12,
        z: 0,
        vx: 0,
        vy: 0.12,
        vz: vPlanet * 0.96,
        colorHex: '#34D399',
        emissiveHex: '#059669',
        textureId: 'aqualon',
        maxTrail: 320,
      }),
    ];
    computeAccelerations(bodies);
    return { bodies, trackedId: 'circumbinary-1', centralMass: M };
  }

  if (presetId === 'slingshot') {
    const vGiant = Math.sqrt((G_SIM * M) / 6.2);
    const bodies: CelestialBody[] = [
      makeBody({
        id: 'sun-sling',
        name: 'Bintang Pusat',
        kind: 'star',
        mass: M,
        radius: 0.84,
        x: 0,
        y: 0,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        colorHex: '#FDE047',
        emissiveHex: '#F59E0B',
        textureId: 'sun',
        isPrimaryCentral: true,
        maxTrail: 30,
      }),
      makeBody({
        id: 'jupiter-assist',
        name: 'Jupiter (Ketapel)',
        kind: 'planet',
        mass: M * 0.24,
        radius: 0.56,
        x: 6.2,
        y: 0,
        z: -1.6,
        vx: vGiant * 0.25,
        vy: 0,
        vz: vGiant * 0.96,
        colorHex: '#F59E0B',
        emissiveHex: '#B45309',
        textureId: 'jupiter',
        hasRings: true,
        ringStyle: 'default',
        maxTrail: 240,
      }),
      makeBody({
        id: 'voyager-probe',
        name: 'Wahana Voyager',
        kind: 'satellite',
        mass: 0.00001,
        radius: 0.22,
        x: 2.2,
        y: 0.05,
        z: -6.4,
        vx: 1.32 * Math.sqrt(M),
        vy: 0,
        vz: 2.24 * Math.sqrt(M),
        colorHex: '#22D3EE',
        emissiveHex: '#06B6D4',
        textureId: 'moon',
        maxTrail: 340,
      }),
    ];
    computeAccelerations(bodies);
    return { bodies, trackedId: 'voyager-probe', centralMass: M };
  }

  if (presetId === 'sandbox') {
    const vCirc = (r: number) => Math.sqrt((G_SIM * 12.0) / r);
    const bodies: CelestialBody[] = [
      makeBody({
        id: 'sandbox-star',
        name: 'Bintang Sandbox (12 M☉)',
        kind: 'star',
        mass: 12.0,
        radius: computeStarRadius(12.0),
        x: 0,
        y: 0,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        colorHex: '#60A5FA',
        emissiveHex: '#2563EB',
        textureId: 'blue_giant',
        isPrimaryCentral: true,
        maxTrail: 60,
      }),
      makeBody({
        id: 'sandbox-planet-1',
        name: 'Planet Uji-1',
        kind: 'planet',
        mass: 0.008,
        radius: 0.36,
        x: 8.4,
        y: 0,
        z: 0,
        vx: 0,
        vy: 0,
        vz: vCirc(8.4),
        colorHex: '#38BDF8',
        emissiveHex: '#0284C7',
        textureId: 'earth',
        maxTrail: 240,
      }),
    ];
    computeAccelerations(bodies);
    return { bodies, trackedId: 'sandbox-planet-1', centralMass: 12.0 };
  }

  // 'black_hole' — Supermassive Black Hole + Accretion Disk + Relativistic S-Stars
  const vCircBh = (r: number) => Math.sqrt((G_SIM * M) / r);
  const bodies: CelestialBody[] = [
    makeBody({
      id: 'sagittarius-a',
      name: 'Lubang Hitam (Sgr A*)',
      kind: 'black_hole',
      mass: M,
      radius: computeBlackHoleRadius(M),
      x: 0,
      y: 0,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      colorHex: '#020617',
      emissiveHex: '#F97316',
      isPrimaryCentral: true,
      maxTrail: 20,
    }),
    makeBody({
      id: 's2-star',
      name: 'Bintang S2 (Elips)',
      kind: 'planet',
      mass: 0.08,
      radius: 0.32,
      x: 7.4,
      y: 0.2,
      z: 0,
      vx: 0,
      vy: 0.25,
      vz: vCircBh(7.4) * 0.68,
      colorHex: '#38BDF8',
      emissiveHex: '#0EA5E9',
      textureId: 'blue_giant',
      maxTrail: 320,
    }),
    makeBody({
      id: 'pulsar-outer',
      name: 'Pulsar Orbit',
      kind: 'neutron_star',
      mass: 1.4,
      radius: 0.28,
      x: -10.8,
      y: -0.18,
      z: 1.8,
      vx: -0.35,
      vy: -0.16,
      vz: -vCircBh(10.95) * 0.94,
      colorHex: '#67E8F9',
      emissiveHex: '#06B6D4',
      textureId: 'neutron_star',
      hasPulsarJets: true,
      maxTrail: 300,
    }),
  ];
  computeAccelerations(bodies);
  return { bodies, trackedId: 's2-star', centralMass: M };
}

/**
 * Create a user-launched satellite/planet from click-and-drag launch coordinates & velocity.
 */
export function createLaunchedSatellite(
  x: number,
  z: number,
  vx: number,
  vz: number,
  index: number
): CelestialBody {
  const palette = [
    { color: '#38BDF8', emissive: '#0284C7', tex: 'earth' as PlanetTextureId },
    { color: '#34D399', emissive: '#059669', tex: 'aqualon' as PlanetTextureId },
    { color: '#F472B6', emissive: '#DB2777', tex: 'pyros' as PlanetTextureId },
    { color: '#A78BFA', emissive: '#7C3AED', tex: 'crystallis' as PlanetTextureId },
    { color: '#FBBF24', emissive: '#D97706', tex: 'venus' as PlanetTextureId },
  ];
  const pick = palette[index % palette.length];
  return makeBody({
    id: `sat-${Date.now().toString(36)}-${index}`,
    name: `Satelit #${index + 1}`,
    kind: 'satellite',
    mass: 0.0004,
    radius: 0.22,
    x,
    y: 0,
    z,
    vx,
    vy: 0,
    vz,
    colorHex: pick.color,
    emissiveHex: pick.emissive,
    textureId: pick.tex,
    maxTrail: 280,
  });
}

/**
 * Create any custom Sandbox celestial object from the Spawner Palette.
 */
export function createSandboxBody(
  spawnKind: SandboxSpawnKind,
  x: number,
  z: number,
  vx: number,
  vz: number,
  customMass: number,
  index: number
): CelestialBody {
  const id = `sbx-${spawnKind}-${Date.now().toString(36)}-${index}`;
  if (spawnKind === 'rocky') {
    return makeBody({
      id,
      name: `Planet Berbatu #${index + 1}`,
      kind: 'planet',
      mass: Math.max(0.0004, customMass),
      radius: 0.24 + Math.min(0.18, customMass * 8),
      x,
      y: 0,
      z,
      vx,
      vy: 0,
      vz,
      colorHex: '#38BDF8',
      emissiveHex: '#0284C7',
      textureId: index % 2 === 0 ? 'earth' : 'mars',
      maxTrail: 260,
    });
  }
  if (spawnKind === 'gas_giant') {
    return makeBody({
      id,
      name: `Raksasa Gas #${index + 1}`,
      kind: 'planet',
      mass: Math.max(0.01, customMass),
      radius: 0.46 + Math.min(0.24, customMass * 1.1),
      x,
      y: 0,
      z,
      vx,
      vy: 0,
      vz,
      colorHex: '#F59E0B',
      emissiveHex: '#B45309',
      textureId: index % 2 === 0 ? 'jupiter' : 'vortexia',
      maxTrail: 260,
    });
  }
  if (spawnKind === 'ringed') {
    return makeBody({
      id,
      name: `Planet Bercincin #${index + 1}`,
      kind: 'planet',
      mass: Math.max(0.01, customMass),
      radius: 0.44 + Math.min(0.2, customMass * 1.1),
      x,
      y: 0,
      z,
      vx,
      vy: 0,
      vz,
      colorHex: '#FDE68A',
      emissiveHex: '#CA8A04',
      textureId: index % 2 === 0 ? 'saturn' : 'crystallis',
      hasRings: true,
      ringStyle: index % 2 === 0 ? 'saturn' : 'crystallis',
      maxTrail: 260,
    });
  }
  if (spawnKind === 'star') {
    const m = Math.max(0.5, Math.min(30, customMass));
    const isBlueGiant = m >= 8;
    return makeBody({
      id,
      name: `Bintang ${m.toFixed(1)} M☉`,
      kind: 'star',
      mass: m,
      radius: computeStarRadius(m),
      x,
      y: 0,
      z,
      vx,
      vy: 0,
      vz,
      colorHex: isBlueGiant ? '#60A5FA' : '#FDE047',
      emissiveHex: isBlueGiant ? '#2563EB' : '#F59E0B',
      textureId: isBlueGiant ? 'blue_giant' : 'sun',
      maxTrail: 160,
    });
  }
  if (spawnKind === 'neutron_star') {
    const m = Math.max(1.1, Math.min(3.0, customMass));
    return makeBody({
      id,
      name: `Bintang Neutron #${index + 1}`,
      kind: 'neutron_star',
      mass: m,
      radius: 0.28,
      x,
      y: 0,
      z,
      vx,
      vy: 0,
      vz,
      colorHex: '#67E8F9',
      emissiveHex: '#06B6D4',
      textureId: 'neutron_star',
      hasPulsarJets: true,
      maxTrail: 200,
    });
  }
  // black_hole
  const m = Math.max(2.5, Math.min(30, customMass));
  return makeBody({
    id,
    name: `Lubang Hitam (${m.toFixed(1)} M☉)`,
    kind: 'black_hole',
    mass: m,
    radius: computeBlackHoleRadius(m),
    x,
    y: 0,
    z,
    vx,
    vy: 0,
    vz,
    colorHex: '#020617',
    emissiveHex: '#F97316',
    maxTrail: 120,
  });
}

/**
 * Trigger astrophysical Stellar Death ("Picu Supernova") on a target star:
 *  - < 8 M☉    -> Planetary Nebula + White Dwarf (Katai Putih)
 *  - 8–20 M☉   -> Supernova + spinning Neutron Star (Pulsar with polar jets)
 *  - > 20 M☉   -> Hypernova + newly born Black Hole (Lubang Hitam)
 */
export function triggerStellarDeath(
  bodies: CelestialBody[],
  targetStarId?: string | null
): {
  bodies: CelestialBody[];
  events: GravityFxEvent[];
  outcomeLabel: string;
  remnantId: string | null;
} {
  const star =
    bodies.find((b) => b.id === targetStarId && b.kind === 'star') ??
    bodies.find((b) => b.kind === 'star' && b.isPrimaryCentral) ??
    bodies.find((b) => b.kind === 'star');

  if (!star) {
    return {
      bodies,
      events: [],
      outcomeLabel: 'Tidak ada bintang aktif untuk dipicu.',
      remnantId: null,
    };
  }

  const events: GravityFxEvent[] = [];
  const debrisList: CelestialBody[] = [];
  const spawnDebris = (count: number, colorHex: string, speedBase: number) => {
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + 0.17;
      const spd = speedBase * (0.7 + ((i * 37) % 10) * 0.06);
      debrisList.push(
        makeBody({
          id: `sn-debris-${Date.now().toString(36)}-${i}`,
          name: 'Ejekta',
          kind: 'debris',
          mass: 0.00001,
          radius: 0.11,
          x: star.x + Math.cos(ang) * (star.radius + 0.3),
          y: star.y + ((i % 3) - 1) * 0.18,
          z: star.z + Math.sin(ang) * (star.radius + 0.3),
          vx: star.vx + Math.cos(ang) * spd,
          vy: ((i % 5) - 2) * 0.25,
          vz: star.vz + Math.sin(ang) * spd,
          colorHex,
          emissiveHex: colorHex,
          ttlSec: 3.4,
          maxTrail: 28,
        })
      );
    }
  };

  let remnant: CelestialBody;
  let outcomeLabel: string;

  if (star.mass < 8) {
    const newMass = Math.max(0.55, Number((star.mass * 0.52).toFixed(2)));
    remnant = makeBody({
      id: `wd-${Date.now().toString(36)}`,
      name: `Katai Putih (${newMass} M☉)`,
      kind: 'white_dwarf',
      mass: newMass,
      radius: 0.34,
      x: star.x,
      y: star.y,
      z: star.z,
      vx: star.vx,
      vy: star.vy,
      vz: star.vz,
      colorHex: '#E0F2FE',
      emissiveHex: '#93C5FD',
      textureId: 'white_dwarf',
      isPrimaryCentral: star.isPrimaryCentral,
      maxTrail: 80,
    });
    events.push({
      id: nextFxId('pneb'),
      kind: 'planetary_nebula',
      x: star.x,
      y: star.y,
      z: star.z,
      colorHex: '#2DD4BF',
      maxRadius: 9.5,
      age: 0,
      duration: 2.6,
      label: 'Nebula Planet → Katai Putih',
    });
    spawnDebris(10, '#5EEAD4', 3.4);
    outcomeLabel = `Nebula Planet! Bintang ${star.mass.toFixed(1)} M☉ (< 8 M☉) menjadi Katai Putih.`;
  } else if (star.mass <= 20) {
    const newMass = Math.min(2.2, Math.max(1.4, Number((star.mass * 0.15).toFixed(2))));
    remnant = makeBody({
      id: `pulsar-${Date.now().toString(36)}`,
      name: `Bintang Neutron / Pulsar (${newMass} M☉)`,
      kind: 'neutron_star',
      mass: newMass,
      radius: 0.28,
      x: star.x,
      y: star.y,
      z: star.z,
      vx: star.vx,
      vy: star.vy,
      vz: star.vz,
      colorHex: '#67E8F9',
      emissiveHex: '#06B6D4',
      textureId: 'neutron_star',
      isPrimaryCentral: star.isPrimaryCentral,
      hasPulsarJets: true,
      maxTrail: 120,
    });
    events.push({
      id: nextFxId('sn'),
      kind: 'supernova',
      x: star.x,
      y: star.y,
      z: star.z,
      colorHex: '#38BDF8',
      maxRadius: 15.0,
      age: 0,
      duration: 2.4,
      label: 'SUPERNOVA → Bintang Neutron (Pulsar)',
    });
    spawnDebris(14, '#7DD3FC', 5.4);
    outcomeLabel = `SUPERNOVA! Bintang ${star.mass.toFixed(1)} M☉ (8–20 M☉) runtuh menjadi Bintang Neutron (Pulsar).`;
  } else {
    const newMass = Number((star.mass * 0.5).toFixed(1));
    remnant = makeBody({
      id: `bh-remnant-${Date.now().toString(36)}`,
      name: `Lubang Hitam (${newMass} M☉)`,
      kind: 'black_hole',
      mass: newMass,
      radius: computeBlackHoleRadius(newMass),
      x: star.x,
      y: star.y,
      z: star.z,
      vx: star.vx,
      vy: star.vy,
      vz: star.vz,
      colorHex: '#020617',
      emissiveHex: '#F97316',
      isPrimaryCentral: star.isPrimaryCentral,
      maxTrail: 40,
    });
    events.push({
      id: nextFxId('hn'),
      kind: 'hypernova',
      x: star.x,
      y: star.y,
      z: star.z,
      colorHex: '#F97316',
      maxRadius: 19.5,
      age: 0,
      duration: 2.8,
      label: 'HIPERNOVA → Lubang Hitam Baru',
    });
    spawnDebris(18, '#FB923C', 6.8);
    outcomeLabel = `HIPERNOVA! Bintang ${star.mass.toFixed(1)} M☉ (> 20 M☉) runtuh menjadi Lubang Hitam!`;
  }

  const nextBodies = bodies
    .filter((b) => b.id !== star.id)
    .concat([remnant, ...debrisList]);
  computeAccelerations(nextBodies);
  return { bodies: nextBodies, events, outcomeLabel, remnantId: remnant.id };
}

/**
 * Compute pairwise Newtonian gravitational accelerations in-place.
 */
export function computeAccelerations(bodies: CelestialBody[]): void {
  const n = bodies.length;
  for (let i = 0; i < n; i++) {
    bodies[i].ax = 0;
    bodies[i].ay = 0;
    bodies[i].az = 0;
  }

  for (let i = 0; i < n; i++) {
    const bi = bodies[i];
    for (let j = i + 1; j < n; j++) {
      const bj = bodies[j];
      // Debris feels gravity from massive bodies without pulling planets
      const dx = bj.x - bi.x;
      const dy = bj.y - bi.y;
      const dz = bj.z - bi.z;
      const distSq = dx * dx + dy * dy + dz * dz + SOFTENING_SQ;
      const invDist = 1 / Math.sqrt(distSq);
      const invDist3 = invDist / distSq;

      if (bj.kind !== 'debris') {
        const fOnI = G_SIM * bj.mass * invDist3;
        bi.ax += dx * fOnI;
        bi.ay += dy * fOnI;
        bi.az += dz * fOnI;
      }
      if (bi.kind !== 'debris') {
        const fOnJ = G_SIM * bi.mass * invDist3;
        bj.ax -= dx * fOnJ;
        bj.ay -= dy * fOnJ;
        bj.az -= dz * fOnJ;
      }
    }
  }
}

/**
 * Advance N-body system using symplectic Velocity-Verlet substeps.
 * Supports:
 *  - Elastic containment arena bounce (with cyan boundary flash event) or open space
 *  - Black Hole Event Horizon consumption (adds victim's mass & expands Event Horizon!)
 *  - Energy-based collisions (Low-Energy -> Merge, High-Energy -> Shockwave + Glowing Debris Burst)
 */
export function stepGravitySystem(
  bodies: CelestialBody[],
  dt: number,
  substeps = 5,
  options?: StepGravityOptions
): CelestialBody[] {
  const clampedDt = Math.min(0.04, Math.max(0.001, dt));
  const h = clampedDt / substeps;
  const boundaryMode: ArenaBoundaryMode = options?.boundaryMode ?? 'bounce';
  const halfExtent = options?.arenaHalfExtent ?? ARENA_HALF_EXTENT;
  const emit = options?.onEvent;

  // Keep primary central heavy object anchored cleanly ONLY when there is a single central heavy object
  // (lets binary stars & multi-star sandbox systems move freely!)
  const heavyCount = bodies.filter(
    (b) =>
      b.kind === 'star' ||
      b.kind === 'black_hole' ||
      b.kind === 'white_dwarf' ||
      b.kind === 'neutron_star'
  ).length;
  const anchorPrimary = heavyCount === 1;

  const emittedWallFlash = new Set<string>();

  for (let s = 0; s < substeps; s++) {
    for (let i = 0; i < bodies.length; i++) {
      const b = bodies[i];
      if (anchorPrimary && b.isPrimaryCentral) {
        b.x = 0;
        b.y = 0;
        b.z = 0;
        b.vx = 0;
        b.vy = 0;
        b.vz = 0;
        continue;
      }
      b.vx += 0.5 * b.ax * h;
      b.vy += 0.5 * b.ay * h;
      b.vz += 0.5 * b.az * h;

      b.x += b.vx * h;
      b.y += b.vy * h;
      b.z += b.vz * h;

      // Elastic Arena Containment Border Bounce
      if (boundaryMode === 'bounce' && b.kind !== 'debris') {
        const limit = halfExtent - Math.min(1.5, b.radius);
        if (b.x > limit) {
          b.x = limit;
          b.vx = -Math.abs(b.vx) * 0.96;
          const key = `${b.id}:right`;
          if (!emittedWallFlash.has(key)) {
            emittedWallFlash.add(key);
            emit?.({
              id: nextFxId('bnd'),
              kind: 'boundary_flash',
              x: halfExtent,
              y: b.y,
              z: b.z,
              colorHex: '#22D3EE',
              maxRadius: 3.4,
              age: 0,
              duration: 0.75,
              edge: 'right',
            });
          }
        } else if (b.x < -limit) {
          b.x = -limit;
          b.vx = Math.abs(b.vx) * 0.96;
          const key = `${b.id}:left`;
          if (!emittedWallFlash.has(key)) {
            emittedWallFlash.add(key);
            emit?.({
              id: nextFxId('bnd'),
              kind: 'boundary_flash',
              x: -halfExtent,
              y: b.y,
              z: b.z,
              colorHex: '#22D3EE',
              maxRadius: 3.4,
              age: 0,
              duration: 0.75,
              edge: 'left',
            });
          }
        }

        if (b.z > limit) {
          b.z = limit;
          b.vz = -Math.abs(b.vz) * 0.96;
          const key = `${b.id}:bottom`;
          if (!emittedWallFlash.has(key)) {
            emittedWallFlash.add(key);
            emit?.({
              id: nextFxId('bnd'),
              kind: 'boundary_flash',
              x: b.x,
              y: b.y,
              z: halfExtent,
              colorHex: '#22D3EE',
              maxRadius: 3.4,
              age: 0,
              duration: 0.75,
              edge: 'bottom',
            });
          }
        } else if (b.z < -limit) {
          b.z = -limit;
          b.vz = Math.abs(b.vz) * 0.96;
          const key = `${b.id}:top`;
          if (!emittedWallFlash.has(key)) {
            emittedWallFlash.add(key);
            emit?.({
              id: nextFxId('bnd'),
              kind: 'boundary_flash',
              x: b.x,
              y: b.y,
              z: -halfExtent,
              colorHex: '#22D3EE',
              maxRadius: 3.4,
              age: 0,
              duration: 0.75,
              edge: 'top',
            });
          }
        }
      }
    }

    computeAccelerations(bodies);

    for (let i = 0; i < bodies.length; i++) {
      const b = bodies[i];
      if (anchorPrimary && b.isPrimaryCentral) continue;
      b.vx += 0.5 * b.ax * h;
      b.vy += 0.5 * b.ay * h;
      b.vz += 0.5 * b.az * h;
    }
  }

  // Pairwise Black Hole Consumption + Energy-Based Collisions
  const removed = new Set<string>();
  const spawnedDebris: CelestialBody[] = [];

  for (let i = 0; i < bodies.length; i++) {
    const bi = bodies[i];
    if (removed.has(bi.id) || bi.kind === 'debris') continue;

    for (let j = i + 1; j < bodies.length; j++) {
      const bj = bodies[j];
      if (removed.has(bj.id) || bj.kind === 'debris') continue;

      const dist = Math.hypot(bi.x - bj.x, bi.y - bj.y, bi.z - bj.z);
      const bhInvolved = bi.kind === 'black_hole' || bj.kind === 'black_hole';
      const captureFactor = bhInvolved ? 1.15 : 0.85;
      const threshold = (bi.radius + bj.radius) * captureFactor;

      if (dist >= threshold) continue;

      // Determine dominant survivor (Black Hole always consumes non-BH; otherwise larger mass wins)
      let major = bi;
      let minor = bj;
      if (bj.kind === 'black_hole' && bi.kind !== 'black_hole') {
        major = bj;
        minor = bi;
      } else if (bi.kind !== 'black_hole' && bj.mass > bi.mass) {
        major = bj;
        minor = bi;
      }

      if (major.kind === 'black_hole') {
        // BLACK HOLE CONSUMPTION: absorb victim mass (visibly growing Event Horizon & deepening well!)
        const addedMass = Math.max(0.18, minor.mass);
        major.mass = Number((major.mass + addedMass).toFixed(3));
        major.radius = computeBlackHoleRadius(major.mass);
        if (!anchorPrimary || !major.isPrimaryCentral) {
          const totalM = major.mass;
          major.vx = (major.vx * (totalM - addedMass) + minor.vx * minor.mass) / totalM;
          major.vy = (major.vy * (totalM - addedMass) + minor.vy * minor.mass) / totalM;
          major.vz = (major.vz * (totalM - addedMass) + minor.vz * minor.mass) / totalM;
        }
        removed.add(minor.id);
        emit?.({
          id: nextFxId('bh-eat'),
          kind: 'black_hole_consume',
          x: major.x,
          y: major.y,
          z: major.z,
          colorHex: '#FB923C',
          maxRadius: major.radius * 4.6,
          age: 0,
          duration: 1.3,
          label: `${minor.name} tertelan (+${addedMass.toFixed(2)} M☉)`,
        });
      } else {
        // ENERGY-BASED COLLISION: compare relative kinetic energy vs gravitational binding energy
        const dvx = minor.vx - major.vx;
        const dvy = minor.vy - major.vy;
        const dvz = minor.vz - major.vz;
        const vRelSq = dvx * dvx + dvy * dvy + dvz * dvz;
        const relKinetic = 0.5 * vRelSq;
        const bindEnergy =
          (G_SIM * (major.mass + minor.mass)) / Math.max(0.35, major.radius + minor.radius);

        const totalMass = major.mass + minor.mass;
        if (!anchorPrimary || !major.isPrimaryCentral) {
          major.vx = (major.vx * major.mass + minor.vx * minor.mass) / totalMass;
          major.vy = (major.vy * major.mass + minor.vy * minor.mass) / totalMass;
          major.vz = (major.vz * major.mass + minor.vz * minor.mass) / totalMass;
        }
        major.mass = totalMass;
        major.radius = Math.min(
          2.2,
          Math.cbrt(Math.pow(major.radius, 3) + Math.pow(minor.radius, 3) * 0.72)
        );
        removed.add(minor.id);

        const hitX = (major.x + minor.x) * 0.5;
        const hitY = (major.y + minor.y) * 0.5;
        const hitZ = (major.z + minor.z) * 0.5;

        if (relKinetic > bindEnergy * 1.35 && vRelSq > 1.8) {
          // HIGH-ENERGY SHATTER: shockwave + glowing debris burst
          emit?.({
            id: nextFxId('shatter'),
            kind: 'collision_shatter',
            x: hitX,
            y: hitY,
            z: hitZ,
            colorHex: '#F97316',
            maxRadius: (major.radius + minor.radius) * 5.2,
            age: 0,
            duration: 1.5,
            label: `Tumbukan Energi Tinggi!`,
          });

          const burstCount = 8;
          const burstSpd = Math.min(6.5, Math.sqrt(vRelSq) * 0.65 + 1.4);
          for (let d = 0; d < burstCount; d++) {
            const ang = (d / burstCount) * Math.PI * 2 + 0.3;
            spawnedDebris.push(
              makeBody({
                id: `deb-${Date.now().toString(36)}-${i}-${d}`,
                name: 'Puing',
                kind: 'debris',
                mass: 0.00001,
                radius: 0.095,
                x: hitX + Math.cos(ang) * 0.3,
                y: hitY + ((d % 3) - 1) * 0.14,
                z: hitZ + Math.sin(ang) * 0.3,
                vx: major.vx + Math.cos(ang) * burstSpd,
                vy: ((d % 3) - 1) * 0.35,
                vz: major.vz + Math.sin(ang) * burstSpd,
                colorHex: d % 2 === 0 ? '#FDBA74' : minor.colorHex,
                emissiveHex: '#F97316',
                ttlSec: 2.6,
                maxTrail: 20,
              })
            );
          }
        } else {
          // LOW-ENERGY MERGE: smooth planetary accretion merge
          emit?.({
            id: nextFxId('merge'),
            kind: 'collision_merge',
            x: hitX,
            y: hitY,
            z: hitZ,
            colorHex: '#38BDF8',
            maxRadius: (major.radius + minor.radius) * 3.2,
            age: 0,
            duration: 1.1,
            label: `Akresi: ${major.name} + ${minor.name}`,
          });
        }
      }
    }
  }

  // Update trails, debris TTL, and perihelion/aphelion extrema
  const primary =
    bodies.find((b) => b.isPrimaryCentral && !removed.has(b.id)) ??
    bodies.find((b) => (b.kind === 'black_hole' || b.kind === 'star') && !removed.has(b.id)) ??
    bodies.find((b) => !removed.has(b.id));

  const surviving: CelestialBody[] = [];
  for (let i = 0; i < bodies.length; i++) {
    const b = bodies[i];
    if (removed.has(b.id)) continue;

    if (b.kind === 'debris') {
      b.ttlSec = (b.ttlSec ?? 2.0) - clampedDt;
      if (b.ttlSec <= 0) continue;
    }

    if (primary && b.id !== primary.id && b.kind !== 'debris') {
      const r = Math.hypot(b.x - primary.x, b.y - primary.y, b.z - primary.z);
      if (r < b.minDist) {
        b.minDist = r;
        b.perihelionPos = { x: b.x, z: b.z };
      }
      if (r > b.maxDist && r < halfExtent * 1.35) {
        b.maxDist = r;
        b.aphelionPos = { x: b.x, z: b.z };
      }
    }

    const last = b.trail[b.trail.length - 1];
    if (!last || Math.hypot(b.x - last.x, b.y - last.y, b.z - last.z) > 0.1) {
      b.trail.push({ x: b.x, y: b.y, z: b.z });
      if (b.trail.length > b.maxTrail) {
        b.trail.shift();
      }
    }
    surviving.push(b);
  }

  if (spawnedDebris.length > 0) {
    // Cap total debris count to keep 60fps silky smooth
    const existingDebris = surviving.filter((b) => b.kind === 'debris').length;
    const allowed = Math.max(0, 48 - existingDebris);
    surviving.push(...spawnedDebris.slice(0, allowed));
  }

  return surviving;
}

/**
 * Real-time gravitational spacetime fabric depression Y(x, z) for the 3D wireframe grid.
 */
export function computeSpacetimeDepression(
  x: number,
  z: number,
  bodies: CelestialBody[]
): number {
  let yDip = 0;
  for (let i = 0; i < bodies.length; i++) {
    const b = bodies[i];
    if (b.kind === 'debris') continue;
    const dx = x - b.x;
    const dz = z - b.z;
    const r2 = dx * dx + dz * dz;
    if (b.kind === 'black_hole') {
      const well = (2.35 * Math.sqrt(Math.max(0.2, b.mass))) / Math.sqrt(r2 + 0.52);
      yDip -= Math.min(8.2, well);
    } else if (b.kind === 'star' || b.kind === 'neutron_star' || b.kind === 'white_dwarf') {
      const well = (1.85 * Math.pow(Math.max(0.2, b.mass), 0.68)) / Math.sqrt(r2 + 1.05);
      yDip -= Math.min(5.8, well);
    } else {
      const planetWeight = Math.max(0.06, Math.min(0.95, b.mass * 14 + 0.08));
      yDip -= planetWeight / Math.sqrt(r2 + 0.45);
    }
  }
  return Math.max(-8.5, yDip);
}

/**
 * Compute live orbital mechanics telemetry for the tracked body relative to the central mass.
 */
export function computeGravityTelemetry(
  bodies: CelestialBody[],
  trackedId: string | null
): GravityTelemetry {
  const primaries = bodies.filter(
    (b) =>
      b.kind === 'star' ||
      b.kind === 'black_hole' ||
      b.kind === 'white_dwarf' ||
      b.kind === 'neutron_star'
  );
  const totalCentralMass = primaries.reduce((acc, b) => acc + b.mass, 0) || 1.0;

  let cx = 0;
  let cy = 0;
  let cz = 0;
  let cvx = 0;
  let cvy = 0;
  let cvz = 0;
  if (primaries.length > 0) {
    for (const p of primaries) {
      cx += p.x * p.mass;
      cy += p.y * p.mass;
      cz += p.z * p.mass;
      cvx += p.vx * p.mass;
      cvy += p.vy * p.mass;
      cvz += p.vz * p.mass;
    }
    cx /= totalCentralMass;
    cy /= totalCentralMass;
    cz /= totalCentralMass;
    cvx /= totalCentralMass;
    cvy /= totalCentralMass;
    cvz /= totalCentralMass;
  }

  const nonDebris = bodies.filter((b) => b.kind !== 'debris');
  const tracked =
    nonDebris.find((b) => b.id === trackedId && b.kind !== 'black_hole') ??
    nonDebris.find((b) => b.kind === 'planet' || b.kind === 'satellite') ??
    nonDebris[0];

  if (!tracked || (primaries.length === 1 && tracked.id === primaries[0].id)) {
    return {
      trackedName: tracked?.name ?? '—',
      orbitalSpeedKms: 0,
      escapeVelocityKms: 0,
      eccentricity: 0,
      orbitClass: 'Melingkar',
      kineticEnergyMjKg: 0,
      potentialEnergyMjKg: 0,
      totalEnergyMjKg: 0,
      distanceAu: 0,
      perihelionAu: 0,
      aphelionAu: 0,
      bodyCount: nonDebris.length,
    };
  }

  const rx = tracked.x - cx;
  const ry = tracked.y - cy;
  const rz = tracked.z - cz;
  const vx = tracked.vx - cvx;
  const vy = tracked.vy - cvy;
  const vz = tracked.vz - cvz;

  const r = Math.max(0.25, Math.hypot(rx, ry, rz));
  const v = Math.hypot(vx, vy, vz);
  const mu = G_SIM * totalCentralMass;

  const hx = ry * vz - rz * vy;
  const hy = rz * vx - rx * vz;
  const hz = rx * vy - ry * vx;

  const vxhX = vy * hz - vz * hy;
  const vxhY = vz * hx - vx * hz;
  const vxhZ = vx * hy - vy * hx;

  const ex = vxhX / mu - rx / r;
  const ey = vxhY / mu - ry / r;
  const ez = vxhZ / mu - rz / r;
  const eccentricity = Math.min(9.99, Math.hypot(ex, ey, ez));

  let orbitClass: GravityTelemetry['orbitClass'] = 'Elips Stabil';
  if (eccentricity < 0.08) orbitClass = 'Melingkar';
  else if (eccentricity < 0.96) orbitClass = 'Elips Stabil';
  else if (eccentricity < 1.06) orbitClass = 'Parabola';
  else orbitClass = 'Hiperbola (Lepas)';

  const vEscSim = Math.sqrt((2 * mu) / r);
  const orbitalSpeedKms = v * SIM_VEL_TO_KMS;
  const escapeVelocityKms = vEscSim * SIM_VEL_TO_KMS;

  const kineticEnergyMjKg = 0.5 * orbitalSpeedKms * orbitalSpeedKms;
  const potentialEnergyMjKg = -0.5 * escapeVelocityKms * escapeVelocityKms;
  const totalEnergyMjKg = kineticEnergyMjKg + potentialEnergyMjKg;

  const distanceAu = r / UNITS_PER_AU;
  const perihelionAu =
    Number.isFinite(tracked.minDist) && tracked.minDist < 100
      ? tracked.minDist / UNITS_PER_AU
      : distanceAu;
  const aphelionAu = tracked.maxDist > 0 ? tracked.maxDist / UNITS_PER_AU : distanceAu;

  return {
    trackedName: tracked.name,
    orbitalSpeedKms,
    escapeVelocityKms,
    eccentricity,
    orbitClass,
    kineticEnergyMjKg,
    potentialEnergyMjKg,
    totalEnergyMjKg,
    distanceAu,
    perihelionAu,
    aphelionAu,
    bodyCount: nonDebris.length,
  };
}
