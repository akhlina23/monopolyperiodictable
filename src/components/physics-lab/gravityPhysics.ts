/**
 * Real-time N-Body Orbital Mechanics & 3D Spacetime Curvature Engine.
 * Uses symplectic Velocity-Verlet integration for long-term energy stability.
 * Scaled astronomical units:
 *   - 1 distance unit = 0.25 AU (so r = 4.0 units corresponds to 1.0 AU)
 *   - G_SIM = 16.0 so circular velocity at r = 4.0 around 1.0 M☉ is v = 2.0 sim-units = 29.78 km/s
 */

export type GravityPresetId = 'solar_system' | 'binary_stars' | 'slingshot' | 'black_hole';

export interface GravityPresetSpec {
  id: GravityPresetId;
  label: string;
  subtitle: string;
  defaultCentralMass: number;
}

export const GRAVITY_PRESETS: GravityPresetSpec[] = [
  {
    id: 'solar_system',
    label: 'Tata Surya',
    subtitle: 'Bintang pusat 1 M☉ dengan 4 planet berorbit Kepler',
    defaultCentralMass: 1.0,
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
    subtitle: 'Cakrawala peristiwa, piringan akresi & bintang orbit ekstrem',
    defaultCentralMass: 5.5,
  },
];

export type CelestialKind = 'star' | 'black_hole' | 'planet' | 'satellite';

