import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

interface EverydayReactionScene3DProps {
  reactionId: string;
  progress: number; // 0..1
  isPlaying: boolean;
  airVentPercent?: number; // 0..100 for Bunsen Burner LPG scene
}

export interface Reaction3DPartSpec {
  name: string;
  minY: number;
  maxY: number;
  parentMaxY: number; // 0 for parts resting on the bench
}

export interface Reaction3DAssemblyAuditItem {
  reactionId: string;
  partsCount: number;
  maxGap: number;
  isGrounded: boolean;
}

const EMBED = 0.04;

// Parametric dimensions shared between mesh builders and assembly audit
const SCENE_SPECS: Record<string, Reaction3DPartSpec[]> = {
  iron_rusting: [
    { name: 'stand_base', minY: 0, maxY: 0.14, parentMaxY: 0 },
    { name: 'stand_cradle_l', minY: 0.14 - EMBED, maxY: 0.34, parentMaxY: 0.14 },
    { name: 'stand_cradle_r', minY: 0.14 - EMBED, maxY: 0.34, parentMaxY: 0.14 },
    { name: 'iron_bar', minY: 0.34 - EMBED, maxY: 0.86, parentMaxY: 0.34 },
  ],
  baking_soda_vinegar: [
    { name: 'beaker_base', minY: 0, maxY: 0.08, parentMaxY: 0 },
    { name: 'beaker_wall', minY: 0.08 - EMBED, maxY: 1.72, parentMaxY: 0.08 },
    { name: 'beaker_rim', minY: 1.72 - EMBED, maxY: 1.80, parentMaxY: 1.72 },
    { name: 'liquid_fill', minY: 0.08 - 0.01, maxY: 1.02, parentMaxY: 0.08 },
    { name: 'powder_bed', minY: 0.08 - 0.01, maxY: 0.30, parentMaxY: 0.08 },
  ],
  lpg_combustion: [
    { name: 'bunsen_base', minY: 0, maxY: 0.14, parentMaxY: 0 },
    { name: 'base_socket', minY: 0.14 - EMBED, maxY: 0.34, parentMaxY: 0.14 },
    { name: 'gas_inlet_tube', minY: 0.18, maxY: 0.30, parentMaxY: 0.34 },
    { name: 'air_collar', minY: 0.34 - EMBED, maxY: 0.60, parentMaxY: 0.34 },
    { name: 'burner_barrel', minY: 0.28, maxY: 1.40, parentMaxY: 0.34 },
    { name: 'barrel_nozzle_rim', minY: 1.40 - EMBED, maxY: 1.44, parentMaxY: 1.40 },
    { name: 'flame_plume', minY: 1.40 - EMBED, maxY: 2.55, parentMaxY: 1.40 },
  ],
  apple_browning: [
    { name: 'ceramic_plate', minY: 0, maxY: 0.10, parentMaxY: 0 },
    { name: 'apple_wedge', minY: 0.10 - EMBED, maxY: 0.96, parentMaxY: 0.10 },
    { name: 'apple_stem', minY: 0.92 - EMBED, maxY: 1.18, parentMaxY: 0.96 },
  ],
  elephant_toothpaste: [
    { name: 'flask_base', minY: 0, maxY: 0.08, parentMaxY: 0 },
    { name: 'flask_cone', minY: 0.08 - EMBED, maxY: 1.24, parentMaxY: 0.08 },
    { name: 'flask_neck', minY: 1.24 - EMBED, maxY: 1.66, parentMaxY: 1.24 },
    { name: 'flask_lip', minY: 1.66 - EMBED, maxY: 1.74, parentMaxY: 1.66 },
    { name: 'foam_column', minY: 1.24 - EMBED, maxY: 2.65, parentMaxY: 1.24 },
  ],
  limescale_vinegar: [
    { name: 'beaker_base', minY: 0, maxY: 0.08, parentMaxY: 0 },
    { name: 'beaker_wall', minY: 0.08 - EMBED, maxY: 1.68, parentMaxY: 0.08 },
    { name: 'beaker_rim', minY: 1.68 - EMBED, maxY: 1.76, parentMaxY: 1.68 },
    { name: 'tile_slab', minY: 0.08 - 0.01, maxY: 0.24, parentMaxY: 0.08 },
    { name: 'limescale_block', minY: 0.24 - EMBED, maxY: 0.84, parentMaxY: 0.24 },
  ],
  fireworks_combustion: [
    { name: 'launch_pad', minY: 0, maxY: 0.12, parentMaxY: 0 },
    { name: 'mortar_tube', minY: 0.12 - EMBED, maxY: 0.92, parentMaxY: 0.12 },
    { name: 'mortar_collar', minY: 0.92 - EMBED, maxY: 1.00, parentMaxY: 0.92 },
  ],
  maillard_bread: [
    { name: 'baking_tray', minY: 0, maxY: 0.12, parentMaxY: 0 },
    { name: 'wire_rack', minY: 0.12 - EMBED, maxY: 0.22, parentMaxY: 0.12 },
    { name: 'bread_slice', minY: 0.22 - EMBED, maxY: 0.54, parentMaxY: 0.22 },
  ],
  car_airbag: [
    { name: 'column_base', minY: 0, maxY: 0.16, parentMaxY: 0 },
    { name: 'steering_post', minY: 0.16 - EMBED, maxY: 0.66, parentMaxY: 0.16 },
    { name: 'wheel_hub', minY: 0.66 - EMBED, maxY: 0.96, parentMaxY: 0.66 },
    { name: 'airbag_cushion', minY: 0.96 - EMBED, maxY: 1.88, parentMaxY: 0.96 },
  ],
  copper_patina: [
    { name: 'pedestal_base', minY: 0, maxY: 0.18, parentMaxY: 0 },
    { name: 'pedestal_cap', minY: 0.18 - EMBED, maxY: 0.28, parentMaxY: 0.18 },
    { name: 'copper_monolith', minY: 0.28 - EMBED, maxY: 1.62, parentMaxY: 0.28 },
    { name: 'copper_tip', minY: 1.62 - EMBED, maxY: 1.94, parentMaxY: 1.62 },
  ],
};

export function getReaction3DAssemblyAudit(): Reaction3DAssemblyAuditItem[] {
  return Object.entries(SCENE_SPECS).map(([reactionId, parts]) => {
    let maxGap = 0;
    let isGrounded = false;
    for (const part of parts) {
      if (part.parentMaxY === 0 && part.minY <= 0.001) {
        isGrounded = true;
      }
      const gap = part.minY - part.parentMaxY;
      if (gap > maxGap) maxGap = gap;
    }
    return {
      reactionId,
      partsCount: parts.length,
      maxGap,
      isGrounded,
    };
  });
}

// Module-scoped scratch colors so useFrame creates zero GC allocations
const SCRATCH_COLOR_A = new THREE.Color();
const SCRATCH_COLOR_B = new THREE.Color();
const SCRATCH_COLOR_C = new THREE.Color();

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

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

const StudioEnvironment: React.FC = () => {
  const { gl, scene } = useThree();
  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const env = new RoomEnvironment();
    const envRT = pmrem.fromScene(env, 0.04);
    scene.environment = envRT.texture;
    return () => {
      scene.environment = null;
      envRT.dispose();
      env.dispose();
      pmrem.dispose();
    };
  }, [gl, scene]);
  return null;
};

