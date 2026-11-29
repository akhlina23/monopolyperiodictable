import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  Box,
  Flame,
  Layers,
  Pause,
  Play,
  RotateCcw,
} from 'lucide-react';
import {
  GAMMA_MONATOMIC,
  GasParticle,
  PvPoint,
  R_GAS,
  THERMO_PROCESSES,
  ThermoProcessLock,
  ThermoState,
  applyProcessConstraint,
  computeIdealGasState,
  computeSpeedHistogram,
  createGasParticles,
  evaluateMaxwellBoltzmannPdf,
  speedToParticleHex,
  stepGasParticles,
} from './thermodynamicsPhysics';
import {
  detectSoftwareWebGL,
  disposeObject3DTree,
  scheduleSoftwareAfterDraw,
} from './threeLabUtils';

export interface ThermodynamicsLabViewProps {
  viewMode: '2d' | '3d';
  onViewModeChange: (mode: '2d' | '3d') => void;
}

function volumeToPistonNorm(volumeLiters: number): number {
  return Math.max(0.16, Math.min(1.0, (volumeLiters - 2) / 43));
}

function tempToHeaterColor(temperatureK: number): string {
  const t = Math.max(0, Math.min(1, (temperatureK - 120) / 780));
  if (t < 0.35) return '#38BDF8';
  if (t < 0.65) return '#F59E0B';
  return '#EF4444';
}

// ---------------------------------------------------------------------------
// REAL-TIME P–V DIAGRAM SVG CHART
// ---------------------------------------------------------------------------