export interface CelestialBody {
  id: string;
  name: string;
  kind: CelestialKind;
  /** Mass in Solar Masses (M☉) for stars/black holes, or effective mass for planets */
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
  isPrimaryCentral?: boolean;
  hasRings?: boolean;
  trail: Array<{ x: number; y: number; z: number }>;
  maxTrail: number;
  // Tracked extrema relative to primary center for Aphelion / Perihelion markers
  minDist: number;
  maxDist: number;
  perihelionPos: { x: number; z: number } | null;
  aphelionPos: { x: number; z: number } | null;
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

/** Simulation gravitational constant */
export const G_SIM = 16.0;
/** Distance conversion: 4.0 world units = 1.0 AU */
export const UNITS_PER_AU = 4.0;
/** Velocity conversion: 2.0 sim-units = 29.78 km/s (Earth orbital speed at 1 AU) */
export const SIM_VEL_TO_KMS = 14.89;
/** Softening length to avoid numerical singularity */
const SOFTENING_SQ = 0.085;

export function createGravityPreset(
  presetId: GravityPresetId,
  centralMassOverride?: number
): { bodies: CelestialBody[]; trackedId: string; centralMass: number } {
  const spec = GRAVITY_PRESETS.find((p) => p.id === presetId) ?? GRAVITY_PRESETS[0];
  const M = centralMassOverride ?? spec.defaultCentralMass;

  const makeBody = (
    partial: Omit<
      CelestialBody,
      'ax' | 'ay' | 'az' | 'trail' | 'minDist' | 'maxDist' | 'perihelionPos' | 'aphelionPos'
    >
  ): CelestialBody => ({
    ...partial,
    ax: 0,
    ay: 0,
    az: 0,
    trail: [{ x: partial.x, y: partial.y, z: partial.z }],
    minDist: Infinity,
    maxDist: 0,
    perihelionPos: null,
    aphelionPos: null,
  });

  if (presetId === 'solar_system') {
    const vCirc = (r: number) => Math.sqrt((G_SIM * M) / r);
    const bodies: CelestialBody[] = [
      makeBody({
        id: 'sun',
        name: 'Bintang Pusat',
        kind: 'star',
        mass: M,
        radius: 0.82,
        x: 0,
        y: 0,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        colorHex: '#FDE047',
        emissiveHex: '#F59E0B',
        isPrimaryCentral: true,
        maxTrail: 40,
      }),
      makeBody({
        id: 'mercury',
        name: 'Merkurius',
        kind: 'planet',
        mass: 0.0005,
        radius: 0.21,
        x: 2.25,
        y: 0.06,
        z: 0,
        vx: 0,
        vy: 0.14,
        vz: vCirc(2.25) * 1.07,
        colorHex: '#94A3B8',
        emissiveHex: '#64748B',
        maxTrail: 170,
      }),
      makeBody({
        id: 'earth',
        name: 'Bumi (Terra)',
        kind: 'planet',
        mass: 0.002,
        radius: 0.3,
        x: 4.1,
        y: 0,
        z: 0,
        vx: 0,
        vy: 0,
        vz: vCirc(4.1),
        colorHex: '#38BDF8',
        emissiveHex: '#0284C7',
        maxTrail: 240,
      }),
      makeBody({
        id: 'mars',
        name: 'Mars (Elips)',
        kind: 'planet',
        mass: 0.0012,
        radius: 0.25,
        x: -5.8,
        y: -0.1,
        z: 0,
        vx: 0,
        vy: 0.12,
        vz: -vCirc(5.8) * 0.87,
        colorHex: '#FB7185',
        emissiveHex: '#E11D48',
        maxTrail: 260,
      }),
      makeBody({
        id: 'saturn',
        name: 'Raksasa Cincin',
        kind: 'planet',
        mass: 0.025,
        radius: 0.44,
        x: 0,
        y: 0.14,
        z: -7.9,
        vx: vCirc(7.9) * 0.98,
        vy: -0.06,
        vz: 0,
        colorHex: '#FBBF24',
        emissiveHex: '#D97706',
        hasRings: true,
        maxTrail: 300,
      }),
    ];
    computeAccelerations(bodies);
    return { bodies, trackedId: 'earth', centralMass: M };
  }

  if (presetId === 'binary_stars') {
    const m1 = M;
    const m2 = M * 0.72;
    const sep = 3.8;
    const totalM = m1 + m2;
    const r1 = (sep * m2) / totalM;
    const r2 = (sep * m1) / totalM;
    const omega = Math.sqrt((G_SIM * totalM) / (sep * sep * sep));
    const vPlanet = Math.sqrt((G_SIM * totalM) / 7.8);

    const bodies: CelestialBody[] = [
      makeBody({
        id: 'star-alpha',
        name: 'Bintang Alpha',
        kind: 'star',
        mass: m1,
        radius: 0.76,
        x: -r1,
        y: 0,
        z: 0,
        vx: 0,
        vy: 0,
        vz: -omega * r1,
        colorHex: '#60A5FA',
        emissiveHex: '#2563EB',
        isPrimaryCentral: true,
        maxTrail: 180,
      }),
      makeBody({
        id: 'star-beta',
        name: 'Bintang Beta',
        kind: 'star',
        mass: m2,
        radius: 0.64,
        x: r2,
        y: 0,
        z: 0,
        vx: 0,
        vy: 0,
        vz: omega * r2,
        colorHex: '#FBBF24',
        emissiveHex: '#EA580C',
        maxTrail: 180,
      }),
      makeBody({
        id: 'circumbinary-1',
        name: 'Planet Sirkumbiner',
        kind: 'planet',
        mass: 0.002,
        radius: 0.3,
        x: 7.8,
        y: 0.12,
        z: 0,
        vx: 0,
        vy: 0.12,
        vz: vPlanet * 0.96,
        colorHex: '#34D399',
        emissiveHex: '#059669',
        maxTrail: 320,
      }),
    ];
    computeAccelerations(bodies);
    return { bodies, trackedId: 'circumbinary-1', centralMass: M };
  }

  if (presetId === 'slingshot') {
    const vGiant = Math.sqrt((G_SIM * M) / 5.4);
    const bodies: CelestialBody[] = [
      makeBody({
        id: 'sun-sling',
        name: 'Bintang Pusat',
        kind: 'star',
        mass: M,
        radius: 0.78,
        x: 0,
        y: 0,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        colorHex: '#FDE047',
        emissiveHex: '#F59E0B',
        isPrimaryCentral: true,
        maxTrail: 30,
      }),
      makeBody({
        id: 'jupiter-assist',
        name: 'Jupiter (Ketapel)',
        kind: 'planet',
        mass: M * 0.24,
        radius: 0.52,
        x: 5.4,
        y: 0,
        z: -1.4,
        vx: vGiant * 0.25,
        vy: 0,
        vz: vGiant * 0.96,
        colorHex: '#F59E0B',
        emissiveHex: '#B45309',
        hasRings: true,
        maxTrail: 240,
      }),
      makeBody({
        id: 'voyager-probe',
        name: 'Wahana Voyager',
        kind: 'satellite',
        mass: 0.00001,
        radius: 0.2,
        x: 1.9,
        y: 0.05,
        z: -5.6,
        vx: 1.38 * Math.sqrt(M),
        vy: 0,
        vz: 2.38 * Math.sqrt(M),
        colorHex: '#22D3EE',
        emissiveHex: '#06B6D4',
        maxTrail: 340,
      }),
    ];
    computeAccelerations(bodies);
    return { bodies, trackedId: 'voyager-probe', centralMass: M };
  }

  // 'black_hole' — Supermassive Black Hole + Accretion Disk + Relativistic S-Stars
  const vCircBh = (r: number) => Math.sqrt((G_SIM * M) / r);
  const bodies: CelestialBody[] = [
    makeBody({
      id: 'sagittarius-a',
      name: 'Lubang Hitam (Sgr A*)',
      kind: 'black_hole',
      mass: M,
      radius: 0.92,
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
      mass: 0.004,
      radius: 0.27,
      x: 6.4,
      y: 0.2,
      z: 0,
      vx: 0,
      vy: 0.25,
      vz: vCircBh(6.4) * 0.68, // Highly eccentric swoop close to event horizon
      colorHex: '#38BDF8',
      emissiveHex: '#0EA5E9',
      maxTrail: 320,
    }),
    makeBody({
      id: 'pulsar-outer',
      name: 'Pulsar Orbit',
      kind: 'planet',
      mass: 0.003,
      radius: 0.25,
      x: -7.8,
      y: -0.18,
      z: 1.4,
      vx: -0.35,
      vy: -0.16,
      vz: -vCircBh(7.9) * 0.94,
      colorHex: '#C084FC',
      emissiveHex: '#9333EA',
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
    { color: '#38BDF8', emissive: '#0284C7' },
    { color: '#34D399', emissive: '#059669' },
    { color: '#F472B6', emissive: '#DB2777' },
    { color: '#A78BFA', emissive: '#7C3AED' },
    { color: '#FBBF24', emissive: '#D97706' },
  ];
  const pick = palette[index % palette.length];
  return {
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
    ax: 0,
    ay: 0,
    az: 0,
    colorHex: pick.color,
    emissiveHex: pick.emissive,
    trail: [{ x, y: 0, z }],
    maxTrail: 280,
    minDist: Infinity,
    maxDist: 0,
    perihelionPos: null,
    aphelionPos: null,
  };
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
      const dx = bj.x - bi.x;
      const dy = bj.y - bi.y;
      const dz = bj.z - bi.z;
      const distSq = dx * dx + dy * dy + dz * dz + SOFTENING_SQ;
      const invDist = 1 / Math.sqrt(distSq);
      const invDist3 = invDist / distSq;

      const fOnI = G_SIM * bj.mass * invDist3;
      const fOnJ = G_SIM * bi.mass * invDist3;

      bi.ax += dx * fOnI;
      bi.ay += dy * fOnI;
      bi.az += dz * fOnI;

      bj.ax -= dx * fOnJ;
      bj.ay -= dy * fOnJ;
      bj.az -= dz * fOnJ;
    }
  }
}

/**
 * Advance N-body system using symplectic Velocity-Verlet substeps.
 * Returns surviving bodies (merges satellites absorbed inside a Black Hole event horizon).
 */
export function stepGravitySystem(
  bodies: CelestialBody[],
  dt: number,
  substeps = 5
): CelestialBody[] {
  const clampedDt = Math.min(0.04, Math.max(0.001, dt));
  const h = clampedDt / substeps;

  // Keep primary central star anchored cleanly for solar/slingshot/black_hole modes,
  // while letting binary stars mutually orbit freely.
  const starCount = bodies.filter((b) => b.kind === 'star' || b.kind === 'black_hole').length;
  const anchorPrimary = starCount === 1;

  for (let s = 0; s < substeps; s++) {
    // 1. Half-step velocity & full-step position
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
    }

    // 2. Recompute accelerations at new positions
    computeAccelerations(bodies);

    // 3. Complete second half-step velocity
    for (let i = 0; i < bodies.length; i++) {
      const b = bodies[i];
      if (anchorPrimary && b.isPrimaryCentral) continue;
      b.vx += 0.5 * b.ax * h;
      b.vy += 0.5 * b.ay * h;
      b.vz += 0.5 * b.az * h;
    }
  }