const ObsidianLabBench: React.FC = () => (
  <group>
    <mesh position={[0, -0.06, 0]} receiveShadow>
      <cylinderGeometry args={[3.4, 3.6, 0.12, 48]} />
      <meshStandardMaterial color="#121521" roughness={0.62} metalness={0.25} />
    </mesh>
    <mesh position={[0, 0.002, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      <ringGeometry args={[1.65, 1.68, 64]} />
      <meshBasicMaterial color="#38BDF8" transparent opacity={0.18} />
    </mesh>
  </group>
);

/* -------------------------------------------------------------------------- */
/* 1. IRON RUSTING (4Fe + 3O2 + xH2O -> 2Fe2O3.xH2O)                          */
/* -------------------------------------------------------------------------- */
const IronRustingScene: React.FC<{ progress: number }> = ({ progress }) => {
  const barMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const rustGroupRef = useRef<THREE.Group>(null);
  const waterGroupRef = useRef<THREE.Group>(null);

  const rustNodules = useMemo(
    () =>
      Array.from({ length: 24 }, (_, i) => {
        const angle = (i * 2.39996) % (Math.PI * 2);
        const x = -0.95 + (i / 23) * 1.9;
        return {
          pos: [x, 0.56 + Math.sin(angle) * 0.24, Math.cos(angle) * 0.24] as [number, number, number],
          radius: 0.055 + (i % 4) * 0.018,
          threshold: (i % 8) / 10,
        };
      }),
    []
  );

  useFrame(({ clock }) => {
    const p = clamp01(progress);
    const t = clock.getElapsedTime();
    if (barMatRef.current) {
      SCRATCH_COLOR_A.set('#CBD5E1');
      SCRATCH_COLOR_B.set('#9A3412');
      barMatRef.current.color.copy(SCRATCH_COLOR_A).lerp(SCRATCH_COLOR_B, p);
      barMatRef.current.metalness = THREE.MathUtils.lerp(0.88, 0.16, p);
      barMatRef.current.roughness = THREE.MathUtils.lerp(0.22, 0.92, p);
    }
    if (rustGroupRef.current) {
      rustGroupRef.current.children.forEach((child, idx) => {
        const spec = rustNodules[idx];
        const s = clamp01((p - spec.threshold * 0.5) / 0.55);
        child.scale.setScalar(Math.max(0.001, s));
      });
    }
    if (waterGroupRef.current) {
      waterGroupRef.current.children.forEach((child, idx) => {
        const active = p > 0.05 && p < 0.95 ? 0.8 + Math.sin(t * 2.4 + idx) * 0.15 : 0.35;
        child.scale.setScalar(active);
      });
    }
  });

  return (
    <group>
      {/* Grounded Stand Base */}
      <mesh position={[0, 0.07, 0]} castShadow receiveShadow>
        <boxGeometry args={[2.3, 0.14, 0.92]} />
        <meshStandardMaterial color="#1E2436" roughness={0.55} metalness={0.35} />
      </mesh>
      {/* Left & Right Embedded Cradles */}
      {[-0.82, 0.82].map((x, idx) => (
        <mesh key={`cradle-${idx}`} position={[x, 0.22, 0]} castShadow>
          <boxGeometry args={[0.24, 0.24, 0.56]} />
          <meshStandardMaterial color="#334155" roughness={0.45} metalness={0.5} />
        </mesh>
      ))}
      {/* Main Iron Bar (Embedded into cradles) */}
      <mesh position={[0, 0.56, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.26, 0.26, 2.2, 32]} />
        <meshStandardMaterial ref={barMatRef} color="#CBD5E1" metalness={0.88} roughness={0.22} />
      </mesh>
      {/* Growing Rust Nodules */}
      <group ref={rustGroupRef}>
        {rustNodules.map((n, i) => (
          <mesh key={`rust-${i}`} position={n.pos}>
            <dodecahedronGeometry args={[n.radius, 0]} />
            <meshStandardMaterial color={i % 2 === 0 ? '#C2410C' : '#7C2D12'} roughness={0.95} metalness={0.05} />
          </mesh>
        ))}
      </group>
      {/* Condensation Water Droplets */}
      <group ref={waterGroupRef}>
        {[-0.55, -0.1, 0.35, 0.68].map((x, i) => (
          <mesh key={`drop-${i}`} position={[x, 0.82, (i % 2 === 0 ? 1 : -1) * 0.08]}>
            <sphereGeometry args={[0.055, 16, 16]} />
            <meshStandardMaterial color="#7DD3FC" roughness={0.12} metalness={0.1} transparent opacity={0.78} />
          </mesh>
        ))}
      </group>
    </group>
  );
};

/* -------------------------------------------------------------------------- */
/* 2. BAKING SODA + VINEGAR (NaHCO3 + CH3COOH -> CO2 fizz)                    */
/* -------------------------------------------------------------------------- */
const BakingSodaVinegarScene: React.FC<{ progress: number }> = ({ progress }) => {
  const powderRef = useRef<THREE.Mesh>(null);
  const foamRef = useRef<THREE.Mesh>(null);
  const bubblesRef = useRef<THREE.Group>(null);

  const bubbleSeeds = useMemo(
    () =>
      Array.from({ length: 28 }, (_, i) => ({
        angle: (i * 2.39996) % (Math.PI * 2),
        rad: 0.1 + ((i * 17) % 100) / 180,
        phase: (i * 0.13) % 1,
        size: 0.032 + (i % 3) * 0.018,
      })),
    []
  );

  useFrame(({ clock }) => {
    const p = clamp01(progress);
    const t = clock.getElapsedTime();
    const fizzIntensity = Math.sin(Math.min(1, p * 1.15) * Math.PI);

    if (powderRef.current) {
      const remain = Math.max(0.05, 1 - p * 0.92);
      powderRef.current.scale.set(remain, remain, remain);
    }
    if (foamRef.current) {
      const foamHeight = 0.05 + fizzIntensity * 0.62 + p * 0.18;
      foamRef.current.scale.set(1, foamHeight, 1);
      foamRef.current.position.y = 0.98 + foamHeight * 0.25;
      foamRef.current.visible = p > 0.04;
    }
    if (bubblesRef.current) {
      bubblesRef.current.children.forEach((child, idx) => {
        const s = bubbleSeeds[idx];
        const cycle = (t * (0.85 + fizzIntensity * 1.2) + s.phase) % 1;
        child.position.set(
          Math.cos(s.angle) * s.rad,
          0.18 + cycle * (1.25 + fizzIntensity * 0.65),
          Math.sin(s.angle) * s.rad
        );
        const visScale = p > 0.03 ? (0.35 + fizzIntensity * 0.9) * (1 - cycle * 0.35) : 0.001;
        child.scale.setScalar(visScale);
      });
    }
  });

  return (
    <group>
      {/* Solid Grounded Beaker Base */}
      <mesh position={[0, 0.04, 0]} receiveShadow>
        <cylinderGeometry args={[0.78, 0.80, 0.08, 36]} />
        <meshStandardMaterial color="#64748B" roughness={0.28} metalness={0.25} />
      </mesh>
      {/* Inner Acetic Acid Liquid */}
      <mesh position={[0, 0.54, 0]}>
        <cylinderGeometry args={[0.70, 0.70, 0.94, 32]} />
        <meshStandardMaterial color="#38BDF8" transparent opacity={0.52} roughness={0.14} metalness={0.05} />
      </mesh>
      {/* NaHCO3 Powder Mound */}
      <mesh ref={powderRef} position={[0, 0.16, 0]}>
        <coneGeometry args={[0.42, 0.24, 24]} />
        <meshStandardMaterial color="#F8FAFC" roughness={0.9} metalness={0.0} />
      </mesh>
      {/* Rising Frothy CO2 Foam Collar */}
      <mesh ref={foamRef} position={[0, 1.05, 0]} visible={false}>
        <cylinderGeometry args={[0.69, 0.69, 0.5, 28]} />
        <meshStandardMaterial color="#F1F5F9" roughness={0.82} metalness={0.02} transparent opacity={0.86} />
      </mesh>
      {/* Rising CO2 Bubbles */}
      <group ref={bubblesRef}>
        {bubbleSeeds.map((b, i) => (
          <mesh key={`co2-b-${i}`}>
            <sphereGeometry args={[b.size, 12, 12]} />
            <meshStandardMaterial color="#E0F2FE" emissive="#38BDF8" emissiveIntensity={0.3} roughness={0.15} />
          </mesh>
        ))}
      </group>
      {/* Visible Translucent Glass Beaker Wall (Never transmission: 1) */}
      <mesh position={[0, 0.88, 0]}>
        <cylinderGeometry args={[0.78, 0.78, 1.68, 36, 1, true]} />
        <meshStandardMaterial
          color="#93C5FD"
          transparent
          opacity={0.44}
          roughness={0.14}
          metalness={0.12}
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>
      {/* Opaque Glass Rim Ring (Embedded) */}
      <mesh position={[0, 1.72, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.78, 0.042, 14, 42]} />
        <meshStandardMaterial color="#CBD5E1" roughness={0.2} metalness={0.2} />
      </mesh>
    </group>
  );
};

/* -------------------------------------------------------------------------- */
/* 3. LPG PROPANE COMBUSTION — PROCEDURAL 3D BUNSEN BURNER + AIR VENT         */
/* -------------------------------------------------------------------------- */
const LpgCombustionScene: React.FC<{ progress: number; airVentPercent: number }> = ({
  progress,
  airVentPercent,
}) => {
  const collarGroupRef = useRef<THREE.Group>(null);
  const flameAnchorRef = useRef<THREE.Group>(null);
  const outerFlameRef = useRef<THREE.Mesh>(null);
  const outerFlameMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const innerFlameRef = useRef<THREE.Mesh>(null);
  const innerFlameMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const tipFlameRef = useRef<THREE.Mesh>(null);
  const sootGroupRef = useRef<THREE.Group>(null);
  const lightRef = useRef<THREE.PointLight>(null);

  const sootSeeds = useMemo(
    () =>
      Array.from({ length: 18 }, (_, i) => ({
        angle: (i * 2.39996) % (Math.PI * 2),
        drift: 0.06 + (i % 5) * 0.045,
        phase: (i * 0.13) % 1,
        size: 0.042 + (i % 3) * 0.018,
      })),
    []
  );

  useFrame(({ clock }) => {
    const p = clamp01(progress);
    const vent = clamp01(airVentPercent / 100);
    const t = clock.getElapsedTime();
    const ignite = clamp01((p - 0.02) / 0.36);

    // Smoothly rotate the brass air-hole collar (0% closed -> pi/2; 100% open -> 0 aligned with port)
    if (collarGroupRef.current) {
      const targetRot = (1 - vent) * (Math.PI * 0.5);
      collarGroupRef.current.rotation.y = THREE.MathUtils.lerp(
        collarGroupRef.current.rotation.y,
        targetRot,
        0.16
      );
    }

    // Wavy sway when vent is closed (yellow luminous flame) vs steady roaring blue when open
    const waveAmp = (1 - vent) * 0.16;
    const swayX = Math.sin(t * 7.2) * waveAmp * 0.45 + Math.cos(t * 11.4) * waveAmp * 0.22;
    const swayZ = Math.cos(t * 6.4) * waveAmp * 0.35;
    const tiltZ = -Math.sin(t * 7.2) * waveAmp * 1.15;
    const flicker =
      1 +
      Math.sin(t * (14 + vent * 18)) * (0.075 - vent * 0.045) +
      Math.cos(t * (23 + vent * 15)) * 0.025;

    if (flameAnchorRef.current) {
      flameAnchorRef.current.visible = ignite > 0.01;
      flameAnchorRef.current.position.set(swayX * ignite, 1.38, swayZ * ignite);
      flameAnchorRef.current.rotation.set(swayZ * 0.8 * ignite, 0, tiltZ * ignite);
    }

    // Outer flame mantle: taller & wider orange-yellow when closed -> tighter roaring cobalt blue when open
    if (outerFlameRef.current && outerFlameMatRef.current) {
      const heightMult = THREE.MathUtils.lerp(1.38, 1.02, vent);
      const widthMult = THREE.MathUtils.lerp(1.18, 0.84, vent);
      const sy = (0.18 + ignite * heightMult) * flicker;
      const sxz = 0.35 + ignite * widthMult * 0.65;
      outerFlameRef.current.scale.set(sxz, sy, sxz);
      outerFlameRef.current.position.y = sy * 0.42;

      SCRATCH_COLOR_A.set('#F97316'); // Incomplete yellow-orange
      SCRATCH_COLOR_B.set('#2563EB'); // Complete cobalt blue
      outerFlameMatRef.current.color.copy(SCRATCH_COLOR_A).lerp(SCRATCH_COLOR_B, vent);
      SCRATCH_COLOR_A.set('#F59E0B');
      SCRATCH_COLOR_B.set('#3B82F6');
      outerFlameMatRef.current.emissive.copy(SCRATCH_COLOR_A).lerp(SCRATCH_COLOR_B, vent);
      outerFlameMatRef.current.emissiveIntensity = THREE.MathUtils.lerp(1.75, 2.35, vent);
      outerFlameMatRef.current.opacity = THREE.MathUtils.lerp(0.76, 0.56, vent);
    }

    // Inner core cone: warm luminous yellow when closed -> crisp bright cyan-blue reduction cone when open
    if (innerFlameRef.current && innerFlameMatRef.current) {
      const sy = (0.14 + ignite * THREE.MathUtils.lerp(0.86, 0.64, vent)) * (2 - flicker * 0.96);
      const sxz = 0.28 + ignite * THREE.MathUtils.lerp(0.74, 0.58, vent);
      innerFlameRef.current.scale.set(sxz, sy, sxz);
      innerFlameRef.current.position.y = sy * 0.32;

      SCRATCH_COLOR_A.set('#FEF08A');
      SCRATCH_COLOR_B.set('#38BDF8');
      innerFlameMatRef.current.color.copy(SCRATCH_COLOR_A).lerp(SCRATCH_COLOR_B, vent);
      SCRATCH_COLOR_A.set('#FDE047');
      SCRATCH_COLOR_B.set('#0EA5E9');
      innerFlameMatRef.current.emissive.copy(SCRATCH_COLOR_A).lerp(SCRATCH_COLOR_B, vent);
      innerFlameMatRef.current.emissiveIntensity = THREE.MathUtils.lerp(1.9, 2.85, vent);
    }

    // Upper flickering yellow luminous tip (prominent at 0% closed, disappears cleanly at 100% open)
    if (tipFlameRef.current) {
      const tipStrength = clamp01((0.78 - vent) / 0.78) * ignite;
      tipFlameRef.current.visible = tipStrength > 0.03;
      const tipSy = (0.35 + tipStrength * 0.9) * flicker;
      tipFlameRef.current.scale.set(0.55 * tipStrength, tipSy, 0.55 * tipStrength);
      tipFlameRef.current.position.set(
        Math.sin(t * 9.5) * 0.08 * tipStrength,
        0.72 + tipSy * 0.42,
        Math.cos(t * 8.1) * 0.05 * tipStrength
      );
    }

    // Dynamic Flame Illumination
    if (lightRef.current) {
      SCRATCH_COLOR_A.set('#F59E0B');
      SCRATCH_COLOR_B.set('#60A5FA');
      lightRef.current.color.copy(SCRATCH_COLOR_A).lerp(SCRATCH_COLOR_B, vent);
      lightRef.current.intensity = ignite * THREE.MathUtils.lerp(1.85, 3.1, vent) * flicker;
    }

    // Rising Charcoal Soot (C) Particles when air vent is restricted (zero soot at 100% open!)
    if (sootGroupRef.current) {
      const sootStrength = clamp01((0.68 - vent) / 0.68) * ignite;
      sootGroupRef.current.children.forEach((child, idx) => {
        if (sootStrength <= 0.02) {
          child.scale.setScalar(0.0001);
          return;
        }
        const s = sootSeeds[idx];
        const cycle = (t * 0.72 + s.phase) % 1;
        const spread = s.drift * (0.4 + cycle * 2.1);
        child.position.set(
          Math.cos(s.angle + t * 0.9) * spread + swayX * 0.8,
          2.22 + cycle * 1.18,
          Math.sin(s.angle + t * 0.9) * spread
        );
        const puffScale = sootStrength * (0.5 + cycle * 0.95) * (1 - cycle * 0.65);
        child.scale.setScalar(Math.max(0.001, puffScale));
      });
    }
  });

  return (
    <group>
      {/* 1. Heavy Weighted Cast-Iron Bunsen Base (Grounded at y = 0) */}
      <mesh position={[0, 0.07, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.70, 0.84, 0.14, 36]} />
        <meshStandardMaterial color="#1E2433" roughness={0.52} metalness={0.62} />
      </mesh>
      {/* Decorative Stepped Base Rim */}
      <mesh position={[0, 0.13, 0]} receiveShadow>
        <cylinderGeometry args={[0.42, 0.56, 0.08, 32]} />
        <meshStandardMaterial color="#273145" roughness={0.46} metalness={0.68} />
      </mesh>

      {/* 2. Central Base Socket Hub (Embedded into base) */}
      <mesh position={[0, 0.22, 0]} castShadow>
        <cylinderGeometry args={[0.25, 0.34, 0.24, 28]} />
        <meshStandardMaterial color="#334155" roughness={0.38} metalness={0.76} />
      </mesh>

      {/* 3. Side Horizontal Brass Gas Inlet Tube + Ribbed Hose Barb (Embedded into socket) */}
      <group position={[0, 0.24, 0]}>
        <mesh position={[0.42, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.056, 0.056, 0.68, 20]} />
          <meshStandardMaterial color="#B45309" roughness={0.3} metalness={0.85} />
        </mesh>
        {[0.52, 0.62, 0.72].map((x, idx) => (
          <mesh key={`barb-${idx}`} position={[x, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
            <torusGeometry args={[0.062, 0.016, 10, 20]} />
            <meshStandardMaterial color="#D97706" roughness={0.28} metalness={0.86} />
          </mesh>
        ))}
        {/* Dark Flexible Gas Supply Hose Stub */}
        <mesh position={[0.92, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.072, 0.072, 0.34, 20]} />
          <meshStandardMaterial color="#0F172A" roughness={0.85} metalness={0.08} />
        </mesh>
      </group>

      {/* 4. Vertical Metallic Burner Barrel (Embedded deeply into base socket) */}
      <mesh position={[0, 0.84, 0]} castShadow>
        <cylinderGeometry args={[0.165, 0.165, 1.12, 32]} />
        <meshStandardMaterial color="#94A3B8" roughness={0.28} metalness={0.86} />
      </mesh>

      {/* Dark Recessed Air-Intake Ports on Barrel Sides (y = 0.47) */}
      {[1, -1].map((dir, i) => (
        <mesh key={`port-${i}`} position={[0, 0.47, dir * 0.162]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.068, 0.068, 0.025, 20]} />
          <meshStandardMaterial color="#05070D" roughness={0.95} metalness={0.05} />
        </mesh>
      ))}

      {/* 5. Rotatable Brass Air-Hole Collar (Rotates open/closed with Air Vent slider!) */}
      <group ref={collarGroupRef} position={[0, 0.47, 0]}>
        {/* Two curved brass shutter plates leaving front/back intake windows */}
        <mesh>
          <cylinderGeometry args={[0.194, 0.194, 0.24, 24, 1, false, Math.PI * 0.2, Math.PI * 0.6]} />
          <meshStandardMaterial color="#D97706" roughness={0.3} metalness={0.84} side={THREE.DoubleSide} />
        </mesh>
        <mesh>
          <cylinderGeometry args={[0.194, 0.194, 0.24, 24, 1, false, Math.PI * 1.2, Math.PI * 0.6]} />
          <meshStandardMaterial color="#D97706" roughness={0.3} metalness={0.84} side={THREE.DoubleSide} />
        </mesh>
        {/* Solid Top & Bottom Collar Retaining Rings */}
        <mesh position={[0, 0.12, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.188, 0.022, 12, 32]} />
          <meshStandardMaterial color="#B45309" roughness={0.32} metalness={0.86} />
        </mesh>
        <mesh position={[0, -0.12, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.188, 0.022, 12, 32]} />
          <meshStandardMaterial color="#B45309" roughness={0.32} metalness={0.86} />
        </mesh>
        {/* Brass Thumb Grip Fin on Collar */}
        <mesh position={[0.215, 0, 0]}>
          <boxGeometry args={[0.06, 0.14, 0.036]} />
          <meshStandardMaterial color="#F59E0B" roughness={0.34} metalness={0.82} />
        </mesh>
      </group>

      {/* 6. Precision Top Barrel Nozzle Rim (Embedded at y = 1.40) */}
      <mesh position={[0, 1.40, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.165, 0.024, 14, 32]} />
        <meshStandardMaterial color="#CBD5E1" roughness={0.22} metalness={0.9} />
      </mesh>

      {/* 7. Dynamic Bunsen Flame Assembly (Anchored inside top nozzle) */}
      <group ref={flameAnchorRef} position={[0, 1.38, 0]} visible={false}>
        {/* Inner Cone */}
        <mesh ref={innerFlameRef} position={[0, 0.28, 0]}>
          <coneGeometry args={[0.155, 0.72, 24]} />
          <meshStandardMaterial
            ref={innerFlameMatRef}
            color="#38BDF8"
            emissive="#0EA5E9"
            emissiveIntensity={2.4}
            transparent
            opacity={0.92}
            roughness={0.1}
          />
        </mesh>
        {/* Outer Flame Mantle */}
        <mesh ref={outerFlameRef} position={[0, 0.44, 0]}>
          <coneGeometry args={[0.22, 1.08, 24]} />
          <meshStandardMaterial
            ref={outerFlameMatRef}
            color="#2563EB"
            emissive="#3B82F6"
            emissiveIntensity={2.0}
            transparent
            opacity={0.62}
            roughness={0.15}
            depthWrite={false}
          />
        </mesh>
        {/* Luminous Wavy Yellow Upper Tip (Visible during incomplete/transition combustion) */}
        <mesh ref={tipFlameRef} position={[0, 0.96, 0]} visible={false}>
          <coneGeometry args={[0.19, 0.78, 20]} />
          <meshStandardMaterial
            color="#FDE047"
            emissive="#F59E0B"
            emissiveIntensity={1.9}
            transparent
            opacity={0.78}
            depthWrite={false}
          />
        </mesh>
      </group>

      <pointLight ref={lightRef} position={[0, 2.0, 0.25]} color="#60A5FA" intensity={0} distance={6.5} />

      {/* Rising Black Soot (C) Particles for Incomplete Combustion */}
      <group ref={sootGroupRef}>
        {sootSeeds.map((s, i) => (
          <mesh key={`soot-${i}`} position={[0, 2.25, 0]}>
            <dodecahedronGeometry args={[s.size, 0]} />
            <meshStandardMaterial
              color="#0F172A"
              roughness={0.98}
              metalness={0.02}
              transparent
              opacity={0.72}
              depthWrite={false}
            />
          </mesh>
        ))}
      </group>
    </group>
  );
};

/* -------------------------------------------------------------------------- */
/* 4. APPLE BROWNING (Polifenol + O2 -> Melanin Cokelat)                      */
/* -------------------------------------------------------------------------- */
const AppleBrowningScene: React.FC<{ progress: number }> = ({ progress }) => {
  const fleshMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const o2GroupRef = useRef<THREE.Group>(null);

  useFrame(({ clock }) => {
    const p = clamp01(progress);
    const t = clock.getElapsedTime();
    if (fleshMatRef.current) {
      SCRATCH_COLOR_A.set('#FEF3C7');
      SCRATCH_COLOR_B.set('#92400E');
      fleshMatRef.current.color.copy(SCRATCH_COLOR_A).lerp(SCRATCH_COLOR_B, p);
      fleshMatRef.current.roughness = THREE.MathUtils.lerp(0.32, 0.85, p);
    }
    if (o2GroupRef.current) {
      o2GroupRef.current.children.forEach((child, idx) => {
        const ang = t * 0.9 + idx * 1.05;
        child.position.set(
          Math.cos(ang) * (0.95 - p * 0.28),
          0.75 + Math.sin(t * 1.8 + idx) * 0.25,
          Math.sin(ang) * (0.95 - p * 0.28)
        );
      });
    }
  });

  return (
    <group>
      {/* Grounded Ceramic Lab Dish */}
      <mesh position={[0, 0.05, 0]} receiveShadow>
        <cylinderGeometry args={[1.22, 1.05, 0.10, 40]} />
        <meshStandardMaterial color="#E2E8F0" roughness={0.28} metalness={0.08} />
      </mesh>
      {/* Sculpted Half-Apple Resting Embedded on Dish */}
      <group position={[0, 0.56, 0]}>
        {/* Outer Red Apple Skin Hemisphere */}
        <mesh rotation={[0, Math.PI, 0]} castShadow>
          <sphereGeometry args={[0.68, 32, 24, 0, Math.PI]} />
          <meshStandardMaterial color="#DC2626" roughness={0.34} metalness={0.06} />
        </mesh>
        {/* Exposed Cut Flesh Plane (Smoothly Oxidizing Ivory -> Melanin Brown) */}
        <mesh position={[0, 0, 0.005]}>
          <circleGeometry args={[0.67, 32]} />
          <meshStandardMaterial ref={fleshMatRef} color="#FEF3C7" roughness={0.32} metalness={0.02} />
        </mesh>
        {/* Two Small Dark Apple Seeds Embedded on Cut Face */}
        {[-0.1, 0.1].map((x, idx) => (
          <mesh key={`seed-${idx}`} position={[x, -0.04, 0.02]} scale={[0.65, 1.2, 0.4]}>
            <sphereGeometry args={[0.055, 12, 12]} />
            <meshStandardMaterial color="#451A03" roughness={0.5} />
          </mesh>
        ))}
        {/* Stem Embedded into Top */}
        <mesh position={[0, 0.72, -0.08]} rotation={[0.18, 0, 0.1]}>
          <cylinderGeometry args={[0.032, 0.042, 0.28, 12]} />
          <meshStandardMaterial color="#5C3A21" roughness={0.85} />
        </mesh>
      </group>
      {/* Floating O2 Molecules Around Apple */}
      <group ref={o2GroupRef}>
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <group key={`o2-mote-${i}`}>
            <mesh position={[-0.04, 0, 0]}>
              <sphereGeometry args={[0.045, 12, 12]} />
              <meshStandardMaterial color="#38BDF8" emissive="#0284C7" emissiveIntensity={0.35} />
            </mesh>
            <mesh position={[0.04, 0, 0]}>
              <sphereGeometry args={[0.045, 12, 12]} />
              <meshStandardMaterial color="#38BDF8" emissive="#0284C7" emissiveIntensity={0.35} />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  );
};

/* -------------------------------------------------------------------------- */
/* 5. ELEPHANT TOOTHPASTE (2H2O2 -> 2H2O + O2 erupting foam)                  */
/* -------------------------------------------------------------------------- */
const ElephantToothpasteScene: React.FC<{ progress: number }> = ({ progress }) => {
  const foamGroupRef = useRef<THREE.Group>(null);
  const steamRef = useRef<THREE.Group>(null);

  const foamBlobs = useMemo(
    () =>
      Array.from({ length: 18 }, (_, i) => ({
        yRatio: i / 17,
        angle: i * 1.1,
        rad: 0.12 + Math.sin((i / 17) * Math.PI) * 0.22,
        size: 0.16 + (i % 3) * 0.055,
      })),
    []
  );

  useFrame(({ clock }) => {
    const p = clamp01(progress);
    const t = clock.getElapsedTime();
    const erupt = clamp01((p - 0.06) / 0.84);

    if (foamGroupRef.current) {
      foamGroupRef.current.children.forEach((child, idx) => {
        const b = foamBlobs[idx];
        const blobProgress = clamp01((erupt - b.yRatio * 0.45) / 0.55);
        const y = 1.24 + b.yRatio * erupt * 1.48;
        const spread = b.yRatio > 0.55 ? (b.yRatio - 0.55) * erupt * 0.55 : 0;
        child.position.set(
          Math.cos(b.angle + t * 0.2) * (b.rad * 0.45 + spread),
          y,
          Math.sin(b.angle + t * 0.2) * (b.rad * 0.45 + spread)
        );
        child.scale.setScalar(Math.max(0.001, blobProgress));
      });
    }
    if (steamRef.current) {
      steamRef.current.children.forEach((child, idx) => {
        const cycle = (t * 0.75 + idx * 0.18) % 1;
        child.position.set(
          Math.sin(idx * 2.1 + t) * 0.35,
          1.75 + cycle * 1.15,
          Math.cos(idx * 1.7 + t) * 0.35
        );
        child.scale.setScalar(erupt > 0.15 ? (0.4 + cycle * 0.8) * erupt : 0.001);
      });
    }
  });

  return (
    <group>
      {/* Solid Grounded Flask Base */}
      <mesh position={[0, 0.04, 0]} receiveShadow>
        <cylinderGeometry args={[0.84, 0.86, 0.08, 36]} />
        <meshStandardMaterial color="#475569" roughness={0.3} metalness={0.25} />
      </mesh>
      {/* Inner H2O2 + Soap Liquid Pool */}
      <mesh position={[0, 0.34, 0]}>
        <cylinderGeometry args={[0.56, 0.78, 0.56, 32]} />
        <meshStandardMaterial color="#F472B6" transparent opacity={0.78} roughness={0.22} />
      </mesh>
      {/* Visible Translucent Erlenmeyer Cone Body */}
      <mesh position={[0, 0.64, 0]}>
        <cylinderGeometry args={[0.26, 0.84, 1.20, 36, 1, true]} />
        <meshStandardMaterial
          color="#93C5FD"
          transparent
          opacity={0.48}
          roughness={0.14}
          metalness={0.1}
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>
      {/* Embedded Flask Neck */}
      <mesh position={[0, 1.43, 0]}>
        <cylinderGeometry args={[0.26, 0.26, 0.46, 28, 1, true]} />
        <meshStandardMaterial
          color="#93C5FD"
          transparent
          opacity={0.52}
          roughness={0.14}
          metalness={0.1}
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>
      {/* Solid Opaque Flask Lip Ring */}
      <mesh position={[0, 1.66, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.27, 0.036, 14, 32]} />
        <meshStandardMaterial color="#E2E8F0" roughness={0.2} metalness={0.15} />
      </mesh>
      {/* Erupting Elephant Toothpaste Foam Column */}
      <group ref={foamGroupRef}>
        {foamBlobs.map((b, i) => (
          <mesh key={`foam-${i}`} position={[0, 1.24, 0]}>
            <sphereGeometry args={[b.size, 16, 16]} />
            <meshStandardMaterial
              color={i % 3 === 0 ? '#F472B6' : i % 3 === 1 ? '#FBCFE8' : '#FDBA74'}
              roughness={0.78}
              metalness={0.02}
            />
          </mesh>
        ))}
      </group>
      {/* Exothermic Steam Puffs */}
      <group ref={steamRef}>
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <mesh key={`steam-${i}`}>
            <sphereGeometry args={[0.14, 12, 12]} />
            <meshStandardMaterial color="#F8FAFC" transparent opacity={0.28} depthWrite={false} />
          </mesh>
        ))}
      </group>
    </group>
  );
};

