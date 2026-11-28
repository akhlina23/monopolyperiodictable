import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { FusionPlasmaState, evaluateFusionIgnition } from './nuclearPhysics';

interface FusionTokamak3DProps {
  plasmaTempMK: number;
  magneticFieldT: number;
  triggerId: number;
  plasmaState: FusionPlasmaState;
}

export interface Tokamak3DPartSpec {
  name: string;
  minY: number;
  maxY: number;
  parentMaxY: number;
}

const EMBED = 0.04;

const TOKAMAK_SPECS: Tokamak3DPartSpec[] = [
  { name: 'tokamak_plinth', minY: 0, maxY: 0.16, parentMaxY: 0 },
  { name: 'central_solenoid', minY: 0.16 - EMBED, maxY: 1.56, parentMaxY: 0.16 },
  { name: 'solenoid_cap', minY: 1.56 - EMBED, maxY: 1.66, parentMaxY: 1.56 },
  { name: 'toroidal_coils_ring', minY: 0.16 - EMBED, maxY: 1.48, parentMaxY: 0.16 },
  { name: 'lower_cryostat_collar', minY: 0.16 - EMBED, maxY: 0.34, parentMaxY: 0.16 },
];

export function getTokamak3DAssemblyAudit(): {
  partsCount: number;
  maxGap: number;
  isGrounded: boolean;
} {
  let maxGap = 0;
  let isGrounded = false;
  for (const part of TOKAMAK_SPECS) {
    if (part.parentMaxY === 0 && part.minY <= 0.001) {
      isGrounded = true;
    }
    const gap = part.minY - part.parentMaxY;
    if (gap > maxGap) maxGap = gap;
  }
  return {
    partsCount: TOKAMAK_SPECS.length,
    maxGap,
    isGrounded,
  };
}

const SCRATCH_COLOR_A = new THREE.Color();
const SCRATCH_COLOR_B = new THREE.Color();
const SCRATCH_COLOR_WARN = new THREE.Color('#FF6B2C');
const SCRATCH_DUMMY = new THREE.Object3D();

const CHAIN_PARTICLE_COUNT = 28;
const WALL_SPARK_COUNT = 12;

function detectSoftwareWebGL(gl: THREE.WebGLRenderer): boolean {
  try {
    const ctx = gl.getContext();
    const debugInfo = ctx.getExtension('WEBGL_debug_renderer_info');
    if (!debugInfo) return false;
    const renderer = String(ctx.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) || '').toLowerCase();
    return renderer.includes('swiftshader') || renderer.includes('llvmpipe') || renderer.includes('software');
  } catch {
    return false;
  }
}

const StudioEnv: React.FC = () => {
  const { gl, scene } = useThree();
  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const env = new RoomEnvironment();
    const rt = pmrem.fromScene(env, 0.04);
    scene.environment = rt.texture;
    return () => {
      scene.environment = null;
      rt.dispose();
      env.dispose();
      pmrem.dispose();
    };
  }, [gl, scene]);
  return null;
};

