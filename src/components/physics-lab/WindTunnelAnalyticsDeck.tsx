import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  FlaskConical,
  Gauge,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import {
  CARBON_FIBER_UI_STYLE,
  WindTunnelMaterialId,
  getWindTunnelMaterialSpec,
} from './windTunnelMaterials';

export interface LiveAeroTelemetry {
  windSpeedMs: number;
  ambientTempC: number;
  cd: number;
  cl: number;
  dragForceN: number;
  liftForceN: number;
  reynolds: number;
  frontalAreaM2: number;
  characteristicLengthM: number;
  pitchDeg: number;
  yawDeg?: number;
  rollDeg?: number;
  isGroundVehicle: boolean;
  groundEffectIntensity?: number;
  modelLabel: string;
  mode: '2d' | '3d';
}

export interface WindTunnelAnalyticsDeckProps {
  telemetry: LiveAeroTelemetry;
  materialId: WindTunnelMaterialId;
  altitudeM: number;
  onAltitudeChange: (altM: number) => void;
  onWindSpeedChange: (speedMs: number) => void;
  onAmbientTempChange: (tempC: number) => void;
}

type ChartTabId = 'cp' | 'forces' | 'profile' | 'polar' | 'cl_alpha';

const CHART_TABS: Array<{ id: ChartTabId; label: string; sub: string }> = [
  { id: 'cp', label: 'Cp', sub: 'Distribusi Tekanan' },
  { id: 'forces', label: 'Forces', sub: 'Fd & Fl vs Kecepatan' },
  { id: 'profile', label: 'Profile', sub: 'Boundary Layer u(y)' },
  { id: 'polar', label: 'Polar', sub: 'Drag Polar Cl–Cd' },
  { id: 'cl_alpha', label: 'Cl–α', sub: 'Lift & Stall Curve' },
];

export interface IsaAtmosphereState {
  altitudeM: number;
  tempC: number;
  tempK: number;
  pressurePa: number;
  densityKgM3: number;
  muPaS: number;
  nuM2S: number;
  speedOfSoundMs: number;
  reRatioVsSeaLevel: number;
}

export function computeIsaAtmosphere(
  altitudeM: number,
  overrideTempC: number | null
): IsaAtmosphereState {
  const h = Math.max(0, Math.min(12000, altitudeM));
  const T0 = 288.15; // 15 °C sea level
  const L = 0.0065; // K/m troposphere lapse rate
  const p0 = 101325;
  const g = 9.80665;
  const R = 287.058;

  const isaTempK = h <= 11000 ? T0 - L * h : 216.65;
  const pressurePa =
    h <= 11000
      ? p0 * Math.pow(isaTempK / T0, g / (R * L))
      : 22632.1 * Math.exp((-g * (h - 11000)) / (R * 216.65));

  const tempK =
    overrideTempC !== null ? Math.max(190, overrideTempC + 273.15) : isaTempK;
  const tempC = tempK - 273.15;
  const densityKgM3 = pressurePa / (R * tempK);

  // Sutherland dynamic viscosity for air
  const muRef = 1.716e-5;
  const Tref = 273.15;
  const S = 110.4;
  const muPaS = muRef * Math.pow(tempK / Tref, 1.5) * ((Tref + S) / (tempK + S));
  const nuM2S = muPaS / Math.max(1e-4, densityKgM3);
  const speedOfSoundMs = Math.sqrt(1.4 * R * tempK);

  const nuSL = 1.4607e-5;
  const reRatioVsSeaLevel = nuSL / Math.max(1e-8, nuM2S);

  return {
    altitudeM: h,
    tempC,
    tempK,
    pressurePa,
    densityKgM3,
    muPaS,
    nuM2S,
    speedOfSoundMs,
    reRatioVsSeaLevel,
  };
}

function formatSci(val: number): string {
  if (!Number.isFinite(val) || Math.abs(val) < 1e-9) return '0';
  const exp = Math.floor(Math.log10(Math.abs(val)));
  const mant = val / Math.pow(10, exp);
  const superscriptMap: Record<string, string> = {
    '-': '⁻',
    '0': '⁰',
    '1': '¹',
    '2': '²',
    '3': '³',
    '4': '⁴',
    '5': '⁵',
    '6': '⁶',
    '7': '⁷',
    '8': '⁸',
    '9': '⁹',
  };
  const expStr = String(exp)
    .split('')
    .map((ch) => superscriptMap[ch] ?? ch)
    .join('');
  return `${mant.toFixed(2)}×10${expStr}`;
}

