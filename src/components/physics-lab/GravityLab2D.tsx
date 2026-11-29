import React, { useEffect, useRef, useState } from 'react';
import {
  ARENA_HALF_EXTENT,
  ArenaBoundaryMode,
  CelestialBody,
  G_SIM,
  GravityFxEvent,
  GravityTelemetry,
  SANDBOX_SPAWNERS,
  SIM_VEL_TO_KMS,
  SandboxSpawnKind,
  computeGravityTelemetry,
  createLaunchedSatellite,
  createSandboxBody,
  stepGravitySystem,
} from './gravityPhysics';

export interface GravitySpawnConfig {
  kind: SandboxSpawnKind;
  mass: number;
}

export interface GravityLab2DProps {
  bodiesRef: React.MutableRefObject<CelestialBody[]>;
  fxEventsRef: React.MutableRefObject<GravityFxEvent[]>;
  trackedId: string | null;
  isPlaying: boolean;
  simSpeed: number;
  showTrails: boolean;
  showVectors: boolean;
  boundaryMode: ArenaBoundaryMode;
  spawnConfig: GravitySpawnConfig | null;
  launchCounterRef: React.MutableRefObject<number>;
  onSelectTracked: (id: string) => void;
  onTelemetryUpdate: (telemetry: GravityTelemetry) => void;
  onBodyLaunched: (id: string) => void;
  onRosterSync: () => void;
  onStatusBanner: (msg: string) => void;
}

interface LaunchDrag {
  active: boolean;
  startX: number;
  startZ: number;
  currX: number;
  currZ: number;
}

const WORLD_SPAN = ARENA_HALF_EXTENT * 2 + 3.6; // ~47.6 world units visible on canvas