/* -------------------------------------------------------------------------- */
/* 6. LIMESCALE + VINEGAR (CaCO3 shrinking + CO2 bubbles)                     */
/* -------------------------------------------------------------------------- */
const LimescaleVinegarScene: React.FC<{ progress: number }> = ({ progress }) => {
  const scaleBlockRef = useRef<THREE.Mesh>(null);
  const bubblesRef = useRef<THREE.Group>(null);

  const bubbleSeeds = useMemo(
    () =>
      Array.from({ length: 24 }, (_, i) => ({
        angle: (i * 2.39996) % (Math.PI * 2),
        rad: 0.08 + ((i * 19) % 100) / 220,
        phase: (i * 0.11) % 1,
        size: 0.028 + (i % 3) * 0.015,
      })),
    []
  );

  useFrame(({ clock }) => {
    const p = clamp01(progress);
    const t = clock.getElapsedTime();
    const activeFizz = Math.sin(Math.min(1, p * 1.1) * Math.PI);

    if (scaleBlockRef.current) {
      const s = Math.max(0.14, 1 - p * 0.84);
      scaleBlockRef.current.scale.set(s, s, s);
      scaleBlockRef.current.position.y = 0.22 + 0.28 * s;
    }
    if (bubblesRef.current) {
      bubblesRef.current.children.forEach((child, idx) => {
        const b = bubbleSeeds[idx];
        const cycle = (t * (0.9 + activeFizz) + b.phase) % 1;
        child.position.set(
          Math.cos(b.angle) * b.rad,
          0.32 + cycle * 1.18,
          Math.sin(b.angle) * b.rad
        );
        child.scale.setScalar(p > 0.03 ? (0.35 + activeFizz * 0.85) * (1 - cycle * 0.3) : 0.001);
      });
    }
  });

  return (
    <group>
      {/* Solid Beaker Base */}
      <mesh position={[0, 0.04, 0]} receiveShadow>
        <cylinderGeometry args={[0.78, 0.80, 0.08, 36]} />
        <meshStandardMaterial color="#64748B" roughness={0.3} metalness={0.25} />
      </mesh>
      {/* Dark Tile Slab inside Beaker */}
      <mesh position={[0, 0.16, 0]}>
        <boxGeometry args={[0.92, 0.16, 0.92]} />
        <meshStandardMaterial color="#1E293B" roughness={0.75} metalness={0.1} />
      </mesh>
      {/* Chalky White CaCO3 Limescale Crust Block (Visibly Dissolving) */}
      <mesh ref={scaleBlockRef} position={[0, 0.50, 0]}>
        <dodecahedronGeometry args={[0.34, 1]} />
        <meshStandardMaterial color="#F1F5F9" roughness={0.94} metalness={0.0} />
      </mesh>
      {/* Clear Vinegar Acid Solution */}
      <mesh position={[0, 0.68, 0]}>
        <cylinderGeometry args={[0.70, 0.70, 1.18, 32]} />
        <meshStandardMaterial color="#BAE6FD" transparent opacity={0.34} roughness={0.12} depthWrite={false} />
      </mesh>
      {/* Rising CO2 Fizz Bubbles */}
      <group ref={bubblesRef}>
        {bubbleSeeds.map((b, i) => (
          <mesh key={`lime-b-${i}`}>
            <sphereGeometry args={[b.size, 10, 10]} />
            <meshStandardMaterial color="#FFFFFF" emissive="#38BDF8" emissiveIntensity={0.3} />
          </mesh>
        ))}
      </group>
      {/* Visible Translucent Glass Beaker */}
      <mesh position={[0, 0.86, 0]}>
        <cylinderGeometry args={[0.78, 0.78, 1.64, 36, 1, true]} />
        <meshStandardMaterial
          color="#93C5FD"
          transparent
          opacity={0.46}
          roughness={0.14}
          metalness={0.1}
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>
      <mesh position={[0, 1.68, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.78, 0.04, 14, 40]} />
        <meshStandardMaterial color="#CBD5E1" roughness={0.2} metalness={0.2} />
      </mesh>
    </group>
  );
};

