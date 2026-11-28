import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  IsotopeId,
  RADIOMETRIC_ISOTOPES,
  RADIOMETRIC_SPECIMENS,
  RadiometricSpecimen,
  computeGeigerCpmAtDistance,
  computeRemainingFraction,
  evaluateSpecimenWithIsotope,
  formatRadiometricYears,
  generate100AtomDecaySchedule,
} from './radiometricData';
import { playGeigerClickSound, soundManager } from '../../utils/sound';
import {
  AlertTriangle,
  Atom,
  CheckCircle2,
  FastForward,
  Radio,
  RotateCcw,
  Volume2,
  VolumeX,
  X,
  XCircle,
} from 'lucide-react';

interface RadiometricDatingLabProps {
  isOpen: boolean;
  onClose: () => void;
}

export interface Radiometric3DPartSpec {
  name: string;
  minY: number;
  maxY: number;
  parentMaxY: number;
}

const EMBED = 0.04;

const RADIOMETRIC_3D_SPECS: Radiometric3DPartSpec[] = [
  { name: 'cluster_pedestal_base', minY: -0.02, maxY: 0.16, parentMaxY: 0 },
  { name: 'containment_ring_collar', minY: 0.16 - EMBED, maxY: 0.28, parentMaxY: 0.16 },
  { name: 'containment_dome_shell', minY: 0.28 - EMBED, maxY: 2.15, parentMaxY: 0.28 },
];

export function getRadiometricCluster3DAssemblyAudit(): {
  partsCount: number;
  maxGap: number;
  isGrounded: boolean;
} {
  let maxGap = 0;
  let isGrounded = false;
  for (const part of RADIOMETRIC_3D_SPECS) {
    if (part.parentMaxY === 0 && part.minY <= 0.001) {
      isGrounded = true;
    }
    const gap = part.minY - part.parentMaxY;
    if (gap > maxGap) maxGap = gap;
  }
  return {
    partsCount: RADIOMETRIC_3D_SPECS.length,
    maxGap,
    isGrounded,
  };
}

function detectSoftwareWebGL(gl: THREE.WebGLRenderer): boolean {
  try {
    const ctx = gl.getContext();
    const ext = ctx.getExtension('WEBGL_debug_renderer_info');
    if (!ext) return false;
    const renderer = String(ctx.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '').toLowerCase();
    return /swiftshader|llvmpipe|softpipe|software|basic render/i.test(renderer);
  } catch {
    return false;
  }
}

const StudioEnvironment: React.FC = () => {
  const { gl, scene } = useThree();
  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const envScene = new RoomEnvironment();
    const rt = pmrem.fromScene(envScene, 0.04);
    scene.environment = rt.texture;
    return () => {
      scene.environment = null;
      rt.dispose();
      envScene.dispose();
      pmrem.dispose();
    };
  }, [gl, scene]);
  return null;
};

const ATOM_COUNT = 100;
const _atomDummy = new THREE.Object3D();
const _atomColor = new THREE.Color();
const _flashColor = new THREE.Color('#FEF08A');

interface IsotopeCluster3DProps {
  decayThresholds: number[];
  elapsedHalfLives: number;
  parentHex: string;
  daughterHex: string;
}

