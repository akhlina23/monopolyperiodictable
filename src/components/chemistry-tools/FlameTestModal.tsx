import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChemicalElement } from '../../types/game';
import { ELEMENTS_BY_ID, ELEMENTS_LIST } from '../../engine/gameEngine';
import { Flame, RotateCcw, Sparkles, Volume2, VolumeX, X } from 'lucide-react';
import {
  FLAME_ACTIVE_PROFILES,
  FlameTestProfile,
  getFlameTestProfile,
} from './chemistryToolsData';
import { playFlameDipSizzleSound, soundManager } from '../../utils/sound';

interface FlameTestModalProps {
  isOpen: boolean;
  initialElement: ChemicalElement;
  onClose: () => void;
  onSelectElement?: (el: ChemicalElement) => void;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  const num = parseInt(clean.length === 3 ? clean.replace(/(.)/g, '$1$1') : clean.slice(0, 6), 16);
  if (Number.isNaN(num)) return [59, 130, 246];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function lerpChannel(a: number, b: number, t: number): number {
  return Math.round(a + (b - a) * t);
}

function wavelengthToPercent(nm: number): number {
  const clamped = Math.max(380, Math.min(750, nm));
  return ((clamped - 380) / (750 - 380)) * 100;
}

interface SparkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
}