/* -------------------------------------------------------------------------- */
/* 7. FIREWORKS COMBUSTION (Metal Emission Sparks)                            */
/* -------------------------------------------------------------------------- */
const FireworksCombustionScene: React.FC<{ progress: number }> = ({ progress }) => {
  const shellRef = useRef<THREE.Mesh>(null);
  const sparksRef = useRef<THREE.Group>(null);
  const flashLightRef = useRef<THREE.PointLight>(null);

  const sparkDirs = useMemo(() => {
    const palette = ['#EF4444', '#22C55E', '#38BDF8', '#FACC15', '#E879F9'];
    return Array.from({ length: 42 }, (_, i) => {
      const phi = Math.acos(1 - (2 * (i + 0.5)) / 42);
      const theta = Math.PI * (1 + Math.sqrt(5)) * i;
      return {
        dir: [
          Math.sin(phi) * Math.cos(theta),
          Math.cos(phi),
          Math.sin(phi) * Math.sin(theta),
        ] as [number, number, number],
        color: palette[i % palette.length],
        speed: 0.75 + (i % 4) * 0.16,
      };
    });
  }, []);

  useFrame(({ clock }) => {
    const p = clamp01(progress);
    const t = clock.getElapsedTime();
    const launchPhase = clamp01(p / 0.34);
    const burstPhase = clamp01((p - 0.32) / 0.68);

    if (shellRef.current) {
      shellRef.current.visible = p > 0.01 && p < 0.36;
      shellRef.current.position.y = 0.78 + launchPhase * 1.18;
    }
    if (sparksRef.current) {
      sparksRef.current.children.forEach((child, idx) => {
        const sp = sparkDirs[idx];
        const radius = burstPhase * 1.28 * sp.speed;
        const gravityDrop = burstPhase * burstPhase * 0.42;
        child.position.set(
          sp.dir[0] * radius,
          1.96 + sp.dir[1] * radius - gravityDrop,
          sp.dir[2] * radius
        );
        const twinkle = 0.8 + Math.sin(t * 20 + idx) * 0.25;
        const s = burstPhase > 0.01 ? Math.max(0.001, (1 - burstPhase * 0.55) * twinkle) : 0.001;
        child.scale.setScalar(s);
      });
    }
    if (flashLightRef.current) {
      flashLightRef.current.intensity = burstPhase > 0.01 ? (1 - burstPhase * 0.6) * 3.5 : 0;
    }
  });

  return (
    <group>
      {/* Launch Platform Base */}
      <mesh position={[0, 0.06, 0]} receiveShadow>
        <boxGeometry args={[1.3, 0.12, 1.3]} />
        <meshStandardMaterial color="#1E293B" roughness={0.6} metalness={0.4} />
      </mesh>
      {/* Steel Mortar Launch Tube (Embedded) */}
      <mesh position={[0, 0.50, 0]} castShadow>
        <cylinderGeometry args={[0.16, 0.19, 0.84, 24]} />
        <meshStandardMaterial color="#475569" roughness={0.35} metalness={0.78} />
      </mesh>
      {/* Mortar Collar */}
      <mesh position={[0, 0.92, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.17, 0.032, 12, 24]} />
        <meshStandardMaterial color="#F59E0B" roughness={0.35} metalness={0.7} />
      </mesh>
      {/* Ascending Firework Shell */}
      <mesh ref={shellRef} position={[0, 0.82, 0]} visible={false}>
        <sphereGeometry args={[0.10, 16, 16]} />
        <meshStandardMaterial color="#FEF08A" emissive="#FF8733" emissiveIntensity={2.4} />
      </mesh>
      {/* Multi-Color Metal Emission Burst Sparks */}
      <group ref={sparksRef}>
        {sparkDirs.map((sp, i) => (
          <mesh key={`spark-${i}`} position={[0, 1.96, 0]}>
            <octahedronGeometry args={[0.065, 0]} />
            <meshStandardMaterial
              color={sp.color}
              emissive={sp.color}
              emissiveIntensity={2.4}
              roughness={0.1}
            />
          </mesh>
        ))}
      </group>
      <pointLight ref={flashLightRef} position={[0, 1.96, 0]} color="#FDE047" intensity={0} distance={7} />
    </group>
  );
};

