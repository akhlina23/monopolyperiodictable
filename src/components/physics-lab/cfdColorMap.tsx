import React from 'react';

export interface CfdTelemetry {
  windSpeedMs: number;
  windSpeedKmh: number;
  cd: number;
  cl: number;
  dragForceN: number;
  liftForceN: number;
  reynolds: number;
  frontalAreaM2: number;
  isDownforce: boolean;
  flowRegime: string;
  airDensityKgM3: number;
  ambientTempC: number;
  maxSurfaceTempC: number;
  groundEffectBoostPct: number;
  minUnderbodyCp: number;
  stagnationPressureKpa: number;
}

export interface RgbTuple {
  r: number;
  g: number;
  b: number;
}

export type CfdLegendMode = 'velocity' | 'pressure' | 'thermal' | 'vorticity';

const STD_PRESSURE_PA = 101325;
const SPECIFIC_GAS_CONSTANT_AIR = 287.05; // J / (kg * K)
const SPECIFIC_HEAT_CP_AIR = 1005; // J / (kg * K)

/**
 * Ideal Gas Law air density: rho = P / (R_specific * T_kelvin)
 * Cooler air (-20°C -> ~1.394 kg/m³) produces higher Downforce & Drag;
 * Hotter air (+60°C -> ~1.059 kg/m³) is thinner and reduces aerodynamic forces.
 */
export function computeAirDensityKgM3(ambientTempC: number): number {
  const tempK = Math.max(200, Math.min(400, ambientTempC + 273.15));
  return STD_PRESSURE_PA / (SPECIFIC_GAS_CONSTANT_AIR * tempK);
}

/**
 * Sutherland-approximated kinematic viscosity nu = mu(T) / rho(T) in m²/s.
 */
export function computeKinematicViscosity(ambientTempC: number): number {
  const tempK = Math.max(200, Math.min(400, ambientTempC + 273.15));
  const mu = (1.458e-6 * Math.pow(tempK, 1.5)) / (tempK + 110.4);
  const rho = computeAirDensityKgM3(ambientTempC);
  return mu / rho;
}

/**
 * Local speed of sound a = sqrt(gamma * R * T) in m/s.
 */
export function computeSpeedOfSoundMs(ambientTempC: number): number {
  const tempK = Math.max(200, Math.min(400, ambientTempC + 273.15));
  return Math.sqrt(1.4 * SPECIFIC_GAS_CONSTANT_AIR * tempK);
}

/**
 * Computes aerodynamic leading-edge / stagnation surface temperature (°C).
 * Combines compressible stagnation recovery heating dT = r * V^2 / (2 * Cp)
 * with high-speed boundary-layer friction / Mach compression amplification so
 * thermal loading rises dramatically as wind speed approaches 100 m/s.
 */
export function computeMaxSurfaceTempC(
  ambientTempC: number,
  windSpeedMs: number,
  stagnationFactor = 1.0
): number {
  const v = Math.max(0, windSpeedMs);
  const speedOfSound = computeSpeedOfSoundMs(ambientTempC);
  const mach = v / speedOfSound;
  // Adiabatic stagnation + turbulent boundary-layer viscous recovery heating
  const adiabaticRise = (0.89 * v * v) / (2 * SPECIFIC_HEAT_CP_AIR);
  const shearAndCompressibilityRise =
    (0.0022 * v * v + 140 * mach * mach * mach) * Math.max(0.4, stagnationFactor);
  return ambientTempC + adiabaticRise + shearAndCompressibilityRise;
}

/**
 * Authentic CFD Velocity Rainbow Ramp:
 * 0.00 -> Deep Wake Blue (#1D4ED8)
 * 0.25 -> Electric Cyan  (#06B6D4)
 * 0.50 -> Freestream Green (#22C55E)
 * 0.75 -> Acceleration Yellow (#FACC15)
 * 1.00 -> Peak Overspeed Red (#EF4444)
 */
const VELOCITY_STOPS: Array<{ t: number; r: number; g: number; b: number }> = [
  { t: 0.0, r: 29, g: 78, b: 216 },
  { t: 0.25, r: 6, g: 182, b: 212 },
  { t: 0.5, r: 34, g: 197, b: 94 },
  { t: 0.75, r: 250, g: 204, b: 21 },
  { t: 1.0, r: 239, g: 68, b: 68 },
];

/**
 * High-Contrast CFD Pressure (Cp / kPa) Ramp:
 * -1.00 -> Deep Violet-Blue Suction (#4C1D95 -> #2563EB) [Ground Effect / Venturi]
 * -0.50 -> Bright Suction Blue/Cyan (#0284C7)
 *  0.00 -> Ambient Neutral Green (#22C55E)
 * +0.50 -> High Pressure Orange (#F97316)
 * +1.00 -> Peak Stagnation Red (#EF4444)
 */
const PRESSURE_STOPS: Array<{ t: number; r: number; g: number; b: number }> = [
  { t: 0.0, r: 88, g: 28, b: 220 },
  { t: 0.24, r: 37, g: 99, b: 235 },
  { t: 0.38, r: 6, g: 182, b: 212 },
  { t: 0.5, r: 34, g: 197, b: 94 },
  { t: 0.74, r: 249, g: 115, b: 22 },
  { t: 1.0, r: 239, g: 68, b: 68 },
];

