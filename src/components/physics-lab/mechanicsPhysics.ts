/**
 * Mechanics, Ballistics & Chaos Theory Physics Engine:
 *  1. Planetary Ballistics with quadratic air drag (Bumi, Bulan, Mars, Jupiter)
 *  2. Simultaneous Multi-Arm Double Pendulum (Exact Lagrangian RK4 Chaos Solver)
 */

export type MechanicsSubMode = 'ballistics' | 'chaos';

export type PlanetGravityId = 'earth' | 'moon' | 'mars' | 'jupiter';

export interface PlanetGravityPreset {
  id: PlanetGravityId;
  name: string;
  gravityMs2: number;
  skyHex: string;
  groundHex: string;
  accentHex: string;
}

export const PLANET_GRAVITY_PRESETS: PlanetGravityPreset[] = [
  {
    id: 'earth',
    name: 'Bumi',
    gravityMs2: 9.81,
    skyHex: '#071326',
    groundHex: '#1E293B',
    accentHex: '#38BDF8',
  },
  {
    id: 'moon',
    name: 'Bulan',
    gravityMs2: 1.62,
    skyHex: '#05070E',
    groundHex: '#334155',
    accentHex: '#CBD5E1',
  },
  {
    id: 'mars',
    name: 'Mars',
    gravityMs2: 3.71,
    skyHex: '#180B0E',
    groundHex: '#451A03',
    accentHex: '#FB7185',
  },
  {
    id: 'jupiter',
    name: 'Jupiter',
    gravityMs2: 24.79,
    skyHex: '#140E08',
    groundHex: '#422006',
    accentHex: '#F59E0B',
  },
];

export interface BallisticPoint {
  t: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
}

export interface BallisticTrajectoryResult {
  points: BallisticPoint[];
  rangeMeters: number;
  maxHeightMeters: number;
  flightTimeSec: number;
  impactSpeedMs: number;
}

/**
 * Integrate projectile motion with quadratic air drag a = g - k * |v| * v using RK4.
 */
export function computeBallisticTrajectory(
  launchSpeedMs: number,
  launchAngleDeg: number,
  gravityMs2: number,
  dragCoeff: number, // 0 .. 0.025 (1/m)
  launchHeightM = 1.2
): BallisticTrajectoryResult {
  const rad = (launchAngleDeg * Math.PI) / 180;
  let x = 0;
  let y = launchHeightM;
  let vx = launchSpeedMs * Math.cos(rad);
  let vy = launchSpeedMs * Math.sin(rad);
  let t = 0;

  const dt = 0.02;
  const maxSteps = 2400; // up to 48s flight time for Moon high-speed arcs
  const points: BallisticPoint[] = [{ t, x, y, vx, vy }];
  let maxH = y;

  const deriv = (cvx: number, cvy: number) => {
    const speed = Math.hypot(cvx, cvy);
    return {
      ax: -dragCoeff * speed * cvx,
      ay: -gravityMs2 - dragCoeff * speed * cvy,
    };
  };

  for (let i = 0; i < maxSteps; i++) {
    const d1 = deriv(vx, vy);
    const d2 = deriv(vx + 0.5 * d1.ax * dt, vy + 0.5 * d1.ay * dt);
    const d3 = deriv(vx + 0.5 * d2.ax * dt, vy + 0.5 * d2.ay * dt);
    const d4 = deriv(vx + d3.ax * dt, vy + d3.ay * dt);

    const nextVx = vx + ((d1.ax + 2 * d2.ax + 2 * d3.ax + d4.ax) / 6) * dt;
    const nextVy = vy + ((d1.ay + 2 * d2.ay + 2 * d3.ay + d4.ay) / 6) * dt;
    const nextX = x + ((vx + nextVx) * 0.5) * dt;
    const nextY = y + ((vy + nextVy) * 0.5) * dt;
    const nextT = t + dt;

    if (nextY <= 0 && vy < 0) {
      // Exact linear interpolation to ground impact y = 0
      const frac = Math.max(0, Math.min(1, y / Math.max(1e-6, y - nextY)));
      const hitX = x + (nextX - x) * frac;
      const hitT = t + dt * frac;
      const hitVx = vx + (nextVx - vx) * frac;
      const hitVy = vy + (nextVy - vy) * frac;
      points.push({ t: hitT, x: hitX, y: 0, vx: hitVx, vy: hitVy });
      return {
        points,
        rangeMeters: hitX,
        maxHeightMeters: maxH,
        flightTimeSec: hitT,
        impactSpeedMs: Math.hypot(hitVx, hitVy),
      };
    }

    x = nextX;
    y = nextY;
    vx = nextVx;
    vy = nextVy;
    t = nextT;
    if (y > maxH) maxH = y;
    points.push({ t, x, y, vx, vy });
  }

  return {
    points,
    rangeMeters: x,
    maxHeightMeters: maxH,
    flightTimeSec: t,
    impactSpeedMs: Math.hypot(vx, vy),
  };
}

// ---------------------------------------------------------------------------
// DOUBLE PENDULUM (CHAOS THEORY) — EXACT LAGRANGIAN RK4 SOLVER
// ---------------------------------------------------------------------------

export interface DoublePendulumArm {
  id: string;
  label: string;
  colorHex: string;
  theta1: number; // rad (0 = straight down)
  theta2: number; // rad
  omega1: number; // rad/s
  omega2: number; // rad/s
  l1: number;
  l2: number;
  m1: number;
  m2: number;
  trail: Array<{ x: number; y: number }>;
  maxTrail: number;
}