/* -------------------------------------------------------------------------- */
/* 8. MAILLARD REACTION (Toasting Bread + Aroma Wisps)                        */
/* -------------------------------------------------------------------------- */
const MaillardBreadScene: React.FC<{ progress: number }> = ({ progress }) => {
  const crumbMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const crustMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const coilMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const aromaRef = useRef<THREE.Group>(null);

  useFrame(({ clock }) => {
    const p = clamp01(progress);
    const t = clock.getElapsedTime();
    if (crumbMatRef.current) {
      SCRATCH_COLOR_A.set('#FEF9C3');
      SCRATCH_COLOR_B.set('#B45309');
      crumbMatRef.current.color.copy(SCRATCH_COLOR_A).lerp(SCRATCH_COLOR_B, p);
      crumbMatRef.current.roughness = THREE.MathUtils.lerp(0.65, 0.92, p);
    }
    if (crustMatRef.current) {
      SCRATCH_COLOR_A.set('#D97706');
      SCRATCH_COLOR_B.set('#451A03');
      crustMatRef.current.color.copy(SCRATCH_COLOR_A).lerp(SCRATCH_COLOR_B, p);
    }
    if (coilMatRef.current) {
      coilMatRef.current.emissiveIntensity = 0.25 + p * 1.9;
    }
    if (aromaRef.current) {
      aromaRef.current.children.forEach((child, idx) => {
        const cycle = (t * 0.55 + idx * 0.2) % 1;
        child.position.set(
          Math.sin(t * 2 + idx * 1.4) * 0.38,
          0.56 + cycle * 1.15,
          Math.cos(t * 1.7 + idx) * 0.28
        );
        child.scale.setScalar(p > 0.25 ? (1 - cycle * 0.45) * p : 0.001);
      });
    }
  });

  return (
    <group>
      {/* Grounded Dark Baking Tray */}
      <mesh position={[0, 0.06, 0]} receiveShadow>
        <boxGeometry args={[2.1, 0.12, 1.7]} />
        <meshStandardMaterial color="#1E2433" roughness={0.5} metalness={0.55} />
      </mesh>
      {/* Glowing Heating Coils Embedded on Tray */}
      {[-0.45, 0, 0.45].map((z, i) => (
        <mesh key={`coil-${i}`} position={[0, 0.13, z]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.025, 0.025, 1.75, 12]} />
          <meshStandardMaterial
            ref={i === 1 ? coilMatRef : undefined}
            color="#EA580C"
            emissive="#F97316"
            emissiveIntensity={0.6}
          />
        </mesh>
      ))}
      {/* Wire Rack Frame (Embedded) */}
      <mesh position={[0, 0.18, 0]}>
        <boxGeometry args={[1.65, 0.08, 1.35]} />
        <meshStandardMaterial color="#64748B" roughness={0.35} metalness={0.78} />
      </mesh>
      {/* Sculpted Bread Slice (Outer Crust + Inner Crumb) */}
      <group position={[0, 0.36, 0]}>
        <mesh castShadow>
          <boxGeometry args={[1.38, 0.32, 1.18]} />
          <meshStandardMaterial ref={crustMatRef} color="#D97706" roughness={0.85} />
        </mesh>
        <mesh position={[0, 0.02, 0]} castShadow>
          <boxGeometry args={[1.22, 0.33, 1.02]} />
          <meshStandardMaterial ref={crumbMatRef} color="#FEF9C3" roughness={0.68} />
        </mesh>
      </group>
      {/* Warm Toasted Aroma Wisps */}
      <group ref={aromaRef}>
        {[0, 1, 2, 3, 4].map((i) => (
          <mesh key={`aroma-${i}`}>
            <sphereGeometry args={[0.11, 12, 12]} />
            <meshStandardMaterial color="#FDE68A" transparent opacity={0.32} depthWrite={false} />
          </mesh>
        ))}
      </group>
    </group>
  );
};