/**
 * Infrared Thermal / Surface Temperature Ramp:
 * 0.00 -> Cool Ambient Deep Indigo (#1E1B4B)
 * 0.28 -> Cool-Warm Violet (#6D28D9)
 * 0.52 -> Warm Wake Magenta-Red (#DB2777)
 * 0.76 -> Hot Friction Orange (#F97316)
 * 1.00 -> Peak Stagnation Yellow-White (#FEF08A)
 */
const THERMAL_STOPS: Array<{ t: number; r: number; g: number; b: number }> = [
  { t: 0.0, r: 30, g: 27, b: 75 },
  { t: 0.25, r: 109, g: 40, b: 217 },
  { t: 0.52, r: 219, g: 39, b: 119 },
  { t: 0.78, r: 249, g: 115, b: 22 },
  { t: 1.0, r: 254, g: 240, b: 138 },
];

function sampleStops(
  stops: Array<{ t: number; r: number; g: number; b: number }>,
  normalized: number
): RgbTuple {
  const t = Math.max(0, Math.min(1, normalized));
  for (let i = 0; i < stops.length - 1; i++) {
    const a = stops[i];
    const b = stops[i + 1];
    if (t >= a.t && t <= b.t) {
      const f = (t - a.t) / (b.t - a.t);
      return {
        r: Math.round(a.r + (b.r - a.r) * f),
        g: Math.round(a.g + (b.g - a.g) * f),
        b: Math.round(a.b + (b.b - a.b) * f),
      };
    }
  }
  const last = stops[stops.length - 1];
  return { r: last.r, g: last.g, b: last.b };
}

export function sampleCfdVelocityRgb(normalized: number): RgbTuple {
  return sampleStops(VELOCITY_STOPS, normalized);
}

export function sampleCfdVelocityCss(normalized: number, alpha = 1): string {
  const { r, g, b } = sampleCfdVelocityRgb(normalized);
  return alpha >= 0.999 ? `rgb(${r},${g},${b})` : `rgba(${r},${g},${b},${alpha.toFixed(3)})`;
}

/**
 * Pressure map color ramp:
 * Low pressure / Ground Effect suction (-1) -> Deep Violet/Blue
 * Neutral Ambient (0) -> Vivid Green
 * High stagnation pressure (+1) -> Orange/Red
 */
export function sampleCfdPressureRgb(normalizedSigned: number): RgbTuple {
  const u = Math.max(0, Math.min(1, (normalizedSigned + 1) * 0.5));
  return sampleStops(PRESSURE_STOPS, u);
}

export function sampleCfdPressureCss(normalizedSigned: number, alpha = 1): string {
  const { r, g, b } = sampleCfdPressureRgb(normalizedSigned);
  return alpha >= 0.999 ? `rgb(${r},${g},${b})` : `rgba(${r},${g},${b},${alpha.toFixed(3)})`;
}

/**
 * Thermal heatmap color ramp (0 = ambient cool, 1 = peak stagnation heating).
 */
export function sampleCfdThermalRgb(normalized: number): RgbTuple {
  return sampleStops(THERMAL_STOPS, normalized);
}

export function sampleCfdThermalCss(normalized: number, alpha = 1): string {
  const { r, g, b } = sampleCfdThermalRgb(normalized);
  return alpha >= 0.999 ? `rgb(${r},${g},${b})` : `rgba(${r},${g},${b},${alpha.toFixed(3)})`;
}

/**
 * Vorticity curl color ramp:
 * Counter-clockwise (-) -> Cyan/Blue
 * Irrotational (0) -> Deep Navy
 * Clockwise (+) -> Amber/Crimson
 */
export function sampleCfdVorticityRgb(normalizedSigned: number): RgbTuple {
  const t = Math.max(-1, Math.min(1, normalizedSigned));
  const mag = Math.abs(t);
  if (t < 0) {
    return {
      r: Math.round(12 + 24 * mag),
      g: Math.round(20 + 195 * mag),
      b: Math.round(38 + 215 * mag),
    };
  }
  return {
    r: Math.round(16 + 235 * mag),
    g: Math.round(20 + 135 * mag * (1 - mag * 0.35)),
    b: Math.round(36 + 38 * mag),
  };
}

export interface VelocityLegendBarProps {
  mode?: CfdLegendMode;
  maxSpeedMs: number;
  freestreamMs: number;
  stagnationPressureKpa?: number;
  ambientTempC?: number;
  maxSurfaceTempC?: number;
  label?: string;
}

/**
 * Dynamic Vertical CFD Color Legend Bar positioned cleanly on the left edge
 * of both 2D and 3D wind tunnel viewports. Switches seamlessly between Velocity [m/s],
 * Pressure [kPa / Cp], Thermal [°C], and Vorticity [1/s].
 * Uses opaque/semi-opaque dark backing (no backdrop-filter) so WebGL stays smooth.
 */
