import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Box, Mic, Pause, Play, RotateCcw, Waves } from 'lucide-react';
import {
  WAVE_GRID_H,
  WAVE_GRID_W,
  WAVE_MODES,
  WaveLabMode,
  WaveTank2DSolver,
  WaveTelemetry,
  computeDopplerTelemetry,
} from './wavePhysics';
import {
  detectSoftwareWebGL,
  disposeObject3DTree,
  scheduleSoftwareAfterDraw,
} from './threeLabUtils';

export interface WaveTankLabViewProps {
  viewMode: '2d' | '3d';
  onViewModeChange: (mode: '2d' | '3d') => void;
}

const MiniOscilloscope: React.FC<{ samples: number[]; observedFreqHz: number }> = ({
  samples,
  observedFreqHz,
}) => {
  const w = 220;
  const h = 64;
  const path = samples
    .map((val, idx) => {
      const x = (idx / Math.max(1, samples.length - 1)) * w;
      const clamped = Math.max(-1.6, Math.min(1.6, val));
      const y = h * 0.5 - (clamped / 1.6) * (h * 0.42);
      return `${idx === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <div className="rounded-xl bg-[#040812] border border-[#38BDF8]/30 px-3 py-2 space-y-1">
      <div className="flex items-center justify-between text-[10px] font-mono text-[#7DD3FC]">
        <span className="inline-flex items-center gap-1">
          <Mic className="w-3 h-3" />
          <span>Osiloskop Probe</span>
        </span>
        <span className="tabular-nums font-bold text-[#FDE68A]">
          f′ {observedFreqHz.toFixed(0)} Hz
        </span>
      </div>
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-[54px] block">
        <line x1={0} y1={h * 0.5} x2={w} y2={h * 0.5} stroke="rgba(148,163,184,0.22)" strokeDasharray="3 3" />
        <line x1={w * 0.5} y1={0} x2={w * 0.5} y2={h} stroke="rgba(148,163,184,0.14)" />
        <path d={path} fill="none" stroke="#2DD4BF" strokeWidth="2" strokeLinejoin="round" />
      </svg>
    </div>
  );
};

// ---------------------------------------------------------------------------
// 2D HIGH-CONTRAST RIPPLE TANK HEATMAP CANVAS
// ---------------------------------------------------------------------------
interface WaveTankViewportProps {
  solverRef: React.MutableRefObject<WaveTank2DSolver>;
  mode: WaveLabMode;
  frequencyHz: number;
  machNumber: number;
  damping: number;
  isPlaying: boolean;
  probePos: { u: number; v: number };
  onProbePosChange: (pos: { u: number; v: number }) => void;
  onTelemetryTick: (tel: WaveTelemetry, samples: number[]) => void;
}

const WaveTank2DCanvas: React.FC<WaveTankViewportProps> = ({
  solverRef,
  mode,
  frequencyHz,
  machNumber,
  damping,
  isPlaying,
  probePos,
  onProbePosChange,
  onTelemetryTick,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const draggingProbeRef = useRef(false);
  const propsRef = useRef({
    mode,
    frequencyHz,
    machNumber,
    damping,
    isPlaying,
    probePos,
    onTelemetryTick,
  });
  propsRef.current = {
    mode,
    frequencyHz,
    machNumber,
    damping,
    isPlaying,
    probePos,
    onTelemetryTick,
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const offscreen = document.createElement('canvas');
    offscreen.width = WAVE_GRID_W;
    offscreen.height = WAVE_GRID_H;
    const offCtx = offscreen.getContext('2d')!;
    const imgData = offCtx.createImageData(WAVE_GRID_W, WAVE_GRID_H);

    let rafId = 0;
    let lastTel = 0;

    const frame = (now: number) => {
      const {
        mode: activeMode,
        frequencyHz: freq,
        machNumber: mach,
        damping: damp,
        isPlaying: playing,
        probePos: probe,
        onTelemetryTick: emitTel,
      } = propsRef.current;

      const solver = solverRef.current;
      let probeAmp = 0;
      if (playing) {
        probeAmp = solver.step(freq, mach, damp, probe.u, probe.v, 2);
      }

      if (now - lastTel > 90) {
        lastTel = now;
        emitTel(
          computeDopplerTelemetry(
            activeMode,
            freq,
            mach,
            solver.sourceU,
            solver.sourceV,
            probe.u,
            probe.v,
            probeAmp
          ),
          solver.getOrderedOscilloscope()
        );
      }

      // Write ripple heatmap into offscreen ImageData
      const data = imgData.data;
      const curr = solver.curr;
      const wall = solver.wall;
      for (let i = 0; i < curr.length; i++) {
        const p = i * 4;
        if (wall[i]) {
          data[p] = 51;
          data[p + 1] = 65;
          data[p + 2] = 85;
          data[p + 3] = 255;
          continue;
        }
        const v = curr[i];
        if (v >= 0) {
          // Crest: Deep Slate -> Vibrant Cyan -> Luminous White
          const t = Math.min(1, v * 1.15);
          if (t < 0.65) {
            const k = t / 0.65;
            data[p] = Math.round(7 + k * 38);
            data[p + 1] = Math.round(16 + k * 196);
            data[p + 2] = Math.round(38 + k * 204);
          } else {
            const k = (t - 0.65) / 0.35;
            data[p] = Math.round(45 + k * 205);
            data[p + 1] = Math.round(212 + k * 42);
            data[p + 2] = Math.round(242 + k * 13);
          }
        } else {
          // Trough: Deep Indigo -> Midnight Abyss
          const t = Math.min(1, -v * 1.15);
          data[p] = Math.round(7 + t * 28);
          data[p + 1] = Math.round(16 - t * 10);
          data[p + 2] = Math.round(38 + t * 88);
        }
        data[p + 3] = 255;
      }
      offCtx.putImageData(imgData, 0, 0);

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      const cssW = Math.max(320, Math.round(rect.width));
      const cssH = Math.max(280, Math.round(rect.height));
      if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr)) {
        canvas.width = Math.round(cssW * dpr);
        canvas.height = Math.round(cssH * dpr);
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(offscreen, 0, 0, cssW, cssH);

      // Subtle calibration grid overlay
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.1)';
      ctx.lineWidth = 1;
      for (let gx = 1; gx < 12; gx++) {
        const x = (gx / 12) * cssW;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, cssH);
        ctx.stroke();
      }
      for (let gy = 1; gy < 8; gy++) {
        const y = (gy / 8) * cssH;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(cssW, y);
        ctx.stroke();
      }

      // Draw moving source + theoretical Mach cone lines in Doppler mode
      if (activeMode === 'doppler') {
        const sx = solver.sourceU * cssW;
        const sy = solver.sourceV * cssH;

        if (mach > 1.01) {
          const halfRad = Math.asin(Math.min(1, 1 / mach));
          const coneLen = cssW * 0.65;
          ctx.save();
          ctx.setLineDash([6, 4]);
          ctx.strokeStyle = 'rgba(251, 191, 36, 0.78)';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(sx - Math.cos(halfRad) * coneLen, sy - Math.sin(halfRad) * coneLen);
          ctx.moveTo(sx, sy);
          ctx.lineTo(sx - Math.cos(halfRad) * coneLen, sy + Math.sin(halfRad) * coneLen);
          ctx.stroke();
          ctx.restore();
        }

        // Source glowing core
        ctx.save();
        ctx.fillStyle = '#F59E0B';
        ctx.shadowColor = '#F59E0B';
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.arc(sx, sy, 6.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (activeMode === 'two_point') {
        const sx = 0.28 * cssW;
        const cy = 0.5 * cssH;
        const sepPx = (10 / WAVE_GRID_H) * cssH;
        for (const dy of [-sepPx, sepPx]) {
          ctx.fillStyle = '#38BDF8';
          ctx.beginPath();
          ctx.arc(sx, cy + dy, 5.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Draw Draggable Microphone Probe Crosshair
      const px = probe.u * cssW;
      const py = probe.v * cssH;
      ctx.save();
      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(px, py, 10, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(px - 15, py);
      ctx.lineTo(px + 15, py);
      ctx.moveTo(px, py - 15);
      ctx.lineTo(px, py + 15);
      ctx.stroke();
      ctx.fillStyle = '#FDE047';
      ctx.font = '700 11px ui-monospace, SFMono-Regular, monospace';
      ctx.fillText('MIC PROBE', px + 14, py - 8);
      ctx.restore();

      ctx.restore();
      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [solverRef]);

  const updateProbeFromEvent = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = canvasRef.current!.getBoundingClientRect();
    const u = Math.max(0.06, Math.min(0.94, (e.clientX - rect.left) / rect.width));
    const v = Math.max(0.08, Math.min(0.92, (e.clientY - rect.top) / rect.height));
    onProbePosChange({ u, v });
  };

  return (
    <div className="relative w-full h-[430px] sm:h-[470px] rounded-xl overflow-hidden border border-white/12 bg-[#040711]">
      <canvas
        ref={canvasRef}
        onPointerDown={(e) => {
          draggingProbeRef.current = true;
          updateProbeFromEvent(e);
          canvasRef.current?.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (draggingProbeRef.current) updateProbeFromEvent(e);
        }}
        onPointerUp={(e) => {
          draggingProbeRef.current = false;
          canvasRef.current?.releasePointerCapture(e.pointerId);
        }}
        style={{ cursor: 'crosshair', touchAction: 'none' }}
        className="w-full h-full block"
      />
      <div className="pointer-events-none absolute top-3 left-3 px-2.5 py-1.5 rounded-lg bg-[#070B16]/90 border border-white/10 text-[11px] text-[#CBD5E1]">
        Klik atau seret di tangki untuk memindahkan <span className="text-[#FDE047] font-semibold">Probe Mikrofon</span>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// 3D DISPLACED WATER / WAVE HEIGHTFIELD MESH (THREE.JS)
// ---------------------------------------------------------------------------
const WaveTank3DScene: React.FC<WaveTankViewportProps> = ({
  solverRef,
  mode,
  frequencyHz,
  machNumber,
  damping,
  isPlaying,
  probePos,
  onTelemetryTick,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const propsRef = useRef({
    mode,
    frequencyHz,
    machNumber,
    damping,
    isPlaying,
    probePos,
    onTelemetryTick,
  });
  propsRef.current = {
    mode,
    frequencyHz,
    machNumber,
    damping,
    isPlaying,
    probePos,
    onTelemetryTick,
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));

    const initW = Math.max(320, container.clientWidth);
    const initH = Math.max(280, container.clientHeight);
    renderer.setSize(initW, initH, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x040711);
    scene.fog = new THREE.FogExp2(0x040711, 0.024);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(42, initW / initH, 0.1, 100);
    camera.position.set(0.2, 8.6, 10.6);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 0.2, 0);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.minDistance = 4.5;
    controls.maxDistance = 24;
    controls.maxPolarAngle = Math.PI * 0.47;
    controls.update();

    const hemi = new THREE.HemisphereLight(0xbae6fd, 0x0f172a, 0.9);
    scene.add(hemi);
    const keyLight = new THREE.DirectionalLight(0xe0f2fe, 1.9);
    keyLight.position.set(-5, 11, 6);
    scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight(0x2dd4bf, 1.15);
    rimLight.position.set(7, 6, -6);
    scene.add(rimLight);

    // Tank dimensions mapped directly to WAVE_GRID_W x WAVE_GRID_H
    const tankW = 12.0;
    const tankD = 8.0;

    // Grounded Dark Anodized Wave Tank Basin Frame (sits solidly at y = -0.8 .. +0.3)
    const basinGroup = new THREE.Group();
    const frameMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      metalness: 0.72,
      roughness: 0.34,
    });
    const baseFloor = new THREE.Mesh(new THREE.BoxGeometry(tankW + 0.5, 0.25, tankD + 0.5), frameMat);
    baseFloor.position.y = -0.78;
    basinGroup.add(baseFloor);

    const wallThick = 0.22;
    const wallH = 1.05;
    const northWall = new THREE.Mesh(new THREE.BoxGeometry(tankW + 0.5, wallH, wallThick), frameMat);
    northWall.position.set(0, -0.25, -tankD * 0.5 - wallThick * 0.5);
    const southWall = new THREE.Mesh(new THREE.BoxGeometry(tankW + 0.5, wallH, wallThick), frameMat);
    southWall.position.set(0, -0.25, tankD * 0.5 + wallThick * 0.5);
    const westWall = new THREE.Mesh(new THREE.BoxGeometry(wallThick, wallH, tankD + 0.1), frameMat);
    westWall.position.set(-tankW * 0.5 - wallThick * 0.5, -0.25, 0);
    const eastWall = new THREE.Mesh(new THREE.BoxGeometry(wallThick, wallH, tankD + 0.1), frameMat);
    eastWall.position.set(tankW * 0.5 + wallThick * 0.5, -0.25, 0);
    basinGroup.add(northWall, southWall, westWall, eastWall);
    scene.add(basinGroup);

    // Double-slit 3D barrier segments (visible only in double_slit mode, anchored cleanly to tank base)
    const slitGroup = new THREE.Group();
    const slitMat = new THREE.MeshStandardMaterial({
      color: 0x475569,
      metalness: 0.65,
      roughness: 0.35,
    });
    const wallXWorld = (34.5 / (WAVE_GRID_W - 1) - 0.5) * tankW;
    const topSeg = new THREE.Mesh(new THREE.BoxGeometry(0.26, 1.15, 2.35), slitMat);
    topSeg.position.set(wallXWorld, -0.1, -2.82);
    const midSeg = new THREE.Mesh(new THREE.BoxGeometry(0.26, 1.15, 1.95), slitMat);
    midSeg.position.set(wallXWorld, -0.1, 0);
    const botSeg = new THREE.Mesh(new THREE.BoxGeometry(0.26, 1.15, 2.35), slitMat);
    botSeg.position.set(wallXWorld, -0.1, 2.82);
    slitGroup.add(topSeg, midSeg, botSeg);
    scene.add(slitGroup);

    // 3D Displaced Water Heightfield Mesh
    const waveGeo = new THREE.PlaneGeometry(tankW, tankD, WAVE_GRID_W - 1, WAVE_GRID_H - 1);
    waveGeo.rotateX(-Math.PI / 2);
    const vCount = waveGeo.attributes.position.count;
    const waveColors = new Float32Array(vCount * 3);
    waveGeo.setAttribute('color', new THREE.BufferAttribute(waveColors, 3));

    const waveMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.22,
      metalness: 0.18,
      side: THREE.DoubleSide,
    });
    const waveMesh = new THREE.Mesh(waveGeo, waveMat);
    scene.add(waveMesh);

    // Subtle glowing wireframe crest overlay for crisp topographic readability
    const crestWireMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      wireframe: true,
      transparent: true,
      opacity: 0.14,
    });
    const crestWire = new THREE.Mesh(waveGeo, crestWireMat);
    crestWire.position.y = 0.015;
    scene.add(crestWire);

    // 3D Moving Doppler Source Beacon
    const sourceOrb = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 18, 18),
      new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        emissive: 0xf59e0b,
        emissiveIntensity: 1.5,
      })
    );
    scene.add(sourceOrb);

    // 3D Floating Microphone Probe Beacon (post anchored to tank bottom + glowing sensor tip)
    const probeGroup = new THREE.Group();
    const probePost = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.05, 1.35, 12),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.85, roughness: 0.22 })
    );
    probePost.position.y = -0.05;
    const probeTip = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 16, 16),
      new THREE.MeshStandardMaterial({
        color: 0xfde047,
        emissive: 0xfacc15,
        emissiveIntensity: 1.2,
      })
    );
    probeTip.position.y = 0.65;
    probeGroup.add(probePost, probeTip);
    scene.add(probeGroup);

    const onResize = () => {
      if (!container) return;
      const w = Math.max(320, container.clientWidth);
      const h = Math.max(280, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    const ro = new ResizeObserver(onResize);
    ro.observe(container);

    let frameId = 0;
    let disposed = false;
    let lastTel = 0;

    function tick() {
      if (disposed) return;
      const now = performance.now();
      const {
        mode: activeMode,
        frequencyHz: freq,
        machNumber: mach,
        damping: damp,
        isPlaying: playing,
        probePos: probe,
        onTelemetryTick: emitTel,
      } = propsRef.current;

      const solver = solverRef.current;
      let probeAmp = 0;
      if (playing) {
        probeAmp = solver.step(freq, mach, damp, probe.u, probe.v, 2);
      }
      if (now - lastTel > 100) {
        lastTel = now;
        emitTel(
          computeDopplerTelemetry(
            activeMode,
            freq,
            mach,
            solver.sourceU,
            solver.sourceV,
            probe.u,
            probe.v,
            probeAmp
          ),
          solver.getOrderedOscilloscope()
        );
      }

      slitGroup.visible = activeMode === 'double_slit';
      sourceOrb.visible = activeMode === 'doppler';
      if (sourceOrb.visible) {
        sourceOrb.position.set(
          (solver.sourceU - 0.5) * tankW,
          0.35 + probeAmp * 0.1,
          (solver.sourceV - 0.5) * tankD
        );
      }
      probeGroup.position.set((probe.u - 0.5) * tankW, 0, (probe.v - 0.5) * tankD);

      // Update 3D heightfield vertices & cyan-to-white crest colors
      const posAttr = waveGeo.attributes.position as THREE.BufferAttribute;
      const colAttr = waveGeo.attributes.color as THREE.BufferAttribute;
      const curr = solver.curr;

      for (let i = 0; i < vCount; i++) {
        const val = curr[i] ?? 0;
        const y = val * 0.62;
        posAttr.setY(i, y);

        if (val >= 0) {
          const t = Math.min(1, val * 1.15);
          if (t < 0.6) {
            const k = t / 0.6;
            colAttr.setXYZ(i, 0.04 + k * 0.14, 0.14 + k * 0.72, 0.28 + k * 0.68);
          } else {
            const k = (t - 0.6) / 0.4;
            colAttr.setXYZ(i, 0.18 + k * 0.82, 0.86 + k * 0.14, 0.96 + k * 0.04);
          }
        } else {
          const t = Math.min(1, -val * 1.15);
          colAttr.setXYZ(i, 0.04 + t * 0.08, 0.12 - t * 0.08, 0.28 + t * 0.24);
        }
      }
      posAttr.needsUpdate = true;
      colAttr.needsUpdate = true;
      waveGeo.computeVertexNormals();

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        scheduleSoftwareAfterDraw(renderer, () => disposed, (id) => (frameId = id), tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    if (!isSoftwareGl) renderer.compile(scene, camera);
    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      ro.disconnect();
      controls.dispose();
      disposeObject3DTree(basinGroup);
      disposeObject3DTree(slitGroup);
      disposeObject3DTree(probeGroup);
      waveGeo.dispose();
      waveMat.dispose();
      crestWireMat.dispose();
      sourceOrb.geometry.dispose();
      (sourceOrb.material as THREE.Material).dispose();
      envRT.dispose();
      renderer.dispose();
    };
  }, [solverRef]);

  return (
    <div className="relative w-full h-[430px] sm:h-[470px] rounded-xl overflow-hidden border border-white/12 bg-[#040711]">
      <div ref={mountRef} className="w-full h-full" />
      <div className="pointer-events-none absolute top-3 left-3 px-2.5 py-1.5 rounded-lg bg-[#070B16]/92 border border-white/10 text-[11px] text-[#CBD5E1]">
        Permukaan gelombang 3D real-time · Seret untuk orbit kamera · Gulir untuk zoom
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// UNIFIED WAVE TANK & DOPPLER LAB VIEW
// ---------------------------------------------------------------------------
export const WaveTankLabView: React.FC<WaveTankLabViewProps> = ({
  viewMode,
  onViewModeChange,
}) => {
  const solverRef = useRef<WaveTank2DSolver>(new WaveTank2DSolver('double_slit'));

  const [mode, setMode] = useState<WaveLabMode>('double_slit');
  const [frequencyHz, setFrequencyHz] = useState<number>(420);
  const [machNumber, setMachNumber] = useState<number>(1.35);
  const [damping, setDamping] = useState<number>(0.12);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [probePos, setProbePos] = useState<{ u: number; v: number }>({ u: 0.72, v: 0.5 });

  const [telemetry, setTelemetry] = useState<WaveTelemetry>(() =>
    computeDopplerTelemetry('double_slit', 420, 1.35, 0.3, 0.5, 0.72, 0.5, 0)
  );
  const [oscSamples, setOscSamples] = useState<number[]>(() => new Array(120).fill(0));

  const handleModeChange = (next: WaveLabMode) => {
    setMode(next);
    solverRef.current.setMode(next);
    if (next === 'doppler') {
      setProbePos({ u: 0.74, v: 0.62 });
    } else {
      setProbePos({ u: 0.74, v: 0.5 });
    }
  };

  const handleTelemetryTick = (tel: WaveTelemetry, samples: number[]) => {
    setTelemetry(tel);
    setOscSamples(samples);
  };

  return (
    <section
      className={`rounded-2xl border border-white/12 p-4 sm:p-5 space-y-4 ${
        viewMode === '3d' ? 'bg-slate-950/82' : 'bg-slate-950/60 backdrop-blur-md'
      }`}
    >
      {/* Header & 2D/3D Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/10">
        <div>
          <h2 className="font-display text-lg font-bold text-[#F4F1EA]">
            Wave Tank &amp; Doppler Lab
          </h2>
          <p className="text-xs text-[#94A3B8]">
            {viewMode === '2d'
              ? 'Tangki riak 2D beda-hingga real-time untuk interferensi celah ganda, sumber ganda & gelombang kejut Mach.'
              : 'Mesh tinggi permukaan air 3D dinamis dengan pencahayaan puncak cyan-putih, penghalang celah, dan probe mikrofon.'}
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
            <Waves className="w-3.5 h-3.5" />
            <span>2D Mode</span>
          </button>
          <button
            type="button"
            onClick={() => onViewModeChange('3d')}
            className={`px-3.5 py-1.5 rounded-lg flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
              viewMode === '3d'
                ? 'bg-[#2DD4BF] text-slate-950 font-bold shadow-[0_4px_14px_rgba(45,212,191,0.4)]'
                : 'text-[#94A3B8] hover:text-white'
            }`}
          >
            <Box className="w-3.5 h-3.5" />
            <span>3D Mode</span>
          </button>
        </div>
      </div>

      {/* Mode Switcher & Playback Row */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {WAVE_MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => handleModeChange(m.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer transition-colors whitespace-nowrap ${
                mode === m.id
                  ? 'bg-[#2DD4BF]/22 border-[#2DD4BF]/70 text-[#CCFBF1]'
                  : 'bg-slate-900/70 border-white/10 text-[#CBD5E1] hover:border-white/25 hover:text-white'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setIsPlaying((p) => !p)}
            className="px-3 py-1.5 rounded-lg bg-[#2563EB]/25 border border-[#38BDF8]/60 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span>{isPlaying ? 'Jeda' : 'Lanjut'}</span>
          </button>
          <button
            type="button"
            onClick={() => solverRef.current.resetField()}
            className="px-2.5 py-1.5 rounded-lg bg-slate-900/75 hover:bg-slate-800 border border-white/10 text-xs font-medium text-[#CBD5E1] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Riak</span>
          </button>
        </div>
      </div>

      {/* Live Telemetry + Mini Oscilloscope Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-2.5 items-stretch">
        <div className="rounded-xl bg-slate-900/70 border border-white/10 px-3 py-2 flex flex-col justify-center">
          <div className="text-[11px] text-[#94A3B8]">Frekuensi Sumber (f)</div>
          <div className="font-mono tabular-nums text-base font-bold text-[#7DD3FC]">
            {telemetry.sourceFreqHz.toFixed(0)} Hz
          </div>
        </div>
        <div className="rounded-xl bg-slate-900/70 border border-white/10 px-3 py-2 flex flex-col justify-center">
          <div className="text-[11px] text-[#94A3B8]">Frekuensi Probe (f′)</div>
          <div className="font-mono tabular-nums text-base font-bold text-[#2DD4BF]">
            {telemetry.observedFreqHz.toFixed(0)} Hz
          </div>
        </div>
        <div className="rounded-xl bg-slate-900/70 border border-white/10 px-3 py-2 flex flex-col justify-center">
          <div className="text-[11px] text-[#94A3B8]">Sudut Kerucut Mach</div>
          <div className="font-mono tabular-nums text-base font-bold text-[#FDE68A]">
            {telemetry.machConeHalfAngleDeg !== null
              ? `${telemetry.machConeHalfAngleDeg.toFixed(1)}°`
              : 'Subsonik'}
          </div>
        </div>
        <div className="rounded-xl bg-slate-900/70 border border-white/10 px-3 py-2 flex flex-col justify-center">
          <div className="text-[11px] text-[#94A3B8]">Rezim &amp; Panjang λ</div>
          <div className="font-mono tabular-nums text-xs font-bold text-[#F4F1EA]">
            {telemetry.regimeLabel} · {telemetry.wavelengthCm.toFixed(0)} cm
          </div>
        </div>
        <div className="col-span-2">
          <MiniOscilloscope samples={oscSamples} observedFreqHz={telemetry.observedFreqHz} />
        </div>
      </div>

      {/* 2D or 3D Wave Tank Viewport */}
      {viewMode === '2d' ? (
        <WaveTank2DCanvas
          solverRef={solverRef}
          mode={mode}
          frequencyHz={frequencyHz}
          machNumber={machNumber}
          damping={damping}
          isPlaying={isPlaying}
          probePos={probePos}
          onProbePosChange={setProbePos}
          onTelemetryTick={handleTelemetryTick}
        />
      ) : (
        <WaveTank3DScene
          solverRef={solverRef}
          mode={mode}
          frequencyHz={frequencyHz}
          machNumber={machNumber}
          damping={damping}
          isPlaying={isPlaying}
          probePos={probePos}
          onProbePosChange={setProbePos}
          onTelemetryTick={handleTelemetryTick}
        />
      )}

      {/* Parameter Sliders */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        <div className="rounded-xl bg-slate-900/65 border border-white/10 p-3.5 space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-display font-bold text-[#F4F1EA]">Frekuensi Sumber (f)</span>
            <span className="font-mono tabular-nums font-bold text-[#2DD4BF]">
              {frequencyHz} Hz
            </span>
          </div>
          <input
            type="range"
            min={120}
            max={900}
            step={10}
            value={frequencyHz}
            onChange={(e) => setFrequencyHz(Number(e.target.value))}
            className="w-full accent-[#2DD4BF] cursor-pointer"
          />
        </div>

        <div className="rounded-xl bg-slate-900/65 border border-white/10 p-3.5 space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-display font-bold text-[#F4F1EA]">
              Kecepatan Sumber (Mach)
            </span>
            <span className="font-mono tabular-nums font-bold text-[#F59E0B]">
              Mach {machNumber.toFixed(2)} {machNumber > 1 ? '(Sonic Boom!)' : ''}
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={1.8}
            step={0.05}
            value={machNumber}
            disabled={mode !== 'doppler'}
            onChange={(e) => setMachNumber(Number(e.target.value))}
            className="w-full accent-[#F59E0B] cursor-pointer disabled:opacity-40"
          />
        </div>

        <div className="rounded-xl bg-slate-900/65 border border-white/10 p-3.5 space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-display font-bold text-[#F4F1EA]">Peredaman Medium</span>
            <span className="font-mono tabular-nums font-bold text-[#7DD3FC]">
              {(damping * 100).toFixed(0)}%
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={0.85}
            step={0.05}
            value={damping}
            onChange={(e) => setDamping(Number(e.target.value))}
            className="w-full accent-[#38BDF8] cursor-pointer"
          />
        </div>
      </div>
    </section>
  );
};