  // Update trails, perihelion/aphelion extrema, and check event-horizon capture
  const primary =
    bodies.find((b) => b.isPrimaryCentral) ??
    bodies.find((b) => b.kind === 'black_hole' || b.kind === 'star') ??
    bodies[0];

  const surviving: CelestialBody[] = [];
  for (let i = 0; i < bodies.length; i++) {
    const b = bodies[i];
    if (primary && b.id !== primary.id) {
      const r = Math.hypot(b.x - primary.x, b.y - primary.y, b.z - primary.z);
      // Black hole event horizon capture check
      if (primary.kind === 'black_hole' && r < primary.radius * 0.92 && b.kind !== 'star') {
        continue;
      }
      if (r < b.minDist) {
        b.minDist = r;
        b.perihelionPos = { x: b.x, z: b.z };
      }
      if (r > b.maxDist && r < 24) {
        b.maxDist = r;
        b.aphelionPos = { x: b.x, z: b.z };
      }
    }

    const last = b.trail[b.trail.length - 1];
    if (!last || Math.hypot(b.x - last.x, b.y - last.y, b.z - last.z) > 0.08) {
      b.trail.push({ x: b.x, y: b.y, z: b.z });
      if (b.trail.length > b.maxTrail) {
        b.trail.shift();
      }
    }
    surviving.push(b);
  }