const TokamakCoreScene: React.FC<FusionTokamak3DProps> = ({
  plasmaTempMK,
  magneticFieldT,
  triggerId,
  plasmaState,
}) => {
  const plasmaMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const plasmaMeshRef = useRef<THREE.Mesh>(null);
  const magFieldRingRef = useRef<THREE.Mesh>(null);
  const magFieldMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const deutRef = useRef<THREE.Group>(null);
  const tritRef = useRef<THREE.Group>(null);
  const heliumRef = useRef<THREE.Group>(null);
  const neutronRef = useRef<THREE.Mesh>(null);
  const shockwaveRef = useRef<THREE.Mesh>(null);
  const shockwaveMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const flashLightRef = useRef<THREE.PointLight>(null);
  const chainInstancedRef = useRef<THREE.InstancedMesh>(null);
  const neutronInstancedRef = useRef<THREE.InstancedMesh>(null);
  const sparkInstancedRef = useRef<THREE.InstancedMesh>(null);

  const animTimerRef = useRef<number>(-1);
  const animSuccessRef = useRef<boolean>(false);
  const prevFusionCountRef = useRef<number>(plasmaState.fusionCount);
  const pulseFlashRef = useRef<number>(0);
  const quenchFlashRef = useRef<number>(0);
  const prevQuenchedRef = useRef<boolean>(plasmaState.quenched);

  const evalInfo = useMemo(
    () => evaluateFusionIgnition(plasmaTempMK, magneticFieldT),
    [plasmaTempMK, magneticFieldT]
  );

  // Pre-seeded orbital descriptors for escalating chain nuclei & ejected neutrons
  const chainSeeds = useMemo(
    () =>
      Array.from({ length: CHAIN_PARTICLE_COUNT }, (_, i) => ({
        phase: (i / CHAIN_PARTICLE_COUNT) * Math.PI * 2,
        speed: (i % 2 === 0 ? 1 : -1) * (1.2 + (i % 7) * 0.32),
        minorAngle: i * 1.7,
        minorRadius: 0.05 + (i % 4) * 0.045,
        ejectionPhase: (i * 0.37) % 1,
      })),
    []
  );

  const sparkSeeds = useMemo(
    () =>
      Array.from({ length: WALL_SPARK_COUNT }, (_, i) => ({
        angle: (i / WALL_SPARK_COUNT) * Math.PI * 2,
        yOffset: ((i % 3) - 1) * 0.16,
        freq: 7.5 + (i % 5) * 3.1,
      })),
    []
  );

  useEffect(() => {
    if (triggerId > 0) {
      animTimerRef.current = 0;
      animSuccessRef.current = evalInfo.canFuse;
    }
  }, [triggerId, evalInfo.canFuse]);

  useEffect(() => {
    if (plasmaState.fusionCount > prevFusionCountRef.current) {
      pulseFlashRef.current = 1.0;
    }
    prevFusionCountRef.current = plasmaState.fusionCount;
  }, [plasmaState.fusionCount]);

  useEffect(() => {
    if (plasmaState.quenched && !prevQuenchedRef.current) {
      quenchFlashRef.current = 1.0;
    }
    prevQuenchedRef.current = plasmaState.quenched;
  }, [plasmaState.quenched]);

  useFrame(({ clock }, delta) => {
    const dt = Math.min(0.05, delta);
    const t = clock.getElapsedTime();
    const tempRatio = Math.max(0, Math.min(1, (plasmaTempMK - 10) / 240));
    const fieldRatio = Math.max(0, Math.min(1, (magneticFieldT - 1) / 13));
    const instab = plasmaState.instabilityPct / 100;
    const density = plasmaState.plasmaDensity;
    const isIgnited = plasmaState.isIgnited;

    pulseFlashRef.current = Math.max(0, pulseFlashRef.current - dt * 3.2);
    quenchFlashRef.current = Math.max(0, quenchFlashRef.current - dt * 1.4);

    const majorR = 1.08;
    const centerY = 0.84;

    // 1. Plasma Torus brightness, escalation & authentic MHD kink wobble
    if (plasmaMatRef.current && plasmaMeshRef.current) {
      SCRATCH_COLOR_A.set('#7C3AED'); // Cooler purple plasma
      SCRATCH_COLOR_B.set('#38BDF8'); // Ultra-hot cyan-white plasma
      plasmaMatRef.current.color.copy(SCRATCH_COLOR_A).lerp(SCRATCH_COLOR_B, tempRatio);
      if (instab > 0.45) {
        plasmaMatRef.current.color.lerp(SCRATCH_COLOR_WARN, (instab - 0.45) * 1.15);
      }
      if (quenchFlashRef.current > 0.05) {
        plasmaMatRef.current.color.set('#EF4444');
      }

      plasmaMatRef.current.emissive.copy(plasmaMatRef.current.color);
      const chainBoost = isIgnited ? 0.85 + density * 1.9 + pulseFlashRef.current * 1.3 : 0;
      const flicker = instab > 0.3 ? Math.sin(t * (18 + instab * 25)) * instab * 0.75 : 0;
      plasmaMatRef.current.emissiveIntensity = Math.max(
        0.2,
        0.75 + tempRatio * 1.7 + chainBoost + flicker + quenchFlashRef.current * 3.0
      );
      plasmaMatRef.current.opacity = plasmaState.quenched
        ? Math.max(0.12, quenchFlashRef.current * 0.7)
        : Math.min(0.92, 0.34 + fieldRatio * 0.34 + (isIgnited ? density * 0.24 : 0));

      const pinchZ = THREE.MathUtils.clamp(
        1.06 - fieldRatio * 0.26 + (isIgnited ? density * 0.1 : 0),
        0.72,
        1.12
      );
      // Subtle MHD kink wobble bounded strictly inside the orange toroidal coils (never flips upright)
      const wobbleAmp = instab * instab * 0.065;
      const wx = Math.sin(t * 13.7) * wobbleAmp + Math.cos(t * 21.3) * wobbleAmp * 0.35;
      const wz = Math.cos(t * 15.1) * wobbleAmp;
      const wy = Math.sin(t * 17.9) * wobbleAmp * 0.6;
      plasmaMeshRef.current.position.set(wx, centerY + wy, wz);

      // TorusGeometry lies in local XY; X = Math.PI / 2 lays it flat horizontally in world XZ.
      // Spin toroidally around local Z (world vertical) and limit tilt wobble to <= ±0.08 rad.
      const tiltX = Math.sin(t * 11.4) * instab * 0.055;
      const tiltY = Math.cos(t * 14.2) * instab * 0.055;
      const toroidalSpin = t * (0.45 + tempRatio * 1.6 + (isIgnited ? density * 1.1 : 0));
      plasmaMeshRef.current.rotation.set(Math.PI / 2 + tiltX, tiltY, toroidalSpin);

      const radialJitter = 1 + Math.sin(t * 24) * instab * 0.04;
      const verticalJitter = pinchZ * (1 + Math.cos(t * 19) * instab * 0.06);
      plasmaMeshRef.current.scale.set(radialJitter, radialJitter, verticalJitter);
    }

    // 2. Flickering Magnetic Field Cage Ring (locked flat horizontally)
    if (magFieldRingRef.current && magFieldMatRef.current) {
      magFieldRingRef.current.rotation.set(Math.PI / 2, 0, t * (0.5 + fieldRatio * 1.5));
      const magFlicker = instab > 0.35 ? (Math.sin(t * 32) > -0.2 ? 0.5 : 0.08) : 0.45;
      magFieldMatRef.current.opacity = Math.max(0.08, (0.18 + fieldRatio * 0.42) * magFlicker);
      magFieldMatRef.current.color.set(instab > 0.65 ? '#F59E0B' : '#38BDF8');
    }

    // 3. Escalating Chain Particle Pool (active D/T + He-4 swirling nuclei inside torus)
    if (chainInstancedRef.current) {
      const visibleCount = isIgnited
        ? Math.min(CHAIN_PARTICLE_COUNT, Math.max(6, Math.round(6 + density * (CHAIN_PARTICLE_COUNT - 6))))
        : 4;
      for (let i = 0; i < CHAIN_PARTICLE_COUNT; i++) {
        if (i >= visibleCount) {
          SCRATCH_DUMMY.scale.setScalar(0.0001);
          SCRATCH_DUMMY.position.set(0, -10, 0);
        } else {
          const s = chainSeeds[i];
          const theta = s.phase + t * s.speed * (0.9 + tempRatio * 1.8);
          const wobble = Math.sin(t * 12 + i) * instab * 0.13;
          const r = majorR + Math.cos(s.minorAngle + t * 4) * s.minorRadius + wobble;
          const y = centerY + Math.sin(s.minorAngle + t * 4) * s.minorRadius + Math.cos(t * 10 + i) * instab * 0.09;
          SCRATCH_DUMMY.position.set(Math.cos(theta) * r, y, Math.sin(theta) * r);
          SCRATCH_DUMMY.scale.setScalar(isIgnited ? 0.9 + density * 0.45 : 0.65);
        }
        SCRATCH_DUMMY.updateMatrix();
        chainInstancedRef.current.setMatrixAt(i, SCRATCH_DUMMY.matrix);
      }
      chainInstancedRef.current.instanceMatrix.needsUpdate = true;
    }

    // 4. Ejected High-Energy Neutrons Streaming Outward During Escalating Fusion
    if (neutronInstancedRef.current) {
      const activeNeutrons = isIgnited ? Math.min(18, Math.round(4 + density * 14)) : 0;
      for (let i = 0; i < 18; i++) {
        if (i >= activeNeutrons) {
          SCRATCH_DUMMY.scale.setScalar(0.0001);
          SCRATCH_DUMMY.position.set(0, -10, 0);
        } else {
          const s = chainSeeds[i];
          const life = (t * (1.2 + density * 1.1) + s.ejectionPhase) % 1;
          const ang = s.phase + t * 0.5;
          const r = majorR + life * 1.55;
          const y = centerY + (life - 0.25) * ((i % 2 === 0 ? 1 : -1) * 0.65);
          SCRATCH_DUMMY.position.set(Math.cos(ang) * r, y, Math.sin(ang) * r);
          SCRATCH_DUMMY.scale.setScalar(Math.max(0.01, (1 - life) * 1.15));
        }
        SCRATCH_DUMMY.updateMatrix();
        neutronInstancedRef.current.setMatrixAt(i, SCRATCH_DUMMY.matrix);
      }
      neutronInstancedRef.current.instanceMatrix.needsUpdate = true;
    }

    // 5. Wall Disruption Warning Sparks (flash against tokamak wall when Tesla is too low)
    if (sparkInstancedRef.current) {
      const sparkPower = Math.max(plasmaState.wallSparkIntensity, quenchFlashRef.current);
      for (let i = 0; i < WALL_SPARK_COUNT; i++) {
        const sp = sparkSeeds[i];
        const gate = Math.sin(t * sp.freq + i * 2.1);
        if (sparkPower <= 0.02 || gate < 0.25 - sparkPower * 0.7) {
          SCRATCH_DUMMY.scale.setScalar(0.0001);
          SCRATCH_DUMMY.position.set(0, -10, 0);
        } else {
          const wallR = 1.46;
          SCRATCH_DUMMY.position.set(
            Math.cos(sp.angle) * wallR,
            centerY + sp.yOffset + Math.sin(t * 22 + i) * 0.08,
            Math.sin(sp.angle) * wallR
          );
          SCRATCH_DUMMY.rotation.set(t * 6 + i, sp.angle, t * 4);
          const sc = (0.45 + sparkPower * 1.4) * (0.7 + Math.abs(gate) * 0.6);
          SCRATCH_DUMMY.scale.set(sc * 0.35, sc * 1.6, sc * 0.35);
        }
        SCRATCH_DUMMY.updateMatrix();
        sparkInstancedRef.current.setMatrixAt(i, SCRATCH_DUMMY.matrix);
      }
      sparkInstancedRef.current.instanceMatrix.needsUpdate = true;
    }

    // 6. Hero D+T Collision / Shockwave Choreography
    if (animTimerRef.current >= 0) {
      animTimerRef.current += dt;
      const elapsed = animTimerRef.current;

      if (elapsed < 0.7) {
        const k = elapsed / 0.7;
        const sep = THREE.MathUtils.lerp(0.85, 0.1, k * k);
        if (deutRef.current) {
          deutRef.current.visible = true;
          deutRef.current.position.set(-Math.sin(sep) * majorR, centerY, Math.cos(sep) * majorR);
        }
        if (tritRef.current) {
          tritRef.current.visible = true;
          tritRef.current.position.set(Math.sin(sep) * majorR, centerY, Math.cos(sep) * majorR);
        }
        if (heliumRef.current) heliumRef.current.visible = false;
        if (neutronRef.current) neutronRef.current.visible = false;
      } else if (elapsed < 2.6) {
        const post = (elapsed - 0.7) / 1.9;
        if (animSuccessRef.current) {
          if (deutRef.current) deutRef.current.visible = false;
          if (tritRef.current) tritRef.current.visible = false;
          if (heliumRef.current) {
            heliumRef.current.visible = true;
            heliumRef.current.position.set(-post * 0.35, centerY + post * 0.12, majorR);
            heliumRef.current.rotation.y = t * 4;
          }
          if (neutronRef.current) {
            neutronRef.current.visible = true;
            neutronRef.current.position.set(post * 1.65, centerY + post * 0.55, majorR + post * 0.9);
          }
          if (shockwaveRef.current && shockwaveMatRef.current) {
            shockwaveRef.current.visible = true;
            const s = 0.15 + post * 1.65;
            shockwaveRef.current.scale.setScalar(s);
            shockwaveMatRef.current.opacity = Math.max(0, (1 - post) * 0.85);
            shockwaveMatRef.current.color.set('#38BDF8');
          }
          if (flashLightRef.current) {
            flashLightRef.current.color.set('#38BDF8');
            flashLightRef.current.intensity = Math.max(0, (1 - post * 1.5) * 8);
          }
        } else {
          const bounce = 0.12 + post * 0.95;
          if (deutRef.current) {
            deutRef.current.visible = true;
            deutRef.current.position.set(-Math.sin(bounce) * majorR, centerY, Math.cos(bounce) * majorR);
          }
          if (tritRef.current) {
            tritRef.current.visible = true;
            tritRef.current.position.set(Math.sin(bounce) * majorR, centerY, Math.cos(bounce) * majorR);
          }
          if (shockwaveRef.current && shockwaveMatRef.current) {
            shockwaveRef.current.visible = post < 0.45;
            shockwaveRef.current.scale.setScalar(0.18 + post * 0.75);
            shockwaveMatRef.current.opacity = Math.max(0, (0.45 - post) * 1.4);
            shockwaveMatRef.current.color.set('#F59E0B');
          }
          if (flashLightRef.current) {
            flashLightRef.current.color.set('#F59E0B');
            flashLightRef.current.intensity = Math.max(0, (0.35 - post) * 5);
          }
        }
      } else {
        animTimerRef.current = -1;
      }
    } else {
      const speed = 1.1 + tempRatio * 2.4 + (isIgnited ? density * 1.4 : 0);
      if (deutRef.current) {
        deutRef.current.visible = true;
        deutRef.current.position.set(
          Math.cos(t * speed) * majorR,
          centerY + Math.sin(t * 2.4) * 0.08,
          Math.sin(t * speed) * majorR
        );
      }
      if (tritRef.current) {
        tritRef.current.visible = true;
        tritRef.current.position.set(
          Math.cos(-t * speed + 1.2) * majorR,
          centerY - Math.sin(t * 2.1) * 0.08,
          Math.sin(-t * speed + 1.2) * majorR
        );
      }
      if (heliumRef.current) heliumRef.current.visible = false;
      if (neutronRef.current) neutronRef.current.visible = false;

      // Ongoing escalating shockwave pulses & quench wall flash
      if (shockwaveRef.current && shockwaveMatRef.current) {
        if (quenchFlashRef.current > 0.05) {
          shockwaveRef.current.visible = true;
          shockwaveRef.current.scale.setScalar(0.5 + (1 - quenchFlashRef.current) * 2.6);
          shockwaveMatRef.current.opacity = quenchFlashRef.current * 0.9;
          shockwaveMatRef.current.color.set('#EF4444');
        } else if (pulseFlashRef.current > 0.05 && isIgnited) {
          shockwaveRef.current.visible = true;
          const p = 1 - pulseFlashRef.current;
          shockwaveRef.current.scale.setScalar(0.25 + p * 1.4);
          shockwaveMatRef.current.opacity = pulseFlashRef.current * 0.55;
          shockwaveMatRef.current.color.set(instab > 0.6 ? '#FB923C' : '#38BDF8');
        } else {
          shockwaveRef.current.visible = false;
        }
      }
      if (flashLightRef.current) {
        if (quenchFlashRef.current > 0.05) {
          flashLightRef.current.color.set('#EF4444');
          flashLightRef.current.intensity = quenchFlashRef.current * 10;
        } else {
          flashLightRef.current.color.set(instab > 0.65 ? '#F97316' : '#38BDF8');
          flashLightRef.current.intensity = isIgnited ? 1.5 + density * 2.5 + pulseFlashRef.current * 4 : 0;
        }
      }
    }
  });

  const coilAngles = useMemo(() => Array.from({ length: 8 }, (_, i) => (i / 8) * Math.PI * 2), []);

  return (
    <group>
      {/* Grounded Tokamak Base Plinth (y = 0) */}
      <mesh position={[0, 0.08, 0]} receiveShadow>
        <cylinderGeometry args={[1.82, 1.96, 0.16, 48]} />
        <meshStandardMaterial color="#161B2B" roughness={0.55} metalness={0.55} />
      </mesh>
      {/* Lower Cryostat Collar (Embedded into base) */}
      <mesh position={[0, 0.23, 0]}>
        <cylinderGeometry args={[1.52, 1.62, 0.22, 42]} />
        <meshStandardMaterial color="#1E293B" roughness={0.45} metalness={0.68} />
      </mesh>
      {/* Central Solenoid Core Column (Embedded into base) */}
      <mesh position={[0, 0.84, 0]} castShadow>
        <cylinderGeometry args={[0.38, 0.42, 1.44, 32]} />
        <meshStandardMaterial color="#334155" roughness={0.34} metalness={0.82} />
      </mesh>
      {/* Central Solenoid Top Cap (Embedded) */}
      <mesh position={[0, 1.59, 0]}>
        <cylinderGeometry args={[0.46, 0.4, 0.14, 32]} />
        <meshStandardMaterial color="#475569" roughness={0.3} metalness={0.85} />
      </mesh>

      {/* 8 Toroidal Field Magnet Coils (Grounded into Plinth & Solenoid) */}
      {coilAngles.map((ang, i) => (
        <group key={`coil-${i}`} rotation={[0, ang, 0]}>
          <mesh position={[1.06, 0.82, 0]} castShadow>
            <torusGeometry args={[0.66, 0.075, 14, 32]} />
            <meshStandardMaterial color="#B45309" roughness={0.32} metalness={0.82} />
          </mesh>
        </group>
      ))}

      {/* Glowing Confined Plasma Torus */}
      <mesh ref={plasmaMeshRef} position={[0, 0.84, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1.08, 0.24, 24, 64]} />
        <meshStandardMaterial
          ref={plasmaMatRef}
          color="#38BDF8"
          emissive="#38BDF8"
          emissiveIntensity={1.6}
          transparent
          opacity={0.55}
          roughness={0.12}
          depthWrite={false}
        />
      </mesh>

      {/* Flickering Magnetic Field Line Cage */}
      <mesh ref={magFieldRingRef} position={[0, 0.84, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1.08, 0.34, 12, 36]} />
        <meshBasicMaterial
          ref={magFieldMatRef}
          color="#38BDF8"
          wireframe
          transparent
          opacity={0.28}
          depthWrite={false}
        />
      </mesh>

      {/* Escalating Fusion Chain Nuclei Pool (InstancedMesh) */}
      <instancedMesh
        ref={chainInstancedRef}
        args={[undefined, undefined, CHAIN_PARTICLE_COUNT]}
        frustumCulled={false}
      >
        <sphereGeometry args={[0.055, 10, 10]} />
        <meshStandardMaterial color="#E0F2FE" emissive="#38BDF8" emissiveIntensity={1.9} />
      </instancedMesh>

      {/* Ejected High-Energy Neutrons Pool (InstancedMesh) */}
      <instancedMesh ref={neutronInstancedRef} args={[undefined, undefined, 18]} frustumCulled={false}>
        <sphereGeometry args={[0.048, 10, 10]} />
        <meshStandardMaterial color="#FEF08A" emissive="#F59E0B" emissiveIntensity={2.8} />
      </instancedMesh>

      {/* Tokamak Wall Disruption Warning Sparks (InstancedMesh) */}
      <instancedMesh
        ref={sparkInstancedRef}
        args={[undefined, undefined, WALL_SPARK_COUNT]}
        frustumCulled={false}
      >
        <octahedronGeometry args={[0.11, 0]} />
        <meshStandardMaterial color="#FFF7ED" emissive="#F97316" emissiveIntensity={3.5} />
      </instancedMesh>

      {/* Hero Deuterium Nucleus (1 Proton + 1 Neutron) */}
      <group ref={deutRef} position={[1.08, 0.84, 0]}>
        <mesh position={[-0.06, 0, 0]}>
          <sphereGeometry args={[0.085, 16, 16]} />
          <meshStandardMaterial color="#EF4444" emissive="#DC2626" emissiveIntensity={0.6} />
        </mesh>
        <mesh position={[0.06, 0, 0]}>
          <sphereGeometry args={[0.085, 16, 16]} />
          <meshStandardMaterial color="#94A3B8" roughness={0.3} />
        </mesh>
      </group>

      {/* Hero Tritium Nucleus (1 Proton + 2 Neutrons) */}
      <group ref={tritRef} position={[-1.08, 0.84, 0]}>
        <mesh position={[0, 0.06, 0]}>
          <sphereGeometry args={[0.085, 16, 16]} />
          <meshStandardMaterial color="#EF4444" emissive="#DC2626" emissiveIntensity={0.6} />
        </mesh>
        <mesh position={[-0.065, -0.045, 0]}>
          <sphereGeometry args={[0.085, 16, 16]} />
          <meshStandardMaterial color="#94A3B8" roughness={0.3} />
        </mesh>
        <mesh position={[0.065, -0.045, 0]}>
          <sphereGeometry args={[0.085, 16, 16]} />
          <meshStandardMaterial color="#94A3B8" roughness={0.3} />
        </mesh>
      </group>

      {/* Produced Helium-4 Nucleus (2p + 2n) */}
      <group ref={heliumRef} visible={false}>
        {[
          { p: [-0.06, 0.06, 0.04] as [number, number, number], c: '#EF4444' },
          { p: [0.06, -0.06, 0.04] as [number, number, number], c: '#EF4444' },
          { p: [0.06, 0.06, -0.04] as [number, number, number], c: '#CBD5E1' },
          { p: [-0.06, -0.06, -0.04] as [number, number, number], c: '#CBD5E1' },
        ].map((nuc, idx) => (
          <mesh key={`he-${idx}`} position={nuc.p}>
            <sphereGeometry args={[0.082, 16, 16]} />
            <meshStandardMaterial color={nuc.c} emissive={nuc.c} emissiveIntensity={0.5} />
          </mesh>
        ))}
      </group>

      {/* Hero Ejected High-Energy Neutron */}
      <mesh ref={neutronRef} visible={false}>
        <sphereGeometry args={[0.085, 16, 16]} />
        <meshStandardMaterial color="#FDE047" emissive="#F59E0B" emissiveIntensity={2.4} />
      </mesh>

      {/* Expanding 17.6 MeV Shockwave Sphere */}
      <mesh ref={shockwaveRef} position={[0, 0.84, 1.08]} visible={false}>
        <sphereGeometry args={[0.55, 24, 24]} />
        <meshBasicMaterial
          ref={shockwaveMatRef}
          color="#38BDF8"
          transparent
          opacity={0.7}
          wireframe
        />
      </mesh>
      <pointLight ref={flashLightRef} position={[0, 0.84, 1.15]} color="#38BDF8" intensity={0} distance={8} />
    </group>
  );
};

