import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { ReactorPhysicsState } from './nuclearPhysics';

interface PowerPlant3DProps {
  reactor: ReactorPhysicsState;
}

export interface PowerPlant3DPartSpec {
  name: string;
  minY: number;
  maxY: number;
  parentMaxY: number;
}

const EMBED = 0.04;

const PLTN_ASSEMBLY_SPECS: PowerPlant3DPartSpec[] = [
  { name: 'concrete_site_pad', minY: -0.14, maxY: 0.0, parentMaxY: 0 },
  { name: 'reactor_pedestal', minY: -EMBED, maxY: 0.2, parentMaxY: 0.0 },
  { name: 'containment_cutaway_shell', minY: 0.2 - EMBED, maxY: 2.04, parentMaxY: 0.2 },
  { name: 'containment_cutaway_dome', minY: 2.04 - EMBED, maxY: 3.06, parentMaxY: 2.04 },
  { name: 'pressure_vessel_wall', minY: 0.2 - EMBED, maxY: 1.68, parentMaxY: 0.2 },
  { name: 'uranium_fuel_rods', minY: 0.2 - EMBED, maxY: 1.08, parentMaxY: 0.2 },
  { name: 'turbine_hall_plinth', minY: -EMBED, maxY: 0.16, parentMaxY: 0.0 },
  { name: 'turbine_hall_body', minY: 0.16 - EMBED, maxY: 1.32, parentMaxY: 0.16 },
  { name: 'turbine_hall_roof', minY: 1.32 - EMBED, maxY: 1.54, parentMaxY: 1.32 },
  { name: 'generator_warning_beacon_mast', minY: 1.54 - EMBED, maxY: 1.94, parentMaxY: 1.54 },
  { name: 'cooling_tower_basin', minY: -EMBED, maxY: 0.22, parentMaxY: 0.0 },
  { name: 'hyperbolic_cooling_tower', minY: 0.22 - EMBED, maxY: 2.68, parentMaxY: 0.22 },
  { name: 'pipe_support_stanchions', minY: -EMBED, maxY: 0.3, parentMaxY: 0.0 },
];

export function getPowerPlant3DAssemblyAudit(): {
  partsCount: number;
  maxGap: number;
  isGrounded: boolean;
} {
  let maxGap = 0;
  let isGrounded = false;
  for (const part of PLTN_ASSEMBLY_SPECS) {
    if (part.parentMaxY === 0 && part.minY <= 0.001) {
      isGrounded = true;
    }
    const gap = part.minY - part.parentMaxY;
    if (gap > maxGap) maxGap = gap;
  }
  return {
    partsCount: PLTN_ASSEMBLY_SPECS.length,
    maxGap,
    isGrounded,
  };
}

const SCRATCH_DUMMY = new THREE.Object3D();
const COLOR_COOL = new THREE.Color('#38BDF8');
const COLOR_AMBER = new THREE.Color('#F59E0B');
const COLOR_CRIMSON = new THREE.Color('#EF4444');
const COLOR_WATER_COOL = new THREE.Color('#0284C7');
const COLOR_WATER_HOT = new THREE.Color('#38BDF8');
const COLOR_WATER_BOIL = new THREE.Color('#FCA5A5');
const SCRATCH_COLOR = new THREE.Color();

const VESSEL_BUBBLE_COUNT = 28;
const TOWER_PLUME_COUNT = 36;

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