export const VelocityLegendBar: React.FC<VelocityLegendBarProps> = ({
  mode = 'velocity',
  maxSpeedMs,
  freestreamMs,
  stagnationPressureKpa = 0.75,
  ambientTempC = 20,
  maxSurfaceTempC = 24,
  label,
}) => {
  let title = label;
  let gradient =
    'linear-gradient(to bottom, #EF4444 0%, #FACC15 25%, #22C55E 50%, #06B6D4 75%, #1D4ED8 100%)';
  let ticks: Array<{ text: string; tag?: string; tagColor?: string }> = [];
  let footerTop = 'Merah: Akselerasi';
  let footerBot = 'Biru: Wake/Lambat';

  if (mode === 'pressure') {
    title = label ?? 'Pressure [kPa]';
    const qKpa = Math.max(0.05, stagnationPressureKpa);
    gradient =
      'linear-gradient(to bottom, #EF4444 0%, #F97316 26%, #22C55E 50%, #06B6D4 68%, #2563EB 84%, #581CDC 100%)';
    ticks = [
      { text: `+${qKpa.toFixed(2)}`, tag: 'Cp +1', tagColor: '#FCA5A5' },
      { text: `+${(qKpa * 0.5).toFixed(2)}` },
      { text: '0.00', tag: 'Amb', tagColor: '#4ADE80' },
      { text: `-${(qKpa * 0.7).toFixed(2)}` },
      { text: `-${(qKpa * 1.4).toFixed(2)}`, tag: 'Suction', tagColor: '#93C5FD' },
    ];
    footerTop = 'Merah: Stagnasi (+)';
    footerBot = 'Biru/Ungu: Hisap (-)';
  } else if (mode === 'thermal') {
    title = label ?? 'Temp [°C]';
    const tMax = Math.max(ambientTempC + 2, maxSurfaceTempC);
    const span = tMax - ambientTempC;
    gradient =
      'linear-gradient(to bottom, #FEF08A 0%, #F97316 26%, #DB2777 52%, #6D28D9 76%, #1E1B4B 100%)';
    ticks = [
      { text: `${tMax.toFixed(1)}°`, tag: 'Max', tagColor: '#FEF08A' },
      { text: `${(ambientTempC + span * 0.75).toFixed(1)}°` },
      { text: `${(ambientTempC + span * 0.5).toFixed(1)}°` },
      { text: `${(ambientTempC + span * 0.25).toFixed(1)}°` },
      { text: `${ambientTempC.toFixed(0)}°`, tag: 'Amb', tagColor: '#A5B4FC' },
    ];
    footerTop = 'Kuning: Panas Gesek';
    footerBot = 'Indigo: Suhu Udara';
  } else if (mode === 'vorticity') {
    title = label ?? 'Vorticity [ω]';
    gradient =
      'linear-gradient(to bottom, #EF4444 0%, #F59E0B 25%, #0F172A 50%, #06B6D4 75%, #2563EB 100%)';
    ticks = [
      { text: '+CW', tagColor: '#FCA5A5' },
      { text: '+0.5' },
      { text: '0.0', tag: 'Lam', tagColor: '#94A3B8' },
      { text: '-0.5' },
      { text: '-CCW', tagColor: '#67E8F9' },
    ];
    footerTop = 'Merah: Pusar CW';
    footerBot = 'Cyan: Pusar CCW';
  } else {
    title = label ?? 'Velocity [m/s]';
    ticks = [
      { text: maxSpeedMs.toFixed(0) },
      { text: (maxSpeedMs * 0.75).toFixed(0) },
      { text: freestreamMs.toFixed(0), tag: 'V∞', tagColor: '#4ADE80' },
      { text: (maxSpeedMs * 0.25).toFixed(0) },
      { text: '0' },
    ];
  }

  return (
    <div
      className="pointer-events-none select-none flex flex-col items-start gap-1.5 rounded-xl bg-[#070B16]/92 border border-white/15 px-2.5 py-2.5 text-[10px] font-mono text-[#E2E8F0] shadow-lg"
      aria-label={`Skala warna ${title}`}
    >
      <div className="text-[10px] font-bold text-[#F4F1EA] leading-tight whitespace-nowrap">
        {title}
      </div>
      <div className="flex items-stretch gap-2 h-40 sm:h-48">
        <div
          className="w-3 rounded-sm border border-white/20 shrink-0"
          style={{ background: gradient }}
        />
        <div className="flex flex-col justify-between text-[10px] tabular-nums text-[#CBD5E1] py-0.5">
          {ticks.map((tk, idx) => (
            <div key={idx} className="leading-none flex items-center gap-1 whitespace-nowrap">
              <span>{tk.text}</span>
              {tk.tag && (
                <span
                  className="text-[9px] font-semibold"
                  style={{ color: tk.tagColor ?? '#4ADE80' }}
                >
                  {tk.tag}
                </span>
              )}
            </div>
          ))}
        </div>
      </div>
      <div className="text-[9px] text-[#94A3B8] leading-tight">
        <div>{footerTop}</div>
        <div>{footerBot}</div>
      </div>
    </div>
  );
};
