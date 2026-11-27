import React, { useEffect, useMemo, useState } from 'react';
import { ChemicalElement } from '../../types/game';
import { ELEMENTS_BY_ID } from '../../engine/gameEngine';
import { ArrowRight, Atom, Box, RotateCcw, Sparkles, X } from 'lucide-react';
import {
  analyzeChemicalBond,
  BOND_PRESETS,
  BondAnalysisResult,
  MAIN_GROUP_ELEMENTS,
} from './chemistryToolsData';

interface BondBuilderModalProps {
  isOpen: boolean;
  initialElement: ChemicalElement;
  onClose: () => void;
  onOpenCompound3D?: (compoundId: string) => void;
}

function getDefaultPairForElement(el: ChemicalElement): [number, number] {
  const isMain = MAIN_GROUP_ELEMENTS.some((m) => m.atomicNumber === el.atomicNumber);
  if (!isMain) return [11, 17]; // Na + Cl default
  if (el.atomicNumber === 11) return [11, 17]; // Na + Cl
  if (el.atomicNumber === 12) return [12, 8];  // Mg + O
  if (el.atomicNumber === 1) return [1, 8];    // H + O
  if (el.atomicNumber === 6) return [6, 1];    // C + H
  if (el.atomicNumber === 7) return [7, 1];    // N + H
  if (el.atomicNumber === 8) return [1, 8];    // H + O
  if (el.atomicNumber === 17) return [11, 17]; // Na + Cl
  if (el.groupNumber === 1 || el.groupNumber === 2) return [el.atomicNumber, 17];
  return [el.atomicNumber, 1];
}

function toChargeText(charge: number): string {
  const abs = Math.abs(charge);
  const sign = charge > 0 ? '+' : '−';
  return abs === 1 ? sign : `${abs}${sign}`;
}