const PvDiagramChart: React.FC<{
  state: ThermoState;
  trace: PvPoint[];
}> = ({ state, trace }) => {
  const W = 280;
  const H = 152;
  const padL = 36;
  const padR = 14;
  const padT = 14;
  const padB = 26;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const maxV = 48;
  const maxP = Math.max(8, Math.ceil(state.pressureAtm * 1.45));

  const toX = (v: number) => padL + (v / maxV) * plotW;
  const toY = (p: number) => padT + plotH - Math.min(1, p / maxP) * plotH;

  // Theoretical isotherm through current state
  const isothermPath = useMemo(() => {
    const pts: string[] = [];
    for (let v = 5; v <= 45; v += 1.5) {
      const pAtm = (state.molesN * R_GAS * state.temperatureK) / v / 101.325;
      if (pAtm <= maxP * 1.15) {
        pts.push(`${pts.length === 0 ? 'M' : 'L'} ${toX(v).toFixed(1)} ${toY(pAtm).toFixed(1)}`);
      }
    }
    return pts.join(' ');
  }, [state.molesN, state.temperatureK, maxP]);

  // Theoretical adiabat through current state (P * V^gamma = const)
  const adiabatPath = useMemo(() => {
    const k = state.pressureAtm * Math.pow(state.volumeLiters, GAMMA_MONATOMIC);
    const pts: string[] = [];
    for (let v = 5; v <= 45; v += 1.5) {
      const pAtm = k / Math.pow(v, GAMMA_MONATOMIC);
      if (pAtm <= maxP * 1.15) {
        pts.push(`${pts.length === 0 ? 'M' : 'L'} ${toX(v).toFixed(1)} ${toY(pAtm).toFixed(1)}`);
      }
    }
    return pts.join(' ');
  }, [state.pressureAtm, state.volumeLiters, maxP]);

  const tracePath = useMemo(() => {
    if (trace.length < 2) return '';
    return trace
      .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${toX(pt.vLiters).toFixed(1)} ${toY(pt.pAtm).toFixed(1)}`)
      .join(' ');
  }, [trace, maxP]);

  const cx = toX(state.volumeLiters);
  const cy = toY(state.pressureAtm);

  return (
    <div className="rounded-xl bg-slate-900/75 border border-white/10 p-3 space-y-1.5">
      <div className="flex items-center justify-between text-[11px] font-mono">
        <span className="text-[#F4F1EA] font-semibold">Diagram P–V (Real-Time)</span>
        <span className="text-[#94A3B8]">Isoterm (biru) · Adiabat (amber)</span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-[144px] block">
        <rect x={padL} y={padT} width={plotW} height={plotH} fill="#040B1A" rx="4" />
        {/* Grid lines */}
        {[0.25, 0.5, 0.75].map((f) => (
          <g key={f}>
            <line
              x1={padL}
              y1={padT + plotH * f}
              x2={padL + plotW}
              y2={padT + plotH * f}
              stroke="rgba(148,163,184,0.14)"
              strokeWidth="1"
            />
            <line
              x1={padL + plotW * f}
              y1={padT}
              x2={padL + plotW * f}
              y2={padT + plotH}
              stroke="rgba(148,163,184,0.14)"
              strokeWidth="1"
            />
          </g>
        ))}

        {/* Reference curves */}
        <path d={isothermPath} fill="none" stroke="#38BDF8" strokeWidth="1.2" strokeDasharray="3 3" opacity="0.6" />
        <path d={adiabatPath} fill="none" stroke="#F59E0B" strokeWidth="1.2" strokeDasharray="4 3" opacity="0.6" />

        {/* Live traced process path */}
        {tracePath && (
          <path d={tracePath} fill="none" stroke="#34D399" strokeWidth="2.2" strokeLinecap="round" />
        )}

        {/* Current state crosshair & dot */}
        <line x1={cx} y1={padT} x2={cx} y2={padT + plotH} stroke="rgba(52,211,153,0.28)" strokeDasharray="2 2" />
        <line x1={padL} y1={cy} x2={padL + plotW} y2={cy} stroke="rgba(52,211,153,0.28)" strokeDasharray="2 2" />
        <circle cx={cx} cy={cy} r="4.5" fill="#34D399" stroke="#FFFFFF" strokeWidth="1.5" />

        {/* Axis labels */}
        <text x="6" y={padT + 10} fill="#94A3B8" fontSize="9" fontFamily="monospace">
          {maxP}atm
        </text>
        <text x="14" y={padT + plotH} fill="#94A3B8" fontSize="9" fontFamily="monospace">
          0
        </text>
        <text x={padL + plotW - 22} y={H - 7} fill="#94A3B8" fontSize="9" fontFamily="monospace">
          45 L
        </text>
        <text x={padL} y={H - 7} fill="#94A3B8" fontSize="9" fontFamily="monospace">
          V (L)
        </text>
      </svg>
    </div>
  );
};

// ---------------------------------------------------------------------------
// MAXWELL-BOLTZMANN SPEED DISTRIBUTION HISTOGRAM SVG
// ---------------------------------------------------------------------------

const MaxwellBoltzmannChart: React.FC<{
  temperatureK: number;
  rmsSpeedMs: number;
  histogram: number[];
}> = ({ temperatureK, rmsSpeedMs, histogram }) => {
  const W = 280;
  const H = 152;
  const padL = 24;
  const padR = 12;
  const padT = 14;
  const padB = 26;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const maxSpeed = 1600;

  const { curvePath, peakPdf } = useMemo(() => {
    let maxVal = 0.0012;
    const samples: Array<{ v: number; pdf: number }> = [];
    for (let v = 0; v <= maxSpeed; v += 30) {
      const pdf = evaluateMaxwellBoltzmannPdf(v, temperatureK);
      if (pdf > maxVal) maxVal = pdf;
      samples.push({ v, pdf });
    }
    const yScale = plotH / (maxVal * 1.18);
    const d = samples
      .map((s, idx) => {
        const x = padL + (s.v / maxSpeed) * plotW;
        const y = padT + plotH - s.pdf * yScale;
        return `${idx === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
      })
      .join(' ');
    return { curvePath: d, peakPdf: maxVal * 1.18 };
  }, [temperatureK, plotW, plotH]);

  const binW = plotW / Math.max(1, histogram.length);
  const rmsX = padL + Math.min(1, rmsSpeedMs / maxSpeed) * plotW;

  return (
    <div className="rounded-xl bg-slate-900/75 border border-white/10 p-3 space-y-1.5">
      <div className="flex items-center justify-between text-[11px] font-mono">
        <span className="text-[#F4F1EA] font-semibold">Distribusi Maxwell-Boltzmann</span>
        <span className="text-[#F59E0B] tabular-nums">v_rms = {Math.round(rmsSpeedMs)} m/s</span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-[144px] block">
        <rect x={padL} y={padT} width={plotW} height={plotH} fill="#040B1A" rx="4" />

        {/* Live binned particle histogram */}
        {histogram.map((density, i) => {
          const speedCenter = ((i + 0.5) / histogram.length) * maxSpeed;
          const barH = Math.min(plotH, (density / peakPdf) * plotH);
          return (
            <rect
              key={i}
              x={padL + i * binW + 1}
              y={padT + plotH - barH}
              width={Math.max(2, binW - 2)}
              height={barH}
              fill={speedToParticleHex(speedCenter)}
              opacity="0.72"
              rx="1.5"
            />
          );
        })}

        {/* Smooth theoretical MB PDF curve */}
        <path d={curvePath} fill="none" stroke="#F8FAFC" strokeWidth="2" />

        {/* v_rms vertical marker */}
        <line
          x1={rmsX}
          y1={padT}
          x2={rmsX}
          y2={padT + plotH}
          stroke="#F59E0B"
          strokeWidth="1.4"
          strokeDasharray="3 3"
        />

        {/* Axis labels */}
        <text x={padL} y={H - 7} fill="#94A3B8" fontSize="9" fontFamily="monospace">
          0 m/s
        </text>
        <text x={padL + plotW * 0.44} y={H - 7} fill="#94A3B8" fontSize="9" fontFamily="monospace">
          800
        </text>
        <text x={padL + plotW - 34} y={H - 7} fill="#94A3B8" fontSize="9" fontFamily="monospace">
          1600
        </text>
      </svg>
    </div>
  );
};

