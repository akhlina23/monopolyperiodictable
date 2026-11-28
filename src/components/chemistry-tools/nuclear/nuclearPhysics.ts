export interface FusionIgnitionEval {
  canFuse: boolean;
  effectiveThresholdMK: number;
  confinementFactor: number; // 0..1
  energyYieldMeV: number;
  massDefectU: number;
  statusLabelId: string;
  reasonId: string;
}

export function evaluateFusionIgnition(
  plasmaTempMK: number,
  magneticFieldT: number
): FusionIgnitionEval {
  const temp = Math.max(10, Math.min(250, plasmaTempMK));
  const field = Math.max(1, Math.min(14, magneticFieldT));
  const confinementFactor = Math.max(0.15, Math.min(1, (field - 1) / 13));
  // Stronger Tesla magnetic confinement lowers the effective temperature threshold slightly
  const effectiveThresholdMK = Math.round(Math.max(85, 132 - (field - 2) * 3.8));
  const canFuse = temp >= effectiveThresholdMK && field >= 4.0;

  if (canFuse) {
    return {
      canFuse: true,
      effectiveThresholdMK,
      confinementFactor,
      energyYieldMeV: 17.6,
      massDefectU: 0.01888,
      statusLabelId: 'Kondisi Fusi Tercapai',
      reasonId: `Energi kinetik plasma (${temp} Juta K) dan kurungan magnet ${field.toFixed(
        1
      )} T cukup untuk menembus tolakan Coulomb sehingga ²₁H + ³₁H bergabung menjadi ⁴₂He + ¹₀n + 17,6 MeV.`,
    };
  }

  if (field < 4.0) {
    return {
      canFuse: false,
      effectiveThresholdMK,
      confinementFactor,
      energyYieldMeV: 0,
      massDefectU: 0.01888,
      statusLabelId: 'Kurungan Magnet Lemah',
      reasonId: `Medan magnet ${field.toFixed(
        1
      )} T terlalu lemah (< 4,0 T) untuk memampatkan plasma; inti Deuterium & Tritium menyebar sebelum sempat bertumbukan.`,
    };
  }

  return {
    canFuse: false,
    effectiveThresholdMK,
    confinementFactor,
    energyYieldMeV: 0,
    massDefectU: 0.01888,
    statusLabelId: 'Tolakan Coulomb Dominan',
    reasonId: `Suhu ${temp} Juta K masih di bawah ambang fusi (${effectiveThresholdMK} Juta K pada ${field.toFixed(
      1
    )} T); muatan positif kedua inti saling tolak-menolak sebelum mencapai gaya nuklir kuat.`,
  };
}

/* -------------------------------------------------------------------------- */
/* PLTN REACTOR PHYSICS                                                       */
/* -------------------------------------------------------------------------- */
export type ReactorStatus = 'OFFLINE' | 'STABLE' | 'WARNING' | 'MELTDOWN';

export interface ReactorPhysicsState {
  isRunning: boolean;
  coreTempC: number;
  powerOutputMW: number;
  coolantFlow: number; // 0..100
  controlRodDepth: number; // 0 (fully raised / max fission) .. 100 (fully lowered / shutdown)
  serverCrashed: boolean;
  generatorOffline: boolean;
  status: ReactorStatus;
}

export function computeReactorStatus(
  isRunning: boolean,
  coreTempC: number,
  serverCrashed: boolean,
  generatorOffline: boolean
): ReactorStatus {
  if (coreTempC >= 1200) return 'MELTDOWN';
  if (!isRunning) return 'OFFLINE';
  if (coreTempC >= 820 || serverCrashed || generatorOffline) return 'WARNING';
  return 'STABLE';
}