export const FusionTokamak3D: React.FC<FusionTokamak3DProps> = (props) => {
  const [contextLost, setContextLost] = useState(false);
  const [isSoftwareGl, setIsSoftwareGl] = useState(false);

  if (contextLost) {
    return (
      <div className="w-full h-full bg-[#07080F] flex flex-col items-center justify-center p-4 text-center">
        <p className="text-xs font-semibold text-[#F4F1EA]">Konteks WebGL 3D Tokamak sedang dipulihkan</p>
        <button
          type="button"
          onClick={() => setContextLost(false)}
          className="mt-2 px-3 py-1 rounded-lg bg-[#FF8733] text-[#09090D] text-xs font-bold cursor-pointer"
        >
          Muat Ulang 3D
        </button>
      </div>
    );
  }

  return (
    <div className="relative w-full h-full bg-[#07080F] select-none">
      <Canvas
        shadows={!isSoftwareGl}
        dpr={isSoftwareGl ? 1 : [1, 2]}
        camera={{ position: [0.3, 2.35, 3.65], fov: 40 }}
        gl={{ antialias: !isSoftwareGl, powerPreference: 'high-performance' }}
        onCreated={({ gl }) => {
          setIsSoftwareGl(detectSoftwareWebGL(gl));
          const canvas = gl.domElement;
          const handleLost = (e: Event) => {
            e.preventDefault();
            setContextLost(true);
          };
          const handleRestored = () => setContextLost(false);
          canvas.addEventListener('webglcontextlost', handleLost, false);
          canvas.addEventListener('webglcontextrestored', handleRestored, false);
        }}
      >
        <color attach="background" args={['#07080F']} />
        <fog attach="fog" args={['#07080F', 9, 18]} />
        <StudioEnv />

        <hemisphereLight args={['#93C5FD', '#1E1B4B', 0.55]} />
        <directionalLight position={[4, 6, 4]} intensity={1.35} color="#FFF7ED" castShadow={!isSoftwareGl} />
        <directionalLight position={[-4, 3, -3]} intensity={0.65} color="#7DD3FC" />

        {/* Obsidian Bench */}
        <mesh position={[0, -0.05, 0]} receiveShadow>
          <cylinderGeometry args={[3.5, 3.7, 0.1, 48]} />
          <meshStandardMaterial color="#101320" roughness={0.65} metalness={0.25} />
        </mesh>

        <TokamakCoreScene {...props} />

        <OrbitControls
          makeDefault
          target={[0, 0.8, 0]}
          enablePan={false}
          enableDamping={!isSoftwareGl}
          dampingFactor={0.07}
          minDistance={2.4}
          maxDistance={7.2}
          maxPolarAngle={Math.PI / 2 - 0.06}
        />
      </Canvas>
      <div className="pointer-events-none absolute bottom-2 right-2.5 text-[10px] font-mono text-[#94A3B8]/90 bg-[#09090D]/85 px-2 py-0.5 rounded border border-white/10">
        Tokamak 3D · Seret putar · Gulir zoom
      </div>
    </div>
  );
};