// ---------------------------------------------------------------------------
// 2D KINETIC THEORY PISTON CHAMBER CANVAS
// ---------------------------------------------------------------------------

interface Thermo2DCanvasProps {
  state: ThermoState;
  particlesRef: React.MutableRefObject<GasParticle[]>;
  isPlaying: boolean;
  onHistogramTick: (bins: number[]) => void;
}

const Thermo2DCanvas: React.FC<Thermo2DCanvasProps> = ({
  state,
  particlesRef,
  isPlaying,
  onHistogramTick,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef(state);
  const isPlayingRef = useRef(isPlaying);
  const histAccumRef = useRef(0);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    isPlayingRef.current = isPlaying;
  }, [isPlaying]);

  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();

    const renderFrame = (now: number) => {
      const dt = Math.min(0.04, Math.max(0.005, (now - lastTs) / 1000));
      lastTs = now;

      const s = stateRef.current;
      const pistonNorm = volumeToPistonNorm(s.volumeLiters);

      if (isPlayingRef.current) {
        stepGasParticles(particlesRef.current, dt, s.temperatureK, pistonNorm);
        histAccumRef.current += dt;
        if (histAccumRef.current >= 0.14) {
          histAccumRef.current = 0;
          onHistogramTick(computeSpeedHistogram(particlesRef.current, 16, 1600));
        }
      }

      const canvas = canvasRef.current;
      if (canvas) {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const rect = canvas.getBoundingClientRect();
        const w = Math.max(320, Math.floor(rect.width));
        const h = Math.max(360, Math.floor(rect.height));
        if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
          canvas.width = Math.floor(w * dpr);
          canvas.height = Math.floor(h * dpr);
        }
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.save();
          ctx.scale(dpr, dpr);

          // Dark space lab backdrop
          ctx.fillStyle = '#040A18';
          ctx.fillRect(0, 0, w, h);

          const chamberW = Math.min(340, w * 0.62);
          const chamberMaxH = h - 122;
          const leftX = (w - chamberW) * 0.5;
          const bottomY = h - 46;
          const topWallY = bottomY - chamberMaxH;
          const pistonBottomY = bottomY - pistonNorm * chamberMaxH;

          // Subtle chamber cavity background
          ctx.fillStyle = '#071124';
          ctx.fillRect(leftX, topWallY, chamberW, chamberMaxH);

          // Thermal base plate glow
          const heaterHex = tempToHeaterColor(s.temperatureK);
          const heatGrad = ctx.createLinearGradient(0, bottomY, 0, bottomY - 70);
          heatGrad.addColorStop(0, `${heaterHex}55`);
          heatGrad.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = heatGrad;
          ctx.fillRect(leftX, bottomY - 70, chamberW, 70);

          // Graduated Volume ticks along left exterior
          ctx.font = '10px ui-monospace, monospace';
          ctx.fillStyle = '#94A3B8';
          ctx.strokeStyle = 'rgba(148,163,184,0.45)';
          ctx.lineWidth = 1;
          for (const vol of [5, 15, 25, 35, 45]) {
            const ty = bottomY - volumeToPistonNorm(vol) * chamberMaxH;
            ctx.beginPath();
            ctx.moveTo(leftX - 10, ty);
            ctx.lineTo(leftX, ty);
            ctx.stroke();
            ctx.fillText(`${vol}L`, leftX - 36, ty + 3);
          }

          // Render color-coded kinetic gas particles
          const pts = particlesRef.current;
          for (let i = 0; i < pts.length; i++) {
            const p = pts[i];
            const px = leftX + ((p.x + 1) * 0.5) * (chamberW - 14) + 7;
            const py = bottomY - p.y * chamberMaxH;
            const color = speedToParticleHex(p.speedMs);

            // Subtle velocity tail
            ctx.strokeStyle = color;
            ctx.globalAlpha = 0.35;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(px, py);
            ctx.lineTo(px - p.vx * 0.012, py + p.vy * 0.012);
            ctx.stroke();

            ctx.globalAlpha = 1;
            ctx.fillStyle = color;
            ctx.beginPath();
            ctx.arc(px, py, 4.4, 0, Math.PI * 2);
            ctx.fill();
          }

          // Piston shaft & metallic head
          const pistonThick = 20;
          const rodW = 18;
          ctx.fillStyle = '#64748B';
          ctx.fillRect(w * 0.5 - rodW * 0.5, 16, rodW, Math.max(8, pistonBottomY - pistonThick - 16));

          // T-handle
          ctx.fillStyle = '#94A3B8';
          ctx.fillRect(w * 0.5 - 42, 10, 84, 10);

          // Metallic piston plunger head
          const pistonGrad = ctx.createLinearGradient(leftX, 0, leftX + chamberW, 0);
          pistonGrad.addColorStop(0, '#475569');
          pistonGrad.addColorStop(0.5, '#CBD5E1');
          pistonGrad.addColorStop(1, '#475569');
          ctx.fillStyle = pistonGrad;
          ctx.fillRect(leftX + 3, pistonBottomY - pistonThick, chamberW - 6, pistonThick);

          // Rubber O-ring seals on piston edges
          ctx.fillStyle = '#0F172A';
          ctx.fillRect(leftX + 1, pistonBottomY - pistonThick + 4, 5, 4);
          ctx.fillRect(leftX + chamberW - 6, pistonBottomY - pistonThick + 4, 5, 4);

          // Heavy glass/steel cylinder walls & thermal base plate
          ctx.strokeStyle = '#64748B';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(leftX, topWallY);
          ctx.lineTo(leftX, bottomY);
          ctx.lineTo(leftX + chamberW, bottomY);
          ctx.lineTo(leftX + chamberW, topWallY);
          ctx.stroke();

          // Glowing thermal base bar
          ctx.fillStyle = heaterHex;
          ctx.fillRect(leftX + 2, bottomY + 3, chamberW - 4, 8);

          // Pressure readout badge on right wall
          ctx.font = 'bold 11px ui-monospace, monospace';
          ctx.fillStyle = '#E2E8F0';
          ctx.fillText(`P = ${s.pressureAtm.toFixed(2)} atm`, leftX + chamberW + 14, bottomY - chamberMaxH * 0.5);
          ctx.fillStyle = heaterHex;
          ctx.fillText(`T = ${Math.round(s.temperatureK)} K`, leftX + chamberW + 14, bottomY - 2);

          // Speed color legend bar at top-left
          ctx.font = '10px ui-monospace, monospace';
          ctx.fillStyle = '#94A3B8';
          ctx.fillText('Lambat', 14, 20);
          const legGrad = ctx.createLinearGradient(56, 0, 146, 0);
          legGrad.addColorStop(0, '#2563EB');
          legGrad.addColorStop(0.35, '#38BDF8');
          legGrad.addColorStop(0.7, '#F59E0B');
          legGrad.addColorStop(1, '#EF4444');
          ctx.fillStyle = legGrad;
          ctx.fillRect(56, 12, 90, 8);
          ctx.fillStyle = '#94A3B8';
          ctx.fillText('Cepat', 152, 20);

          ctx.restore();
        }
      }

      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => cancelAnimationFrame(rafId);
  }, [particlesRef, onHistogramTick]);

  return (
    <canvas
      ref={canvasRef}
      className="w-full h-[460px] rounded-xl border border-white/12 bg-[#040A18] block"
    />
  );
};