export function stepReactorPhysics(
  state: ReactorPhysicsState,
  dtSec: number,
  jitterSeed = 0
): ReactorPhysicsState {
  if (state.status === 'MELTDOWN') {
    return state;
  }

  const dt = Math.max(0.02, Math.min(0.5, dtSec));
  let nextRodDepth = state.controlRodDepth;
  let nextCoolantFlow = state.coolantFlow;

  // Erratic automatic drift while Server Driver is crashed!
  if (state.isRunning && state.serverCrashed) {
    const wave = Math.sin(jitterSeed * 3.7) * 5.5 + Math.cos(jitterSeed * 6.1) * 3.5;
    // Biased toward raising rods (lower depth) and reducing cooling so meltdown threatens!
    nextRodDepth = Math.max(0, Math.min(100, nextRodDepth - 8.5 * dt + wave * dt));
    nextCoolantFlow = Math.max(0, Math.min(100, nextCoolantFlow - 9.0 * dt - wave * dt));
  }

  // Fission activity: 0% depth = 100% fission, 100% depth = 0% fission
  const fissionFraction = state.isRunning ? Math.max(0, (100 - nextRodDepth) / 100) : 0;

  // Generator offline severely degrades coolant pump efficiency (max 35% effective)
  const effectiveCoolant = state.generatorOffline
    ? nextCoolantFlow * 0.35
    : nextCoolantFlow;

  // Heating from fission vs. cooling from primary loop + ambient loss
  const heatRateCPerSec = fissionFraction * 92 + (state.serverCrashed && state.isRunning ? 22 : 0);
  const coolRateCPerSec = (effectiveCoolant / 100) * 68 + 6;
  const ambientTempC = 32;

  let nextTempC = state.coreTempC + (heatRateCPerSec - coolRateCPerSec) * dt;
  if (!state.isRunning) {
    // Passive + active cooldown toward ambient when offline/SCRAM
    const passiveCool = (18 + (effectiveCoolant / 100) * 45) * dt;
    nextTempC = Math.max(ambientTempC, state.coreTempC - passiveCool);
  } else {
    nextTempC = Math.max(120, nextTempC);
  }

  // Electrical Power Output (MW): peaks ~1200 MW at healthy fission & online generator
  const thermalFactor = Math.max(0, Math.min(1.25, (nextTempC - 160) / 520));
  const rawPowerMW = state.isRunning ? fissionFraction * thermalFactor * 1180 : 0;
  const nextPowerMW = state.generatorOffline ? Math.round(rawPowerMW * 0.14) : Math.round(rawPowerMW);

  const nextStatus = computeReactorStatus(
    state.isRunning,
    nextTempC,
    state.serverCrashed,
    state.generatorOffline
  );

  return {
    ...state,
    coreTempC: Math.round(nextTempC * 10) / 10,
    powerOutputMW: Math.max(0, nextPowerMW),
    coolantFlow: Math.round(nextCoolantFlow * 10) / 10,
    controlRodDepth: Math.round(nextRodDepth * 10) / 10,
    status: nextStatus,
  };
}

/* -------------------------------------------------------------------------- */
/* CIRCULAR 360° SERVER SKILL-CHECK MINIGAME                                  */
/* -------------------------------------------------------------------------- */
export type SkillCheckZone = 'yellow' | 'green' | 'gray';

export interface SkillCheckArcLayout {
  greenStartDeg: number; // 0..360
  greenSpanDeg: number; // e.g., 96°
  yellowStartDeg: number; // centered inside green
  yellowSpanDeg: number; // narrow sweet spot e.g., 20°
}

export interface SkillCheckState {
  hits: number;
  fails: number;
  maxHits: number;
  maxFails: number;
  status: 'active' | 'won' | 'failed_cooldown';
}

export function normalizeDeg(deg: number): number {
  const m = deg % 360;
  return m < 0 ? m + 360 : m;
}

export function isAngleInArc(angleDeg: number, startDeg: number, spanDeg: number): boolean {
  const a = normalizeDeg(angleDeg);
  const s = normalizeDeg(startDeg);
  const diff = normalizeDeg(a - s);
  return diff >= 0 && diff <= spanDeg;
}