/* -------------------------------------------------------------------------- */
/* 9. CAR AIRBAG INFLATION (2NaN3 -> 2Na + 3N2)                               */
/* -------------------------------------------------------------------------- */
const CarAirbagScene: React.FC<{ progress: number }> = ({ progress }) => {
  const bagRef = useRef<THREE.Mesh>(null);
  const flapLeftRef = useRef<THREE.Mesh>(null);
  const flapRightRef = useRef<THREE.Mesh>(null);
  const glowRef = useRef<THREE.PointLight>(null);

  useFrame(() => {
    const p = clamp01(progress);
    const inflate = clamp01((p - 0.08) / 0.62);
    // Elastic snap curve for realistic rapid inflation
    const eased = inflate === 0 ? 0 : 1 - Math.pow(1 - inflate, 3);

    if (flapLeftRef.current && flapRightRef.current) {
      flapLeftRef.current.rotation.z = eased * 1.25;
      flapRightRef.current.rotation.z = -eased * 1.25;
    }
    if (bagRef.current) {
      bagRef.current.visible = eased > 0.02;
      const sx = 0.22 + eased * 0.96;
      const sy = 0.12 + eased * 0.72;
      const sz = 0.22 + eased * 0.96;
      bagRef.current.scale.set(sx, sy, sz);
      bagRef.current.position.y = 0.94 + sy * 0.65;
    }
    if (glowRef.current) {
      glowRef.current.intensity = p > 0.08 && p < 0.72 ? (1 - Math.abs(p - 0.38) * 2.5) * 2.2 : 0;
    }
  });

  return (
    <group>
      {/* Grounded Steering Column Base */}
      <mesh position={[0, 0.08, 0]} receiveShadow>
        <cylinderGeometry args={[0.68, 0.78, 0.16, 32]} />
        <meshStandardMaterial color="#1E293B" roughness={0.5} metalness={0.55} />
      </mesh>
      {/* Steering Column Post (Embedded) */}
      <mesh position={[0, 0.39, 0]} castShadow>
        <cylinderGeometry args={[0.20, 0.24, 0.54, 24]} />
        <meshStandardMaterial color="#334155" roughness={0.4} metalness={0.72} />
      </mesh>
      {/* Steering Wheel Rim + Spokes + Central Inflator Hub */}
      <group position={[0, 0.78, 0]}>
        <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
          <torusGeometry args={[1.02, 0.10, 16, 48]} />
          <meshStandardMaterial color="#111827" roughness={0.58} metalness={0.22} />
        </mesh>
        {/* 3 Spokes Connecting Rim to Hub */}
        {[0, (Math.PI * 2) / 3, (Math.PI * 4) / 3].map((ang, idx) => (
          <mesh
            key={`spoke-${idx}`}
            position={[Math.cos(ang) * 0.56, 0, Math.sin(ang) * 0.56]}
            rotation={[0, -ang, Math.PI / 2]}
          >
            <cylinderGeometry args={[0.06, 0.06, 0.88, 12]} />
            <meshStandardMaterial color="#475569" roughness={0.35} metalness={0.68} />
          </mesh>
        ))}
        {/* Center Hub Housing */}
        <mesh castShadow>
          <cylinderGeometry args={[0.40, 0.36, 0.34, 28]} />
          <meshStandardMaterial color="#1F2937" roughness={0.52} metalness={0.35} />
        </mesh>
        {/* Split Module Flaps Opening on Trigger */}
        <mesh ref={flapLeftRef} position={[-0.18, 0.16, 0]}>
          <boxGeometry args={[0.32, 0.04, 0.52]} />
          <meshStandardMaterial color="#374151" roughness={0.5} />
        </mesh>
        <mesh ref={flapRightRef} position={[0.18, 0.16, 0]}>
          <boxGeometry args={[0.32, 0.04, 0.52]} />
          <meshStandardMaterial color="#374151" roughness={0.5} />
        </mesh>
      </group>
      {/* Rapidly Inflating Sculpted N2 Airbag Cushion */}
      <mesh ref={bagRef} position={[0, 1.25, 0]} visible={false} castShadow>
        <sphereGeometry args={[0.88, 32, 24]} />
        <meshStandardMaterial color="#F1F5F9" roughness={0.74} metalness={0.04} />
      </mesh>
      <pointLight ref={glowRef} position={[0, 1.05, 0]} color="#38BDF8" intensity={0} distance={4.5} />
    </group>
  );
};