// ---------------------------------------------------------------------------
// 3D GLASS CYLINDER + MOVING METALLIC PISTON + 3D BOUNCING GAS SPHERES
// ---------------------------------------------------------------------------

interface Thermo3DSceneProps {
  state: ThermoState;
  particlesRef: React.MutableRefObject<GasParticle[]>;
  isPlaying: boolean;
  onHistogramTick: (bins: number[]) => void;
}

const Thermo3DScene: React.FC<Thermo3DSceneProps> = ({
  state,
  particlesRef,
  isPlaying,
  onHistogramTick,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const stateRef = useRef(state);
  const isPlayingRef = useRef(isPlaying);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    isPlayingRef.current = isPlaying;
  }, [isPlaying]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftware = detectSoftwareWebGL();
    const width = Math.max(320, container.clientWidth);
    const height = Math.max(420, container.clientHeight || 460);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#040A19');

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 120);
    camera.position.set(5.6, 4.4, 7.6);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftware,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isSoftware ? 1 : 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.target.set(0, 2.35, 0);
    controls.minDistance = 4.2;
    controls.maxDistance = 20;
    controls.maxPolarAngle = Math.PI * 0.49;

    scene.add(new THREE.HemisphereLight('#E0F2FE', '#0F172A', 0.85));
    const key = new THREE.DirectionalLight('#FFFFFF', 1.85);
    key.position.set(6, 12, 8);
    scene.add(key);
    const rim = new THREE.DirectionalLight('#38BDF8', 0.9);
    rim.position.set(-7, 6, -6);
    scene.add(rim);

    const rootGroup = new THREE.Group();
    scene.add(rootGroup);

    // Lab floor disc at y = 0
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(7.2, 48),
      new THREE.MeshStandardMaterial({ color: '#0A1224', roughness: 0.72, metalness: 0.25 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0;
    rootGroup.add(floor);

    const grid = new THREE.GridHelper(12, 16, '#1E3A5F', '#0F172A');
    grid.position.y = 0.01;
    rootGroup.add(grid);

    const cylRadius = 1.48;
    const cylHeight = 4.1;
    const baseHeight = 0.48;
    const heaterHeight = 0.12;
    const chamberFloorY = baseHeight + heaterHeight; // 0.60

    const darkMetalMat = new THREE.MeshStandardMaterial({
      color: '#1E293B',
      metalness: 0.78,
      roughness: 0.3,
    });
    const steelMat = new THREE.MeshStandardMaterial({
      color: '#CBD5E1',
      metalness: 0.9,
      roughness: 0.18,
    });
    const sealMat = new THREE.MeshStandardMaterial({
      color: '#0F172A',
      metalness: 0.1,
      roughness: 0.85,
    });

    // 1. Grounded heavy pedestal sitting flush on y = 0 (y = 0 to 0.48)
    const pedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(1.92, 2.08, baseHeight, 36),
      darkMetalMat
    );
    pedestal.position.y = baseHeight * 0.5;
    rootGroup.add(pedestal);

    // 2. Thermal heater plate sitting flush on pedestal (y = 0.48 to 0.60)
    const heaterMat = new THREE.MeshStandardMaterial({
      color: '#38BDF8',
      emissive: '#38BDF8',
      emissiveIntensity: 0.9,
      roughness: 0.35,
      metalness: 0.5,
    });
    const heaterPlate = new THREE.Mesh(
      new THREE.CylinderGeometry(cylRadius - 0.02, cylRadius - 0.02, heaterHeight, 32),
      heaterMat
    );
    heaterPlate.position.y = baseHeight + heaterHeight * 0.5;
    rootGroup.add(heaterPlate);

    // 3. Top structural flange collar ring anchored to 4 vertical steel tie-rods (zero floating gaps)
    const topFlangeY = chamberFloorY + cylHeight;
    const topCollar = new THREE.Mesh(
      new THREE.TorusGeometry(cylRadius + 0.18, 0.11, 14, 36),
      darkMetalMat
    );
    topCollar.rotation.x = Math.PI / 2;
    topCollar.position.y = topFlangeY;
    rootGroup.add(topCollar);

    const bridgeBar = new THREE.Mesh(
      new THREE.BoxGeometry((cylRadius + 0.2) * 2, 0.16, 0.34),
      darkMetalMat
    );
    bridgeBar.position.y = topFlangeY + 0.05;
    rootGroup.add(bridgeBar);

    const bushing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.26, 0.28, 20),
      steelMat
    );
    bushing.position.y = topFlangeY + 0.12;
    rootGroup.add(bushing);

    // 4 tie-rods anchored cleanly from pedestal top (y = baseHeight) to topCollar (y = topFlangeY)
    const rodLen = topFlangeY - baseHeight;
    const tieRodGeo = new THREE.CylinderGeometry(0.055, 0.055, rodLen, 12);
    for (let i = 0; i < 4; i++) {
      const ang = (i * Math.PI) / 2 + Math.PI / 4;
      const rod = new THREE.Mesh(tieRodGeo, steelMat);
      rod.position.set(
        Math.cos(ang) * (cylRadius + 0.22),
        baseHeight + rodLen * 0.5,
        Math.sin(ang) * (cylRadius + 0.22)
      );
      rootGroup.add(rod);
    }

    // 4. Moving Metallic Piston Assembly (head + rubber O-ring + vertical shaft + top T-handle)
    const pistonGroup = new THREE.Group();
    rootGroup.add(pistonGroup);

    const pistonHeadH = 0.26;
    const pistonHead = new THREE.Mesh(
      new THREE.CylinderGeometry(cylRadius - 0.05, cylRadius - 0.05, pistonHeadH, 32),
      steelMat
    );
    pistonHead.position.y = pistonHeadH * 0.5;
    pistonGroup.add(pistonHead);

    const oRing = new THREE.Mesh(
      new THREE.TorusGeometry(cylRadius - 0.04, 0.04, 12, 32),
      sealMat
    );
    oRing.rotation.x = Math.PI / 2;
    oRing.position.y = pistonHeadH * 0.5;
    pistonGroup.add(oRing);

    const shaftLen = 4.6;
    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.13, 0.13, shaftLen, 18),
      steelMat
    );
    shaft.position.y = pistonHeadH + shaftLen * 0.5;
    pistonGroup.add(shaft);

    const handleBar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.1, 0.1, 1.5, 16),
      darkMetalMat
    );
    handleBar.rotation.z = Math.PI / 2;
    handleBar.position.y = pistonHeadH + shaftLen;
    pistonGroup.add(handleBar);

    // 5. InstancedMesh of 3D bouncing gas particles inside glass cylinder (frustumCulled = false)
    const MAX_PARTICLES = 240;
    const sphereGeo = new THREE.SphereGeometry(0.088, 12, 12);
    const sphereMat = new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      roughness: 0.25,
      metalness: 0.2,
    });
    const instancedSpheres = new THREE.InstancedMesh(sphereGeo, sphereMat, MAX_PARTICLES);
    instancedSpheres.frustumCulled = false;
    instancedSpheres.renderOrder = 1;
    rootGroup.add(instancedSpheres);

    // 6. Translucent Borosilicate Glass Cylinder Wall (opacity: 0.4, depthWrite: false, renderOrder: 3)
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: '#E0F2FE',
      transparent: true,
      opacity: 0.4,
      roughness: 0.08,
      metalness: 0.05,
      reflectivity: 0.9,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const glassCylinder = new THREE.Mesh(
      new THREE.CylinderGeometry(cylRadius, cylRadius, cylHeight, 40, 1, true),
      glassMat
    );
    glassCylinder.position.y = chamberFloorY + cylHeight * 0.5;
    glassCylinder.renderOrder = 3;
    rootGroup.add(glassCylinder);

    const dummy = new THREE.Object3D();
    const tmpColor = new THREE.Color();
    let disposed = false;
    let frameId = 0;
    let lastTs = performance.now();
    let histAccum = 0;

    const animate = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.04, Math.max(0.005, (now - lastTs) / 1000));
      lastTs = now;

      const s = stateRef.current;
      const pistonNorm = volumeToPistonNorm(s.volumeLiters);

      if (isPlayingRef.current) {
        stepGasParticles(particlesRef.current, dt, s.temperatureK, pistonNorm);
        histAccum += dt;
        if (histAccum >= 0.16) {
          histAccum = 0;
          onHistogramTick(computeSpeedHistogram(particlesRef.current, 16, 1600));
        }
      }

      // Update piston vertical height & thermal heater color
      const pistonWorldY = chamberFloorY + pistonNorm * (cylHeight - 0.12);
      pistonGroup.position.y = pistonWorldY;

      const heaterHex = tempToHeaterColor(s.temperatureK);
      heaterMat.color.set(heaterHex);
      heaterMat.emissive.set(heaterHex);

      // Update InstancedMesh gas particles
      const pts = particlesRef.current;
      const activeCount = Math.min(MAX_PARTICLES, pts.length);
      instancedSpheres.count = activeCount;
      const innerR = cylRadius - 0.16;
      const usableH = cylHeight - 0.12;

      for (let i = 0; i < activeCount; i++) {
        const p = pts[i];
        dummy.position.set(
          p.x * innerR,
          chamberFloorY + 0.08 + p.y * usableH,
          p.z * innerR
        );
        dummy.updateMatrix();
        instancedSpheres.setMatrixAt(i, dummy.matrix);
        tmpColor.set(speedToParticleHex(p.speedMs));
        instancedSpheres.setColorAt(i, tmpColor);
      }
      instancedSpheres.instanceMatrix.needsUpdate = true;
      if (instancedSpheres.instanceColor) {
        instancedSpheres.instanceColor.needsUpdate = true;
      }

      controls.update();
      renderer.render(scene, camera);

      if (isSoftware) {
        scheduleSoftwareAfterDraw(
          renderer,
          () => disposed,
          (id) => {
            frameId = id;
          },
          animate
        );
      } else {
        frameId = requestAnimationFrame(animate);
      }
    };

    const handleResize = () => {
      if (!container || disposed) return;
      const w = Math.max(320, container.clientWidth);
      const h = Math.max(420, container.clientHeight || 460);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);
    frameId = requestAnimationFrame(animate);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      window.removeEventListener('resize', handleResize);
      controls.dispose();
      disposeObject3DTree(rootGroup);
      envTex.dispose();
      pmrem.dispose();
      renderer.dispose();
      container.innerHTML = '';
    };
  }, [particlesRef, onHistogramTick]);

  return (
    <div className="relative w-full h-[460px] rounded-xl overflow-hidden border border-white/12 bg-[#040A19]">
      <div ref={mountRef} className="w-full h-full" />
      <div className="pointer-events-none absolute bottom-3 left-3 px-2.5 py-1 rounded-lg bg-slate-950/85 border border-white/10 text-[11px] font-mono text-[#CBD5E1]">
        Silinder Kaca 3D · Seret untuk rotasi &amp; zoom
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// MAIN THERMODYNAMICS & IDEAL GAS PISTON LAB VIEW
// ---------------------------------------------------------------------------

export const ThermodynamicsLabView: React.FC<ThermodynamicsLabViewProps> = ({
  viewMode,
  onViewModeChange,
}) => {
  const [processLock, setProcessLock] = useState<ThermoProcessLock>('free');
  const [gasState, setGasState] = useState<ThermoState>(() =>
    computeIdealGasState(320, 24, 1.2)
  );
  const [pvTrace, setPvTrace] = useState<PvPoint[]>(() => {
    const init = computeIdealGasState(320, 24, 1.2);
    return [{ vLiters: init.volumeLiters, pAtm: init.pressureAtm }];
  });
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [histogram, setHistogram] = useState<number[]>(() => new Array(16).fill(0));

  const particlesRef = useRef<GasParticle[]>(
    createGasParticles(Math.round(1.2 * 64), 320, volumeToPistonNorm(24))
  );

  // Sync particle count cleanly whenever moles n changes
  useEffect(() => {
    const targetCount = Math.max(16, Math.min(220, Math.round(gasState.molesN * 64)));
    const curr = particlesRef.current;
    const pNorm = volumeToPistonNorm(gasState.volumeLiters);
    if (targetCount > curr.length) {
      const added = createGasParticles(targetCount - curr.length, gasState.temperatureK, pNorm);
      particlesRef.current = [...curr, ...added];
    } else if (targetCount < curr.length) {
      particlesRef.current = curr.slice(0, targetCount);
    }
  }, [gasState.molesN, gasState.temperatureK, gasState.volumeLiters]);

  const handleParamChange = useCallback(
    (changed: 'T' | 'V' | 'n', newValue: number) => {
      setGasState((prev) => {
        const next = applyProcessConstraint(processLock, prev, changed, newValue);
        setPvTrace((tracePrev) => {
          const last = tracePrev[tracePrev.length - 1];
          if (
            last &&
            Math.abs(last.vLiters - next.volumeLiters) < 0.15 &&
            Math.abs(last.pAtm - next.pressureAtm) < 0.03
          ) {
            return tracePrev;
          }
          return [...tracePrev.slice(-79), { vLiters: next.volumeLiters, pAtm: next.pressureAtm }];
        });
        return next;
      });
    },
    [processLock]
  );

  const handleResetTrace = useCallback(() => {
    setPvTrace([{ vLiters: gasState.volumeLiters, pAtm: gasState.pressureAtm }]);
  }, [gasState.volumeLiters, gasState.pressureAtm]);

  const handleHistogramTick = useCallback((bins: number[]) => {
    setHistogram(bins);
  }, []);

  const tempC = gasState.temperatureK - 273.15;

  return (
    <section
      className={`rounded-2xl border border-white/12 p-4 sm:p-5 space-y-4 ${
        viewMode === '3d' ? 'bg-slate-950/78' : 'bg-slate-950/60 backdrop-blur-md'
      }`}
    >
      {/* Header + 2D / 3D Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/10">
        <div>
          <h2 className="font-display text-lg font-bold text-[#F4F1EA]">
            Thermodynamics &amp; Ideal Gas Piston Lab
          </h2>
          <p className="text-xs text-[#94A3B8]">
            Eksplorasi hukum gas ideal PV = nRT, kunci proses Isotermal / Isobarik / Isokorik / Adiabatik, diagram P–V live &amp; distribusi Maxwell-Boltzmann.
          </p>
        </div>

        <div className="inline-flex rounded-xl bg-slate-950/90 border border-white/12 p-1 text-xs font-semibold">
          <button
            type="button"
            onClick={() => onViewModeChange('2d')}
            className={`px-3.5 py-1.5 rounded-lg flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
              viewMode === '2d'
                ? 'bg-[#2563EB] text-white shadow-[0_4px_14px_rgba(37,99,235,0.45)]'
                : 'text-[#94A3B8] hover:text-white'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>2D Mode</span>
          </button>
          <button
            type="button"
            onClick={() => onViewModeChange('3d')}
            className={`px-3.5 py-1.5 rounded-lg flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
              viewMode === '3d'
                ? 'bg-[#F59E0B] text-slate-950 font-bold shadow-[0_4px_14px_rgba(245,158,11,0.4)]'
                : 'text-[#94A3B8] hover:text-white'
            }`}
          >
            <Box className="w-3.5 h-3.5" />
            <span>3D Mode</span>
          </button>
        </div>
      </div>

      {/* Process Lock Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap gap-1.5">
          {THERMO_PROCESSES.map((proc) => {
            const active = proc.id === processLock;
            return (
              <button
                key={proc.id}
                type="button"
                onClick={() => setProcessLock(proc.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer transition-colors ${
                  active
                    ? 'bg-[#EA580C]/25 border-[#FB923C]/75 text-white'
                    : 'bg-slate-900/60 border-white/10 text-[#94A3B8] hover:text-white'
                }`}
              >
                <span>{proc.label}</span>
                <span className="ml-1.5 text-[10px] font-mono opacity-80">({proc.formula})</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIsPlaying((p) => !p)}
            className="px-3 py-1.5 rounded-lg bg-slate-900/80 border border-white/12 text-xs font-semibold text-[#F4F1EA] hover:border-white/30 flex items-center gap-1.5 cursor-pointer"
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span>{isPlaying ? 'Jeda' : 'Lanjut'}</span>
          </button>
          <button
            type="button"
            onClick={handleResetTrace}
            className="px-3 py-1.5 rounded-lg bg-slate-900/80 border border-white/12 text-xs font-semibold text-[#CBD5E1] hover:text-white flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Jejak P–V</span>
          </button>
        </div>
      </div>

      {/* Main Viewport + Live Charts & Sliders */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className="lg:col-span-7 space-y-3">
          {viewMode === '2d' ? (
            <Thermo2DCanvas
              state={gasState}
              particlesRef={particlesRef}
              isPlaying={isPlaying}
              onHistogramTick={handleHistogramTick}
            />
          ) : (
            <Thermo3DScene
              state={gasState}
              particlesRef={particlesRef}
              isPlaying={isPlaying}
              onHistogramTick={handleHistogramTick}
            />
          )}

          {/* Live Telemetry Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            <div className="rounded-xl bg-slate-900/75 border border-white/10 p-2.5">
              <div className="text-[10px] font-mono text-[#94A3B8]">Tekanan (P)</div>
              <div className="font-mono text-sm font-bold text-[#34D399] tabular-nums">
                {gasState.pressureAtm.toFixed(2)} atm
              </div>
              <div className="text-[10px] font-mono text-[#94A3B8] tabular-nums">
                {gasState.pressureKpa.toFixed(1)} kPa
              </div>
            </div>
            <div className="rounded-xl bg-slate-900/75 border border-white/10 p-2.5">
              <div className="text-[10px] font-mono text-[#94A3B8]">Suhu (T)</div>
              <div className="font-mono text-sm font-bold text-[#FB923C] tabular-nums">
                {Math.round(gasState.temperatureK)} K
              </div>
              <div className="text-[10px] font-mono text-[#94A3B8] tabular-nums">
                {tempC.toFixed(0)} °C
              </div>
            </div>
            <div className="rounded-xl bg-slate-900/75 border border-white/10 p-2.5">
              <div className="text-[10px] font-mono text-[#94A3B8]">Volume (V)</div>
              <div className="font-mono text-sm font-bold text-[#38BDF8] tabular-nums">
                {gasState.volumeLiters.toFixed(1)} L
              </div>
            </div>
            <div className="rounded-xl bg-slate-900/75 border border-white/10 p-2.5">
              <div className="text-[10px] font-mono text-[#94A3B8]">Kecepatan RMS</div>
              <div className="font-mono text-sm font-bold text-[#F59E0B] tabular-nums">
                {Math.round(gasState.rmsSpeedMs)} m/s
              </div>
            </div>
            <div className="rounded-xl bg-slate-900/75 border border-white/10 p-2.5">
              <div className="text-[10px] font-mono text-[#94A3B8]">Energi Dalam (U)</div>
              <div className="font-mono text-sm font-bold text-[#F4F1EA] tabular-nums">
                {gasState.internalEnergyKj.toFixed(2)} kJ
              </div>
            </div>
          </div>
        </div>

        {/* Controls + Real-Time P-V & Maxwell-Boltzmann Charts */}
        <div className="lg:col-span-5 space-y-3">
          <div className="rounded-xl bg-slate-900/75 border border-white/10 p-4 space-y-3.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#F4F1EA] flex items-center gap-1.5">
                <Flame className="w-3.5 h-3.5 text-[#FB923C]" />
                <span>Kontrol Gas Ideal (PV = nRT)</span>
              </span>
              <span className="text-[10px] font-mono text-[#FB923C]">
                {THERMO_PROCESSES.find((p) => p.id === processLock)?.label}
              </span>
            </div>

            <label className="block space-y-1">
              <div className="flex justify-between text-xs">
                <span className="text-[#CBD5E1]">
                  Suhu (T) {processLock === 'isothermal' && <em className="text-[#38BDF8]">(Terkunci)</em>}
                </span>
                <span className="font-mono font-bold text-[#FB923C] tabular-nums">
                  {Math.round(gasState.temperatureK)} K ({tempC.toFixed(0)} °C)
                </span>
              </div>
              <input
                type="range"
                min={120}
                max={900}
                step={5}
                disabled={processLock === 'isothermal'}
                value={Math.round(gasState.temperatureK)}
                onChange={(e) => handleParamChange('T', Number(e.target.value))}
                className="w-full accent-[#FB923C] disabled:opacity-45"
              />
            </label>

            <label className="block space-y-1">
              <div className="flex justify-between text-xs">
                <span className="text-[#CBD5E1]">
                  Volume Piston (V) {processLock === 'isochoric' && <em className="text-[#38BDF8]">(Terkunci)</em>}
                </span>
                <span className="font-mono font-bold text-[#38BDF8] tabular-nums">
                  {gasState.volumeLiters.toFixed(1)} L
                </span>
              </div>
              <input
                type="range"
                min={5}
                max={45}
                step={0.5}
                disabled={processLock === 'isochoric'}
                value={gasState.volumeLiters}
                onChange={(e) => handleParamChange('V', Number(e.target.value))}
                className="w-full accent-[#38BDF8] disabled:opacity-45"
              />
            </label>

            <label className="block space-y-1">
              <div className="flex justify-between text-xs">
                <span className="text-[#CBD5E1]">Jumlah Mol Partikel (n)</span>
                <span className="font-mono font-bold text-[#34D399] tabular-nums">
                  {gasState.molesN.toFixed(2)} mol ({Math.round(gasState.molesN * 64)} partikel)
                </span>
              </div>
              <input
                type="range"
                min={0.2}
                max={3.0}
                step={0.05}
                value={gasState.molesN}
                onChange={(e) => handleParamChange('n', Number(e.target.value))}
                className="w-full accent-[#34D399]"
              />
            </label>
          </div>

          <PvDiagramChart state={gasState} trace={pvTrace} />
          <MaxwellBoltzmannChart
            temperatureK={gasState.temperatureK}
            rmsSpeedMs={gasState.rmsSpeedMs}
            histogram={histogram}
          />
        </div>
      </div>
    </section>
  );
};