export const WindTunnelAnalyticsDeck: React.FC<WindTunnelAnalyticsDeckProps> = ({
  telemetry,
  materialId,
  altitudeM,
  onAltitudeChange,
  onWindSpeedChange,
  onAmbientTempChange,
}) => {
  const [activeTab, setActiveTab] = useState<ChartTabId>('cp');
  const [labSetupOpen, setLabSetupOpen] = useState<boolean>(false);
  const [useIsaTemp, setUseIsaTemp] = useState<boolean>(false);
  const [sectionWidthM, setSectionWidthM] = useState<number>(6.0);
  const [sectionHeightM, setSectionHeightM] = useState<number>(4.2);
  const [applyBlockageCorrection, setApplyBlockageCorrection] = useState<boolean>(false);
  const [targetReInput, setTargetReInput] = useState<string>('5e6');
  const [matchReNotice, setMatchReNotice] = useState<string | null>(null);
  const [hoverNormX, setHoverNormX] = useState<number | null>(null);

  const materialSpec = useMemo(() => getWindTunnelMaterialSpec(materialId), [materialId]);

  const atm = useMemo(
    () => computeIsaAtmosphere(altitudeM, useIsaTemp ? null : telemetry.ambientTempC),
    [altitudeM, useIsaTemp, telemetry.ambientTempC]
  );

  // Test-section blockage (Maskell solid + wake blockage)
  const testSectionAreaM2 = Math.max(0.25, sectionWidthM * sectionHeightM);
  const blockageRatio = telemetry.frontalAreaM2 / testSectionAreaM2;
  const blockagePct = blockageRatio * 100;
  const epsSolid = 0.25 * blockageRatio;
  const epsWake = 0.25 * blockageRatio * Math.max(0.08, telemetry.cd);
  const epsTotal = Math.min(0.45, epsSolid + epsWake);
  const blockageFactor = applyBlockageCorrection ? 1 / Math.pow(1 + epsTotal, 2) : 1.0;

  // Derived real-time physics adjusted for ISA altitude, surface material roughness & blockage
  const effectiveV = telemetry.windSpeedMs;
  const effectiveQ = 0.5 * atm.densityKgM3 * effectiveV * effectiveV;
  const effectiveCd = Math.max(
    0.03,
    telemetry.cd * materialSpec.skinFrictionFactor * blockageFactor
  );
  const effectiveCl = telemetry.cl * blockageFactor;
  const effectiveFd = effectiveQ * telemetry.frontalAreaM2 * effectiveCd;
  const effectiveFl = effectiveQ * telemetry.frontalAreaM2 * effectiveCl;
  const effectiveRe =
    (atm.densityKgM3 * effectiveV * Math.max(0.2, telemetry.characteristicLengthM)) /
    Math.max(1e-7, atm.muPaS);
  const mach = effectiveV / Math.max(1, atm.speedOfSoundMs);
  const ldRatio = effectiveCd > 0.005 ? effectiveCl / effectiveCd : 0;

  // -------------------------------------------------------------------------
  // CHART DATA GENERATORS (Pure, Finite-Safe, Zero NaN/Infinity)
  // -------------------------------------------------------------------------

  // 1. Pressure Distribution Cp(x/L) — Upper & Lower/Underbody surface
  const cpData = useMemo(() => {
    const N = 48;
    const upper: Array<{ x: number; cp: number }> = [];
    const lower: Array<{ x: number; cp: number }> = [];
    const aoaRad = (telemetry.pitchDeg * Math.PI) / 180;
    const ge = telemetry.isGroundVehicle ? telemetry.groundEffectIntensity ?? 0.55 : 0;
    const clMag = effectiveCl;

    for (let i = 0; i <= N; i++) {
      const s = i / N; // 0 (nose) -> 1 (tail)
      const noseStag = Math.exp(-s * 14.5) * 1.04;
      const shoulderPeak =
        -Math.sin(Math.pow(s, 0.72) * Math.PI) * (0.68 + Math.max(0, clMag) * 0.42 + Math.abs(aoaRad) * 0.9);
      const wakeRecov = s > 0.78 ? -0.18 * effectiveCd * ((s - 0.78) / 0.22) : 0;

      // Upper surface pressure
      let cpUp = noseStag + shoulderPeak + wakeRecov;
      if (telemetry.isGroundVehicle && clMag < -0.3) {
        // High-downforce race cars push air over front/rear wings -> slightly higher upper Cp near nose & rear wing
        cpUp += 0.28 * Math.exp(-Math.pow((s - 0.88) / 0.1, 2)) * Math.min(1.5, Math.abs(clMag) * 0.5);
      }

      // Lower / Underbody surface pressure
      let cpLow: number;
      if (telemetry.isGroundVehicle) {
        // Venturi underbody suction trough (deep negative Cp under floor throat s = 0.25..0.72)
        const venturiTrough =
          -(0.42 + ge * 1.45 + Math.max(0, -clMag) * 0.28) *
          Math.exp(-Math.pow((s - 0.48) / 0.28, 2));
        const diffuserRecovery = 0.24 * Math.exp(-Math.pow((s - 0.92) / 0.14, 2));
        cpLow = noseStag * 0.82 + venturiTrough + diffuserRecovery + wakeRecov * 0.6;
      } else {
        // Aerospace airfoil/fuselage lower surface compression when positive AoA/Cl
        const lowerPush =
          Math.sin(Math.pow(s, 0.85) * Math.PI) *
          (0.22 + clMag * 0.35 + Math.sin(aoaRad) * 1.1 - 0.25);
        cpLow = noseStag * 0.95 + lowerPush + wakeRecov * 0.7;
      }

      upper.push({ x: s, cp: Math.max(-2.95, Math.min(1.35, cpUp)) });
      lower.push({ x: s, cp: Math.max(-2.95, Math.min(1.35, cpLow)) });
    }
    return { upper, lower };
  }, [
    telemetry.pitchDeg,
    telemetry.isGroundVehicle,
    telemetry.groundEffectIntensity,
    effectiveCl,
    effectiveCd,
  ]);

  // 2. Forces vs Wind Speed (0 .. 120 m/s)
  const forcesData = useMemo(() => {
    const vMax = 120;
    const pts: Array<{ v: number; fd: number; flAbs: number }> = [];
    let maxForce = 100;
    for (let v = 0; v <= vMax; v += 4) {
      const q = 0.5 * atm.densityKgM3 * v * v;
      const fd = q * telemetry.frontalAreaM2 * effectiveCd;
      const flAbs = Math.abs(q * telemetry.frontalAreaM2 * effectiveCl);
      if (fd > maxForce) maxForce = fd;
      if (flAbs > maxForce) maxForce = flAbs;
      pts.push({ v, fd, flAbs });
    }
    return { pts, vMax, maxForce: maxForce * 1.1 };
  }, [atm.densityKgM3, telemetry.frontalAreaM2, effectiveCd, effectiveCl]);

  // 3. Boundary Layer Velocity Profile u(y)/Uinf vs y/delta
  const profileData = useMemo(() => {
    const N = 32;
    const laminar: Array<{ u: number; y: number }> = [];
    const turbulent: Array<{ u: number; y: number }> = [];
    const actual: Array<{ u: number; y: number }> = [];
    // Transition blend from Re and surface sand-grain roughness ks
    const roughnessPenalty = Math.min(0.45, (materialSpec.roughnessUm / 10) * 0.22);
    const reLog = Math.log10(Math.max(1e3, effectiveRe));
    const turbBlend = Math.max(0, Math.min(1, (reLog - 4.7) / 1.4 + roughnessPenalty));
    const expN = 1 / (7 - roughnessPenalty * 3.5);

    for (let i = 0; i <= N; i++) {
      const y = i / N; // 0 (wall) -> 1 (edge of boundary layer delta)
      const uLam = Math.min(1, 2 * y - y * y); // Pohlhausen parabolic Blasius approx
      const uTurb = Math.pow(y, expN); // Turbulent power-law profile
      const uAct = uLam * (1 - turbBlend) + uTurb * turbBlend;
      laminar.push({ u: uLam, y });
      turbulent.push({ u: uTurb, y });
      actual.push({ u: uAct, y });
    }
    return { laminar, turbulent, actual, turbBlend };
  }, [effectiveRe, materialSpec.roughnessUm]);

  // 4. Drag Polar (Cl vs Cd) + Max L/D point
  const polarData = useMemo(() => {
    const cd0 = Math.max(0.035, effectiveCd * 0.52);
    const kInd = telemetry.isGroundVehicle ? 0.085 : 0.055;
    const pts: Array<{ cd: number; cl: number; alpha: number }> = [];
    let maxCd = Math.max(1.0, effectiveCd * 1.45);
    let minCl = Math.min(-0.6, effectiveCl - 0.5);
    let maxCl = Math.max(1.5, effectiveCl + 0.5);
    let bestLdPt = { cd: cd0, cl: 0, ld: 0 };

    for (let a = -12; a <= 22; a += 1) {
      const stalled = a > 15;
      const clBase = telemetry.isGroundVehicle
        ? effectiveCl + (a - telemetry.pitchDeg) * 0.065
        : 0.1 + a * 0.095;
      const clVal = stalled
        ? clBase - (a - 15) * 0.14
        : clBase;
      const cdVal =
        cd0 +
        kInd * clVal * clVal +
        (stalled ? Math.pow(a - 15, 1.55) * 0.042 : 0);

      if (cdVal > maxCd) maxCd = cdVal;
      if (clVal < minCl) minCl = clVal;
      if (clVal > maxCl) maxCl = clVal;

      const absLd = Math.abs(clVal) / Math.max(0.02, cdVal);
      if (!stalled && absLd > bestLdPt.ld) {
        bestLdPt = { cd: cdVal, cl: clVal, ld: absLd };
      }
      pts.push({ cd: cdVal, cl: clVal, alpha: a });
    }
    return { pts, maxCd: maxCd * 1.08, minCl, maxCl, bestLdPt, cd0 };
  }, [effectiveCd, effectiveCl, telemetry.isGroundVehicle, telemetry.pitchDeg]);

  // 5. Lift Curve Cl vs Angle of Attack alpha (-16° .. +24°)
  const clAlphaData = useMemo(() => {
    const pts: Array<{ alpha: number; cl: number; cd: number }> = [];
    const stallAngle = telemetry.isGroundVehicle ? 16 : 15;
    let minCl = Math.min(-1.0, effectiveCl - 0.4);
    let maxCl = Math.max(1.6, effectiveCl + 0.4);

    for (let a = -16; a <= 24; a += 1) {
      const linearCl = telemetry.isGroundVehicle
        ? effectiveCl + (a - telemetry.pitchDeg) * 0.072
        : 0.12 + a * 0.098;
      let clVal = linearCl;
      if (a > stallAngle) {
        const over = a - stallAngle;
        clVal = linearCl - over * 0.185 - Math.pow(over, 1.35) * 0.02;
      } else if (a < -12) {
        clVal = linearCl + (-12 - a) * 0.11;
      }
      const cdVal =
        Math.max(0.04, effectiveCd * 0.6) +
        0.055 * clVal * clVal +
        (a > stallAngle ? Math.pow(a - stallAngle, 1.5) * 0.038 : 0);
      if (clVal < minCl) minCl = clVal;
      if (clVal > maxCl) maxCl = clVal;
      pts.push({ alpha: a, cl: clVal, cd: cdVal });
    }
    return { pts, stallAngle, minCl: minCl - 0.15, maxCl: maxCl + 0.15 };
  }, [effectiveCl, effectiveCd, telemetry.isGroundVehicle, telemetry.pitchDeg]);

  const handleMatchReynolds = () => {
    const parsed = Number(targetReInput.trim());
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setMatchReNotice('Masukkan angka Reynolds valid, mis. 2e5 atau 5e6.');
      return;
    }
    const L = Math.max(0.2, telemetry.characteristicLengthM);
    const solvedV = (parsed * atm.muPaS) / (atm.densityKgM3 * L);
    const clampedV = Math.max(5, Math.min(100, Math.round(solvedV)));
    onWindSpeedChange(clampedV);
    if (solvedV > 100 || solvedV < 5) {
      setMatchReNotice(
        `Solusi teoritis V = ${solvedV.toFixed(1)} m/s — diterapkan pada batas terowongan ${clampedV} m/s.`
      );
    } else {
      setMatchReNotice(
        `Match Re ${formatSci(parsed)} → V = ${solvedV.toFixed(1)} m/s diterapkan.`
      );
    }
  };

  // Shared SVG Geometry constants (generous padding so NO axis label ever clips)
  const W = 580;
  const H = 228;
  const padL = 56;
  const padR = 26;
  const padT = 24;
  const padB = 38;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const handleSvgPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0) return;
    const svgX = ((e.clientX - rect.left) / rect.width) * W;
    const norm = (svgX - padL) / plotW;
    if (norm >= 0 && norm <= 1) {
      setHoverNormX(norm);
    } else {
      setHoverNormX(null);
    }
  };

  return (
    <div className="space-y-3">
      {/* Top Carbon-Fiber Telemetry KPI Ribbon */}
      <div
        className="rounded-xl border border-slate-500/30 bg-[#080D1A]/95 p-2.5 shadow-[0_6px_24px_rgba(2,6,23,0.45)]"
        style={CARBON_FIBER_UI_STYLE}
      >
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2 font-mono tabular-nums">
          <div className="rounded-lg bg-slate-950/85 border border-white/10 px-2.5 py-1.5">
            <div className="text-[10px] text-[#94A3B8]">Kecepatan (V)</div>
            <div className="text-xs font-bold text-[#38BDF8]">
              {effectiveV.toFixed(1)} <span className="text-[10px] font-normal text-[#94A3B8]">m/s</span>
            </div>
          </div>
          <div className="rounded-lg bg-slate-950/85 border border-white/10 px-2.5 py-1.5">
            <div className="text-[10px] text-[#94A3B8]">Reynolds (Re)</div>
            <div className="text-xs font-bold text-[#FDE047]">{formatSci(effectiveRe)}</div>
          </div>
          <div className="rounded-lg bg-slate-950/85 border border-white/10 px-2.5 py-1.5">
            <div className="text-[10px] text-[#94A3B8]">Drag (C<sub>d</sub>)</div>
            <div className="text-xs font-bold text-[#FB7185]">{effectiveCd.toFixed(3)}</div>
          </div>
          <div className="rounded-lg bg-slate-950/85 border border-white/10 px-2.5 py-1.5">
            <div className="text-[10px] text-[#94A3B8]">Lift (C<sub>l</sub>)</div>
            <div
              className={`text-xs font-bold ${
                effectiveCl < -0.05 ? 'text-[#22C55E]' : 'text-[#60A5FA]'
              }`}
            >
              {effectiveCl > 0 ? `+${effectiveCl.toFixed(2)}` : effectiveCl.toFixed(2)}
            </div>
          </div>
          <div className="rounded-lg bg-slate-950/85 border border-white/10 px-2.5 py-1.5">
            <div className="text-[10px] text-[#94A3B8]">Gaya Hambat F<sub>d</sub></div>
            <div className="text-xs font-bold text-[#FDA4AF]">
              {Math.round(effectiveFd).toLocaleString('id-ID')} N
            </div>
          </div>
          <div className="rounded-lg bg-slate-950/85 border border-white/10 px-2.5 py-1.5">
            <div className="text-[10px] text-[#94A3B8]">
              {effectiveFl < -10 ? 'Downforce F' : 'Lift F'}
              <sub>l</sub>
            </div>
            <div
              className={`text-xs font-bold ${
                effectiveFl < -10 ? 'text-[#34D399]' : 'text-[#7DD3FC]'
              }`}
            >
              {effectiveFl > 0 ? `+${Math.round(effectiveFl).toLocaleString('id-ID')}` : Math.round(effectiveFl).toLocaleString('id-ID')} N
            </div>
          </div>
          <div className="rounded-lg bg-slate-950/85 border border-white/10 px-2.5 py-1.5">
            <div className="text-[10px] text-[#94A3B8]">Rasio L/D</div>
            <div className="text-xs font-bold text-[#E2E8F0]">
              {ldRatio > 0 ? `+${ldRatio.toFixed(2)}` : ldRatio.toFixed(2)}
            </div>
          </div>
          <div className="rounded-lg bg-slate-950/85 border border-white/10 px-2.5 py-1.5">
            <div className="text-[10px] text-[#94A3B8]">Mach · Material</div>
            <div className="text-xs font-bold text-[#C084FC] truncate">
              M {mach.toFixed(2)} · <span className="text-[#CBD5E1]">{materialSpec.shortLabel}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Main Analytics Grid: 5-Tab Live CFD Charts + Extended Readouts & Collapsible Lab Setup */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-3 items-start">
        {/* Left 7 Cols: 5-Tab Interactive SVG Charts */}
        <div
          className="xl:col-span-7 rounded-xl border border-slate-500/30 bg-[#070B16]/95 p-3 space-y-2.5"
          style={CARBON_FIBER_UI_STYLE}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2">
            <div className="flex flex-wrap items-center gap-1">
              {CHART_TABS.map((tab) => {
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(tab.id);
                      setHoverNormX(null);
                    }}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-mono font-semibold cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#2563EB] text-white shadow-[0_2px_10px_rgba(37,99,235,0.45)]'
                        : 'bg-slate-900/80 text-[#94A3B8] hover:text-white border border-white/10'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
            <div className="text-[11px] font-mono text-[#7DD3FC] truncate">
              {CHART_TABS.find((t) => t.id === activeTab)?.sub} · {telemetry.modelLabel}
            </div>
          </div>

          {/* Interactive SVG Chart Viewport */}
          <div className="relative rounded-lg bg-[#040710] border border-white/10 overflow-hidden">
            <svg
              viewBox={`0 0 ${W} ${H}`}
              className="w-full h-auto block select-none"
              onPointerMove={handleSvgPointerMove}
              onPointerLeave={() => setHoverNormX(null)}
            >
              {/* Plot frame & subtle horizontal/vertical grid */}
              {[0, 0.25, 0.5, 0.75, 1].map((f) => {
                const y = padT + f * plotH;
                const x = padL + f * plotW;
                return (
                  <g key={`grid-${f}`}>
                    <line
                      x1={padL}
                      y1={y}
                      x2={W - padR}
                      y2={y}
                      stroke="#1E293B"
                      strokeWidth="1"
                    />
                    <line
                      x1={x}
                      y1={padT}
                      x2={x}
                      y2={H - padB}
                      stroke="#1E293B"
                      strokeWidth="1"
                    />
                  </g>
                );
              })}

              {/* Axes border */}
              <line x1={padL} y1={padT} x2={padL} y2={H - padB} stroke="#64748B" strokeWidth="1.3" />
              <line
                x1={padL}
                y1={H - padB}
                x2={W - padR}
                y2={H - padB}
                stroke="#64748B"
                strokeWidth="1.3"
              />

              {/* TAB 1: PRESSURE DISTRIBUTION Cp (Inverted Y-axis: -3 top -> +2 bottom) */}
              {activeTab === 'cp' && (() => {
                const mapX = (s: number) => padL + s * plotW;
                const mapY = (cp: number) => padT + ((cp - -3) / (2 - -3)) * plotH;
                const upPath = cpData.upper
                  .map((p, i) => `${i === 0 ? 'M' : 'L'} ${mapX(p.x).toFixed(1)} ${mapY(p.cp).toFixed(1)}`)
                  .join(' ');
                const loPath = cpData.lower
                  .map((p, i) => `${i === 0 ? 'M' : 'L'} ${mapX(p.x).toFixed(1)} ${mapY(p.cp).toFixed(1)}`)
                  .join(' ');
                const zeroY = mapY(0);
                const hoverIdx =
                  hoverNormX !== null
                    ? Math.min(cpData.upper.length - 1, Math.max(0, Math.round(hoverNormX * (cpData.upper.length - 1))))
                    : null;

                return (
                  <g>
                    {/* Cp = 0 reference dashed line */}
                    <line
                      x1={padL}
                      y1={zeroY}
                      x2={W - padR}
                      y2={zeroY}
                      stroke="#475569"
                      strokeDasharray="4 4"
                      strokeWidth="1"
                    />
                    {/* Y axis ticks (-3, -2, -1, 0, +1, +2) */}
                    {[-3, -2, -1, 0, 1, 2].map((val) => (
                      <text
                        key={`y-${val}`}
                        x={padL - 8}
                        y={mapY(val) + 3.5}
                        textAnchor="end"
                        fill="#94A3B8"
                        fontSize="10"
                        fontFamily="monospace"
                      >
                        {val > 0 ? `+${val}` : val}
                      </text>
                    ))}
                    {/* X axis ticks */}
                    {[0, 0.25, 0.5, 0.75, 1].map((val) => (
                      <text
                        key={`x-${val}`}
                        x={mapX(val)}
                        y={H - padB + 15}
                        textAnchor="middle"
                        fill="#94A3B8"
                        fontSize="10"
                        fontFamily="monospace"
                      >
                        {val.toFixed(2)}
                      </text>
                    ))}

                    <path d={upPath} fill="none" stroke="#FB7185" strokeWidth="2.2" />
                    <path d={loPath} fill="none" stroke="#34D399" strokeWidth="2.2" />

                    {/* Axis titles */}
                    <text x="16" y={padT + plotH / 2} textAnchor="middle" fill="#7DD3FC" fontSize="10.5" fontFamily="monospace" transform={`rotate(-90, 16, ${padT + plotH / 2})`}>
                      Cp (Hisap ↑)
                    </text>
                    <text x={padL + plotW / 2} y={H - 8} textAnchor="middle" fill="#94A3B8" fontSize="10.5" fontFamily="monospace">
                      Posisi Aksial x / L (Hidung → Ekor)
                    </text>

                    {/* Legend top-right */}
                    <line x1={W - 188} y1={padT + 10} x2={W - 170} y2={padT + 10} stroke="#FB7185" strokeWidth="2.2" />
                    <text x={W - 165} y={padT + 13} fill="#FDA4AF" fontSize="9.5" fontFamily="monospace">
                      Permukaan Atas
                    </text>
                    <line x1={W - 188} y1={padT + 24} x2={W - 170} y2={padT + 24} stroke="#34D399" strokeWidth="2.2" />
                    <text x={W - 165} y={padT + 27} fill="#6EE7B7" fontSize="9.5" fontFamily="monospace">
                      {telemetry.isGroundVehicle ? 'Kolong / Venturi' : 'Permukaan Bawah'}
                    </text>

                    {hoverIdx !== null && (
                      <g>
                        <line
                          x1={mapX(cpData.upper[hoverIdx].x)}
                          y1={padT}
                          x2={mapX(cpData.upper[hoverIdx].x)}
                          y2={H - padB}
                          stroke="#38BDF8"
                          strokeDasharray="3 3"
                          strokeWidth="1"
                        />
                        <circle
                          cx={mapX(cpData.upper[hoverIdx].x)}
                          cy={mapY(cpData.upper[hoverIdx].cp)}
                          r="4"
                          fill="#FB7185"
                        />
                        <circle
                          cx={mapX(cpData.lower[hoverIdx].x)}
                          cy={mapY(cpData.lower[hoverIdx].cp)}
                          r="4"
                          fill="#34D399"
                        />
                        <rect
                          x={padL + 8}
                          y={padT + 6}
                          width="195"
                          height="34"
                          rx="5"
                          fill="#0B1324"
                          fillOpacity="0.92"
                          stroke="#38BDF8"
                          strokeOpacity="0.45"
                        />
                        <text x={padL + 16} y={padT + 20} fill="#E2E8F0" fontSize="9.5" fontFamily="monospace">
                          x/L = {cpData.upper[hoverIdx].x.toFixed(2)}
                        </text>
                        <text x={padL + 16} y={padT + 33} fill="#7DD3FC" fontSize="9.5" fontFamily="monospace">
                          Atas {cpData.upper[hoverIdx].cp.toFixed(2)} · Bawah {cpData.lower[hoverIdx].cp.toFixed(2)}
                        </text>
                      </g>
                    )}
                  </g>
                );
              })()}

              {/* TAB 2: FORCES vs WIND SPEED */}
              {activeTab === 'forces' && (() => {
                const mapX = (v: number) => padL + (v / forcesData.vMax) * plotW;
                const mapY = (f: number) => H - padB - (f / forcesData.maxForce) * plotH;
                const fdPath = forcesData.pts
                  .map((p, i) => `${i === 0 ? 'M' : 'L'} ${mapX(p.v).toFixed(1)} ${mapY(p.fd).toFixed(1)}`)
                  .join(' ');
                const flPath = forcesData.pts
                  .map((p, i) => `${i === 0 ? 'M' : 'L'} ${mapX(p.v).toFixed(1)} ${mapY(p.flAbs).toFixed(1)}`)
                  .join(' ');
                const curX = mapX(Math.min(forcesData.vMax, effectiveV));
                const curFdY = mapY(effectiveFd);
                const curFlY = mapY(Math.abs(effectiveFl));

                return (
                  <g>
                    {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
                      const fVal = forcesData.maxForce * frac;
                      return (
                        <text
                          key={`fy-${frac}`}
                          x={padL - 8}
                          y={mapY(fVal) + 3.5}
                          textAnchor="end"
                          fill="#94A3B8"
                          fontSize="9.5"
                          fontFamily="monospace"
                        >
                          {fVal >= 1000 ? `${(fVal / 1000).toFixed(1)}k` : Math.round(fVal)}
                        </text>
                      );
                    })}
                    {[0, 30, 60, 90, 120].map((v) => (
                      <text
                        key={`fx-${v}`}
                        x={mapX(v)}
                        y={H - padB + 15}
                        textAnchor="middle"
                        fill="#94A3B8"
                        fontSize="10"
                        fontFamily="monospace"
                      >
                        {v}
                      </text>
                    ))}

                    <path d={fdPath} fill="none" stroke="#FB7185" strokeWidth="2.3" />
                    <path d={flPath} fill="none" stroke="#38BDF8" strokeWidth="2.3" />

                    {/* Current Operating Wind Speed Vertical Marker */}
                    <line
                      x1={curX}
                      y1={padT}
                      x2={curX}
                      y2={H - padB}
                      stroke="#FACC15"
                      strokeDasharray="4 3"
                      strokeWidth="1.3"
                    />
                    <circle cx={curX} cy={curFdY} r="4.5" fill="#FB7185" stroke="#FFF" strokeWidth="1.2" />
                    <circle cx={curX} cy={curFlY} r="4.5" fill="#38BDF8" stroke="#FFF" strokeWidth="1.2" />

                    <text x="16" y={padT + plotH / 2} textAnchor="middle" fill="#7DD3FC" fontSize="10.5" fontFamily="monospace" transform={`rotate(-90, 16, ${padT + plotH / 2})`}>
                      Gaya (N)
                    </text>
                    <text x={padL + plotW / 2} y={H - 8} textAnchor="middle" fill="#94A3B8" fontSize="10.5" fontFamily="monospace">
                      Kecepatan Angin V (m/s) · Kurva Kuadratik ½ρV²AC
                    </text>

                    <rect x={padL + 8} y={padT + 6} width="196" height="44" rx="5" fill="#0B1324" fillOpacity="0.9" stroke="#334155" />
                    <text x={padL + 16} y={padT + 20} fill="#FDE047" fontSize="9.5" fontFamily="monospace">
                      V aktif = {effectiveV.toFixed(1)} m/s
                    </text>
                    <text x={padL + 16} y={padT + 33} fill="#FDA4AF" fontSize="9.5" fontFamily="monospace">
                      Fd = {Math.round(effectiveFd).toLocaleString('id-ID')} N
                    </text>
                    <text x={padL + 16} y={padT + 45} fill="#7DD3FC" fontSize="9.5" fontFamily="monospace">
                      |Fl| = {Math.round(Math.abs(effectiveFl)).toLocaleString('id-ID')} N
                    </text>
                  </g>
                );
              })()}

              {/* TAB 3: BOUNDARY LAYER VELOCITY PROFILE u(y)/Uinf */}
              {activeTab === 'profile' && (() => {
                const mapX = (uNorm: number) => padL + uNorm * plotW;
                const mapY = (yNorm: number) => H - padB - yNorm * plotH;
                const lamPath = profileData.laminar
                  .map((p, i) => `${i === 0 ? 'M' : 'L'} ${mapX(p.u).toFixed(1)} ${mapY(p.y).toFixed(1)}`)
                  .join(' ');
                const turbPath = profileData.turbulent
                  .map((p, i) => `${i === 0 ? 'M' : 'L'} ${mapX(p.u).toFixed(1)} ${mapY(p.y).toFixed(1)}`)
                  .join(' ');
                const actPath = profileData.actual
                  .map((p, i) => `${i === 0 ? 'M' : 'L'} ${mapX(p.u).toFixed(1)} ${mapY(p.y).toFixed(1)}`)
                  .join(' ');

                return (
                  <g>
                    {[0, 0.25, 0.5, 0.75, 1].map((v) => (
                      <g key={`p-${v}`}>
                        <text x={padL - 8} y={mapY(v) + 3.5} textAnchor="end" fill="#94A3B8" fontSize="10" fontFamily="monospace">
                          {v.toFixed(2)}
                        </text>
                        <text x={mapX(v)} y={H - padB + 15} textAnchor="middle" fill="#94A3B8" fontSize="10" fontFamily="monospace">
                          {v.toFixed(2)}
                        </text>
                      </g>
                    ))}

                    <path d={lamPath} fill="none" stroke="#22D3EE" strokeWidth="1.6" strokeDasharray="5 4" />
                    <path d={turbPath} fill="none" stroke="#FB923C" strokeWidth="1.6" strokeDasharray="5 4" />
                    <path d={actPath} fill="none" stroke="#34D399" strokeWidth="2.8" />

                    {/* Horizontal velocity arrows along active profile */}
                    {[0.15, 0.35, 0.6, 0.85].map((yFrac) => {
                      const idx = Math.round(yFrac * (profileData.actual.length - 1));
                      const pt = profileData.actual[idx];
                      return (
                        <line
                          key={`vec-${yFrac}`}
                          x1={padL}
                          y1={mapY(pt.y)}
                          x2={mapX(pt.u)}
                          y2={mapY(pt.y)}
                          stroke="#34D399"
                          strokeOpacity="0.45"
                          strokeWidth="1.6"
                        />
                      );
                    })}

                    <text x="16" y={padT + plotH / 2} textAnchor="middle" fill="#7DD3FC" fontSize="10.5" fontFamily="monospace" transform={`rotate(-90, 16, ${padT + plotH / 2})`}>
                      Tinggi y / δ
                    </text>
                    <text x={padL + plotW / 2} y={H - 8} textAnchor="middle" fill="#94A3B8" fontSize="10.5" fontFamily="monospace">
                      Kecepatan Relatif u(y) / U∞ · Kekasaran {materialSpec.shortLabel} (k_s = {materialSpec.roughnessUm} µm)
                    </text>

                    <rect x={padL + 10} y={padT + 8} width="228" height="46" rx="5" fill="#0B1324" fillOpacity="0.92" stroke="#334155" />
                    <text x={padL + 18} y={padT + 22} fill="#34D399" fontSize="9.5" fontFamily="monospace">
                      ─ Profil Aktif ({Math.round(profileData.turbBlend * 100)}% Turbulen)
                    </text>
                    <text x={padL + 18} y={padT + 35} fill="#22D3EE" fontSize="9" fontFamily="monospace">
                      -- Laminar Blasius · -- Turbulen 1/7
                    </text>
                    <text x={padL + 18} y={padT + 47} fill="#94A3B8" fontSize="9" fontFamily="monospace">
                      No-Slip di dinding y=0 → u=0
                    </text>
                  </g>
                );
              })()}

              {/* TAB 4: DRAG POLAR Cl vs Cd */}
              {activeTab === 'polar' && (() => {
                const clSpan = Math.max(0.5, polarData.maxCl - polarData.minCl);
                const mapX = (cdVal: number) => padL + (cdVal / polarData.maxCd) * plotW;
                const mapY = (clVal: number) =>
                  H - padB - ((clVal - polarData.minCl) / clSpan) * plotH;
                const curvePath = polarData.pts
                  .map((p, i) => `${i === 0 ? 'M' : 'L'} ${mapX(p.cd).toFixed(1)} ${mapY(p.cl).toFixed(1)}`)
                  .join(' ');
                const zeroClY = mapY(0);
                const bestX = mapX(polarData.bestLdPt.cd);
                const bestY = mapY(polarData.bestLdPt.cl);
                const curX = mapX(Math.min(polarData.maxCd, effectiveCd));
                const curY = mapY(Math.max(polarData.minCl, Math.min(polarData.maxCl, effectiveCl)));

                return (
                  <g>
                    {zeroClY >= padT && zeroClY <= H - padB && (
                      <line x1={padL} y1={zeroClY} x2={W - padR} y2={zeroClY} stroke="#475569" strokeDasharray="4 4" />
                    )}
                    {[0, 0.25, 0.5, 0.75, 1].map((f) => {
                      const cdTick = polarData.maxCd * f;
                      const clTick = polarData.minCl + clSpan * f;
                      return (
                        <g key={`pol-${f}`}>
                          <text x={mapX(cdTick)} y={H - padB + 15} textAnchor="middle" fill="#94A3B8" fontSize="9.5" fontFamily="monospace">
                            {cdTick.toFixed(2)}
                          </text>
                          <text x={padL - 8} y={mapY(clTick) + 3.5} textAnchor="end" fill="#94A3B8" fontSize="9.5" fontFamily="monospace">
                            {clTick.toFixed(1)}
                          </text>
                        </g>
                      );
                    })}

                    {/* Tangent from (Cd=0, Cl=0) to Max |L/D| */}
                    {zeroClY >= padT && zeroClY <= H - padB && (
                      <line
                        x1={mapX(0)}
                        y1={zeroClY}
                        x2={bestX}
                        y2={bestY}
                        stroke="#34D399"
                        strokeDasharray="4 3"
                        strokeWidth="1.3"
                      />
                    )}
                    <path d={curvePath} fill="none" stroke="#38BDF8" strokeWidth="2.4" />
                    <circle cx={bestX} cy={bestY} r="4" fill="#34D399" />
                    <circle cx={curX} cy={curY} r="5.5" fill="#FACC15" stroke="#0F172A" strokeWidth="1.5" />

                    <text x="16" y={padT + plotH / 2} textAnchor="middle" fill="#7DD3FC" fontSize="10.5" fontFamily="monospace" transform={`rotate(-90, 16, ${padT + plotH / 2})`}>
                      Koefisien Cl
                    </text>
                    <text x={padL + plotW / 2} y={H - 8} textAnchor="middle" fill="#94A3B8" fontSize="10.5" fontFamily="monospace">
                      Koefisien Drag Cd · Titik Kuning = Kondisi Aktif
                    </text>

                    <rect x={W - 216} y={padT + 8} width="184" height="36" rx="5" fill="#0B1324" fillOpacity="0.92" stroke="#334155" />
                    <text x={W - 208} y={padT + 22} fill="#FDE047" fontSize="9.5" fontFamily="monospace">
                      Aktif: Cd {effectiveCd.toFixed(3)} · Cl {effectiveCl.toFixed(2)}
                    </text>
                    <text x={W - 208} y={padT + 36} fill="#34D399" fontSize="9.5" fontFamily="monospace">
                      Puncak |L/D| ≈ {polarData.bestLdPt.ld.toFixed(2)}
                    </text>
                  </g>
                );
              })()}

              {/* TAB 5: Cl vs ANGLE OF ATTACK alpha */}
              {activeTab === 'cl_alpha' && (() => {
                const aMin = -16;
                const aMax = 24;
                const clSpan = Math.max(0.5, clAlphaData.maxCl - clAlphaData.minCl);
                const mapX = (a: number) => padL + ((a - aMin) / (aMax - aMin)) * plotW;
                const mapY = (clVal: number) =>
                  H - padB - ((clVal - clAlphaData.minCl) / clSpan) * plotH;
                const clPath = clAlphaData.pts
                  .map((p, i) => `${i === 0 ? 'M' : 'L'} ${mapX(p.alpha).toFixed(1)} ${mapY(p.cl).toFixed(1)}`)
                  .join(' ');
                const stallX = mapX(clAlphaData.stallAngle);
                const zeroY = mapY(0);
                const curA = Math.max(aMin, Math.min(aMax, telemetry.pitchDeg));
                const curPt =
                  clAlphaData.pts.find((p) => p.alpha === Math.round(curA)) ??
                  clAlphaData.pts[16];

                return (
                  <g>
                    {zeroY >= padT && zeroY <= H - padB && (
                      <line x1={padL} y1={zeroY} x2={W - padR} y2={zeroY} stroke="#475569" strokeDasharray="4 4" />
                    )}
                    {/* Stall Zone highlight */}
                    <rect
                      x={stallX}
                      y={padT}
                      width={W - padR - stallX}
                      height={plotH}
                      fill="#EF4444"
                      fillOpacity="0.1"
                    />
                    <line x1={stallX} y1={padT} x2={stallX} y2={H - padB} stroke="#FB7185" strokeDasharray="4 3" />

                    {[-16, -8, 0, 8, 16, 24].map((a) => (
                      <text key={`ax-${a}`} x={mapX(a)} y={H - padB + 15} textAnchor="middle" fill="#94A3B8" fontSize="9.5" fontFamily="monospace">
                        {a > 0 ? `+${a}°` : `${a}°`}
                      </text>
                    ))}
                    {[0, 0.25, 0.5, 0.75, 1].map((f) => {
                      const clTick = clAlphaData.minCl + clSpan * f;
                      return (
                        <text key={`ay-${f}`} x={padL - 8} y={mapY(clTick) + 3.5} textAnchor="end" fill="#94A3B8" fontSize="9.5" fontFamily="monospace">
                          {clTick.toFixed(1)}
                        </text>
                      );
                    })}

                    <path d={clPath} fill="none" stroke="#38BDF8" strokeWidth="2.5" />
                    <circle
                      cx={mapX(curPt.alpha)}
                      cy={mapY(curPt.cl)}
                      r="5.5"
                      fill="#FACC15"
                      stroke="#0F172A"
                      strokeWidth="1.5"
                    />

                    <text x={stallX + 6} y={padT + 16} fill="#FB7185" fontSize="9.5" fontWeight="700" fontFamily="monospace">
                      Zona Stall (&gt;{clAlphaData.stallAngle}°)
                    </text>
                    <text x="16" y={padT + plotH / 2} textAnchor="middle" fill="#7DD3FC" fontSize="10.5" fontFamily="monospace" transform={`rotate(-90, 16, ${padT + plotH / 2})`}>
                      Koefisien Cl
                    </text>
                    <text x={padL + plotW / 2} y={H - 8} textAnchor="middle" fill="#94A3B8" fontSize="10.5" fontFamily="monospace">
                      Sudut Serang / Pitch α (derajat) · Aktif α = {telemetry.pitchDeg.toFixed(0)}°
                    </text>
                  </g>
                );
              })()}
            </svg>
          </div>
        </div>

        {/* Right 5 Cols: Extended Readouts + Collapsible Lab Setup (ISA Atmosphere, Blockage & Match Re) */}
        <div className="xl:col-span-5 space-y-3">
          {/* Compact Instrument Readout Grid */}
          <div
            className="rounded-xl border border-slate-500/30 bg-[#070B16]/95 p-3 space-y-2.5"
            style={CARBON_FIBER_UI_STYLE}
          >
            <div className="flex items-center justify-between gap-2 text-xs font-display font-bold text-[#F4F1EA]">
              <span className="flex items-center gap-1.5">
                <Gauge className="w-3.5 h-3.5 text-[#38BDF8]" />
                <span>Instrumentasi Aliran &amp; Atmosfer</span>
              </span>
              <span className="text-[10.5px] font-mono text-[#94A3B8]">
                {altitudeM === 0 ? 'Sea Level' : `${altitudeM.toLocaleString('id-ID')} m`} · {atm.tempC.toFixed(1)} °C
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 font-mono tabular-nums">
              <div className="rounded-lg bg-slate-950/85 border border-white/10 p-2">
                <div className="text-[10px] text-[#94A3B8]">Tekanan Dinamis q</div>
                <div className="text-xs font-bold text-[#38BDF8]">
                  {effectiveQ.toFixed(1)} Pa
                </div>
                <div className="text-[10px] text-[#64748B]">{(effectiveQ / 1000).toFixed(2)} kPa</div>
              </div>
              <div className="rounded-lg bg-slate-950/85 border border-white/10 p-2">
                <div className="text-[10px] text-[#94A3B8]">Densitas Udara ρ</div>
                <div className="text-xs font-bold text-[#E2E8F0]">
                  {atm.densityKgM3.toFixed(3)} kg/m³
                </div>
                <div className="text-[10px] text-[#64748B]">p {(atm.pressurePa / 1000).toFixed(1)} kPa</div>
              </div>
              <div className="rounded-lg bg-slate-950/85 border border-white/10 p-2">
                <div className="text-[10px] text-[#94A3B8]">Blockage S/C</div>
                <div
                  className={`text-xs font-bold ${
                    blockagePct > 10 ? 'text-[#FB7185]' : 'text-[#34D399]'
                  }`}
                >
                  {blockagePct.toFixed(2)}%
                </div>
                <div className="text-[10px] text-[#64748B]">
                  {applyBlockageCorrection ? 'terkoreksi' : 'tanpa koreksi'}
                </div>
              </div>
              <div className="rounded-lg bg-slate-950/85 border border-white/10 p-2">
                <div className="text-[10px] text-[#94A3B8]">Viskositas ν</div>
                <div className="text-xs font-bold text-[#CBD5E1]">{formatSci(atm.nuM2S)}</div>
                <div className="text-[10px] text-[#64748B]">m²/s · a {atm.speedOfSoundMs.toFixed(0)} m/s</div>
              </div>
              <div className="rounded-lg bg-slate-950/85 border border-white/10 p-2">
                <div className="text-[10px] text-[#94A3B8]">Luas Frontal A</div>
                <div className="text-xs font-bold text-[#E2E8F0]">
                  {telemetry.frontalAreaM2.toFixed(2)} m²
                </div>
                <div className="text-[10px] text-[#64748B]">L = {telemetry.characteristicLengthM.toFixed(1)} m</div>
              </div>
              <div className="rounded-lg bg-slate-950/85 border border-white/10 p-2">
                <div className="text-[10px] text-[#94A3B8]">Faktor Gesek Kulit</div>
                <div className="text-xs font-bold text-[#FDE047]">
                  ×{materialSpec.skinFrictionFactor.toFixed(2)}
                </div>
                <div className="text-[10px] text-[#64748B] truncate">k_s {materialSpec.roughnessUm} µm</div>
              </div>
            </div>

            {/* Collapsible Lab Setup Button */}
            <button
              type="button"
              onClick={() => setLabSetupOpen((v) => !v)}
              className="w-full flex items-center justify-between gap-2 rounded-lg bg-slate-900/90 hover:bg-slate-800/90 border border-white/12 px-3 py-2 text-xs font-semibold text-[#E2E8F0] cursor-pointer transition-colors"
            >
              <span className="flex items-center gap-2">
                <FlaskConical className="w-3.5 h-3.5 text-[#38BDF8]" />
                <span>Lab Setup · Kondisi Atmosfer ISA, Blockage &amp; Match Re</span>
              </span>
              {labSetupOpen ? (
                <ChevronUp className="w-4 h-4 text-[#94A3B8]" />
              ) : (
                <ChevronDown className="w-4 h-4 text-[#94A3B8]" />
              )}
            </button>

            {labSetupOpen && (
              <div className="rounded-xl bg-slate-950/90 border border-cyan-400/25 p-3 space-y-3 text-xs">
                {/* Tunnel Conditions: Altitude & Temperature */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-[11px] font-mono text-[#7DD3FC]">
                    <span className="flex items-center gap-1.5 font-bold">
                      <SlidersHorizontal className="w-3.5 h-3.5" />
                      <span>KONDISI TEROWONGAN (ISA)</span>
                    </span>
                    <span className="text-[#94A3B8]">Re vs ISA SL: {atm.reRatioVsSeaLevel.toFixed(2)}×</span>
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between font-mono text-[11px]">
                      <span className="text-[#CBD5E1]">Ketinggian (Altitude)</span>
                      <span className="font-bold text-[#7DD3FC] tabular-nums">
                        {altitudeM.toLocaleString('id-ID')} m
                      </span>
                    </div>
                    <input
                      type="range"
                      aria-label="Ketinggian atmosfer ISA"
                      min={0}
                      max={12000}
                      step={250}
                      value={altitudeM}
                      onChange={(e) => onAltitudeChange(Number(e.target.value))}
                      className="w-full h-1.5 accent-[#38BDF8] cursor-pointer"
                    />
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <label className="flex items-center gap-1.5 text-[11px] text-[#CBD5E1] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={useIsaTemp}
                        onChange={(e) => {
                          const checked = e.target.checked;
                          setUseIsaTemp(checked);
                          if (checked) {
                            const isaT = computeIsaAtmosphere(altitudeM, null).tempC;
                            onAmbientTempChange(Math.max(-20, Math.min(60, Math.round(isaT))));
                          }
                        }}
                        className="accent-[#38BDF8] cursor-pointer"
                      />
                      <span>Gunakan suhu ISA otomatis sesuai ketinggian</span>
                    </label>
                  </div>
                </div>

                {/* Test Section & Blockage */}
                <div className="border-t border-white/10 pt-2.5 space-y-2">
                  <div className="text-[11px] font-mono font-bold text-[#7DD3FC]">
                    PENAMPANG UJI &amp; BLOCKAGE (S/C)
                  </div>
                  <div className="grid grid-cols-2 gap-2 font-mono">
                    <label className="space-y-1">
                      <span className="block text-[10px] text-[#94A3B8]">Lebar Seksi (m)</span>
                      <input
                        type="number"
                        min={1}
                        max={25}
                        step={0.5}
                        value={sectionWidthM}
                        onChange={(e) => setSectionWidthM(Math.max(1, Number(e.target.value) || 4))}
                        className="w-full rounded-lg bg-slate-900 border border-white/15 px-2 py-1 text-xs text-white tabular-nums"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="block text-[10px] text-[#94A3B8]">Tinggi Seksi (m)</span>
                      <input
                        type="number"
                        min={1}
                        max={20}
                        step={0.5}
                        value={sectionHeightM}
                        onChange={(e) => setSectionHeightM(Math.max(1, Number(e.target.value) || 3))}
                        className="w-full rounded-lg bg-slate-900 border border-white/15 px-2 py-1 text-xs text-white tabular-nums"
                      />
                    </label>
                  </div>

                  <label className="flex items-center gap-1.5 text-[11px] text-[#CBD5E1] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={applyBlockageCorrection}
                      onChange={(e) => setApplyBlockageCorrection(e.target.checked)}
                      className="accent-[#38BDF8] cursor-pointer"
                    />
                    <span>
                      Terapkan koreksi blockage Maskell (ε_total = {epsTotal.toFixed(4)})
                    </span>
                  </label>

                  {blockagePct > 10 && (
                    <div className="flex items-start gap-1.5 rounded-lg bg-rose-950/50 border border-rose-500/35 px-2.5 py-1.5 text-[10.5px] text-rose-200">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-rose-400" />
                      <span>
                        Blockage {blockagePct.toFixed(1)}% (&gt;10%) — dinding terowongan mulai memengaruhi aliran; perbesar dimensi seksi uji.
                      </span>
                    </div>
                  )}
                </div>

                {/* Match Reynolds Solver */}
                <div className="border-t border-white/10 pt-2.5 space-y-2">
                  <div className="flex items-center justify-between text-[11px] font-mono">
                    <span className="font-bold text-[#7DD3FC] flex items-center gap-1.5">
                      <Activity className="w-3.5 h-3.5" />
                      <span>MATCH REYNOLDS SOLVER</span>
                    </span>
                    <span className="text-[10px] text-[#94A3B8]">V = Re·μ / (ρ·L)</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      aria-label="Target bilangan Reynolds"
                      value={targetReInput}
                      onChange={(e) => setTargetReInput(e.target.value)}
                      placeholder="mis. 5e6"
                      className="flex-1 rounded-lg bg-slate-900 border border-white/15 px-2.5 py-1.5 text-xs font-mono text-white"
                    />
                    <button
                      type="button"
                      onClick={handleMatchReynolds}
                      className="px-3 py-1.5 rounded-lg bg-[#0891B2] hover:bg-[#06B6D4] text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
                    >
                      Terapkan V
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {['5e5', '2e6', '5e6', '1.5e7'].map((presetRe) => (
                      <button
                        key={presetRe}
                        type="button"
                        onClick={() => setTargetReInput(presetRe)}
                        className="px-2 py-0.5 rounded bg-slate-900 hover:bg-slate-800 border border-white/10 text-[10px] font-mono text-[#CBD5E1] cursor-pointer"
                      >
                        Re = {presetRe}
                      </button>
                    ))}
                  </div>
                  {matchReNotice && (
                    <div className="flex items-center gap-1.5 text-[10.5px] font-mono text-[#7DD3FC]">
                      <Sparkles className="w-3 h-3 shrink-0" />
                      <span>{matchReNotice}</span>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