  return surviving;
}

/**
 * Real-time gravitational spacetime fabric depression Y(x, z) for the 3D wireframe grid.
 * Returns a negative vertical displacement curving smoothly beneath massive stars/black holes.
 */
export function computeSpacetimeDepression(
  x: number,
  z: number,
  bodies: CelestialBody[]
): number {
  let yDip = 0;
  for (let i = 0; i < bodies.length; i++) {
    const b = bodies[i];
    const dx = x - b.x;
    const dz = z - b.z;
    const r2 = dx * dx + dz * dz;
    if (b.kind === 'black_hole') {
      // Deep funnel throat for Black Hole
      const well = (2.15 * Math.sqrt(Math.max(0.2, b.mass))) / Math.sqrt(r2 + 0.52);
      yDip -= Math.min(6.4, well);
    } else if (b.kind === 'star') {
      const well = (1.85 * Math.pow(Math.max(0.2, b.mass), 0.72)) / Math.sqrt(r2 + 1.05);
      yDip -= Math.min(4.6, well);
    } else {
      // Subtle localized dimple beneath planets/gas giants
      const planetWeight = Math.max(0.06, Math.min(0.85, b.mass * 14 + 0.08));
      yDip -= planetWeight / Math.sqrt(r2 + 0.45);
    }
  }
  return Math.max(-6.8, yDip);
}

/**
 * Compute live orbital mechanics telemetry for the tracked body relative to the central mass.
 */
export function computeGravityTelemetry(
  bodies: CelestialBody[],
  trackedId: string | null
): GravityTelemetry {
  const primaries = bodies.filter((b) => b.kind === 'star' || b.kind === 'black_hole');
  const totalCentralMass = primaries.reduce((acc, b) => acc + b.mass, 0) || 1.0;

  // Barycenter of central star(s)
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

  const tracked =
    bodies.find((b) => b.id === trackedId && b.kind !== 'black_hole') ??
    bodies.find((b) => b.kind === 'planet' || b.kind === 'satellite') ??
    bodies[0];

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
      bodyCount: bodies.length,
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

  // Specific angular momentum h = r x v
  const hx = ry * vz - rz * vy;
  const hy = rz * vx - rx * vz;
  const hz = rx * vy - ry * vx;

  // Laplace-Runge-Lenz eccentricity vector e = (v x h) / mu - r_hat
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

  // Specific energies in MJ/kg (since 1 (km/s)^2 = 1 MJ/kg!)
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
    bodyCount: bodies.length,
  };
}