export function createRandomSkillCheckLayout(seed?: number): SkillCheckArcLayout {
  const r = seed !== undefined ? Math.abs(Math.sin(seed * 12.9898) * 43758.5453) % 1 : Math.random();
  const greenSpanDeg = 96;
  const yellowSpanDeg = 20;
  const greenStartDeg = Math.round(r * 360) % 360;
  const yellowStartDeg = normalizeDeg(greenStartDeg + (greenSpanDeg - yellowSpanDeg) / 2);
  return {
    greenStartDeg,
    greenSpanDeg,
    yellowStartDeg,
    yellowSpanDeg,
  };
}

export function evaluateCircularSkillCheckAngle(
  angleDeg: number,
  layout: SkillCheckArcLayout
): SkillCheckZone {
  if (isAngleInArc(angleDeg, layout.yellowStartDeg, layout.yellowSpanDeg)) {
    return 'yellow';
  }
  if (isAngleInArc(angleDeg, layout.greenStartDeg, layout.greenSpanDeg)) {
    return 'green';
  }
  return 'gray';
}

export function applySkillCheckResult(
  state: SkillCheckState,
  zone: SkillCheckZone
): SkillCheckState {
  if (state.status !== 'active') return state;

  if (zone === 'yellow') {
    return {
      ...state,
      hits: state.maxHits,
      status: 'won',
    };
  }
  if (zone === 'green') {
    const nextHits = state.hits + 1;
    return {
      ...state,
      hits: nextHits,
      status: nextHits >= state.maxHits ? 'won' : 'active',
    };
  }
  const nextFails = state.fails + 1;
  return {
    ...state,
    fails: nextFails,
    status: nextFails >= state.maxFails ? 'failed_cooldown' : 'active',
  };
}

/* -------------------------------------------------------------------------- */
/* 15-WIRE GENERATOR REPAIR MINIGAME                                          */
/* -------------------------------------------------------------------------- */
export interface WireTerminalSpec {
  id: number; // 1..15
  badge: string; // '01'..'15'
  colorHex: string;
  label: string;
}

export const WIRE_TERMINALS_15: WireTerminalSpec[] = [
  { id: 1, badge: '01', colorHex: '#EF4444', label: 'Merah' },
  { id: 2, badge: '02', colorHex: '#F97316', label: 'Jingga' },
  { id: 3, badge: '03', colorHex: '#FACC15', label: 'Kuning' },
  { id: 4, badge: '04', colorHex: '#84CC16', label: 'Limau' },
  { id: 5, badge: '05', colorHex: '#22C55E', label: 'Hijau' },
  { id: 6, badge: '06', colorHex: '#10B981', label: 'Zamrud' },
  { id: 7, badge: '07', colorHex: '#14B8A6', label: 'Teal' },
  { id: 8, badge: '08', colorHex: '#06B6D4', label: 'Sian' },
  { id: 9, badge: '09', colorHex: '#38BDF8', label: 'Biru Langit' },
  { id: 10, badge: '10', colorHex: '#3B82F6', label: 'Biru Kobalt' },
  { id: 11, badge: '11', colorHex: '#6366F1', label: 'Indigo' },
  { id: 12, badge: '12', colorHex: '#8B5CF6', label: 'Violet' },
  { id: 13, badge: '13', colorHex: '#D946EF', label: 'Fuchsia' },
  { id: 14, badge: '14', colorHex: '#EC4899', label: 'Magenta' },
  { id: 15, badge: '15', colorHex: '#F4F1EA', label: 'Perak' },
];

export function createShuffledRightTerminals(seed?: number): WireTerminalSpec[] {
  const arr = [...WIRE_TERMINALS_15];
  let s = seed !== undefined ? seed : Math.floor(Math.random() * 100000) + 1;
  const nextRand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(nextRand() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  // Guarantee at least one position differs from left order
  if (arr.every((item, idx) => item.id === idx + 1)) {
    const tmp = arr[0];
    arr[0] = arr[1];
    arr[1] = tmp;
  }
  return arr;
}