const IsotopeCluster3DScene: React.FC<IsotopeCluster3DProps> = ({
  decayThresholds,
  elapsedHalfLives,
  parentHex,
  daughterHex,
}) => {
  const atomsRef = useRef<THREE.InstancedMesh | null>(null);
  const groupRef = useRef<THREE.Group | null>(null);
  const flashTimersRef = useRef<Float32Array>(new Float32Array(ATOM_COUNT));
  const prevDecayedRef = useRef<Uint8Array>(new Uint8Array(ATOM_COUNT));

  // Precompute 100 Fibonacci-shell 3D coordinates (3 concentric shells so interior is legible)
  const atomPositions = useMemo(() => {
    const pts: Array<[number, number, number]> = [];
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < ATOM_COUNT; i++) {
      const yNorm = 1 - (i / (ATOM_COUNT - 1)) * 2;
      const rRing = Math.sqrt(Math.max(0, 1 - yNorm * yNorm));
      const theta = goldenAngle * i;
      // 3 radial shells (0.38, 0.62, 0.84) for crisp volumetric 3D cluster
      const shellR = i % 3 === 0 ? 0.36 : i % 3 === 1 ? 0.62 : 0.86;
      pts.push([
        Math.cos(theta) * rRing * shellR,
        1.22 + yNorm * shellR,
        Math.sin(theta) * rRing * shellR,
      ]);
    }
    return pts;
  }, []);

  // Trigger brief luminous radiation flash whenever an atom transitions parent -> daughter
  useEffect(() => {
    const prev = prevDecayedRef.current;
    const timers = flashTimersRef.current;
    for (let i = 0; i < ATOM_COUNT; i++) {
      const isDecayed = elapsedHalfLives >= decayThresholds[i] ? 1 : 0;
      if (isDecayed === 1 && prev[i] === 0) {
        timers[i] = 1.0; // 1 second bright flash envelope
      }
      prev[i] = isDecayed;
    }
  }, [elapsedHalfLives, decayThresholds]);

  useFrame((state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const t = state.clock.elapsedTime;

    if (groupRef.current) {
      groupRef.current.rotation.y = t * 0.28;
    }

    const mesh = atomsRef.current;
    if (!mesh) return;

    const timers = flashTimersRef.current;
    for (let i = 0; i < ATOM_COUNT; i++) {
      const isDecayed = elapsedHalfLives >= decayThresholds[i];
      if (timers[i] > 0) {
        timers[i] = Math.max(0, timers[i] - dt * 1.9);
      }

      const [bx, by, bz] = atomPositions[i];
      const jitter = isDecayed ? 0.008 : 0.022;
      const px = bx + Math.sin(t * 4.5 + i * 1.3) * jitter;
      const py = by + Math.cos(t * 4.1 + i * 1.7) * jitter;
      const pz = bz + Math.sin(t * 3.8 + i * 2.1) * jitter;

      const flash = timers[i];
      const scale = (isDecayed ? 0.88 : 1.05) + flash * 0.65;

      _atomDummy.position.set(px, py, pz);
      _atomDummy.scale.setScalar(scale);
      _atomDummy.updateMatrix();
      mesh.setMatrixAt(i, _atomDummy.matrix);

      _atomColor.set(isDecayed ? daughterHex : parentHex);
      if (flash > 0.01) {
        _atomColor.lerp(_flashColor, Math.min(1, flash * 1.2));
      }
      mesh.setColorAt(i, _atomColor);
    }

    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  });

  return (
    <group position={[0, -1.05, 0]}>
      {/* Contact shadow disc */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]}>
        <circleGeometry args={[1.5, 40]} />
        <meshBasicMaterial color="#020308" transparent opacity={0.55} depthWrite={false} />
      </mesh>

      {/* 1. Grounded Pedestal Base (y: -0.02 .. 0.16) */}
      <mesh position={[0, 0.07, 0]}>
        <cylinderGeometry args={[1.08, 1.18, 0.18, 36]} />
        <meshStandardMaterial color="#1E293B" metalness={0.8} roughness={0.32} />
      </mesh>

      {/* 2. Glowing Instrument Collar (embedded 0.04 into pedestal) */}
      <mesh position={[0, 0.2, 0]}>
        <cylinderGeometry args={[0.96, 1.04, 0.16, 36]} />
        <meshStandardMaterial color="#334155" metalness={0.86} roughness={0.24} />
      </mesh>
      <mesh position={[0, 0.26, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.96, 0.02, 12, 48]} />
        <meshBasicMaterial color={parentHex} />
      </mesh>

      {/* 3. Translucent Containment Dome Shell (embedded 0.04 into collar, depthWrite: false) */}
      <mesh position={[0, 1.22, 0]} renderOrder={5}>
        <sphereGeometry args={[1.08, 32, 24]} />
        <meshPhysicalMaterial
          color="#BAE6FD"
          transparent
          opacity={0.14}
          depthWrite={false}
          roughness={0.12}
          clearcoat={1}
        />
      </mesh>

      {/* 100 Instanced Glowing Isotope Atoms (vivid cyan #06B6D4 parents & amber-orange #F59E0B daughters without white washout) */}
      <group ref={groupRef}>
        <instancedMesh
          ref={atomsRef}
          args={[undefined, undefined, ATOM_COUNT]}
          frustumCulled={false}
          renderOrder={3}
        >
          <sphereGeometry args={[0.074, 16, 16]} />
          <meshStandardMaterial
            color="#FFFFFF"
            emissive="#000000"
            emissiveIntensity={0}
            roughness={0.38}
            metalness={0.08}
            envMapIntensity={0.45}
          />
        </instancedMesh>
      </group>
    </group>
  );
};