export const GravityLab2D: React.FC<GravityLab2DProps> = ({
  bodiesRef,
  fxEventsRef,
  trackedId,
  isPlaying,
  simSpeed,
  showTrails,
  showVectors,
  boundaryMode,
  spawnConfig,
  launchCounterRef,
  onSelectTracked,
  onTelemetryUpdate,
  onBodyLaunched,
  onRosterSync,
  onStatusBanner,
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
    boundaryMode,
    spawnConfig,
    onTelemetryUpdate,
    onRosterSync,
    onStatusBanner,
  });
  propsRef.current = {
    trackedId,
    isPlaying,
    simSpeed,
    showTrails,
    showVectors,
    boundaryMode,
    spawnConfig,
    onTelemetryUpdate,
    onRosterSync,
    onStatusBanner,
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
    for (let i = 0; i < 130; i++) {
      bgStarsRef.current.push({
        u: rand(),
        v: rand(),
        r: 0.6 + rand() * 1.4,
        a: 0.14 + rand() * 0.48,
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
    let lastBodySignature = '';

    const renderFrame = (now: number) => {
      const dt = Math.min(0.04, (now - prevTime) / 1000);
      prevTime = now;

      const {
        trackedId: activeTracked,
        isPlaying: playing,
        simSpeed: speed,
        showTrails: trailsOn,
        showVectors: vectorsOn,
        boundaryMode: bMode,
        spawnConfig: activeSpawn,
        onTelemetryUpdate: emitTelemetry,
        onRosterSync: syncRoster,
        onStatusBanner: pushBanner,
      } = propsRef.current;

      if (playing) {
        bodiesRef.current = stepGravitySystem(bodiesRef.current, dt * speed, 5, {
          boundaryMode: bMode,
          arenaHalfExtent: ARENA_HALF_EXTENT,
          onEvent: (ev) => {
            fxEventsRef.current.push(ev);
            if (fxEventsRef.current.length > 48) {
              fxEventsRef.current.shift();
            }
            if (ev.label && ev.kind !== 'boundary_flash') {
              pushBanner(ev.label);
            }
          },
        });
      }

      // Advance FX event ages
      const fxList = fxEventsRef.current;
      for (let i = fxList.length - 1; i >= 0; i--) {
        fxList[i].age += dt;
        if (fxList[i].age >= fxList[i].duration) {
          fxList.splice(i, 1);
        }
      }

      // Detect body count/ID changes (collisions, BH accretion, debris) and sync roster
      const sig = bodiesRef.current
        .filter((b) => b.kind !== 'debris')
        .map((b) => b.id)
        .join(',');
      if (sig !== lastBodySignature) {
        lastBodySignature = sig;
        syncRoster();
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

      // 2. Luminous Containment Arena Perimeter Border (±ARENA_HALF_EXTENT)
      const leftPx = toSx(-ARENA_HALF_EXTENT);
      const rightPx = toSx(ARENA_HALF_EXTENT);
      const topPx = toSy(-ARENA_HALF_EXTENT);
      const bottomPx = toSy(ARENA_HALF_EXTENT);
      const boxW = rightPx - leftPx;
      const boxH = bottomPx - topPx;

      ctx.save();
      if (bMode === 'bounce') {
        ctx.shadowColor = '#22D3EE';
        ctx.shadowBlur = 14;
        ctx.strokeStyle = 'rgba(34, 211, 238, 0.58)';
        ctx.lineWidth = 2;
        ctx.strokeRect(leftPx, topPx, boxW, boxH);
        ctx.shadowBlur = 0;

        // Crisp corner L-brackets
        const corner = 12;
        ctx.strokeStyle = '#67E8F9';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(leftPx, topPx + corner);
        ctx.lineTo(leftPx, topPx);
        ctx.lineTo(leftPx + corner, topPx);
        ctx.moveTo(rightPx - corner, topPx);
        ctx.lineTo(rightPx, topPx);
        ctx.lineTo(rightPx, topPx + corner);
        ctx.moveTo(rightPx, bottomPx - corner);
        ctx.lineTo(rightPx, bottomPx);
        ctx.lineTo(rightPx - corner, bottomPx);
        ctx.moveTo(leftPx + corner, bottomPx);
        ctx.lineTo(leftPx, bottomPx);
        ctx.lineTo(leftPx, bottomPx - corner);
        ctx.stroke();
      } else {
        ctx.setLineDash([6, 6]);
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(leftPx, topPx, boxW, boxH);
      }
      ctx.restore();

      // 3. Polar AU Reference Rings (1.0 AU .. 5.0 AU)
      ctx.save();
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.1)';
      ctx.lineWidth = 1;
      for (const au of [1.0, 2.0, 3.0, 4.0, 5.0]) {
        const rPx = au * 4.0 * scale;
        ctx.beginPath();
        ctx.arc(cx, cy, rPx, 0, Math.PI * 2);
        ctx.stroke();
        ctx.font = '500 9.5px ui-monospace, SFMono-Regular, monospace';
        ctx.fillStyle = 'rgba(148, 163, 184, 0.42)';
        ctx.fillText(`${au.toFixed(0)} AU`, cx + rPx + 4, cy - 3);
      }
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.06)';
      ctx.beginPath();
      ctx.moveTo(leftPx, cy);
      ctx.lineTo(rightPx, cy);
      ctx.moveTo(cx, topPx);
      ctx.lineTo(cx, bottomPx);
      ctx.stroke();
      ctx.restore();

      const bodies = bodiesRef.current;

      // 4. Gravitational Well Glow Contours around Stars, Black Holes & Remnants
      for (const b of bodies) {
        if (
          b.kind === 'star' ||
          b.kind === 'black_hole' ||
          b.kind === 'neutron_star' ||
          b.kind === 'white_dwarf'
        ) {
          const sx = toSx(b.x);
          const sy = toSy(b.z);
          const wellR = Math.max(32, Math.sqrt(Math.max(0.2, b.mass)) * 38);
          const grad = ctx.createRadialGradient(sx, sy, Math.max(2, b.radius * scale), sx, sy, wellR);
          if (b.kind === 'black_hole') {
            grad.addColorStop(0, 'rgba(249, 115, 22, 0.5)');
            grad.addColorStop(0.35, 'rgba(168, 85, 247, 0.2)');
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

      // 5. Orbital Trails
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
            ctx.globalAlpha =
              frac * frac * (b.kind === 'debris' ? 0.65 : b.id === activeTracked ? 0.92 : 0.52);
            ctx.lineWidth =
              b.kind === 'debris'
                ? 1.1
                : b.id === activeTracked
                  ? 1.1 + frac * 1.9
                  : 0.8 + frac * 1.2;
            ctx.beginPath();
            ctx.moveTo(toSx(p0.x), toSy(p0.z));
            ctx.lineTo(toSx(p1.x), toSy(p1.z));
            ctx.stroke();
          }
          ctx.restore();
        }
      }

      // 6. Active FX Events (Cyan Wall Flashes, Shockwaves, Supernova / Planetary Nebula Rings)
      for (const ev of fxList) {
        const t = Math.min(1, ev.age / Math.max(0.01, ev.duration));
        const alpha = (1 - t) * (1 - t);
        const sx = toSx(ev.x);
        const sy = toSy(ev.z);

        ctx.save();
        if (ev.kind === 'boundary_flash') {
          const rPx = (0.6 + t * ev.maxRadius) * scale;
          const g = ctx.createRadialGradient(sx, sy, 1, sx, sy, rPx);
          g.addColorStop(0, `rgba(103, 232, 249, ${(alpha * 0.95).toFixed(2)})`);
          g.addColorStop(0.5, `rgba(34, 211, 238, ${(alpha * 0.45).toFixed(2)})`);
          g.addColorStop(1, 'rgba(34, 211, 238, 0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(sx, sy, rPx, 0, Math.PI * 2);
          ctx.fill();
        } else {
          const rPx = (0.35 + Math.pow(t, 0.72) * ev.maxRadius) * scale;
          ctx.globalAlpha = alpha;
          ctx.strokeStyle = ev.colorHex;
          ctx.lineWidth = ev.kind === 'supernova' || ev.kind === 'hypernova' ? 4.5 : 2.8;
          ctx.shadowColor = ev.colorHex;
          ctx.shadowBlur = 18;
          ctx.beginPath();
          ctx.arc(sx, sy, rPx, 0, Math.PI * 2);
          ctx.stroke();

          // Secondary inner glowing plasma shell for stellar deaths & shatters
          if (
            ev.kind === 'planetary_nebula' ||
            ev.kind === 'supernova' ||
            ev.kind === 'hypernova' ||
            ev.kind === 'black_hole_consume'
          ) {
            ctx.globalAlpha = alpha * 0.35;
            ctx.fillStyle = ev.colorHex;
            ctx.beginPath();
            ctx.arc(sx, sy, rPx * 0.78, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.restore();
      }

      // 7. Aphelion (A) & Perihelion (P) Markers for Tracked Body
      const tracked = bodies.find((b) => b.id === activeTracked) ?? null;
      if (tracked && (tracked.kind === 'planet' || tracked.kind === 'satellite')) {
        const drawApsis = (pos: { x: number; z: number } | null, label: string, color: string) => {
          if (!pos) return;
          const ax = toSx(pos.x);
          const ay = toSy(pos.z);
          if (ax < 10 || ax > cssW - 10 || ay < 10 || ay > cssH - 10) return;
          ctx.save();
          ctx.strokeStyle = color;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(ax, ay, 4.8, 0, Math.PI * 2);
          ctx.stroke();
          ctx.font = '700 9.5px ui-monospace, SFMono-Regular, monospace';
          ctx.fillStyle = color;
          ctx.fillText(label, ax + 7, ay + 3);
          ctx.restore();
        };
        drawApsis(tracked.perihelionPos, 'P', '#34D399');
        drawApsis(tracked.aphelionPos, 'A', '#F59E0B');
      }

      // 8. Velocity & Gravitational Acceleration Vectors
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
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();

          ctx.beginPath();
          ctx.moveTo(x2, y2);
          ctx.lineTo(x2 - Math.cos(ang - 0.42) * 7, y2 - Math.sin(ang - 0.42) * 7);
          ctx.lineTo(x2 - Math.cos(ang + 0.42) * 7, y2 - Math.sin(ang + 0.42) * 7);
          ctx.closePath();
          ctx.fill();

          if (label) {
            ctx.font = '700 10px ui-monospace, SFMono-Regular, monospace';
            ctx.fillText(label, x2 + 5, y2 - 4);
          }
          ctx.restore();
        };

        for (const b of bodies) {
          if (b.kind === 'black_hole' || b.kind === 'debris') continue;
          const isT = b.id === activeTracked;
          if (!isT && b.kind === 'star') continue;
          const bx = toSx(b.x);
          const by = toSy(b.z);
          const vScale = isT ? 14 : 8.5;
          drawArrow(bx, by, b.vx * vScale, b.vz * vScale, '#38BDF8', isT ? 'v' : undefined);
          if (isT) {
            const aMag = Math.hypot(b.ax, b.az);
            const clampedA = Math.min(48, aMag * 22);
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

      // 9. Celestial Bodies (Black Hole, Stars, White Dwarf, Pulsar, Planets, Debris)
      const timeSec = now * 0.001;
      for (const b of bodies) {
        const sx = toSx(b.x);
        const sy = toSy(b.z);
        const rPx = b.kind === 'debris' ? Math.max(2, b.radius * scale) : Math.max(3.6, b.radius * scale);
        const isSelected = b.id === activeTracked;

        if (b.kind === 'black_hole') {
          ctx.save();
          const accGrad = ctx.createRadialGradient(sx, sy, rPx * 0.9, sx, sy, rPx * 3.1);
          accGrad.addColorStop(0, 'rgba(255, 245, 210, 0.96)');
          accGrad.addColorStop(0.28, 'rgba(249, 115, 22, 0.82)');
          accGrad.addColorStop(0.62, 'rgba(220, 38, 38, 0.28)');
          accGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
          ctx.fillStyle = accGrad;
          ctx.beginPath();
          ctx.arc(sx, sy, rPx * 3.1, 0, Math.PI * 2);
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
        } else if (b.kind === 'neutron_star') {
          // Spinning relativistic pulsar jets
          const spinAng = timeSec * 4.5;
          const jetLen = Math.max(20, rPx * 5.2);
          ctx.save();
          ctx.strokeStyle = 'rgba(103, 232, 249, 0.82)';
          ctx.shadowColor = '#22D3EE';
          ctx.shadowBlur = 12;
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.moveTo(sx - Math.cos(spinAng) * jetLen, sy - Math.sin(spinAng) * jetLen);
          ctx.lineTo(sx + Math.cos(spinAng) * jetLen, sy + Math.sin(spinAng) * jetLen);
          ctx.stroke();

          ctx.fillStyle = '#ECFEFF';
          ctx.beginPath();
          ctx.arc(sx, sy, rPx, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else if (b.kind === 'debris') {
          ctx.save();
          ctx.fillStyle = b.colorHex;
          ctx.shadowColor = b.emissiveHex;
          ctx.shadowBlur = 8;
          ctx.beginPath();
          ctx.arc(sx, sy, rPx, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
          continue;
        } else {
          if (b.hasRings) {
            ctx.save();
            ctx.strokeStyle =
              b.ringStyle === 'crystallis'
                ? 'rgba(192, 132, 252, 0.65)'
                : 'rgba(251, 191, 36, 0.6)';
            ctx.lineWidth = 2.6;
            ctx.beginPath();
            ctx.ellipse(sx, sy, rPx * 2.0, rPx * 0.72, -0.35, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }

          ctx.save();
          if (b.kind === 'star' || b.kind === 'white_dwarf') {
            ctx.shadowColor = b.emissiveHex;
            ctx.shadowBlur = b.kind === 'white_dwarf' ? 18 : 22;
          }
          ctx.fillStyle = b.colorHex;
          ctx.beginPath();
          ctx.arc(sx, sy, rPx, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          if (isSelected) {
            ctx.save();
            ctx.strokeStyle = '#38BDF8';
            ctx.lineWidth = 1.5;
            ctx.setLineDash([4, 3]);
            ctx.beginPath();
            ctx.arc(sx, sy, rPx + 5.5, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }
        }

        // Body name caption
        ctx.save();
        ctx.font = isSelected
          ? '700 10.5px ui-sans-serif, system-ui, sans-serif'
          : '500 9.5px ui-sans-serif, system-ui, sans-serif';
        ctx.fillStyle = isSelected ? '#F8FAFC' : 'rgba(203, 213, 225, 0.78)';
        ctx.textAlign = 'center';
        ctx.fillText(b.name, sx, sy + rPx + 12);
        ctx.restore();
      }

      // 10. Interactive Click-and-Drag Launch Preview Vector
      const drag = dragRef.current;
      if (drag.active) {
        const sx1 = toSx(drag.startX);
        const sy1 = toSy(drag.startZ);
        const sx2 = toSx(drag.currX);
        const sy2 = toSy(drag.currZ);

        const vxSim = (drag.currX - drag.startX) * 0.75;
        const vzSim = (drag.currZ - drag.startZ) * 0.75;
        const vSim = Math.hypot(vxSim, vzSim);
        const vKms = vSim * SIM_VEL_TO_KMS;

        const primaryMass =
          bodies
            .filter(
              (b) =>
                b.kind === 'star' ||
                b.kind === 'black_hole' ||
                b.kind === 'neutron_star' ||
                b.kind === 'white_dwarf'
            )
            .reduce((s, b) => s + b.mass, 0) || 1.0;
        const rLaunch = Math.max(0.5, Math.hypot(drag.startX, drag.startZ));
        const vEscKms = Math.sqrt((2 * G_SIM * primaryMass) / rLaunch) * SIM_VEL_TO_KMS;
        const ratio = vKms / Math.max(1e-3, vEscKms);

        const spawnerSpec = activeSpawn
          ? SANDBOX_SPAWNERS.find((s) => s.id === activeSpawn.kind)
          : null;

        ctx.save();
        ctx.fillStyle = spawnerSpec?.colorHex ?? '#38BDF8';
        ctx.beginPath();
        ctx.arc(sx1, sy1, 5.5, 0, Math.PI * 2);
        ctx.fill();

        const arrowColor = ratio >= 1.0 ? '#FB7185' : '#34D399';
        ctx.strokeStyle = arrowColor;
        ctx.fillStyle = arrowColor;
        ctx.lineWidth = 2.4;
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

        ctx.font = '700 11px ui-monospace, SFMono-Regular, monospace';
        ctx.fillStyle = '#F8FAFC';
        const tag = spawnerSpec ? `${spawnerSpec.label} · ` : '';
        ctx.fillText(
          `${tag}v₀ = ${vKms.toFixed(1)} km/s (${ratio >= 1 ? 'Lepas!' : `${(ratio * 100).toFixed(0)}% v_esc`})`,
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
  }, [bodiesRef, fxEventsRef]);

  const clientToWorld = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(rect.width, rect.height) / WORLD_SPAN;
    const wx = (clientX - rect.left - rect.width * 0.5) / scale;
    const wz = (clientY - rect.top - rect.height * 0.5) / scale;
    return {
      wx: Math.max(-ARENA_HALF_EXTENT + 0.8, Math.min(ARENA_HALF_EXTENT - 0.8, wx)),
      wz: Math.max(-ARENA_HALF_EXTENT + 0.8, Math.min(ARENA_HALF_EXTENT - 0.8, wz)),
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const { wx, wz } = clientToWorld(e.clientX, e.clientY);

    // Check if clicking an existing body to select it
    const hitBody = bodiesRef.current.find(
      (b) => b.kind !== 'debris' && Math.hypot(b.x - wx, b.z - wz) < Math.max(0.85, b.radius + 0.45)
    );
    if (hitBody) {
      onSelectTracked(hitBody.id);
      return;
    }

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

    let vx = (d.currX - d.startX) * 0.75;
    let vz = (d.currZ - d.startZ) * 0.75;

    // Quick click without long drag -> auto-inject crisp circular orbit velocity!
    if (Math.hypot(vx, vz) < 0.22) {
      const primaries = bodiesRef.current.filter(
        (b) =>
          b.kind === 'star' ||
          b.kind === 'black_hole' ||
          b.kind === 'neutron_star' ||
          b.kind === 'white_dwarf'
      );
      const totalM = primaries.reduce((acc, b) => acc + b.mass, 0);
      const r = Math.max(1.5, Math.hypot(d.startX, d.startZ));
      if (totalM > 0.05 && propsRef.current.spawnConfig?.kind !== 'star' && propsRef.current.spawnConfig?.kind !== 'black_hole') {
        const vCirc = Math.sqrt((G_SIM * totalM) / r);
        vx = (-d.startZ / r) * vCirc;
        vz = (d.startX / r) * vCirc;
      } else {
        vx = 0;
        vz = 0;
      }
    }

    const idx = launchCounterRef.current++;
    const activeSpawn = propsRef.current.spawnConfig;
    const spawned = activeSpawn
      ? createSandboxBody(activeSpawn.kind, d.startX, d.startZ, vx, vz, activeSpawn.mass, idx)
      : createLaunchedSatellite(d.startX, d.startZ, vx, vz, idx);

    bodiesRef.current = [...bodiesRef.current, spawned];
    onBodyLaunched(spawned.id);
  };

  const activeSpawnerLabel = spawnConfig
    ? SANDBOX_SPAWNERS.find((s) => s.id === spawnConfig.kind)?.label ?? 'Objek'
    : 'Satelit';

  return (
    <div className="relative w-full h-[480px] sm:h-[530px] rounded-xl overflow-hidden border border-white/12 bg-[#02040A]">
      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        style={{ cursor: isDraggingLaunch ? 'grabbing' : 'crosshair', touchAction: 'none' }}
        className="w-full h-full block"
      />

      <div className="pointer-events-none absolute top-3 left-3 px-2.5 py-1.5 rounded-lg bg-[#070B16]/90 border border-white/10 text-[11px] text-[#CBD5E1]">
        <span className="text-[#38BDF8] font-semibold">Klik &amp; Seret</span> untuk meluncurkan{' '}
        <span className="text-[#FDE68A] font-semibold">{activeSpawnerLabel}</span> · Batas Arena:{' '}
        <span className={boundaryMode === 'bounce' ? 'text-[#22D3EE] font-semibold' : 'text-[#94A3B8]'}>
          {boundaryMode === 'bounce' ? 'Pantul Elastis (±22)' : 'Ruang Terbuka'}
        </span>
      </div>

      <div className="pointer-events-none absolute bottom-3 right-3 flex items-center gap-3 px-2.5 py-1 rounded-lg bg-[#070B16]/90 border border-white/10 text-[11px] font-mono text-[#CBD5E1]">
        <span className="text-[#38BDF8]">→ v (Kecepatan)</span>
        <span className="text-[#F59E0B]">→ a_g (Gravitasi)</span>
        <span className="text-[#34D399]">P/A (Apsis)</span>
      </div>
    </div>
  );
};