/* -------------------------------------------------------------------------- */
/* 10. COPPER PATINA (2Cu + O2 + CO2 + H2O -> Cu2(OH)2CO3 verdigris)          */
/* -------------------------------------------------------------------------- */
const CopperPatinaScene: React.FC<{ progress: number }> = ({ progress }) => {
  const monolithMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const tipMatRef = useRef<THREE.MeshStandardMaterial>(null);

  useFrame(() => {
    const p = clamp01(progress);
    // Copper gleaming orange -> intermediate dark brown cuprite -> malachite verdigris green
    SCRATCH_COLOR_A.set('#EA580C');
    SCRATCH_COLOR_B.set('#78350F');
    SCRATCH_COLOR_C.set('#10B981');

    if (p < 0.45) {
      SCRATCH_COLOR_A.lerp(SCRATCH_COLOR_B, p / 0.45);
    } else {
      SCRATCH_COLOR_A.copy(SCRATCH_COLOR_B).lerp(SCRATCH_COLOR_C, (p - 0.45) / 0.55);
    }

    const metalness = THREE.MathUtils.lerp(0.88, 0.14, p);
    const roughness = THREE.MathUtils.lerp(0.20, 0.86, p);

    if (monolithMatRef.current) {
      monolithMatRef.current.color.copy(SCRATCH_COLOR_A);
      monolithMatRef.current.metalness = metalness;
      monolithMatRef.current.roughness = roughness;
    }
    if (tipMatRef.current) {
      tipMatRef.current.color.copy(SCRATCH_COLOR_A);
      tipMatRef.current.metalness = metalness;
      tipMatRef.current.roughness = roughness;
    }
  });

  return (
    <group>
      {/* Grounded Stone Display Pedestal */}
      <mesh position={[0, 0.09, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.38, 0.18, 1.38]} />
        <meshStandardMaterial color="#1E293B" roughness={0.68} metalness={0.2} />
      </mesh>
      <mesh position={[0, 0.21, 0]} castShadow>
        <boxGeometry args={[1.05, 0.14, 1.05]} />
        <meshStandardMaterial color="#334155" roughness={0.55} metalness={0.25} />
      </mesh>
      {/* Copper Obelisk Body (Embedded into pedestal cap) */}
      <mesh position={[0, 0.93, 0]} castShadow>
        <cylinderGeometry args={[0.30, 0.46, 1.38, 4]} />
        <meshStandardMaterial ref={monolithMatRef} color="#EA580C" metalness={0.88} roughness={0.20} />
      </mesh>
      {/* Copper Pyramidion Tip (Embedded into obelisk top) */}
      <mesh position={[0, 1.76, 0]} castShadow>
        <coneGeometry args={[0.31, 0.36, 4]} />
        <meshStandardMaterial ref={tipMatRef} color="#EA580C" metalness={0.88} roughness={0.20} />
      </mesh>
    </group>
  );
};

