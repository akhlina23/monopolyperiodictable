import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  Box,
  Crosshair,
  GitBranch,
  Layers,
  Pause,
  Play,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import {
  BallisticTrajectoryResult,
  DoublePendulumArm,
  MechanicsSubMode,
  PLANET_GRAVITY_PRESETS,
  PlanetGravityId,
  computeBallisticTrajectory,
  computeChaosDivergenceDeg,
  createChaosPendulumSet,
  getDoublePendulumPositions,
  stepDoublePendulumArm,
} from './mechanicsPhysics';
import {
  detectSoftwareWebGL,
  disposeObject3DTree,
  scheduleSoftwareAfterDraw,
} from './threeLabUtils';

export interface MechanicsLabViewProps {
  viewMode: '2d' | '3d';
  onViewModeChange: (mode: '2d' | '3d') => void;
}

interface GhostArc {
  id: string;
  planetName: string;
  colorHex: string;
  result: BallisticTrajectoryResult;
}

// ---------------------------------------------------------------------------
// 2D BALLISTICS & CHAOS DOUBLE PENDULUM CANVAS
// ---------------------------------------------------------------------------

interface Mechanics2DCanvasProps {
  subMode: MechanicsSubMode;
  // Ballistics
  planetId: PlanetGravityId;
  launchAngleDeg: number;
  launchSpeedMs: number;
  dragCoeff: number;
  trajectory: BallisticTrajectoryResult;
  ghostArcs: GhostArc[];
  launchNonce: number;
  // Chaos
  pendulumsRef: React.MutableRefObject<DoublePendulumArm[]>;
  isPlaying: boolean;
  gravityMs2: number;
  onDivergenceTick: (deg: number) => void;
}

