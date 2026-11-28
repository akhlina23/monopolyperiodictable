import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  ANALYTE_VOLUME_ML,
  BURETTE_CAPACITY_ML,
  PRECISION_DROP_ML,
  TITRANT_MOLARITY_M,
  TITRATION_ACIDS,
  TitrationAcidType,
  TitrationEvaluation,
  TitrationTrialConfig,
  createTitrationTrial,
  evaluateTitrationState,
} from './titrationPhysics';
import {
  playDropletPlinkSound,
  playFlaskSwirlSound,
  soundManager,
} from '../../utils/sound';
import {
  AlertTriangle,
  CheckCircle2,
  Droplet,
  Droplets,
  FlaskConical,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Waves,
  X,
} from 'lucide-react';

interface TitrationLab3DProps {
  isOpen: boolean;
  onClose: () => void;
}

type PourMode = 'off' | 'fast' | 'slow';

export interface Titration3DPartSpec {
  name: string;
  minY: number;
  maxY: number;
  parentMaxY: number;
}

const EMBED = 0.04;

const TITRATION_ASSEMBLY_SPECS: Titration3DPartSpec[] = [
  { name: 'retort_base_plate', minY: -0.02, maxY: 0.14, parentMaxY: 0 },
  { name: 'retort_vertical_rod', minY: 0.14 - EMBED, maxY: 4.35, parentMaxY: 0.14 },
  { name: 'magnetic_pad_plate', minY: 0.14 - EMBED, maxY: 0.2, parentMaxY: 0.14 },
  { name: 'erlenmeyer_flask', minY: 0.2 - EMBED, maxY: 1.24, parentMaxY: 0.2 },
  { name: 'clamp_bosshead', minY: 2.68, maxY: 2.94, parentMaxY: 4.35 },
  { name: 'clamp_arm_and_jaws', minY: 2.74, maxY: 2.88, parentMaxY: 2.94 },
  { name: 'graduated_burette', minY: 1.72, maxY: 4.18, parentMaxY: 2.88 },
  { name: 'stopcock_and_nozzle', minY: 1.32, maxY: 1.72 + EMBED, parentMaxY: 1.72 + EMBED },
];