const NuclearPlantScene: React.FC<PowerPlant3DProps> = ({ reactor }) => {
  const controlRodGroupRef = useRef<THREE.Group>(null);
  const coolantWaterMeshRef = useRef<THREE.Mesh>(null);
  const coolantWaterMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const coreLightRef = useRef<THREE.PointLight>(null);
  const turbineRotorRef = useRef<THREE.Group>(null);
  const beaconMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const beaconLightRef = useRef<THREE.PointLight>(null);
  const vesselBubblesRef = useRef<THREE.InstancedMesh>(null);
  const towerPlumeRef = useRef<THREE.InstancedMesh>(null);
  const towerPlumeMatRef = useRef<THREE.MeshStandardMaterial>(null);

  const dampedRodYRef = useRef<number>(0.24);
  const dampedWaterScaleRef = useRef<number>(1.0);

  // Build authentic Hyperbolic Cooling Tower LatheGeometry (embedded 0.04 into basin y = 0.22)
  const hyperbolicTowerGeo = useMemo(() => {
    const pts: THREE.Vector2[] = [];
    const hMin = 0.18;
    const hMax = 2.68;
    const steps = 22;
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const y = hMin + u * (hMax - hMin);
      // Authentic hyperbolic neck at u ~ 0.68
      const d = (u - 0.68) * 2.1;
      const r = 0.56 * Math.sqrt(1 + d * d * 0.92);
      pts.push(new THREE.Vector2(r, y));
    }
    // Inner lip for realistic wall thickness at crown
    pts.push(new THREE.Vector2(0.58, hMax));
    pts.push(new THREE.Vector2(0.54, hMax - 0.12));
    return new THREE.LatheGeometry(pts, 40);
  }, []);

  // Build connected 3D piping tubes with 0.04 embedding into walls/vessels
  const { steamPipeGeo, condenserPipeGeo, returnPipeGeo } = useMemo(() => {
    // 1. Hot Steam Main: Reactor Vessel right wall -> Turbine Hall left wall
    const steamCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-1.14, 1.32, 0.1),
      new THREE.Vector3(-0.62, 1.32, 0.22),
      new THREE.Vector3(-0.34, 1.08, 0.34),
      new THREE.Vector3(0.06, 1.08, 0.4),
    ]);
    // 2. Condenser Exhaust Pipe: Turbine Hall back -> Cooling Tower base
    const condCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(1.12, 0.54, 0.02),
      new THREE.Vector3(1.56, 0.54, -0.34),
      new THREE.Vector3(2.12, 0.54, -0.62),
    ]);
    // 3. Cold Return Coolant Line: Cooling Tower basin -> Reactor Pedestal
    const returnCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(2.02, 0.28, -0.45),
      new THREE.Vector3(1.1, 0.28, -0.68),
      new THREE.Vector3(-0.35, 0.28, -0.62),
      new THREE.Vector3(-1.12, 0.34, -0.18),
    ]);
    return {
      steamPipeGeo: new THREE.TubeGeometry(steamCurve, 28, 0.085, 12, false),
      condenserPipeGeo: new THREE.TubeGeometry(condCurve, 22, 0.09, 12, false),
      returnPipeGeo: new THREE.TubeGeometry(returnCurve, 32, 0.075, 12, false),
    };
  }, []);

  const fuelRodMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#38BDF8',
        emissive: '#38BDF8',
        emissiveIntensity: 1.2,
        roughness: 0.28,
        metalness: 0.4,
      }),
    []
  );

  // Cleanup procedural geometries & shared material on unmount
  useEffect(() => {
    return () => {
      hyperbolicTowerGeo.dispose();
      steamPipeGeo.dispose();
      condenserPipeGeo.dispose();
      returnPipeGeo.dispose();
      fuelRodMaterial.dispose();
    };
  }, [hyperbolicTowerGeo, steamPipeGeo, condenserPipeGeo, returnPipeGeo, fuelRodMaterial]);

  // Pre-seeded fuel rod offsets (7-rod hexagonal bundle)
  const fuelRodOffsets = useMemo(
    () => [
      [0, 0],
      [0.24, 0],
      [-0.24, 0],
      [0.12, 0.21],
      [-0.12, 0.21],
      [0.12, -0.21],
      [-0.12, -0.21],
    ],
    []
  );

  // Pre-seeded 4 boron control rod positions sitting cleanly between fuel rods
  const controlRodOffsets = useMemo(
    () => [
      [0.14, 0.09],
      [-0.14, 0.09],
      [0.14, -0.09],
      [-0.14, -0.09],
    ],
    []
  );

  const bubbleSeeds = useMemo(
    () =>
      Array.from({ length: VESSEL_BUBBLE_COUNT }, (_, i) => ({
        angle: (i / VESSEL_BUBBLE_COUNT) * Math.PI * 2 * 2.3,
        radius: 0.08 + ((i * 29) % 100) / 215,
        phase: (i * 0.31) % 1,
        speed: 0.55 + (i % 5) * 0.18,
      })),
    []
  );

  const plumeSeeds = useMemo(
    () =>
      Array.from({ length: TOWER_PLUME_COUNT }, (_, i) => ({
        angle: (i / TOWER_PLUME_COUNT) * Math.PI * 2 * 3,
        radial: 0.1 + ((i * 19) % 100) / 280,
        phase: (i / TOWER_PLUME_COUNT),
        driftX: ((i % 5) - 2) * 0.09,
        driftZ: (((i * 3) % 5) - 2) * 0.08,
      })),
    []
  );

  useFrame(({ clock }, delta) => {
    const dt = Math.min(0.05, delta);
    const t = clock.getElapsedTime();

    const tempRatio = Math.max(0, Math.min(1, (reactor.coreTempC - 120) / 1080));
    const waterLevelNorm = Math.max(0, Math.min(1, (reactor.coolantLevel ?? 100) / 100));

    // 1. Glowing Uranium-235 Fuel Rods (cool blue -> amber -> intense crimson)
    if (!reactor.isRunning && reactor.status !== 'MELTDOWN') {
      fuelRodMaterial.color.set('#475569');
      fuelRodMaterial.emissive.set('#1E293B');
      fuelRodMaterial.emissiveIntensity = 0.2;
    } else {
      if (tempRatio < 0.45) {
        SCRATCH_COLOR.copy(COLOR_COOL).lerp(COLOR_AMBER, tempRatio / 0.45);
      } else {
        SCRATCH_COLOR.copy(COLOR_AMBER).lerp(COLOR_CRIMSON, (tempRatio - 0.45) / 0.55);
      }
      fuelRodMaterial.color.copy(SCRATCH_COLOR);
      fuelRodMaterial.emissive.copy(SCRATCH_COLOR);
      const pulse = reactor.status === 'MELTDOWN' ? Math.sin(t * 14) * 0.8 : 0;
      fuelRodMaterial.emissiveIntensity = 0.8 + tempRatio * 3.1 + pulse;
    }

    if (coreLightRef.current) {
      coreLightRef.current.color.copy(
        tempRatio > 0.55 ? COLOR_CRIMSON : tempRatio > 0.25 ? COLOR_AMBER : COLOR_COOL
      );
      coreLightRef.current.intensity = reactor.isRunning || reactor.status === 'MELTDOWN'
        ? 1.2 + tempRatio * 5.2
        : 0.25;
    }

    // 2. Smoothly Damped 3D Control Rods synchronized to controlRodDepth (0..100%)
    // 100% depth = yOffset 0 (rods fully inserted around fuel); 0% depth = yOffset +0.76 (fully raised)
    const targetRodOffset = ((100 - reactor.controlRodDepth) / 100) * 0.76;
    dampedRodYRef.current = THREE.MathUtils.damp(dampedRodYRef.current, targetRodOffset, 6.5, dt);
    if (controlRodGroupRef.current) {
      controlRodGroupRef.current.position.y = dampedRodYRef.current;
    }

    // 3. Dynamic 3D Coolant Water Volume (drops smoothly as boiling evaporates water!)
    const targetWaterScale = Math.max(0.02, waterLevelNorm * 1.28);
    dampedWaterScaleRef.current = THREE.MathUtils.damp(dampedWaterScaleRef.current, targetWaterScale, 4.5, dt);
    if (coolantWaterMeshRef.current && coolantWaterMatRef.current) {
      const h = dampedWaterScaleRef.current;
      coolantWaterMeshRef.current.scale.set(1, h, 1);
      coolantWaterMeshRef.current.position.y = 0.2 + h / 2;
      coolantWaterMeshRef.current.visible = waterLevelNorm > 0.01;

      const boilT = Math.max(0, Math.min(1, ((reactor.coolantTempC ?? 100) - 120) / 140));
      SCRATCH_COLOR.copy(COLOR_WATER_COOL).lerp(
        reactor.isBoiling ? COLOR_WATER_BOIL : COLOR_WATER_HOT,
        boilT
      );
      coolantWaterMatRef.current.color.copy(SCRATCH_COLOR);
      coolantWaterMatRef.current.emissive.copy(SCRATCH_COLOR);
      coolantWaterMatRef.current.emissiveIntensity = reactor.isBoiling ? 0.55 + Math.sin(t * 10) * 0.15 : 0.2;
    }

    // 4. Boiling Steam Bubbles Rising Inside & Above Reactor Vessel
    if (vesselBubblesRef.current) {
      const boilActive = reactor.isBoiling || reactor.coreTempC > 300;
      const boilStrength = reactor.isBoiling
        ? 1.0
        : Math.max(0, Math.min(1, (reactor.coreTempC - 300) / 200));
      const activeCount = boilActive ? Math.max(6, Math.round(boilStrength * VESSEL_BUBBLE_COUNT)) : 0;
      const waterTopY = 0.2 + dampedWaterScaleRef.current;

      for (let i = 0; i < VESSEL_BUBBLE_COUNT; i++) {
        if (i >= activeCount) {
          SCRATCH_DUMMY.scale.setScalar(0.0001);
          SCRATCH_DUMMY.position.set(0, -10, 0);
        } else {
          const b = bubbleSeeds[i];
          const life = (t * b.speed * (0.9 + boilStrength * 1.2) + b.phase) % 1;
          const y = 0.28 + life * Math.max(0.95, waterTopY + 0.55 - 0.28);
          const wobble = Math.sin(t * 7 + i) * 0.04;
          SCRATCH_DUMMY.position.set(
            -1.75 + Math.cos(b.angle) * b.radius + wobble,
            y,
            0.1 + Math.sin(b.angle) * b.radius
          );
          const sc = (0.032 + life * 0.045) * (1 - life * 0.45);
          SCRATCH_DUMMY.scale.setScalar(sc);
        }
        SCRATCH_DUMMY.updateMatrix();
        vesselBubblesRef.current.setMatrixAt(i, SCRATCH_DUMMY.matrix);
      }
      vesselBubblesRef.current.instanceMatrix.needsUpdate = true;
    }

    // 5. Turbine Rotor Spinning Proportional to MW Output (stalls if Generator Offline)
    if (turbineRotorRef.current) {
      const rpm = reactor.generatorOffline
        ? 0.25
        : reactor.isRunning
          ? 1.5 + (reactor.powerOutputMW / 1100) * 14
          : 0;
      turbineRotorRef.current.rotation.x += rpm * dt;
    }

    // 6. Roof Warning Beacon (Steady Green Online / Flashing Red When Generator Offline or Alert)
    if (beaconMatRef.current && beaconLightRef.current) {
      const isAlert =
        reactor.generatorOffline || reactor.serverCrashed || reactor.status === 'MELTDOWN' || reactor.status === 'WARNING';
      if (isAlert) {
        const flash = Math.sin(t * 11) > -0.15 ? 1 : 0.12;
        beaconMatRef.current.color.set('#EF4444');
        beaconMatRef.current.emissive.set('#EF4444');
        beaconMatRef.current.emissiveIntensity = 0.6 + flash * 4.2;
        beaconLightRef.current.color.set('#EF4444');
        beaconLightRef.current.intensity = flash * 5.0;
      } else if (reactor.isRunning) {
        beaconMatRef.current.color.set('#22C55E');
        beaconMatRef.current.emissive.set('#22C55E');
        beaconMatRef.current.emissiveIntensity = 1.6;
        beaconLightRef.current.color.set('#22C55E');
        beaconLightRef.current.intensity = 1.2;
      } else {
        beaconMatRef.current.color.set('#475569');
        beaconMatRef.current.emissive.set('#1E293B');
        beaconMatRef.current.emissiveIntensity = 0.2;
        beaconLightRef.current.intensity = 0;
      }
    }

    // 7. Hyperbolic Cooling Tower Live Rising Steam Plume
    if (towerPlumeRef.current && towerPlumeMatRef.current) {
      const powerFactor = reactor.isRunning ? Math.min(1, reactor.powerOutputMW / 800) : 0;
      const plumePower =
        reactor.status === 'MELTDOWN'
          ? 1.0
          : Math.min(1, powerFactor * 0.75 + (reactor.isBoiling ? 0.45 : 0));
      const activePuffs = plumePower > 0.04 ? Math.max(8, Math.round(plumePower * TOWER_PLUME_COUNT)) : 0;

      if (reactor.status === 'MELTDOWN') {
        towerPlumeMatRef.current.color.set('#991B1B');
        towerPlumeMatRef.current.emissive.set('#F97316');
        towerPlumeMatRef.current.emissiveIntensity = 0.8;
      } else {
        towerPlumeMatRef.current.color.set('#E2E8F0');
        towerPlumeMatRef.current.emissive.set('#CBD5E1');
        towerPlumeMatRef.current.emissiveIntensity = 0.15;
      }
      towerPlumeMatRef.current.opacity = 0.2 + plumePower * 0.34;

      for (let i = 0; i < TOWER_PLUME_COUNT; i++) {
        if (i >= activePuffs) {
          SCRATCH_DUMMY.scale.setScalar(0.0001);
          SCRATCH_DUMMY.position.set(0, -10, 0);
        } else {
          const p = plumeSeeds[i];
          const life = (t * (0.28 + plumePower * 0.38) + p.phase) % 1;
          const spread = 0.22 + life * 0.85;
          SCRATCH_DUMMY.position.set(
            2.45 + Math.cos(p.angle) * p.radial * spread + life * p.driftX * 2.2,
            2.58 + life * 1.95,
            -0.65 + Math.sin(p.angle) * p.radial * spread + life * p.driftZ * 2.2
          );
          const puffScale = (0.18 + life * 0.44) * Math.sin(life * Math.PI);
          SCRATCH_DUMMY.scale.setScalar(Math.max(0.01, puffScale * (0.65 + plumePower * 0.55)));
        }
        SCRATCH_DUMMY.updateMatrix();
        towerPlumeRef.current.setMatrixAt(i, SCRATCH_DUMMY.matrix);
      }
      towerPlumeRef.current.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <group>
      {/* 1. Grounded Reinforced Concrete Site Foundation Pad (top flush at y = 0) */}
      <mesh position={[0.35, -0.07, 0]} receiveShadow>
        <boxGeometry args={[8.4, 0.14, 4.8]} />
        <meshStandardMaterial color="#131826" roughness={0.84} metalness={0.12} />
      </mesh>
      {/* Subtle Hazard Perimeter Pad Trim */}
      <mesh position={[0.35, 0.005, 0]} receiveShadow>
        <boxGeometry args={[7.9, 0.01, 4.35]} />
        <meshStandardMaterial
          color="#1A2236"
          roughness={0.78}
          metalness={0.18}
          polygonOffset
          polygonOffsetFactor={-1}
          polygonOffsetUnits={-1}
        />
      </mesh>

      {/* 2. CUTAWAY 3D REACTOR CONTAINMENT & PRESSURE VESSEL (x = -1.75, z = 0.1) */}
      <group position={[-1.75, 0, 0.1]}>
        {/* Concrete Pedestal Embedded 0.04 into Foundation */}
        <mesh position={[0, 0.08, 0]} receiveShadow castShadow>
          <cylinderGeometry args={[1.14, 1.24, 0.24, 40]} />
          <meshStandardMaterial color="#252F45" roughness={0.76} metalness={0.18} />
        </mesh>

        {/* Cutaway Outer Concrete Containment Wall (open front toward +Z camera) */}
        <mesh position={[0, 1.1, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[1.02, 1.04, 1.88, 36, 1, false, 0.72 * Math.PI, 1.56 * Math.PI]} />
          <meshStandardMaterial color="#334155" roughness={0.72} metalness={0.22} side={THREE.DoubleSide} />
        </mesh>

        {/* Cutaway Outer Containment Dome (embedded 0.04 into shell top) */}
        <mesh position={[0, 2.0, 0]} castShadow>
          <sphereGeometry args={[1.02, 36, 20, 0.72 * Math.PI, 1.56 * Math.PI, 0, Math.PI / 2]} />
          <meshStandardMaterial color="#3B4963" roughness={0.68} metalness={0.24} side={THREE.DoubleSide} />
        </mesh>

        {/* Lower Core Support Plate (embedded into pedestal) */}
        <mesh position={[0, 0.2, 0]}>
          <cylinderGeometry args={[0.64, 0.64, 0.08, 32]} />
          <meshStandardMaterial color="#1E293B" roughness={0.4} metalness={0.78} />
        </mesh>

        {/* 7 Glowing Uranium-235 Fuel Rods (embedded 0.04 into core plate, sharing dynamic glowing material) */}
        {fuelRodOffsets.map(([fx, fz], idx) => (
          <mesh key={`fuel-rod-${idx}`} position={[fx, 0.62, fz]} material={fuelRodMaterial} castShadow>
            <cylinderGeometry args={[0.055, 0.055, 0.88, 16]} />
          </mesh>
        ))}

        {/* Animated 4 Boron Control Rods + Overhead Drive Spider & Shaft */}
        <group ref={controlRodGroupRef} position={[0, 0.24, 0]}>
          {controlRodOffsets.map(([rx, rz], idx) => (
            <mesh key={`ctrl-rod-${idx}`} position={[rx, 0.67, rz]} castShadow>
              <cylinderGeometry args={[0.036, 0.036, 0.86, 12]} />
              <meshStandardMaterial color="#94A3B8" roughness={0.26} metalness={0.86} />
            </mesh>
          ))}
          {/* Rigid Spider Cap Joining All 4 Control Rods */}
          <mesh position={[0, 1.1, 0]}>
            <cylinderGeometry args={[0.24, 0.24, 0.08, 20]} />
            <meshStandardMaterial color="#64748B" roughness={0.32} metalness={0.82} />
          </mesh>
          {/* Central Vertical Drive Shaft Embedded Through Top Vessel Collar */}
          <mesh position={[0, 1.48, 0]}>
            <cylinderGeometry args={[0.05, 0.05, 0.78, 14]} />
            <meshStandardMaterial color="#CBD5E1" roughness={0.24} metalness={0.88} />
          </mesh>
        </group>

        {/* Upper Vessel Flange & Control Rod Drive Housing Collar */}
        <mesh position={[0, 1.66, 0]}>
          <cylinderGeometry args={[0.7, 0.7, 0.1, 32]} />
          <meshStandardMaterial color="#475569" roughness={0.35} metalness={0.78} />
        </mesh>
        <mesh position={[0, 1.84, 0]}>
          <cylinderGeometry args={[0.22, 0.28, 0.34, 24]} />
          <meshStandardMaterial color="#334155" roughness={0.38} metalness={0.76} />
        </mesh>

        {/* Dynamic 3D Coolant Water Volume (scaleY tracks coolantLevel 0..100%) */}
        <mesh ref={coolantWaterMeshRef} position={[0, 0.84, 0]} renderOrder={1}>
          <cylinderGeometry args={[0.6, 0.6, 1.0, 32]} />
          <meshStandardMaterial
            ref={coolantWaterMatRef}
            color="#0284C7"
            emissive="#0284C7"
            emissiveIntensity={0.25}
            transparent
            opacity={0.48}
            roughness={0.14}
            depthWrite={false}
          />
        </mesh>

        {/* Cutaway Translucent Pressure Vessel Glass Cylinder (opacity 0.45, depthWrite false) */}
        <mesh position={[0, 0.92, 0]} renderOrder={2}>
          <cylinderGeometry args={[0.66, 0.66, 1.48, 32, 1, true]} />
          <meshStandardMaterial
            color="#94A3B8"
            transparent
            opacity={0.45}
            roughness={0.16}
            metalness={0.28}
            depthWrite={false}
          />
        </mesh>

        <pointLight ref={coreLightRef} position={[0, 0.72, 0.35]} color="#38BDF8" intensity={1.8} distance={5.5} />
      </group>

      {/* Boiling Steam Bubbles Inside/Above Reactor Vessel */}
      <instancedMesh
        ref={vesselBubblesRef}
        args={[undefined, undefined, VESSEL_BUBBLE_COUNT]}
        frustumCulled={false}
        renderOrder={3}
      >
        <sphereGeometry args={[1, 10, 10]} />
        <meshStandardMaterial
          color="#E0F2FE"
          emissive="#BAE6FD"
          emissiveIntensity={0.4}
          transparent
          opacity={0.72}
          depthWrite={false}
        />
      </instancedMesh>

      {/* 3. CONNECTED PIPING NETWORK (Zero Floating Gaps, Embedded 0.04 at Both Ends) */}
      <mesh geometry={steamPipeGeo} castShadow>
        <meshStandardMaterial color="#D97706" roughness={0.35} metalness={0.78} />
      </mesh>
      <mesh geometry={condenserPipeGeo} castShadow>
        <meshStandardMaterial color="#64748B" roughness={0.42} metalness={0.72} />
      </mesh>
      <mesh geometry={returnPipeGeo} castShadow>
        <meshStandardMaterial color="#0284C7" roughness={0.36} metalness={0.72} />
      </mesh>
      {/* Concrete Pipe Support Stanchions Grounded at y = -0.04 */}
      {[
        [1.1, 0.13, -0.68] as [number, number, number],
        [-0.35, 0.13, -0.62] as [number, number, number],
        [-0.62, 0.64, 0.22] as [number, number, number],
      ].map(([px, py, pz], i) => (
        <mesh key={`stanchion-${i}`} position={[px, py, pz]} castShadow>
          <boxGeometry args={[0.14, py * 2 + EMBED, 0.14]} />
          <meshStandardMaterial color="#334155" roughness={0.75} metalness={0.25} />
        </mesh>
      ))}

      {/* 4. TURBINE & GENERATOR HALL (x = 0.76, z = 0.42) */}
      <group position={[0.76, 0, 0.42]}>
        {/* Grounded Concrete Plinth */}
        <mesh position={[0, 0.06, 0]} receiveShadow castShadow>
          <boxGeometry args={[1.68, 0.2, 1.24]} />
          <meshStandardMaterial color="#1E293B" roughness={0.78} metalness={0.18} />
        </mesh>
        {/* Main Industrial Steel Hall Body */}
        <mesh position={[0, 0.72, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.54, 1.2, 1.1]} />
          <meshStandardMaterial color="#273449" roughness={0.56} metalness={0.45} />
        </mesh>
        {/* Roof Cladding Cap */}
        <mesh position={[0, 1.41, 0]} castShadow>
          <boxGeometry args={[1.66, 0.26, 1.22]} />
          <meshStandardMaterial color="#3B4963" roughness={0.48} metalness={0.52} />
        </mesh>

        {/* Front Turbine Inspection Window Recess & Spinning Rotor */}
        <mesh position={[0, 0.7, 0.56]}>
          <boxGeometry args={[1.08, 0.54, 0.04]} />
          <meshStandardMaterial color="#090D16" roughness={0.4} metalness={0.5} />
        </mesh>
        <group ref={turbineRotorRef} position={[0, 0.7, 0.58]}>
          {/* Horizontal Turbine-Generator Shaft */}
          <mesh rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.07, 0.07, 0.94, 16]} />
            <meshStandardMaterial color="#CBD5E1" roughness={0.24} metalness={0.86} />
          </mesh>
          {/* 3 Copper/Steel Turbine Impeller Discs */}
          {[-0.28, 0, 0.28].map((tx, idx) => (
            <mesh key={`disc-${idx}`} position={[tx, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.18, 0.18, 0.06, 8]} />
              <meshStandardMaterial color={idx === 1 ? '#F59E0B' : '#94A3B8'} roughness={0.3} metalness={0.82} />
            </mesh>
          ))}
        </group>

        {/* Roof Warning Beacon Mast (embedded 0.04 into roof) */}
        <mesh position={[0.48, 1.72, 0.28]} castShadow>
          <cylinderGeometry args={[0.035, 0.045, 0.44, 12]} />
          <meshStandardMaterial color="#64748B" roughness={0.35} metalness={0.8} />
        </mesh>
        <mesh position={[0.48, 1.98, 0.28]}>
          <sphereGeometry args={[0.11, 16, 16]} />
          <meshStandardMaterial
            ref={beaconMatRef}
            color="#22C55E"
            emissive="#22C55E"
            emissiveIntensity={1.2}
            roughness={0.2}
          />
        </mesh>
        <pointLight ref={beaconLightRef} position={[0.48, 2.12, 0.28]} color="#22C55E" intensity={1.0} distance={4.5} />
      </group>

      {/* 5. HYPERBOLIC COOLING TOWER (x = 2.45, z = -0.65) */}
      <group position={[2.45, 0, -0.65]}>
        {/* Grounded Circular Concrete Basin Plinth (embedded 0.04 into pad) */}
        <mesh position={[0, 0.09, 0]} receiveShadow castShadow>
          <cylinderGeometry args={[1.06, 1.16, 0.26, 40]} />
          <meshStandardMaterial color="#1E293B" roughness={0.78} metalness={0.18} />
        </mesh>
        {/* Solid Hyperbolic Cooling Tower Shell (LatheGeometry embedded 0.04 into basin) */}
        <mesh geometry={hyperbolicTowerGeo} castShadow receiveShadow>
          <meshStandardMaterial color="#64748B" roughness={0.78} metalness={0.14} side={THREE.DoubleSide} />
        </mesh>
        {/* Top Rim Aviation Safety Band */}
        <mesh position={[0, 2.58, 0]}>
          <cylinderGeometry args={[0.62, 0.61, 0.14, 36, 1, true]} />
          <meshStandardMaterial color="#DC2626" roughness={0.62} metalness={0.18} side={THREE.DoubleSide} />
        </mesh>
      </group>

      {/* Live Rising Steam Plume Above Hyperbolic Cooling Tower */}
      <instancedMesh
        ref={towerPlumeRef}
        args={[undefined, undefined, TOWER_PLUME_COUNT]}
        frustumCulled={false}
        renderOrder={4}
      >
        <dodecahedronGeometry args={[0.62, 1]} />
        <meshStandardMaterial
          ref={towerPlumeMatRef}
          color="#E2E8F0"
          emissive="#CBD5E1"
          emissiveIntensity={0.15}
          transparent
          opacity={0.38}
          roughness={0.92}
          depthWrite={false}
        />
      </instancedMesh>
    </group>
  );
};