export function createChaosPendulumSet(
  count: 2 | 3,
  initialAngleDeg = 128,
  offsetDeg = 0.35
): DoublePendulumArm[] {
  const palette = [
    { id: 'pend-1', label: 'Pendulum A', colorHex: '#38BDF8' },
    { id: 'pend-2', label: 'Pendulum B (+Δθ)', colorHex: '#F59E0B' },
    { id: 'pend-3', label: 'Pendulum C (+2Δθ)', colorHex: '#EC4899' },
  ];
  const baseRad = (initialAngleDeg * Math.PI) / 180;
  const deltaRad = (offsetDeg * Math.PI) / 180;

  return palette.slice(0, count).map((spec, idx) => ({
    ...spec,
    theta1: baseRad + idx * deltaRad,
    theta2: baseRad + 0.15 + idx * deltaRad * 0.8,
    omega1: 0,
    omega2: 0,
    l1: 1.55,
    l2: 1.45,
    m1: 1.0,
    m2: 1.0,
    trail: [],
    maxTrail: 260,
  }));
}

function pendulumDerivs(
  t1: number,
  t2: number,
  w1: number,
  w2: number,
  l1: number,
  l2: number,
  m1: number,
  m2: number,
  g: number
): { dt1: number; dt2: number; dw1: number; dw2: number } {
  const delta = t1 - t2;
  const sinD = Math.sin(delta);
  const cosD = Math.cos(delta);
  const denomBase = 2 * m1 + m2 - m2 * Math.cos(2 * delta);

  const dw1 =
    (-g * (2 * m1 + m2) * Math.sin(t1) -
      m2 * g * Math.sin(t1 - 2 * t2) -
      2 * sinD * m2 * (w2 * w2 * l2 + w1 * w1 * l1 * cosD)) /
    (l1 * denomBase);

  const dw2 =
    (2 *
      sinD *
      (w1 * w1 * l1 * (m1 + m2) +
        g * (m1 + m2) * Math.cos(t1) +
        w2 * w2 * l2 * m2 * cosD)) /
    (l2 * denomBase);

  return { dt1: w1, dt2: w2, dw1, dw2 };
}

export function getDoublePendulumPositions(arm: DoublePendulumArm): {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
} {
  const x1 = arm.l1 * Math.sin(arm.theta1);
  const y1 = -arm.l1 * Math.cos(arm.theta1);
  const x2 = x1 + arm.l2 * Math.sin(arm.theta2);
  const y2 = y1 - arm.l2 * Math.cos(arm.theta2);
  return { x1, y1, x2, y2 };
}

/**
 * Advance a DoublePendulumArm in-place using 4th-order Runge-Kutta substeps.
 */
export function stepDoublePendulumArm(
  arm: DoublePendulumArm,
  dt: number,
  gravityMs2 = 9.81,
  substeps = 4
): void {
  const h = Math.min(0.035, dt) / substeps;
  for (let s = 0; s < substeps; s++) {
    const { theta1: t1, theta2: t2, omega1: w1, omega2: w2, l1, l2, m1, m2 } = arm;
    const k1 = pendulumDerivs(t1, t2, w1, w2, l1, l2, m1, m2, gravityMs2);
    const k2 = pendulumDerivs(
      t1 + 0.5 * h * k1.dt1,
      t2 + 0.5 * h * k1.dt2,
      w1 + 0.5 * h * k1.dw1,
      w2 + 0.5 * h * k1.dw2,
      l1,
      l2,
      m1,
      m2,
      gravityMs2
    );
    const k3 = pendulumDerivs(
      t1 + 0.5 * h * k2.dt1,
      t2 + 0.5 * h * k2.dt2,
      w1 + 0.5 * h * k2.dw1,
      w2 + 0.5 * h * k2.dw2,
      l1,
      l2,
      m1,
      m2,
      gravityMs2
    );
    const k4 = pendulumDerivs(
      t1 + h * k3.dt1,
      t2 + h * k3.dt2,
      w1 + h * k3.dw1,
      w2 + h * k3.dw2,
      l1,
      l2,
      m1,
      m2,
      gravityMs2
    );

    arm.theta1 += (h / 6) * (k1.dt1 + 2 * k2.dt1 + 2 * k3.dt1 + k4.dt1);
    arm.theta2 += (h / 6) * (k1.dt2 + 2 * k2.dt2 + 2 * k3.dt2 + k4.dt2);
    arm.omega1 += (h / 6) * (k1.dw1 + 2 * k2.dw1 + 2 * k3.dw1 + k4.dw1);
    arm.omega2 += (h / 6) * (k1.dw2 + 2 * k2.dw2 + 2 * k3.dw2 + k4.dw2);
  }

  const pos = getDoublePendulumPositions(arm);
  arm.trail.push({ x: pos.x2, y: pos.y2 });
  if (arm.trail.length > arm.maxTrail) {
    arm.trail.shift();
  }
}

export function computeChaosDivergenceDeg(arms: DoublePendulumArm[]): number {
  if (arms.length < 2) return 0;
  const a = arms[0];
  const b = arms[1];
  const diff = Math.abs(a.theta2 - b.theta2);
  const wrapped = Math.min(diff % (Math.PI * 2), Math.PI * 2 - (diff % (Math.PI * 2)));
  return (wrapped * 180) / Math.PI;
}
