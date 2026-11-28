import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Atom,
  Box,
  Flame,
  Magnet,
  RotateCcw,
  Sparkles,
  Zap,
} from 'lucide-react';
import {
  FusionPlasmaState,
  INITIAL_FUSION_PLASMA_STATE,
  computeRequiredMagneticFieldT,
  evaluateFusionIgnition,
  stepFusionPlasma,
} from './nuclearPhysics';
import { FusionTokamak3D } from './FusionTokamak3D';
import { playCompoundReactionSound, soundManager } from '../../../utils/sound';

type FusionViewMode = '2d' | '3d';

interface CanvasFusionAnim {
  phase: 'idle' | 'approach' | 'repel' | 'fuse';
  t: number;
}

interface ActiveChainBurst {
  x: number;
  y: number;
  age: number;
  maxAge: number;
  angle: number;
}

export const NuclearFusionTab: React.FC = () => {
  const [viewMode, setViewMode] = useState<FusionViewMode>('2d');
  const [plasmaTempMK, setPlasmaTempMK] = useState<number>(125);
  const [magneticFieldT, setMagneticFieldT] = useState<number>(8.5);
  const [triggerId, setTriggerId] = useState<number>(0);
  const [plasmaState, setPlasmaState] = useState<FusionPlasmaState>(INITIAL_FUSION_PLASMA_STATE);
  const [idleNoticeKind, setIdleNoticeKind] = useState<'default' | 'coulomb' | 'reset'>('default');

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const animRef = useRef<CanvasFusionAnim>({ phase: 'idle', t: 0 });
  const plasmaRef = useRef<FusionPlasmaState>(INITIAL_FUSION_PLASMA_STATE);
  const burstsRef = useRef<ActiveChainBurst[]>([]);
  const quenchFlashRef = useRef<number>(0);

  const ignition = useMemo(
    () => evaluateFusionIgnition(plasmaTempMK, magneticFieldT),
    [plasmaTempMK, magneticFieldT]
  );

  // Live dynamic magnetic field needed for full stability (shared 1:1 between top-right HUD & bottom status text)
  const liveRequiredFieldT = useMemo(
    () => computeRequiredMagneticFieldT(plasmaTempMK, plasmaState.plasmaDensity),
    [plasmaTempMK, plasmaState.plasmaDensity]
  );

  // Escalating & Unstable Fusion Plasma Simulation Tick (100ms cadence)
  useEffect(() => {
    const interval = window.setInterval(() => {
      const prev = plasmaRef.current;
      if (!prev.isIgnited && prev.instabilityPct <= 0 && prev.fusionPowerMW <= 0 && !prev.quenched) {
        return;
      }

      const { next, newFusions, justQuenched } = stepFusionPlasma(
        prev,
        plasmaTempMK,
        magneticFieldT,
        0.1
      );
      plasmaRef.current = next;
      setPlasmaState(next);

      if (newFusions > 0 && burstsRef.current.length < 16) {
        for (let k = 0; k < Math.min(3, newFusions); k++) {
          burstsRef.current.push({
            x: (Math.random() - 0.5) * 1.15,
            y: (Math.random() - 0.5) * 0.72,
            age: 0,
            maxAge: 1.35 + Math.random() * 0.45,
            angle: Math.random() * Math.PI * 2,
          });
        }
      }

      if (justQuenched) {
        quenchFlashRef.current = 1.0;
        soundManager.play('alert');
      } else if (next.isIgnited && next.instabilityPct >= 70 && prev.instabilityPct < 70) {
        soundManager.play('alert');
      }
    }, 100);

    return () => window.clearInterval(interval);
  }, [plasmaTempMK, magneticFieldT]);

  const handleTriggerFusion = () => {
    setTriggerId((v) => v + 1);
    animRef.current = { phase: 'approach', t: 0 };

    if (ignition.canFuse) {
      const nextDensity = Math.max(plasmaRef.current.plasmaDensity, 0.34);
      const nextState: FusionPlasmaState = {
        ...plasmaRef.current,
        isIgnited: true,
        quenched: false,
        fusionCount: plasmaRef.current.fusionCount + 1,
        plasmaDensity: nextDensity,
        requiredFieldT: computeRequiredMagneticFieldT(plasmaTempMK, nextDensity),
        instabilityPct: plasmaRef.current.quenched ? 18 : plasmaRef.current.instabilityPct,
      };
      plasmaRef.current = nextState;
      setPlasmaState(nextState);
      setIdleNoticeKind('default');
      playCompoundReactionSound('combustion_flame');
      soundManager.play('income');
    } else {
      setIdleNoticeKind('coulomb');
      soundManager.play('alert');
    }
  };

  const handleResetPlasma = () => {
    plasmaRef.current = INITIAL_FUSION_PLASMA_STATE;
    setPlasmaState(INITIAL_FUSION_PLASMA_STATE);
    burstsRef.current = [];
    quenchFlashRef.current = 0;
    animRef.current = { phase: 'idle', t: 0 };
    setIdleNoticeKind('reset');
  };

  // Live bottom status text strictly synchronized with the top-right Instability HUD threshold
  const liveStatusNote = useMemo(() => {
    const reqStr = liveRequiredFieldT.toFixed(1);
    const fieldStr = magneticFieldT.toFixed(1);

    if (plasmaState.quenched) {
      return `PLASMA DISRUPTION / QUENCH! Medan magnet (${fieldStr} T) terlalu lemah untuk menahan plasma ${plasmaTempMK} Juta K (min. anti-quench 4.0 T · stabil penuh ≥ ${reqStr} T). Naikkan Tesla lalu picu ulang!`;
    }

    if (plasmaState.isIgnited) {
      if (magneticFieldT < 4.0) {
        return `BAHAYA QUENCH INSTAN (${Math.round(plasmaState.instabilityPct)}%)! Medan magnet ${fieldStr} T di bawah batas kurungan dasar 4.0 T — segera naikkan ke ≥ ${reqStr} T untuk stabilitas penuh!`;
      }
      if (magneticFieldT < liveRequiredFieldT || plasmaState.instabilityPct >= 70) {
        return `PERINGATAN INSTABILITAS (${Math.round(plasmaState.instabilityPct)}%)! Medan magnet ${fieldStr} T masih kurang — jaga > 4.0 T agar tidak quench cepat & naikkan ke ≥ ${reqStr} T untuk stabilitas penuh!`;
      }
      return `FUSI MENYALA & STABIL! Reaksi berantai D–T aktif pada ${fieldStr} T (batas anti-quench dasar ≥ 4.0 T · stabil penuh ≥ ${reqStr} T).`;
    }

    if (idleNoticeKind === 'coulomb') {
      return `TOLAKAN COULOMB! ${ignition.reasonId} (Ambang nyala ≥ 4.0 T · stabil penuh ≥ ${reqStr} T).`;
    }
    if (idleNoticeKind === 'reset') {
      return `Ruang tokamak dikosongkan. Siap memicu fusi baru (min. nyala ≥ 4.0 T · stabil penuh ≥ ${reqStr} T pada ${plasmaTempMK} Juta K).`;
    }
    return `Atur Suhu ≥ 100 Juta K & Medan Magnet ≥ 4.0 T (batas anti-quench) — butuh ≥ ${reqStr} T agar stabil penuh pada suhu ini, lalu klik "Picu Fusi".`;
  }, [
    plasmaState.quenched,
    plasmaState.isIgnited,
    plasmaState.instabilityPct,
    magneticFieldT,
    plasmaTempMK,
    liveRequiredFieldT,
    idleNoticeKind,
    ignition.reasonId,
  ]);

  // High-FPS Interactive 2D Escalating & Unstable Plasma Canvas
  useEffect(() => {
    if (viewMode !== '2d') return undefined;
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    let rafId = 0;
    let last = performance.now();
    let clock = 0;

    const motes = Array.from({ length: 68 }, (_, i) => ({
      angle: (i / 68) * Math.PI * 2,
      radiusNorm: 0.34 + ((i * 37) % 100) / 145,
      speed: (i % 2 === 0 ? 1 : -1) * (0.65 + (i % 5) * 0.28),
      size: 1.5 + (i % 3) * 1.15,
      isFuelPair: i < 24,
    }));

    const drawNucleon = (x: number, y: number, r: number, isProton: boolean) => {
      const grad = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.15, x, y, r);
      if (isProton) {
        grad.addColorStop(0, '#FCA5A5');
        grad.addColorStop(0.55, '#EF4444');
        grad.addColorStop(1, '#991B1B');
      } else {
        grad.addColorStop(0, '#E2E8F0');
        grad.addColorStop(0.6, '#94A3B8');
        grad.addColorStop(1, '#475569');
      }
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.lineWidth = 1;
      ctx.stroke();
    };

    const drawDeuterium = (x: number, y: number, scale = 1) => {
      const r = 8.2 * scale;
      drawNucleon(x - 6.5 * scale, y, r, true);
      drawNucleon(x + 6.5 * scale, y, r, false);
      if (scale >= 0.85) {
        ctx.fillStyle = '#F8FAFC';
        ctx.font = '700 10px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('²₁H (D)', x, y - 16);
      }
    };

    const drawTritium = (x: number, y: number, scale = 1) => {
      const r = 8.2 * scale;
      drawNucleon(x, y - 6.5 * scale, r, true);
      drawNucleon(x - 7 * scale, y + 5.5 * scale, r, false);
      drawNucleon(x + 7 * scale, y + 5.5 * scale, r, false);
      if (scale >= 0.85) {
        ctx.fillStyle = '#F8FAFC';
        ctx.font = '700 10px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('³₁H (T)', x, y - 20);
      }
    };

    const drawHelium4 = (x: number, y: number, scale = 1) => {
      const r = 8 * scale;
      drawNucleon(x - 6.5 * scale, y - 5.5 * scale, r, true);
      drawNucleon(x + 6.5 * scale, y + 5.5 * scale, r, true);
      drawNucleon(x + 6.5 * scale, y - 5.5 * scale, r, false);
      drawNucleon(x - 6.5 * scale, y + 5.5 * scale, r, false);
      if (scale >= 0.85) {
        ctx.fillStyle = '#86EFAC';
        ctx.font = '800 11px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('⁴₂He', x, y - 19);
      }
    };

    const render = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      clock += dt;

      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = canvas.clientWidth || 640;
      const h = canvas.clientHeight || 300;
      if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
      }

      const pState = plasmaRef.current;
      const instab = pState.instabilityPct / 100;
      const density = pState.plasmaDensity;
      const isIgnited = pState.isIgnited;
      quenchFlashRef.current = Math.max(0, quenchFlashRef.current - dt * 1.25);

      ctx.save();
      ctx.scale(dpr, dpr);

      // Erratic plasma center wobble when MHD instability builds
      const wobbleX = Math.sin(clock * 17.3) * instab * instab * 18;
      const wobbleY = Math.cos(clock * 21.1) * instab * instab * 12;
      const cx = w / 2 + wobbleX;
      const cy = h / 2 + wobbleY;
      const tempRatio = (plasmaTempMK - 10) / 240;
      const fieldRatio = (magneticFieldT - 1) / 13;

      // Dark Obsidian Space Chamber Background
      ctx.fillStyle = '#07080F';
      ctx.fillRect(0, 0, w, h);

      // Tokamak Metallic Wall Boundary Ellipse
      const wallRx = w * 0.46;
      const wallRy = h * 0.44;
      ctx.beginPath();
      ctx.ellipse(w / 2, h / 2, wallRx, wallRy, 0, 0, Math.PI * 2);
      ctx.strokeStyle =
        pState.wallSparkIntensity > 0.2 || quenchFlashRef.current > 0.1
          ? `rgba(249, 115, 22, ${0.45 + pState.wallSparkIntensity * 0.5})`
          : 'rgba(148, 163, 184, 0.22)';
      ctx.lineWidth = 3;
      ctx.stroke();

      // Ambient Plasma Core Halo (brightens & shifts hot white-cyan/amber with escalation & instability)
      const confRadius = Math.min(w, h) * (0.42 - fieldRatio * 0.11 + (isIgnited ? density * 0.06 : 0));
      const halo = ctx.createRadialGradient(cx, cy, 10, cx, cy, confRadius * 1.55);
      const brightness = Math.min(0.82, 0.18 + tempRatio * 0.24 + (isIgnited ? density * 0.35 : 0));
      if (instab > 0.62) {
        halo.addColorStop(0, `rgba(251, 146, 60, ${brightness})`);
        halo.addColorStop(0.55, `rgba(239, 68, 68, ${brightness * 0.45})`);
      } else if (isIgnited || ignition.canFuse) {
        halo.addColorStop(0, `rgba(125, 211, 252, ${brightness})`);
        halo.addColorStop(0.55, `rgba(56, 189, 248, ${brightness * 0.45})`);
      } else {
        halo.addColorStop(0, `rgba(139, 92, 246, ${brightness})`);
      }
      halo.addColorStop(1, 'rgba(7, 8, 15, 0)');
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, w, h);

      // Flickering Magnetic Confinement Rings (warp & flicker as instability climbs)
      for (let ring = 0; ring < 3; ring++) {
        const flicker =
          instab > 0.35 ? 0.35 + 0.65 * Math.abs(Math.sin(clock * (18 + ring * 9))) : 1;
        const warp = Math.sin(clock * 14 + ring * 2) * instab * 14;
        ctx.beginPath();
        ctx.ellipse(
          cx + warp * 0.35,
          cy - warp * 0.25,
          Math.max(20, confRadius * (0.82 + ring * 0.22) + warp),
          Math.max(20, confRadius * (0.58 + ring * 0.16) - warp * 0.5),
          instab * Math.sin(clock * 9 + ring) * 0.22,
          0,
          Math.PI * 2
        );
        ctx.strokeStyle =
          instab > 0.65
            ? `rgba(251, 146, 60, ${(0.2 + fieldRatio * 0.45) * flicker})`
            : `rgba(56, 189, 248, ${(0.16 + fieldRatio * 0.38 - ring * 0.04) * flicker})`;
        ctx.lineWidth = 1.4 + fieldRatio * 1.4;
        ctx.setLineDash(instab > 0.5 ? [5, 8] : [9, 6]);
        ctx.lineDashOffset = -clock * (32 + magneticFieldT * 7 + instab * 65);
        ctx.stroke();
      }
      ctx.setLineDash([]);

      // Escalating Swirling Plasma Motes & Continuously Spawning D/T Nuclei
      const activeMotes = isIgnited
        ? Math.min(motes.length, Math.round(28 + density * (motes.length - 28)))
        : 34;
      for (let i = 0; i < activeMotes; i++) {
        const m = motes[i];
        const a = m.angle + clock * m.speed * (0.7 + tempRatio * 2.5 + (isIgnited ? density * 1.2 : 0));
        const turb = Math.sin(clock * 16 + i) * instab * 18;
        const rx = confRadius * m.radiusNorm * 1.25 + turb;
        const ry = confRadius * m.radiusNorm * 0.85 - turb * 0.6;
        const px = cx + Math.cos(a) * rx;
        const py = cy + Math.sin(a) * ry;

        if (isIgnited && m.isFuelPair && i < Math.round(6 + density * 16)) {
          // Small escalating D & T fuel nuclei swarming the core
          if (i % 2 === 0) drawDeuterium(px, py, 0.52);
          else drawTritium(px, py, 0.52);
        } else {
          ctx.beginPath();
          ctx.arc(px, py, m.size * (isIgnited ? 1 + density * 0.45 : 1), 0, Math.PI * 2);
          ctx.fillStyle =
            instab > 0.65
              ? 'rgba(253, 186, 116, 0.72)'
              : isIgnited
                ? 'rgba(186, 230, 253, 0.78)'
                : 'rgba(196, 181, 253, 0.48)';
          ctx.fill();
        }
      }

      // Continuous Escalating Chain Fusion Bursts (He-4 + Fast Neutron + Expanding Shockwave)
      const bursts = burstsRef.current;
      for (let i = bursts.length - 1; i >= 0; i--) {
        const b = bursts[i];
        b.age += dt;
        if (b.age >= b.maxAge) {
          bursts.splice(i, 1);
          continue;
        }
        const k = b.age / b.maxAge;
        const bx = cx + b.x * confRadius * 0.85;
        const by = cy + b.y * confRadius * 0.65;

        // Luminous flash
        if (k < 0.25) {
          const fa = 1 - k / 0.25;
          const g = ctx.createRadialGradient(bx, by, 2, bx, by, 42 * (0.4 + k * 2.5));
          g.addColorStop(0, `rgba(255, 255, 255, ${fa})`);
          g.addColorStop(0.5, `rgba(56, 189, 248, ${fa * 0.7})`);
          g.addColorStop(1, 'rgba(56, 189, 248, 0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(bx, by, 54, 0, Math.PI * 2);
          ctx.fill();
        }

        // Shockwave ring
        ctx.beginPath();
        ctx.arc(bx, by, 8 + k * 66, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(125, 211, 252, ${Math.max(0, 0.75 * (1 - k))})`;
        ctx.lineWidth = 2.2 * (1 - k * 0.6);
        ctx.stroke();

        // Recoiling He-4 & fast yellow neutron streak
        const hx = bx - Math.cos(b.angle) * k * 34;
        const hy = by - Math.sin(b.angle) * k * 34;
        drawHelium4(hx, hy, 0.55);

        const nx = bx + Math.cos(b.angle) * k * 120;
        const ny = by + Math.sin(b.angle) * k * 120;
        ctx.strokeStyle = `rgba(250, 204, 21, ${Math.max(0, 0.85 * (1 - k))})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(bx + Math.cos(b.angle) * Math.max(0, k - 0.16) * 120, by + Math.sin(b.angle) * Math.max(0, k - 0.16) * 120);
        ctx.lineTo(nx, ny);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(nx, ny, 4, 0, Math.PI * 2);
        ctx.fillStyle = '#FEF08A';
        ctx.fill();
      }

      // Warning Sparks Flashing Against Tokamak Wall When Instability > 52%
      if (pState.wallSparkIntensity > 0.05) {
        const sparkCount = Math.round(4 + pState.wallSparkIntensity * 12);
        for (let s = 0; s < sparkCount; s++) {
          const ang = ((s * 2.39996 + Math.floor(clock * 14) * 0.7) % (Math.PI * 2));
          const sx = w / 2 + Math.cos(ang) * wallRx;
          const sy = h / 2 + Math.sin(ang) * wallRy;
          ctx.strokeStyle = `rgba(253, 186, 116, ${0.45 + pState.wallSparkIntensity * 0.55})`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(
            sx - Math.cos(ang) * (12 + Math.random() * 18) + (Math.random() - 0.5) * 14,
            sy - Math.sin(ang) * (12 + Math.random() * 18) + (Math.random() - 0.5) * 14
          );
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(sx, sy, 3.2, 0, Math.PI * 2);
          ctx.fillStyle = '#FFF7ED';
          ctx.fill();
        }
      }

      // Hero Single-Trigger Choreography (Approach / Repel / Initial Ignition Flash)
      const anim = animRef.current;
      if (anim.phase === 'approach') {
        anim.t += dt;
        const k = Math.min(1, anim.t / 0.58);
        const ease = k * k;
        const dist = (1 - ease) * (w * 0.28) + 18;
        drawDeuterium(cx - dist, cy);
        drawTritium(cx + dist, cy);
        if (k >= 1) {
          anim.phase = ignition.canFuse ? 'fuse' : 'repel';
          anim.t = 0;
        }
      } else if (anim.phase === 'repel') {
        anim.t += dt;
        const k = Math.min(1, anim.t / 1.3);
        const dist = 24 + Math.pow(k, 0.65) * (w * 0.28);
        const deflectionY = Math.sin(k * Math.PI * 0.6) * 34;
        if (k < 0.45) {
          const alpha = 1 - k / 0.45;
          ctx.strokeStyle = `rgba(250, 204, 21, ${alpha})`;
          ctx.lineWidth = 2.5;
          for (let s = -2; s <= 2; s++) {
            ctx.beginPath();
            ctx.moveTo(cx, cy);
            ctx.lineTo(cx + s * 14, cy + (s % 2 === 0 ? -24 : 24));
            ctx.stroke();
          }
          ctx.fillStyle = `rgba(253, 224, 71, ${alpha})`;
          ctx.font = '800 12px monospace';
          ctx.textAlign = 'center';
          ctx.fillText('TOLAKAN COULOMB (+ ↔ +)', cx, cy - 36);
        }
        drawDeuterium(cx - dist, cy - deflectionY);
        drawTritium(cx + dist, cy + deflectionY);
        if (k >= 1) {
          anim.phase = 'idle';
          anim.t = 0;
        }
      } else if (anim.phase === 'fuse') {
        anim.t += dt;
        const k = Math.min(1, anim.t / 1.8);
        if (k < 0.35) {
          const flashAlpha = 1 - k / 0.35;
          const fg = ctx.createRadialGradient(cx, cy, 4, cx, cy, 130 * (0.4 + k * 2));
          fg.addColorStop(0, `rgba(255, 255, 255, ${flashAlpha})`);
          fg.addColorStop(0.45, `rgba(56, 189, 248, ${flashAlpha * 0.85})`);
          fg.addColorStop(1, 'rgba(56, 189, 248, 0)');
          ctx.fillStyle = fg;
          ctx.fillRect(0, 0, w, h);
        }
        const waveR = 16 + k * Math.max(w, h) * 0.52;
        ctx.beginPath();
        ctx.arc(cx, cy, waveR, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(56, 189, 248, ${Math.max(0, 1 - k)})`;
        ctx.lineWidth = 4.5 * (1 - k * 0.7);
        ctx.stroke();
        drawHelium4(cx - k * 74, cy + k * 18);
        const nx = cx + k * (w * 0.4);
        const ny = cy - k * 44;
        ctx.beginPath();
        ctx.arc(nx, ny, 7, 0, Math.PI * 2);
        ctx.fillStyle = '#FDE047';
        ctx.fill();
        ctx.fillStyle = `rgba(254, 240, 138, ${Math.max(0, 1.15 - k)})`;
        ctx.font = '800 13px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('⚡ +17,6 MeV · RANTAI FUSI AKTIF', cx, cy + 72);
        if (k >= 1) {
          anim.phase = 'idle';
          anim.t = 0;
        }
      } else if (!isIgnited) {
        // Idle thermal oscillation of D & T nuclei
        const jitterAmp = 4 + tempRatio * 10;
        const sep = confRadius * 0.62;
        const dx = Math.sin(clock * (3 + tempRatio * 7)) * jitterAmp;
        const dy = Math.cos(clock * (2.6 + tempRatio * 6)) * jitterAmp;
        drawDeuterium(cx - sep + dx, cy + dy);
        drawTritium(cx + sep - dx, cy - dy);
      }

      // Plasma Disruption / Quench Full-Chamber Flash Overlay
      if (quenchFlashRef.current > 0.02) {
        ctx.fillStyle = `rgba(239, 68, 68, ${quenchFlashRef.current * 0.42})`;
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = `rgba(254, 226, 226, ${Math.min(1, quenchFlashRef.current * 1.4)})`;
        ctx.font = '900 16px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('⚠ PLASMA DISRUPTION / QUENCH!', w / 2, h / 2);
      }

      ctx.restore();
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [viewMode, plasmaTempMK, magneticFieldT, ignition.canFuse]);

  const instabColor =
    plasmaState.instabilityPct >= 70
      ? 'text-red-400'
      : plasmaState.instabilityPct >= 42
        ? 'text-amber-300'
        : 'text-emerald-300';
  const instabBarHex =
    plasmaState.instabilityPct >= 70
      ? '#EF4444'
      : plasmaState.instabilityPct >= 42
        ? '#F59E0B'
        : '#32C48D';

  return (
    <div className="flex-1 min-h-0 flex flex-col lg:flex-row gap-3.5 overflow-y-auto p-3.5">
      {/* LEFT / MAIN: Dual 2D Canvas + 3D Tokamak Simulator */}
      <div className="flex-1 min-w-0 flex flex-col gap-3">
        {/* Top Mode Toggle + Live Fusion Telemetry Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex rounded-lg bg-[#090B12] border border-white/10 p-0.5 text-xs font-bold">
            <button
              type="button"
              onClick={() => setViewMode('2d')}
              className={`px-3 py-1.5 rounded-md flex items-center gap-1.5 cursor-pointer transition-colors ${
                viewMode === '2d'
                  ? 'bg-[#286BFF] text-white'
                  : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>2D Plasma Canvas</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('3d')}
              className={`px-3 py-1.5 rounded-md flex items-center gap-1.5 cursor-pointer transition-colors ${
                viewMode === '3d'
                  ? 'bg-[#286BFF] text-white'
                  : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              <Box className="w-3.5 h-3.5" />
              <span>3D Tokamak WebGL</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 text-xs font-mono tabular-nums">
            <span
              className={`px-2 py-0.5 rounded border text-[11px] font-extrabold ${
                plasmaState.quenched
                  ? 'bg-red-500/20 border-red-400/50 text-red-300'
                  : plasmaState.isIgnited
                    ? plasmaState.instabilityPct >= 70
                      ? 'bg-amber-500/20 border-amber-400/50 text-amber-200'
                      : 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300'
                    : 'bg-slate-800/70 border-white/10 text-slate-300'
              }`}
            >
              {plasmaState.quenched
                ? 'PLASMA QUENCH'
                : plasmaState.isIgnited
                  ? plasmaState.instabilityPct >= 70
                    ? 'PLASMA TIDAK STABIL'
                    : 'RANTAI FUSI AKTIF'
                  : ignition.statusLabelId}
            </span>
            <span className="text-[#FDE047] font-bold">{plasmaState.fusionPowerMW} MW</span>
            <span className="text-white/20">·</span>
            <span className="text-[#7DD3FC]">
              Fusi: <strong>{plasmaState.fusionCount}</strong>
            </span>
          </div>
        </div>

        {/* Viewport Container */}
        <div className="relative w-full h-[290px] sm:h-[330px] rounded-xl overflow-hidden border border-white/12 bg-[#07080F] shrink-0">
          {viewMode === '2d' ? (
            <canvas ref={canvasRef} className="w-full h-full block" />
          ) : (
            <FusionTokamak3D
              plasmaTempMK={plasmaTempMK}
              magneticFieldT={magneticFieldT}
              triggerId={triggerId}
              plasmaState={plasmaState}
            />
          )}

          {/* Top-Left Threshold & Density Badge */}
          <div className="pointer-events-none absolute top-2.5 left-3 bg-[#09090D]/85 border border-white/10 rounded-lg px-2.5 py-1 text-[10px] font-mono text-[#CBD5E1] tabular-nums">
            Ambang: ≥ 100 Juta K · Min. 4.0 T · Densitas: {Math.round(plasmaState.plasmaDensity * 100)}%
          </div>

          {/* Top-Right Instability % Live Meter */}
          <div className="pointer-events-none absolute top-2.5 right-3 bg-[#09090D]/88 border border-white/12 rounded-lg px-2.5 py-1.5 w-48">
            <div className="flex items-center justify-between text-[10px] font-mono font-bold">
              <span className="inline-flex items-center gap-1 text-[#CBD5E1]">
                <Activity className="w-3 h-3 text-[#FF8733]" />
                Instability
              </span>
              <span className={`tabular-nums ${instabColor}`}>
                {Math.round(plasmaState.instabilityPct)}%
              </span>
            </div>
            <div className="mt-1 h-1.5 rounded-full bg-[#181D2D] overflow-hidden">
              <div
                className="h-full transition-all duration-150"
                style={{
                  width: `${Math.min(100, Math.round(plasmaState.instabilityPct))}%`,
                  backgroundColor: instabBarHex,
                }}
              />
            </div>
            <div className="mt-1 text-[9px] font-mono text-[#94A3B8] flex justify-between gap-1 tabular-nums">
              <span>Stabil: ≥ {liveRequiredFieldT.toFixed(1)} T</span>
              {magneticFieldT < 4.0 ? (
                <span className="text-red-400 font-bold">Quench! (&lt;4.0 T)</span>
              ) : magneticFieldT < liveRequiredFieldT && plasmaState.isIgnited ? (
                <span className="text-amber-300 font-bold">Kurang T!</span>
              ) : plasmaState.isIgnited ? (
                <span className="text-emerald-300 font-bold">Terkendali</span>
              ) : (
                <span className="text-slate-400">Anti-Quench ≥ 4.0 T</span>
              )}
            </div>
          </div>
        </div>

        {/* Interactive Controls Deck */}
        <div className="rounded-xl bg-[#0B0D15] border border-white/10 p-3.5 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Suhu Plasma Slider */}
            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1.5 font-bold text-[#F4F1EA]">
                  <Flame className="w-3.5 h-3.5 text-[#FF8733]" />
                  Suhu Plasma
                </span>
                <span className="font-mono font-extrabold text-[#FDE047] tabular-nums">
                  {plasmaTempMK} Juta K
                </span>
              </div>
              <input
                type="range"
                aria-label="Slider Suhu Plasma dalam Juta Kelvin"
                min={10}
                max={250}
                step={5}
                value={plasmaTempMK}
                onChange={(e) => setPlasmaTempMK(Number(e.target.value))}
                className="w-full h-1.5 rounded-lg cursor-pointer accent-[#FF8733]"
              />
              <div className="flex justify-between text-[10px] font-mono text-[#64748B]">
                <span>10 Juta K</span>
                <span>100 Juta K (Ambang)</span>
                <span>250 Juta K</span>
              </div>
            </div>

            {/* Medan Magnet Slider */}
            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1.5 font-bold text-[#F4F1EA]">
                  <Magnet className="w-3.5 h-3.5 text-[#38BDF8]" />
                  Medan Magnet
                </span>
                <span className="font-mono font-extrabold text-[#7DD3FC] tabular-nums">
                  {magneticFieldT.toFixed(1)} Tesla
                </span>
              </div>
              <input
                type="range"
                aria-label="Slider Medan Magnet dalam Tesla"
                min={1}
                max={14}
                step={0.5}
                value={magneticFieldT}
                onChange={(e) => setMagneticFieldT(Number(e.target.value))}
                className="w-full h-1.5 rounded-lg cursor-pointer accent-[#38BDF8]"
              />
              <div className="flex justify-between text-[10px] font-mono text-[#64748B]">
                <span>1.0 T (Quench)</span>
                <span>4.0 T (Min. Nyala)</span>
                <span>14.0 T (Stabil Maks)</span>
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-2 border-t border-white/10">
            <p className="text-xs text-[#CBD5E1] leading-relaxed flex items-start gap-1.5">
              {plasmaState.quenched ||
              plasmaState.instabilityPct >= 70 ||
              (plasmaState.isIgnited && magneticFieldT < liveRequiredFieldT) ? (
                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              ) : null}
              <span>{liveStatusNote}</span>
            </p>
            <div className="flex items-center gap-2 shrink-0">
              {(plasmaState.isIgnited || plasmaState.quenched || plasmaState.fusionCount > 0) && (
                <button
                  type="button"
                  onClick={handleResetPlasma}
                  className="px-3 py-2 rounded-lg bg-[#161B2B] hover:bg-[#222A42] border border-white/12 text-[#CBD5E1] font-bold text-xs flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleTriggerFusion}
                className="px-4 py-2 rounded-lg bg-[#FF8733] hover:bg-[#FF9955] text-[#09090D] font-display font-extrabold text-xs flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <Zap className="w-3.5 h-3.5" />
                <span>{plasmaState.isIgnited ? 'Suntik Bahan Bakar D–T' : 'Picu Fusi'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* RIGHT: Scientific Indonesian Explanation Panel */}
      <aside className="w-full lg:w-[330px] shrink-0 rounded-xl bg-[#0D101B] border border-white/10 p-4 space-y-3.5">
        <div className="flex items-center gap-2 pb-2 border-b border-white/10">
          <Atom className="w-4 h-4 text-[#38BDF8]" />
          <h3 className="text-sm font-display font-bold text-[#F4F1EA]">
            Fisika Fusi Nuklir (D–T)
          </h3>
        </div>

        <div className="rounded-lg bg-[#070910] border border-white/10 p-3 text-center">
          <div className="text-[10px] uppercase tracking-wider font-bold text-[#94A3B8]">
            Persamaan Reaksi Fusi
          </div>
          <div className="mt-1 font-mono text-xs sm:text-sm font-extrabold text-[#FDE68A]">
            ²₁H + ³₁H → ⁴₂He + ¹₀n + 17,6 MeV
          </div>
        </div>

        <div className="space-y-2.5 text-xs text-[#CBD5E1] leading-relaxed">
          <div>
            <h4 className="font-bold text-[#F4F1EA] text-[11px] uppercase tracking-wider">
              1. Defek Massa &amp; E = mc²
            </h4>
            <p className="mt-0.5">
              Total massa produk (⁴₂He + ¹₀n) lebih kecil sekitar{' '}
              <span className="font-mono text-[#7DD3FC]">Δm = 0,01888 sma</span>. Selisih massa
              tersebut berubah langsung menjadi energi kinetik{' '}
              <span className="font-mono text-[#32C48D] font-bold">17,6 MeV</span> per reaksi.
            </p>
          </div>

          <div>
            <h4 className="font-bold text-[#F4F1EA] text-[11px] uppercase tracking-wider">
              2. Eskalasi Rantai &amp; Instabilitas Plasma
            </h4>
            <p className="mt-0.5">
              Setelah menyala di atas <span className="font-mono text-[#FF8733]">100 Juta K</span>,
              kepadatan plasma dan daya <span className="font-mono text-[#FDE047]">MW</span> terus
              meningkat. Semakin panas plasma, semakin kuat tekanan magnetohidrodinamika (MHD) yang
              memicu goyangan cincin plasma.
            </p>
          </div>

          <div>
            <h4 className="font-bold text-[#F4F1EA] text-[11px] uppercase tracking-wider">
              3. Kurungan Magnetik &amp; Plasma Quench
            </h4>
            <p className="mt-0.5">
              Jika medan magnet (<span className="font-mono text-[#7DD3FC]">Tesla</span>) tidak
              cukup kuat menahan plasma panas, plasma menyentuh dinding ruang vakum, memercikkan
              bunga api, dan padam seketika (<span className="font-mono text-red-300">Plasma Quench</span>).
            </p>
          </div>
        </div>
      </aside>
    </div>
  );
};