export const FlameTestModal: React.FC<FlameTestModalProps> = ({
  isOpen,
  initialElement,
  onClose,
  onSelectElement,
}) => {
  const [activeZ, setActiveZ] = useState<number>(initialElement.atomicNumber);
  const [isDipped, setIsDipped] = useState<boolean>(false);
  const [audioMuted, setAudioMuted] = useState<boolean>(() => soundManager.isMuted());
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Sync active element whenever modal opens on a new element
  useEffect(() => {
    if (isOpen) {
      setActiveZ(initialElement.atomicNumber);
      setIsDipped(false);
      setAudioMuted(soundManager.isMuted());
    }
  }, [isOpen, initialElement.atomicNumber]);

  // Escape key closes modal
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const activeElement = useMemo<ChemicalElement>(
    () => ELEMENTS_BY_ID[activeZ] ?? initialElement,
    [activeZ, initialElement]
  );

  const profile: FlameTestProfile = useMemo(
    () => getFlameTestProfile(activeElement),
    [activeElement]
  );

  const targetColorsRef = useRef({
    core: hexToRgb('#E0F2FE'),
    mantle: hexToRgb('#2563EB'),
    glow: hexToRgb('#38BDF8'),
    dipped: false,
    flameActive: false,
  });

  useEffect(() => {
    const showSampleColor = isDipped && profile.isFlameActive;
    targetColorsRef.current = {
      core: hexToRgb(showSampleColor ? profile.coreHex : '#E0F2FE'),
      mantle: hexToRgb(showSampleColor ? profile.mantleHex : '#2563EB'),
      glow: hexToRgb(showSampleColor ? profile.outerGlowHex : '#38BDF8'),
      dipped: isDipped,
      flameActive: showSampleColor,
    };
  }, [isDipped, profile]);

  // Smooth 60fps Bunsen burner flame animation on Canvas
  useEffect(() => {
    if (!isOpen) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    let time = 0;
    let curCore = [...targetColorsRef.current.core] as [number, number, number];
    let curMantle = [...targetColorsRef.current.mantle] as [number, number, number];
    let curGlow = [...targetColorsRef.current.glow] as [number, number, number];
    let sampleBlend = 0;

    const sparks: SparkParticle[] = [];

    const drawFrame = () => {
      const w = canvas.width;
      const h = canvas.height;
      const cx = w * 0.48;
      const nozzleY = h * 0.72;

      time += prefersReducedMotion ? 0.01 : 0.055;

      const target = targetColorsRef.current;
      const colorEase = 0.09;
      curCore = [
        lerpChannel(curCore[0], target.core[0], colorEase),
        lerpChannel(curCore[1], target.core[1], colorEase),
        lerpChannel(curCore[2], target.core[2], colorEase),
      ];
      curMantle = [
        lerpChannel(curMantle[0], target.mantle[0], colorEase),
        lerpChannel(curMantle[1], target.mantle[1], colorEase),
        lerpChannel(curMantle[2], target.mantle[2], colorEase),
      ];
      curGlow = [
        lerpChannel(curGlow[0], target.glow[0], colorEase),
        lerpChannel(curGlow[1], target.glow[1], colorEase),
        lerpChannel(curGlow[2], target.glow[2], colorEase),
      ];
      sampleBlend += ((target.flameActive ? 1 : 0) - sampleBlend) * 0.08;

      ctx.clearRect(0, 0, w, h);

      // Subtle darkroom radial ambient bloom tinted by flame emission
      const swayX = prefersReducedMotion ? 0 : Math.sin(time * 2.1) * 4.5 + Math.cos(time * 3.7) * 2.2;
      const flameHeight = (138 + (target.dipped ? 16 : 0)) + (prefersReducedMotion ? 0 : Math.sin(time * 4.2) * 5.5);

      const bloomGrad = ctx.createRadialGradient(
        cx + swayX * 0.6,
        nozzleY - flameHeight * 0.55,
        8,
        cx,
        nozzleY - flameHeight * 0.45,
        155 + sampleBlend * 32
      );
      bloomGrad.addColorStop(
        0,
        `rgba(${curGlow[0]}, ${curGlow[1]}, ${curGlow[2]}, ${0.34 + sampleBlend * 0.24})`
      );
      bloomGrad.addColorStop(
        0.5,
        `rgba(${curMantle[0]}, ${curMantle[1]}, ${curMantle[2]}, ${0.14 + sampleBlend * 0.1})`
      );
      bloomGrad.addColorStop(1, 'rgba(7, 8, 15, 0)');
      ctx.fillStyle = bloomGrad;
      ctx.fillRect(0, 0, w, h);

      // Outer luminous emission mantle
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const outerGrad = ctx.createLinearGradient(cx, nozzleY, cx + swayX, nozzleY - flameHeight);
      outerGrad.addColorStop(0, `rgba(37, 99, 235, 0.85)`);
      outerGrad.addColorStop(
        0.32,
        `rgba(${curMantle[0]}, ${curMantle[1]}, ${curMantle[2]}, ${0.78 + sampleBlend * 0.18})`
      );
      outerGrad.addColorStop(
        0.72,
        `rgba(${curGlow[0]}, ${curGlow[1]}, ${curGlow[2]}, ${0.65 + sampleBlend * 0.25})`
      );
      outerGrad.addColorStop(1, `rgba(${curGlow[0]}, ${curGlow[1]}, ${curGlow[2]}, 0)`);

      const outerWidth = 27 + sampleBlend * 8 + (prefersReducedMotion ? 0 : Math.sin(time * 5.3) * 1.8);
      ctx.beginPath();
      ctx.moveTo(cx - 16, nozzleY);
      ctx.bezierCurveTo(
        cx - outerWidth * 1.15,
        nozzleY - flameHeight * 0.36,
        cx - outerWidth * 0.65 + swayX * 0.7,
        nozzleY - flameHeight * 0.78,
        cx + swayX,
        nozzleY - flameHeight
      );
      ctx.bezierCurveTo(
        cx + outerWidth * 0.65 + swayX * 0.7,
        nozzleY - flameHeight * 0.78,
        cx + outerWidth * 1.15,
        nozzleY - flameHeight * 0.36,
        cx + 16,
        nozzleY
      );
      ctx.closePath();
      ctx.fillStyle = outerGrad;
      ctx.fill();

      // Secondary luminous core feather
      const midH = flameHeight * 0.74;
      const midW = outerWidth * 0.6;
      const midGrad = ctx.createLinearGradient(cx, nozzleY, cx + swayX * 0.5, nozzleY - midH);
      midGrad.addColorStop(0, 'rgba(96, 165, 250, 0.92)');
      midGrad.addColorStop(0.45, `rgba(${curCore[0]}, ${curCore[1]}, ${curCore[2]}, 0.92)`);
      midGrad.addColorStop(1, `rgba(${curMantle[0]}, ${curMantle[1]}, ${curMantle[2]}, 0.08)`);

      ctx.beginPath();
      ctx.moveTo(cx - 11, nozzleY);
      ctx.bezierCurveTo(
        cx - midW * 1.05,
        nozzleY - midH * 0.38,
        cx - midW * 0.45 + swayX * 0.45,
        nozzleY - midH * 0.76,
        cx + swayX * 0.55,
        nozzleY - midH
      );
      ctx.bezierCurveTo(
        cx + midW * 0.45 + swayX * 0.45,
        nozzleY - midH * 0.76,
        cx + midW * 1.05,
        nozzleY - midH * 0.38,
        cx + 11,
        nozzleY
      );
      ctx.closePath();
      ctx.fillStyle = midGrad;
      ctx.fill();

      // Sharp roaring inner blue primary combustion cone
      const innerH = 54 + (prefersReducedMotion ? 0 : Math.cos(time * 6.2) * 2.2);
      const innerGrad = ctx.createLinearGradient(cx, nozzleY, cx, nozzleY - innerH);
      innerGrad.addColorStop(0, 'rgba(30, 64, 175, 0.75)');
      innerGrad.addColorStop(0.55, 'rgba(56, 189, 248, 0.85)');
      innerGrad.addColorStop(1, 'rgba(224, 242, 254, 0.95)');

      ctx.beginPath();
      ctx.moveTo(cx - 10, nozzleY);
      ctx.quadraticCurveTo(cx - 6, nozzleY - innerH * 0.55, cx + swayX * 0.18, nozzleY - innerH);
      ctx.quadraticCurveTo(cx + 6, nozzleY - innerH * 0.55, cx + 10, nozzleY);
      ctx.closePath();
      ctx.fillStyle = innerGrad;
      ctx.fill();

      // Rising incandescent emission sparks when sample is dipped
      if (!prefersReducedMotion && target.dipped && Math.random() < (target.flameActive ? 0.42 : 0.14)) {
        sparks.push({
          x: cx + (Math.random() - 0.5) * 16,
          y: nozzleY - innerH - 6 + (Math.random() - 0.5) * 10,
          vx: (Math.random() - 0.5) * 0.8 + swayX * 0.04,
          vy: -(1.4 + Math.random() * 1.7),
          life: 0,
          maxLife: 28 + Math.random() * 24,
          size: 1.5 + Math.random() * 2.1,
        });
      }

      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.x += s.vx;
        s.y += s.vy;
        s.life += 1;
        if (s.life >= s.maxLife) {
          sparks.splice(i, 1);
          continue;
        }
        const alpha = (1 - s.life / s.maxLife) * 0.85;
        ctx.fillStyle = `rgba(${curCore[0]}, ${curCore[1]}, ${curCore[2]}, ${alpha})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.size * (1 - s.life / (s.maxLife * 1.4)), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Metallic Bunsen Burner Chimney, Collar, and Base
      const barrelW = 28;
      const barrelGrad = ctx.createLinearGradient(cx - barrelW / 2, 0, cx + barrelW / 2, 0);
      barrelGrad.addColorStop(0, '#334155');
      barrelGrad.addColorStop(0.35, '#94A3B8');
      barrelGrad.addColorStop(0.65, '#475569');
      barrelGrad.addColorStop(1, '#1E293B');

      // Nozzle lip
      ctx.fillStyle = '#CBD5E1';
      ctx.fillRect(cx - barrelW / 2 - 2, nozzleY - 2, barrelW + 4, 5);

      // Barrel shaft
      ctx.fillStyle = barrelGrad;
      ctx.fillRect(cx - barrelW / 2, nozzleY + 3, barrelW, 66);

      // Air intake collar & port
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(cx - barrelW / 2 - 4, nozzleY + 42, barrelW + 8, 16);
      ctx.fillStyle = '#09090D';
      ctx.beginPath();
      ctx.ellipse(cx, nozzleY + 50, 5.5, 4.2, 0, 0, Math.PI * 2);
      ctx.fill();

      // Heavy cast base
      const baseGrad = ctx.createLinearGradient(cx - 56, nozzleY + 69, cx + 56, nozzleY + 86);
      baseGrad.addColorStop(0, '#1E293B');
      baseGrad.addColorStop(0.5, '#334155');
      baseGrad.addColorStop(1, '#0F172A');
      ctx.fillStyle = baseGrad;
      ctx.beginPath();
      ctx.roundRect(cx - 56, nozzleY + 69, 112, 16, [8, 8, 3, 3]);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.12)';
      ctx.lineWidth = 1;
      ctx.stroke();

      // Gas inlet hose connector on left
      ctx.fillStyle = '#475569';
      ctx.fillRect(cx - 58, nozzleY + 56, 36, 6);

      rafId = window.requestAnimationFrame(drawFrame);
    };

    rafId = window.requestAnimationFrame(drawFrame);
    return () => window.cancelAnimationFrame(rafId);
  }, [isOpen]);

  if (!isOpen) return null;

  const handleToggleDip = () => {
    const nextDipped = !isDipped;
    setIsDipped(nextDipped);
    if (nextDipped) {
      playFlameDipSizzleSound(profile.isFlameActive);
    }
  };

  const handlePickElement = (z: number) => {
    setActiveZ(z);
    const el = ELEMENTS_BY_ID[z];
    if (el) {
      onSelectElement?.(el);
      const nextProfile = getFlameTestProfile(el);
      setIsDipped(true);
      playFlameDipSizzleSound(nextProfile.isFlameActive);
    }
  };

  const handleToggleMute = () => {
    const next = !audioMuted;
    setAudioMuted(next);
    soundManager.setMuted(next);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="flame-test-modal-title"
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
              id="flame-test-modal-title"
              className="font-display text-lg font-bold text-[#F4F1EA] flex items-center gap-2"
            >
              <Flame className="w-5 h-5 text-[#FF8733] shrink-0" />
              Uji Nyala Api · Flame Test Simulator
            </h2>
            <p className="text-xs text-[#A6A9B7] mt-0.5">
              Celupkan kawat nikrom berujung sampel garam unsur ke dalam nyala pembakar Bunsen untuk mengamati spektrum emisi atom.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleToggleMute}
              aria-label={audioMuted ? 'Aktifkan audio pembakar' : 'Bisukan audio pembakar'}
              className="p-2 rounded-lg bg-[#171925] border border-white/10 text-[#A6A9B7] hover:text-white hover:border-white/25 cursor-pointer transition-colors"
              title={audioMuted ? 'Suara dibisukan' : 'Suara pembakar aktif'}
            >
              {audioMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4 text-[#38BDF8]" />}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup simulator uji nyala api"
              className="p-2 rounded-lg bg-[#171925] border border-white/10 text-[#A6A9B7] hover:text-white hover:border-white/25 cursor-pointer transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Two-Zone Sandbox Body */}
        <div className="p-5 grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* LEFT STAGE: Bunsen Burner + Clickable Nichrome Wire + Visible Spectrum Bar */}
          <div className="lg:col-span-6 flex flex-col gap-4">
            <div className="relative rounded-xl bg-[#06070D] border border-white/10 overflow-hidden flex flex-col items-center justify-between min-h-[340px]">
              {/* Top Stage Status Readout (Unboxed Typography) */}
              <div className="w-full px-4 pt-3 flex items-center justify-between text-xs font-mono text-[#A6A9B7] z-10">
                <span>
                  Sampel: <strong className="text-[#F4F1EA]">{activeElement.symbol}</strong> ({activeElement.nameId})
                </span>
                <span className="tabular-nums" style={{ color: isDipped ? profile.badgeHex : '#60A5FA' }}>
                  {isDipped
                    ? profile.dominantWavelengthNm
                      ? `λ ≈ ${profile.dominantWavelengthNm} nm`
                      : 'Nyala Standar'
                    : 'Siap Dicelupkan'}
                </span>
              </div>

              {/* Interactive Flame & Nichrome Wire Stage */}
              <div className="relative w-full flex items-center justify-center">
                <canvas
                  ref={canvasRef}
                  width={360}
                  height={280}
                  className="w-full max-w-[360px] h-[270px] block select-none"
                />

                {/* Clickable Nichrome Wire Loop Overlay */}
                <button
                  type="button"
                  onClick={handleToggleDip}
                  aria-label={
                    isDipped
                      ? `Angkat kawat nikrom ${activeElement.symbol} dari nyala api`
                      : `Celupkan kawat nikrom ${activeElement.symbol} ke nyala api`
                  }
                  className="absolute inset-0 w-full h-full cursor-pointer group focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-[#FF8733]"
                >
                  <svg
                    viewBox="0 0 360 270"
                    className="w-full h-full pointer-events-none"
                    aria-hidden="true"
                  >
                    <g
                      style={{
                        transform: isDipped
                          ? 'translate(0px, 0px) rotate(0deg)'
                          : 'translate(54px, -24px) rotate(13deg)',
                        transformOrigin: '335px 158px',
                        transition: 'transform 420ms cubic-bezier(0.16, 1, 0.3, 1)',
                      }}
                    >
                      {/* Insulated Glass/Ceramic Rod Handle */}
                      <rect
                        x="278"
                        y="144"
                        width="72"
                        height="11"
                        rx="5.5"
                        fill="#334155"
                        stroke="#94A3B8"
                        strokeWidth="1"
                      />
                      {/* Nichrome Wire Shaft */}
                      <line
                        x1="186"
                        y1="149.5"
                        x2="278"
                        y2="149.5"
                        stroke="#CBD5E1"
                        strokeWidth="2.4"
                        strokeLinecap="round"
                      />
                      {/* Glowing Hot Nichrome Loop Tip */}
                      <circle
                        cx="178"
                        cy="149.5"
                        r="8"
                        fill={
                          isDipped
                            ? profile.isFlameActive
                              ? profile.coreHex
                              : '#FED7AA'
                            : 'rgba(203, 213, 225, 0.14)'
                        }
                        fillOpacity={isDipped ? 0.55 : 0.2}
                        stroke={isDipped ? '#FDBA74' : '#E2E8F0'}
                        strokeWidth="2.4"
                      />
                      {/* Sample Salt Bead */}
                      <circle
                        cx="174"
                        cy="149.5"
                        r="3.2"
                        fill={isDipped && profile.isFlameActive ? profile.badgeHex : '#F8FAFC'}
                      />
                    </g>
                  </svg>
                  <span className="sr-only">Klik kawat nikrom untuk mencelupkan sampel ke api Bunsen</span>
                </button>
              </div>

              {/* Action Footer inside Stage */}
              <div className="w-full px-4 pb-3 pt-1 flex items-center justify-between gap-2 z-10 border-t border-white/5 bg-[#0A0C14]/80">
                <span className="text-[11px] text-[#A6A9B7]">
                  Klik kawat nikrom atau tombol di samping
                </span>
                <button
                  type="button"
                  onClick={handleToggleDip}
                  className={`px-3.5 py-2 min-h-[38px] rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                    isDipped
                      ? 'bg-[#20222D] hover:bg-[#2C3040] text-[#F4F1EA] border border-white/15'
                      : 'bg-[#FF8733] hover:bg-[#F97316] text-[#09090D]'
                  }`}
                >
                  {isDipped ? (
                    <>
                      <RotateCcw className="w-3.5 h-3.5" />
                      Angkat Kawat
                    </>
                  ) : (
                    <>
                      <Flame className="w-3.5 h-3.5" />
                      Celupkan ke Api
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Visible Light Emission Spectrum Bar (380 - 750 nm) */}
            <div className="rounded-xl bg-[#10121B] border border-white/10 p-3.5 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#F4F1EA]">Spektrum Emisi Cahaya Tampak</span>
                <span className="font-mono text-[11px] text-[#A6A9B7] tabular-nums">
                  380 nm — 750 nm
                </span>
              </div>

              <div className="relative h-8 rounded-lg overflow-hidden border border-white/15 bg-[#07080F]">
                {/* Calibrated continuous visible spectrum backdrop (dimmed so emission lines pop) */}
                <div
                  className="absolute inset-0 opacity-25"
                  style={{
                    background:
                      'linear-gradient(90deg, #6D28D9 0%, #3B82F6 19%, #06B6D4 31%, #22C55E 44%, #EAB308 57%, #F97316 68%, #EF4444 82%, #991B1B 100%)',
                  }}
                />
                {/* Discrete atomic emission lines */}
                {isDipped && profile.spectralLinesNm.length > 0 ? (
                  profile.spectralLinesNm.map((nm) => {
                    const isPrimary = nm === profile.dominantWavelengthNm;
                    const leftPct = wavelengthToPercent(nm);
                    return (
                      <div
                        key={nm}
                        style={{
                          left: `${leftPct}%`,
                          backgroundColor: isPrimary ? profile.coreHex : profile.outerGlowHex,
                          boxShadow: `0 0 ${isPrimary ? 12 : 6}px ${profile.badgeHex}`,
                        }}
                        className={`absolute top-0 bottom-0 -translate-x-1/2 ${
                          isPrimary ? 'w-[3px]' : 'w-[2px] opacity-75'
                        }`}
                        title={`Garis emisi ${nm} nm`}
                      />
                    );
                  })
                ) : (
                  <div className="absolute inset-0 flex items-center justify-center text-[11px] font-mono text-[#A6A9B7]">
                    {isDipped
                      ? 'Tidak ada garis emisi dominan pada rentang tampak'
                      : 'Celupkan sampel untuk memunculkan garis spektrum'}
                  </div>
                )}
              </div>

              <div className="flex justify-between font-mono text-[10px] text-[#A6A9B7] tabular-nums">
                <span>400 nm (Ungu)</span>
                <span>500 nm (Hijau)</span>
                <span>600 nm (Kuning)</span>
                <span>700 nm (Merah)</span>
              </div>
            </div>
          </div>

          {/* RIGHT DECK: Flame-Active Selector + Full 118-Element Picker + ΔE = hν Explanation */}
          <div className="lg:col-span-6 flex flex-col justify-between gap-4">
            <div className="space-y-4">
              {/* Quick Flame-Active Element Buttons */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#F4F1EA]">
                    Unsur Uji Nyala Khas ({FLAME_ACTIVE_PROFILES.length} Sampel Terverifikasi)
                  </span>
                  <span className="text-[11px] font-mono text-[#A6A9B7]">Klik untuk langsung uji</span>
                </div>
                <div className="grid grid-cols-6 gap-1.5">
                  {FLAME_ACTIVE_PROFILES.map((item) => {
                    const selected = activeZ === item.atomicNumber;
                    return (
                      <button
                        key={item.atomicNumber}
                        type="button"
                        onClick={() => handlePickElement(item.atomicNumber)}
                        title={`${item.nameId} (${item.nameEn}) — ${item.colorNameId} (${item.dominantWavelengthNm} nm)`}
                        className={`min-h-[46px] rounded-lg border px-1.5 py-1 flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-all ${
                          selected
                            ? 'bg-[#191D2E] border-white/60 shadow-sm'
                            : 'bg-[#10121B] border-white/10 hover:border-white/30 hover:bg-[#171A27]'
                        }`}
                      >
                        <div className="flex items-center gap-1">
                          <span
                            className="w-2 h-2 rounded-full shrink-0"
                            style={{
                              backgroundColor: item.badgeHex,
                              boxShadow: `0 0 8px ${item.badgeHex}`,
                            }}
                          />
                          <span className="font-display text-xs font-bold text-[#F4F1EA]">
                            {item.symbol}
                          </span>
                        </div>
                        <span className="font-mono text-[9px] text-[#A6A9B7] tabular-nums">
                          {item.dominantWavelengthNm} nm
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Full 118-Element Selector Dropdown */}
              <div className="space-y-1.5">
                <label
                  htmlFor="flame-element-select"
                  className="block text-xs font-semibold text-[#A6A9B7]"
                >
                  Atau pilih unsur lain dari Tabel Periodik (1–118)
                </label>
                <select
                  id="flame-element-select"
                  value={activeZ}
                  onChange={(e) => handlePickElement(Number(e.target.value))}
                  className="w-full px-3 py-2.5 rounded-lg bg-[#10121B] border border-white/15 text-xs font-medium text-[#F4F1EA] focus:outline-none focus:border-[#286BFF]"
                >
                  {ELEMENTS_LIST.map((el) => {
                    const hasFlame = FLAME_ACTIVE_PROFILES.some(
                      (p) => p.atomicNumber === el.atomicNumber
                    );
                    return (
                      <option key={el.atomicNumber} value={el.atomicNumber} className="bg-[#10121B]">
                        {el.atomicNumber} · {el.symbol} — {el.nameId} ({el.nameEn})
                        {hasFlame ? ' ★ Uji Nyala Khas' : ''}
                      </option>
                    );
                  })}
                </select>
              </div>

              {/* Observation & Quantum Readout Card */}
              <div className="rounded-xl bg-[#10121B] border border-white/10 p-4 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs text-[#A6A9B7]">Warna Nyala Teramati</p>
                    <h3
                      className="font-display text-lg font-bold mt-0.5"
                      style={{ color: profile.badgeHex }}
                    >
                      {profile.colorNameId}
                    </h3>
                    <p className="text-xs text-[#A6A9B7]">{profile.colorNameEn}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-xs text-[#A6A9B7]">Panjang Gelombang (λ)</p>
                    <p className="font-mono text-xl font-bold text-[#F4F1EA] tabular-nums mt-0.5">
                      {profile.dominantWavelengthNm ? `${profile.dominantWavelengthNm} nm` : '—'}
                    </p>
                  </div>
                </div>

                <div className="pt-3 border-t border-white/10 space-y-1.5">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[#F4F1EA]">
                    <Sparkles className="w-3.5 h-3.5 text-[#FF8733] shrink-0" />
                    <span>Mekanisme Kuantum (ΔE = hν = hc / λ)</span>
                  </div>
                  <p className="text-xs text-[#D2D6E2] leading-relaxed">{profile.scientificNote}</p>
                </div>
              </div>
            </div>

            {/* Subtle Laboratory Tip Footer */}
            <div className="text-[11px] font-mono text-[#A6A9B7] flex items-center justify-between pt-2 border-t border-white/10">
              <span>Z = {activeElement.atomicNumber} · {activeElement.electronConfig}</span>
              <span>{profile.isFlameActive ? 'Emisi Tampak Aktif' : 'Non-Emisi Tampak'}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
