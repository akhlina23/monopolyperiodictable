import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  MatterPhaseId,
  PHASE_PRESETS,
  PHASE_SUBSTANCES,
  PhaseSubstanceId,
  PhaseSubstanceSpec,
  classifySubstancePhase,
  formatPressureAtm,
  getMeltingTempK,
  getSublimationLogP,
  getVaporizationLogP,
  kelvinToCelsius,
} from './phaseDiagramData';
import { soundManager } from '../../utils/sound';
import {
  Flame,
  Gauge,
  Snowflake,
  Sparkles,
  Thermometer,
  Wind,
  X,
} from 'lucide-react';

interface PhaseChamberLabProps {
  isOpen: boolean;
  onClose: () => void;
}

export interface PhaseChamber3DPartSpec {
  name: string;
  minY: number;
  maxY: number;
  parentMaxY: number;
}

const EMBED = 0.04;

const CHAMBER_ASSEMBLY_SPECS: PhaseChamber3DPartSpec[] = [
  { name: 'chamber_base_flange', minY: -0.02, maxY: 0.22, parentMaxY: 0 },
  { name: 'pressure_shell_cutaway', minY: 0.22 - EMBED, maxY: 2.38, parentMaxY: 0.22 },
  { name: 'front_cutaway_glass', minY: 0.22 - EMBED, maxY: 2.38, parentMaxY: 0.22 },
  { name: 'chamber_top_flange', minY: 2.38 - EMBED, maxY: 2.64, parentMaxY: 2.38 },
  { name: 'hydraulic_actuator_housing', minY: 2.64 - EMBED, maxY: 3.18, parentMaxY: 2.64 },
  { name: 'hydraulic_piston_assembly', minY: 1.05, maxY: 3.14, parentMaxY: 3.18 },
];

