import React, { useEffect, useRef } from 'react';
import {
  BuildingConfig,
  BuildingRuntimeState,
  GroundMotionSample,
  SOIL_SPECS,
  SoilType,
  getStressColorHex,
} from './earthquakePhysics';

export interface EarthquakeStageSharedRef {
  buildingA: BuildingRuntimeState;
  buildingB: BuildingRuntimeState;
  ground: GroundMotionSample;
  simTime: number;
  isRunning: boolean;
}

export interface EarthquakeStage2DProps {
  simRef: React.MutableRefObject<EarthquakeStageSharedRef>;
  configA: BuildingConfig;
  configB: BuildingConfig;
  soil: SoilType;
  compareMode: boolean;
}

interface DustParticle2D {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  color: string;
}

export const EarthquakeStage2D: React.FC<EarthquakeStage2DProps> = ({
  simRef,
  configA,
  configB,
  soil,
  compareMode,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const propsRef = useRef({ configA, configB, soil, compareMode });
  propsRef.current = { configA, configB, soil, compareMode };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const particles: DustParticle2D[] = Array.from({ length: 120 }, () => ({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      size: 3,
      alpha: 0,
      color: '#CBD5E1',
    }));
    let spawnedA = false;
    let spawnedB = false;
    let rafId = 0;

    const spawnBurst = (cx: number, cy: number, spreadW: number) => {
      let count = 0;
      for (let i = 0; i < particles.length && count < 44; i++) {
        if (!particles[i].active) {
          const p = particles[i];
          p.active = true;
          p.x = cx + (Math.random() - 0.5) * spreadW;
          p.y = cy + (Math.random() - 0.5) * 40;
          p.vx = (Math.random() - 0.5) * 140;
          p.vy = -40 - Math.random() * 110;
          p.size = 2.5 + Math.random() * 6.5;
          p.alpha = 0.85;
          p.color = Math.random() > 0.35 ? '#94A3B8' : '#FB7185';
          count++;
        }
      }
    };

    const drawBuilding2D = (
      cx: number,
      groundY: number,
      maxAvailH: number,
      bWidth: number,
      cfg: BuildingConfig,
      state: BuildingRuntimeState,
      label: string,
      accentHex: string,
      dispScalePx: number
    ) => {
      const n = state.floors;
      const storyH = Math.min(26, Math.max(15, maxAvailH / Math.max(5, n)));
      const totalH = n * storyH;
      const sinkPx = state.liquefactionSinkM * 13;
      const baseX = cx + (cfg.baseIsolation ? state.uBase * dispScalePx : 0);

      ctx.save();
      ctx.translate(cx, groundY + sinkPx);
      ctx.rotate(state.liquefactionTiltRad);
      ctx.translate(-cx, -(groundY + sinkPx));

      const foundationY = groundY + sinkPx;

      // Foundation mat slab
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.35)';
      ctx.lineWidth = 1.4;
      ctx.fillRect(cx - bWidth * 0.62, foundationY - 6, bWidth * 1.24, 12);
      ctx.strokeRect(cx - bWidth * 0.62, foundationY - 6, bWidth * 1.24, 12);

      // Base Isolation Lead-Rubber Elastomeric Bearings (shearing laterally!)
      let startY = foundationY - 6;
      if (cfg.baseIsolation) {
        const isoH = 14;
        const padOffsets = [-bWidth * 0.42, 0, bWidth * 0.42];
        const shearDx = baseX - cx;
        for (const ox of padOffsets) {
          const xBot = cx + ox;
          const xTop = xBot + shearDx;
          // Laminated elastomeric layers
          ctx.strokeStyle = '#38BDF8';
          ctx.fillStyle = '#0F172A';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(xBot - 9, startY);
          ctx.lineTo(xBot + 9, startY);
          ctx.lineTo(xTop + 9, startY - isoH);
          ctx.lineTo(xTop - 9, startY - isoH);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Internal steel shims
          ctx.strokeStyle = '#F59E0B';
          ctx.lineWidth = 1.2;
          for (let s = 1; s <= 3; s++) {
            const frac = s / 4;
            const xm = xBot + shearDx * frac;
            const ym = startY - isoH * frac;
            ctx.beginPath();
            ctx.moveTo(xm - 8, ym);
            ctx.lineTo(xm + 8, ym);
            ctx.stroke();
          }
        }
        startY -= isoH;
        // Transfer girder above isolators
        ctx.fillStyle = '#1E293B';
        ctx.fillRect(baseX - bWidth * 0.56, startY - 5, bWidth * 1.12, 6);
        startY -= 5;
      }

      // Compute floor screen coordinates
      const floorCentersX: number[] = [];
      const floorTopsY: number[] = [];
      let prevX = baseX;
      let prevY = startY;

      for (let i = 0; i < n; i++) {
        let fx = cx + state.u[i] * dispScalePx;
        let fy = prevY - storyH;

        if (state.collapsed && i >= Math.max(0, state.collapsedAtFloor)) {
          const p = state.collapseProgress;
          const above = i - Math.max(0, state.collapsedAtFloor);
          // Pancake collapse + lateral toppling
          fy = prevY - storyH * (1 - p * 0.68);
          fx += state.collapseDirection * p * (14 + above * 8.5);
        }

        floorCentersX.push(fx);
        floorTopsY.push(fy);

        const stress = state.storyStress[i] ?? 0;
        const dmg = state.storyDamage[i] ?? 0;
        const colColor = getStressColorHex(stress, state.collapsed);

        // Semi-transparent glass interior cutaway bay
        ctx.fillStyle = state.collapsed
          ? 'rgba(251, 113, 133, 0.11)'
          : `rgba(15, 23, 42, ${0.52 + stress * 0.16})`;
        ctx.beginPath();
        ctx.moveTo(prevX - bWidth * 0.5, prevY);
        ctx.lineTo(prevX + bWidth * 0.5, prevY);
        ctx.lineTo(fx + bWidth * 0.5, fy);
        ctx.lineTo(fx - bWidth * 0.5, fy);
        ctx.closePath();
        ctx.fill();

        // Cross-Bracing (Steel X-Braces)
        if (cfg.crossBracing) {
          ctx.strokeStyle = stress > 0.72 ? '#F59E0B' : 'rgba(56, 189, 248, 0.72)';
          ctx.lineWidth = 1.65;
          ctx.beginPath();
          ctx.moveTo(prevX - bWidth * 0.46, prevY);
          ctx.lineTo(fx + bWidth * 0.46, fy);
          ctx.moveTo(prevX + bWidth * 0.46, prevY);
          ctx.lineTo(fx - bWidth * 0.46, fy);
          ctx.stroke();
        }

        // Structural columns (Left, Center, Right) colored by live stress heatmap
        ctx.strokeStyle = colColor;
        ctx.lineWidth = cfg.material === 'flexible-steel' ? 2.8 : 3.6;
        const colOffsets = [-bWidth * 0.48, 0, bWidth * 0.48];
        for (const co of colOffsets) {
          ctx.beginPath();
          ctx.moveTo(prevX + co, prevY);
          ctx.lineTo(fx + co, fy);
          ctx.stroke();
        }

        // Visible fracture cracks when plastic damage exceeds 35%
        if (dmg > 0.32 || state.collapsed) {
          ctx.strokeStyle = '#FB7185';
          ctx.lineWidth = 1.4;
          const midX = (prevX + fx) * 0.5 - bWidth * 0.25;
          const midY = (prevY + fy) * 0.5;
          ctx.beginPath();
          ctx.moveTo(midX - 6, midY - 4);
          ctx.lineTo(midX, midY);
          ctx.lineTo(midX - 3, midY + 4);
          ctx.lineTo(midX + 6, midY + 6);
          ctx.stroke();
        }

        // Floor slab beam
        ctx.fillStyle = stress > 0.78 ? '#7F1D1D' : '#1E293B';
        ctx.strokeStyle = colColor;
        ctx.lineWidth = 1.3;
        ctx.fillRect(fx - bWidth * 0.52, fy - 2.5, bWidth * 1.04, 5);
        ctx.strokeRect(fx - bWidth * 0.52, fy - 2.5, bWidth * 1.04, 5);

        prevX = fx;
        prevY = fy;
      }

      // Tuned Mass Damper (TMD) Golden Pendulum suspended inside top stories
      if (cfg.tmd && n >= 2 && !state.collapsed) {
        const roofX = floorCentersX[n - 1];
        const roofY = floorTopsY[n - 1];
        const tmdShiftPx = state.uTmd * dispScalePx * 0.72;
        const cableLen = Math.min(storyH * 1.55, 36);
        const bobX = roofX + Math.max(-bWidth * 0.36, Math.min(bWidth * 0.36, tmdShiftPx));
        const bobY = roofY + cableLen;

        // Suspension steel cables
        ctx.strokeStyle = '#E2E8F0';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(roofX - 10, roofY + 2);
        ctx.lineTo(bobX, bobY);
        ctx.moveTo(roofX + 10, roofY + 2);
        ctx.lineTo(bobX, bobY);
        ctx.stroke();

        // Hydraulic viscous damper pistons left & right
        ctx.strokeStyle = '#38BDF8';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(roofX - bWidth * 0.44, bobY);
        ctx.lineTo(bobX - 9, bobY);
        ctx.moveTo(roofX + bWidth * 0.44, bobY);
        ctx.lineTo(bobX + 9, bobY);
        ctx.stroke();

        // Golden metallic TMD pendulum sphere (Taipei 101 style)
        const grad = ctx.createRadialGradient(bobX - 3, bobY - 3, 2, bobX, bobY, 11);
        grad.addColorStop(0, '#FEF08A');
        grad.addColorStop(0.55, '#EAB308');
        grad.addColorStop(1, '#854D0E');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(bobX, bobY, 10.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#FEF9C3';
        ctx.lineWidth = 1;
        ctx.stroke();

        ctx.font = '700 8.5px ui-monospace, monospace';
        ctx.fillStyle = '#FEF08A';
        ctx.textAlign = 'center';
        ctx.fillText('TMD', bobX, bobY + 20);
        ctx.textAlign = 'left';
      }

      // Live Inter-Story Drift Vector & Roof Callout
      const topX = floorCentersX[n - 1];
      const topY = floorTopsY[n - 1];
      if (!state.collapsed && Math.abs(state.currentRoofCm) > 1.2) {
        const arrowStartX = cx;
        const arrowEndX = topX;
        const arrowY = topY - 14;
        ctx.strokeStyle = accentHex;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(arrowStartX, arrowY);
        ctx.lineTo(arrowEndX, arrowY);
        ctx.stroke();

        // Arrowhead
        const dir = arrowEndX >= arrowStartX ? 1 : -1;
        ctx.fillStyle = accentHex;
        ctx.beginPath();
        ctx.moveTo(arrowEndX, arrowY);
        ctx.lineTo(arrowEndX - dir * 6, arrowY - 3.5);
        ctx.lineTo(arrowEndX - dir * 6, arrowY + 3.5);
        ctx.closePath();
        ctx.fill();

        // Reference plumb line
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
        ctx.setLineDash([3, 3]);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(cx, startY);
        ctx.lineTo(cx, topY - 18);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      ctx.restore();

      // Tower Header Tag (upright)
      const labelY = Math.max(24, groundY - totalH - (cfg.baseIsolation ? 36 : 24) - 18);
      ctx.textAlign = 'center';
      ctx.font = '700 11.5px ui-sans-serif, system-ui, sans-serif';
      ctx.fillStyle = state.collapsed ? '#FB7185' : accentHex;
      ctx.fillText(label, cx, labelY);

      ctx.font = '600 10px ui-monospace, monospace';
      ctx.fillStyle = '#CBD5E1';
      if (state.collapsed) {
        ctx.fillStyle = '#FB7185';
        ctx.fillText('STRUKTUR RUNTUH', cx, labelY + 13);
      } else {
        ctx.fillText(
          `fn ${state.naturalFreqHz.toFixed(2)} Hz · Δ ${Math.abs(state.currentRoofCm).toFixed(1)} cm`,
          cx,
          labelY + 13
        );
      }
      ctx.textAlign = 'left';
    };

    let lastTime = performance.now();

    const render = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.004, (now - lastTime) / 1000));
      lastTime = now;

      const rect = canvas.getBoundingClientRect();
      const width = Math.max(320, Math.floor(rect.width));
      const height = Math.max(360, Math.floor(rect.height));
      const dpr = Math.min(2, window.devicePixelRatio || 1);

      if (canvas.width !== Math.floor(width * dpr) || canvas.height !== Math.floor(height * dpr)) {
        canvas.width = Math.floor(width * dpr);
        canvas.height = Math.floor(height * dpr);
      }

      const sim = simRef.current;
      const { configA: cfgA, configB: cfgB, soil: curSoil, compareMode: isCompare } = propsRef.current;
      const soilSpec = SOIL_SPECS[curSoil];

      ctx.save();
      ctx.scale(dpr, dpr);

      // Deep blueprint slate sky gradient
      const skyGrad = ctx.createLinearGradient(0, 0, 0, height);
      skyGrad.addColorStop(0, '#040814');
      skyGrad.addColorStop(0.68, '#0B1328');
      skyGrad.addColorStop(1, '#0F172A');
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, width, height);

      // Engineering grid lines in sky
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.06)';
      ctx.lineWidth = 1;
      for (let gx = 0; gx < width; gx += 32) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, height);
        ctx.stroke();
      }
      for (let gy = 0; gy < height; gy += 32) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(width, gy);
        ctx.stroke();
      }

      const groundBaseY = height - 96;
      const shakeShiftX = sim.ground.dispX * 52;
      const shakeShiftY = sim.ground.dispY * 36;
      const surfaceY = groundBaseY + shakeShiftY;

      // Geological Cross-Section: Upper Soil Layer (Alluvial / Saturated Sand / Bedrock)
      const soilGrad = ctx.createLinearGradient(0, surfaceY, 0, height);
      soilGrad.addColorStop(0, soilSpec.colorTopHex);
      soilGrad.addColorStop(0.55, soilSpec.colorDeepHex);
      soilGrad.addColorStop(1, '#0F172A');
      ctx.fillStyle = soilGrad;
      ctx.fillRect(0, surfaceY, width, height - surfaceY);

      // Bedrock deep granite stratum at bottom
      const bedrockY = surfaceY + 52;
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(0, bedrockY, width, height - bedrockY);
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(0, bedrockY);
      ctx.lineTo(width, bedrockY);
      ctx.stroke();

      // Travelling Seismic P / S / Surface Wave Propagation Band inside the Soil
      if (sim.isRunning && sim.ground.envelope > 0.02) {
        const waveT = sim.simTime;
        const phase = sim.ground.phase;
        const amp = Math.min(18, 4 + sim.ground.pgaG * 14);
        ctx.save();
        if (phase === 'p-wave') {
          // Longitudinal compression bands travelling horizontally
          for (let wx = 0; wx < width; wx += 26) {
            const compress = Math.sin(wx * 0.045 - waveT * 14);
            ctx.strokeStyle = `rgba(56, 189, 248, ${0.14 + Math.max(0, compress) * 0.35})`;
            ctx.lineWidth = 2 + Math.max(0, compress) * 2.5;
            ctx.beginPath();
            ctx.moveTo(wx + compress * 6, surfaceY + 6);
            ctx.lineTo(wx + compress * 6, bedrockY - 4);
            ctx.stroke();
          }
        } else {
          // S-wave / Surface rolling transverse wave ribbon
          ctx.strokeStyle =
            phase === 'surface' ? 'rgba(251, 113, 133, 0.7)' : 'rgba(245, 158, 11, 0.72)';
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          for (let wx = 0; wx <= width; wx += 8) {
            const wy =
              surfaceY +
              26 +
              Math.sin(wx * 0.028 - waveT * (phase === 'surface' ? 7.5 : 10.5)) * amp;
            if (wx === 0) ctx.moveTo(wx, wy);
            else ctx.lineTo(wx, wy);
          }
          ctx.stroke();
        }
        ctx.restore();
      }

      // Liquefaction pore-water pressure shimmer when active
      const maxPore = Math.max(sim.buildingA.porePressure, isCompare ? sim.buildingB.porePressure : 0);
      if (curSoil === 'liquefaction' && maxPore > 0.15) {
        ctx.fillStyle = `rgba(56, 189, 248, ${maxPore * 0.28})`;
        ctx.fillRect(0, surfaceY, width, bedrockY - surfaceY);
      }

      // Ground surface datum line
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, surfaceY);
      ctx.lineTo(width, surfaceY);
      ctx.stroke();

      // Geological stratum labels
      ctx.font = '600 10px ui-monospace, monospace';
      ctx.fillStyle = 'rgba(226, 232, 240, 0.72)';
      ctx.fillText(`LAPISAN TANAH: ${soilSpec.label.toUpperCase()}`, 12, surfaceY + 16);
      ctx.fillStyle = 'rgba(148, 163, 184, 0.75)';
      ctx.fillText('BATUAN DASAR (BEDROCK GRANIT)', 12, bedrockY + 18);

      // Render Buildings on Synchronized Shake Table
      const availH = surfaceY - 64;
      const dispScalePx = 110;
      const bWidth = isCompare ? Math.min(108, width * 0.18) : Math.min(132, width * 0.25);

      const cxA = (isCompare ? width * 0.3 : width * 0.5) + shakeShiftX;
      drawBuilding2D(
        cxA,
        surfaceY,
        availH,
        bWidth,
        cfgA,
        sim.buildingA,
        isCompare ? 'GEDUNG A' : 'STRUKTUR UJI',
        '#38BDF8',
        dispScalePx
      );

      if (sim.buildingA.collapsed && !spawnedA) {
        spawnBurst(cxA, surfaceY - 45, bWidth * 1.1);
        spawnedA = true;
      } else if (!sim.buildingA.collapsed) {
        spawnedA = false;
      }

      if (isCompare) {
        const cxB = width * 0.7 + shakeShiftX;
        drawBuilding2D(
          cxB,
          surfaceY,
          availH,
          bWidth,
          cfgB,
          sim.buildingB,
          'GEDUNG B',
          '#34D399',
          dispScalePx
        );

        if (sim.buildingB.collapsed && !spawnedB) {
          spawnBurst(cxB, surfaceY - 45, bWidth * 1.1);
          spawnedB = true;
        } else if (!sim.buildingB.collapsed) {
          spawnedB = false;
        }
      }

      // Collapse dust & rubble particles
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        if (!p.active) continue;
        p.vy += 260 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.alpha -= 0.45 * dt;
        if (p.y > surfaceY) {
          p.y = surfaceY;
          p.vy *= -0.25;
          p.vx *= 0.65;
        }
        if (p.alpha <= 0.02) {
          p.active = false;
          continue;
        }
        ctx.globalAlpha = Math.max(0, p.alpha);
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x, p.y, p.size, p.size);
      }
      ctx.globalAlpha = 1;

      ctx.restore();
      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);
    return () => window.cancelAnimationFrame(rafId);
  }, [simRef]);

  return (
    <div className="space-y-2">
      <div className="rounded-xl overflow-hidden border border-white/12 bg-slate-950">
        <canvas
          ref={canvasRef}
          className="w-full h-[400px] sm:h-[450px] block"
          aria-label="2D Earthquake structural cross-section cutaway simulation"
        />
      </div>

      {/* Clean Legend Strip Below Canvas (Zero overlays blocking viewport) */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[11px] text-[#94A3B8]">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#22D3EE]" />
            <span>Aman</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#F59E0B]" />
            <span>Retak / Leleh</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#EF4444]" />
            <span>Kritis / Runtuh</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#EAB308]" />
            <span>Bandul TMD (Anti-Fase)</span>
          </span>
        </div>
        <span className="font-mono text-[10.5px] text-[#64748B]">
          2D Engineering Cutaway · Vektor Drift &amp; Propagasi Gelombang Tanah
        </span>
      </div>
    </div>
  );
};
