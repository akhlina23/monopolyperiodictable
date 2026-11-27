import React, { useEffect, useRef } from 'react';

export interface GalaxyBackgroundProps {
  /** 'contained' fills its positioned parent; 'fixed' covers the full viewport */
  positioning?: 'contained' | 'fixed';
  /** Subtle intensity preset: 'observatory' keeps tables/text ultra-crisp */
  intensity?: 'observatory' | 'vivid';
  className?: string;
}

interface StarNode {
  x: number; // normalized 0..1
  y: number; // normalized 0..1
  depth: number; // 0.25..1.0 parallax & size multiplier
  radius: number;
  baseAlpha: number;
  twinkleSpeed: number;
  twinklePhase: number;
  driftX: number;
  driftY: number;
  hue: 'white' | 'cyan' | 'blue' | 'lilac';
}

interface CosmicRibbon {
  yCenter: number; // normalized 0..1
  amplitude: number; // fraction of height
  thickness: number; // fraction of height
  freq1: number;
  freq2: number;
  speed1: number;
  speed2: number;
  phase: number;
  parallax: number;
  stops: [number, string][];
}

function createSeededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildStarfield(count: number): StarNode[] {
  const rand = createSeededRandom(20261126);
  const hues: StarNode['hue'][] = ['white', 'white', 'white', 'cyan', 'blue', 'lilac'];
  const stars: StarNode[] = [];
  for (let i = 0; i < count; i++) {
    const depth = 0.22 + Math.pow(rand(), 1.65) * 0.78;
    stars.push({
      x: rand(),
      y: rand(),
      depth,
      radius: 0.45 + depth * 1.25,
      baseAlpha: 0.22 + depth * 0.58,
      twinkleSpeed: 0.55 + rand() * 1.45,
      twinklePhase: rand() * Math.PI * 2,
      driftX: (rand() - 0.5) * 0.0045 * depth,
      driftY: (rand() - 0.5) * 0.0025 * depth,
      hue: hues[Math.floor(rand() * hues.length)],
    });
  }
  return stars;
}

const COSMIC_RIBBONS: CosmicRibbon[] = [
  {
    yCenter: 0.28,
    amplitude: 0.085,
    thickness: 0.22,
    freq1: 1.55,
    freq2: 2.8,
    speed1: 0.14,
    speed2: -0.09,
    phase: 0.4,
    parallax: 14,
    stops: [
      [0, 'rgba(37, 99, 235, 0)'],
      [0.22, 'rgba(37, 99, 235, 0.12)'],
      [0.54, 'rgba(34, 211, 238, 0.14)'],
      [0.82, 'rgba(139, 92, 246, 0.11)'],
      [1, 'rgba(217, 70, 239, 0)'],
    ],
  },
  {
    yCenter: 0.52,
    amplitude: 0.105,
    thickness: 0.26,
    freq1: 1.25,
    freq2: 2.35,
    speed1: -0.11,
    speed2: 0.16,
    phase: 2.1,
    parallax: 22,
    stops: [
      [0, 'rgba(124, 58, 237, 0)'],
      [0.25, 'rgba(99, 102, 241, 0.11)'],
      [0.52, 'rgba(56, 189, 248, 0.13)'],
      [0.78, 'rgba(192, 38, 211, 0.10)'],
      [1, 'rgba(37, 99, 235, 0)'],
    ],
  },
  {
    yCenter: 0.74,
    amplitude: 0.075,
    thickness: 0.2,
    freq1: 1.8,
    freq2: 3.1,
    speed1: 0.12,
    speed2: 0.08,
    phase: 4.3,
    parallax: 10,
    stops: [
      [0, 'rgba(6, 182, 212, 0)'],
      [0.3, 'rgba(37, 99, 235, 0.10)'],
      [0.62, 'rgba(124, 58, 237, 0.11)'],
      [0.86, 'rgba(34, 211, 238, 0.08)'],
      [1, 'rgba(6, 182, 212, 0)'],
    ],
  },
];

const STAR_RGB: Record<StarNode['hue'], [number, number, number]> = {
  white: [244, 241, 234],
  cyan: [165, 243, 252],
  blue: [147, 197, 253],
  lilac: [233, 213, 255],
};