export function getPhaseChamber3DAssemblyAudit(): {
  partsCount: number;
  maxGap: number;
  isGrounded: boolean;
} {
  let maxGap = 0;
  let isGrounded = false;
  for (const part of CHAMBER_ASSEMBLY_SPECS) {
    if (part.parentMaxY === 0 && part.minY <= 0.001) {
      isGrounded = true;
    }
    const gap = part.minY - part.parentMaxY;
    if (gap > maxGap) maxGap = gap;
  }
  return {
    partsCount: CHAMBER_ASSEMBLY_SPECS.length,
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

const PARTICLE_COUNT = 96;
const _dummy = new THREE.Object3D();
const _pColor = new THREE.Color();

interface ChamberScene3DProps {
  substance: PhaseSubstanceSpec;
  phase: MatterPhaseId;
  pistonCompression01: number;
  tempNorm01: number;
}

const HighPressureChamberScene: React.FC<ChamberScene3DProps> = ({
  substance,
  phase,
  pistonCompression01,
  tempNorm01,
}) => {
  const pistonGroupRef = useRef<THREE.Group | null>(null);
  const particlesRef = useRef<THREE.InstancedMesh | null>(null);
  const liquidPoolRef = useRef<THREE.Mesh | null>(null);
  const meniscusRingRef = useRef<THREE.Mesh | null>(null);
  const supercriticalHazeRef = useRef<THREE.Mesh | null>(null);
  const iceChunksGroupRef = useRef<THREE.Group | null>(null);

  // Precomputed deterministic per-particle phase seeds & lattice slots (zero GC in useFrame)
  const particleSeeds = useMemo(() => {
    const list: Array<{
      lx: number;
      ly: number;
      lz: number;
      angle: number;
      rad: number;
      speed: number;
      seedA: number;
      seedB: number;
    }> = [];

    let idx = 0;
    // 4x6x4 = 96 crystal lattice positions inside chamber radius 0.68
    for (let y = 0; y < 4; y++) {
      for (let x = 0; x < 4; x++) {
        for (let z = 0; z < 6; z++) {
          if (idx >= PARTICLE_COUNT) break;
          const lx = (x - 1.5) * 0.24;
          const ly = 0.34 + y * 0.19;
          const lz = (z - 2.5) * 0.19;
          const rad = Math.hypot(lx, lz);
          const clampScale = rad > 0.64 ? 0.64 / rad : 1;
          list.push({
            lx: lx * clampScale,
            ly,
            lz: lz * clampScale,
            angle: (idx * 2.39996) % (Math.PI * 2),
            rad: 0.1 + ((idx * 37) % 100) / 160,
            speed: 0.8 + ((idx * 17) % 100) / 70,
            seedA: (idx * 1.618) % 6.28,
            seedB: (idx * 2.718) % 6.28,
          });
          idx += 1;
        }
      }
    }
    return list;
  }, []);

  const currentPistonYRef = useRef(2.05);

  useFrame((state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const t = state.clock.elapsedTime;

    // 1. Move hydraulic piston head smoothly downward with pressure
    const targetPistonY = 2.18 - pistonCompression01 * 0.96; // 2.18 (low P) -> 1.22 (extreme P)
    currentPistonYRef.current = THREE.MathUtils.damp(
      currentPistonYRef.current,
      targetPistonY,
      8,
      dt
    );
    const ceilingY = currentPistonYRef.current - 0.14;
    const floorY = 0.28;

    if (pistonGroupRef.current) {
      pistonGroupRef.current.position.y = currentPistonYRef.current;
    }

    // 2. Toggle & animate phase-specific continuum layers
    const showLiquidPool = phase === 'liquid' || phase === 'triple';
    if (liquidPoolRef.current) {
      liquidPoolRef.current.visible = showLiquidPool;
      if (showLiquidPool) {
        const poolH = phase === 'triple' ? 0.44 : Math.min(0.68, (ceilingY - floorY) * 0.52);
        liquidPoolRef.current.scale.y = THREE.MathUtils.damp(
          liquidPoolRef.current.scale.y,
          Math.max(0.25, poolH),
          8,
          dt
        );
        liquidPoolRef.current.position.y = floorY + liquidPoolRef.current.scale.y * 0.5;
      }
    }
    if (meniscusRingRef.current && liquidPoolRef.current) {
      meniscusRingRef.current.visible = showLiquidPool;
      if (showLiquidPool) {
        meniscusRingRef.current.position.y = floorY + liquidPoolRef.current.scale.y;
      }
    }

    // Triple Point coexisting ice crystals floating on liquid surface
    if (iceChunksGroupRef.current && liquidPoolRef.current) {
      iceChunksGroupRef.current.visible = phase === 'triple';
      if (phase === 'triple') {
        iceChunksGroupRef.current.position.y =
          floorY + liquidPoolRef.current.scale.y - 0.03 + Math.sin(t * 2.8) * 0.025;
        iceChunksGroupRef.current.rotation.y = t * 0.45;
      }
    }

    // Supercritical dense luminous swirling haze (zero meniscus!)
    if (supercriticalHazeRef.current) {
      supercriticalHazeRef.current.visible = phase === 'supercritical';
      if (phase === 'supercritical') {
        const span = Math.max(0.4, ceilingY - floorY);
        supercriticalHazeRef.current.scale.y = span;
        supercriticalHazeRef.current.position.y = floorY + span * 0.5;
        supercriticalHazeRef.current.rotation.y = t * 1.4;
      }
    }

    // 3. Animate 96 instanced 3D particles dynamically for exact phase
    const mesh = particlesRef.current;
    if (!mesh) return;

    const availH = Math.max(0.45, ceilingY - floorY - 0.06);
    const thermalAgitation = 0.015 + tempNorm01 * 0.035;

    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const p = particleSeeds[i];
      let px = 0;
      let py = 0.5;
      let pz = 0;
      let scale = 1.0;

      if (phase === 'solid') {
        // Tight vibrating crystal lattice resting at chamber bottom
        px = p.lx + Math.sin(t * 18 + p.seedA) * thermalAgitation;
        py = Math.min(ceilingY - 0.06, p.ly + Math.cos(t * 20 + p.seedB) * thermalAgitation);
        pz = p.lz + Math.sin(t * 16 + p.seedB) * thermalAgitation;
        scale = 1.05;
        _pColor.set(substance.solidHex);
      } else if (phase === 'liquid') {
        // Closely packed flowing particles rolling within liquid pool
        const poolTop = floorY + Math.min(0.68, availH * 0.52);
        const ang = p.angle + t * (0.9 + p.speed * 0.5);
        const r = Math.min(0.66, p.rad + Math.sin(t * 2.2 + p.seedA) * 0.08);
        px = Math.cos(ang) * r;
        pz = Math.sin(ang) * r;
        py = floorY + 0.06 + ((i / PARTICLE_COUNT) * (poolTop - floorY - 0.08)) + Math.sin(t * 3.5 + p.seedB) * 0.04;
        scale = 0.96;
        _pColor.set(substance.liquidHex);
      } else if (phase === 'gas') {
        // High-velocity particles bouncing freely across entire available chamber volume
        const speedMult = 1.6 + tempNorm01 * 2.4;
        const bounceX = Math.sin(t * p.speed * speedMult + p.seedA) * 0.68;
        const bounceZ = Math.cos(t * (p.speed * 0.9) * speedMult + p.seedB) * 0.68;
        const rad = Math.hypot(bounceX, bounceZ);
        const clampR = rad > 0.68 ? 0.68 / rad : 1;
        px = bounceX * clampR;
        pz = bounceZ * clampR;
        const yWave = Math.abs(Math.sin(t * p.speed * (speedMult * 0.65) + p.seedA));
        py = floorY + 0.06 + yWave * availH;
        scale = 0.72;
        _pColor.set(substance.gasHex);
      } else if (phase === 'triple') {
        // Coexistence: 1/3 solid cluster bottom-left, 1/3 liquid swirl, 1/3 rising vapor bubbles!
        if (i < 32) {
          px = p.lx * 0.55 - 0.16 + Math.sin(t * 14 + p.seedA) * 0.014;
          py = floorY + 0.08 + (i % 4) * 0.095;
          pz = p.lz * 0.55 + Math.cos(t * 14 + p.seedB) * 0.014;
          scale = 1.0;
          _pColor.set(substance.solidHex);
        } else if (i < 64) {
          const ang = p.angle + t * 1.1;
          px = Math.cos(ang) * (p.rad * 0.85);
          pz = Math.sin(ang) * (p.rad * 0.85);
          py = floorY + 0.06 + ((i - 32) / 32) * 0.36;
          scale = 0.92;
          _pColor.set(substance.liquidHex);
        } else {
          const riseP = (t * 0.55 * p.speed + p.seedA) % 1;
          px = Math.sin(t * 2.2 + p.seedA) * 0.56;
          pz = Math.cos(t * 2.0 + p.seedB) * 0.56;
          py = floorY + 0.44 + riseP * Math.max(0.3, availH - 0.44);
          scale = 0.72;
          _pColor.set(substance.gasHex);
        }
      } else {
        // Supercritical Fluid: dense luminous swirling vortex filling 100% of chamber with zero boundary
        const vortexAng = p.angle + t * (2.6 + p.speed * 1.4);
        const swirlR = 0.12 + ((Math.sin(t * 1.8 + p.seedA) * 0.5 + 0.5) * 0.58);
        px = Math.cos(vortexAng) * swirlR;
        pz = Math.sin(vortexAng) * swirlR;
        py = floorY + 0.06 + (((i / PARTICLE_COUNT) + t * 0.22 * p.speed) % 1) * availH;
        scale = 0.95 + Math.sin(t * 6 + p.seedB) * 0.18;
        _pColor.set(substance.supercriticalHex);
      }

      _dummy.position.set(px, Math.min(ceilingY - 0.05, Math.max(floorY + 0.04, py)), pz);
      _dummy.scale.setScalar(scale);
      _dummy.updateMatrix();
      mesh.setMatrixAt(i, _dummy.matrix);
      mesh.setColorAt(i, _pColor);
    }

    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  });

  // Cutaway orientation: open front facing +Z camera (theta = 0 is +Z in CylinderGeometry)
  // Solid titanium back wall spans thetaStart = 0.36*PI .. thetaLength = 1.28*PI
  const backWallStart = Math.PI * 0.36;
  const backWallLength = Math.PI * 1.28;
  // Front glass viewing pane spans the remaining front opening (-0.36*PI .. +0.36*PI)
  const frontGlassStart = -Math.PI * 0.36;
  const frontGlassLength = Math.PI * 0.72;

  return (
    <group position={[0, -1.5, 0]}>
      {/* Contact shadow disc */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]}>
        <circleGeometry args={[1.65, 48]} />
        <meshBasicMaterial color="#020308" transparent opacity={0.55} depthWrite={false} />
      </mesh>

      {/* 1. Heavy Bolted Steel Base Flange (y: -0.02 .. 0.22) */}
      <mesh position={[0, 0.1, 0]}>
        <cylinderGeometry args={[1.18, 1.24, 0.24, 40]} />
        <meshStandardMaterial color="#1E293B" metalness={0.82} roughness={0.32} />
      </mesh>
      {/* Inner recessed chamber floor */}
      <mesh position={[0, 0.23, 0]}>
        <cylinderGeometry args={[0.82, 0.82, 0.06, 36]} />
        <meshStandardMaterial color="#0F172A" metalness={0.65} roughness={0.45} />
      </mesh>

      {/* 2. Solid Rear Cutaway Titanium Pressure Shell (embedded 0.04 into base & top flange) */}
      <mesh position={[0, 1.3, 0]}>
        <cylinderGeometry args={[0.95, 0.95, 2.24, 40, 1, true, backWallStart, backWallLength]} />
        <meshStandardMaterial
          color="#334155"
          metalness={0.84}
          roughness={0.28}
          side={THREE.DoubleSide}
        />
      </mesh>
      {/* Vertical steel frame ribs framing the open front viewing window */}
      {[-0.36 * Math.PI, 0.36 * Math.PI].map((ang, idx) => (
        <mesh
          key={idx}
          position={[Math.sin(ang) * 0.94, 1.3, Math.cos(ang) * 0.94]}
        >
          <cylinderGeometry args={[0.055, 0.055, 2.24, 14]} />
          <meshStandardMaterial color="#64748B" metalness={0.9} roughness={0.22} />
        </mesh>
      ))}

      {/* 3. Top Pressure Collar Flange (y: 2.34 .. 2.64) */}
      <mesh position={[0, 2.49, 0]}>
        <cylinderGeometry args={[1.18, 1.18, 0.3, 40]} />
        <meshStandardMaterial color="#1E293B" metalness={0.84} roughness={0.3} />
      </mesh>
      {/* 6 Hex Bolts around Top Flange */}
      {[0, 1, 2, 3, 4, 5].map((b) => {
        const a = (b / 6) * Math.PI * 2;
        return (
          <mesh key={b} position={[Math.cos(a) * 1.04, 2.66, Math.sin(a) * 1.04]}>
            <cylinderGeometry args={[0.065, 0.065, 0.08, 6]} />
            <meshStandardMaterial color="#94A3B8" metalness={0.92} roughness={0.2} />
          </mesh>
        );
      })}

      {/* 4. Top Hydraulic Actuator Housing (y: 2.60 .. 3.18) */}
      <mesh position={[0, 2.89, 0]}>
        <cylinderGeometry args={[0.42, 0.48, 0.58, 28]} />
        <meshStandardMaterial color="#334155" metalness={0.8} roughness={0.32} />
      </mesh>

      {/* 5. Moving Hydraulic Piston Head & Chrome Rod */}
      <group ref={pistonGroupRef} position={[0, 2.05, 0]}>
        {/* Chrome piston shaft extending upward solidly into hydraulic housing */}
        <mesh position={[0, 0.85, 0]}>
          <cylinderGeometry args={[0.14, 0.14, 1.72, 24]} />
          <meshStandardMaterial color="#E2E8F0" metalness={0.96} roughness={0.14} />
        </mesh>
        {/* Heavy Machined Piston Disc Head */}
        <mesh position={[0, 0, 0]}>
          <cylinderGeometry args={[0.82, 0.82, 0.22, 36]} />
          <meshStandardMaterial color="#475569" metalness={0.86} roughness={0.25} />
        </mesh>
        {/* Amber pressure seal O-ring */}
        <mesh position={[0, -0.04, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.825, 0.028, 12, 36]} />
          <meshStandardMaterial color="#F59E0B" metalness={0.2} roughness={0.5} />
        </mesh>
      </group>

      {/* 6. Dynamic Matter Layers inside Chamber */}
      {/* Translucent Liquid Pool (Liquid & Triple Point) */}
      <mesh ref={liquidPoolRef} position={[0, 0.55, 0]} visible={false} renderOrder={2}>
        <cylinderGeometry args={[0.78, 0.78, 1, 32]} />
        <meshPhysicalMaterial
          color={substance.liquidHex}
          emissive={substance.liquidHex}
          emissiveIntensity={0.28}
          transparent
          opacity={0.44}
          roughness={0.12}
          depthWrite={false}
        />
      </mesh>
      {/* Crisp Meniscus Surface Ring (vanishes in Supercritical!) */}
      <mesh ref={meniscusRingRef} position={[0, 0.8, 0]} rotation={[Math.PI / 2, 0, 0]} visible={false} renderOrder={3}>
        <torusGeometry args={[0.76, 0.018, 10, 36]} />
        <meshBasicMaterial color={substance.liquidHex} />
      </mesh>

      {/* Coexisting Ice Crystal Chunks (Triple Point only) */}
      <group ref={iceChunksGroupRef} position={[0, 0.72, 0]} visible={false}>
        {[
          [-0.24, 0, 0.14],
          [0.2, 0.02, -0.1],
          [0.02, 0.01, 0.28],
        ].map(([x, y, z], i) => (
          <mesh key={i} position={[x, y, z]} rotation={[0.4 * i, 0.7 * i, 0.3 * i]}>
            <octahedronGeometry args={[0.14, 0]} />
            <meshPhysicalMaterial
              color={substance.solidHex}
              emissive={substance.solidHex}
              emissiveIntensity={0.35}
              transparent
              opacity={0.82}
              roughness={0.15}
            />
          </mesh>
        ))}
      </group>

      {/* Supercritical Fluid Swirling Luminous Haze (Zero Meniscus!) */}
      <mesh ref={supercriticalHazeRef} position={[0, 1.0, 0]} visible={false} renderOrder={2}>
        <cylinderGeometry args={[0.79, 0.79, 1, 32]} />
        <meshStandardMaterial
          color={substance.supercriticalHex}
          emissive={substance.supercriticalHex}
          emissiveIntensity={0.62}
          transparent
          opacity={0.36}
          roughness={0.4}
          depthWrite={false}
        />
      </mesh>

      {/* 96 Instanced Dynamic 3D Particles */}
      <instancedMesh
        ref={particlesRef}
        args={[undefined, undefined, PARTICLE_COUNT]}
        frustumCulled={false}
        renderOrder={3}
      >
        <sphereGeometry args={[0.056, 12, 12]} />
        <meshStandardMaterial
          color="#FFFFFF"
          emissive="#FFFFFF"
          emissiveIntensity={0.28}
          roughness={0.25}
          metalness={0.15}
        />
      </instancedMesh>

      {/* 7. Front Cutaway Viewing Glass Pane (opacity: 0.30, depthWrite: false) */}
      <mesh position={[0, 1.3, 0]} renderOrder={6}>
        <cylinderGeometry args={[0.955, 0.955, 2.2, 32, 1, true, frontGlassStart, frontGlassLength]} />
        <meshPhysicalMaterial
          color="#BAE6FD"
          transparent
          opacity={0.3}
          depthWrite={false}
          roughness={0.08}
          metalness={0.05}
          clearcoat={1}
          side={THREE.DoubleSide}
        />
      </mesh>
    </group>
  );
};

