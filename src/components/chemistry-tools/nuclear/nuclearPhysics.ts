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
  // Threshold: ≥ 100 Juta K and ≥ 4.0 T
  const effectiveThresholdMK = 100;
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
/* ESCALATING & UNSTABLE TOKAMAK FUSION PLASMA PHYSICS                        */
/* -------------------------------------------------------------------------- */
export interface FusionPlasmaState {
  isIgnited: boolean;
  quenched: boolean;
  fusionCount: number;
  fusionAccumulator: number; // fractional reactions waiting to increment fusionCount
  plasmaDensity: number; // 0.2 .. 1.0
  fusionPowerMW: number; // 0 .. ~1400 MW
  instabilityPct: number; // 0 .. 100 %
  requiredFieldT: number; // Tesla needed to stabilize current plasma pressure
  wallSparkIntensity: number; // 0 .. 1
}

export const INITIAL_FUSION_PLASMA_STATE: FusionPlasmaState = {
  isIgnited: false,
  quenched: false,
  fusionCount: 0,
  fusionAccumulator: 0,
  plasmaDensity: 0.22,
  fusionPowerMW: 0,
  instabilityPct: 0,
  requiredFieldT: 4.5,
  wallSparkIntensity: 0,
};

export function computeRequiredMagneticFieldT(
  plasmaTempMK: number,
  plasmaDensity: number
): number {
  const tempNorm = Math.max(0, (plasmaTempMK - 85) / 165);
  const req = 3.8 + tempNorm * 6.2 + Math.max(0, Math.min(1, plasmaDensity)) * 3.1;
  return Math.round(Math.max(4.0, Math.min(13.6, req)) * 10) / 10;
}

export function stepFusionPlasma(
  state: FusionPlasmaState,
  plasmaTempMK: number,
  magneticFieldT: number,
  dtSec: number
): { next: FusionPlasmaState; newFusions: number; justQuenched: boolean } {
  const dt = Math.max(0.016, Math.min(0.5, dtSec));
  const temp = Math.max(10, Math.min(250, plasmaTempMK));
  const field = Math.max(1, Math.min(14, magneticFieldT));

  if (!state.isIgnited) {
    const req = computeRequiredMagneticFieldT(temp, 0.22);
    const nextInstability = Math.max(0, state.instabilityPct - 28 * dt);
    const nextDensity = Math.max(0.22, state.plasmaDensity - 0.35 * dt);
    const nextPower = Math.max(0, state.fusionPowerMW - 320 * dt);
    const nextSparks = Math.max(0, state.wallSparkIntensity - 1.6 * dt);
    return {
      next: {
        ...state,
        plasmaDensity: Math.round(nextDensity * 1000) / 1000,
        fusionPowerMW: Math.round(nextPower),
        instabilityPct: Math.round(nextInstability * 10) / 10,
        requiredFieldT: req,
        wallSparkIntensity: Math.round(nextSparks * 100) / 100,
      },
      newFusions: 0,
      justQuenched: false,
    };
  }

  // Ignited escalating fusion chain
  const tempFactor = Math.max(0.2, temp / 120);
  // Escalate plasma density & chain reaction rate over time when above ignition threshold
  const belowIgnitionTemp = temp < 100;
  const nextDensity = belowIgnitionTemp
    ? Math.max(0.22, state.plasmaDensity - 0.22 * dt)
    : Math.min(1.0, state.plasmaDensity + 0.085 * tempFactor * dt);

  const requiredFieldT = computeRequiredMagneticFieldT(temp, nextDensity);
  const fieldDeficit = Math.max(0, requiredFieldT - field);

  // Continuous escalating D-T fusion rate (1.2 .. 9.5 reactions/sec)
  const reactionRatePerSec = belowIgnitionTemp
    ? 0
    : (1.1 + nextDensity * 4.8) * Math.pow(temp / 100, 1.15);
  const totalAccum = state.fusionAccumulator + reactionRatePerSec * dt;
  const newFusions = Math.floor(totalAccum);
  const nextAccum = totalAccum - newFusions;
  const nextFusionCount = state.fusionCount + newFusions;

  // Live thermal fusion power (MW) climbs with plasma density & temperature
  const targetPowerMW = belowIgnitionTemp
    ? 0
    : (140 + nextDensity * 640) * Math.pow(temp / 110, 1.12);
  const nextPowerMW = state.fusionPowerMW + (targetPowerMW - state.fusionPowerMW) * Math.min(1, dt * 2.8);

  // Authentic MHD tokamak instability:
  // Climbs rapidly when magnetic field < requiredFieldT, or drifts upward slightly at extreme heat/density
  const baseTurbulence = Math.min(
    46,
    8 + nextDensity * 22 + Math.max(0, temp - 150) * 0.16
  );

  let nextInstability = state.instabilityPct;
  if (field < 4.0) {
    // Magnetic bottle failure: immediate severe destabilization
    nextInstability += (34 + (4.0 - field) * 14) * dt;
  } else if (fieldDeficit > 0.1) {
    // Insufficient Tesla for current plasma heat & density
    nextInstability += (fieldDeficit * 8.2 + nextDensity * 5.2) * dt;
  } else {
    // Sufficient Tesla actively suppresses & stabilizes the plasma toward ambient MHD ripple
    const stabilizationMargin = Math.max(0.6, field - requiredFieldT + 0.8);
    const diff = baseTurbulence - nextInstability;
    nextInstability += diff * Math.min(1, dt * (0.9 + stabilizationMargin * 0.45));
  }

  // If plasma cooled below 100M K, it fades out gracefully instead of quenching unless magnet failed
  if (belowIgnitionTemp && nextDensity <= 0.24 && field >= 4.0) {
    return {
      next: {
        ...state,
        isIgnited: false,
        quenched: false,
        fusionCount: nextFusionCount,
        fusionAccumulator: 0,
        plasmaDensity: 0.22,
        fusionPowerMW: 0,
        instabilityPct: Math.max(0, Math.round(nextInstability * 10) / 10),
        requiredFieldT,
        wallSparkIntensity: 0,
      },
      newFusions,
      justQuenched: false,
    };
  }

  // Plasma Disruption / Quench if instability reaches 100%
  if (nextInstability >= 100) {
    return {
      next: {
        ...state,
        isIgnited: false,
        quenched: true,
        fusionCount: nextFusionCount,
        fusionAccumulator: 0,
        plasmaDensity: 0.22,
        fusionPowerMW: 0,
        instabilityPct: 100,
        requiredFieldT,
        wallSparkIntensity: 1,
      },
      newFusions,
      justQuenched: true,
    };
  }

  const clampedInstability = Math.max(0, Math.min(100, nextInstability));
  const wallSparkIntensity =
    clampedInstability > 52 ? Math.min(1, (clampedInstability - 52) / 48) : 0;

  return {
    next: {
      isIgnited: true,
      quenched: false,
      fusionCount: nextFusionCount,
      fusionAccumulator: nextAccum,
      plasmaDensity: Math.round(nextDensity * 1000) / 1000,
      fusionPowerMW: Math.round(nextPowerMW),
      instabilityPct: Math.round(clampedInstability * 10) / 10,
      requiredFieldT,
      wallSparkIntensity: Math.round(wallSparkIntensity * 100) / 100,
    },
    newFusions,
    justQuenched: false,
  };
}

