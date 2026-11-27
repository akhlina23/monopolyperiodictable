import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChemicalElement } from '../../types/game';
import { ELEMENTS_BY_ID, ELEMENTS_LIST } from '../../engine/gameEngine';
import {
  ATOMIC_SPECTRUM_PROFILES,
  AtomicSpectrumProfile,
  computePhotonMetrics,
  getAtomicSpectrumProfile,
  hasAtomicSpectrumData,
  SPECTRUM_MAX_NM,
  SPECTRUM_MIN_NM,
  SpectralLineEntry,
  spectrumWavelengthToPercent,
  wavelengthToRgbHex,
} from './chemistryToolsData';
import { ArrowRight, Info, RotateCcw, Waves, X } from 'lucide-react';

interface AtomicSpectrumModalProps {
  isOpen: boolean;
  initialElement: ChemicalElement;
  onClose: () => void;
  onSelectElement?: (el: ChemicalElement) => void;
}

type SpectrumViewMode = 'compare' | 'emission' | 'absorption';

const RULER_MAJOR_TICKS = [400, 450, 500, 550, 600, 650, 700];
const RULER_MINOR_TICKS = Array.from({ length: 36 }, (_, i) => 390 + i * 10).filter(
  (nm) => nm >= 390 && nm <= 740 && nm % 50 !== 0
);

function buildContinuousVisibleGradient(): string {
  const stops: string[] = [];
  const step = 10;
  for (let nm = SPECTRUM_MIN_NM; nm <= SPECTRUM_MAX_NM; nm += step) {
    const pct = spectrumWavelengthToPercent(nm).toFixed(1);
    stops.push(`${wavelengthToRgbHex(nm)} ${pct}%`);
  }
  return `linear-gradient(90deg, ${stops.join(', ')})`;
}

function getDefaultLineIndex(profile: AtomicSpectrumProfile): number {
  if (!profile.lines.length) return 0;
  let bestIdx = 0;
  let bestIntensity = -1;
  profile.lines.forEach((line, idx) => {
    if (line.intensity > bestIntensity) {
      bestIntensity = line.intensity;
      bestIdx = idx;
    }
  });
  return bestIdx;
}

function buildPhotonWavePath(
  startX: number,
  startY: number,
  endX: number,
  endY: number,
  wavelengthNm: number,
  phaseOffset: number
): string {
  const dx = endX - startX;
  const dy = endY - startY;
  const len = Math.hypot(dx, dy);
  if (len < 4) return `M ${startX} ${startY}`;

  const ux = dx / len;
  const uy = dy / len;
  // Perpendicular normal for transverse electromagnetic oscillation
  const nx = -uy;
  const ny = ux;

  // Higher frequency (shorter wavelength like 410 nm) -> tighter wave cycles than red 656 nm
  const wavePitchPx = 11 + ((wavelengthNm - 380) / (750 - 380)) * 9;
  const amplitude = 5.2;
  const samples = Math.max(24, Math.round(len / 2.2));
  const points: string[] = [];

  for (let i = 0; i <= samples; i++) {
    const t = i / samples;
    const dist = t * len;
    // Taper wave envelope smoothly at start and arrowhead tip
    const envelope = Math.sin(Math.PI * t);
    const wave = Math.sin((dist / wavePitchPx) * Math.PI * 2 - phaseOffset) * amplitude * envelope;
    const px = startX + ux * dist + nx * wave;
    const py = startY + uy * dist + ny * wave;
    points.push(`${i === 0 ? 'M' : 'L'} ${px.toFixed(1)} ${py.toFixed(1)}`);
  }
  return points.join(' ');
}

interface HydrogenBalmerDiagramProps {
  lines: SpectralLineEntry[];
  activeLine: SpectralLineEntry;
  isAbsorptionMode: boolean;
  playbackKey: number;
  onSelectLineByFromN: (fromN: number) => void;
  onReplay: () => void;
}

const BOHR_SHELL_RADII: Record<number, number> = {
  1: 18,
  2: 34,
  3: 54,
  4: 74,
  5: 94,
  6: 114,
};

const BOHR_SHELL_ENERGIES: Record<number, string> = {
  2: '-3.40 eV',
  3: '-1.51 eV',
  4: '-0.85 eV',
  5: '-0.54 eV',
  6: '-0.38 eV',
};