export const PhaseChamberLab: React.FC<PhaseChamberLabProps> = ({ isOpen, onClose }) => {
  // All hooks unconditionally above `if (!isOpen) return null;`
  const [substanceId, setSubstanceId] = useState<PhaseSubstanceId>('h2o');
  const [tempK, setTempK] = useState(298.15);
  const [pressureAtm, setPressureAtm] = useState(1.0);
  const [isDraggingChart, setIsDraggingChart] = useState(false);
  const [webglLost, setWebglLost] = useState(false);

  const svgRef = useRef<SVGSVGElement | null>(null);
  const spec = PHASE_SUBSTANCES[substanceId];

  const classification = useMemo(
    () => classifySubstancePhase(spec, tempK, pressureAtm),
    [spec, tempK, pressureAtm]
  );

  const tempNorm01 = Math.max(
    0,
    Math.min(1, (tempK - spec.minTempK) / (spec.maxTempK - spec.minTempK))
  );
  const logP = Math.log10(Math.max(1e-7, pressureAtm));

  // Close on Escape
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const handleSelectSubstance = useCallback((nextId: PhaseSubstanceId) => {
    setSubstanceId(nextId);
    if (nextId === 'h2o') {
      setTempK(298.15);
      setPressureAtm(1.0);
    } else if (nextId === 'co2') {
      setTempK(240);
      setPressureAtm(15.0);
    } else {
      setTempK(2200);
      setPressureAtm(1.0);
    }
    soundManager.play('hop');
  }, []);

  const handleApplyPreset = useCallback(
    (presetId: (typeof PHASE_PRESETS)[number]['id']) => {
      const preset = PHASE_PRESETS.find((p) => p.id === presetId);
      if (!preset) return;
      const target = preset.getTarget(substanceId);
      setSubstanceId(target.substanceId);
      setTempK(target.tempK);
      setPressureAtm(target.pressureAtm);
      soundManager.play('land');
    },
    [substanceId]
  );

  // 2D SVG Phase Diagram Coordinate Mapping
  const chartW = 420;
  const chartH = 270;
  const padL = 50;
  const padR = 16;
  const padT = 16;
  const padB = 34;
  const plotW = chartW - padL - padR;
  const plotH = chartH - padT - padB;

  const tToX = useCallback(
    (t: number) =>
      padL +
      (Math.max(0, Math.min(1, (t - spec.minTempK) / (spec.maxTempK - spec.minTempK))) * plotW),
    [spec.minTempK, spec.maxTempK, plotW]
  );

  const logPToY = useCallback(
    (lp: number) =>
      padT +
      (1 - Math.max(0, Math.min(1, (lp - spec.minLogP) / (spec.maxLogP - spec.minLogP)))) * plotH,
    [spec.minLogP, spec.maxLogP, plotH]
  );

  // Generate smooth SVG boundary paths for sublimation, vaporization, and melting
  const diagramPaths = useMemo(() => {
    const subPts: string[] = [];
    const subSteps = 26;
    for (let i = 0; i <= subSteps; i++) {
      const t = spec.minTempK + (i / subSteps) * (spec.tripleTempK - spec.minTempK);
      const lp = Math.max(spec.minLogP, getSublimationLogP(spec, t));
      subPts.push(`${tToX(t).toFixed(1)},${logPToY(lp).toFixed(1)}`);
    }

    const vapPts: string[] = [];
    const vapSteps = 30;
    for (let i = 0; i <= vapSteps; i++) {
      const t = spec.tripleTempK + (i / vapSteps) * (spec.criticalTempK - spec.tripleTempK);
      const lp = getVaporizationLogP(spec, t);
      vapPts.push(`${tToX(t).toFixed(1)},${logPToY(lp).toFixed(1)}`);
    }

    const meltPts: string[] = [];
    const logPt = Math.log10(spec.triplePressureAtm);
    const meltSteps = 16;
    for (let i = 0; i <= meltSteps; i++) {
      const lp = logPt + (i / meltSteps) * (spec.maxLogP - logPt);
      const t = getMeltingTempK(spec, lp);
      meltPts.push(`${tToX(t).toFixed(1)},${logPToY(lp).toFixed(1)}`);
    }

    const txTriple = tToX(spec.tripleTempK);
    const tyTriple = logPToY(logPt);
    const txCrit = tToX(spec.criticalTempK);
    const tyCrit = logPToY(Math.log10(spec.criticalPressureAtm));

    // Closed region polygons for soft color-coding
    const solidPoly = `${padL},${padT} ${meltPts.slice().reverse().join(' ')} ${subPts
      .slice()
      .reverse()
      .join(' ')} ${padL},${padT + plotH}`;

    const liquidPoly = `${meltPts.join(' ')} ${txCrit.toFixed(1)},${padT} ${txCrit.toFixed(
      1
    )},${tyCrit.toFixed(1)} ${vapPts.slice().reverse().join(' ')}`;

    return {
      subLine: subPts.join(' '),
      vapLine: vapPts.join(' '),
      meltLine: meltPts.join(' '),
      solidPoly,
      liquidPoly,
      txTriple,
      tyTriple,
      txCrit,
      tyCrit,
    };
  }, [spec, tToX, logPToY, plotH]);

  const updateCoordsFromPointer = useCallback(
    (clientX: number, clientY: number) => {
      const svg = svgRef.current;
      if (!svg) return;
      const rect = svg.getBoundingClientRect();
      const sx = ((clientX - rect.left) / rect.width) * chartW;
      const sy = ((clientY - rect.top) / rect.height) * chartH;

      const uX = Math.max(0, Math.min(1, (sx - padL) / plotW));
      const uY = Math.max(0, Math.min(1, 1 - (sy - padT) / plotH));

      const nextT = Number((spec.minTempK + uX * (spec.maxTempK - spec.minTempK)).toFixed(1));
      const nextLogP = spec.minLogP + uY * (spec.maxLogP - spec.minLogP);
      const nextP = Math.pow(10, nextLogP);

      setTempK(nextT);
      setPressureAtm(nextP);
    },
    [spec, plotW, plotH]
  );

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#05060C]/90 flex items-center justify-center p-2 sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Ruang Fase Ekstrem — Diagram Fase & Ruang Tekan 3D"
    >
      <div className="w-full max-w-[1220px] max-h-[94vh] bg-[#090B14] border border-white/10 rounded-2xl shadow-2xl flex flex-col overflow-hidden text-[#F4F1EA]">
        {/* Header Bar */}
        <header className="px-4 py-3 border-b border-white/10 bg-[#0D101D] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[#1A1330] border border-[#A78BFA]/40 flex items-center justify-center shrink-0">
              <Gauge className="w-4 h-4 text-[#A78BFA]" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold tracking-tight text-[#F8FAFC] truncate">
                Ruang Fase Ekstrem · Phase Diagram &amp; Supercritical Chamber
              </h2>
              <div className="text-[11px] font-mono tabular-nums text-[#94A3B8] flex flex-wrap items-center gap-x-2">
                <span>Zat: {spec.nameId} ({spec.formulaDisplay})</span>
                <span aria-hidden="true">·</span>
                <span>T = {tempK.toFixed(1)} K ({kelvinToCelsius(tempK)} °C)</span>
                <span aria-hidden="true">·</span>
                <span>P = {formatPressureAtm(pressureAtm)}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Substance Switcher */}
            <div className="inline-flex rounded-lg bg-[#07080F] border border-white/10 p-0.5">
              {(['h2o', 'co2', 'fe'] as PhaseSubstanceId[]).map((id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => handleSelectSubstance(id)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    substanceId === id
                      ? 'bg-[#A78BFA] text-[#09090D]'
                      : 'text-[#94A3B8] hover:text-white'
                  }`}
                >
                  {PHASE_SUBSTANCES[id].nameId} ({PHASE_SUBSTANCES[id].formulaDisplay})
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg bg-white/5 hover:bg-white/15 border border-white/10 text-[#CBD5E1] hover:text-white cursor-pointer transition-colors"
              aria-label="Tutup Ruang Fase Ekstrem"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Main Workspace */}
        <div className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-4 grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* LEFT: Draggable 2D Phase Diagram + Quick Presets + Live Sliders */}
          <div className="lg:col-span-6 flex flex-col gap-3 min-w-0">
            {/* Quick-Jump Famous Phenomena Presets */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {PHASE_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleApplyPreset(preset.id)}
                  className="px-2.5 py-2 rounded-xl bg-[#0D101D] hover:bg-[#171C32] border border-white/10 hover:border-[#A78BFA]/50 text-left cursor-pointer transition-colors"
                >
                  <div className="text-[11px] font-bold text-[#F8FAFC] leading-tight">
                    {preset.labelId}
                  </div>
                  <div className="text-[9.5px] text-[#94A3B8] mt-0.5 leading-snug">
                    {preset.shortDescId}
                  </div>
                </button>
              ))}
            </div>

            {/* Draggable 2D Phase Diagram SVG */}
            <section className="p-3 rounded-xl bg-[#0D101D] border border-white/10 space-y-2">
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="font-bold text-[#F1F5F9]">
                  Diagram Fase Interaktif (Tekanan log₁₀ atm vs Suhu K)
                </span>
                <span className="font-mono text-[#94A3B8]">Seret titik silang langsung</span>
              </div>

              <svg
                ref={svgRef}
                viewBox={`0 0 ${chartW} ${chartH}`}
                className="w-full h-[270px] rounded-lg bg-[#070912] border border-white/10 cursor-crosshair select-none touch-none"
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  setIsDraggingChart(true);
                  updateCoordsFromPointer(e.clientX, e.clientY);
                }}
                onPointerMove={(e) => {
                  if (!isDraggingChart) return;
                  updateCoordsFromPointer(e.clientX, e.clientY);
                }}
                onPointerUp={() => setIsDraggingChart(false)}
                onPointerCancel={() => setIsDraggingChart(false)}
                role="img"
                aria-label={`Diagram Fase ${spec.nameId}`}
              >
                {/* Gas background tint */}
                <rect x={padL} y={padT} width={plotW} height={plotH} fill="#052E24" opacity="0.22" />
                {/* Solid Region */}
                <polygon points={diagramPaths.solidPoly} fill="#0C4A6E" opacity="0.32" />
                {/* Liquid Region */}
                <polygon points={diagramPaths.liquidPoly} fill="#0369A1" opacity="0.32" />
                {/* Supercritical Fluid Region (T >= Tc and P >= Pc) */}
                <rect
                  x={diagramPaths.txCrit}
                  y={padT}
                  width={Math.max(0, padL + plotW - diagramPaths.txCrit)}
                  height={Math.max(0, diagramPaths.tyCrit - padT)}
                  fill="#6D28D9"
                  opacity="0.34"
                />
                {/* Supercritical dashed boundary extensions */}
                <line
                  x1={diagramPaths.txCrit}
                  y1={padT}
                  x2={diagramPaths.txCrit}
                  y2={diagramPaths.tyCrit}
                  stroke="#A78BFA"
                  strokeDasharray="4 3"
                  strokeWidth="1.2"
                />
                <line
                  x1={diagramPaths.txCrit}
                  y1={diagramPaths.tyCrit}
                  x2={padL + plotW}
                  y2={diagramPaths.tyCrit}
                  stroke="#A78BFA"
                  strokeDasharray="4 3"
                  strokeWidth="1.2"
                />

                {/* 1 atm atmospheric reference dashed line */}
                {0 >= spec.minLogP && 0 <= spec.maxLogP && (
                  <g>
                    <line
                      x1={padL}
                      y1={logPToY(0)}
                      x2={padL + plotW}
                      y2={logPToY(0)}
                      stroke="#64748B"
                      strokeDasharray="3 4"
                      strokeWidth="1"
                    />
                    <text
                      x={padL + plotW - 4}
                      y={logPToY(0) - 4}
                      textAnchor="end"
                      fill="#94A3B8"
                      fontSize="8.5"
                      fontFamily="monospace"
                    >
                      1 atm
                    </text>
                  </g>
                )}

                {/* Phase Boundary Curves */}
                <polyline fill="none" stroke="#38BDF8" strokeWidth="2.2" points={diagramPaths.subLine} />
                <polyline fill="none" stroke="#60A5FA" strokeWidth="2.2" points={diagramPaths.meltLine} />
                <polyline fill="none" stroke="#34D399" strokeWidth="2.2" points={diagramPaths.vapLine} />

                {/* Region Text Labels */}
                <text x={padL + 16} y={padT + 26} fill="#7DD3FC" fontSize="10.5" fontWeight="700">
                  PADAT
                </text>
                <text
                  x={(diagramPaths.txTriple + diagramPaths.txCrit) * 0.5}
                  y={padT + 28}
                  textAnchor="middle"
                  fill="#38BDF8"
                  fontSize="10.5"
                  fontWeight="700"
                >
                  CAIR
                </text>
                <text
                  x={padL + plotW - 16}
                  y={padT + plotH - 14}
                  textAnchor="end"
                  fill="#6EE7B7"
                  fontSize="10.5"
                  fontWeight="700"
                >
                  GAS / UAP
                </text>
                <text
                  x={Math.min(padL + plotW - 6, diagramPaths.txCrit + 8)}
                  y={padT + 18}
                  fill="#DDD6FE"
                  fontSize="9.5"
                  fontWeight="700"
                >
                  SUPERKRITIS
                </text>

                {/* Triple Point Marker */}
                <circle
                  cx={diagramPaths.txTriple}
                  cy={diagramPaths.tyTriple}
                  r="4.5"
                  fill="#F59E0B"
                  stroke="#FFFFFF"
                  strokeWidth="1.2"
                />
                <text
                  x={diagramPaths.txTriple + 7}
                  y={diagramPaths.tyTriple + 12}
                  fill="#FCD34D"
                  fontSize="8.5"
                  fontFamily="monospace"
                >
                  Titik Tripel
                </text>

                {/* Critical Point Marker */}
                <circle
                  cx={diagramPaths.txCrit}
                  cy={diagramPaths.tyCrit}
                  r="4.5"
                  fill="#A78BFA"
                  stroke="#FFFFFF"
                  strokeWidth="1.2"
                />
                <text
                  x={diagramPaths.txCrit - 6}
                  y={diagramPaths.tyCrit - 8}
                  textAnchor="end"
                  fill="#DDD6FE"
                  fontSize="8.5"
                  fontFamily="monospace"
                >
                  Titik Kritis
                </text>

                {/* Axes Ticks */}
                {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
                  const tTick = Math.round(spec.minTempK + frac * (spec.maxTempK - spec.minTempK));
                  const x = tToX(tTick);
                  return (
                    <text
                      key={tTick}
                      x={x}
                      y={chartH - 12}
                      textAnchor="middle"
                      fill="#94A3B8"
                      fontSize="9"
                      fontFamily="monospace"
                    >
                      {tTick} K
                    </text>
                  );
                })}
                {[0, 0.33, 0.66, 1].map((frac, idx) => {
                  const lp = spec.minLogP + frac * (spec.maxLogP - spec.minLogP);
                  const y = logPToY(lp);
                  return (
                    <text
                      key={idx}
                      x={padL - 6}
                      y={y + 3}
                      textAnchor="end"
                      fill="#94A3B8"
                      fontSize="8.5"
                      fontFamily="monospace"
                    >
                      10^{lp.toFixed(0)}
                    </text>
                  );
                })}

                {/* Live Draggable Crosshair */}
                <line
                  x1={tToX(tempK)}
                  y1={padT}
                  x2={tToX(tempK)}
                  y2={padT + plotH}
                  stroke="#FFFFFF"
                  strokeOpacity="0.35"
                  strokeDasharray="2 2"
                />
                <line
                  x1={padL}
                  y1={logPToY(logP)}
                  x2={padL + plotW}
                  y2={logPToY(logP)}
                  stroke="#FFFFFF"
                  strokeOpacity="0.35"
                  strokeDasharray="2 2"
                />
                <circle
                  cx={tToX(tempK)}
                  cy={logPToY(logP)}
                  r="6"
                  fill={classification.badgeColor}
                  stroke="#FFFFFF"
                  strokeWidth="2"
                />
              </svg>
            </section>

            {/* Smooth Temperature & Log-Pressure Sliders */}
            <section className="p-3 rounded-xl bg-[#0D101D] border border-white/10 space-y-3">
              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="phase-temp-slider" className="font-bold text-[#E2E8F0] flex items-center gap-1.5">
                    <Thermometer className="w-3.5 h-3.5 text-[#F97316]" />
                    <span>Suhu Ruang (K / °C)</span>
                  </label>
                  <span className="font-mono tabular-nums text-[#FDBA74]">
                    {tempK.toFixed(1)} K · {kelvinToCelsius(tempK)} °C
                  </span>
                </div>
                <input
                  id="phase-temp-slider"
                  type="range"
                  min={spec.minTempK}
                  max={spec.maxTempK}
                  step={spec.id === 'fe' ? 10 : 0.5}
                  value={tempK}
                  onChange={(e) => setTempK(Number(e.target.value))}
                  className="w-full accent-[#F97316] cursor-pointer"
                />
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="phase-press-slider" className="font-bold text-[#E2E8F0] flex items-center gap-1.5">
                    <Gauge className="w-3.5 h-3.5 text-[#38BDF8]" />
                    <span>Tekanan Piston (atm, skala logaritmik)</span>
                  </label>
                  <span className="font-mono tabular-nums text-[#7DD3FC]">
                    {formatPressureAtm(pressureAtm)}
                  </span>
                </div>
                <input
                  id="phase-press-slider"
                  type="range"
                  min={spec.minLogP}
                  max={spec.maxLogP}
                  step={0.02}
                  value={logP}
                  onChange={(e) => setPressureAtm(Math.pow(10, Number(e.target.value)))}
                  className="w-full accent-[#38BDF8] cursor-pointer"
                />
              </div>
            </section>
          </div>

          {/* RIGHT: Synchronized 3D High-Pressure Chamber + Phase Diagnostics */}
          <div className="lg:col-span-6 flex flex-col gap-3 min-w-0">
            <div className="relative h-[350px] sm:h-[395px] rounded-xl overflow-hidden bg-[#07080F] border border-white/10">
              {webglLost ? (
                <div className="w-full h-full flex items-center justify-center p-4 text-center text-xs text-[#94A3B8]">
                  Konteks 3D WebGL terputus. Tutup dan buka kembali panel untuk memulihkan tampilan 3D.
                </div>
              ) : (
                <Canvas
                  camera={{ position: [0.35, 0.55, 5.1], fov: 40 }}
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
                  <directionalLight position={[4, 6, 5]} intensity={1.7} color="#FFF7ED" />
                  <directionalLight position={[-4, 2, -4]} intensity={0.9} color="#A78BFA" />
                  <HighPressureChamberScene
                    substance={spec}
                    phase={classification.phase}
                    pistonCompression01={classification.pistonCompression01}
                    tempNorm01={tempNorm01}
                  />
                  <OrbitControls
                    enablePan={false}
                    minDistance={3.0}
                    maxDistance={7.8}
                    maxPolarAngle={Math.PI * 0.56}
                    target={[0, 0.05, 0]}
                  />
                </Canvas>
              )}

              <div className="absolute top-2.5 left-2.5 px-2.5 py-1.5 rounded-lg bg-[#0B0F1C]/95 border border-white/10 text-[11px] font-bold flex items-center gap-2 pointer-events-none">
                {classification.phase === 'solid' ? (
                  <Snowflake className="w-3.5 h-3.5 text-[#38BDF8]" />
                ) : classification.phase === 'supercritical' ? (
                  <Sparkles className="w-3.5 h-3.5 text-[#A78BFA]" />
                ) : classification.phase === 'gas' ? (
                  <Wind className="w-3.5 h-3.5 text-[#34D399]" />
                ) : (
                  <Flame className="w-3.5 h-3.5 text-[#F59E0B]" />
                )}
                <span style={{ color: classification.badgeColor }}>
                  {classification.labelId}
                </span>
              </div>

              <div className="absolute bottom-2.5 right-2.5 px-2 py-1 rounded bg-[#0B0F1C]/90 border border-white/10 text-[10px] font-mono tabular-nums text-[#94A3B8] pointer-events-none">
                Kompresi Piston: {Math.round(classification.pistonCompression01 * 100)}%
              </div>
            </div>

            {/* Scientific Phase Telemetry & Anchor Constants */}
            <section className="p-3.5 rounded-xl bg-[#0D101D] border border-white/10 flex-1 flex flex-col justify-between gap-2.5">
              <div className="space-y-1.5">
                <div className="text-xs font-bold text-[#F8FAFC]">
                  Analisis Kondisi Materi ({spec.nameId} · {spec.formulaDisplay})
                </div>
                <p className="text-[11.5px] text-[#CBD5E1] leading-relaxed">
                  {classification.summaryId}
                </p>
                <p className="text-[11px] text-[#94A3B8] leading-relaxed pt-1 border-t border-white/10">
                  {spec.notesId}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1 font-mono text-[10.5px] tabular-nums">
                <div className="p-2 rounded-lg bg-[#080B14] border border-white/10">
                  <div className="text-[#F59E0B] font-bold">Titik Tripel</div>
                  <div className="text-[#E2E8F0] mt-0.5">
                    {spec.tripleTempK} K · {formatPressureAtm(spec.triplePressureAtm)}
                  </div>
                </div>
                <div className="p-2 rounded-lg bg-[#080B14] border border-white/10">
                  <div className="text-[#A78BFA] font-bold">Titik Kritis</div>
                  <div className="text-[#E2E8F0] mt-0.5">
                    {spec.criticalTempK} K · {formatPressureAtm(spec.criticalPressureAtm)}
                  </div>
                </div>
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
};