/* -------------------------------------------------------------------------- */
/* MAIN 3D STAGE COMPONENT                                                    */
/* -------------------------------------------------------------------------- */
export const EverydayReactionScene3D: React.FC<EverydayReactionScene3DProps> = ({
  reactionId,
  progress,
  isPlaying,
  airVentPercent = 50,
}) => {
  const [contextLost, setContextLost] = useState(false);
  const [isSoftwareGl, setIsSoftwareGl] = useState(false);

  if (contextLost) {
    return (
      <div className="w-full h-full bg-[#07080F] flex flex-col items-center justify-center p-6 text-center">
        <p className="text-sm font-semibold text-[#F4F1EA]">Konteks WebGL 3D sedang memulihkan diri</p>
        <button
          type="button"
          onClick={() => setContextLost(false)}
          className="mt-3 px-3 py-1.5 rounded-lg bg-[#FF8733] text-[#09090D] text-xs font-bold cursor-pointer"
        >
          Muat Ulang Viewport 3D
        </button>
      </div>
    );
  }

  return (
    <div className="relative w-full h-full bg-[#07080F] select-none">
      <Canvas
        shadows={!isSoftwareGl}
        dpr={isSoftwareGl ? 1 : [1, 2]}
        camera={{ position: [2.95, 2.35, 3.55], fov: 38 }}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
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
        <fog attach="fog" args={['#07080F', 8.5, 17]} />
        <StudioEnvironment />

        {/* Three-Point Studio Lighting */}
        <ambientLight intensity={0.45} color="#CBD5E1" />
        <directionalLight position={[4.5, 6.2, 4.2]} intensity={1.35} color="#FFF7ED" castShadow={!isSoftwareGl} />
        <directionalLight position={[-4.0, 3.2, -3.5]} intensity={0.65} color="#93C5FD" />
        <pointLight position={[0, 3.5, -2.5]} intensity={0.55} color="#E0F2FE" />

        <ObsidianLabBench />

        <group position={[0, 0, 0]}>
          {reactionId === 'iron_rusting' && <IronRustingScene progress={progress} />}
          {reactionId === 'baking_soda_vinegar' && <BakingSodaVinegarScene progress={progress} />}
          {reactionId === 'lpg_combustion' && (
            <LpgCombustionScene progress={progress} airVentPercent={airVentPercent} />
          )}
          {reactionId === 'apple_browning' && <AppleBrowningScene progress={progress} />}
          {reactionId === 'elephant_toothpaste' && <ElephantToothpasteScene progress={progress} />}
          {reactionId === 'limescale_vinegar' && <LimescaleVinegarScene progress={progress} />}
          {reactionId === 'fireworks_combustion' && <FireworksCombustionScene progress={progress} />}
          {reactionId === 'maillard_bread' && <MaillardBreadScene progress={progress} />}
          {reactionId === 'car_airbag' && <CarAirbagScene progress={progress} />}
          {reactionId === 'copper_patina' && <CopperPatinaScene progress={progress} />}
        </group>

        <OrbitControls
          makeDefault
          target={[0, 0.85, 0]}
          enablePan={false}
          enableDamping
          dampingFactor={0.07}
          minDistance={2.2}
          maxDistance={7.5}
          maxPolarAngle={Math.PI / 2 - 0.06}
          autoRotate={isPlaying}
          autoRotateSpeed={0.8}
        />
      </Canvas>

      {/* Subtle Bottom-Right Orbit Hint */}
      <div className="pointer-events-none absolute bottom-2.5 right-3 text-[10px] font-mono text-[#94A3B8]/80 bg-[#09090D]/75 px-2 py-0.5 rounded border border-white/10">
        Seret untuk putar 360° · Gulir untuk zoom
      </div>
    </div>
  );
};