const HydrogenBalmerDiagram: React.FC<HydrogenBalmerDiagramProps> = ({
  lines,
  activeLine,
  isAbsorptionMode,
  playbackKey,
  onSelectLineByFromN,
  onReplay,
}) => {
  const [progress, setProgress] = useState<number>(1);
  const rafRef = useRef<number>(0);

  const transition = activeLine.bohrTransition ?? {
    fromN: 3,
    toN: 2,
    seriesLabel: 'Hα · Balmer',
    energyFromEv: -1.51,
    energyToEv: -3.4,
  };
  const metrics = useMemo(() => computePhotonMetrics(activeLine.wavelengthNm), [activeLine.wavelengthNm]);

  useEffect(() => {
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion) {
      setProgress(1);
      return;
    }

    let startTs = 0;
    const durationMs = 1250;
    setProgress(0);

    const step = (ts: number) => {
      if (!startTs) startTs = ts;
      const elapsed = ts - startTs;
      const t = Math.min(1, elapsed / durationMs);
      setProgress(t);
      if (t < 1) {
        rafRef.current = requestAnimationFrame(step);
      }
    };

    rafRef.current = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafRef.current);
  }, [activeLine.wavelengthNm, isAbsorptionMode, playbackKey]);

  const cx = 148;
  const cy = 126;
  // Transition radial angle tilted slightly up-right so photon wave exits cleanly into open space
  const angleRad = -0.34;
  const cosA = Math.cos(angleRad);
  const sinA = Math.sin(angleRad);

  const rUpper = BOHR_SHELL_RADII[transition.fromN] ?? 54;
  const rLower = BOHR_SHELL_RADII[2];

  const easeOutCubic = (x: number) => 1 - Math.pow(1 - x, 3);

  let electronR = rLower;
  let photonStartDist = rLower + 8;
  let photonEndDist = rLower + 8;
  let photonOpacity = 0;
  let impactFlash = 0;

  if (!isAbsorptionMode) {
    // Emission: electron drops from n_upper -> n=2 (0..0.48), then emits photon wave outward (0.42..1.0)
    const jumpT = easeOutCubic(Math.min(1, progress / 0.48));
    electronR = rUpper + (rLower - rUpper) * jumpT;

    const waveT = Math.max(0, Math.min(1, (progress - 0.38) / 0.62));
    const waveHead = rLower + 10 + easeOutCubic(waveT) * 142;
    const waveTail = Math.max(rLower + 8, waveHead - 74);
    photonStartDist = waveTail;
    photonEndDist = waveHead;
    photonOpacity = waveT > 0.01 ? Math.min(1, waveT * 3) * (1 - Math.max(0, (waveT - 0.88) / 0.12) * 0.25) : 0;
    impactFlash = Math.max(0, 1 - Math.abs(progress - 0.46) * 7.5);
  } else {
    // Absorption: incoming photon wave strikes electron at n=2 (0..0.52), exciting it to n_upper (0.48..1.0)
    const waveT = Math.min(1, progress / 0.52);
    const waveHead = 186 - easeOutCubic(waveT) * (186 - (rLower + 8));
    const waveTail = Math.min(194, waveHead + 72);
    photonStartDist = waveTail;
    photonEndDist = waveHead;
    photonOpacity = waveT < 0.96 ? Math.min(1, waveT * 4) : Math.max(0, (1 - waveT) * 20);

    const jumpT = easeOutCubic(Math.max(0, (progress - 0.48) / 0.52));
    electronR = rLower + (rUpper - rLower) * jumpT;
    impactFlash = Math.max(0, 1 - Math.abs(progress - 0.5) * 7.5);
  }

  const eX = cx + cosA * electronR;
  const eY = cy + sinA * electronR;

  const pStartX = cx + cosA * photonStartDist;
  const pStartY = cy + sinA * photonStartDist;
  const pEndX = cx + cosA * photonEndDist;
  const pEndY = cy + sinA * photonEndDist;

  const wavePath = buildPhotonWavePath(
    pStartX,
    pStartY,
    pEndX,
    pEndY,
    activeLine.wavelengthNm,
    progress * 10
  );

  // Direction unit vector for photon arrowhead
  const arrowDir = isAbsorptionMode ? -1 : 1;
  const ax = cosA * arrowDir;
  const ay = sinA * arrowDir;
  const tipX = pEndX;
  const tipY = pEndY;
  const arrowBack1X = tipX - ax * 8 - ay * 4.5;
  const arrowBack1Y = tipY - ay * 8 + ax * 4.5;
  const arrowBack2X = tipX - ax * 8 + ay * 4.5;
  const arrowBack2Y = tipY - ay * 8 - ax * 4.5;

  const balmerLinesDescending = useMemo(
    () => [...lines].filter((l) => l.bohrTransition).sort((a, b) => b.wavelengthNm - a.wavelengthNm),
    [lines]
  );

  return (
    <div className="bg-[#0D101B] border border-white/10 rounded-xl p-3.5 flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className="text-xs font-bold text-[#F4F1EA]">
            Diagram Transisi Bohr · Deret Balmer (Hidrogen)
          </h3>
          <p className="text-[11px] text-[#94A3B8] mt-0.5">
            {isAbsorptionMode
              ? `Absorpsi foton: elektron menyerap ${metrics.energyEv.toFixed(2)} eV dan naik n = 2 → n = ${transition.fromN}`
              : `Emisi foton: elektron turun n = ${transition.fromN} → n = 2 dan memancarkan ${metrics.energyEv.toFixed(2)} eV`}
          </p>
        </div>

        <button
          type="button"
          onClick={onReplay}
          className="px-2.5 py-1.5 rounded-lg bg-[#171B2C] hover:bg-[#232942] border border-white/15 text-[11px] font-semibold text-[#F4F1EA] flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0"
          title="Putar ulang animasi loncatan elektron & gelombang foton"
        >
          <RotateCcw className="w-3.5 h-3.5 text-[#A78BFA]" />
          <span>Putar Ulang</span>
        </button>
      </div>

      {/* Interactive SVG Concentric Bohr Orbit Stage */}
      <div className="relative rounded-lg bg-[#05070D] border border-white/10 overflow-hidden">
        <svg
          viewBox="0 0 360 248"
          className="w-full h-[218px] select-none"
          role="img"
          aria-label={`Diagram transisi Bohr Hidrogen ${transition.fromN} ke 2 pada ${activeLine.wavelengthNm} nm`}
        >
          <defs>
            <radialGradient id="bohrNucleusGlow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#F87171" stopOpacity="0.95" />
              <stop offset="55%" stopColor="#DC2626" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#DC2626" stopOpacity="0" />
            </radialGradient>
            <filter id="photonGlow" x="-30%" y="-30%" width="160%" height="160%">
              <feGaussianBlur stdDeviation="2.4" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Concentric Shells n=6..1 */}
          {[6, 5, 4, 3, 2, 1].map((nLevel) => {
            const r = BOHR_SHELL_RADII[nLevel];
            const isTargetShell = nLevel === 2;
            const isActiveUpper = nLevel === transition.fromN;
            const isClickable = nLevel >= 3 && nLevel <= 6;

            return (
              <g key={nLevel}>
                <circle
                  cx={cx}
                  cy={cy}
                  r={r}
                  fill="none"
                  stroke={
                    isActiveUpper
                      ? metrics.colorHex
                      : isTargetShell
                      ? '#38BDF8'
                      : nLevel === 1
                      ? 'rgba(148,163,184,0.22)'
                      : 'rgba(148,163,184,0.28)'
                  }
                  strokeWidth={isActiveUpper ? 2 : isTargetShell ? 1.6 : 1}
                  strokeDasharray={nLevel === 1 ? '3 3' : undefined}
                  opacity={isActiveUpper || isTargetShell ? 0.95 : 0.72}
                />
                {isClickable && (
                  <circle
                    cx={cx}
                    cy={cy}
                    r={r}
                    fill="none"
                    stroke="transparent"
                    strokeWidth={12}
                    className="cursor-pointer"
                    onClick={() => onSelectLineByFromN(nLevel)}
                  />
                )}
                {/* Shell label along bottom axis */}
                {nLevel >= 2 && (
                  <text
                    x={cx - r + 2}
                    y={cy + 3}
                    textAnchor="end"
                    className="font-mono text-[8.5px]"
                    fill={
                      isActiveUpper
                        ? metrics.colorHex
                        : isTargetShell
                        ? '#7DD3FC'
                        : '#64748B'
                    }
                  >
                    n={nLevel}
                  </text>
                )}
              </g>
            );
          })}

          {/* Proton Nucleus (p+) */}
          <circle cx={cx} cy={cy} r={14} fill="url(#bohrNucleusGlow)" />
          <circle cx={cx} cy={cy} r={7.5} fill="#EF4444" stroke="#FCA5A5" strokeWidth={1} />
          <text
            x={cx}
            y={cy + 3}
            textAnchor="middle"
            fill="#FFFFFF"
            className="font-mono text-[8px] font-bold"
          >
            p⁺
          </text>

          {/* Radial Quantum Jump Guide Vector between n_upper and n=2 */}
          <line
            x1={cx + cosA * rUpper}
            y1={cy + sinA * rUpper}
            x2={cx + cosA * rLower}
            y2={cy + sinA * rLower}
            stroke={metrics.colorHex}
            strokeWidth={1.6}
            strokeDasharray="3 3"
            opacity={0.75}
          />

          {/* Subtle arrival/excitation impact flash */}
          {impactFlash > 0.02 && (
            <circle
              cx={eX}
              cy={eY}
              r={5 + (1 - impactFlash) * 14}
              fill="none"
              stroke={metrics.colorHex}
              strokeWidth={1.8}
              opacity={impactFlash * 0.85}
            />
          )}

          {/* Propagating Sinusoidal Photon Wave Packet */}
          {photonOpacity > 0.02 && (
            <g opacity={photonOpacity} filter="url(#photonGlow)">
              <path
                d={wavePath}
                fill="none"
                stroke={metrics.colorHex}
                strokeWidth={2.2}
                strokeLinecap="round"
              />
              <polygon
                points={`${tipX.toFixed(1)},${tipY.toFixed(1)} ${arrowBack1X.toFixed(1)},${arrowBack1Y.toFixed(1)} ${arrowBack2X.toFixed(1)},${arrowBack2Y.toFixed(1)}`}
                fill={metrics.colorHex}
              />
            </g>
          )}

          {/* Animated Electron */}
          <g>
            <circle cx={eX} cy={eY} r={8.5} fill={metrics.colorHex} opacity={0.22} />
            <circle
              cx={eX}
              cy={eY}
              r={4.8}
              fill="#38BDF8"
              stroke="#FFFFFF"
              strokeWidth={1.4}
            />
          </g>

          {/* Compact right-side energy ladder annotations */}
          <g transform="translate(274, 24)">
            <text x={0} y={0} fill="#94A3B8" className="font-mono text-[9px] font-bold">
              ENERGI BOHR
            </text>
            {[6, 5, 4, 3, 2].map((lvl, idx) => {
              const rowY = 20 + idx * 24;
              const isInvolved = lvl === transition.fromN || lvl === 2;
              return (
                <g
                  key={lvl}
                  className={lvl >= 3 ? 'cursor-pointer' : undefined}
                  onClick={() => lvl >= 3 && onSelectLineByFromN(lvl)}
                >
                  <line
                    x1={0}
                    y1={rowY}
                    x2={74}
                    y2={rowY}
                    stroke={
                      lvl === transition.fromN
                        ? metrics.colorHex
                        : lvl === 2
                        ? '#38BDF8'
                        : 'rgba(148,163,184,0.28)'
                    }
                    strokeWidth={isInvolved ? 2 : 1}
                  />
                  <text
                    x={0}
                    y={rowY - 4}
                    fill={isInvolved ? '#F4F1EA' : '#64748B'}
                    className="font-mono text-[9px]"
                  >
                    n={lvl}
                  </text>
                  <text
                    x={74}
                    y={rowY - 4}
                    textAnchor="end"
                    fill={isInvolved ? '#CBD5E1' : '#64748B'}
                    className="font-mono text-[8.5px]"
                  >
                    {BOHR_SHELL_ENERGIES[lvl]}
                  </text>
                </g>
              );
            })}

            {/* Live Photon Tag */}
            <text
              x={0}
              y={160}
              fill={metrics.colorHex}
              className="font-mono text-[10px] font-bold"
            >
              {isAbsorptionMode ? '+ Foton Diserap' : '→ Foton Dipancarkan'}
            </text>
            <text x={0} y={176} fill="#F4F1EA" className="font-mono text-[10px]">
              λ = {activeLine.wavelengthNm.toFixed(1)} nm
            </text>
            <text x={0} y={191} fill="#94A3B8" className="font-mono text-[9.5px]">
              ΔE = {metrics.energyEv.toFixed(2)} eV
            </text>
          </g>
        </svg>
      </div>

      {/* 4 Interactive Balmer Series Quick-Triggers */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
        {balmerLinesDescending.map((line) => {
          const hex = wavelengthToRgbHex(line.wavelengthNm);
          const isActive = Math.abs(line.wavelengthNm - activeLine.wavelengthNm) < 0.05;
          const fromN = line.bohrTransition?.fromN ?? 3;
          return (
            <button
              key={line.wavelengthNm}
              type="button"
              onClick={() => onSelectLineByFromN(fromN)}
              className={`px-2 py-1.5 rounded-lg border text-left cursor-pointer transition-colors ${
                isActive
                  ? 'bg-[#191E33] border-white/40 text-white'
                  : 'bg-[#090B12] border-white/10 text-[#94A3B8] hover:text-white hover:border-white/25'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="font-mono text-[11px] font-bold tabular-nums text-[#F4F1EA]">
                  {line.wavelengthNm.toFixed(1)} nm
                </span>
                <span
                  className="w-2.5 h-2.5 rounded-sm shrink-0"
                  style={{ backgroundColor: hex, boxShadow: `0 0 8px ${hex}` }}
                  aria-hidden="true"
                />
              </div>
              <div className="font-mono text-[10px] text-[#94A3B8] mt-0.5 whitespace-nowrap">
                {isAbsorptionMode ? `n=2 → ${fromN}` : `n=${fromN} → 2`}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};

export const AtomicSpectrumModal: React.FC<AtomicSpectrumModalProps> = ({
  isOpen,
  initialElement,
  onClose,
}) => {
  const [activeZ, setActiveZ] = useState<number>(() =>
    hasAtomicSpectrumData(initialElement.atomicNumber) ? initialElement.atomicNumber : 1
  );
  const [viewMode, setViewMode] = useState<SpectrumViewMode>('compare');
  const [selectedLineIdx, setSelectedLineIdx] = useState<number>(3);
  const [hoveredLineIdx, setHoveredLineIdx] = useState<number | null>(null);
  const [playbackKey, setPlaybackKey] = useState<number>(0);

  const visibleRainbowGradient = useMemo(() => buildContinuousVisibleGradient(), []);

  // Sync element when modal opens: pre-fill selected element if it has spectral data, else default cleanly to Hydrogen (H)
  useEffect(() => {
    if (!isOpen) return;
    const nextZ = hasAtomicSpectrumData(initialElement.atomicNumber)
      ? initialElement.atomicNumber
      : 1;
    setActiveZ(nextZ);
    const nextEl = ELEMENTS_BY_ID[nextZ] ?? ELEMENTS_BY_ID[1];
    const nextProfile = getAtomicSpectrumProfile(nextEl);
    setSelectedLineIdx(getDefaultLineIndex(nextProfile));
    setHoveredLineIdx(null);
    setViewMode('compare');
    setPlaybackKey((k) => k + 1);
  }, [isOpen, initialElement.atomicNumber]);

  // Escape closes modal
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const activeElement = useMemo<ChemicalElement>(
    () => ELEMENTS_BY_ID[activeZ] ?? ELEMENTS_BY_ID[1] ?? initialElement,
    [activeZ, initialElement]
  );

  const profile = useMemo<AtomicSpectrumProfile>(
    () => getAtomicSpectrumProfile(activeElement),
    [activeElement]
  );

  if (!isOpen) return null;

  const handleSelectZ = (z: number) => {
    setActiveZ(z);
    const el = ELEMENTS_BY_ID[z];
    if (el) {
      const nextProf = getAtomicSpectrumProfile(el);
      setSelectedLineIdx(getDefaultLineIndex(nextProf));
    } else {
      setSelectedLineIdx(0);
    }
    setHoveredLineIdx(null);
    setPlaybackKey((k) => k + 1);
  };

  const activeLineIndex =
    hoveredLineIdx !== null && profile.lines[hoveredLineIdx]
      ? hoveredLineIdx
      : profile.lines[selectedLineIdx]
      ? selectedLineIdx
      : 0;
  const activeLine: SpectralLineEntry | null = profile.lines[activeLineIndex] ?? null;
  const activeMetrics = activeLine ? computePhotonMetrics(activeLine.wavelengthNm) : null;

  const handleSelectLine = (idx: number) => {
    setSelectedLineIdx(idx);
    setPlaybackKey((k) => k + 1);
  };

  const handleSelectHydrogenFromN = (fromN: number) => {
    const idx = profile.lines.findIndex((l) => l.bohrTransition?.fromN === fromN);
    if (idx >= 0) {
      setSelectedLineIdx(idx);
      setPlaybackKey((k) => k + 1);
    }
  };

  // Snap spectrum click to nearest line for effortless exploration
  const handleTrackClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!profile.lines.length) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)));
    const clickedNm = SPECTRUM_MIN_NM + ratio * (SPECTRUM_MAX_NM - SPECTRUM_MIN_NM);
    let nearestIdx = 0;
    let minDiff = Infinity;
    profile.lines.forEach((line, idx) => {
      const diff = Math.abs(line.wavelengthNm - clickedNm);
      if (diff < minDiff) {
        minDiff = diff;
        nearestIdx = idx;
      }
    });
    handleSelectLine(nearestIdx);
  };

  const showEmission = viewMode === 'compare' || viewMode === 'emission';
  const showAbsorption = viewMode === 'compare' || viewMode === 'absorption';
  const showFallbackDefaultNotice =
    !hasAtomicSpectrumData(initialElement.atomicNumber) && activeZ === 1;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 sm:p-5 overflow-y-auto"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="atomic-spectrum-modal-title"
    >
      <div
        className="w-full max-w-5xl bg-[#0B0D16]/98 border border-white/15 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="px-5 py-3.5 border-b border-white/10 bg-[#101321] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Waves className="w-4 h-4 text-[#A78BFA] shrink-0" />
              <h2
                id="atomic-spectrum-modal-title"
                className="text-base font-bold tracking-tight text-[#F4F1EA] truncate"
              >
                Spektrum Atom · Emisi &amp; Absorpsi
              </h2>
            </div>
            <p className="text-[11px] text-[#94A3B8] mt-0.5 truncate">
              {activeElement.nameId} ({activeElement.symbol}, Z={activeElement.atomicNumber})
              <span aria-hidden="true"> · </span>
              Spektrum Tampak 380–750 nm
              <span aria-hidden="true"> · </span>
              ΔE = hν = hc/λ
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup Spektrum Atom"
            className="p-2 rounded-lg bg-[#181C2E] hover:bg-[#252B44] border border-white/10 text-[#CBD5E1] hover:text-white cursor-pointer transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Modal Body */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-4">
          {/* Top Instrument Controls: 22 Verified Presets + All-118 Dropdown + Mode Switch */}
          <div className="space-y-2.5 pb-3 border-b border-white/10">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[11px] font-semibold text-[#94A3B8]">
                  {ATOMIC_SPECTRUM_PROFILES.length} Unsur Referensi Spektroskopi:
                </span>
                <select
                  aria-label="Pilih unsur dari seluruh tabel periodik"
                  value={activeZ}
                  onChange={(e) => handleSelectZ(Number(e.target.value))}
                  className="px-2.5 py-1.5 rounded-lg bg-[#101321] border border-white/15 text-xs text-[#F4F1EA] font-medium cursor-pointer focus:outline-none focus:border-[#A78BFA]"
                >
                  {ELEMENTS_LIST.map((el) => (
                    <option key={el.atomicNumber} value={el.atomicNumber} className="bg-[#101321]">
                      {el.atomicNumber}. {el.symbol} — {el.nameId}
                      {hasAtomicSpectrumData(el.atomicNumber) ? ' ★' : ''}
                    </option>
                  ))}
                </select>
              </div>

              {/* 3-Way Segmented Spectrum Mode Control */}
              <div
                className="flex items-center bg-[#070910] p-1 rounded-lg border border-white/10 text-[11px] font-semibold shrink-0"
                role="group"
                aria-label="Mode tampilan spektrum"
              >
                {(
                  [
                    { id: 'compare', label: 'Bandingkan' },
                    { id: 'emission', label: 'Spektrum Emisi' },
                    { id: 'absorption', label: 'Spektrum Absorpsi' },
                  ] as { id: SpectrumViewMode; label: string }[]
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      setViewMode(m.id);
                      setPlaybackKey((k) => k + 1);
                    }}
                    aria-pressed={viewMode === m.id}
                    className={`px-2.5 py-1.5 rounded-md cursor-pointer transition-colors whitespace-nowrap ${
                      viewMode === m.id
                        ? 'bg-[#7029FF] text-white'
                        : 'text-[#94A3B8] hover:text-white'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1">
              {ATOMIC_SPECTRUM_PROFILES.map((preset) => {
                const isSelected = preset.atomicNumber === activeZ;
                const dominantLine = preset.lines[getDefaultLineIndex(preset)];
                const accentHex = dominantLine
                  ? wavelengthToRgbHex(dominantLine.wavelengthNm)
                  : '#A78BFA';
                return (
                  <button
                    key={preset.atomicNumber}
                    type="button"
                    onClick={() => handleSelectZ(preset.atomicNumber)}
                    className={`px-2 py-1 rounded-md border text-[11px] font-mono font-bold cursor-pointer transition-colors whitespace-nowrap flex items-center gap-1 ${
                      isSelected
                        ? 'bg-[#1B1F36] border-[#A78BFA] text-white'
                        : 'bg-[#101321] border-white/10 text-[#94A3B8] hover:text-white hover:border-white/25'
                    }`}
                    title={`${preset.nameId} (${preset.nameEn}) — ${preset.lines.length} garis tampak`}
                  >
                    <span
                      className="w-1.5 h-2.5 rounded-xs shrink-0"
                      style={{ backgroundColor: accentHex }}
                      aria-hidden="true"
                    />
                    <span>{preset.symbol}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {showFallbackDefaultNotice && (
            <div className="text-[11px] text-[#94A3B8] flex items-center gap-2">
              <Info className="w-3.5 h-3.5 text-[#A78BFA] shrink-0" />
              <span>
                Unsur aktif ({initialElement.nameId}) belum memiliki katalog garis tampak, sehingga
                penampil dibuka pada referensi klasik <strong className="text-[#F4F1EA]">Hidrogen (H)</strong>.
                Anda tetap dapat memilih unsur apa saja melalui menu dropdown di atas.
              </span>
            </div>
          )}

          {/* Dual Optical Spectrum Viewport (380 nm – 750 nm) */}
          {profile.hasSpectralData ? (
            <div className="bg-[#080A12] border border-white/12 rounded-xl p-3.5 space-y-3">
              {/* Emission Track */}
              {showEmission && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-bold text-[#F4F1EA]">
                      Spektrum Emisi (Garis Terang)
                    </span>
                    <span className="font-mono text-[#94A3B8] tabular-nums">
                      {profile.lines.length} garis tampak · gas tereksitasi memancarkan foton
                    </span>
                  </div>

                  <div
                    onClick={handleTrackClick}
                    className="relative h-20 sm:h-24 w-full rounded-lg bg-[#030408] border border-white/12 overflow-hidden cursor-crosshair select-none"
                  >
                    {/* Subtle faint calibration grid lines every 50 nm */}
                    {RULER_MAJOR_TICKS.map((nm) => (
                      <div
                        key={`em-grid-${nm}`}
                        style={{ left: `${spectrumWavelengthToPercent(nm)}%` }}
                        className="absolute inset-y-0 w-px bg-white/[0.04] pointer-events-none"
                      />
                    ))}

                    {/* Glowing Colored Emission Lines */}
                    {profile.lines.map((line, idx) => {
                      const pct = spectrumWavelengthToPercent(line.wavelengthNm);
                      const hex = wavelengthToRgbHex(line.wavelengthNm);
                      const isActive = idx === activeLineIndex;
                      const lineWidthPx = isActive
                        ? 3.5
                        : line.intensity >= 0.85
                        ? 2.6
                        : line.intensity >= 0.6
                        ? 2
                        : 1.5;

                      return (
                        <button
                          key={`em-${line.wavelengthNm}-${idx}`}
                          type="button"
                          onMouseEnter={() => setHoveredLineIdx(idx)}
                          onMouseLeave={() => setHoveredLineIdx(null)}
                          onFocus={() => setHoveredLineIdx(idx)}
                          onBlur={() => setHoveredLineIdx(null)}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleSelectLine(idx);
                          }}
                          style={{ left: `${pct}%` }}
                          aria-label={`Garis emisi ${line.wavelengthNm.toFixed(1)} nanometer${line.label ? ` ${line.label}` : ''}`}
                          className="absolute inset-y-0 -translate-x-1/2 w-3.5 flex items-center justify-center cursor-pointer focus:outline-none group"
                        >
                          <span
                            className="block h-full transition-all duration-150"
                            style={{
                              width: `${lineWidthPx}px`,
                              backgroundColor: hex,
                              opacity: isActive ? 1 : 0.45 + line.intensity * 0.55,
                              boxShadow: isActive
                                ? `0 0 14px 2px ${hex}, 0 0 26px ${hex}`
                                : `0 0 ${Math.round(5 + line.intensity * 8)}px ${hex}`,
                            }}
                          />
                          {isActive && (
                            <span
                              className="absolute top-0 w-0 h-0 border-l-[4px] border-r-[4px] border-t-[5px] border-l-transparent border-r-transparent border-t-white"
                              aria-hidden="true"
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Absorption Track */}
              {showAbsorption && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-bold text-[#F4F1EA]">
                      Spektrum Absorpsi (Garis Gelap Fraunhofer)
                    </span>
                    <span className="font-mono text-[#94A3B8] tabular-nums">
                      cahaya kontinu diserap atom pada λ identik
                    </span>
                  </div>

                  <div
                    onClick={handleTrackClick}
                    style={{ background: visibleRainbowGradient }}
                    className="relative h-20 sm:h-24 w-full rounded-lg border border-white/15 overflow-hidden cursor-crosshair select-none"
                  >
                    {/* Subtle inner optical vignette for realistic spectrograph depth */}
                    <div
                      className="absolute inset-0 pointer-events-none"
                      style={{
                        background:
                          'linear-gradient(180deg, rgba(0,0,0,0.22) 0%, rgba(0,0,0,0) 20%, rgba(0,0,0,0) 80%, rgba(0,0,0,0.28) 100%)',
                      }}
                    />

                    {/* Crisp Pitch-Black Absorption Lines at Exact Wavelengths */}
                    {profile.lines.map((line, idx) => {
                      const pct = spectrumWavelengthToPercent(line.wavelengthNm);
                      const isActive = idx === activeLineIndex;
                      const notchWidthPx = isActive
                        ? 3.4
                        : line.intensity >= 0.85
                        ? 2.5
                        : line.intensity >= 0.6
                        ? 1.9
                        : 1.4;

                      return (
                        <button
                          key={`ab-${line.wavelengthNm}-${idx}`}
                          type="button"
                          onMouseEnter={() => setHoveredLineIdx(idx)}
                          onMouseLeave={() => setHoveredLineIdx(null)}
                          onFocus={() => setHoveredLineIdx(idx)}
                          onBlur={() => setHoveredLineIdx(null)}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleSelectLine(idx);
                          }}
                          style={{ left: `${pct}%` }}
                          aria-label={`Garis absorpsi ${line.wavelengthNm.toFixed(1)} nanometer${line.label ? ` ${line.label}` : ''}`}
                          className="absolute inset-y-0 -translate-x-1/2 w-3.5 flex items-center justify-center cursor-pointer focus:outline-none"
                        >
                          <span
                            className="block h-full transition-all duration-150"
                            style={{
                              width: `${notchWidthPx}px`,
                              backgroundColor: '#030408',
                              opacity: isActive ? 1 : 0.62 + line.intensity * 0.38,
                              boxShadow: isActive
                                ? '0 0 0 1.5px rgba(255,255,255,0.92)'
                                : '0 0 2px rgba(0,0,0,0.6)',
                            }}
                          />
                          {isActive && (
                            <span
                              className="absolute bottom-0 w-0 h-0 border-l-[4px] border-r-[4px] border-b-[5px] border-l-transparent border-r-transparent border-b-white"
                              aria-hidden="true"
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Calibrated Nanometer Ruler (380 – 750 nm) */}
              <div className="pt-0.5 select-none">
                <div className="relative h-7 border-t border-white/15">
                  {RULER_MINOR_TICKS.map((nm) => (
                    <div
                      key={`minor-${nm}`}
                      style={{ left: `${spectrumWavelengthToPercent(nm)}%` }}
                      className="absolute top-0 h-1.5 w-px bg-white/15"
                    />
                  ))}
                  {RULER_MAJOR_TICKS.map((nm) => (
                    <div
                      key={`major-${nm}`}
                      style={{ left: `${spectrumWavelengthToPercent(nm)}%` }}
                      className="absolute top-0 -translate-x-1/2 flex flex-col items-center"
                    >
                      <span className="h-2.5 w-px bg-white/45" />
                      <span className="font-mono text-[10px] text-[#94A3B8] tabular-nums mt-0.5 whitespace-nowrap">
                        {nm} nm
                      </span>
                    </div>
                  ))}
                </div>
                <div className="flex items-center justify-between text-[10px] font-mono text-[#64748B] mt-1">
                  <span>← UV (380 nm · Energi Tinggi)</span>
                  <span>(Energi Rendah · 750 nm) IR →</span>
                </div>
              </div>
            </div>
          ) : (
            /* Clean Fallback Panel for Elements Without Stored Visible Spectral Data */
            <div className="bg-[#0D101B] border border-white/12 rounded-xl p-5 space-y-3">
              <div className="flex items-start gap-3">
                <Info className="w-5 h-5 text-[#A78BFA] shrink-0 mt-0.5" />
                <div className="space-y-1.5">
                  <h3 className="text-sm font-bold text-[#F4F1EA]">
                    Data Garis Spektral Tampak Tidak Tersedia untuk {activeElement.nameId} (
                    {activeElement.symbol})
                  </h3>
                  <p className="text-xs text-[#94A3B8] leading-relaxed">
                    {profile.scientificNoteId}
                  </p>
                </div>
              </div>

              <div className="pt-2 border-t border-white/10 flex flex-wrap items-center gap-2">
                <span className="text-[11px] text-[#94A3B8]">Coba unsur klasik:</span>
                {[1, 2, 11, 80, 10, 29].map((z) => {
                  const el = ELEMENTS_BY_ID[z];
                  if (!el) return null;
                  return (
                    <button
                      key={z}
                      type="button"
                      onClick={() => handleSelectZ(z)}
                      className="px-2.5 py-1 rounded-lg bg-[#171B2C] hover:bg-[#232942] border border-white/15 text-xs font-mono font-bold text-[#F4F1EA] cursor-pointer transition-colors"
                    >
                      {el.symbol} ({el.nameId})
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Lower Split Console: Live Photon Readout & Line Index (Left) + Quantum Stage / Bohr Diagram (Right) */}
          {profile.hasSpectralData && activeLine && activeMetrics && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
              {/* Left Column: Photon Physics Readout + Clickable Spectral Line Index */}
              <div className="lg:col-span-6 space-y-3">
                {/* Active Line Header */}
                <div className="bg-[#0D101B] border border-white/10 rounded-xl p-3.5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-white/10">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-3.5 h-3.5 rounded-sm shrink-0"
                        style={{
                          backgroundColor: activeMetrics.colorHex,
                          boxShadow: `0 0 10px ${activeMetrics.colorHex}`,
                        }}
                        aria-hidden="true"
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-[#F4F1EA] truncate">
                          {activeLine.label
                            ? `${activeLine.label} · ${activeMetrics.colorBandId}`
                            : `Garis Spektral · ${activeMetrics.colorBandId}`}
                        </div>
                        <div className="text-[11px] font-mono text-[#94A3B8] tabular-nums">
                          Intensitas Relatif {Math.round(activeLine.intensity * 100)}%
                          <span aria-hidden="true"> · </span>
                          {viewMode === 'absorption' ? 'Foton Diserap' : 'Foton Dipancarkan'}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* 3 Precision Tabular Metric Readouts */}
                  <div className="grid grid-cols-3 gap-2.5">
                    <div className="bg-[#070910] border border-white/10 rounded-lg p-2.5">
                      <div className="text-[10px] font-medium text-[#94A3B8]">
                        Panjang Gelombang (λ)
                      </div>
                      <div className="mt-1 flex items-baseline gap-1 font-mono tabular-nums">
                        <span className="text-lg font-bold text-[#F4F1EA]">
                          {activeMetrics.wavelengthNm.toFixed(1)}
                        </span>
                        <span className="text-[10px] text-[#94A3B8]">nm</span>
                      </div>
                    </div>

                    <div className="bg-[#070910] border border-white/10 rounded-lg p-2.5">
                      <div className="text-[10px] font-medium text-[#94A3B8]">
                        Frekuensi (ν = c/λ)
                      </div>
                      <div className="mt-1 flex items-baseline gap-1 font-mono tabular-nums">
                        <span className="text-lg font-bold text-[#38BDF8]">
                          {activeMetrics.frequencyThz.toFixed(1)}
                        </span>
                        <span className="text-[10px] text-[#94A3B8]">THz</span>
                      </div>
                      <div className="font-mono text-[9.5px] text-[#64748B] tabular-nums">
                        {activeMetrics.frequencyMantissa14.toFixed(2)} × 10¹⁴ Hz
                      </div>
                    </div>

                    <div className="bg-[#070910] border border-white/10 rounded-lg p-2.5">
                      <div className="text-[10px] font-medium text-[#94A3B8]">
                        Energi (ΔE = hc/λ)
                      </div>
                      <div className="mt-1 flex items-baseline gap-1 font-mono tabular-nums">
                        <span className="text-lg font-bold text-[#FBBF24]">
                          {activeMetrics.energyEv.toFixed(2)}
                        </span>
                        <span className="text-[10px] text-[#94A3B8]">eV</span>
                      </div>
                      <div className="font-mono text-[9.5px] text-[#64748B] tabular-nums">
                        {(activeMetrics.energyJoules * 1e19).toFixed(2)} × 10⁻¹⁹ J
                      </div>
                    </div>
                  </div>
                </div>

                {/* Clickable Spectral Line Catalog for Pinpoint Selection */}
                <div className="bg-[#0D101B] border border-white/10 rounded-xl p-3.5 space-y-2">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-bold text-[#F4F1EA]">
                      Daftar Garis Spektral {activeElement.symbol}
                    </span>
                    <span className="text-[#94A3B8]">Klik atau sorot garis untuk inspeksi</span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 max-h-[164px] overflow-y-auto pr-0.5">
                    {profile.lines.map((line, idx) => {
                      const hex = wavelengthToRgbHex(line.wavelengthNm);
                      const isActive = idx === activeLineIndex;
                      const energyEv = computePhotonMetrics(line.wavelengthNm).energyEv;
                      return (
                        <button
                          key={`list-${line.wavelengthNm}-${idx}`}
                          type="button"
                          onMouseEnter={() => setHoveredLineIdx(idx)}
                          onMouseLeave={() => setHoveredLineIdx(null)}
                          onClick={() => handleSelectLine(idx)}
                          className={`px-2 py-1.5 rounded-lg border text-left cursor-pointer transition-colors ${
                            isActive
                              ? 'bg-[#191E33] border-white/40 text-white'
                              : 'bg-[#080A12] border-white/10 text-[#CBD5E1] hover:border-white/25'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="font-mono text-[11px] font-bold tabular-nums">
                              {line.wavelengthNm.toFixed(1)} nm
                            </span>
                            <span
                              className="w-2 h-2 rounded-xs shrink-0"
                              style={{ backgroundColor: hex, boxShadow: `0 0 6px ${hex}` }}
                              aria-hidden="true"
                            />
                          </div>
                          <div className="text-[10px] font-mono text-[#94A3B8] truncate tabular-nums">
                            {line.label ? line.label : `${energyEv.toFixed(2)} eV`}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Right Column: Hydrogen Bohr Transition Diagram OR Spectroscopic Context Card */}
              <div className="lg:col-span-6 space-y-3">
                {activeElement.atomicNumber === 1 ? (
                  <HydrogenBalmerDiagram
                    lines={profile.lines}
                    activeLine={activeLine}
                    isAbsorptionMode={viewMode === 'absorption'}
                    playbackKey={playbackKey}
                    onSelectLineByFromN={handleSelectHydrogenFromN}
                    onReplay={() => setPlaybackKey((k) => k + 1)}
                  />
                ) : (
                  <div className="bg-[#0D101B] border border-white/10 rounded-xl p-4 space-y-3.5">
                    <div>
                      <h3 className="text-xs font-bold text-[#F4F1EA]">
                        Sidik Jari Spektroskopi · {activeElement.nameId} ({activeElement.symbol})
                      </h3>
                      <p className="text-[11px] font-mono text-[#A78BFA] mt-1">
                        {profile.signatureSummaryId}
                      </p>
                    </div>

                    <p className="text-xs text-[#CBD5E1] leading-relaxed">
                      {profile.scientificNoteId}
                    </p>

                    <div className="bg-[#070910] border border-white/10 rounded-lg p-3 space-y-1.5 text-[11px] text-[#94A3B8]">
                      <div className="font-semibold text-[#F4F1EA]">
                        Mengapa Diagram Transisi Bohr (n → 2) Khusus untuk Hidrogen?
                      </div>
                      <p className="leading-relaxed">
                        Model transisi orbit Bohr tunggal (<span className="font-mono text-[#CBD5E1]">Eₙ = -13,6/n² eV</span>)
                        hanya berlaku eksak untuk atom berelektron tunggal seperti{' '}
                        <strong className="text-[#F4F1EA]">Hidrogen (H)</strong>. Pada atom
                        berelektron banyak seperti {activeElement.nameId}, tolakan antar-elektron
                        dan <strong className="text-[#F4F1EA]">efek perisaian subkulit (s, p, d, f)</strong>{' '}
                        memecah tingkat energi menjadi multiplet yang jauh lebih kompleks—sehingga
                        spektrumnya tetap unik namun tidak dapat digambarkan sebagai loncatan kulit
                        Bohr sederhana.
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleSelectZ(1)}
                      className="w-full px-3 py-2 rounded-lg bg-[#17122B] hover:bg-[#221A3F] border border-[#A78BFA]/35 hover:border-[#A78BFA] text-xs font-semibold text-[#DDD6FE] flex items-center justify-between cursor-pointer transition-colors"
                    >
                      <span>Lihat Simulasi Loncatan Elektron Bohr (Deret Balmer Hidrogen)</span>
                      <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                    </button>
                  </div>
                )}

                {/* Concise Scientific Note for Hydrogen underneath the Bohr diagram */}
                {activeElement.atomicNumber === 1 && (
                  <div className="bg-[#0D101B] border border-white/10 rounded-xl px-3.5 py-2.5 text-[11px] text-[#94A3B8] leading-relaxed">
                    <strong className="text-[#F4F1EA]">Catatan Spektroskopi:</strong>{' '}
                    {profile.scientificNoteId} Diagram transisi kulit tunggal ini berlaku khusus
                    untuk atom berelektron tunggal (Hidrogen), karena atom berelektron banyak
                    memiliki efek perisaian subkulit yang kompleks.
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
