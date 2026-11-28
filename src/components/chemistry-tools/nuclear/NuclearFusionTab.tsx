import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Atom, Box, Flame, Magnet, Sparkles, Zap } from 'lucide-react';
import { evaluateFusionIgnition } from './nuclearPhysics';
import { FusionTokamak3D } from './FusionTokamak3D';
import { playCompoundReactionSound, soundManager } from '../../../utils/sound';

type FusionViewMode = '2d' | '3d';

interface CanvasFusionAnim {
  phase: 'idle' | 'approach' | 'repel' | 'fuse';
  t: number; // elapsed sec in current phase
}

export const NuclearFusionTab: React.FC = () => {
  const [viewMode, setViewMode] = useState<FusionViewMode>('2d');
  const [plasmaTempMK, setPlasmaTempMK] = useState<number>(115);
  const [magneticFieldT, setMagneticFieldT] = useState<number>(8.5);
  const [triggerId, setTriggerId] = useState<number>(0);
  const [fusionCount, setFusionCount] = useState<number>(0);
  const [lastEventNote, setLastEventNote] = useState<string>(
    'Atur Suhu Plasma & Medan Magnet lalu klik "Picu Fusi" untuk menguji tumbukan Deuterium + Tritium.'
  );

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const animRef = useRef<CanvasFusionAnim>({ phase: 'idle', t: 0 });

  const ignition = useMemo(
    () => evaluateFusionIgnition(plasmaTempMK, magneticFieldT),
    [plasmaTempMK, magneticFieldT]
  );

  const handleTriggerFusion = () => {
    setTriggerId((v) => v + 1);
    animRef.current = { phase: 'approach', t: 0 };
    if (ignition.canFuse) {
      setFusionCount((c) => c + 1);
      setLastEventNote(
        `FUSI BERHASIL! ²₁H + ³₁H → ⁴₂He + ¹₀n melepaskan +17,6 MeV (defek massa 0,01888 sma).`
      );
      playCompoundReactionSound('combustion_flame');
      soundManager.play('income');
    } else {
      setLastEventNote(
        `TOLAKAN COULOMB! ${ignition.reasonId}`
      );
      soundManager.play('alert');
    }
  };

  // High-FPS Interactive 2D Glowing Plasma Canvas
  useEffect(() => {
    if (viewMode !== '2d') return undefined;
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    let rafId = 0;
    let last = performance.now();
    let clock = 0;

    // Seed ambient swirling plasma motes
    const motes = Array.from({ length: 42 }, (_, i) => ({
      angle: (i / 42) * Math.PI * 2,
      radiusNorm: 0.45 + ((i * 37) % 100) / 180,
      speed: 0.7 + (i % 5) * 0.25,
      size: 1.5 + (i % 3) * 1.1,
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

    const drawDeuterium = (x: number, y: number) => {
      drawNucleon(x - 7, y, 8.5, true);
      drawNucleon(x + 7, y, 8.5, false);
      ctx.fillStyle = '#F8FAFC';
      ctx.font = '700 10px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('²₁H (D)', x, y - 16);
    };

    const drawTritium = (x: number, y: number) => {
      drawNucleon(x, y - 7, 8.5, true);
      drawNucleon(x - 7.5, y + 6, 8.5, false);
      drawNucleon(x + 7.5, y + 6, 8.5, false);
      ctx.fillStyle = '#F8FAFC';
      ctx.font = '700 10px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('³₁H (T)', x, y - 20);
    };

    const drawHelium4 = (x: number, y: number) => {
      drawNucleon(x - 7, y - 6, 8.5, true);
      drawNucleon(x + 7, y + 6, 8.5, true);
      drawNucleon(x + 7, y - 6, 8.5, false);
      drawNucleon(x - 7, y + 6, 8.5, false);
      ctx.fillStyle = '#86EFAC';
      ctx.font = '800 11px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('⁴₂He (Helium-4)', x, y - 20);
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

      ctx.save();
      ctx.scale(dpr, dpr);

      const cx = w / 2;
      const cy = h / 2;
      const tempRatio = (plasmaTempMK - 10) / 240;
      const fieldRatio = (magneticFieldT - 1) / 13;

      // Dark Obsidian Space Chamber Background
      ctx.fillStyle = '#07080F';
      ctx.fillRect(0, 0, w, h);

      // Ambient Plasma Core Halo
      const confRadius = Math.min(w, h) * (0.43 - fieldRatio * 0.12);
      const halo = ctx.createRadialGradient(cx, cy, 10, cx, cy, confRadius * 1.45);
      halo.addColorStop(
        0,
        ignition.canFuse
          ? `rgba(56, 189, 248, ${0.22 + tempRatio * 0.25})`
          : `rgba(139, 92, 246, ${0.14 + tempRatio * 0.18})`
      );
      halo.addColorStop(1, 'rgba(7, 8, 15, 0)');
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, w, h);

      // Magnetic Confinement Rings (tighter & brighter with higher Tesla!)
      for (let ring = 0; ring < 3; ring++) {
        ctx.beginPath();
        ctx.ellipse(
          cx,
          cy,
          confRadius * (0.82 + ring * 0.22),
          confRadius * (0.58 + ring * 0.16),
          0,
          0,
          Math.PI * 2
        );
        ctx.strokeStyle = `rgba(56, 189, 248, ${0.14 + fieldRatio * 0.34 - ring * 0.05})`;
        ctx.lineWidth = 1.4 + fieldRatio * 1.4;
        ctx.setLineDash([8, 6]);
        ctx.lineDashOffset = -clock * (30 + magneticFieldT * 6);
        ctx.stroke();
      }
      ctx.setLineDash([]);

      // Swirling Plasma Particles
      for (const m of motes) {
        const a = m.angle + clock * m.speed * (0.6 + tempRatio * 2.4);
        const rx = confRadius * m.radiusNorm * 1.25;
        const ry = confRadius * m.radiusNorm * 0.85;
        const px = cx + Math.cos(a) * rx;
        const py = cy + Math.sin(a) * ry;
        ctx.beginPath();
        ctx.arc(px, py, m.size, 0, Math.PI * 2);
        ctx.fillStyle = ignition.canFuse
          ? 'rgba(125, 211, 252, 0.55)'
          : 'rgba(196, 181, 253, 0.45)';
        ctx.fill();
      }

      // Advance Fusion Trigger Choreography
      const anim = animRef.current;
      if (anim.phase === 'approach') {
        anim.t += dt;
        const k = Math.min(1, anim.t / 0.65);
        const ease = k * k;
        const dist = (1 - ease) * (w * 0.30) + 18;
        drawDeuterium(cx - dist, cy);
        drawTritium(cx + dist, cy);

        // Motion trails
        ctx.strokeStyle = 'rgba(255, 135, 51, 0.45)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx - dist - 42, cy);
        ctx.lineTo(cx - dist - 14, cy);
        ctx.moveTo(cx + dist + 42, cy);
        ctx.lineTo(cx + dist + 14, cy);
        ctx.stroke();

        if (k >= 1) {
          anim.phase = ignition.canFuse ? 'fuse' : 'repel';
          anim.t = 0;
        }
      } else if (anim.phase === 'repel') {
        anim.t += dt;
        const k = Math.min(1, anim.t / 1.35);
        const dist = 24 + Math.pow(k, 0.65) * (w * 0.30);
        const deflectionY = Math.sin(k * Math.PI * 0.6) * 34;

        // Electrostatic Coulomb repulsion spark arcs at impact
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
        const k = Math.min(1, anim.t / 2.2);

        // Brilliant Fusion Flash
        if (k < 0.35) {
          const flashAlpha = 1 - k / 0.35;
          const fg = ctx.createRadialGradient(cx, cy, 4, cx, cy, 130 * (0.4 + k * 2));
          fg.addColorStop(0, `rgba(255, 255, 255, ${flashAlpha})`);
          fg.addColorStop(0.45, `rgba(56, 189, 248, ${flashAlpha * 0.85})`);
          fg.addColorStop(1, 'rgba(56, 189, 248, 0)');
          ctx.fillStyle = fg;
          ctx.fillRect(0, 0, w, h);
        }

        // Expanding 17.6 MeV Energy Shockwave Ring
        const waveR = 16 + k * Math.max(w, h) * 0.55;
        ctx.beginPath();
        ctx.arc(cx, cy, waveR, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(56, 189, 248, ${Math.max(0, 1 - k)})`;
        ctx.lineWidth = 5 * (1 - k * 0.7);
        ctx.stroke();

        // Second golden shockwave echo
        ctx.beginPath();
        ctx.arc(cx, cy, waveR * 0.72, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(250, 204, 21, ${Math.max(0, 0.85 - k)})`;
        ctx.lineWidth = 2.5;
        ctx.stroke();

        // Recoiling Helium-4 Nucleus (slower, heavier: 3.5 MeV)
        drawHelium4(cx - k * 78, cy + k * 18);

        // Ejected High-Speed Neutron (14.1 MeV — 4× faster!)
        const nx = cx + k * (w * 0.42);
        const ny = cy - k * 48;
        ctx.strokeStyle = 'rgba(250, 204, 21, 0.65)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(cx + Math.max(0, k - 0.14) * (w * 0.42), cy - Math.max(0, k - 0.14) * 48);
        ctx.lineTo(nx, ny);
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(nx, ny, 7.5, 0, Math.PI * 2);
        ctx.fillStyle = '#FDE047';
        ctx.fill();
        ctx.fillStyle = '#FEF08A';
        ctx.font = '800 10.5px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('¹₀n (14,1 MeV)', nx, ny - 13);

        // Energy Yield Banner
        ctx.fillStyle = `rgba(254, 240, 138, ${Math.max(0, 1.15 - k)})`;
        ctx.font = '800 14px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('⚡ +17,6 MeV · E = Δmc²', cx, cy + 72);

        if (k >= 1) {
          anim.phase = 'idle';
          anim.t = 0;
        }
      } else {
        // Idle thermal oscillation of D & T nuclei inside magnetic trap
        const jitterAmp = 4 + tempRatio * 10;
        const sep = confRadius * 0.65;
        const dx = Math.sin(clock * (3 + tempRatio * 7)) * jitterAmp;
        const dy = Math.cos(clock * (2.6 + tempRatio * 6)) * jitterAmp;
        drawDeuterium(cx - sep + dx, cy + dy);
        drawTritium(cx + sep - dx, cy - dy);
      }

      ctx.restore();
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [viewMode, plasmaTempMK, magneticFieldT, ignition.canFuse]);

  return (
    <div className="flex-1 min-h-0 flex flex-col lg:flex-row gap-3.5 overflow-y-auto p-3.5">
      {/* LEFT / MAIN: Dual 2D Canvas + 3D Tokamak Simulator */}
      <div className="flex-1 min-w-0 flex flex-col gap-3">
        {/* Top Mode Toggle + Telemetry Bar */}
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

          <div className="flex items-center gap-3 text-xs font-mono tabular-nums">
            <span className={ignition.canFuse ? 'text-[#32C48D] font-bold' : 'text-[#F59E0B] font-bold'}>
              {ignition.statusLabelId}
            </span>
            <span className="text-white/20">·</span>
            <span className="text-[#7DD3FC]">
              Reaksi Fusi: <strong>{fusionCount}</strong> ({(fusionCount * 17.6).toFixed(1)} MeV)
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
            />
          )}

          {/* Top-Left Threshold Indicator */}
          <div className="pointer-events-none absolute top-2.5 left-3 bg-[#09090D]/80 border border-white/10 rounded-lg px-2.5 py-1 text-[10px] font-mono text-[#CBD5E1] tabular-nums">
            Ambang Fusi: ≥ {ignition.effectiveThresholdMK} Juta K · ≥ 4,0 T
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
                <span>10 Juta K (Dingin)</span>
                <span>150 Juta K (Inti Tokamak)</span>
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
                <span>1,0 T (Lepas)</span>
                <span>8,0 T</span>
                <span>14,0 T (ITER)</span>
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-2 border-t border-white/10">
            <p className="text-xs text-[#CBD5E1] leading-relaxed">{lastEventNote}</p>
            <button
              type="button"
              onClick={handleTriggerFusion}
              className="shrink-0 px-4 py-2 rounded-lg bg-[#FF8733] hover:bg-[#FF9955] text-[#09090D] font-display font-extrabold text-xs flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <Zap className="w-3.5 h-3.5" />
              <span>Picu Fusi</span>
            </button>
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
              <span className="font-mono text-[#7DD3FC]">Δm = 0,01888 sma</span> dibandingkan massa
              awal Deuterium dan Tritium. Menurut Einstein (<span className="font-mono text-[#FDE047]">E = Δmc²</span>),
              selisih massa tersebut berubah langsung menjadi energi kinetik sebesar{' '}
              <span className="font-mono text-[#32C48D] font-bold">17,6 MeV</span> per reaksi.
            </p>
          </div>

          <div>
            <h4 className="font-bold text-[#F4F1EA] text-[11px] uppercase tracking-wider">
              2. Mengatasi Tolakan Coulomb
            </h4>
            <p className="mt-0.5">
              Kedua inti bermuatan positif sehingga saling tolak-menolak kuat. Diperlukan suhu
              plasma ekstrem (<span className="font-mono text-[#FF8733]">&gt;100 Juta K</span>) agar
              inti melaju sangat cepat dan cukup dekat hingga gaya nuklir kuat mengambil alih.
            </p>
          </div>

          <div>
            <h4 className="font-bold text-[#F4F1EA] text-[11px] uppercase tracking-wider">
              3. Kurungan Magnetik (Tokamak)
            </h4>
            <p className="mt-0.5">
              Karena tidak ada material padat yang tahan 150 juta Kelvin, plasma terionisasi
              dikurung melayang di dalam medan magnet berbentuk donat (torus) berkekuatan beberapa{' '}
              <span className="font-mono text-[#7DD3FC]">Tesla</span>.
            </p>
          </div>
        </div>
      </aside>
    </div>
  );
};