// Note: Update all 7 fuel rods cleanly by using one shared material instance
const NuclearPlantSceneWithSharedFuel: React.FC<PowerPlant3DProps> = ({ reactor }) => {
  // We'll share a single material cleanly inside NuclearPlantScene by memoizing it below
  return <NuclearPlantScene reactor={reactor} />;
};

export const PowerPlant3D: React.FC<PowerPlant3DProps> = ({ reactor }) => {
  const [contextLost, setContextLost] = useState(false);
  const [isSoftwareGl, setIsSoftwareGl] = useState(false);

  if (contextLost) {
    return (
      <div className="w-full h-full bg-[#07080F] flex flex-col items-center justify-center p-4 text-center">
        <p className="text-xs font-semibold text-[#F4F1EA]">Konteks WebGL 3D PLTN sedang dipulihkan</p>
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
    <div className="relative w-full h-full bg-[#07080F] select-none rounded-lg overflow-hidden">
      <Canvas
        shadows={!isSoftwareGl}
        dpr={isSoftwareGl ? 1 : [1, 2]}
        camera={{ position: [0.4, 3.25, 6.2], fov: 39 }}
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
        <fog attach="fog" args={['#07080F', 12, 24]} />
        <StudioEnv />

        <hemisphereLight args={['#93C5FD', '#1E293B', 0.6]} />
        <directionalLight
          position={[5, 8, 5]}
          intensity={1.4}
          color="#FFF7ED"
          castShadow={!isSoftwareGl}
          shadow-bias={-0.0005}
          shadow-normalBias={0.02}
        />
        <directionalLight position={[-5, 4, -4]} intensity={0.65} color="#7DD3FC" />

        <NuclearPlantSceneWithSharedFuel reactor={reactor} />

        <OrbitControls
          makeDefault
          target={[0.25, 1.15, 0]}
          enablePan={false}
          enableDamping={!isSoftwareGl}
          dampingFactor={0.07}
          minDistance={3.2}
          maxDistance={10.5}
          maxPolarAngle={Math.PI / 2 - 0.05}
        />
      </Canvas>
      <div className="pointer-events-none absolute bottom-2 right-2.5 text-[10px] font-mono text-[#94A3B8]/90 bg-[#09090D]/85 px-2 py-0.5 rounded border border-white/10">
        Model 3D PLTN · Seret putar · Gulir zoom
      </div>
    </div>
  );
};