const Mechanics2DCanvas: React.FC<Mechanics2DCanvasProps> = ({
  subMode,
  planetId,
  launchAngleDeg,
  trajectory,
  ghostArcs,
  launchNonce,
  pendulumsRef,
  isPlaying,
  gravityMs2,
  onDivergenceTick,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const flightTimeRef = useRef(0);
  const activeFlightRef = useRef(true);
  const lastLaunchNonceRef = useRef(launchNonce);
  const tickAccumRef = useRef(0);

  useEffect(() => {
    if (launchNonce !== lastLaunchNonceRef.current) {
      lastLaunchNonceRef.current = launchNonce;
      flightTimeRef.current = 0;
      activeFlightRef.current = true;
    }
  }, [launchNonce]);

  useEffect(() => {
    flightTimeRef.current = 0;
    activeFlightRef.current = true;
  }, [trajectory]);

  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();

    const drawBallistics = (ctx: CanvasRenderingContext2D, w: number, h: number, dt: number) => {
      const planet =
        PLANET_GRAVITY_PRESETS.find((p) => p.id === planetId) ?? PLANET_GRAVITY_PRESETS[0];

      // Sky gradient
      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, planet.skyHex);
      bg.addColorStop(0.84, '#050A18');
      bg.addColorStop(1, planet.groundHex);
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Compute dynamic world scale covering active + ghost arcs
      let maxRange = Math.max(40, trajectory.rangeMeters * 1.14);
      let maxHeight = Math.max(24, trajectory.maxHeightMeters * 1.25);
      for (const g of ghostArcs) {
        maxRange = Math.max(maxRange, g.result.rangeMeters * 1.12);
        maxHeight = Math.max(maxHeight, g.result.maxHeightMeters * 1.22);
      }

      const padLeft = 58;
      const padRight = 32;
      const padTop = 34;
      const padBottom = 52;
      const plotW = w - padLeft - padRight;
      const plotH = h - padTop - padBottom;

      const scale = Math.min(plotW / maxRange, plotH / maxHeight);
      const groundY = h - padBottom;
      const toX = (mx: number) => padLeft + mx * scale;
      const toY = (my: number) => groundY - my * scale;

      // Calibrated metric grid
      const niceStep = (span: number) => {
        const raw = span / 6;
        const pow = Math.pow(10, Math.floor(Math.log10(Math.max(1, raw))));
        const frac = raw / pow;
        if (frac < 1.5) return pow;
        if (frac < 3.5) return 2 * pow;
        if (frac < 7.5) return 5 * pow;
        return 10 * pow;
      };
      const stepM = niceStep(maxRange);

      ctx.strokeStyle = 'rgba(148, 163, 184, 0.13)';
      ctx.lineWidth = 1;
      ctx.font = '10px ui-monospace, monospace';
      ctx.fillStyle = 'rgba(148, 163, 184, 0.72)';

      for (let xm = 0; xm <= maxRange * 1.1; xm += stepM) {
        const px = toX(xm);
        if (px > w - 16) break;
        ctx.beginPath();
        ctx.moveTo(px, padTop);
        ctx.lineTo(px, groundY);
        ctx.stroke();
        ctx.fillText(`${Math.round(xm)}m`, px - 10, groundY + 16);
      }

      for (let ym = stepM; ym <= maxHeight * 1.1; ym += stepM) {
        const py = toY(ym);
        if (py < padTop - 6) break;
        ctx.beginPath();
        ctx.moveTo(padLeft, py);
        ctx.lineTo(w - padRight, py);
        ctx.stroke();
        ctx.fillText(`${Math.round(ym)}m`, 12, py + 3);
      }

      // Ground strip
      ctx.fillStyle = planet.groundHex;
      ctx.fillRect(0, groundY, w, h - groundY);
      ctx.strokeStyle = planet.accentHex;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, groundY);
      ctx.lineTo(w, groundY);
      ctx.stroke();

      // Ghost comparison arcs
      for (const ghost of ghostArcs) {
        if (ghost.result.points.length < 2) continue;
        ctx.save();
        ctx.setLineDash([5, 5]);
        ctx.strokeStyle = `${ghost.colorHex}88`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ghost.result.points.forEach((pt, idx) => {
          const px = toX(pt.x);
          const py = toY(pt.y);
          if (idx === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.stroke();
        ctx.setLineDash([]);

        const peak = ghost.result.points.reduce(
          (best, p) => (p.y > best.y ? p : best),
          ghost.result.points[0]
        );
        ctx.fillStyle = `${ghost.colorHex}CC`;
        ctx.font = '10px ui-monospace, monospace';
        ctx.fillText(
          `${ghost.planetName} (${ghost.result.rangeMeters.toFixed(0)}m)`,
          toX(peak.x) - 24,
          Math.max(18, toY(peak.y) - 8)
        );
        ctx.restore();
      }

      // Advance active flight time
      if (isPlaying && activeFlightRef.current) {
        const speedMult = trajectory.flightTimeSec > 12 ? 2.4 : 1.15;
        flightTimeRef.current += dt * speedMult;
        if (flightTimeRef.current >= trajectory.flightTimeSec) {
          flightTimeRef.current = trajectory.flightTimeSec;
          activeFlightRef.current = false;
        }
      }

      // Predicted full arc (faint guide)
      ctx.save();
      ctx.setLineDash([4, 6]);
      ctx.strokeStyle = 'rgba(248, 250, 252, 0.22)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      trajectory.points.forEach((pt, idx) => {
        const px = toX(pt.x);
        const py = toY(pt.y);
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();
      ctx.restore();

      // Traveled active arc
      const currT = flightTimeRef.current;
      let currPt = trajectory.points[0];
      ctx.save();
      ctx.strokeStyle = planet.accentHex;
      ctx.lineWidth = 3;
      ctx.shadowColor = planet.accentHex;
      ctx.shadowBlur = 10;
      ctx.beginPath();
      for (let i = 0; i < trajectory.points.length; i++) {
        const pt = trajectory.points[i];
        if (pt.t > currT) break;
        currPt = pt;
        const px = toX(pt.x);
        const py = toY(pt.y);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.restore();

      // Cannon base & barrel at (0, 1.2m)
      const cannonBaseX = toX(0);
      const cannonBaseY = groundY;
      const pivotY = toY(1.2);
      const rad = (launchAngleDeg * Math.PI) / 180;

      // Grounded cannon carriage
      ctx.fillStyle = '#334155';
      ctx.fillRect(cannonBaseX - 14, cannonBaseY - 8, 28, 8);
      ctx.beginPath();
      ctx.arc(cannonBaseX, cannonBaseY - 7, 7, 0, Math.PI * 2);
      ctx.fillStyle = '#64748B';
      ctx.fill();

      // Barrel
      ctx.save();
      ctx.translate(cannonBaseX, pivotY);
      ctx.rotate(-rad);
      ctx.fillStyle = '#CBD5E1';
      ctx.fillRect(-6, -5, 30, 10);
      ctx.fillStyle = '#F59E0B';
      ctx.fillRect(20, -6, 6, 12);
      ctx.restore();

      // Active projectile & velocity component vectors (vx, vy)
      const projX = toX(currPt.x);
      const projY = toY(currPt.y);

      const vecScale = 1.1;
      const vxEnd = projX + currPt.vx * vecScale;
      const vyEnd = projY - currPt.vy * vecScale;

      // vx component (cyan)
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(projX, projY);
      ctx.lineTo(vxEnd, projY);
      ctx.stroke();

      // vy component (amber)
      ctx.strokeStyle = '#F59E0B';
      ctx.beginPath();
      ctx.moveTo(projX, projY);
      ctx.lineTo(projX, vyEnd);
      ctx.stroke();

      // Resultant velocity vector (white)
      ctx.strokeStyle = '#F8FAFC';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(projX, projY);
      ctx.lineTo(vxEnd, vyEnd);
      ctx.stroke();

      // Vector readouts near projectile
      ctx.font = 'bold 10px ui-monospace, monospace';
      ctx.fillStyle = '#7DD3FC';
      ctx.fillText(`vx=${currPt.vx.toFixed(1)}`, vxEnd + 4, projY + 3);
      ctx.fillStyle = '#FCD34D';
      ctx.fillText(`vy=${currPt.vy.toFixed(1)}`, projX + 4, vyEnd - 4);

      // Projectile glow orb
      ctx.save();
      ctx.beginPath();
      ctx.arc(projX, projY, 7, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.shadowColor = planet.accentHex;
      ctx.shadowBlur = 16;
      ctx.fill();
      ctx.restore();

      // Impact landing flag
      const landX = toX(trajectory.rangeMeters);
      ctx.strokeStyle = '#34D399';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(landX, groundY);
      ctx.lineTo(landX, groundY - 22);
      ctx.stroke();
      ctx.fillStyle = '#34D399';
      ctx.fillText(`R = ${trajectory.rangeMeters.toFixed(1)} m`, landX - 28, groundY + 32);
    };

    const drawChaos = (ctx: CanvasRenderingContext2D, w: number, h: number, dt: number) => {
      // Deep lab backdrop
      ctx.fillStyle = '#030816';
      ctx.fillRect(0, 0, w, h);

      // Subtle polar calibration rings around pivot
      const pivotX = w * 0.5;
      const pivotY = h * 0.43;
      const pxPerMeter = Math.min(w, h) * 0.142;

      ctx.strokeStyle = 'rgba(148, 163, 184, 0.1)';
      ctx.lineWidth = 1;
      for (let r = 1; r <= 3; r++) {
        ctx.beginPath();
        ctx.arc(pivotX, pivotY, r * pxPerMeter, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(pivotX - 3.2 * pxPerMeter, pivotY);
      ctx.lineTo(pivotX + 3.2 * pxPerMeter, pivotY);
      ctx.moveTo(pivotX, pivotY - 3.1 * pxPerMeter);
      ctx.lineTo(pivotX, pivotY + 3.1 * pxPerMeter);
      ctx.stroke();

      // Step physics
      const arms = pendulumsRef.current;
      if (isPlaying) {
        for (let i = 0; i < arms.length; i++) {
          stepDoublePendulumArm(arms[i], Math.min(0.025, dt), gravityMs2, 5);
        }
        tickAccumRef.current += dt;
        if (tickAccumRef.current >= 0.08) {
          tickAccumRef.current = 0;
          onDivergenceTick(computeChaosDivergenceDeg(arms));
        }
      }

      // Grounded ceiling truss mount bar
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(pivotX - 48, pivotY - 12, 96, 12);
      ctx.strokeStyle = '#475569';
      ctx.strokeRect(pivotX - 48, pivotY - 12, 96, 12);

      // Draw luminous neon phase trails first
      for (const arm of arms) {
        if (arm.trail.length < 2) continue;
        ctx.save();
        for (let i = 1; i < arm.trail.length; i++) {
          const alpha = (i / arm.trail.length) * 0.85;
          const p0 = arm.trail[i - 1];
          const p1 = arm.trail[i];
          ctx.strokeStyle = arm.colorHex;
          ctx.globalAlpha = alpha;
          ctx.lineWidth = 1.4 + (i / arm.trail.length) * 1.8;
          ctx.beginPath();
          ctx.moveTo(pivotX + p0.x * pxPerMeter, pivotY - p0.y * pxPerMeter);
          ctx.lineTo(pivotX + p1.x * pxPerMeter, pivotY - p1.y * pxPerMeter);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Draw rigid arms & bobs
      for (const arm of arms) {
        const pos = getDoublePendulumPositions(arm);
        const x1 = pivotX + pos.x1 * pxPerMeter;
        const y1 = pivotY - pos.y1 * pxPerMeter;
        const x2 = pivotX + pos.x2 * pxPerMeter;
        const y2 = pivotY - pos.y2 * pxPerMeter;

        ctx.strokeStyle = '#E2E8F0';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(pivotX, pivotY);
        ctx.lineTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();

        // Joint 1 bob
        ctx.beginPath();
        ctx.arc(x1, y1, 6.5, 0, Math.PI * 2);
        ctx.fillStyle = '#94A3B8';
        ctx.fill();
        ctx.strokeStyle = arm.colorHex;
        ctx.lineWidth = 2;
        ctx.stroke();

        // End bob (luminous)
        ctx.save();
        ctx.beginPath();
        ctx.arc(x2, y2, 8.5, 0, Math.PI * 2);
        ctx.fillStyle = arm.colorHex;
        ctx.shadowColor = arm.colorHex;
        ctx.shadowBlur = 14;
        ctx.fill();
        ctx.restore();
      }

      // Central pivot hub
      ctx.beginPath();
      ctx.arc(pivotX, pivotY, 6, 0, Math.PI * 2);
      ctx.fillStyle = '#F8FAFC';
      ctx.fill();

      // Legend
      ctx.font = '11px ui-monospace, monospace';
      arms.forEach((arm, idx) => {
        ctx.fillStyle = arm.colorHex;
        ctx.fillRect(16, 16 + idx * 18, 10, 10);
        ctx.fillStyle = '#E2E8F0';
        ctx.fillText(arm.label, 32, 25 + idx * 18);
      });
    };

    const renderFrame = (now: number) => {
      const dt = Math.min(0.04, Math.max(0.004, (now - lastTs) / 1000));
      lastTs = now;

      const canvas = canvasRef.current;
      if (canvas) {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const rect = canvas.getBoundingClientRect();
        const w = Math.max(320, Math.floor(rect.width));
        const h = Math.max(320, Math.floor(rect.height));
        if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
          canvas.width = Math.floor(w * dpr);
          canvas.height = Math.floor(h * dpr);
        }
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.save();
          ctx.scale(dpr, dpr);
          if (subMode === 'ballistics') {
            drawBallistics(ctx, w, h, dt);
          } else {
            drawChaos(ctx, w, h, dt);
          }
          ctx.restore();
        }
      }
      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => cancelAnimationFrame(rafId);
  }, [
    subMode,
    planetId,
    launchAngleDeg,
    trajectory,
    ghostArcs,
    pendulumsRef,
    isPlaying,
    gravityMs2,
    onDivergenceTick,
  ]);

  return (
    <canvas
      ref={canvasRef}
      className="w-full h-[460px] rounded-xl border border-white/12 bg-[#030816] block"
    />
  );
};

// ---------------------------------------------------------------------------
// 3D MECHANICS SCENE (GROUNDED 3D CANNON RANGE OR GROUNDED 3D DOUBLE PENDULUM RIG)
// ---------------------------------------------------------------------------

interface Mechanics3DSceneProps {
  subMode: MechanicsSubMode;
  planetId: PlanetGravityId;
  launchAngleDeg: number;
  trajectory: BallisticTrajectoryResult;
  ghostArcs: GhostArc[];
  launchNonce: number;
  pendulumsRef: React.MutableRefObject<DoublePendulumArm[]>;
  pendulumCount: 2 | 3;
  isPlaying: boolean;
  gravityMs2: number;
  onDivergenceTick: (deg: number) => void;
}

const Mechanics3DScene: React.FC<Mechanics3DSceneProps> = ({
  subMode,
  planetId,
  launchAngleDeg,
  trajectory,
  ghostArcs,
  launchNonce,
  pendulumsRef,
  pendulumCount,
  isPlaying,
  gravityMs2,
  onDivergenceTick,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const flightTimeRef = useRef(0);
  const isPlayingRef = useRef(isPlaying);
  const gravityRef = useRef(gravityMs2);

  useEffect(() => {
    isPlayingRef.current = isPlaying;
  }, [isPlaying]);

  useEffect(() => {
    gravityRef.current = gravityMs2;
  }, [gravityMs2]);

  useEffect(() => {
    flightTimeRef.current = 0;
  }, [launchNonce, trajectory]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftware = detectSoftwareWebGL();
    const width = Math.max(320, container.clientWidth);
    const height = Math.max(420, container.clientHeight || 460);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#040A19');

    const camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 180);
    if (subMode === 'ballistics') {
      camera.position.set(1.5, 6.8, 16.5);
    } else {
      camera.position.set(0.0, 5.2, 10.6);
    }

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftware,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isSoftware ? 1 : 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.target.set(0, subMode === 'ballistics' ? 2.2 : 3.7, 0);
    controls.minDistance = 4;
    controls.maxDistance = 42;
    controls.maxPolarAngle = Math.PI * 0.49;

    // Studio lab lights
    const hemi = new THREE.HemisphereLight('#DBEAFE', '#0F172A', 0.85);
    scene.add(hemi);
    const keyLight = new THREE.DirectionalLight('#FFFFFF', 1.8);
    keyLight.position.set(8, 16, 12);
    scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight('#38BDF8', 0.9);
    rimLight.position.set(-10, 8, -9);
    scene.add(rimLight);

    const rootGroup = new THREE.Group();
    scene.add(rootGroup);

    // Dynamic handles for animation loop
    let projectileMesh: THREE.Mesh | null = null;
    let muzzleFlashGroup: THREE.Group | null = null;
    let muzzleFlashMat: THREE.MeshBasicMaterial | null = null;
    let muzzleRingMat: THREE.MeshBasicMaterial | null = null;
    let muzzleFlashAge = 0;
    let worldScale = 1;
    let startWorldX = -7.5;
    let muzzleX = -6.5;
    let muzzleY = 1.5;
    let p0HeightMeters = trajectory.points[0]?.y ?? 1.2;
    const planet =
      PLANET_GRAVITY_PRESETS.find((p) => p.id === planetId) ?? PLANET_GRAVITY_PRESETS[0];

    interface PendulumRig3D {
      rod1: THREE.Mesh;
      rod2: THREE.Mesh;
      bob1: THREE.Mesh;
      bob2: THREE.Mesh;
      trailGeo: THREE.BufferGeometry;
      trailPos: Float32Array;
      zOffset: number;
    }
    const chaosRigs: PendulumRig3D[] = [];
    const pivotWorldY = 4.6;

    if (subMode === 'ballistics') {
      // Grounded planetary range deck at y = 0
      const floorGeo = new THREE.PlaneGeometry(26, 14);
      const floorMat = new THREE.MeshStandardMaterial({
        color: planet.groundHex,
        roughness: 0.78,
        metalness: 0.15,
      });
      const floor = new THREE.Mesh(floorGeo, floorMat);
      floor.rotation.x = -Math.PI / 2;
      floor.position.y = 0;
      rootGroup.add(floor);

      const grid = new THREE.GridHelper(24, 24, planet.accentHex, '#1E293B');
      grid.position.y = 0.012;
      rootGroup.add(grid);

      // Compute normalized scale to fit 15 world units cleanly
      let maxRange = Math.max(30, trajectory.rangeMeters);
      let maxHeight = Math.max(15, trajectory.maxHeightMeters);
      for (const g of ghostArcs) {
        maxRange = Math.max(maxRange, g.result.rangeMeters);
        maxHeight = Math.max(maxHeight, g.result.maxHeightMeters);
      }
      worldScale = Math.min(14.5 / maxRange, 7.2 / maxHeight);
      startWorldX = -7.5;

      // Grounded multi-part 3D Cannon Assembly anchored flush at y = 0 (zero floating gaps)
      const cannonGroup = new THREE.Group();
      cannonGroup.position.set(startWorldX, 0, 0);
      rootGroup.add(cannonGroup);

      const baseMat = new THREE.MeshStandardMaterial({
        color: '#334155',
        metalness: 0.7,
        roughness: 0.35,
      });
      const brassMat = new THREE.MeshStandardMaterial({
        color: '#D97706',
        metalness: 0.85,
        roughness: 0.25,
      });
      const steelMat = new THREE.MeshStandardMaterial({
        color: '#CBD5E1',
        metalness: 0.88,
        roughness: 0.22,
      });

      // Base slab sitting flush on y = 0 (height 0.18 -> center 0.09)
      const baseSlab = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.18, 1.15), baseMat);
      baseSlab.position.y = 0.09;
      cannonGroup.add(baseSlab);

      // Twin side carriage cheeks resting flush on baseSlab top (y = 0.18 to y = 0.88)
      for (const side of [-0.36, 0.36]) {
        const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.7, 0.14), baseMat);
        cheek.position.set(-0.08, 0.18 + 0.35, side);
        cannonGroup.add(cheek);
      }

      // Trunnion axle bridging the two cheeks at y = 0.72
      const axle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.11, 0.92, 16),
        brassMat
      );
      axle.rotation.x = Math.PI / 2;
      axle.position.set(0, 0.72, 0);
      cannonGroup.add(axle);

      const barrelRad = (launchAngleDeg * Math.PI) / 180;
      const barrelPivot = new THREE.Group();
      barrelPivot.position.set(0, 0.72, 0);
      barrelPivot.rotation.z = barrelRad;
      cannonGroup.add(barrelPivot);

      const barrel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.2, 1.45, 20),
        steelMat
      );
      barrel.rotation.z = -Math.PI / 2;
      barrel.position.x = 0.42;
      barrelPivot.add(barrel);

      const muzzleRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.155, 0.035, 12, 24),
        brassMat
      );
      muzzleRing.rotation.y = Math.PI / 2;
      muzzleRing.position.x = 1.12;
      barrelPivot.add(muzzleRing);

      // Exact world-space cannon barrel muzzle tip coordinates
      const muzzleTipDist = 1.16;
      muzzleX = startWorldX + Math.cos(barrelRad) * muzzleTipDist;
      muzzleY = 0.72 + Math.sin(barrelRad) * muzzleTipDist;
      p0HeightMeters = trajectory.points[0]?.y ?? 1.2;

      const mapArcPoint = (
        p: { x: number; y: number; t: number },
        res: BallisticTrajectoryResult
      ) => {
        const startY = res.points[0]?.y ?? 1.2;
        const frac = res.flightTimeSec > 0 ? Math.min(1, Math.max(0, p.t / res.flightTimeSec)) : 0;
        const wx = muzzleX + p.x * worldScale;
        const wy = Math.max(0.06, p.y * worldScale + (muzzleY - startY * worldScale) * (1 - frac));
        return new THREE.Vector3(wx, wy, 0);
      };

      // Helper to build trajectory 3D tube strictly anchored at barrel muzzle tip
      const addTrajectoryTube = (
        res: BallisticTrajectoryResult,
        hex: string,
        radius: number,
        opacity: number
      ) => {
        if (res.points.length < 2) return;
        const step = Math.max(1, Math.floor(res.points.length / 80));
        const pts: THREE.Vector3[] = [];
        for (let i = 0; i < res.points.length; i += step) {
          pts.push(mapArcPoint(res.points[i], res));
        }
        const last = res.points[res.points.length - 1];
        pts.push(new THREE.Vector3(muzzleX + last.x * worldScale, 0.06, 0));

        const curve = new THREE.CatmullRomCurve3(pts);
        const tubeGeo = new THREE.TubeGeometry(curve, 72, radius, 8, false);
        const tubeMat = new THREE.MeshBasicMaterial({
          color: hex,
          transparent: opacity < 1,
          opacity,
        });
        rootGroup.add(new THREE.Mesh(tubeGeo, tubeMat));
      };

      // Ghost tubes
      ghostArcs.forEach((g) => addTrajectoryTube(g.result, g.colorHex, 0.032, 0.42));
      // Active tube
      addTrajectoryTube(trajectory, planet.accentHex, 0.055, 0.92);

      // Landing target ring flush on floor y = 0.025 aligned with muzzle-anchored range
      const targetX = muzzleX + trajectory.rangeMeters * worldScale;
      const targetRing = new THREE.Mesh(
        new THREE.RingGeometry(0.28, 0.46, 32),
        new THREE.MeshBasicMaterial({ color: '#34D399', side: THREE.DoubleSide })
      );
      targetRing.rotation.x = -Math.PI / 2;
      targetRing.position.set(targetX, 0.025, 0);
      rootGroup.add(targetRing);

      // Brief 3D muzzle flash puff anchored at barrel tip
      muzzleFlashGroup = new THREE.Group();
      muzzleFlashGroup.position.set(muzzleX, muzzleY, 0);
      muzzleFlashGroup.rotation.z = barrelRad;
      muzzleFlashMat = new THREE.MeshBasicMaterial({
        color: '#FDE68A',
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const flashCore = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 14), muzzleFlashMat);
      flashCore.position.x = 0.08;
      muzzleRingMat = new THREE.MeshBasicMaterial({
        color: '#FB923C',
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const flashRing = new THREE.Mesh(new THREE.RingGeometry(0.16, 0.34, 24), muzzleRingMat);
      flashRing.rotation.y = Math.PI / 2;
      flashRing.position.x = 0.18;
      muzzleFlashGroup.add(flashCore, flashRing);
      muzzleFlashAge = 0;
      rootGroup.add(muzzleFlashGroup);

      // Active glowing projectile sphere starting precisely at muzzle tip
      projectileMesh = new THREE.Mesh(
        new THREE.SphereGeometry(0.21, 20, 20),
        new THREE.MeshStandardMaterial({
          color: '#FFFFFF',
          emissive: planet.accentHex,
          emissiveIntensity: 1.4,
          roughness: 0.2,
          metalness: 0.4,
        })
      );
      projectileMesh.position.set(muzzleX, muzzleY, 0);
      rootGroup.add(projectileMesh);
    } else {
      // CHAOS DOUBLE PENDULUM GROUNDED 3D LAB RIG (zero floating gaps, anchored at y = 0)
      const floor = new THREE.Mesh(
        new THREE.CircleGeometry(7.5, 48),
        new THREE.MeshStandardMaterial({
          color: '#0B1325',
          roughness: 0.7,
          metalness: 0.25,
        })
      );
      floor.rotation.x = -Math.PI / 2;
      floor.position.y = 0;
      rootGroup.add(floor);

      const grid = new THREE.GridHelper(12, 16, '#1E3A5F', '#0F172A');
      grid.position.y = 0.01;
      rootGroup.add(grid);

      const frameMat = new THREE.MeshStandardMaterial({
        color: '#334155',
        metalness: 0.78,
        roughness: 0.28,
      });
      const chromeMat = new THREE.MeshStandardMaterial({
        color: '#E2E8F0',
        metalness: 0.92,
        roughness: 0.16,
      });

      // Heavy laboratory pedestal slab sitting flush on y = 0
      const baseSlab = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.24, 2.4), frameMat);
      baseSlab.position.set(0, 0.12, -0.55);
      rootGroup.add(baseSlab);

      // Twin vertical steel gantry columns anchored into baseSlab (y = 0.24 -> y = 4.9)
      for (const sx of [-2.35, 2.35]) {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 4.66, 16), frameMat);
        col.position.set(sx, 0.24 + 2.33, -0.55);
        rootGroup.add(col);
      }

      // Top horizontal crossbar resting squarely atop columns (y = 4.86)
      const topBar = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.22, 0.28), frameMat);
      topBar.position.set(0, 4.86, -0.55);
      rootGroup.add(topBar);

      // Forward cantilevered axle housing connecting topBar (z=-0.55) to pivot shaft (z=+0.45)
      const cantilever = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.26, 1.1), frameMat);
      cantilever.position.set(0, pivotWorldY + 0.18, -0.15);
      rootGroup.add(cantilever);

      // Precision chrome pivot axle spanning all z-layers cleanly
      const mainAxle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.08, 1.3, 18),
        chromeMat
      );
      mainAxle.rotation.x = Math.PI / 2;
      mainAxle.position.set(0, pivotWorldY, 0.0);
      rootGroup.add(mainAxle);

      const arms = pendulumsRef.current;
      const rodGeo = new THREE.CylinderGeometry(0.036, 0.036, 1, 10);
      const bob1Geo = new THREE.SphereGeometry(0.14, 18, 18);
      const bob2Geo = new THREE.SphereGeometry(0.19, 20, 20);

      arms.forEach((arm, idx) => {
        const zOffset = (idx - (arms.length - 1) / 2) * 0.26 + 0.18;
        const rod1 = new THREE.Mesh(rodGeo, chromeMat);
        const rod2 = new THREE.Mesh(rodGeo, chromeMat);
        const bob1 = new THREE.Mesh(
          bob1Geo,
          new THREE.MeshStandardMaterial({
            color: '#94A3B8',
            metalness: 0.85,
            roughness: 0.22,
          })
        );
        const bob2 = new THREE.Mesh(
          bob2Geo,
          new THREE.MeshStandardMaterial({
            color: arm.colorHex,
            emissive: arm.colorHex,
            emissiveIntensity: 0.9,
            metalness: 0.4,
            roughness: 0.2,
          })
        );
        rootGroup.add(rod1, rod2, bob1, bob2);

        const maxPts = arm.maxTrail;
        const trailPos = new Float32Array(maxPts * 3);
        const trailGeo = new THREE.BufferGeometry();
        trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPos, 3));
        trailGeo.setDrawRange(0, 0);
        const trailLine = new THREE.Line(
          trailGeo,
          new THREE.LineBasicMaterial({
            color: arm.colorHex,
            transparent: true,
            opacity: 0.85,
          })
        );
        trailLine.frustumCulled = false;
        rootGroup.add(trailLine);

        chaosRigs.push({ rod1, rod2, bob1, bob2, trailGeo, trailPos, zOffset });
      });
    }

    const upVec = new THREE.Vector3(0, 1, 0);
    const vA = new THREE.Vector3();
    const vB = new THREE.Vector3();
    const vDir = new THREE.Vector3();
    const vMid = new THREE.Vector3();
    const orientRod = (mesh: THREE.Mesh, ax: number, ay: number, bx: number, by: number, z: number) => {
      vA.set(ax, ay, z);
      vB.set(bx, by, z);
      vDir.subVectors(vB, vA);
      const len = Math.max(0.01, vDir.length());
      vMid.addVectors(vA, vB).multiplyScalar(0.5);
      mesh.position.copy(vMid);
      mesh.scale.set(1, len, 1);
      mesh.quaternion.setFromUnitVectors(upVec, vDir.normalize());
    };

    let disposed = false;
    let frameId = 0;
    let lastTs = performance.now();
    let tickAccum = 0;

    const animate = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.04, Math.max(0.005, (now - lastTs) / 1000));
      lastTs = now;

      if (subMode === 'ballistics' && projectileMesh) {
        if (isPlayingRef.current) {
          const speedMult = trajectory.flightTimeSec > 12 ? 2.4 : 1.15;
          flightTimeRef.current = Math.min(
            trajectory.flightTimeSec,
            flightTimeRef.current + dt * speedMult
          );
        }
        let currPt = trajectory.points[0];
        for (let i = 0; i < trajectory.points.length; i++) {
          if (trajectory.points[i].t > flightTimeRef.current) break;
          currPt = trajectory.points[i];
        }
        const frac =
          trajectory.flightTimeSec > 0
            ? Math.min(1, Math.max(0, currPt.t / trajectory.flightTimeSec))
            : 0;
        const projX = muzzleX + currPt.x * worldScale;
        const projY = Math.max(
          0.21,
          currPt.y * worldScale + (muzzleY - p0HeightMeters * worldScale) * (1 - frac)
        );
        projectileMesh.position.set(projX, projY, 0);

        // Animate brief expanding 3D muzzle flash puff right after firing
        if (muzzleFlashGroup && muzzleFlashMat && muzzleRingMat) {
          muzzleFlashAge += dt;
          const flashDur = 0.3;
          if (muzzleFlashAge < flashDur) {
            const ft = muzzleFlashAge / flashDur;
            muzzleFlashGroup.visible = true;
            muzzleFlashGroup.scale.setScalar(0.65 + ft * 1.9);
            muzzleFlashMat.opacity = (1 - ft) * (1 - ft) * 0.92;
            muzzleRingMat.opacity = (1 - ft) * 0.82;
          } else {
            muzzleFlashGroup.visible = false;
          }
        }
      } else if (subMode === 'chaos') {
        const arms = pendulumsRef.current;
        if (isPlayingRef.current) {
          for (let i = 0; i < arms.length; i++) {
            stepDoublePendulumArm(arms[i], Math.min(0.024, dt), gravityRef.current, 5);
          }
          tickAccum += dt;
          if (tickAccum >= 0.1) {
            tickAccum = 0;
            onDivergenceTick(computeChaosDivergenceDeg(arms));
          }
        }
        const scale3D = 1.25;
        arms.forEach((arm, idx) => {
          const rig = chaosRigs[idx];
          if (!rig) return;
          const pos = getDoublePendulumPositions(arm);
          const p1x = pos.x1 * scale3D;
          const p1y = pivotWorldY + pos.y1 * scale3D;
          const p2x = pos.x2 * scale3D;
          const p2y = pivotWorldY + pos.y2 * scale3D;

          orientRod(rig.rod1, 0, pivotWorldY, p1x, p1y, rig.zOffset);
          orientRod(rig.rod2, p1x, p1y, p2x, p2y, rig.zOffset);
          rig.bob1.position.set(p1x, p1y, rig.zOffset);
          rig.bob2.position.set(p2x, p2y, rig.zOffset);

          const count = Math.min(arm.trail.length, rig.trailPos.length / 3);
          for (let t = 0; t < count; t++) {
            rig.trailPos[t * 3] = arm.trail[t].x * scale3D;
            rig.trailPos[t * 3 + 1] = pivotWorldY + arm.trail[t].y * scale3D;
            rig.trailPos[t * 3 + 2] = rig.zOffset;
          }
          rig.trailGeo.attributes.position.needsUpdate = true;
          rig.trailGeo.setDrawRange(0, count);
        });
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
  }, [subMode, planetId, launchAngleDeg, trajectory, ghostArcs, launchNonce, pendulumCount, pendulumsRef, onDivergenceTick]);

  return (
    <div className="relative w-full h-[460px] rounded-xl overflow-hidden border border-white/12 bg-[#040A19]">
      <div ref={mountRef} className="w-full h-full" />
      <div className="pointer-events-none absolute bottom-3 left-3 px-2.5 py-1 rounded-lg bg-slate-950/85 border border-white/10 text-[11px] font-mono text-[#CBD5E1]">
        Seret untuk rotasi 3D · Gulir untuk zoom
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// MAIN MECHANICS, BALLISTICS & CHAOS LAB VIEW
// ---------------------------------------------------------------------------

export const MechanicsLabView: React.FC<MechanicsLabViewProps> = ({
  viewMode,
  onViewModeChange,
}) => {
  const [subMode, setSubMode] = useState<MechanicsSubMode>('ballistics');
  const [planetId, setPlanetId] = useState<PlanetGravityId>('earth');
  const [launchAngleDeg, setLaunchAngleDeg] = useState<number>(45);
  const [launchSpeedMs, setLaunchSpeedMs] = useState<number>(38);
  const [dragCoeff, setDragCoeff] = useState<number>(0.002);
  const [ghostArcs, setGhostArcs] = useState<GhostArc[]>([]);
  const [launchNonce, setLaunchNonce] = useState<number>(1);

  // Chaos Double Pendulum state
  const [pendulumCount, setPendulumCount] = useState<2 | 3>(3);
  const [initialAngleDeg, setInitialAngleDeg] = useState<number>(132);
  const [offsetDeg, setOffsetDeg] = useState<number>(0.35);
  const [divergenceDeg, setDivergenceDeg] = useState<number>(0.35);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);

  const pendulumsRef = useRef<DoublePendulumArm[]>(
    createChaosPendulumSet(3, 132, 0.35)
  );

  const activePlanet = useMemo(
    () => PLANET_GRAVITY_PRESETS.find((p) => p.id === planetId) ?? PLANET_GRAVITY_PRESETS[0],
    [planetId]
  );

  const trajectory = useMemo(
    () =>
      computeBallisticTrajectory(
        launchSpeedMs,
        launchAngleDeg,
        activePlanet.gravityMs2,
        dragCoeff
      ),
    [launchSpeedMs, launchAngleDeg, activePlanet.gravityMs2, dragCoeff]
  );

  const handleFireProjectile = useCallback(() => {
    setGhostArcs((prev) => {
      const next: GhostArc = {
        id: `${Date.now()}`,
        planetName: activePlanet.name,
        colorHex: activePlanet.accentHex,
        result: trajectory,
      };
      return [...prev.slice(-3), next];
    });
    setLaunchNonce((n) => n + 1);
    setIsPlaying(true);
  }, [activePlanet, trajectory]);

  const handleResetChaos = useCallback(
    (nextCount = pendulumCount, nextAngle = initialAngleDeg, nextOffset = offsetDeg) => {
      pendulumsRef.current = createChaosPendulumSet(nextCount, nextAngle, nextOffset);
      setDivergenceDeg(nextOffset);
      setIsPlaying(true);
    },
    [pendulumCount, initialAngleDeg, offsetDeg]
  );

  const handleDivergenceTick = useCallback((deg: number) => {
    setDivergenceDeg(deg);
  }, []);

  const chaosStatus =
    divergenceDeg < 5
      ? 'Tersinkron'
      : divergenceDeg < 45
        ? 'Mulai Divergen'
        : 'Kacau Penuh (Chaos)';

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
            Mechanics, Ballistics &amp; Chaos Lab
          </h2>
          <p className="text-xs text-[#94A3B8]">
            {subMode === 'ballistics'
              ? 'Bandingkan lintasan proyektil lintas gravitasi planet (Bumi, Bulan, Mars, Jupiter) beserta hambatan udara.'
              : 'Teori Chaos: lepaskan 2–3 pendulum ganda dengan selisih sudut sangat kecil dan amati divergensi lintasan fase.'}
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

      {/* Sub-Experiment Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="inline-flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setSubMode('ballistics')}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold border cursor-pointer flex items-center gap-1.5 transition-colors ${
              subMode === 'ballistics'
                ? 'bg-[#2563EB]/25 border-[#38BDF8]/70 text-white'
                : 'bg-slate-900/60 border-white/10 text-[#94A3B8] hover:text-white'
            }`}
          >
            <Crosshair className="w-3.5 h-3.5 text-[#38BDF8]" />
            <span>Balistik &amp; Gravitasi Planet</span>
          </button>
          <button
            type="button"
            onClick={() => setSubMode('chaos')}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold border cursor-pointer flex items-center gap-1.5 transition-colors ${
              subMode === 'chaos'
                ? 'bg-[#EC4899]/22 border-[#F472B6]/70 text-white'
                : 'bg-slate-900/60 border-white/10 text-[#94A3B8] hover:text-white'
            }`}
          >
            <GitBranch className="w-3.5 h-3.5 text-[#F472B6]" />
            <span>Pendulum Ganda (Teori Chaos)</span>
          </button>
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

          {subMode === 'ballistics' ? (
            <button
              type="button"
              onClick={handleFireProjectile}
              className="px-3.5 py-1.5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Crosshair className="w-3.5 h-3.5" />
              <span>Tembakkan &amp; Bandingkan</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => handleResetChaos()}
              className="px-3.5 py-1.5 rounded-lg bg-[#EC4899] hover:bg-[#DB2777] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Ulang Chaos</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Viewport + Control Rail */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className="lg:col-span-8 space-y-3">
          {viewMode === '2d' ? (
            <Mechanics2DCanvas
              subMode={subMode}
              planetId={planetId}
              launchAngleDeg={launchAngleDeg}
              launchSpeedMs={launchSpeedMs}
              dragCoeff={dragCoeff}
              trajectory={trajectory}
              ghostArcs={ghostArcs}
              launchNonce={launchNonce}
              pendulumsRef={pendulumsRef}
              isPlaying={isPlaying}
              gravityMs2={activePlanet.gravityMs2}
              onDivergenceTick={handleDivergenceTick}
            />
          ) : (
            <Mechanics3DScene
              subMode={subMode}
              planetId={planetId}
              launchAngleDeg={launchAngleDeg}
              trajectory={trajectory}
              ghostArcs={ghostArcs}
              launchNonce={launchNonce}
              pendulumsRef={pendulumsRef}
              pendulumCount={pendulumCount}
              isPlaying={isPlaying}
              gravityMs2={activePlanet.gravityMs2}
              onDivergenceTick={handleDivergenceTick}
            />
          )}

          {/* Live Telemetry Strip */}
          {subMode === 'ballistics' ? (
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              <div className="rounded-xl bg-slate-900/75 border border-white/10 p-2.5">
                <div className="text-[10px] font-mono text-[#94A3B8]">Jarak Tempuh (R)</div>
                <div className="font-mono text-sm font-bold text-[#34D399] tabular-nums">
                  {trajectory.rangeMeters.toFixed(1)} m
                </div>
              </div>
              <div className="rounded-xl bg-slate-900/75 border border-white/10 p-2.5">
                <div className="text-[10px] font-mono text-[#94A3B8]">Tinggi Maks (H)</div>
                <div className="font-mono text-sm font-bold text-[#38BDF8] tabular-nums">
                  {trajectory.maxHeightMeters.toFixed(1)} m
                </div>
              </div>
              <div className="rounded-xl bg-slate-900/75 border border-white/10 p-2.5">
                <div className="text-[10px] font-mono text-[#94A3B8]">Waktu Terbang</div>
                <div className="font-mono text-sm font-bold text-[#F59E0B] tabular-nums">
                  {trajectory.flightTimeSec.toFixed(2)} s
                </div>
              </div>
              <div className="rounded-xl bg-slate-900/75 border border-white/10 p-2.5">
                <div className="text-[10px] font-mono text-[#94A3B8]">Kecepatan Impak</div>
                <div className="font-mono text-sm font-bold text-[#F4F1EA] tabular-nums">
                  {trajectory.impactSpeedMs.toFixed(1)} m/s
                </div>
              </div>
              <div className="rounded-xl bg-slate-900/75 border border-white/10 p-2.5">
                <div className="text-[10px] font-mono text-[#94A3B8]">Gravitasi Planet</div>
                <div
                  className="font-mono text-sm font-bold tabular-nums"
                  style={{ color: activePlanet.accentHex }}
                >
                  {activePlanet.gravityMs2.toFixed(2)} m/s²
                </div>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <div className="rounded-xl bg-slate-900/75 border border-white/10 p-2.5">
                <div className="text-[10px] font-mono text-[#94A3B8]">Divergensi Sudut Δθ</div>
                <div className="font-mono text-sm font-bold text-[#F472B6] tabular-nums">
                  {divergenceDeg.toFixed(1)}°
                </div>
              </div>
              <div className="rounded-xl bg-slate-900/75 border border-white/10 p-2.5">
                <div className="text-[10px] font-mono text-[#94A3B8]">Selisih Awal Δθ₀</div>
                <div className="font-mono text-sm font-bold text-[#38BDF8] tabular-nums">
                  {offsetDeg.toFixed(2)}°
                </div>
              </div>
              <div className="rounded-xl bg-slate-900/75 border border-white/10 p-2.5">
                <div className="text-[10px] font-mono text-[#94A3B8]">Jumlah Pendulum</div>
                <div className="font-mono text-sm font-bold text-[#F59E0B] tabular-nums">
                  {pendulumCount} Lengan
                </div>
              </div>
              <div className="rounded-xl bg-slate-900/75 border border-white/10 p-2.5">
                <div className="text-[10px] font-mono text-[#94A3B8]">Rezim Dinamika</div>
                <div className="font-mono text-xs font-bold text-[#F4F1EA]">{chaosStatus}</div>
              </div>
            </div>
          )}
        </div>

        {/* Controls Panel */}
        <div className="lg:col-span-4 rounded-xl bg-slate-900/70 border border-white/10 p-4 space-y-4">
          {/* Shared Planet Gravity Selector */}
          <div className="space-y-2">
            <div className="text-xs font-semibold text-[#F4F1EA]">Preset Gravitasi Planet</div>
            <div className="grid grid-cols-2 gap-1.5">
              {PLANET_GRAVITY_PRESETS.map((planet) => {
                const active = planet.id === planetId;
                return (
                  <button
                    key={planet.id}
                    type="button"
                    onClick={() => setPlanetId(planet.id)}
                    className={`px-2.5 py-2 rounded-lg text-left border cursor-pointer transition-colors ${
                      active
                        ? 'bg-slate-800 border-white/40 text-white'
                        : 'bg-slate-950/60 border-white/10 text-[#94A3B8] hover:border-white/25'
                    }`}
                  >
                    <div className="text-xs font-bold" style={{ color: active ? planet.accentHex : undefined }}>
                      {planet.name}
                    </div>
                    <div className="text-[10px] font-mono text-[#CBD5E1] tabular-nums">
                      g = {planet.gravityMs2} m/s²
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {subMode === 'ballistics' ? (
            <div className="space-y-3.5 pt-2 border-t border-white/10">
              <label className="block space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="text-[#CBD5E1]">Sudut Tembak (θ)</span>
                  <span className="font-mono font-bold text-[#38BDF8] tabular-nums">
                    {launchAngleDeg}°
                  </span>
                </div>
                <input
                  type="range"
                  min={10}
                  max={85}
                  step={1}
                  value={launchAngleDeg}
                  onChange={(e) => setLaunchAngleDeg(Number(e.target.value))}
                  className="w-full accent-[#38BDF8]"
                />
              </label>

              <label className="block space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="text-[#CBD5E1]">Kecepatan Awal (v₀)</span>
                  <span className="font-mono font-bold text-[#F59E0B] tabular-nums">
                    {launchSpeedMs} m/s
                  </span>
                </div>
                <input
                  type="range"
                  min={10}
                  max={70}
                  step={1}
                  value={launchSpeedMs}
                  onChange={(e) => setLaunchSpeedMs(Number(e.target.value))}
                  className="w-full accent-[#F59E0B]"
                />
              </label>

              <label className="block space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="text-[#CBD5E1]">Hambatan Udara (Drag k)</span>
                  <span className="font-mono font-bold text-[#34D399] tabular-nums">
                    {dragCoeff.toFixed(3)} m⁻¹
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={0.02}
                  step={0.001}
                  value={dragCoeff}
                  onChange={(e) => setDragCoeff(Number(e.target.value))}
                  className="w-full accent-[#34D399]"
                />
              </label>

              {ghostArcs.length > 0 && (
                <button
                  type="button"
                  onClick={() => setGhostArcs([])}
                  className="w-full py-1.5 rounded-lg bg-slate-950/70 border border-white/10 hover:border-white/25 text-xs text-[#CBD5E1] flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Hapus {ghostArcs.length} Jejak Pembanding</span>
                </button>
              )}

              <div className="rounded-lg bg-slate-950/75 border border-white/8 p-3 text-[11px] font-mono text-[#CBD5E1] space-y-1">
                <div className="text-[#7DD3FC]">a = g − k·|v|·v</div>
                <div className="text-[#94A3B8]">
                  Klik &ldquo;Tembakkan &amp; Bandingkan&rdquo; lalu ganti planet untuk menumpuk busur lintasan.
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-3.5 pt-2 border-t border-white/10">
              <div className="space-y-1.5">
                <div className="text-xs text-[#CBD5E1]">Jumlah Pendulum Simultan</div>
                <div className="grid grid-cols-2 gap-2">
                  {([2, 3] as const).map((cnt) => (
                    <button
                      key={cnt}
                      type="button"
                      onClick={() => {
                        setPendulumCount(cnt);
                        handleResetChaos(cnt, initialAngleDeg, offsetDeg);
                      }}
                      className={`py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${
                        pendulumCount === cnt
                          ? 'bg-[#EC4899]/25 border-[#F472B6] text-white'
                          : 'bg-slate-950/60 border-white/10 text-[#94A3B8]'
                      }`}
                    >
                      {cnt} Pendulum
                    </button>
                  ))}
                </div>
              </div>

              <label className="block space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="text-[#CBD5E1]">Sudut Lepas Awal (θ₁)</span>
                  <span className="font-mono font-bold text-[#38BDF8] tabular-nums">
                    {initialAngleDeg}°
                  </span>
                </div>
                <input
                  type="range"
                  min={60}
                  max={170}
                  step={2}
                  value={initialAngleDeg}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    setInitialAngleDeg(v);
                    handleResetChaos(pendulumCount, v, offsetDeg);
                  }}
                  className="w-full accent-[#38BDF8]"
                />
              </label>

              <label className="block space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="text-[#CBD5E1]">Offset Kondisi Awal (Δθ₀)</span>
                  <span className="font-mono font-bold text-[#F472B6] tabular-nums">
                    {offsetDeg.toFixed(2)}°
                  </span>
                </div>
                <input
                  type="range"
                  min={0.1}
                  max={2.0}
                  step={0.05}
                  value={offsetDeg}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    setOffsetDeg(v);
                    handleResetChaos(pendulumCount, initialAngleDeg, v);
                  }}
                  className="w-full accent-[#F472B6]"
                />
              </label>

              <div className="rounded-lg bg-slate-950/75 border border-white/8 p-3 text-[11px] font-mono text-[#CBD5E1] space-y-1">
                <div className="text-[#F472B6]">Efek Kupu-Kupu (Lyapunov Chaos)</div>
                <div className="text-[#94A3B8]">
                  Perbedaan awal {offsetDeg.toFixed(2)}° tumbuh eksponensial dalam hitungan detik menjadi lintasan yang sama sekali berbeda.
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
