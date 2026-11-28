import React, { useEffect, useRef, useState } from 'react';
import {
  CelestialBody,
  G_SIM,
  GravityTelemetry,
  SIM_VEL_TO_KMS,
  computeGravityTelemetry,
  createLaunchedSatellite,
  stepGravitySystem,
} from './gravityPhysics';

export interface GravityLab2DProps {
  bodiesRef: React.MutableRefObject<CelestialBody[]>;
  trackedId: string | null;
  isPlaying: boolean;
  simSpeed: number;
  showTrails: boolean;
  showVectors: boolean;
  launchCounterRef: React.MutableRefObject<number>;
  onSelectTracked: (id: string) => void;
  onTelemetryUpdate: (telemetry: GravityTelemetry) => void;
  onBodyLaunched: (id: string) => void;
}

interface LaunchDrag {
  active: boolean;
  startX: number;
  startZ: number;
  currX: number;
  currZ: number;
}

const WORLD_SPAN = 23.0; // Total world width visible on canvas

export const GravityLab2D: React.FC<GravityLab2DProps> = ({
  bodiesRef,
  trackedId,
  isPlaying,
  simSpeed,
  showTrails,
  showVectors,
  launchCounterRef,
  onSelectTracked,
  onTelemetryUpdate,
  onBodyLaunched,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const dragRef = useRef<LaunchDrag>({
    active: false,
    startX: 0,
    startZ: 0,
    currX: 0,
    currZ: 0,
  });

  const propsRef = useRef({
    trackedId,
    isPlaying,
    simSpeed,
    showTrails,
    showVectors,
    onTelemetryUpdate,
  });
  propsRef.current = {
    trackedId,
    isPlaying,
    simSpeed,
    showTrails,
    showVectors,
    onTelemetryUpdate,
  };

  const [isDraggingLaunch, setIsDraggingLaunch] = useState(false);

  // Static subtle starfield positions generated once
  const bgStarsRef = useRef<Array<{ u: number; v: number; r: number; a: number }>>([]);
  if (bgStarsRef.current.length === 0) {
    let seed = 4219;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };
    for (let i = 0; i < 110; i++) {
      bgStarsRef.current.push({
        u: rand(),
        v: rand(),
        r: 0.6 + rand() * 1.4,
        a: 0.16 + rand() * 0.48,
      });
    }
  }

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let prevTime = performance.now();
    let lastTelTime = 0;

    const renderFrame = (now: number) => {
      const dt = Math.min(0.04, (now - prevTime) / 1000);
      prevTime = now;

      const {
        trackedId: activeTracked,
        isPlaying: playing,
        simSpeed: speed,
        showTrails: trailsOn,
        showVectors: vectorsOn,
        onTelemetryUpdate: emitTelemetry,
      } = propsRef.current;

      if (playing) {
        bodiesRef.current = stepGravitySystem(bodiesRef.current, dt * speed, 5);
      }

      if (now - lastTelTime > 110) {
        lastTelTime = now;
        emitTelemetry(computeGravityTelemetry(bodiesRef.current, activeTracked));
      }

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      const cssW = Math.max(320, Math.round(rect.width));
      const cssH = Math.max(300, Math.round(rect.height));

      if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr)) {
        canvas.width = Math.round(cssW * dpr);
        canvas.height = Math.round(cssH * dpr);
      }

      const scale = Math.min(cssW, cssH) / WORLD_SPAN;
      const cx = cssW * 0.5;
      const cy = cssH * 0.5;
      const toSx = (wx: number) => cx + wx * scale;
      const toSy = (wz: number) => cy + wz * scale;

      ctx.save();
      ctx.scale(dpr, dpr);

      // 1. Deep Space Background
      const bg = ctx.createRadialGradient(cx, cy, 18, cx, cy, Math.max(cssW, cssH) * 0.72);
      bg.addColorStop(0, '#091024');
      bg.addColorStop(0.6, '#050814');
      bg.addColorStop(1, '#02040A');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, cssW, cssH);

      // Subtle background starfield
      for (const st of bgStarsRef.current) {
        ctx.fillStyle = `rgba(226, 232, 240, ${st.a.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(st.u * cssW, st.v * cssH, st.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // 2. Polar AU Reference Rings (0.5 AU, 1.0 AU, 1.5 AU, 2.0 AU)
      ctx.save();
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.11)';
      ctx.lineWidth = 1;
      for (const au of [0.5, 1.0, 1.5, 2.0, 2.5]) {
        const rPx = au * 4.0 * scale;
        ctx.beginPath();
        ctx.arc(cx, cy, rPx, 0, Math.PI * 2);
        ctx.stroke();
        ctx.font = '500 10px ui-monospace, SFMono-Regular, monospace';
        ctx.fillStyle = 'rgba(148, 163, 184, 0.45)';
        ctx.fillText(`${au.toFixed(1)} AU`, cx + rPx + 4, cy - 4);
      }
      // Subtle cross axes
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
      ctx.beginPath();
      ctx.moveTo(0, cy);
      ctx.lineTo(cssW, cy);
      ctx.moveTo(cx, 0);
      ctx.lineTo(cx, cssH);
      ctx.stroke();
      ctx.restore();

      const bodies = bodiesRef.current;

      // 3. Gravitational Well Glow Contours around Stars & Black Holes
      for (const b of bodies) {
        if (b.kind === 'star' || b.kind === 'black_hole') {
          const sx = toSx(b.x);
          const sy = toSy(b.z);
          const wellR = Math.max(48, Math.sqrt(b.mass) * 65);
          const grad = ctx.createRadialGradient(sx, sy, b.radius * scale, sx, sy, wellR);
          if (b.kind === 'black_hole') {
            grad.addColorStop(0, 'rgba(249, 115, 22, 0.48)');
            grad.addColorStop(0.35, 'rgba(168, 85, 247, 0.18)');
            grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
          } else {
            grad.addColorStop(0, `${b.emissiveHex}55`);
            grad.addColorStop(0.5, `${b.emissiveHex}1A`);
            grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
          }
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(sx, sy, wellR, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 4. Orbital Trails
      if (trailsOn) {
        for (const b of bodies) {
          if (b.trail.length < 2) continue;
          const total = b.trail.length;
          ctx.save();
          ctx.lineCap = 'round';
          for (let i = 1; i < total; i++) {
            const frac = i / total;
            const p0 = b.trail[i - 1];
            const p1 = b.trail[i];
            ctx.strokeStyle = b.colorHex;
            ctx.globalAlpha = frac * frac * (b.id === activeTracked ? 0.9 : 0.55);
            ctx.lineWidth = b.id === activeTracked ? 1.2 + frac * 2.0 : 0.9 + frac * 1.3;
            ctx.beginPath();
            ctx.moveTo(toSx(p0.x), toSy(p0.z));
            ctx.lineTo(toSx(p1.x), toSy(p1.z));
            ctx.stroke();
          }
          ctx.restore();
        }
      }

      // 5. Aphelion (A) & Perihelion (P) Markers for Tracked Body
      const tracked = bodies.find((b) => b.id === activeTracked) ?? null;
      if (tracked && tracked.kind !== 'star' && tracked.kind !== 'black_hole') {
        const drawApsis = (pos: { x: number; z: number } | null, label: string, color: string) => {
          if (!pos) return;
          const ax = toSx(pos.x);
          const ay = toSy(pos.z);
          if (ax < 10 || ax > cssW - 10 || ay < 10 || ay > cssH - 10) return;
          ctx.save();
          ctx.strokeStyle = color;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(ax, ay, 5.5, 0, Math.PI * 2);
          ctx.stroke();
          ctx.font = '700 10px ui-monospace, SFMono-Regular, monospace';
          ctx.fillStyle = color;
          ctx.fillText(label, ax + 8, ay + 3);
          ctx.restore();
        };
        drawApsis(tracked.perihelionPos, 'P (Perihelion)', '#34D399');
        drawApsis(tracked.aphelionPos, 'A (Aphelion)', '#F59E0B');
      }

      // 6. Velocity & Gravitational Acceleration Vectors on Tracked Body (and all planets lightly)
      if (vectorsOn) {
        const drawArrow = (
          x1: number,
          y1: number,
          vx: number,
          vy: number,
          color: string,
          label?: string
        ) => {
          const len = Math.hypot(vx, vy);
          if (len < 6) return;
          const x2 = x1 + vx;
          const y2 = y1 + vy;
          const ang = Math.atan2(vy, vx);
          ctx.save();
          ctx.strokeStyle = color;
          ctx.fillStyle = color;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();

          ctx.beginPath();
          ctx.moveTo(x2, y2);
          ctx.lineTo(x2 - Math.cos(ang - 0.42) * 8, y2 - Math.sin(ang - 0.42) * 8);
          ctx.lineTo(x2 - Math.cos(ang + 0.42) * 8, y2 - Math.sin(ang + 0.42) * 8);
          ctx.closePath();
          ctx.fill();

          if (label) {
            ctx.font = '700 10px ui-monospace, SFMono-Regular, monospace';
            ctx.fillText(label, x2 + 6, y2 - 4);
          }
          ctx.restore();
        };

        for (const b of bodies) {
          if (b.kind === 'black_hole') continue;
          const isT = b.id === activeTracked;
          if (!isT && b.kind === 'star') continue;
          const bx = toSx(b.x);
          const by = toSy(b.z);
          const vScale = isT ? 18 : 11;
          drawArrow(bx, by, b.vx * vScale, b.vz * vScale, '#38BDF8', isT ? 'v' : undefined);
          if (isT) {
            const aMag = Math.hypot(b.ax, b.az);
            const clampedA = Math.min(55, aMag * 28);
            if (aMag > 1e-4) {
              drawArrow(
                bx,
                by,
                (b.ax / aMag) * clampedA,
                (b.az / aMag) * clampedA,
                '#F59E0B',
                'a_g'
              );
            }
          }
        }
      }

      // 7. Celestial Bodies (Stars, Black Hole, Planets, Satellites)
      for (const b of bodies) {
        const sx = toSx(b.x);
        const sy = toSy(b.z);
        const rPx = Math.max(4.5, b.radius * scale);
        const isSelected = b.id === activeTracked;

        if (b.kind === 'black_hole') {
          // Accretion disk glow + golden photon ring + pitch-black event horizon
          ctx.save();
          const accGrad = ctx.createRadialGradient(sx, sy, rPx * 0.9, sx, sy, rPx * 2.9);
          accGrad.addColorStop(0, 'rgba(255, 245, 210, 0.95)');
          accGrad.addColorStop(0.28, 'rgba(249, 115, 22, 0.78)');
          accGrad.addColorStop(0.62, 'rgba(220, 38, 38, 0.25)');
          accGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
          ctx.fillStyle = accGrad;
          ctx.beginPath();
          ctx.arc(sx, sy, rPx * 2.9, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#02040A';
          ctx.beginPath();
          ctx.arc(sx, sy, rPx, 0, Math.PI * 2);
          ctx.fill();

          ctx.strokeStyle = '#FDE68A';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(sx, sy, rPx + 1, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        } else {
          // Optional planetary rings
          if (b.hasRings) {
            ctx.save();
            ctx.strokeStyle = 'rgba(251, 191, 36, 0.55)';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.ellipse(sx, sy, rPx * 1.9, rPx * 0.75, -0.35, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }

          ctx.save();
          if (b.kind === 'star') {
            ctx.shadowColor = b.emissiveHex;
            ctx.shadowBlur = 22;
          }
          ctx.fillStyle = b.colorHex;
          ctx.beginPath();
          ctx.arc(sx, sy, rPx, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          if (isSelected) {
            ctx.save();
            ctx.strokeStyle = '#38BDF8';
            ctx.lineWidth = 1.6;
            ctx.setLineDash([4, 3]);
            ctx.beginPath();
            ctx.arc(sx, sy, rPx + 6, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }
        }

        // Body name caption
        ctx.save();
        ctx.font = isSelected
          ? '700 11px ui-sans-serif, system-ui, sans-serif'
          : '500 10px ui-sans-serif, system-ui, sans-serif';
        ctx.fillStyle = isSelected ? '#F8FAFC' : 'rgba(203, 213, 225, 0.78)';
        ctx.textAlign = 'center';
        ctx.fillText(b.name, sx, sy + rPx + 14);
        ctx.restore();
      }

      // 8. Interactive Click-and-Drag Slingshot Launch Preview Vector
      const drag = dragRef.current;
      if (drag.active) {
        const sx1 = toSx(drag.startX);
        const sy1 = toSy(drag.startZ);
        const sx2 = toSx(drag.currX);
        const sy2 = toSy(drag.currZ);

        // Dragging vector points directly in desired launch velocity direction
        const vxSim = (drag.currX - drag.startX) * 0.85;
        const vzSim = (drag.currZ - drag.startZ) * 0.85;
        const vSim = Math.hypot(vxSim, vzSim);
        const vKms = vSim * SIM_VEL_TO_KMS;

        // Compute local escape speed at launch point
        const primaryMass =
          bodies
            .filter((b) => b.kind === 'star' || b.kind === 'black_hole')
            .reduce((s, b) => s + b.mass, 0) || 1.0;
        const rLaunch = Math.max(0.5, Math.hypot(drag.startX, drag.startZ));
        const vEscKms = Math.sqrt((2 * G_SIM * primaryMass) / rLaunch) * SIM_VEL_TO_KMS;
        const ratio = vKms / Math.max(1e-3, vEscKms);

        ctx.save();
        // Launch origin glowing planet preview
        ctx.fillStyle = '#38BDF8';
        ctx.beginPath();
        ctx.arc(sx1, sy1, 5.5, 0, Math.PI * 2);
        ctx.fill();

        // Velocity vector arrow
        const arrowColor = ratio >= 1.0 ? '#FB7185' : '#34D399';
        ctx.strokeStyle = arrowColor;
        ctx.fillStyle = arrowColor;
        ctx.lineWidth = 2.5;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.moveTo(sx1, sy1);
        ctx.lineTo(sx2, sy2);
        ctx.stroke();
        ctx.setLineDash([]);

        const ang = Math.atan2(sy2 - sy1, sx2 - sx1);
        if (Math.hypot(sx2 - sx1, sy2 - sy1) > 8) {
          ctx.beginPath();
          ctx.moveTo(sx2, sy2);
          ctx.lineTo(sx2 - Math.cos(ang - 0.4) * 10, sy2 - Math.sin(ang - 0.4) * 10);
          ctx.lineTo(sx2 - Math.cos(ang + 0.4) * 10, sy2 - Math.sin(ang + 0.4) * 10);
          ctx.closePath();
          ctx.fill();
        }

        // Launch telemetry label near pointer
        ctx.font = '700 11px ui-monospace, SFMono-Regular, monospace';
        ctx.fillStyle = '#F8FAFC';
        ctx.fillText(
          `v₀ = ${vKms.toFixed(1)} km/s (${ratio >= 1 ? 'Lepas!' : `${(ratio * 100).toFixed(0)}% v_esc`})`,
          sx2 + 10,
          sy2 - 8
        );
        ctx.restore();
      }

      ctx.restore();
      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => cancelAnimationFrame(rafId);
  }, [bodiesRef]);

  const clientToWorld = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(rect.width, rect.height) / WORLD_SPAN;
    const wx = (clientX - rect.left - rect.width * 0.5) / scale;
    const wz = (clientY - rect.top - rect.height * 0.5) / scale;
    return { wx, wz };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const { wx, wz } = clientToWorld(e.clientX, e.clientY);

    // Check if clicking an existing body to select it
    const hitBody = bodiesRef.current.find(
      (b) => Math.hypot(b.x - wx, b.z - wz) < Math.max(0.65, b.radius + 0.35)
    );
    if (hitBody) {
      onSelectTracked(hitBody.id);
      return;
    }

    // Start click-and-drag slingshot satellite launch
    dragRef.current = {
      active: true,
      startX: wx,
      startZ: wz,
      currX: wx,
      currZ: wz,
    };
    setIsDraggingLaunch(true);
    canvasRef.current?.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragRef.current.active) return;
    const { wx, wz } = clientToWorld(e.clientX, e.clientY);
    dragRef.current.currX = wx;
    dragRef.current.currZ = wz;
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragRef.current.active) return;
    const d = dragRef.current;
    dragRef.current.active = false;
    setIsDraggingLaunch(false);
    canvasRef.current?.releasePointerCapture(e.pointerId);

    let vx = (d.currX - d.startX) * 0.85;
    let vz = (d.currZ - d.startZ) * 0.85;

    // If user simply clicked without dragging far, auto-inject a crisp circular orbit velocity!
    if (Math.hypot(vx, vz) < 0.18) {
      const primaries = bodiesRef.current.filter(
        (b) => b.kind === 'star' || b.kind === 'black_hole'
      );
      const totalM = primaries.reduce((acc, b) => acc + b.mass, 0) || 1.0;
      const r = Math.max(1.2, Math.hypot(d.startX, d.startZ));
      const vCirc = Math.sqrt((G_SIM * totalM) / r);
      vx = (-d.startZ / r) * vCirc;
      vz = (d.startX / r) * vCirc;
    }

    const idx = launchCounterRef.current++;
    const sat = createLaunchedSatellite(d.startX, d.startZ, vx, vz, idx);
    bodiesRef.current = [...bodiesRef.current, sat];
    onBodyLaunched(sat.id);
  };

  return (
    <div className="relative w-full h-[460px] sm:h-[510px] rounded-xl overflow-hidden border border-white/12 bg-[#02040A]">
      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        style={{ cursor: isDraggingLaunch ? 'grabbing' : 'crosshair', touchAction: 'none' }}
        className="w-full h-full block"
      />

      <div className="pointer-events-none absolute top-3 left-3 px-2.5 py-1.5 rounded-lg bg-[#070B16]/90 border border-white/10 text-[11px] text-[#CBD5E1]">
        <span className="text-[#38BDF8] font-semibold">Klik &amp; Seret</span> di ruang kosong untuk
        meluncurkan satelit (atau klik cepat untuk orbit melingkar) · Klik planet untuk melacak
      </div>

      <div className="pointer-events-none absolute bottom-3 right-3 flex items-center gap-3 px-2.5 py-1 rounded-lg bg-[#070B16]/90 border border-white/10 text-[11px] font-mono text-[#CBD5E1]">
        <span className="text-[#38BDF8]">→ v (Kecepatan)</span>
        <span className="text-[#F59E0B]">→ a_g (Gravitasi)</span>
        <span className="text-[#34D399]">P/A (Apsis)</span>
      </div>
    </div>
  );
};