/* -------------------------------------------------------------------------- */
/* PLTN REACTOR PHYSICS (WITH COOLANT BOILING & EVAPORATION)                  */
/* -------------------------------------------------------------------------- */
export type ReactorStatus = 'OFFLINE' | 'STABLE' | 'WARNING' | 'MELTDOWN';

export const COOLANT_BOILING_POINT_C = 220;

export interface ReactorPhysicsState {
  isRunning: boolean;
  coreTempC: number;
  coolantTempC: number; // °C — climbs rapidly when core > 300°C or coolant flow low; boils >= 220°C
  coolantLevel: number; // 0..100 % — drops as boiling coolant evaporates; refills when cooled
  isBoiling: boolean;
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
  generatorOffline: boolean,
  coolantLevel = 100,
  isBoiling = false
): ReactorStatus {
  if (coreTempC >= 1200) return 'MELTDOWN';
  if (!isRunning) return 'OFFLINE';
  if (
    coreTempC >= 820 ||
    serverCrashed ||
    generatorOffline ||
    coolantLevel < 65 ||
    (isBoiling && coreTempC >= 520)
  ) {
    return 'WARNING';
  }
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
  const prevCoolantTempC = state.coolantTempC ?? 32;
  const prevCoolantLevel = state.coolantLevel ?? 100;

  // Erratic automatic drift while Server Driver is crashed
  if (state.isRunning && state.serverCrashed) {
    const wave = Math.sin(jitterSeed * 3.7) * 5.5 + Math.cos(jitterSeed * 6.1) * 3.5;
    nextRodDepth = Math.max(0, Math.min(100, nextRodDepth - 8.5 * dt + wave * dt));
    nextCoolantFlow = Math.max(0, Math.min(100, nextCoolantFlow - 9.0 * dt - wave * dt));
  }

  // Fission activity: 0% depth = 100% fission, 100% depth = 0% fission
  const fissionFraction = state.isRunning ? Math.max(0, (100 - nextRodDepth) / 100) : 0;

  // Generator offline severely degrades coolant pump efficiency (max 35% effective)
  const pumpEffectiveFlow = state.generatorOffline
    ? nextCoolantFlow * 0.35
    : nextCoolantFlow;

  // Coolant water temperature dynamics:
  // When core > 300°C or pumpEffectiveFlow is low, coolant heats rapidly toward boiling (>= 220°C)
  const ambientTempC = 32;
  const lowFlowPenalty = Math.max(0, (55 - pumpEffectiveFlow) / 55);
  const coreAbove300 = Math.max(0, state.coreTempC - 300);
  const targetCoolantTemp = state.isRunning
    ? Math.min(
        340,
        92 +
          Math.min(125, state.coreTempC * 0.28) +
          coreAbove300 * 0.36 +
          lowFlowPenalty * 140 -
          (pumpEffectiveFlow / 100) * 78
      )
    : Math.max(ambientTempC, state.coreTempC * 0.45);

  const coolantThermalRate = targetCoolantTemp > prevCoolantTempC ? 1.45 : 1.05;
  const nextCoolantTempC = Math.max(
    ambientTempC,
    prevCoolantTempC + (targetCoolantTemp - prevCoolantTempC) * Math.min(1, dt * coolantThermalRate)
  );

  // Boiling & Evaporation mechanics:
  const isBoiling = nextCoolantTempC >= COOLANT_BOILING_POINT_C && prevCoolantLevel > 0;
  let nextCoolantLevel = prevCoolantLevel;
  if (nextCoolantTempC >= COOLANT_BOILING_POINT_C) {
    // Boiling off water faster the hotter the coolant & core are (~4-9%/sec giving realistic reaction window)
    const boilExcess = nextCoolantTempC - COOLANT_BOILING_POINT_C;
    const evapRatePerSec = 2.2 + boilExcess * 0.055 + (coreAbove300 > 250 ? 1.4 : 0);
    // Makeup pump tries to refill if flow is strong
    const makeupRatePerSec = (pumpEffectiveFlow / 100) * 3.6;
    nextCoolantLevel = Math.max(0, Math.min(100, prevCoolantLevel - (evapRatePerSec - makeupRatePerSec) * dt));
  } else {
    // Refill vessel when coolant cools back below boiling threshold
    const refillRatePerSec = 2.5 + (pumpEffectiveFlow / 100) * 11.5;
    nextCoolantLevel = Math.min(100, prevCoolantLevel + refillRatePerSec * dt);
  }

  // Lower water level severely reduces cooling efficiency, accelerating core overheating!
  const waterLevelEfficiency = 0.12 + 0.88 * (nextCoolantLevel / 100);
  const effectiveCoolant = pumpEffectiveFlow * waterLevelEfficiency;

  // Heating from fission vs. cooling from water-immersed primary loop + ambient loss
  const dryCorePenalty = nextCoolantLevel < 35 ? (35 - nextCoolantLevel) * 0.95 : 0;
  const heatRateCPerSec =
    fissionFraction * 92 +
    (state.serverCrashed && state.isRunning ? 22 : 0) +
    (state.isRunning ? dryCorePenalty : 0);
  const coolRateCPerSec = (effectiveCoolant / 100) * 70 + 6;

  let nextTempC = state.coreTempC + (heatRateCPerSec - coolRateCPerSec) * dt;
  if (!state.isRunning) {
    const passiveCool = (18 + (effectiveCoolant / 100) * 45) * dt;
    nextTempC = Math.max(ambientTempC, state.coreTempC - passiveCool);
  } else {
    nextTempC = Math.max(120, nextTempC);
  }

  // Electrical Power Output (MW): requires fission + thermal steam + water in vessel
  const thermalFactor = Math.max(0, Math.min(1.25, (nextTempC - 150) / 500));
  const steamWaterFactor = 0.25 + 0.75 * (nextCoolantLevel / 100);
  const rawPowerMW = state.isRunning ? fissionFraction * thermalFactor * steamWaterFactor * 1180 : 0;
  const nextPowerMW = state.generatorOffline ? Math.round(rawPowerMW * 0.14) : Math.round(rawPowerMW);

  const nextStatus = computeReactorStatus(
    state.isRunning,
    nextTempC,
    state.serverCrashed,
    state.generatorOffline,
    nextCoolantLevel,
    isBoiling
  );

  return {
    ...state,
    coreTempC: Math.round(nextTempC * 10) / 10,
    coolantTempC: Math.round(nextCoolantTempC * 10) / 10,
    coolantLevel: Math.round(nextCoolantLevel * 10) / 10,
    isBoiling,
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
/* 7-WIRE GENERATOR REPAIR MINIGAME (01–07 HIGH-CONTRAST PAIRS)               */
/* -------------------------------------------------------------------------- */
export interface WireTerminalSpec {
  id: number; // 1..7
  badge: string; // '01'..'07'
  colorHex: string;
  label: string;
}

export const WIRE_TERMINALS_7: WireTerminalSpec[] = [
  { id: 1, badge: '01', colorHex: '#EF4444', label: 'Merah' },
  { id: 2, badge: '02', colorHex: '#3B82F6', label: 'Biru' },
  { id: 3, badge: '03', colorHex: '#FACC15', label: 'Kuning' },
  { id: 4, badge: '04', colorHex: '#22C55E', label: 'Hijau' },
  { id: 5, badge: '05', colorHex: '#A855F7', label: 'Ungu' },
  { id: 6, badge: '06', colorHex: '#F97316', label: 'Jingga' },
  { id: 7, badge: '07', colorHex: '#06B6D4', label: 'Sian' },
];

export function createShuffledRightTerminals(seed?: number): WireTerminalSpec[] {
  const arr = [...WIRE_TERMINALS_7];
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