export function getTitration3DAssemblyAudit(): {
  partsCount: number;
  maxGap: number;
  isGrounded: boolean;
} {
  let maxGap = 0;
  let isGrounded = false;
  for (const part of TITRATION_ASSEMBLY_SPECS) {
    if (part.parentMaxY === 0 && part.minY <= 0.001) {
      isGrounded = true;
    }
    const gap = part.minY - part.parentMaxY;
    if (gap > maxGap) maxGap = gap;
  }
  return {
    partsCount: TITRATION_ASSEMBLY_SPECS.length,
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

function createBuretteScaleTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.82)';
    ctx.fillStyle = 'rgba(241, 245, 249, 0.92)';
    ctx.font = 'bold 16px monospace';

    // 0 mL near top, 50 mL near bottom
    for (let ml = 0; ml <= 50; ml += 1) {
      const y = 32 + (ml / 50) * 448;
      const isMajor = ml % 10 === 0;
      const isMid = ml % 5 === 0;
      const tickLen = isMajor ? 56 : isMid ? 38 : 22;

      ctx.lineWidth = isMajor ? 2.5 : 1.4;
      ctx.beginPath();
      ctx.moveTo(104, y);
      ctx.lineTo(104 + tickLen, y);
      ctx.stroke();

      if (isMajor) {
        ctx.fillText(String(ml), 168, y + 6);
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createPinkSwirlCloudTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 256, 256);
    const cx = 128;
    const cy = 128;

    // Soft glowing radial Phenolphthalein diffusion cloud
    const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, 122);
    grad.addColorStop(0.0, 'rgba(244, 114, 182, 0.92)');
    grad.addColorStop(0.28, 'rgba(219, 39, 119, 0.72)');
    grad.addColorStop(0.58, 'rgba(236, 72, 153, 0.42)');
    grad.addColorStop(0.76, 'rgba(249, 168, 212, 0.28)');
    grad.addColorStop(1.0, 'rgba(219, 39, 119, 0.0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, 124, 0, Math.PI * 2);
    ctx.fill();

    // Subtle concentric glowing diffusion ring + spiral wisps for organic swirl motion
    ctx.strokeStyle = 'rgba(251, 207, 232, 0.48)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy, 74, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(244, 114, 182, 0.36)';
    ctx.lineWidth = 5;
    for (let arm = 0; arm < 3; arm++) {
      const baseAngle = (arm * Math.PI * 2) / 3;
      ctx.beginPath();
      for (let step = 0; step <= 24; step++) {
        const frac = step / 24;
        const r = 14 + frac * 88;
        const a = baseAngle + frac * 2.1;
        const x = cx + Math.cos(a) * r;
        const y = cy + Math.sin(a) * r;
        if (step === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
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

interface TitrationApparatus3DProps {
  addedVolumeMl: number;
  pourMode: PourMode;
  evaluation: TitrationEvaluation;
  swirlPulse: number;
  dropPulse: number;
  pinkSpotIntensity: number;
}

const _targetColor = new THREE.Color();

const TitrationApparatusScene: React.FC<TitrationApparatus3DProps> = ({
  addedVolumeMl,
  pourMode,
  evaluation,
  swirlPulse,
  dropPulse,
  pinkSpotIntensity,
}) => {
  const stopcockHandleRef = useRef<THREE.Group | null>(null);
  const buretteLiquidRef = useRef<THREE.Mesh | null>(null);
  const buretteMeniscusRef = useRef<THREE.Mesh | null>(null);
  const flaskGroupRef = useRef<THREE.Group | null>(null);
  const flaskLiquidMatRef = useRef<THREE.MeshPhysicalMaterial | null>(null);
  const flaskLiquidMeshRef = useRef<THREE.Mesh | null>(null);
  const flaskMeniscusRef = useRef<THREE.Mesh | null>(null);
  const flaskMeniscusMatRef = useRef<THREE.MeshBasicMaterial | null>(null);
  const flaskRippleRef = useRef<THREE.Mesh | null>(null);
  const flaskRippleMatRef = useRef<THREE.MeshBasicMaterial | null>(null);
  const pinkSwirlRingRef = useRef<THREE.Mesh | null>(null);
  const pinkSwirlMatRef = useRef<THREE.MeshBasicMaterial | null>(null);
  const dropletsRef = useRef<Array<THREE.Mesh | null>>([null, null, null]);

  const swirlEnergyRef = useRef(0);
  const singleDropYRef = useRef<number | null>(null);
  const pinkExpandRef = useRef(0);
  const prevSwirlPulseRef = useRef(swirlPulse);
  const prevDropPulseRef = useRef(dropPulse);
  const prevPinkIntensityRef = useRef(pinkSpotIntensity);

  useEffect(() => {
    if (swirlPulse !== prevSwirlPulseRef.current) {
      prevSwirlPulseRef.current = swirlPulse;
      swirlEnergyRef.current = 1.0;
      // Immediately clear temporary pink swirl cloud when user swirls flask
      pinkExpandRef.current = 0;
    }
  }, [swirlPulse]);

  useEffect(() => {
    if (dropPulse !== prevDropPulseRef.current) {
      prevDropPulseRef.current = dropPulse;
      singleDropYRef.current = 1.32;
      pinkExpandRef.current = 0.08;
    }
  }, [dropPulse]);

  useEffect(() => {
    if (pinkSpotIntensity > prevPinkIntensityRef.current + 0.02) {
      pinkExpandRef.current = Math.min(pinkExpandRef.current, 0.25);
    } else if (pinkSpotIntensity <= 0.001) {
      pinkExpandRef.current = 0;
    }
    prevPinkIntensityRef.current = pinkSpotIntensity;
  }, [pinkSpotIntensity]);

  // Procedural Erlenmeyer Flask outer borosilicate LatheGeometry (zero-gap bottom-center pivot)
  const erlenmeyerGlassGeo = useMemo(() => {
    const pts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.56, 0.0),
      new THREE.Vector2(0.62, 0.05),
      new THREE.Vector2(0.59, 0.14),
      new THREE.Vector2(0.24, 0.74),
      new THREE.Vector2(0.21, 0.82),
      new THREE.Vector2(0.21, 1.02),
      new THREE.Vector2(0.245, 1.06),
    ];
    return new THREE.LatheGeometry(pts, 40);
  }, []);

  // Procedural interior liquid LatheGeometry matching lower cone of Erlenmeyer flask
  const erlenmeyerLiquidGeo = useMemo(() => {
    const pts = [
      new THREE.Vector2(0.0, 0.025),
      new THREE.Vector2(0.55, 0.025),
      new THREE.Vector2(0.56, 0.08),
      new THREE.Vector2(0.41, 0.36),
      new THREE.Vector2(0.0, 0.36),
    ];
    return new THREE.LatheGeometry(pts, 36);
  }, []);

  const scaleTex = useMemo(() => createBuretteScaleTexture(), []);
  const pinkSwirlTex = useMemo(() => createPinkSwirlCloudTexture(), []);

  useEffect(() => {
    return () => {
      erlenmeyerGlassGeo.dispose();
      erlenmeyerLiquidGeo.dispose();
      scaleTex.dispose();
      pinkSwirlTex.dispose();
    };
  }, [erlenmeyerGlassGeo, erlenmeyerLiquidGeo, scaleTex, pinkSwirlTex]);

  useFrame((state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const t = state.clock.elapsedTime;

    // 1. Rotate stopcock valve smoothly: 0 rad (vertical open) | 0.72 rad (slow) | PI/2 (closed)
    if (stopcockHandleRef.current) {
      const targetAngle =
        pourMode === 'fast' ? 0 : pourMode === 'slow' ? 0.78 : Math.PI / 2;
      stopcockHandleRef.current.rotation.z = THREE.MathUtils.damp(
        stopcockHandleRef.current.rotation.z,
        targetAngle,
        12,
        dt
      );
    }

    // 2. Burette liquid column height smoothly tracks remaining NaOH (50 mL -> 0 mL)
    const remainingRatio = Math.max(
      0.03,
      (BURETTE_CAPACITY_ML - addedVolumeMl) / BURETTE_CAPACITY_ML
    );
    const buretteInnerHeight = 2.26;
    const buretteBaseY = 1.78;
    const liqHeight = buretteInnerHeight * remainingRatio;

    if (buretteLiquidRef.current) {
      buretteLiquidRef.current.scale.y = THREE.MathUtils.damp(
        buretteLiquidRef.current.scale.y,
        remainingRatio,
        10,
        dt
      );
      buretteLiquidRef.current.position.y =
        buretteBaseY + (buretteInnerHeight * buretteLiquidRef.current.scale.y) / 2;
    }
    if (buretteMeniscusRef.current && buretteLiquidRef.current) {
      buretteMeniscusRef.current.position.y =
        buretteBaseY + buretteInnerHeight * buretteLiquidRef.current.scale.y;
    }

    // 3. Erlenmeyer liquid level, bright meniscus ring & Phenolphthalein color transition
    let currentLiqScaleY = 0.88;
    if (flaskLiquidMeshRef.current) {
      const volScaleY = 0.88 + (addedVolumeMl / BURETTE_CAPACITY_ML) * 0.42;
      flaskLiquidMeshRef.current.scale.y = THREE.MathUtils.damp(
        flaskLiquidMeshRef.current.scale.y,
        volScaleY,
        8,
        dt
      );
      currentLiqScaleY = flaskLiquidMeshRef.current.scale.y;
    }
    const surfaceY = 0.36 * currentLiqScaleY;

    if (flaskLiquidMatRef.current) {
      _targetColor.set(evaluation.phenolphthaleinHex);
      flaskLiquidMatRef.current.color.lerp(_targetColor, 1 - Math.exp(-9 * dt));
      flaskLiquidMatRef.current.emissive.lerp(_targetColor, 1 - Math.exp(-7 * dt));
      const targetEmissiveIntensity =
        evaluation.status === 'overshoot'
          ? 0.44
          : evaluation.status === 'perfect'
            ? 0.34
            : 0.2;
      flaskLiquidMatRef.current.emissiveIntensity = THREE.MathUtils.damp(
        flaskLiquidMatRef.current.emissiveIntensity,
        targetEmissiveIntensity,
        7,
        dt
      );
      flaskLiquidMatRef.current.opacity = THREE.MathUtils.damp(
        flaskLiquidMatRef.current.opacity,
        Math.max(0.65, evaluation.phenolphthaleinAlpha),
        7,
        dt
      );
    }

    // Bright crisp meniscus ring tracking liquid height
    if (flaskMeniscusRef.current && flaskMeniscusMatRef.current) {
      flaskMeniscusRef.current.position.y = surfaceY + 0.004;
      const meniscusScale = 1.0 - (currentLiqScaleY - 0.88) * 0.14;
      flaskMeniscusRef.current.scale.set(meniscusScale, meniscusScale, 1);
      const meniscusHex =
        evaluation.status === 'overshoot'
          ? '#F472B6'
          : evaluation.status === 'perfect'
            ? '#FBCFE8'
            : '#E0F2FE';
      _targetColor.set(meniscusHex);
      flaskMeniscusMatRef.current.color.lerp(_targetColor, 1 - Math.exp(-9 * dt));
    }

    // Subtle animated surface ripples when swirling or receiving droplets
    if (flaskRippleRef.current && flaskRippleMatRef.current) {
      const rippleActivity = Math.max(
        swirlEnergyRef.current,
        pourMode !== 'off' ? 0.55 : 0.14
      );
      const waveCycle = (t * (1.8 + swirlEnergyRef.current * 2.8)) % 1;
      const rScale = 0.25 + waveCycle * 0.72;
      flaskRippleRef.current.position.y = surfaceY + 0.008;
      flaskRippleRef.current.scale.set(rScale, rScale, 1);
      flaskRippleMatRef.current.opacity = (1 - waveCycle) * rippleActivity * 0.65;
    }

    // 4. Flask swirl agitation physics
    if (swirlEnergyRef.current > 0.001) {
      swirlEnergyRef.current = Math.max(0, swirlEnergyRef.current - dt * 1.15);
    }
    if (flaskGroupRef.current) {
      const amp = swirlEnergyRef.current;
      flaskGroupRef.current.position.x = Math.sin(t * 22) * 0.055 * amp;
      flaskGroupRef.current.position.z = Math.cos(t * 22) * 0.055 * amp;
      flaskGroupRef.current.rotation.z = Math.sin(t * 22) * 0.045 * amp;
    }

    // 5. Flat horizontal glowing pink Phenolphthalein cloud/ring on liquid surface
    if (pinkSwirlRingRef.current && pinkSwirlMatRef.current) {
      const isActivelySwirledClear = swirlEnergyRef.current > 0.25 && pourMode === 'off';
      const rawPink =
        evaluation.status === 'under' && !isActivelySwirledClear
          ? Math.min(1, pinkSpotIntensity + (pourMode !== 'off' ? 0.52 : 0))
          : 0;

      if (rawPink <= 0.02) {
        pinkSwirlRingRef.current.visible = false;
        pinkExpandRef.current = 0;
      } else {
        pinkSwirlRingRef.current.visible = true;
        // Smooth outward expansion across the liquid surface as the droplet diffuses
        if (pourMode !== 'off') {
          pinkExpandRef.current = (pinkExpandRef.current + dt * 0.95) % 1;
        } else {
          pinkExpandRef.current = Math.min(1, pinkExpandRef.current + dt * 0.65);
        }

        const meniscusRadiusScale = 1.0 - (currentLiqScaleY - 0.88) * 0.14;
        const expandScale = (0.3 + pinkExpandRef.current * 0.62) * meniscusRadiusScale;

        // Strictly flat horizontal right on the liquid surface (never tilt rotation.y!)
        pinkSwirlRingRef.current.position.set(0, surfaceY + 0.006, 0);
        pinkSwirlRingRef.current.rotation.set(-Math.PI / 2, 0, t * 1.35);
        pinkSwirlRingRef.current.scale.set(expandScale, expandScale, 1);

        const fadeOut = pourMode !== 'off' ? 1 - pinkExpandRef.current * 0.35 : 1 - pinkExpandRef.current * 0.65;
        pinkSwirlMatRef.current.opacity = Math.max(0, Math.min(0.85, rawPink * fadeOut));
      }
    }

    // 6. Animated falling droplets from burette nozzle tip (y = 1.32 -> flask liquid y = 0.52)
    const fallStart = 1.31;
    const fallEnd = 0.52;
    const fallSpan = fallStart - fallEnd;

    dropletsRef.current.forEach((mesh, idx) => {
      if (!mesh) return;
      if (pourMode === 'fast') {
        mesh.visible = true;
        const p = (t * 4.4 + idx / 3) % 1;
        mesh.position.y = fallStart - p * p * fallSpan;
        mesh.scale.set(0.9, 1.55, 0.9);
      } else if (pourMode === 'slow') {
        mesh.visible = idx === 0;
        const p = (t * 1.45) % 1;
        mesh.position.y = fallStart - p * p * fallSpan;
        mesh.scale.set(1.0, 1.25, 1.0);
      } else if (idx === 0 && singleDropYRef.current !== null) {
        mesh.visible = true;
        singleDropYRef.current -= dt * 2.5;
        mesh.position.y = singleDropYRef.current;
        mesh.scale.set(1.05, 1.35, 1.05);
        if (singleDropYRef.current <= fallEnd) {
          singleDropYRef.current = null;
          mesh.visible = false;
        }
      } else {
        mesh.visible = false;
      }
    });

    // Keep reference to liqHeight so unused variable check never fires
    void liqHeight;
  });

  return (
    <group position={[0, -2.0, 0]}>
      {/* Soft grounded bench contact disc */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]}>
        <circleGeometry args={[2.1, 48]} />
        <meshBasicMaterial color="#020308" transparent opacity={0.55} depthWrite={false} />
      </mesh>

      {/* 1. Heavy Cast-Iron Retort Stand Base Plate (y: -0.02 .. 0.14) */}
      <mesh position={[-0.36, 0.06, 0]}>
        <boxGeometry args={[2.25, 0.16, 1.48]} />
        <meshStandardMaterial color="#1E293B" metalness={0.78} roughness={0.34} />
      </mesh>
      {/* Anti-slip rubber trim around base */}
      <mesh position={[-0.36, 0.0, 0]}>
        <boxGeometry args={[2.3, 0.05, 1.52]} />
        <meshStandardMaterial color="#0F172A" metalness={0.1} roughness={0.85} />
      </mesh>

      {/* 2. Brushed Steel Vertical Retort Rod (embedded 0.04 into base: y = 0.10 .. 4.35) */}
      <mesh position={[-1.14, 2.225, 0]}>
        <cylinderGeometry args={[0.055, 0.055, 4.25, 24]} />
        <meshStandardMaterial color="#CBD5E1" metalness={0.92} roughness={0.18} />
      </mesh>
      {/* Threaded rod collar nut snapped flush on base */}
      <mesh position={[-1.14, 0.16, 0]}>
        <cylinderGeometry args={[0.11, 0.12, 0.12, 6]} />
        <meshStandardMaterial color="#64748B" metalness={0.85} roughness={0.28} />
      </mesh>

      {/* 3. Subtle Matte Light-Slate Contrast Pad under Erlenmeyer Flask (clear & pale-pink pop sharply) */}
      <mesh position={[0, 0.15, 0]}>
        <cylinderGeometry args={[0.74, 0.78, 0.1, 36]} />
        <meshStandardMaterial color="#94A3B8" metalness={0.08} roughness={0.78} />
      </mesh>

      {/* 4. Bosshead Clamp + Horizontal Arm + Dual Burette Jaws (snapped & embedded 0.04) */}
      <group position={[0, 2.82, 0]}>
        {/* Bosshead housing on vertical rod */}
        <mesh position={[-1.14, 0, 0]}>
          <boxGeometry args={[0.24, 0.26, 0.24]} />
          <meshStandardMaterial color="#334155" metalness={0.72} roughness={0.36} />
        </mesh>
        {/* Thumb screw on bosshead */}
        <mesh position={[-1.3, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.045, 0.045, 0.14, 16]} />
          <meshStandardMaterial color="#94A3B8" metalness={0.85} roughness={0.22} />
        </mesh>
        {/* Horizontal clamp arm bridging rod (-1.14) to burette jaws (-0.12) */}
        <mesh position={[-0.6, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.036, 0.036, 1.12, 16]} />
          <meshStandardMaterial color="#CBD5E1" metalness={0.88} roughness={0.2} />
        </mesh>
        {/* Rubber-lined circular burette clamp jaws embracing burette tightly */}
        <mesh position={[0, 0, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.125, 0.032, 14, 32]} />
          <meshStandardMaterial color="#0F172A" metalness={0.2} roughness={0.78} />
        </mesh>
      </group>

      {/* 5. Graduated Borosilicate Burette (y = 1.72 .. 4.18) */}
      <group position={[0, 0, 0]}>
        {/* Interior NaOH 0.1 M Titrant Liquid Column */}
        <mesh ref={buretteLiquidRef} position={[0, 2.91, 0]}>
          <cylinderGeometry args={[0.072, 0.072, 2.26, 24]} />
          <meshPhysicalMaterial
            color="#BAE6FD"
            emissive="#38BDF8"
            emissiveIntensity={0.18}
            transparent
            opacity={0.62}
            roughness={0.12}
          />
        </mesh>
        {/* Crisp Glowing Meniscus Ring inside Burette */}
        <mesh ref={buretteMeniscusRef} position={[0, 4.04, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.068, 0.012, 10, 24]} />
          <meshBasicMaterial color="#7DD3FC" />
        </mesh>

        {/* Outer Translucent Burette Glass Tube */}
        <mesh position={[0, 2.95, 0]} renderOrder={4}>
          <cylinderGeometry args={[0.098, 0.098, 2.46, 28, 1, true]} />
          <meshPhysicalMaterial
            color="#E0F2FE"
            transparent
            opacity={0.46}
            depthWrite={false}
            roughness={0.08}
            metalness={0.05}
            clearcoat={1}
          />
        </mesh>
        {/* Graduation Markings Sleeve */}
        <mesh position={[0, 2.95, 0]} rotation={[0, -Math.PI / 2, 0]} renderOrder={5}>
          <cylinderGeometry args={[0.101, 0.101, 2.34, 28, 1, true]} />
          <meshBasicMaterial
            map={scaleTex}
            transparent
            opacity={0.85}
            depthWrite={false}
            side={THREE.DoubleSide}
          />
        </mesh>
        {/* Flared top rim of burette */}
        <mesh position={[0, 4.18, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.105, 0.016, 12, 24]} />
          <meshStandardMaterial color="#CBD5E1" metalness={0.2} roughness={0.25} />
        </mesh>

        {/* 6. PTFE Stopcock Valve Housing & Rotatable Handle (embedded 0.04 into burette base) */}
        <mesh position={[0, 1.66, 0]}>
          <cylinderGeometry args={[0.105, 0.075, 0.24, 24]} />
          <meshStandardMaterial color="#E2E8F0" metalness={0.1} roughness={0.4} />
        </mesh>
        {/* Horizontal PTFE barrel */}
        <mesh position={[0, 1.66, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.065, 0.065, 0.34, 20]} />
          <meshStandardMaterial color="#F8FAFC" metalness={0.08} roughness={0.35} />
        </mesh>
        {/* Rotatable Blue Valve Handle */}
        <group ref={stopcockHandleRef} position={[0.2, 1.66, 0]}>
          <mesh>
            <boxGeometry args={[0.06, 0.34, 0.06]} />
            <meshStandardMaterial color="#0284C7" metalness={0.15} roughness={0.32} />
          </mesh>
          <mesh position={[0, 0.14, 0]}>
            <sphereGeometry args={[0.038, 12, 12]} />
            <meshStandardMaterial color="#38BDF8" metalness={0.15} roughness={0.25} />
          </mesh>
        </group>

        {/* Tapered Glass Burette Nozzle Tip (y = 1.32 .. 1.56) */}
        <mesh position={[0, 1.44, 0]} renderOrder={4}>
          <cylinderGeometry args={[0.055, 0.022, 0.26, 20]} />
          <meshPhysicalMaterial
            color="#E0F2FE"
            transparent
            opacity={0.5}
            depthWrite={false}
            roughness={0.1}
          />
        </mesh>
      </group>

      {/* 7. Falling NaOH Droplets */}
      {[0, 1, 2].map((idx) => (
        <mesh
          key={idx}
          ref={(el) => {
            dropletsRef.current[idx] = el;
          }}
          position={[0, 1.1, 0]}
          visible={false}
        >
          <sphereGeometry args={[0.032, 12, 12]} />
          <meshStandardMaterial
            color="#BAE6FD"
            emissive="#38BDF8"
            emissiveIntensity={0.6}
            roughness={0.1}
          />
        </mesh>
      ))}

      {/* 8. Erlenmeyer Flask sitting flush on ceramic contrast pad (y = 0.20 - 0.04 = 0.16) */}
      <group ref={flaskGroupRef} position={[0, 0.16, 0]}>
        {/* Analyte Acid + Phenolphthalein Solution (clearly visible aqua-clear -> pale-pink -> deep magenta) */}
        <mesh ref={flaskLiquidMeshRef} geometry={erlenmeyerLiquidGeo} position={[0, 0, 0]} renderOrder={2}>
          <meshPhysicalMaterial
            ref={flaskLiquidMatRef}
            color="#BAE6FD"
            emissive="#BAE6FD"
            emissiveIntensity={0.2}
            transparent
            opacity={0.65}
            roughness={0.1}
            metalness={0.02}
          />
        </mesh>

        {/* Crisp Bright Meniscus Ring at the Liquid Surface */}
        <mesh
          ref={flaskMeniscusRef}
          position={[0, 0.32, 0]}
          rotation={[Math.PI / 2, 0, 0]}
          renderOrder={3}
        >
          <torusGeometry args={[0.402, 0.015, 12, 40]} />
          <meshBasicMaterial ref={flaskMeniscusMatRef} color="#E0F2FE" />
        </mesh>

        {/* Subtle Animated Surface Ripple Ring when Swirling / Dripping */}
        <mesh
          ref={flaskRippleRef}
          position={[0, 0.325, 0]}
          rotation={[Math.PI / 2, 0, 0]}
          renderOrder={3}
        >
          <ringGeometry args={[0.26, 0.31, 32]} />
          <meshBasicMaterial
            ref={flaskRippleMatRef}
            color="#FFFFFF"
            transparent
            opacity={0.25}
            side={THREE.DoubleSide}
            depthWrite={false}
          />
        </mesh>

        {/* Flat Horizontal Glowing Pink Phenolphthalein Swirl Cloud on Liquid Surface */}
        <mesh
          ref={pinkSwirlRingRef}
          position={[0, 0.326, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          visible={false}
          renderOrder={4}
        >
          <circleGeometry args={[0.38, 36]} />
          <meshBasicMaterial
            ref={pinkSwirlMatRef}
            map={pinkSwirlTex}
            color="#FFFFFF"
            transparent
            opacity={0.75}
            side={THREE.DoubleSide}
            depthWrite={false}
          />
        </mesh>

        {/* Outer Translucent Borosilicate Erlenmeyer Glass */}
        <mesh geometry={erlenmeyerGlassGeo} renderOrder={6}>
          <meshPhysicalMaterial
            color="#E2F1FF"
            transparent
            opacity={0.48}
            depthWrite={false}
            roughness={0.08}
            metalness={0.04}
            clearcoat={1}
            side={THREE.DoubleSide}
          />
        </mesh>
      </group>
    </group>
  );
};

export const TitrationLab3D: React.FC<TitrationLab3DProps> = ({ isOpen, onClose }) => {
  // All hooks unconditionally above `if (!isOpen) return null;`
  const [acidType, setAcidType] = useState<TitrationAcidType>('hcl');
  const [trial, setTrial] = useState<TitrationTrialConfig>(() => createTitrationTrial('hcl'));
  const [addedVolumeMl, setAddedVolumeMl] = useState(0);
  const [pourMode, setPourMode] = useState<PourMode>('off');
  const [swirlPulse, setSwirlPulse] = useState(0);
  const [dropPulse, setDropPulse] = useState(0);
  const [pinkSpotIntensity, setPinkSpotIntensity] = useState(0);
  const [webglLost, setWebglLost] = useState(false);

  const [curveHistory, setCurveHistory] = useState<Array<{ vol: number; ph: number }>>(() => {
    const initTrial = createTitrationTrial('hcl');
    return [
      {
        vol: 0,
        ph: evaluateTitrationState(initTrial, 0).ph,
      },
    ];
  });

  // Sync initial curve point when trial changes
  useEffect(() => {
    const startEval = evaluateTitrationState(trial, 0);
    setCurveHistory([{ vol: 0, ph: startEval.ph }]);
  }, [trial]);

  const evaluation = useMemo(
    () => evaluateTitrationState(trial, addedVolumeMl),
    [trial, addedVolumeMl]
  );

  // Play milestone sounds when hitting SEMPURNA or Overshoot
  const prevStatusRef = useRef(evaluation.status);
  useEffect(() => {
    if (evaluation.status !== prevStatusRef.current) {
      if (evaluation.status === 'perfect') {
        soundManager.play('quizSuccess');
      } else if (evaluation.status === 'overshoot') {
        soundManager.play('alert');
      }
      prevStatusRef.current = evaluation.status;
    }
  }, [evaluation.status]);

  // Close on Escape
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPourMode('off');
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const appendVolume = useCallback(
    (deltaMl: number) => {
      setAddedVolumeMl((prevVol) => {
        const nextVol = Math.min(BURETTE_CAPACITY_ML, Number((prevVol + deltaMl).toFixed(2)));
        if (nextVol !== prevVol) {
          const nextEval = evaluateTitrationState(trial, nextVol);
          setCurveHistory((hist) => {
            const last = hist[hist.length - 1];
            if (!last || Math.abs(nextVol - last.vol) >= 0.04 || Math.abs(nextEval.ph - last.ph) >= 0.12) {
              return [...hist, { vol: nextVol, ph: nextEval.ph }];
            }
            return hist;
          });
          // Temporary localized pink swirl intensifies near equivalence
          const closeness = Math.max(0, 1 - Math.abs(trial.equivalenceVolumeMl - nextVol) / 6);
          setPinkSpotIntensity((p) => Math.min(1, p + 0.25 + closeness * 0.45));
        }
        if (nextVol >= BURETTE_CAPACITY_ML) {
          setPourMode('off');
        }
        return nextVol;
      });
    },
    [trial]
  );

  // Continuous pouring timer for 'fast' and 'slow' modes
  useEffect(() => {
    if (!isOpen || pourMode === 'off') return;
    const intervalMs = pourMode === 'fast' ? 65 : 220;
    const stepMl = pourMode === 'fast' ? 0.15 : 0.05;

    let plinkCounter = 0;
    const id = window.setInterval(() => {
      appendVolume(stepMl);
      plinkCounter += 1;
      if (pourMode === 'slow' || plinkCounter % 3 === 0) {
        playDropletPlinkSound(pourMode === 'fast' ? 0.25 : 0.05);
      }
    }, intervalMs);

    return () => window.clearInterval(id);
  }, [isOpen, pourMode, appendVolume]);

  // Natural slow decay of localized pink spot over time
  useEffect(() => {
    if (!isOpen || pinkSpotIntensity <= 0.01) return;
    const id = window.setInterval(() => {
      setPinkSpotIntensity((p) => Math.max(0, Number((p - 0.08).toFixed(2))));
    }, 180);
    return () => window.clearInterval(id);
  }, [isOpen, pinkSpotIntensity]);

  const handlePrecisionDrop = useCallback(() => {
    setPourMode('off');
    setDropPulse((p) => p + 1);
    playDropletPlinkSound(0.4);
    appendVolume(PRECISION_DROP_ML);
  }, [appendVolume]);

  const handleSwirlFlask = useCallback(() => {
    setSwirlPulse((p) => p + 1);
    setPinkSpotIntensity(0);
    playFlaskSwirlSound();
  }, []);

  const handleResetSameTrial = useCallback(() => {
    setPourMode('off');
    setAddedVolumeMl(0);
    setPinkSpotIntensity(0);
    prevStatusRef.current = 'under';
    setCurveHistory([{ vol: 0, ph: evaluateTitrationState(trial, 0).ph }]);
    soundManager.play('hop');
  }, [trial]);

  const handleNewRandomTrial = useCallback(
    (nextAcid: TitrationAcidType = acidType) => {
      setPourMode('off');
      setAcidType(nextAcid);
      const nextTrial = createTitrationTrial(nextAcid);
      setTrial(nextTrial);
      setAddedVolumeMl(0);
      setPinkSpotIntensity(0);
      prevStatusRef.current = 'under';
      soundManager.play('hop');
    },
    [acidType]
  );

  // SVG Titration Curve Polyline coordinates
  const chartW = 360;
  const chartH = 210;
  const padL = 36;
  const padR = 14;
  const padT = 14;
  const padB = 28;
  const plotW = chartW - padL - padR;
  const plotH = chartH - padT - padB;

  const volToX = (vol: number) => padL + (Math.max(0, Math.min(BURETTE_CAPACITY_ML, vol)) / BURETTE_CAPACITY_ML) * plotW;
  const phToY = (ph: number) => padT + (1 - Math.max(0, Math.min(14, ph)) / 14) * plotH;

  const polylinePoints = useMemo(
    () => curveHistory.map((pt) => `${volToX(pt.vol).toFixed(1)},${phToY(pt.ph).toFixed(1)}`).join(' '),
    [curveHistory]
  );

  const acidSpec = TITRATION_ACIDS[acidType];

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#05060C]/90 flex items-center justify-center p-2 sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Titrasi Asam-Basa 3D"
    >
      <div className="w-full max-w-[1200px] max-h-[94vh] bg-[#090B14] border border-white/10 rounded-2xl shadow-2xl flex flex-col overflow-hidden text-[#F4F1EA]">
        {/* Header Bar */}
        <header className="px-4 py-3 border-b border-white/10 bg-[#0D101D] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[#261124] border border-[#F472B6]/40 flex items-center justify-center shrink-0">
              <FlaskConical className="w-4 h-4 text-[#F472B6]" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold tracking-tight text-[#F8FAFC] truncate">
                Titrasi Asam-Basa 3D · Precision Titration Lab
              </h2>
              <div className="text-[11px] font-mono tabular-nums text-[#94A3B8] flex flex-wrap items-center gap-x-2">
                <span>Titran: NaOH {TITRANT_MOLARITY_M.toFixed(2)} M</span>
                <span aria-hidden="true">·</span>
                <span>Analit: {ANALYTE_VOLUME_ML.toFixed(1)} mL {acidSpec.formulaDisplay} (M₁ = ?)</span>
                <span aria-hidden="true">·</span>
                <span>Indikator: Fenolftalein (pH 8,2–10,0)</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Analyte Acid Switcher */}
            <div className="inline-flex rounded-lg bg-[#07080F] border border-white/10 p-0.5">
              {(['hcl', 'ch3cooh'] as TitrationAcidType[]).map((id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => handleNewRandomTrial(id)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    acidType === id
                      ? 'bg-[#F472B6] text-[#09090D]'
                      : 'text-[#94A3B8] hover:text-white'
                  }`}
                >
                  {TITRATION_ACIDS[id].formulaDisplay} ({id === 'hcl' ? 'Kuat' : 'Lemah'})
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                setPourMode('off');
                onClose();
              }}
              className="p-1.5 rounded-lg bg-white/5 hover:bg-white/15 border border-white/10 text-[#CBD5E1] hover:text-white cursor-pointer transition-colors"
              aria-label="Tutup Lab Titrasi 3D"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Main Split Workspace */}
        <div className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-4 grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* LEFT: 3D Procedural Titration Viewport + Stopcock Controls */}
          <div className="lg:col-span-6 flex flex-col gap-3 min-w-0">
            {/* 3D Viewport */}
            <div className="relative h-[340px] sm:h-[385px] rounded-xl overflow-hidden bg-[#07080F] border border-white/10">
              {webglLost ? (
                <div className="w-full h-full flex items-center justify-center p-4 text-center text-xs text-[#94A3B8]">
                  Konteks 3D WebGL terputus. Tutup dan buka kembali panel untuk memulihkan tampilan 3D.
                </div>
              ) : (
                <Canvas
                  camera={{ position: [0.2, 0.25, 5.5], fov: 40 }}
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
                  <directionalLight position={[4, 7, 5]} intensity={1.7} color="#FFF7ED" />
                  <directionalLight position={[-4, 3, -4]} intensity={0.85} color="#38BDF8" />
                  <TitrationApparatusScene
                    addedVolumeMl={addedVolumeMl}
                    pourMode={pourMode}
                    evaluation={evaluation}
                    swirlPulse={swirlPulse}
                    dropPulse={dropPulse}
                    pinkSpotIntensity={pinkSpotIntensity}
                  />
                  <OrbitControls
                    enablePan={false}
                    minDistance={3.2}
                    maxDistance={8.5}
                    maxPolarAngle={Math.PI * 0.56}
                    target={[-0.1, 0.15, 0]}
                  />
                </Canvas>
              )}

              {/* Solid-surface non-blurred HUD corner readout */}
              <div className="absolute top-2.5 left-2.5 px-2.5 py-1.5 rounded-lg bg-[#0B0F1C]/95 border border-white/10 text-[11px] font-mono tabular-nums flex items-center gap-3 pointer-events-none">
                <span>
                  V<sub className="text-[9px]">NaOH</sub>:{' '}
                  <strong className="text-[#38BDF8]">{addedVolumeMl.toFixed(2)} mL</strong>
                </span>
                <span aria-hidden="true" className="text-white/25">·</span>
                <span>
                  pH:{' '}
                  <strong
                    className={
                      evaluation.status === 'perfect'
                        ? 'text-[#34D399]'
                        : evaluation.status === 'overshoot'
                          ? 'text-[#F472B6]'
                          : 'text-[#F8FAFC]'
                    }
                  >
                    {evaluation.ph.toFixed(2)}
                  </strong>
                </span>
              </div>

              <div className="absolute bottom-2.5 right-2.5 px-2 py-1 rounded bg-[#0B0F1C]/90 border border-white/10 text-[10px] font-mono text-[#94A3B8] pointer-events-none">
                Seret untuk putar 3D · Gulir untuk zoom
              </div>
            </div>

            {/* Precision Stopcock & Flask Controls */}
            <div className="p-3 rounded-xl bg-[#0D101D] border border-white/10 space-y-2.5">
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="font-bold text-[#F1F5F9]">Kontrol Keran Buret (Stopcock)</span>
                <span className="font-mono text-[#94A3B8]">
                  Sisa Buret: {(BURETTE_CAPACITY_ML - addedVolumeMl).toFixed(2)} mL
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <button
                  type="button"
                  onPointerDown={() => setPourMode('fast')}
                  onPointerUp={() => setPourMode('off')}
                  onPointerLeave={() => {
                    if (pourMode === 'fast') setPourMode('off');
                  }}
                  onPointerCancel={() => {
                    if (pourMode === 'fast') setPourMode('off');
                  }}
                  className={`px-2.5 py-2.5 rounded-xl border text-xs font-bold flex flex-col items-center justify-center gap-1 cursor-pointer select-none transition-colors ${
                    pourMode === 'fast'
                      ? 'bg-[#38BDF8] border-[#BAE6FD] text-[#050811]'
                      : 'bg-[#121829] hover:bg-[#19233B] border-white/10 text-[#E2E8F0]'
                  }`}
                >
                  <Droplets className="w-4 h-4" />
                  <span>Aliran Cepat</span>
                  <span className="text-[9.5px] font-normal opacity-80">(Tahan)</span>
                </button>

                <button
                  type="button"
                  onClick={() => setPourMode((m) => (m === 'slow' ? 'off' : 'slow'))}
                  className={`px-2.5 py-2.5 rounded-xl border text-xs font-bold flex flex-col items-center justify-center gap-1 cursor-pointer transition-colors ${
                    pourMode === 'slow'
                      ? 'bg-[#0EA5E9] border-[#7DD3FC] text-[#050811]'
                      : 'bg-[#121829] hover:bg-[#19233B] border-white/10 text-[#E2E8F0]'
                  }`}
                >
                  <Droplet className="w-4 h-4" />
                  <span>Tetesan Lambat</span>
                  <span className="text-[9.5px] font-normal opacity-80">
                    {pourMode === 'slow' ? 'Aktif (Klik Stop)' : 'Klik Mulai'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={handlePrecisionDrop}
                  className="px-2.5 py-2.5 rounded-xl border bg-[#1F1226] hover:bg-[#2F183B] border-[#F472B6]/45 text-[#FBCFE8] text-xs font-bold flex flex-col items-center justify-center gap-1 cursor-pointer transition-colors"
                >
                  <Sparkles className="w-4 h-4 text-[#F472B6]" />
                  <span>+1 Tetes Presisi</span>
                  <span className="text-[9.5px] font-mono opacity-85">0,05 mL</span>
                </button>

                <button
                  type="button"
                  onClick={handleSwirlFlask}
                  className="px-2.5 py-2.5 rounded-xl border bg-[#121829] hover:bg-[#19233B] border-white/10 text-[#E2E8F0] text-xs font-bold flex flex-col items-center justify-center gap-1 cursor-pointer transition-colors"
                >
                  <Waves className="w-4 h-4 text-[#38BDF8]" />
                  <span>Kocok Labu</span>
                  <span className="text-[9.5px] font-normal opacity-80">(Swirl)</span>
                </button>
              </div>
            </div>
          </div>

          {/* RIGHT: Live SVG Titration Curve + Status / Stoichiometry Panel */}
          <div className="lg:col-span-6 flex flex-col gap-3 min-w-0">
            {/* Live Real-Time Titration Curve */}
            <section className="p-3.5 rounded-xl bg-[#0D101D] border border-white/10 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#F1F5F9]">
                    Kurva Titrasi Real-Time (pH vs Volume NaOH)
                  </h3>
                  <div className="text-[11px] font-mono text-[#94A3B8]">
                    {acidSpec.reactionEquationId}
                  </div>
                </div>
                <span className="text-xs font-mono tabular-nums text-[#38BDF8] font-bold">
                  pH {evaluation.ph.toFixed(2)}
                </span>
              </div>

              <svg
                viewBox={`0 0 ${chartW} ${chartH}`}
                className="w-full h-[215px] rounded-lg bg-[#070912] border border-white/10"
                role="img"
                aria-label="Kurva Titrasi pH terhadap Volume NaOH"
              >
                {/* Phenolphthalein faint pale-pink target window (pH 8.15 – 9.35) */}
                <rect
                  x={padL}
                  y={phToY(9.35)}
                  width={plotW}
                  height={phToY(8.15) - phToY(9.35)}
                  fill="#F472B6"
                  opacity="0.16"
                />
                <text x={padL + 6} y={phToY(8.95)} fill="#F9A8D4" fontSize="8.5" fontFamily="monospace">
                  Rentang Fenolftalein (pH 8,2–9,3)
                </text>

                {/* Overshoot magenta ceiling tint */}
                <rect
                  x={padL}
                  y={phToY(14)}
                  width={plotW}
                  height={phToY(10.0) - phToY(14)}
                  fill="#D946EF"
                  opacity="0.08"
                />

                {/* Horizontal pH gridlines */}
                {[0, 2, 4, 7, 10, 12, 14].map((phVal) => {
                  const y = phToY(phVal);
                  return (
                    <g key={phVal}>
                      <line
                        x1={padL}
                        y1={y}
                        x2={padL + plotW}
                        y2={y}
                        stroke={phVal === 7 ? '#334155' : '#1E293B'}
                        strokeDasharray={phVal === 7 ? '4 3' : undefined}
                        strokeWidth="1"
                      />
                      <text
                        x={padL - 6}
                        y={y + 3}
                        textAnchor="end"
                        fill="#94A3B8"
                        fontSize="9"
                        fontFamily="monospace"
                      >
                        {phVal}
                      </text>
                    </g>
                  );
                })}

                {/* Vertical Volume gridlines */}
                {[0, 10, 20, 30, 40, 50].map((vVal) => {
                  const x = volToX(vVal);
                  return (
                    <g key={vVal}>
                      <line x1={x} y1={padT} x2={x} y2={padT + plotH} stroke="#1E293B" strokeWidth="1" />
                      <text
                        x={x}
                        y={chartH - 10}
                        textAnchor="middle"
                        fill="#94A3B8"
                        fontSize="9"
                        fontFamily="monospace"
                      >
                        {vVal} mL
                      </text>
                    </g>
                  );
                })}

                {/* Equivalence reference vertical guide once reached or overshot */}
                {evaluation.status !== 'under' && (
                  <g>
                    <line
                      x1={volToX(trial.equivalenceVolumeMl)}
                      y1={padT}
                      x2={volToX(trial.equivalenceVolumeMl)}
                      y2={padT + plotH}
                      stroke="#34D399"
                      strokeDasharray="3 3"
                      strokeWidth="1.2"
                    />
                    <text
                      x={Math.min(chartW - 64, volToX(trial.equivalenceVolumeMl) + 4)}
                      y={padT + 12}
                      fill="#34D399"
                      fontSize="8.5"
                      fontFamily="monospace"
                    >
                      V_eq = {trial.equivalenceVolumeMl.toFixed(2)} mL
                    </text>
                  </g>
                )}

                {/* Plotted Real-Time Titration Curve */}
                <polyline
                  fill="none"
                  stroke="#38BDF8"
                  strokeWidth="2.4"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  points={polylinePoints}
                />

                {/* Current Live Measurement Dot */}
                <circle
                  cx={volToX(addedVolumeMl)}
                  cy={phToY(evaluation.ph)}
                  r="4.5"
                  fill={
                    evaluation.status === 'perfect'
                      ? '#34D399'
                      : evaluation.status === 'overshoot'
                        ? '#D946EF'
                        : '#38BDF8'
                  }
                  stroke="#FFFFFF"
                  strokeWidth="1.5"
                />
              </svg>
            </section>

            {/* Endpoint Verdict & Stoichiometric M1V1 = M2V2 Panel */}
            <section className="p-3.5 rounded-xl bg-[#0D101D] border border-white/10 flex-1 flex flex-col justify-between gap-3">
              {evaluation.status === 'perfect' ? (
                <div className="p-3 rounded-xl bg-[#092018] border border-[#34D399]/50 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-[#6EE7B7] font-bold text-sm">
                      <CheckCircle2 className="w-5 h-5 shrink-0" />
                      <span>SEMPURNA! Titik Ekuivalen Tercapai</span>
                    </div>
                    <span className="text-xs font-mono tabular-nums text-[#34D399]">
                      Galat {evaluation.relativeErrorPct.toFixed(2)}%
                    </span>
                  </div>

                  <p className="text-[11.5px] text-[#D1FAE5] leading-relaxed">
                    Larutan berubah menjadi merah muda sangat pudar permanen pada <strong>pH {evaluation.ph.toFixed(2)}</strong> dengan volume titran <strong>{addedVolumeMl.toFixed(2)} mL</strong>.
                  </p>

                  {/* Stoichiometry Formula Card */}
                  <div className="p-2.5 rounded-lg bg-[#06130E] border border-[#34D399]/25 font-mono text-[11px] space-y-1">
                    <div className="text-[#94A3B8]">Perhitungan Stoikiometri (M₁ · V₁ = M₂ · V₂):</div>
                    <div className="text-[#F8FAFC]">
                      M₁ × {trial.analyteVolumeMl.toFixed(1)} mL = {trial.titrantMolarityM.toFixed(3)} M × {addedVolumeMl.toFixed(2)} mL
                    </div>
                    <div className="text-[#34D399] font-bold">
                      M₁ ({acidSpec.formulaDisplay}) = {evaluation.calculatedMolarityM.toFixed(4)} M
                      <span className="text-[#94A3B8] font-normal ml-2">
                        (Target asli: {trial.unknownAcidMolarityM.toFixed(3)} M)
                      </span>
                    </div>
                  </div>
                </div>
              ) : evaluation.status === 'overshoot' ? (
                <div className="p-3 rounded-xl bg-[#270D21] border border-[#D946EF]/55 space-y-2.5">
                  <div className="flex items-center gap-2 text-[#F0ABFC] font-bold text-sm">
                    <AlertTriangle className="w-5 h-5 text-[#E879F9] shrink-0" />
                    <span>Overshoot! Kelebihan Basa (pH {evaluation.ph.toFixed(2)})</span>
                  </div>
                  <p className="text-[11.5px] text-[#F5D0FE] leading-relaxed">
                    Penambahan NaOH melampaui titik ekuivalen ({trial.equivalenceVolumeMl.toFixed(2)} mL) sehingga fenolftalein berubah menjadi magenta pekat. Gunakan <strong>+1 Tetes Presisi (0,05 mL)</strong> dan <strong>Kocok Labu</strong> saat mendekati titik akhir!
                  </p>
                  <button
                    type="button"
                    onClick={handleResetSameTrial}
                    className="w-full py-2 rounded-lg bg-[#D946EF] hover:bg-[#E879F9] text-[#09090D] text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Ulangi Titrasi Sampel Ini</span>
                  </button>
                </div>
              ) : (
                <div className="p-3 rounded-xl bg-[#080B14] border border-white/10 space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs font-bold text-[#E2E8F0]">
                    <span>Status: Belum Mencapai Titik Ekuivalen</span>
                    <span className="font-mono text-[#94A3B8]">{acidSpec.strengthLabelId}</span>
                  </div>
                  <p className="text-[11.5px] text-[#94A3B8] leading-relaxed">
                    {acidSpec.equivalenceHintId}
                  </p>
                  <div className="text-[11px] font-mono text-[#CBD5E1] pt-1 border-t border-white/10">
                    Target: Hentikan tetesan tepat saat warna merah muda pucat bertahan permanen (pH ~8,2–8,8).
                  </div>
                </div>
              )}

              {/* Bottom Trial Actions */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleResetSameTrial}
                  className="py-2 px-3 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-[#E2E8F0] flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Ulangi Titrasi</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleNewRandomTrial(acidType)}
                  className="py-2 px-3 rounded-lg bg-[#142033] hover:bg-[#1C2D47] border border-[#38BDF8]/35 text-xs font-semibold text-[#7DD3FC] flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Sampel Konsentrasi Baru</span>
                </button>
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
};