/* Stylized Specimen SVG Renderer for Geiger Inspection Stage */
const SpecimenIllustrationSvg: React.FC<{ specimen: RadiometricSpecimen }> = ({ specimen }) => {
  switch (specimen.specimenKind) {
    case 'shipwood':
      return (
        <g>
          <path
            d="M84 98 L216 86 L224 114 L92 126 Z"
            fill="#78350F"
            stroke="#D97706"
            strokeWidth="1.6"
          />
          <line x1="94" y1="106" x2="212" y2="95" stroke="#B45309" strokeWidth="1.5" />
          <line x1="98" y1="115" x2="216" y2="104" stroke="#92400E" strokeWidth="1.3" />
          <circle cx="114" cy="108" r="3.5" fill="#475569" stroke="#94A3B8" />
          <circle cx="196" cy="101" r="3.5" fill="#475569" stroke="#94A3B8" />
        </g>
      );
    case 'mummy':
      return (
        <g>
          <rect x="108" y="66" width="84" height="68" rx="14" fill="#92400E" stroke="#EAB308" strokeWidth="1.6" />
          {[76, 88, 100, 112, 124].map((y) => (
            <line key={y} x1="112" y1={y} x2="188" y2={y - 4} stroke="#FDE047" strokeOpacity="0.65" strokeWidth="2.5" />
          ))}
          <circle cx="150" cy="96" r="10" fill="#1E293B" stroke="#FACC15" strokeWidth="1.5" />
        </g>
      );
    case 'mammoth':
      return (
        <g>
          <path
            d="M92 104 C105 90 124 94 150 94 C176 94 196 86 212 96 C222 102 216 118 204 116 C188 112 174 108 150 108 C126 108 112 116 96 118 C84 118 82 110 92 104 Z"
            fill="#E2E8F0"
            stroke="#94A3B8"
            strokeWidth="1.6"
          />
          <circle cx="94" cy="106" r="9" fill="#CBD5E1" />
          <circle cx="208" cy="104" r="10" fill="#CBD5E1" />
        </g>
      );
    case 'dinosaur':
      return (
        <g>
          {/* Mineralized rock matrix + fossilized rib & skull silhouette */}
          <ellipse cx="150" cy="104" rx="74" ry="34" fill="#1E293B" stroke="#34D399" strokeWidth="1.5" />
          <path
            d="M108 106 Q132 82 162 88 Q186 92 194 108 Q174 118 148 116 Q124 118 108 106 Z"
            fill="#0F172A"
            stroke="#6EE7B7"
            strokeWidth="1.5"
          />
          {[122, 136, 150, 164, 178].map((x) => (
            <path key={x} d={`M${x} 90 Q${x + 4} 104 ${x - 2} 116`} fill="none" stroke="#A7F3D0" strokeWidth="2" />
          ))}
        </g>
      );
    case 'meteorite':
      return (
        <g>
          <polygon
            points="102,114 114,76 154,68 194,82 204,112 174,128 124,126"
            fill="#312E81"
            stroke="#818CF8"
            strokeWidth="1.8"
          />
          <circle cx="136" cy="94" r="7" fill="#1E1B4B" stroke="#A5B4FC" strokeWidth="1" />
          <circle cx="168" cy="104" r="9" fill="#1E1B4B" stroke="#A5B4FC" strokeWidth="1" />
          <circle cx="152" cy="84" r="4" fill="#6366F1" />
        </g>
      );
  }
};