export const GalaxyBackground: React.FC<GalaxyBackgroundProps> = ({
  positioning = 'contained',
  intensity = 'observatory',
  className = '',
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pointerTargetRef = useRef({ x: 0, y: 0 });
  const pointerCurrentRef = useRef({ x: 0, y: 0 });

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    const stars = buildStarfield(118);
    const alphaScale = intensity === 'vivid' ? 1.35 : 1.0;

    let width = 1;
    let height = 1;
    let rafId = 0;
    let isVisible = true;
    let isTabVisible = typeof document !== 'undefined' ? !document.hidden : true;
    let lastDrawTime = 0;
    let elapsedSec = 0;

    const reducedMotionQuery =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;
    let prefersReducedMotion = reducedMotionQuery?.matches ?? false;

    const resize = () => {
      const rect = container.getBoundingClientRect();
      width = Math.max(1, Math.floor(rect.width));
      height = Math.max(1, Math.floor(rect.height));
      // Cap DPR at 1.25 so background never competes with Three.js WebGL scenes
      const dpr = Math.min(window.devicePixelRatio || 1, 1.25);
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const drawFrame = (timeSec: number) => {
      ctx.clearRect(0, 0, width, height);

      // Smooth pointer parallax damping
      const px = pointerCurrentRef.current.x;
      const py = pointerCurrentRef.current.y;

      // 1. Flowing silk-like cosmic gas ribbons (additive dark-fluid waves)
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const steps = 14;

      for (let rIdx = 0; rIdx < COSMIC_RIBBONS.length; rIdx++) {
        const ribbon = COSMIC_RIBBONS[rIdx];
        const baseY = height * ribbon.yCenter + py * ribbon.parallax;
        const amp = height * ribbon.amplitude;
        const halfThick = height * ribbon.thickness * 0.5;

        const grad = ctx.createLinearGradient(0, baseY - halfThick, width, baseY + halfThick);
        for (const [stop, color] of ribbon.stops) {
          grad.addColorStop(stop, color);
        }

        ctx.beginPath();
        const topPts: { x: number; y: number }[] = [];
        const botPts: { x: number; y: number }[] = [];

        for (let s = 0; s <= steps; s++) {
          const u = s / steps;
          const x = u * width + px * ribbon.parallax * 0.8;
          const waveA = Math.sin(u * Math.PI * 2 * ribbon.freq1 + timeSec * ribbon.speed1 + ribbon.phase);
          const waveB = Math.cos(u * Math.PI * 2 * ribbon.freq2 + timeSec * ribbon.speed2 + ribbon.phase * 1.4);
          const centerY = baseY + (waveA * 0.65 + waveB * 0.35) * amp;
          const pinch = 0.58 + 0.42 * Math.sin(u * Math.PI + timeSec * 0.18 + rIdx);
          const localHalf = halfThick * pinch;
          topPts.push({ x, y: centerY - localHalf });
          botPts.push({ x, y: centerY + localHalf });
        }

        ctx.moveTo(topPts[0].x, topPts[0].y);
        for (let i = 1; i < topPts.length; i++) {
          const prev = topPts[i - 1];
          const curr = topPts[i];
          const midX = (prev.x + curr.x) * 0.5;
          const midY = (prev.y + curr.y) * 0.5;
          ctx.quadraticCurveTo(prev.x, prev.y, midX, midY);
        }
        const lastTop = topPts[topPts.length - 1];
        ctx.lineTo(lastTop.x, lastTop.y);

        const lastBot = botPts[botPts.length - 1];
        ctx.lineTo(lastBot.x, lastBot.y);
        for (let i = botPts.length - 2; i >= 0; i--) {
          const next = botPts[i + 1];
          const curr = botPts[i];
          const midX = (next.x + curr.x) * 0.5;
          const midY = (next.y + curr.y) * 0.5;
          ctx.quadraticCurveTo(next.x, next.y, midX, midY);
        }
        ctx.closePath();

        ctx.globalAlpha = 0.85 * alphaScale;
        ctx.fillStyle = grad;
        ctx.fill();

        // Crisp glowing silk filament crest along the ribbon center
        ctx.beginPath();
        for (let i = 0; i < topPts.length; i++) {
          const cy = (topPts[i].y + botPts[i].y) * 0.5;
          if (i === 0) ctx.moveTo(topPts[i].x, cy);
          else {
            const prevCy = (topPts[i - 1].y + botPts[i - 1].y) * 0.5;
            const mx = (topPts[i - 1].x + topPts[i].x) * 0.5;
            const my = (prevCy + cy) * 0.5;
            ctx.quadraticCurveTo(topPts[i - 1].x, prevCy, mx, my);
          }
        }
        ctx.strokeStyle =
          rIdx === 0
            ? 'rgba(56, 189, 248, 0.16)'
            : rIdx === 1
            ? 'rgba(192, 132, 252, 0.14)'
            : 'rgba(96, 165, 250, 0.12)';
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }
      ctx.restore();

      // 2. Interactive multi-depth twinkling starfield with smooth mouse parallax
      for (let i = 0; i < stars.length; i++) {
        const star = stars[i];
        const nx = (((star.x + timeSec * star.driftX) % 1) + 1) % 1;
        const ny = (((star.y + timeSec * star.driftY) % 1) + 1) % 1;
        const sx = nx * width + px * 28 * star.depth;
        const sy = ny * height + py * 20 * star.depth;

        const twinkle =
          0.62 + 0.38 * Math.sin(timeSec * star.twinkleSpeed + star.twinklePhase);
        const alpha = Math.min(0.95, star.baseAlpha * twinkle * alphaScale);
        const [r, g, b] = STAR_RGB[star.hue];

        ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(sx, sy, star.radius, 0, Math.PI * 2);
        ctx.fill();

        // Subtle halo on brightest foreground observatory stars
        if (star.depth > 0.84) {
          ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${(alpha * 0.22).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(sx, sy, star.radius * 2.8, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    };

    const tick = (now: number) => {
      if (!isVisible || !isTabVisible || prefersReducedMotion) {
        rafId = 0;
        return;
      }

      // Throttle to ~30fps so Three.js WebGL viewports retain full GPU headroom
      if (now - lastDrawTime >= 32) {
        const dt = lastDrawTime === 0 ? 0.032 : Math.min(0.1, (now - lastDrawTime) / 1000);
        lastDrawTime = now;
        elapsedSec += dt;

        // Exponential damping toward pointer target
        const lerpAlpha = 1 - Math.exp(-4.5 * dt);
        pointerCurrentRef.current.x +=
          (pointerTargetRef.current.x - pointerCurrentRef.current.x) * lerpAlpha;
        pointerCurrentRef.current.y +=
          (pointerTargetRef.current.y - pointerCurrentRef.current.y) * lerpAlpha;

        drawFrame(elapsedSec);
      }
      rafId = window.requestAnimationFrame(tick);
    };

    const startLoop = () => {
      if (prefersReducedMotion) {
        drawFrame(0);
        return;
      }
      if (!rafId && isVisible && isTabVisible) {
        lastDrawTime = 0;
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const stopLoop = () => {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (window.innerWidth <= 0 || window.innerHeight <= 0) return;
      pointerTargetRef.current.x = e.clientX / window.innerWidth - 0.5;
      pointerTargetRef.current.y = e.clientY / window.innerHeight - 0.5;
    };

    const handleVisibilityChange = () => {
      isTabVisible = !document.hidden;
      if (isTabVisible) startLoop();
      else stopLoop();
    };

    const handleReducedMotionChange = (e: MediaQueryListEvent) => {
      prefersReducedMotion = e.matches;
      if (prefersReducedMotion) {
        stopLoop();
        drawFrame(0);
      } else {
        startLoop();
      }
    };

    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            resize();
            if (prefersReducedMotion) drawFrame(0);
          })
        : null;
    resizeObserver?.observe(container);

    const intersectionObserver =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            (entries) => {
              isVisible = entries[0]?.isIntersecting ?? true;
              if (isVisible) startLoop();
              else stopLoop();
            },
            { threshold: 0.01 }
          )
        : null;
    intersectionObserver?.observe(container);

    resize();
    drawFrame(0);
    startLoop();

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    document.addEventListener('visibilitychange', handleVisibilityChange);
    reducedMotionQuery?.addEventListener?.('change', handleReducedMotionChange);

    return () => {
      stopLoop();
      resizeObserver?.disconnect();
      intersectionObserver?.disconnect();
      window.removeEventListener('pointermove', handlePointerMove);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      reducedMotionQuery?.removeEventListener?.('change', handleReducedMotionChange);
    };
  }, [intensity]);

  const positionClass = positioning === 'fixed' ? 'fixed inset-0' : 'absolute inset-0';

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className={`pointer-events-none select-none overflow-hidden bg-[#05060B] ${positionClass} ${className}`}
    >
      {/* Top-Right Observatory Corner Nebula Cluster (Magenta -> Indigo -> Cyan) */}
      <div
        className="ptm-nebula-breathe absolute -top-[18%] -right-[10%] w-[64%] h-[68%] rounded-full"
        style={{
          background:
            'radial-gradient(ellipse at 68% 32%, rgba(217, 70, 239, 0.22) 0%, rgba(124, 58, 237, 0.17) 28%, rgba(37, 99, 235, 0.13) 54%, rgba(6, 182, 212, 0.06) 72%, rgba(5, 6, 11, 0) 100%)',
        }}
      />
      <div
        className="ptm-nebula-drift absolute -top-[6%] right-[4%] w-[36%] h-[42%] rounded-full"
        style={{
          background:
            'radial-gradient(circle at 60% 40%, rgba(34, 211, 238, 0.16) 0%, rgba(79, 70, 229, 0.12) 44%, rgba(5, 6, 11, 0) 78%)',
        }}
      />

      {/* Quiet Deep-Space Lower-Left Blue Counterbalance Mist */}
      <div
        className="absolute -bottom-[22%] -left-[12%] w-[52%] h-[54%] rounded-full"
        style={{
          background:
            'radial-gradient(ellipse at 35% 65%, rgba(29, 78, 216, 0.13) 0%, rgba(8, 145, 178, 0.07) 42%, rgba(5, 6, 11, 0) 76%)',
        }}
      />

      {/* Lightweight 2D Fluid Gas Ribbons + Parallax Starfield Canvas */}
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full block" />

      {/* Subtle Vignette to Anchor Outer Edges & Keep Center Tables Razor-Sharp */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 45%, rgba(5, 6, 11, 0) 52%, rgba(5, 6, 11, 0.58) 100%)',
        }}
      />
    </div>
  );
};