export const BondBuilderModal: React.FC<BondBuilderModalProps> = ({
  isOpen,
  initialElement,
  onClose,
  onOpenCompound3D,
}) => {
  const [zA, setZA] = useState<number>(11);
  const [zB, setZB] = useState<number>(17);
  const [animProgress, setAnimProgress] = useState<number>(0);
  const [replayTick, setReplayTick] = useState<number>(0);

  useEffect(() => {
    if (isOpen) {
      const [defA, defB] = getDefaultPairForElement(initialElement);
      setZA(defA);
      setZB(defB);
      setReplayTick((t) => t + 1);
    }
  }, [isOpen, initialElement]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const elementA = useMemo(
    () => ELEMENTS_BY_ID[zA] ?? MAIN_GROUP_ELEMENTS[0],
    [zA]
  );
  const elementB = useMemo(
    () => ELEMENTS_BY_ID[zB] ?? MAIN_GROUP_ELEMENTS[1],
    [zB]
  );

  const analysis: BondAnalysisResult = useMemo(
    () => analyzeChemicalBond(elementA, elementB),
    [elementA, elementB]
  );

  // Auto-play smooth 0 -> 1 transition whenever elements or replayTick changes
  useEffect(() => {
    if (!isOpen) return;
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion) {
      setAnimProgress(1);
      return;
    }

    setAnimProgress(0);
    let rafId = 0;
    const durationMs = analysis.classification === 'ionic' ? 1450 : 1150;
    const startTime = performance.now();

    const step = (now: number) => {
      const raw = Math.min(1, (now - startTime) / durationMs);
      // Cubic ease-out for crisp settling
      const eased = 1 - Math.pow(1 - raw, 3);
      setAnimProgress(eased);
      if (raw < 1) {
        rafId = window.requestAnimationFrame(step);
      }
    };

    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, [isOpen, zA, zB, replayTick, analysis.classification]);

  if (!isOpen) return null;

  const bondAccent =
    analysis.classification === 'ionic'
      ? '#FF8733'
      : analysis.classification === 'polar_covalent'
      ? '#38BDF8'
      : analysis.classification === 'nonpolar_covalent'
      ? '#32C48D'
      : analysis.classification === 'metallic'
      ? '#FBBF24'
      : '#A78BFA';

  const renderIonicSVG = () => {
    const ionic = analysis.ionic!;
    const p = animProgress;
    const metalX = 118;
    const nonmetalX = 342;
    const cy = 136;

    // Show representative 1-to-1 or stoichiometric group visually cleanly
    const metalYs =
      ionic.metalCount === 1
        ? [cy]
        : ionic.metalCount === 2
        ? [cy - 48, cy + 48]
        : [cy - 58, cy, cy + 58];
    const nonmetalYs =
      ionic.nonmetalCount === 1
        ? [cy]
        : ionic.nonmetalCount === 2
        ? [cy - 48, cy + 48]
        : [cy - 58, cy, cy + 58];

    // Build transfer electron arcs (up to 4 animated electrons for visual clarity)
    const transfers: {
      key: string;
      sx: number;
      sy: number;
      tx: number;
      ty: number;
      cx: number;
      cy: number;
    }[] = [];

    const totalArcs = Math.min(4, ionic.totalElectronsTransferred);
    for (let i = 0; i < totalArcs; i++) {
      const mY = metalYs[i % metalYs.length];
      const nmY = nonmetalYs[i % nonmetalYs.length];
      const arcLift = (i % 2 === 0 ? -1 : 1) * (34 + i * 10);
      transfers.push({
        key: `tr-${i}`,
        sx: metalX + 34,
        sy: mY,
        tx: nonmetalX - 36,
        ty: nmY + (i - (totalArcs - 1) / 2) * 14,
        cx: (metalX + nonmetalX) / 2,
        cy: (mY + nmY) / 2 + arcLift,
      });
    }

    const ionOpacity = Math.max(0, (p - 0.55) / 0.45);

    return (
      <svg viewBox="0 0 460 272" className="w-full h-[256px] select-none" role="img" aria-label={`Simulasi transfer elektron ionik ${analysis.formula}`}>
        <defs>
          <radialGradient id="cationGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#FF8733" stopOpacity="0.32" />
            <stop offset="100%" stopColor="#FF8733" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="anionGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.32" />
            <stop offset="100%" stopColor="#38BDF8" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Electrostatic attraction bridge emerging once transfer completes */}
        <line
          x1={metalX + 46}
          y1={cy}
          x2={nonmetalX - 46}
          y2={cy}
          stroke="#FBBF24"
          strokeWidth="1.5"
          strokeDasharray="4 4"
          opacity={ionOpacity * 0.65}
        />

        {/* Curved transfer trajectories + moving valence electrons */}
        {transfers.map((tr) => {
          const u = 1 - p;
          const ex = u * u * tr.sx + 2 * u * p * tr.cx + p * p * tr.tx;
          const ey = u * u * tr.sy + 2 * u * p * tr.cy + p * p * tr.ty;
          return (
            <g key={tr.key}>
              <path
                d={`M ${tr.sx} ${tr.sy} Q ${tr.cx} ${tr.cy} ${tr.tx} ${tr.ty}`}
                fill="none"
                stroke="#F59E0B"
                strokeWidth="1.5"
                strokeDasharray="4 4"
                opacity={0.55}
              />
              <circle
                cx={ex}
                cy={ey}
                r="6.2"
                fill="#FBBF24"
                stroke="#FEF3C7"
                strokeWidth="1.5"
              />
              <text
                x={ex}
                y={ey + 2.8}
                textAnchor="middle"
                fill="#09090D"
                fontFamily="JetBrains Mono, monospace"
                fontSize="7.5"
                fontWeight="800"
              >
                e⁻
              </text>
            </g>
          );
        })}

        {/* Metal Donor Atom(s) -> Cation */}
        {metalYs.map((my, idx) => (
          <g key={`metal-${idx}`}>
            <circle cx={metalX} cy={my} r="44" fill="url(#cationGlow)" />
            <circle
              cx={metalX}
              cy={my}
              r="34"
              fill="none"
              stroke="#FF8733"
              strokeWidth="1.4"
              strokeDasharray="4 3"
              opacity={0.45 + (1 - p) * 0.45}
            />
            <circle
              cx={metalX}
              cy={my}
              r="22"
              fill="#2B1910"
              stroke="#FF8733"
              strokeWidth="2"
            />
            <text
              x={metalX}
              y={my + 5}
              textAnchor="middle"
              fill="#F4F1EA"
              fontFamily="Outfit, sans-serif"
              fontSize="15"
              fontWeight="800"
            >
              {ionic.metal.symbol}
            </text>
            {/* Resulting Cation Charge */}
            <text
              x={metalX + 27}
              y={my - 20}
              fill="#FDBA74"
              fontFamily="JetBrains Mono, monospace"
              fontSize="13"
              fontWeight="800"
              opacity={ionOpacity}
            >
              {toChargeText(ionic.metalCharge)}
            </text>
          </g>
        ))}

        {/* Nonmetal Acceptor Atom(s) -> Anion */}
        {nonmetalYs.map((ny, idx) => {
          const existingDots = Math.min(7, ionic.nonmetalValence);
          return (
            <g key={`nonmetal-${idx}`}>
              <circle cx={nonmetalX} cy={ny} r="46" fill="url(#anionGlow)" />
              <circle
                cx={nonmetalX}
                cy={ny}
                r="34"
                fill="none"
                stroke="#38BDF8"
                strokeWidth="1.5"
                opacity="0.72"
              />
              {/* Native nonmetal valence dots */}
              {Array.from({ length: existingDots }).map((_, dIdx) => {
                const ang = ((dIdx + 1) / (existingDots + 1)) * Math.PI * 1.65 - Math.PI * 0.82;
                const dx = nonmetalX + Math.cos(ang) * 34;
                const dy = ny + Math.sin(ang) * 34;
                return (
                  <circle
                    key={`nd-${dIdx}`}
                    cx={dx}
                    cy={dy}
                    r="3.8"
                    fill="#38BDF8"
                    stroke="#E0F2FE"
                    strokeWidth="0.9"
                  />
                );
              })}
              <circle
                cx={nonmetalX}
                cy={ny}
                r="22"
                fill="#0D2234"
                stroke="#38BDF8"
                strokeWidth="2"
              />
              <text
                x={nonmetalX}
                y={ny + 5}
                textAnchor="middle"
                fill="#F4F1EA"
                fontFamily="Outfit, sans-serif"
                fontSize="15"
                fontWeight="800"
              >
                {ionic.nonmetal.symbol}
              </text>
              {/* Resulting Anion Charge */}
              <text
                x={nonmetalX + 27}
                y={ny - 20}
                fill="#7DD3FC"
                fontFamily="JetBrains Mono, monospace"
                fontSize="13"
                fontWeight="800"
                opacity={ionOpacity}
              >
                {toChargeText(ionic.nonmetalCharge)}
              </text>
            </g>
          );
        })}

        {/* Bottom Equation Caption */}
        <text
          x="230"
          y="255"
          textAnchor="middle"
          fill="#F4F1EA"
          fontFamily="JetBrains Mono, monospace"
          fontSize="12.5"
          fontWeight="700"
          opacity={0.45 + ionOpacity * 0.55}
        >
          {ionic.equationDisplay}
        </text>
      </svg>
    );
  };

  const renderCovalentLewisSVG = () => {
    const cov = analysis.covalent!;
    const p = animProgress;
    const cx = 230;
    const cy = 132;
    const count = cov.peripherals.length;

    // Clean symmetric Lewis positions around central atom
    const peripheralAngles: number[] =
      count === 1
        ? [0]
        : count === 2
        ? [Math.PI, 0] // linear / horizontal Lewis layout
        : count === 3
        ? [-Math.PI / 2, (5 * Math.PI) / 6, Math.PI / 6]
        : [-Math.PI / 2, 0, Math.PI / 2, Math.PI];

    const baseDist = count === 1 ? 128 : 108;
    const currentDist = baseDist + (1 - p) * 34;

    // Pick non-colliding angles for central lone pairs
    const occupiedAngles = peripheralAngles;
    const candidateLoneAngles = [-Math.PI / 2, Math.PI / 2, Math.PI, 0, -Math.PI / 4, (3 * Math.PI) / 4];
    const centralLoneAngles = candidateLoneAngles
      .filter((ang) =>
        occupiedAngles.every((occ) => {
          const diff = Math.abs(Math.atan2(Math.sin(ang - occ), Math.cos(ang - occ)));
          return diff > 0.65;
        })
      )
      .slice(0, cov.centralLonePairs);

    const centralShiftX = count === 1 ? -64 : 0;
    const actualCx = cx + centralShiftX;

    return (
      <svg viewBox="0 0 460 272" className="w-full h-[256px] select-none" role="img" aria-label={`Struktur Lewis kovalen ${analysis.formula}`}>
        <defs>
          <radialGradient id="sharedGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={bondAccent} stopOpacity="0.34" />
            <stop offset="100%" stopColor={bondAccent} stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Bonding shared electron pairs + bond lines */}
        {cov.peripherals.map((peri, idx) => {
          const angle = peripheralAngles[idx];
          const px = actualCx + Math.cos(angle) * currentDist;
          const py = cy + Math.sin(angle) * currentDist;
          const mx = (actualCx + px) / 2;
          const my = (cy + py) / 2;
          // Unit perpendicular vector for double/triple bond offsets
          const nx = -Math.sin(angle);
          const ny = Math.cos(angle);
          const ux = Math.cos(angle);
          const uy = Math.sin(angle);

          const offsets =
            peri.bondOrder === 3 ? [-11, 0, 11] : peri.bondOrder === 2 ? [-7.5, 7.5] : [0];

          return (
            <g key={`bond-${idx}`}>
              {/* Subtle orbital sharing cloud */}
              <circle cx={mx} cy={my} r="28" fill="url(#sharedGlow)" opacity={p} />

              {/* Covalent bond line(s) + shared Lewis electron pairs */}
              {offsets.map((off, bIdx) => {
                const lx1 = actualCx + ux * 28 + nx * off;
                const ly1 = cy + uy * 28 + ny * off;
                const lx2 = px - ux * 28 + nx * off;
                const ly2 = py - uy * 28 + ny * off;
                const dot1x = mx - ux * 6 + nx * off;
                const dot1y = my - uy * 6 + ny * off;
                const dot2x = mx + ux * 6 + nx * off;
                const dot2y = my + uy * 6 + ny * off;

                return (
                  <g key={`order-${bIdx}`}>
                    <line
                      x1={lx1}
                      y1={ly1}
                      x2={lx2}
                      y2={ly2}
                      stroke={bondAccent}
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      opacity={0.35 + p * 0.65}
                    />
                    {/* Shared electron pair dots (Amber = central atom contribution, Cyan = peripheral contribution) */}
                    <circle
                      cx={dot1x}
                      cy={dot1y}
                      r="4.1"
                      fill="#FBBF24"
                      stroke="#09090D"
                      strokeWidth="1"
                      opacity={0.4 + p * 0.6}
                    />
                    <circle
                      cx={dot2x}
                      cy={dot2y}
                      r="4.1"
                      fill="#38BDF8"
                      stroke="#09090D"
                      strokeWidth="1"
                      opacity={0.4 + p * 0.6}
                    />
                  </g>
                );
              })}

              {/* Peripheral Atom Circle */}
              <circle
                cx={px}
                cy={py}
                r="23"
                fill="#11192B"
                stroke="#38BDF8"
                strokeWidth="2"
              />
              <text
                x={px}
                y={py + 5}
                textAnchor="middle"
                fill="#F4F1EA"
                fontFamily="Outfit, sans-serif"
                fontSize="15"
                fontWeight="800"
              >
                {peri.element.symbol}
              </text>

              {/* Polarity partial charge badge (δ+ / δ-) */}
              {peri.partialCharge && (
                <text
                  x={px + ux * 26}
                  y={py + uy * 26 - 16}
                  textAnchor="middle"
                  fill={peri.partialCharge === 'δ-' ? '#38BDF8' : '#FDBA74'}
                  fontFamily="JetBrains Mono, monospace"
                  fontSize="11.5"
                  fontWeight="800"
                  opacity={p}
                >
                  {peri.partialCharge}
                </text>
              )}

              {/* Peripheral Lone Pairs (placed on outer hemisphere away from bond) */}
              {Array.from({ length: Math.min(3, peri.lonePairs) }).map((_, lpIdx) => {
                const spread =
                  peri.lonePairs === 1
                    ? [0]
                    : peri.lonePairs === 2
                    ? [-0.95, 0.95]
                    : [-1.15, 0, 1.15];
                const lpAng = angle + spread[lpIdx];
                const lpx = px + Math.cos(lpAng) * 32;
                const lpy = py + Math.sin(lpAng) * 32;
                const perpX = -Math.sin(lpAng) * 4.2;
                const perpY = Math.cos(lpAng) * 4.2;
                return (
                  <g key={`plp-${lpIdx}`} opacity={0.85}>
                    <circle cx={lpx - perpX} cy={lpy - perpY} r="2.7" fill="#7DD3FC" />
                    <circle cx={lpx + perpX} cy={lpy + perpY} r="2.7" fill="#7DD3FC" />
                  </g>
                );
              })}
            </g>
          );
        })}

        {/* Central Atom */}
        <circle
          cx={actualCx}
          cy={cy}
          r="26"
          fill="#1B162C"
          stroke="#FBBF24"
          strokeWidth="2.2"
        />
        <text
          x={actualCx}
          y={cy + 5.5}
          textAnchor="middle"
          fill="#F4F1EA"
          fontFamily="Outfit, sans-serif"
          fontSize="16"
          fontWeight="800"
        >
          {cov.central.symbol}
        </text>
        {cov.centralPartialCharge && (
          <text
            x={actualCx}
            y={cy - 34}
            textAnchor="middle"
            fill={cov.centralPartialCharge === 'δ-' ? '#38BDF8' : '#FDBA74'}
            fontFamily="JetBrains Mono, monospace"
            fontSize="11.5"
            fontWeight="800"
            opacity={p}
          >
            {cov.centralPartialCharge}
          </text>
        )}

        {/* Central Atom Lone Pairs */}
        {centralLoneAngles.map((ang, idx) => {
          const lpx = actualCx + Math.cos(ang) * 35;
          const lpy = cy + Math.sin(ang) * 35;
          const perpX = -Math.sin(ang) * 4.5;
          const perpY = Math.cos(ang) * 4.5;
          return (
            <g key={`clp-${idx}`} opacity={0.9}>
              <circle cx={lpx - perpX} cy={lpy - perpY} r="3" fill="#FDE68A" />
              <circle cx={lpx + perpX} cy={lpy + perpY} r="3" fill="#FDE68A" />
            </g>
          );
        })}

        {/* Legend inside Lewis Stage */}
        <text
          x="230"
          y="256"
          textAnchor="middle"
          fill="#CBD5E1"
          fontFamily="JetBrains Mono, monospace"
          fontSize="11.5"
          fontWeight="600"
        >
          {analysis.formula} · {cov.bondOrderLabelId} · {cov.totalSharedPairs} PEI
        </text>
      </svg>
    );
  };

  const renderSpecialStateSVG = () => {
    const isNoble = analysis.classification === 'noble_gas_inert';
    return (
      <svg viewBox="0 0 460 272" className="w-full h-[256px] select-none">
        <circle cx="155" cy="132" r="36" fill="none" stroke={bondAccent} strokeWidth="1.6" strokeDasharray="5 4" />
        <circle cx="155" cy="132" r="22" fill="#171925" stroke={bondAccent} strokeWidth="2" />
        <text x="155" y="138" textAnchor="middle" fill="#F4F1EA" fontFamily="Outfit, sans-serif" fontSize="16" fontWeight="800">
          {elementA.symbol}
        </text>

        <circle cx="305" cy="132" r="36" fill="none" stroke={bondAccent} strokeWidth="1.6" strokeDasharray="5 4" />
        <circle cx="305" cy="132" r="22" fill="#171925" stroke={bondAccent} strokeWidth="2" />
        <text x="305" y="138" textAnchor="middle" fill="#F4F1EA" fontFamily="Outfit, sans-serif" fontSize="16" fontWeight="800">
          {elementB.symbol}
        </text>

        <text
          x="230"
          y="224"
          textAnchor="middle"
          fill="#CBD5E1"
          fontFamily="JetBrains Mono, monospace"
          fontSize="12"
          fontWeight="700"
        >
          {isNoble
            ? 'Kulit valensi sudah penuh (Oktet / Duplet) — Tidak bereaksi'
            : 'Elektron valensi terdelokalisasi membentuk lautan elektron logam'}
        </text>
      </svg>
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="bond-builder-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[92vh] overflow-y-auto rounded-2xl bg-[#0B0D16] border border-white/15 shadow-[0_28px_80px_rgba(0,0,0,0.85)] text-[#F4F1EA]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-white/10 bg-[#10121B]">
          <div>
            <h2
              id="bond-builder-modal-title"
              className="font-display text-lg font-bold text-[#F4F1EA] flex items-center gap-2"
            >
              <Atom className="w-5 h-5 text-[#38BDF8] shrink-0" />
              Simulasi Ikatan Kimia · Ionic &amp; Covalent Bond Builder
            </h2>
            <p className="text-xs text-[#A6A9B7] mt-0.5">
              Pasangkan dua unsur golongan utama untuk menganalisis elektron valensi, ΔEN, aturan Oktet/Duplet, dan struktur ikatannya.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup simulasi ikatan kimia"
            className="p-2 rounded-lg bg-[#171925] border border-white/10 text-[#A6A9B7] hover:text-white hover:border-white/25 cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Quick Preset Strip */}
        <div className="px-5 pt-4 flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-[#A6A9B7] mr-1">Preset Cepat:</span>
          {BOND_PRESETS.map((preset) => {
            const isSelected =
              (zA === preset.zA && zB === preset.zB) || (zA === preset.zB && zB === preset.zA);
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  setZA(preset.zA);
                  setZB(preset.zB);
                  setReplayTick((t) => t + 1);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-mono font-bold border cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                  isSelected
                    ? 'bg-[#286BFF] border-[#60A5FA] text-white'
                    : 'bg-[#10121B] border-white/10 text-[#D2D6E2] hover:border-white/30 hover:text-white'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>

        {/* Two-Zone Sandbox Body */}
        <div className="p-5 grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* LEFT STAGE: Animated Ionic Transfer / Lewis Dot Structure */}
          <div className="lg:col-span-7 flex flex-col gap-3">
            <div className="rounded-xl bg-[#06070D] border border-white/10 overflow-hidden flex flex-col">
              <div className="px-4 py-2.5 border-b border-white/5 flex items-center justify-between gap-2 bg-[#0D101B]">
                <div className="flex items-center gap-2 text-xs">
                  <span className="font-bold" style={{ color: bondAccent }}>
                    {analysis.bondTitleId}
                  </span>
                  <span className="text-[#A6A9B7]" aria-hidden="true">·</span>
                  <span className="font-mono text-[#F4F1EA] font-bold">{analysis.formula}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setReplayTick((t) => t + 1)}
                  className="px-2.5 py-1 rounded-md bg-[#171B2B] hover:bg-[#232940] border border-white/12 text-[11px] font-semibold text-[#F4F1EA] flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="w-3 h-3 text-[#38BDF8]" />
                  Replay
                </button>
              </div>

              <div className="p-2 flex items-center justify-center">
                {analysis.ionic
                  ? renderIonicSVG()
                  : analysis.covalent
                  ? renderCovalentLewisSVG()
                  : renderSpecialStateSVG()}
              </div>
            </div>

            {/* Matched 3D Compound Direct Jump Banner */}
            {analysis.matchedCompound && onOpenCompound3D && (
              <div className="rounded-xl bg-[#11192B] border border-[#286BFF]/40 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-bold text-[#F4F1EA]">
                    Model 3D tersedia untuk {analysis.matchedCompound.formula} ({analysis.matchedCompound.nameId})
                  </p>
                  <p className="text-[11px] text-[#A6A9B7]">
                    {analysis.matchedCompound.compoundType} · Massa Molar {analysis.matchedCompound.molarMassGmol} g/mol
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenCompound3D(analysis.matchedCompound!.id);
                  }}
                  className="px-3.5 py-2 min-h-[38px] rounded-lg bg-[#286BFF] hover:bg-[#1D5AE6] text-xs font-bold text-white flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0"
                >
                  <Box className="w-3.5 h-3.5 shrink-0" />
                  <span>Lihat 3D di Tab Compounds</span>
                  <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                </button>
              </div>
            )}
          </div>

          {/* RIGHT DECK: Element Pickers + Automated Chemistry Logic Readout */}
          <div className="lg:col-span-5 flex flex-col gap-4">
            {/* Dual Main-Group Element Pickers */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label
                  htmlFor="bond-el-a"
                  className="block text-[11px] font-semibold text-[#A6A9B7]"
                >
                  Unsur A (Gol. Utama)
                </label>
                <select
                  id="bond-el-a"
                  value={zA}
                  onChange={(e) => {
                    setZA(Number(e.target.value));
                    setReplayTick((t) => t + 1);
                  }}
                  className="w-full px-2.5 py-2 rounded-lg bg-[#10121B] border border-white/15 text-xs font-medium text-[#F4F1EA] focus:outline-none focus:border-[#FF8733]"
                >
                  {MAIN_GROUP_ELEMENTS.map((el) => (
                    <option key={el.atomicNumber} value={el.atomicNumber} className="bg-[#10121B]">
                      {el.symbol} — {el.nameId} (Z={el.atomicNumber})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="bond-el-b"
                  className="block text-[11px] font-semibold text-[#A6A9B7]"
                >
                  Unsur B (Gol. Utama)
                </label>
                <select
                  id="bond-el-b"
                  value={zB}
                  onChange={(e) => {
                    setZB(Number(e.target.value));
                    setReplayTick((t) => t + 1);
                  }}
                  className="w-full px-2.5 py-2 rounded-lg bg-[#10121B] border border-white/15 text-xs font-medium text-[#F4F1EA] focus:outline-none focus:border-[#38BDF8]"
                >
                  {MAIN_GROUP_ELEMENTS.map((el) => (
                    <option key={el.atomicNumber} value={el.atomicNumber} className="bg-[#10121B]">
                      {el.symbol} — {el.nameId} (Z={el.atomicNumber})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Quantitative Metrics Grid */}
            <div className="rounded-xl bg-[#10121B] border border-white/10 p-4 space-y-3">
              <div className="grid grid-cols-3 gap-2 text-center pb-3 border-b border-white/10">
                <div>
                  <p className="text-[10px] text-[#A6A9B7]">Valensi {elementA.symbol}</p>
                  <p className="font-mono text-base font-bold text-[#FDBA74] tabular-nums mt-0.5">
                    {analysis.valenceA} e⁻
                  </p>
                  <p className="font-mono text-[10px] text-[#A6A9B7] tabular-nums">
                    EN: {analysis.enA !== null ? analysis.enA.toFixed(2) : '—'}
                  </p>
                </div>

                <div className="border-x border-white/10">
                  <p className="text-[10px] text-[#A6A9B7]">Selisih ΔEN</p>
                  <p
                    className="font-mono text-base font-bold tabular-nums mt-0.5"
                    style={{ color: bondAccent }}
                  >
                    {analysis.deltaEn !== null ? analysis.deltaEn.toFixed(2) : '—'}
                  </p>
                  <p className="font-mono text-[10px] text-[#A6A9B7]">Pauling</p>
                </div>

                <div>
                  <p className="text-[10px] text-[#A6A9B7]">Valensi {elementB.symbol}</p>
                  <p className="font-mono text-base font-bold text-[#7DD3FC] tabular-nums mt-0.5">
                    {analysis.valenceB} e⁻
                  </p>
                  <p className="font-mono text-[10px] text-[#A6A9B7] tabular-nums">
                    EN: {analysis.enB !== null ? analysis.enB.toFixed(2) : '—'}
                  </p>
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center gap-1.5 text-xs font-bold" style={{ color: bondAccent }}>
                  <Sparkles className="w-3.5 h-3.5 shrink-0" />
                  <span>{analysis.bondTitleId} ({analysis.bondTitleEn})</span>
                </div>
                <p className="font-mono text-[11px] text-[#F4F1EA]">{analysis.ruleSummary}</p>
                <p className="text-xs text-[#D2D6E2] leading-relaxed">{analysis.explanationId}</p>
              </div>
            </div>

            {/* ΔEN Reference Guide */}
            <div className="text-[11px] font-mono text-[#A6A9B7] space-y-1 pt-1">
              <p>Acuan Klasifikasi Ikatan:</p>
              <p className="text-[#CBD5E1]">
                Ionik: Logam + Nonlogam (ΔEN ≥ 1,7) · Kovalen Polar: 0,4 ≤ ΔEN &lt; 1,7 · Nonpolar: ΔEN &lt; 0,4
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