export const RadiometricDatingLab: React.FC<RadiometricDatingLabProps> = ({
  isOpen,
  onClose,
}) => {
  // All hooks MUST stay unconditionally above `if (!isOpen) return null;`
  const [specimenId, setSpecimenId] = useState<string>(RADIOMETRIC_SPECIMENS[0].id);
  const [isotopeId, setIsotopeId] = useState<IsotopeId>('c14');
  const [elapsedHalfLives, setElapsedHalfLives] = useState<number>(0);
  const [decaySeed, setDecaySeed] = useState<number>(1337);
  const [probePos, setProbePos] = useState<{ x: number; y: number }>({ x: 0.78, y: 0.32 });
  const [isDraggingProbe, setIsDraggingProbe] = useState(false);
  const [geigerAudioEnabled, setGeigerAudioEnabled] = useState(true);
  const [selectedChoiceIdx, setSelectedChoiceIdx] = useState<number | null>(null);
  const [webglLost, setWebglLost] = useState(false);
  const [needleJitter, setNeedleJitter] = useState(0);

  const stageRef = useRef<SVGSVGElement | null>(null);

  const specimen = useMemo(
    () => RADIOMETRIC_SPECIMENS.find((s) => s.id === specimenId) || RADIOMETRIC_SPECIMENS[0],
    [specimenId]
  );
  const isotope = RADIOMETRIC_ISOTOPES[isotopeId];
  const reading = useMemo(
    () => evaluateSpecimenWithIsotope(specimen, isotopeId),
    [specimen, isotopeId]
  );

  const decayThresholds = useMemo(() => generate100AtomDecaySchedule(decaySeed), [decaySeed]);

  const remainingAtomsCount = useMemo(
    () => decayThresholds.filter((th) => elapsedHalfLives < th).length,
    [decayThresholds, elapsedHalfLives]
  );

  // Compute live Geiger CPM based on distance from specimen center (0.5, 0.56)
  const probeDistance01 = useMemo(() => {
    const dx = probePos.x - 0.5;
    const dy = probePos.y - 0.56;
    return Math.min(1, Math.hypot(dx, dy) / 0.55);
  }, [probePos]);

  const liveCpm = useMemo(
    () => computeGeigerCpmAtDistance(reading, probeDistance01),
    [reading, probeDistance01]
  );

  // Close on Escape
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  // Procedural Geiger-Müller Web Audio click loop scaled authentically to live CPM
  useEffect(() => {
    if (!isOpen) return;
    let timerId = 0;
    let active = true;

    const scheduleClick = () => {
      if (!active) return;
      // Mean interval in ms from CPM (e.g. 300 CPM -> 200ms, 15 CPM -> 4000ms)
      const safeCpm = Math.max(8, liveCpm);
      const meanMs = (60 / safeCpm) * 1000;
      // Exponential Poisson wait clamped to comfortable audio cadence
      const expWait = -Math.log(Math.max(0.05, Math.random())) * meanMs;
      const delayMs = Math.max(55, Math.min(2600, expWait));

      timerId = window.setTimeout(() => {
        if (!active) return;
        if (geigerAudioEnabled) {
          playGeigerClickSound(0.45 + (1 - probeDistance01) * 0.55);
        }
        setNeedleJitter((Math.random() - 0.35) * (8 + liveCpm * 0.06));
        scheduleClick();
      }, delayMs);
    };

    scheduleClick();
    return () => {
      active = false;
      window.clearTimeout(timerId);
    };
  }, [isOpen, liveCpm, geigerAudioEnabled, probeDistance01]);

  const handleSelectSpecimen = useCallback((nextId: string) => {
    setSpecimenId(nextId);
    setSelectedChoiceIdx(null);
    soundManager.play('hop');
  }, []);

  const handleAdvanceHalfLife = useCallback(() => {
    setElapsedHalfLives((prev) => Math.min(6, Number((prev + 1).toFixed(2))));
    playGeigerClickSound(0.9);
  }, []);

  const handleResetDecay = useCallback(() => {
    setElapsedHalfLives(0);
    setDecaySeed((s) => s + 17);
    soundManager.play('hop');
  }, []);

  const handleSyncClusterToSpecimen = useCallback(() => {
    const clampedHalfLives = Math.max(0, Math.min(6, Number(reading.elapsedHalfLives.toFixed(2))));
    setElapsedHalfLives(clampedHalfLives);
    soundManager.play('land');
  }, [reading.elapsedHalfLives]);

  const updateProbeFromPointer = useCallback((clientX: number, clientY: number) => {
    const svg = stageRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const nx = Math.max(0.08, Math.min(0.92, (clientX - rect.left) / rect.width));
    const ny = Math.max(0.14, Math.min(0.88, (clientY - rect.top) / rect.height));
    setProbePos({ x: nx, y: ny });
  }, []);

  // Analog Geiger Meter Needle Angle (-65 deg to +65 deg for 0..340 CPM)
  const displayedCpm = Math.max(0, Math.round(liveCpm + needleJitter));
  const needleAngleDeg = -65 + Math.min(1, displayedCpm / 340) * 130;

  // Exponential Decay Curve SVG Coordinates (0..6 half-lives)
  const curveW = 340;
  const curveH = 152;
  const padL = 34;
  const padR = 12;
  const padT = 12;
  const padB = 24;
  const plotW = curveW - padL - padR;
  const plotH = curveH - padT - padB;

  const hlToX = (hl: number) => padL + (Math.max(0, Math.min(6, hl)) / 6) * plotW;
  const pctToY = (pct: number) => padT + (1 - Math.max(0, Math.min(100, pct)) / 100) * plotH;

  const theoreticalCurvePts = useMemo(() => {
    const pts: string[] = [];
    for (let i = 0; i <= 48; i++) {
      const hl = (i / 48) * 6;
      const pct = computeRemainingFraction(hl) * 100;
      pts.push(`${hlToX(hl).toFixed(1)},${pctToY(pct).toFixed(1)}`);
    }
    return pts.join(' ');
  }, []);

  const handleChooseAge = useCallback(
    (idx: number) => {
      setSelectedChoiceIdx(idx);
      const choice = specimen.ageChoices[idx];
      if (choice?.isCorrect) {
        soundManager.play('quizSuccess');
      } else {
        soundManager.play('alert');
      }
    },
    [specimen]
  );

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#05060C]/90 flex items-center justify-center p-2 sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Lab Waktu Paruh & Fosil — Radiometric Dating & Geiger Counter"
    >
      <div className="w-full max-w-[1220px] max-h-[94vh] bg-[#090B14] border border-white/10 rounded-2xl shadow-2xl flex flex-col overflow-hidden text-[#F4F1EA]">
        {/* Header Bar */}
        <header className="px-4 py-3 border-b border-white/10 bg-[#0D101D] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[#0D232A] border border-[#22D3EE]/40 flex items-center justify-center shrink-0">
              <Radio className="w-4 h-4 text-[#22D3EE]" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold tracking-tight text-[#F8FAFC] truncate">
                Lab Waktu Paruh &amp; Fosil · Radiometric Dating &amp; Geiger Counter
              </h2>
              <div className="text-[11px] font-mono tabular-nums text-[#94A3B8] flex flex-wrap items-center gap-x-2">
                <span>Isotop: {isotope.nameId} ({isotope.symbolDisplay} → {isotope.daughterDisplay})</span>
                <span aria-hidden="true">·</span>
                <span>t½ = {isotope.halfLifeLabelId}</span>
                <span aria-hidden="true">·</span>
                <span>Spesimen: {specimen.nameId}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Isotope Selector */}
            <div className="inline-flex rounded-lg bg-[#07080F] border border-white/10 p-0.5">
              {(['c14', 'u238'] as IsotopeId[]).map((id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setIsotopeId(id);
                    setSelectedChoiceIdx(null);
                    soundManager.play('hop');
                  }}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    isotopeId === id
                      ? id === 'c14'
                        ? 'bg-[#22D3EE] text-[#050811]'
                        : 'bg-[#34D399] text-[#050811]'
                      : 'text-[#94A3B8] hover:text-white'
                  }`}
                >
                  {RADIOMETRIC_ISOTOPES[id].symbolDisplay} ({RADIOMETRIC_ISOTOPES[id].halfLifeLabelId})
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg bg-white/5 hover:bg-white/15 border border-white/10 text-[#CBD5E1] hover:text-white cursor-pointer transition-colors"
              aria-label="Tutup Lab Waktu Paruh"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Specimen Selector Strip */}
        <div className="px-4 py-2.5 border-b border-white/10 bg-[#0A0D18] flex items-center gap-2 overflow-x-auto shrink-0">
          {RADIOMETRIC_SPECIMENS.map((item) => {
            const active = item.id === specimen.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectSpecimen(item.id)}
                className={`px-3 py-1.5 rounded-lg border text-left transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#122436] border-[#22D3EE] text-[#F8FAFC]'
                    : 'bg-[#0E1220] border-white/10 hover:border-white/25 text-[#CBD5E1]'
                }`}
              >
                <div className="text-[11px] font-bold">{item.nameId}</div>
                <div className="text-[9.5px] font-mono text-[#94A3B8]">
                  {item.materialTypeId} · Ideal {RADIOMETRIC_ISOTOPES[item.recommendedIsotope].symbolDisplay}
                </div>
              </button>
            );
          })}
        </div>

        {/* Main Workspace */}
        <div className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-4 grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* LEFT: Geiger-Müller Scanner Stage + Analog Meter + Age Quiz */}
          <div className="lg:col-span-6 flex flex-col gap-3 min-w-0">
            {/* Out-of-range Isotope Educational Notice */}
            {reading.isOutOfRange && reading.rangeWarningId && (
              <div className="p-3 rounded-xl bg-[#27180B] border border-[#F59E0B]/55 flex flex-wrap items-start justify-between gap-2">
                <div className="flex items-start gap-2 flex-1 min-w-[200px]">
                  <AlertTriangle className="w-4 h-4 text-[#FBBF24] shrink-0 mt-0.5" />
                  <p className="text-[11px] text-[#FDE68A] leading-relaxed">
                    {reading.rangeWarningId}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsotopeId(specimen.recommendedIsotope)}
                  className="px-2.5 py-1.5 rounded-lg bg-[#F59E0B] hover:bg-[#FBBF24] text-[#09090D] text-[11px] font-bold cursor-pointer transition-colors shrink-0"
                >
                  Pakai {RADIOMETRIC_ISOTOPES[specimen.recommendedIsotope].symbolDisplay}
                </button>
              </div>
            )}

            {/* Interactive Geiger-Müller Counter Stage */}
            <section className="p-3 rounded-xl bg-[#0D101D] border border-white/10 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#F1F5F9]">
                    Pemindai Geiger-Müller Interaktif
                  </h3>
                  <div className="text-[10.5px] text-[#94A3B8]">
                    Seret atau klik probe detektor di atas spesimen untuk mengukur radiasi (CPM)
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setGeigerAudioEnabled((v) => !v)}
                  className={`px-2 py-1 rounded-lg border text-[10.5px] font-mono flex items-center gap-1.5 cursor-pointer transition-colors shrink-0 ${
                    geigerAudioEnabled
                      ? 'bg-[#0F242C] border-[#22D3EE]/50 text-[#67E8F9]'
                      : 'bg-white/5 border-white/10 text-[#94A3B8]'
                  }`}
                >
                  {geigerAudioEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                  <span>{geigerAudioEnabled ? 'Audio Klik Aktif' : 'Audio Bisu'}</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-stretch">
                {/* Draggable Specimen & Geiger Probe Viewport */}
                <div className="sm:col-span-8">
                  <svg
                    ref={stageRef}
                    viewBox="0 0 300 176"
                    className="w-full h-[176px] rounded-lg bg-[#070912] border border-white/10 cursor-crosshair select-none touch-none"
                    onPointerDown={(e) => {
                      e.currentTarget.setPointerCapture(e.pointerId);
                      setIsDraggingProbe(true);
                      updateProbeFromPointer(e.clientX, e.clientY);
                      if (geigerAudioEnabled) playGeigerClickSound(0.8);
                    }}
                    onPointerMove={(e) => {
                      if (!isDraggingProbe) return;
                      updateProbeFromPointer(e.clientX, e.clientY);
                    }}
                    onPointerUp={() => setIsDraggingProbe(false)}
                    onPointerCancel={() => setIsDraggingProbe(false)}
                    role="img"
                    aria-label={`Meja pemindai Geiger untuk ${specimen.nameId}`}
                  >
                    {/* Lab grid */}
                    <defs>
                      <radialGradient id="radFieldGlow" cx="50%" cy="56%" r="42%">
                        <stop
                          offset="0%"
                          stopColor={reading.isOutOfRange ? '#64748B' : isotope.parentHex}
                          stopOpacity={reading.isOutOfRange ? 0.08 : 0.28 * reading.remainingFraction + 0.06}
                        />
                        <stop offset="100%" stopColor="#070912" stopOpacity="0" />
                      </radialGradient>
                    </defs>
                    <rect x="0" y="0" width="300" height="176" fill="url(#radFieldGlow)" />

                    {/* Inspection Dish */}
                    <ellipse cx="150" cy="112" rx="94" ry="42" fill="#0F172A" stroke="#334155" strokeWidth="1.6" />
                    <ellipse cx="150" cy="108" rx="84" ry="34" fill="#111827" stroke="#1E293B" strokeWidth="1" />

                    {/* Specimen Art */}
                    <SpecimenIllustrationSvg specimen={specimen} />

                    {/* Draggable Geiger-Müller Wand Probe */}
                    <g transform={`translate(${probePos.x * 300}, ${probePos.y * 176})`}>
                      {/* Detection radius ring */}
                      <circle
                        cx="0"
                        cy="0"
                        r="22"
                        fill={isotope.parentHex}
                        fillOpacity="0.12"
                        stroke={isotope.parentHex}
                        strokeOpacity="0.7"
                        strokeDasharray="3 3"
                        strokeWidth="1.2"
                      />
                      {/* Wand cable */}
                      <path
                        d="M14 -14 Q45 -32 70 -24"
                        fill="none"
                        stroke="#475569"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                      />
                      {/* Geiger probe cylinder body */}
                      <rect
                        x="-12"
                        y="-16"
                        width="24"
                        height="32"
                        rx="6"
                        transform="rotate(-35)"
                        fill="#1E293B"
                        stroke="#FACC15"
                        strokeWidth="1.6"
                      />
                      {/* Mica sensor window */}
                      <circle cx="0" cy="0" r="6" fill="#0F172A" stroke="#22D3EE" strokeWidth="1.5" />
                      <circle cx="0" cy="0" r="2" fill="#FACC15" />
                    </g>

                    <text x="10" y="166" fill="#64748B" fontSize="9" fontFamily="monospace">
                      Sisa {isotope.symbolDisplay}: {reading.remainingPercent}% · {isotope.daughterDisplay}: {reading.daughterPercent}%
                    </text>
                  </svg>
                </div>

                {/* Analog & Digital CPM Meter */}
                <div className="sm:col-span-4 p-2.5 rounded-lg bg-[#070912] border border-white/10 flex flex-col items-center justify-between">
                  <div className="text-[10px] font-mono uppercase tracking-wider text-[#94A3B8]">
                    Meter Geiger
                  </div>
                  <svg viewBox="0 0 140 84" className="w-full max-w-[136px] h-[82px]">
                    {/* Dial arc */}
                    <path
                      d="M 16 74 A 54 54 0 0 1 124 74"
                      fill="none"
                      stroke="#1E293B"
                      strokeWidth="10"
                      strokeLinecap="round"
                    />
                    <path
                      d="M 16 74 A 54 54 0 0 1 70 20"
                      fill="none"
                      stroke="#22D3EE"
                      strokeWidth="4"
                      strokeLinecap="round"
                    />
                    <path
                      d="M 70 20 A 54 54 0 0 1 124 74"
                      fill="none"
                      stroke="#F59E0B"
                      strokeWidth="4"
                      strokeLinecap="round"
                    />
                    {/* Animated needle */}
                    <g transform={`translate(70, 74) rotate(${needleAngleDeg})`}>
                      <line x1="0" y1="0" x2="0" y2="-48" stroke="#F43F5E" strokeWidth="2.4" strokeLinecap="round" />
                      <circle cx="0" cy="0" r="5" fill="#E2E8F0" />
                    </g>
                    <text x="16" y="82" fill="#64748B" fontSize="8" fontFamily="monospace">0</text>
                    <text x="64" y="14" fill="#64748B" fontSize="8" fontFamily="monospace">170</text>
                    <text x="108" y="82" fill="#64748B" fontSize="8" fontFamily="monospace">340</text>
                  </svg>
                  <div className="text-center">
                    <div className="text-xl font-bold font-mono tabular-nums text-[#22D3EE]">
                      {displayedCpm} <span className="text-[10px] text-[#94A3B8]">CPM</span>
                    </div>
                    <div className="text-[9.5px] font-mono text-[#64748B]">
                      Latar: ~{reading.backgroundCpm} CPM
                    </div>
                  </div>
                </div>
              </div>

              <p className="text-[11px] text-[#CBD5E1] leading-relaxed">
                {specimen.descriptionId}
              </p>
            </section>

            {/* Interactive 4-Choice "Hitung Umur Fosil" Verification Check */}
            <section className="p-3.5 rounded-xl bg-[#0D101D] border border-white/10 flex flex-col justify-start gap-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#F1F5F9]">
                  Hitung Umur Fosil ({specimen.nameId})
                </h3>
                <span className="text-[10.5px] font-mono tabular-nums text-[#22D3EE]">
                  Rasio {RADIOMETRIC_ISOTOPES[specimen.recommendedIsotope].symbolDisplay} tersisa:{' '}
                  {evaluateSpecimenWithIsotope(specimen, specimen.recommendedIsotope).remainingPercent}%
                </span>
              </div>

              <p className="text-[11px] text-[#94A3B8] leading-snug">
                Berdasarkan persentase isotop induk yang tersisa dan kurva peluruhan, pilih estimasi umur spesimen ini:
              </p>

              <div className="grid grid-cols-2 gap-2">
                {specimen.ageChoices.map((choice, idx) => {
                  const picked = selectedChoiceIdx === idx;
                  const showState = selectedChoiceIdx !== null;
                  let style =
                    'bg-[#080B14] border-white/10 hover:bg-[#12192B] hover:border-white/25 text-[#E2E8F0]';
                  if (showState && picked && choice.isCorrect) {
                    style = 'bg-[#092018] border-[#34D399] text-[#6EE7B7]';
                  } else if (showState && picked && !choice.isCorrect) {
                    style = 'bg-[#260D15] border-[#FB7185] text-[#FDA4AF]';
                  } else if (showState && choice.isCorrect) {
                    style = 'bg-[#092018]/60 border-[#34D399]/50 text-[#A7F3D0]';
                  }

                  return (
                    <button
                      key={choice.labelId}
                      type="button"
                      onClick={() => handleChooseAge(idx)}
                      className={`px-2.5 py-2 rounded-xl border text-left text-[11px] font-mono font-semibold cursor-pointer transition-colors flex items-center justify-between gap-1.5 ${style}`}
                    >
                      <span>{choice.labelId}</span>
                      {showState && picked && choice.isCorrect && (
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#34D399] shrink-0" />
                      )}
                      {showState && picked && !choice.isCorrect && (
                        <XCircle className="w-3.5 h-3.5 text-[#FB7185] shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>

              {selectedChoiceIdx !== null && (
                <div className="text-[11px] text-[#CBD5E1] pt-1 border-t border-white/10 leading-relaxed">
                  {specimen.ageChoices[selectedChoiceIdx]?.isCorrect ? (
                    <span className="text-[#6EE7B7] font-semibold">
                      Tepat!{' '}
                    </span>
                  ) : (
                    <span className="text-[#FDA4AF] font-semibold">
                      Belum tepat —{' '}
                    </span>
                  )}
                  Umur terukur <strong>{specimen.nameId}</strong> adalah{' '}
                  <strong className="font-mono text-[#38BDF8]">{specimen.trueAgeLabelId}</strong>{' '}
                  menggunakan metode <strong>{RADIOMETRIC_ISOTOPES[specimen.recommendedIsotope].nameId}</strong>.
                </div>
              )}
            </section>
          </div>

          {/* RIGHT: 3D 100-Atom Half-Life Cluster + Controls + Exponential Decay Curve */}
          <div className="lg:col-span-6 flex flex-col gap-3 min-w-0">
            {/* 3D 100-Atom Decay Cluster */}
            <div className="relative h-[285px] sm:h-[310px] rounded-xl overflow-hidden bg-[#07080F] border border-white/10">
              {webglLost ? (
                <div className="w-full h-full flex items-center justify-center p-4 text-center text-xs text-[#94A3B8]">
                  Konteks 3D WebGL terputus. Tutup dan buka kembali panel untuk memulihkan tampilan 3D.
                </div>
              ) : (
                <Canvas
                  camera={{ position: [0, 0.7, 3.8], fov: 40 }}
                  dpr={[1, 2]}
                  gl={{ antialias: true, powerPreference: 'high-performance' }}
                  onCreated={({ gl }) => {
                    const isSoft = detectSoftwareWebGL(gl);
                    gl.setPixelRatio(isSoft ? 1 : Math.min(window.devicePixelRatio, 2));
                    gl.toneMapping = THREE.ACESFilmicToneMapping;
                    gl.toneMappingExposure = 1.1;
                    gl.outputColorSpace = THREE.SRGBColorSpace;
                    gl.domElement.addEventListener('webglcontextlost', (e) => {
                      e.preventDefault();
                      setWebglLost(true);
                    });
                  }}
                >
                  <color attach="background" args={['#07080F']} />
                  <StudioEnvironment />
                  <hemisphereLight args={['#BAE6FD', '#0F172A', 0.85]} />
                  <directionalLight position={[4, 6, 4]} intensity={1.6} color="#FFF7ED" />
                  <directionalLight position={[-4, 2, -3]} intensity={0.85} color="#22D3EE" />
                  <IsotopeCluster3DScene
                    decayThresholds={decayThresholds}
                    elapsedHalfLives={elapsedHalfLives}
                    parentHex={isotope.parentHex}
                    daughterHex={isotope.daughterHex}
                  />
                  <OrbitControls
                    enablePan={false}
                    minDistance={2.4}
                    maxDistance={6.2}
                    maxPolarAngle={Math.PI * 0.56}
                    target={[0, 0.15, 0]}
                  />
                </Canvas>
              )}

              {/* Solid Non-Blurred Legend HUD */}
              <div className="absolute top-2.5 left-2.5 px-2.5 py-1.5 rounded-lg bg-[#0B0F1C]/95 border border-white/10 text-[11px] font-mono tabular-nums flex items-center gap-3 pointer-events-none">
                <span className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: isotope.parentHex }} />
                  {isotope.symbolDisplay}: <strong>{remainingAtomsCount}</strong>
                </span>
                <span aria-hidden="true" className="text-white/25">·</span>
                <span className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: isotope.daughterHex }} />
                  {isotope.daughterDisplay}: <strong>{100 - remainingAtomsCount}</strong>
                </span>
              </div>

              <div className="absolute bottom-2.5 right-2.5 px-2 py-1 rounded bg-[#0B0F1C]/90 border border-white/10 text-[10px] font-mono tabular-nums text-[#CBD5E1] pointer-events-none">
                t = {elapsedHalfLives.toFixed(2)} t½ ({formatRadiometricYears(elapsedHalfLives * isotope.halfLifeYears)})
              </div>
            </div>

            {/* Half-Life Controls Bar */}
            <section className="p-3 rounded-xl bg-[#0D101D] border border-white/10 space-y-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleAdvanceHalfLife}
                  disabled={elapsedHalfLives >= 6}
                  className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${
                    elapsedHalfLives >= 6
                      ? 'bg-white/5 text-[#64748B] border border-white/10 cursor-not-allowed'
                      : 'bg-[#22D3EE] hover:bg-[#67E8F9] text-[#050811] cursor-pointer'
                  }`}
                >
                  <FastForward className="w-3.5 h-3.5" />
                  <span>Maju 1 Waktu Paruh (+1 t½)</span>
                </button>
                <button
                  type="button"
                  onClick={handleSyncClusterToSpecimen}
                  className="py-2 px-3 rounded-xl bg-[#132236] hover:bg-[#1B314D] border border-[#38BDF8]/35 text-[#7DD3FC] text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
                  title="Sinkronkan klaster 3D ke rasio spesimen aktif"
                >
                  <Atom className="w-3.5 h-3.5" />
                  <span>Cocokkan Spesimen</span>
                </button>
                <button
                  type="button"
                  onClick={handleResetDecay}
                  className="py-2 px-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-[#CBD5E1] text-xs font-semibold flex items-center gap-1 cursor-pointer transition-colors"
                  title="Reset 100 atom ke t = 0"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-[#94A3B8]">
                  <label htmlFor="halflife-slider">Waktu Kontinu (t / t½)</label>
                  <span className="text-[#E2E8F0]">
                    {elapsedHalfLives.toFixed(2)} t½ · Sisa {remainingAtomsCount}%
                  </span>
                </div>
                <input
                  id="halflife-slider"
                  type="range"
                  min={0}
                  max={6}
                  step={0.05}
                  value={elapsedHalfLives}
                  onChange={(e) => setElapsedHalfLives(Number(e.target.value))}
                  className="w-full accent-[#22D3EE] cursor-pointer"
                />
              </div>
            </section>

            {/* Live Exponential Decay Curve N(t) = N0 * (1/2)^(t/t1/2) */}
            <section className="p-3 rounded-xl bg-[#0D101D] border border-white/10 space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="font-bold text-[#F1F5F9]">
                  Kurva Peluruhan Eksponensial: N(t) = N₀ · (½)^(t / t½)
                </span>
                <span className="font-mono tabular-nums text-[#22D3EE]">
                  Teori: {(computeRemainingFraction(elapsedHalfLives) * 100).toFixed(1)}%
                </span>
              </div>

              <svg
                viewBox={`0 0 ${curveW} ${curveH}`}
                className="w-full h-[145px] rounded-lg bg-[#070912] border border-white/10"
                role="img"
                aria-label="Kurva Peluruhan Eksponensial Waktu Paruh"
              >
                {/* Horizontal % gridlines */}
                {[0, 25, 50, 75, 100].map((pct) => {
                  const y = pctToY(pct);
                  return (
                    <g key={pct}>
                      <line x1={padL} y1={y} x2={padL + plotW} y2={y} stroke="#1E293B" strokeWidth="1" />
                      <text x={padL - 5} y={y + 3} textAnchor="end" fill="#94A3B8" fontSize="8.5" fontFamily="monospace">
                        {pct}%
                      </text>
                    </g>
                  );
                })}
                {/* Vertical half-life gridlines */}
                {[0, 1, 2, 3, 4, 5, 6].map((hl) => {
                  const x = hlToX(hl);
                  return (
                    <g key={hl}>
                      <line x1={x} y1={padT} x2={x} y2={padT + plotH} stroke="#1E293B" strokeWidth="1" />
                      <text x={x} y={curveH - 8} textAnchor="middle" fill="#94A3B8" fontSize="8.5" fontFamily="monospace">
                        {hl} t½
                      </text>
                    </g>
                  );
                })}

                {/* Theoretical exponential curve */}
                <polyline
                  fill="none"
                  stroke={isotope.parentHex}
                  strokeWidth="2.2"
                  points={theoreticalCurvePts}
                />

                {/* Specimen reference marker if within 0..6 t1/2 */}
                {!reading.isOutOfRange && reading.elapsedHalfLives <= 6 && (
                  <g>
                    <line
                      x1={hlToX(reading.elapsedHalfLives)}
                      y1={padT}
                      x2={hlToX(reading.elapsedHalfLives)}
                      y2={padT + plotH}
                      stroke="#F59E0B"
                      strokeDasharray="3 3"
                      strokeWidth="1.2"
                    />
                    <circle
                      cx={hlToX(reading.elapsedHalfLives)}
                      cy={pctToY(reading.remainingPercent)}
                      r="4"
                      fill="#F59E0B"
                      stroke="#FFFFFF"
                      strokeWidth="1.2"
                    />
                  </g>
                )}

                {/* Current empirical 100-atom cluster dot */}
                <circle
                  cx={hlToX(elapsedHalfLives)}
                  cy={pctToY(remainingAtomsCount)}
                  r="5"
                  fill="#FFFFFF"
                  stroke={isotope.parentHex}
                  strokeWidth="2.2"
                />
              </svg>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
};
