import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { COOLANT_BOILING_POINT_C, ReactorPhysicsState } from './nuclearPhysics';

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

// Open-front cutaway math:
// CylinderGeometry uses x = r*sin(theta), z = r*cos(theta), so +Z (front) is theta = 0.
// Camera is at [0.4, 3.25, 6.2] -> line-of-sight from reactor [-1.75, 1.1, 0.1] is theta ≈ +0.11π.
// Solid back wall spans 1.25π (225°) from thetaStart = 0.48π (+X) around the back (-Z) to 1.73π (-X/+Z),
// leaving a wide 0.75π (135°) open-front cutaway window directly facing the camera!
// SphereGeometry uses x = -r*cos(phi)*sin(theta), z = r*sin(phi)*sin(theta),
// so phiStart = thetaStart + π/2 aligns the cutaway dome to the exact millimeter!
const CUTAWAY_THETA_START = 0.48 * Math.PI;
const CUTAWAY_THETA_LENGTH = 1.25 * Math.PI;
const CUTAWAY_DOME_PHI_START = CUTAWAY_THETA_START + Math.PI / 2;
const CUTAWAY_OPEN_THETA_START = CUTAWAY_THETA_START + CUTAWAY_THETA_LENGTH; // 1.73π
const CUTAWAY_OPEN_THETA_LENGTH = Math.PI * 2 - CUTAWAY_THETA_LENGTH; // 0.75π

const WATER_BASE_Y = 0.2;
const WATER_MAX_HEIGHT = 1.32;

const PLTN_ASSEMBLY_SPECS: PowerPlant3DPartSpec[] = [
  { name: 'concrete_site_pad', minY: -0.14, maxY: 0.0, parentMaxY: 0 },
  { name: 'reactor_pedestal', minY: -EMBED, maxY: 0.2, parentMaxY: 0.0 },
  { name: 'containment_cutaway_shell', minY: 0.2 - EMBED, maxY: 2.04, parentMaxY: 0.2 },
  { name: 'containment_cutaway_dome', minY: 2.04 - EMBED, maxY: 3.06, parentMaxY: 2.04 },
  { name: 'pressure_vessel_wall', minY: 0.2 - EMBED, maxY: 1.68, parentMaxY: 0.2 },
  { name: 'uranium_fuel_rods', minY: 0.2 - EMBED, maxY: 1.08, parentMaxY: 0.2 },
  { name: 'water_level_gauge_scale', minY: 0.2 - EMBED, maxY: 1.56, parentMaxY: 0.2 },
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
const COLOR_FUEL_WARM = new THREE.Color('#FB923C'); // Bright glowing orange
const COLOR_FUEL_HOT = new THREE.Color('#FF4500'); // Intense orange-red
const COLOR_FUEL_CRIT = new THREE.Color('#EF4444'); // Blazing crimson
const COLOR_WATER_CYAN = new THREE.Color('#0EA5E9'); // Luminous cyan-blue
const COLOR_WATER_TURQ = new THREE.Color('#22D3EE'); // Bright heated turquoise
const COLOR_WATER_BOIL = new THREE.Color('#CFFAFE'); // White-hot boiling cyan
const COLOR_WATER_EMISSIVE_COOL = new THREE.Color('#0284C7');
const COLOR_WATER_EMISSIVE_BOIL = new THREE.Color('#67E8F9');
const SCRATCH_COLOR = new THREE.Color();

const VESSEL_BUBBLE_COUNT = 36;
const TOWER_PLUME_COUNT = 38;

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

function createGaugeLabelTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    // Subtle dark backing strip
    ctx.fillStyle = 'rgba(7, 10, 18, 0.72)';
    ctx.fillRect(0, 0, 128, 512);
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.55)';
    ctx.lineWidth = 3;
    ctx.strokeRect(2, 2, 124, 508);

    const marks = [
      { label: '100%', y: 24 },
      { label: '75%', y: 146 },
      { label: '50%', y: 268 },
      { label: '25%', y: 390 },
    ];
    ctx.font = '800 28px monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    for (const m of marks) {
      ctx.fillStyle = '#38BDF8';
      ctx.fillRect(4, m.y - 3, 28, 6);
      ctx.fillStyle = '#F0F9FF';
      ctx.fillText(m.label, 38, m.y);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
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
  const meniscusGroupRef = useRef<THREE.Group>(null);
  const meniscusRingMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const coreLightRef = useRef<THREE.PointLight>(null);
  const turbineRotorRef = useRef<THREE.Group>(null);
  const beaconMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const beaconLightRef = useRef<THREE.PointLight>(null);
  const vesselBubblesRef = useRef<THREE.InstancedMesh>(null);
  const towerPlumeRef = useRef<THREE.InstancedMesh>(null);
  const towerPlumeMatRef = useRef<THREE.MeshStandardMaterial>(null);

  const dampedRodYRef = useRef<number>(0.24);
  const dampedWaterHeightRef = useRef<number>(WATER_MAX_HEIGHT);

  const gaugeTexture = useMemo(() => createGaugeLabelTexture(), []);

  // Build authentic Hyperbolic Cooling Tower LatheGeometry (embedded 0.04 into basin y = 0.22)
  const hyperbolicTowerGeo = useMemo(() => {
    const pts: THREE.Vector2[] = [];
    const hMin = 0.18;
    const hMax = 2.68;
    const steps = 24;
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const y = hMin + u * (hMax - hMin);
      const d = (u - 0.68) * 2.1;
      const r = 0.56 * Math.sqrt(1 + d * d * 0.92);
      pts.push(new THREE.Vector2(r, y));
    }
    pts.push(new THREE.Vector2(0.58, hMax));
    pts.push(new THREE.Vector2(0.53, hMax - 0.14));
    return new THREE.LatheGeometry(pts, 40);
  }, []);

  // Build connected 3D piping tubes with 0.04 embedding into walls/vessels
  const { steamPipeGeo, condenserPipeGeo, returnPipeGeo } = useMemo(() => {
    const steamCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-1.14, 1.32, 0.1),
      new THREE.Vector3(-0.62, 1.32, 0.22),
      new THREE.Vector3(-0.34, 1.08, 0.34),
      new THREE.Vector3(0.06, 1.08, 0.4),
    ]);
    const condCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(1.12, 0.54, 0.02),
      new THREE.Vector3(1.56, 0.54, -0.34),
      new THREE.Vector3(2.12, 0.54, -0.62),
    ]);
    const returnCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(2.02, 0.28, -0.45),
      new THREE.Vector3(1.1, 0.28, -0.68),
      new THREE.Vector3(-0.35, 0.28, -0.62),
      new THREE.Vector3(-1.12, 0.34, -0.18),
    ]);
    return {
      steamPipeGeo: new THREE.TubeGeometry(steamCurve, 28, 0.09, 12, false),
      condenserPipeGeo: new THREE.TubeGeometry(condCurve, 22, 0.09, 12, false),
      returnPipeGeo: new THREE.TubeGeometry(returnCurve, 32, 0.08, 12, false),
    };
  }, []);

  // Shared vibrant glowing material for all 7 uranium-235 fuel rods
  const fuelRodMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#FB923C',
        emissive: '#FF5500',
        emissiveIntensity: 1.8,
        roughness: 0.25,
        metalness: 0.32,
      }),
    []
  );

  useEffect(() => {
    return () => {
      hyperbolicTowerGeo.dispose();
      steamPipeGeo.dispose();
      condenserPipeGeo.dispose();
      returnPipeGeo.dispose();
      fuelRodMaterial.dispose();
      gaugeTexture.dispose();
    };
  }, [hyperbolicTowerGeo, steamPipeGeo, condenserPipeGeo, returnPipeGeo, fuelRodMaterial, gaugeTexture]);

  // 7-rod hexagonal uranium fuel bundle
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

  // 4 distinct metallic purple/silver boron control rods positioned cleanly between fuel rods
  const controlRodOffsets = useMemo(
    () => [
      [0.14, 0.1],
      [-0.14, 0.1],
      [0.14, -0.1],
      [-0.14, -0.1],
    ],
    []
  );

  // Cutaway edge positions for outer wall trim & vessel tick marks
  const rightCutX = Math.sin(CUTAWAY_THETA_START);
  const rightCutZ = Math.cos(CUTAWAY_THETA_START);
  const leftCutX = Math.sin(CUTAWAY_OPEN_THETA_START);
  const leftCutZ = Math.cos(CUTAWAY_OPEN_THETA_START);

  const bubbleSeeds = useMemo(
    () =>
      Array.from({ length: VESSEL_BUBBLE_COUNT }, (_, i) => ({
        angle: (i / VESSEL_BUBBLE_COUNT) * Math.PI * 2 * 2.7,
        radius: 0.08 + ((i * 29) % 100) / 195,
        phase: (i * 0.27) % 1,
        speed: 0.65 + (i % 5) * 0.22,
      })),
    []
  );

  const plumeSeeds = useMemo(
    () =>
      Array.from({ length: TOWER_PLUME_COUNT }, (_, i) => ({
        angle: (i / TOWER_PLUME_COUNT) * Math.PI * 2 * 3,
        radial: 0.1 + ((i * 19) % 100) / 280,
        phase: i / TOWER_PLUME_COUNT,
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
    const coolantTemp = reactor.coolantTempC ?? 32;

    // 1. Vibrant Glowing Orange-Red Uranium-235 Fuel Rods
    if (!reactor.isRunning && reactor.status !== 'MELTDOWN') {
      fuelRodMaterial.color.set('#EA580C');
      fuelRodMaterial.emissive.set('#9A3412');
      fuelRodMaterial.emissiveIntensity = 0.55;
    } else {
      if (tempRatio < 0.45) {
        SCRATCH_COLOR.copy(COLOR_FUEL_WARM).lerp(COLOR_FUEL_HOT, tempRatio / 0.45);
      } else {
        SCRATCH_COLOR.copy(COLOR_FUEL_HOT).lerp(COLOR_FUEL_CRIT, (tempRatio - 0.45) / 0.55);
      }
      fuelRodMaterial.color.copy(SCRATCH_COLOR);
      fuelRodMaterial.emissive.copy(SCRATCH_COLOR);
      const pulse = reactor.status === 'MELTDOWN' ? Math.sin(t * 14) * 1.1 : Math.sin(t * 3.5) * 0.18;
      fuelRodMaterial.emissiveIntensity = 1.6 + tempRatio * 3.0 + pulse;
    }

    // Warm internal reactor core pointLight intensifying strongly with core temperature
    if (coreLightRef.current) {
      coreLightRef.current.color.copy(
        tempRatio > 0.55 ? COLOR_FUEL_CRIT : tempRatio > 0.2 ? COLOR_FUEL_HOT : COLOR_FUEL_WARM
      );
      coreLightRef.current.intensity =
        reactor.isRunning || reactor.status === 'MELTDOWN' ? 2.4 + tempRatio * 6.5 : 0.85;
    }

    // 2. Smoothly Damped Metallic Purple/Silver Control Rods (0% raised .. 100% inserted)
    const targetRodOffset = ((100 - reactor.controlRodDepth) / 100) * 0.78;
    dampedRodYRef.current = THREE.MathUtils.damp(dampedRodYRef.current, targetRodOffset, 6.5, dt);
    if (controlRodGroupRef.current) {
      controlRodGroupRef.current.position.y = dampedRodYRef.current;
    }

    // 3. High-Contrast Dynamic 3D Coolant Water Cylinder + Glowing Top Meniscus Ring
    const targetWaterHeight = Math.max(0.025, waterLevelNorm * WATER_MAX_HEIGHT);
    dampedWaterHeightRef.current = THREE.MathUtils.damp(
      dampedWaterHeightRef.current,
      targetWaterHeight,
      5.0,
      dt
    );
    const h = dampedWaterHeightRef.current;
    const waterTopY = WATER_BASE_Y + h;

    if (coolantWaterMeshRef.current && coolantWaterMatRef.current) {
      coolantWaterMeshRef.current.scale.set(1, h, 1);
      coolantWaterMeshRef.current.position.y = WATER_BASE_Y + h / 2;
      coolantWaterMeshRef.current.visible = waterLevelNorm > 0.01;

      const boilRatio = Math.max(
        0,
        Math.min(1, (coolantTemp - 110) / (COOLANT_BOILING_POINT_C - 90))
      );
      if (reactor.isBoiling) {
        SCRATCH_COLOR.copy(COLOR_WATER_TURQ).lerp(
          COLOR_WATER_BOIL,
          0.45 + Math.sin(t * 9) * 0.2
        );
        coolantWaterMatRef.current.emissive.copy(COLOR_WATER_EMISSIVE_BOIL);
        coolantWaterMatRef.current.emissiveIntensity = 0.72 + Math.sin(t * 11) * 0.16;
      } else {
        SCRATCH_COLOR.copy(COLOR_WATER_CYAN).lerp(COLOR_WATER_TURQ, boilRatio * 0.65);
        coolantWaterMatRef.current.emissive.copy(COLOR_WATER_EMISSIVE_COOL);
        coolantWaterMatRef.current.emissiveIntensity = 0.45 + boilRatio * 0.2;
      }
      coolantWaterMatRef.current.color.copy(SCRATCH_COLOR);
    }

    if (meniscusGroupRef.current && meniscusRingMatRef.current) {
      meniscusGroupRef.current.visible = waterLevelNorm > 0.01;
      const surfaceRipple = reactor.isBoiling ? Math.sin(t * 14) * 0.012 : Math.sin(t * 2.5) * 0.004;
      meniscusGroupRef.current.position.y = waterTopY + surfaceRipple;
      meniscusRingMatRef.current.color.set(reactor.isBoiling ? '#FFFFFF' : '#7DD3FC');
      meniscusRingMatRef.current.emissive.set(reactor.isBoiling ? '#E0F2FE' : '#38BDF8');
      meniscusRingMatRef.current.emissiveIntensity = reactor.isBoiling ? 2.4 : 1.75;
    }

    // 4. Visible Rising White Steam Bubbles Erupting From Boiling Water Surface
    if (vesselBubblesRef.current) {
      const boilActive = reactor.isBoiling || coolantTemp >= COOLANT_BOILING_POINT_C - 25 || reactor.coreTempC > 300;
      const boilStrength = reactor.isBoiling
        ? 1.0
        : Math.max(0, Math.min(1, (reactor.coreTempC - 290) / 180));
      const activeCount = boilActive ? Math.max(10, Math.round(boilStrength * VESSEL_BUBBLE_COUNT)) : 0;

      for (let i = 0; i < VESSEL_BUBBLE_COUNT; i++) {
        if (i >= activeCount) {
          SCRATCH_DUMMY.scale.setScalar(0.0001);
          SCRATCH_DUMMY.position.set(0, -10, 0);
        } else {
          const b = bubbleSeeds[i];
          const life = (t * b.speed * (0.85 + boilStrength * 1.35) + b.phase) % 1;
          // Half rise inside the water column, half erupt above the water meniscus as bright white steam
          const startY = i % 2 === 0 ? Math.max(WATER_BASE_Y + 0.06, waterTopY - 0.35) : waterTopY - 0.04;
          const travelH = i % 2 === 0 ? 0.65 : 0.72;
          const y = startY + life * travelH;
          const wobble = Math.sin(t * 9 + i) * 0.045;
          SCRATCH_DUMMY.position.set(
            -1.75 + Math.cos(b.angle) * b.radius + wobble,
            y,
            0.1 + Math.sin(b.angle) * b.radius
          );
          const sc = (0.042 + life * 0.055) * (1 - life * 0.38);
          SCRATCH_DUMMY.scale.setScalar(sc);
        }
        SCRATCH_DUMMY.updateMatrix();
        vesselBubblesRef.current.setMatrixAt(i, SCRATCH_DUMMY.matrix);
      }
      vesselBubblesRef.current.instanceMatrix.needsUpdate = true;
    }

    // 5. Turbine Rotor Spinning Proportional to MW Output
    if (turbineRotorRef.current) {
      const rpm = reactor.generatorOffline
        ? 0.25
        : reactor.isRunning
          ? 1.8 + (reactor.powerOutputMW / 1100) * 15
          : 0;
      turbineRotorRef.current.rotation.x += rpm * dt;
    }

    // 6. Roof Warning Beacon (Steady Green Online / Flashing Red When Generator Offline or Alert)
    if (beaconMatRef.current && beaconLightRef.current) {
      const isAlert =
        reactor.generatorOffline ||
        reactor.serverCrashed ||
        reactor.status === 'MELTDOWN' ||
        reactor.status === 'WARNING';
      if (isAlert) {
        const flash = Math.sin(t * 11) > -0.15 ? 1 : 0.12;
        beaconMatRef.current.color.set('#EF4444');
        beaconMatRef.current.emissive.set('#EF4444');
        beaconMatRef.current.emissiveIntensity = 0.8 + flash * 4.5;
        beaconLightRef.current.color.set('#EF4444');
        beaconLightRef.current.intensity = flash * 5.5;
      } else if (reactor.isRunning) {
        beaconMatRef.current.color.set('#22C55E');
        beaconMatRef.current.emissive.set('#22C55E');
        beaconMatRef.current.emissiveIntensity = 1.8;
        beaconLightRef.current.color.set('#22C55E');
        beaconLightRef.current.intensity = 1.4;
      } else {
        beaconMatRef.current.color.set('#64748B');
        beaconMatRef.current.emissive.set('#334155');
        beaconMatRef.current.emissiveIntensity = 0.25;
        beaconLightRef.current.intensity = 0;
      }
    }

    // 7. Hyperbolic Cooling Tower Live Rising Steam Plume
    if (towerPlumeRef.current && towerPlumeMatRef.current) {
      const powerFactor = reactor.isRunning ? Math.min(1, reactor.powerOutputMW / 800) : 0;
      const plumePower =
        reactor.status === 'MELTDOWN'
          ? 1.0
          : Math.min(1, powerFactor * 0.78 + (reactor.isBoiling ? 0.45 : 0.08));
      const activePuffs =
        reactor.isRunning || reactor.status === 'MELTDOWN' || reactor.isBoiling
          ? Math.max(10, Math.round(plumePower * TOWER_PLUME_COUNT))
          : 0;

      if (reactor.status === 'MELTDOWN') {
        towerPlumeMatRef.current.color.set('#991B1B');
        towerPlumeMatRef.current.emissive.set('#F97316');
        towerPlumeMatRef.current.emissiveIntensity = 0.9;
      } else {
        towerPlumeMatRef.current.color.set('#F8FAFC');
        towerPlumeMatRef.current.emissive.set('#E2E8F0');
        towerPlumeMatRef.current.emissiveIntensity = 0.25;
      }
      towerPlumeMatRef.current.opacity = 0.26 + plumePower * 0.38;

      for (let i = 0; i < TOWER_PLUME_COUNT; i++) {
        if (i >= activePuffs) {
          SCRATCH_DUMMY.scale.setScalar(0.0001);
          SCRATCH_DUMMY.position.set(0, -10, 0);
        } else {
          const p = plumeSeeds[i];
          const life = (t * (0.28 + plumePower * 0.4) + p.phase) % 1;
          const spread = 0.22 + life * 0.88;
          SCRATCH_DUMMY.position.set(
            2.45 + Math.cos(p.angle) * p.radial * spread + life * p.driftX * 2.2,
            2.58 + life * 2.05,
            -0.65 + Math.sin(p.angle) * p.radial * spread + life * p.driftZ * 2.2
          );
          const puffScale = (0.2 + life * 0.46) * Math.sin(life * Math.PI);
          SCRATCH_DUMMY.scale.setScalar(Math.max(0.01, puffScale * (0.68 + plumePower * 0.55)));
        }
        SCRATCH_DUMMY.updateMatrix();
        towerPlumeRef.current.setMatrixAt(i, SCRATCH_DUMMY.matrix);
      }
      towerPlumeRef.current.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <group>
      {/* 1. Darker Charcoal Reinforced Concrete Site Baseplate (top flush at y = 0) */}
      <mesh position={[0.35, -0.07, 0]} receiveShadow>
        <boxGeometry args={[8.5, 0.14, 4.9]} />
        <meshStandardMaterial color="#0D111A" roughness={0.86} metalness={0.1} />
      </mesh>
      <mesh position={[0.35, 0.005, 0]} receiveShadow>
        <boxGeometry args={[8.0, 0.01, 4.4]} />
        <meshStandardMaterial
          color="#161D2E"
          roughness={0.8}
          metalness={0.14}
          polygonOffset
          polygonOffsetFactor={-1}
          polygonOffsetUnits={-1}
        />
      </mesh>

      {/* 2. TRUE OPEN-FRONT CUTAWAY 3D REACTOR CONTAINMENT & PRESSURE VESSEL (x = -1.75, z = 0.1) */}
      <group position={[-1.75, 0, 0.1]}>
        {/* Concrete Pedestal Embedded 0.04 into Foundation */}
        <mesh position={[0, 0.08, 0]} receiveShadow castShadow>
          <cylinderGeometry args={[1.14, 1.24, 0.24, 40]} />
          <meshStandardMaterial color="#273247" roughness={0.74} metalness={0.2} />
        </mesh>

        {/* True Open-Front Outer Concrete Containment Wall (thetaLength = 1.25π facing AWAY from camera!) */}
        <mesh position={[0, 1.1, 0]} castShadow receiveShadow>
          <cylinderGeometry
            args={[1.04, 1.06, 1.88, 40, 1, true, CUTAWAY_THETA_START, CUTAWAY_THETA_LENGTH]}
          />
          <meshStandardMaterial color="#475569" roughness={0.68} metalness={0.22} side={THREE.DoubleSide} />
        </mesh>

        {/* Cutaway Concrete Rim Pillars Framing Both Open Edges (grounded at pedestal y = 0.16) */}
        <mesh position={[rightCutX * 1.04, 1.1, rightCutZ * 1.04]} castShadow>
          <cylinderGeometry args={[0.055, 0.055, 1.88, 12]} />
          <meshStandardMaterial color="#94A3B8" roughness={0.42} metalness={0.55} />
        </mesh>
        <mesh position={[leftCutX * 1.04, 1.1, leftCutZ * 1.04]} castShadow>
          <cylinderGeometry args={[0.055, 0.055, 1.88, 12]} />
          <meshStandardMaterial color="#94A3B8" roughness={0.42} metalness={0.55} />
        </mesh>

        {/* True Open-Front Outer Containment Dome (phiStart = thetaStart + π/2 matches cylinder exactly!) */}
        <mesh position={[0, 2.0, 0]} castShadow>
          <sphereGeometry
            args={[1.04, 40, 22, CUTAWAY_DOME_PHI_START, CUTAWAY_THETA_LENGTH, 0, Math.PI / 2]}
          />
          <meshStandardMaterial color="#64748B" roughness={0.64} metalness={0.24} side={THREE.DoubleSide} />
        </mesh>

        {/* Lower Reactor Core Support Plate */}
        <mesh position={[0, 0.2, 0]}>
          <cylinderGeometry args={[0.67, 0.69, 0.08, 32]} />
          <meshStandardMaterial color="#1E293B" roughness={0.38} metalness={0.82} />
        </mesh>

        {/* Inner Steel Pressure Vessel Back Shell (open front matching cutaway) */}
        <mesh position={[0, 0.94, 0]}>
          <cylinderGeometry
            args={[0.68, 0.68, 1.5, 36, 1, true, CUTAWAY_THETA_START, CUTAWAY_THETA_LENGTH]}
          />
          <meshStandardMaterial color="#1E293B" roughness={0.36} metalness={0.78} side={THREE.DoubleSide} />
        </mesh>

        {/* 7 Vibrant Glowing Orange-Red Uranium-235 Fuel Rods */}
        {fuelRodOffsets.map(([fx, fz], idx) => (
          <mesh key={`fuel-rod-${idx}`} position={[fx, 0.62, fz]} material={fuelRodMaterial} castShadow>
            <cylinderGeometry args={[0.058, 0.058, 0.88, 16]} />
          </mesh>
        ))}

        {/* 4 Distinct Metallic Purple / Silver Animated Control Rods + Drive Spider */}
        <group ref={controlRodGroupRef} position={[0, 0.24, 0]}>
          {controlRodOffsets.map(([rx, rz], idx) => (
            <group key={`ctrl-rod-${idx}`} position={[rx, 0.68, rz]}>
              {/* Anodized Metallic Purple Boron Rod */}
              <mesh castShadow>
                <cylinderGeometry args={[0.04, 0.04, 0.88, 14]} />
                <meshStandardMaterial
                  color="#A855F7"
                  emissive="#7E22CE"
                  emissiveIntensity={0.45}
                  roughness={0.24}
                  metalness={0.84}
                />
              </mesh>
              {/* Crisp Silver Tip Collar */}
              <mesh position={[0, -0.42, 0]}>
                <cylinderGeometry args={[0.046, 0.046, 0.08, 14]} />
                <meshStandardMaterial color="#E2E8F0" roughness={0.2} metalness={0.9} />
              </mesh>
            </group>
          ))}
          {/* Rigid Silver Spider Cap Joining All 4 Control Rods */}
          <mesh position={[0, 1.12, 0]}>
            <cylinderGeometry args={[0.26, 0.26, 0.08, 20]} />
            <meshStandardMaterial color="#CBD5E1" roughness={0.25} metalness={0.88} />
          </mesh>
          {/* Central Vertical Silver Drive Shaft Embedded Through Top Collar */}
          <mesh position={[0, 1.5, 0]}>
            <cylinderGeometry args={[0.055, 0.055, 0.8, 16]} />
            <meshStandardMaterial color="#F1F5F9" roughness={0.2} metalness={0.92} />
          </mesh>
        </group>

        {/* Upper Vessel Flange & Control Rod Drive Housing Collar */}
        <mesh position={[0, 1.68, 0]}>
          <cylinderGeometry args={[0.72, 0.72, 0.1, 32]} />
          <meshStandardMaterial color="#64748B" roughness={0.32} metalness={0.82} />
        </mesh>
        <mesh position={[0, 1.86, 0]}>
          <cylinderGeometry args={[0.24, 0.3, 0.34, 24]} />
          <meshStandardMaterial color="#475569" roughness={0.35} metalness={0.78} />
        </mesh>

        {/* HIGH-CONTRAST DYNAMIC 3D COOLANT WATER CYLINDER (0%..100%) */}
        <mesh ref={coolantWaterMeshRef} position={[0, WATER_BASE_Y + WATER_MAX_HEIGHT / 2, 0]} renderOrder={2}>
          <cylinderGeometry args={[0.62, 0.62, 1.0, 36]} />
          <meshStandardMaterial
            ref={coolantWaterMatRef}
            color="#0EA5E9"
            emissive="#0284C7"
            emissiveIntensity={0.45}
            transparent
            opacity={0.78}
            roughness={0.14}
            metalness={0.12}
            depthWrite={false}
          />
        </mesh>

        {/* CRISP BRIGHT GLOWING WATER MENISCUS RING AT TOP SURFACE */}
        <group ref={meniscusGroupRef} position={[0, WATER_BASE_Y + WATER_MAX_HEIGHT, 0]} renderOrder={3}>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.625, 0.024, 12, 40]} />
            <meshStandardMaterial
              ref={meniscusRingMatRef}
              color="#7DD3FC"
              emissive="#38BDF8"
              emissiveIntensity={1.85}
              roughness={0.1}
            />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[0.62, 36]} />
            <meshBasicMaterial color="#BAE6FD" transparent opacity={0.38} depthWrite={false} />
          </mesh>
        </group>

        {/* HORIZONTAL WATER LEVEL GAUGE TICK MARKS (25%, 50%, 75%, 100%) ON CUTAWAY EDGES */}
        {[0.25, 0.5, 0.75, 1.0].map((frac) => {
          const tickY = WATER_BASE_Y + frac * WATER_MAX_HEIGHT;
          return (
            <group key={`tick-${frac}`}>
              {/* Right cutaway rim tick bar */}
              <mesh position={[rightCutX * 0.7, tickY, rightCutZ * 0.7]}>
                <boxGeometry args={[0.11, 0.022, 0.04]} />
                <meshStandardMaterial color="#7DD3FC" emissive="#38BDF8" emissiveIntensity={1.1} />
              </mesh>
              {/* Left cutaway rim tick bar */}
              <mesh position={[leftCutX * 0.7, tickY, leftCutZ * 0.7]}>
                <boxGeometry args={[0.11, 0.022, 0.04]} />
                <meshStandardMaterial color="#7DD3FC" emissive="#38BDF8" emissiveIntensity={1.1} />
              </mesh>
            </group>
          );
        })}

        {/* Crisp Procedural 25% / 50% / 75% / 100% Scale Strip Mounted Beside Cutaway Opening */}
        <mesh
          position={[leftCutX * 0.88, WATER_BASE_Y + WATER_MAX_HEIGHT / 2, leftCutZ * 0.88 + 0.04]}
          rotation={[0, 0.22, 0]}
          renderOrder={4}
        >
          <planeGeometry args={[0.34, WATER_MAX_HEIGHT + 0.06]} />
          <meshBasicMaterial map={gaugeTexture} transparent depthWrite={false} side={THREE.DoubleSide} />
        </mesh>

        {/* THIN TRANSLUCENT GLASS VIEWING PANE ACROSS CUTAWAY OPENING (opacity 0.22, light cyan rim) */}
        <mesh position={[0, 0.94, 0]} renderOrder={4}>
          <cylinderGeometry
            args={[0.695, 0.695, 1.48, 32, 1, true, CUTAWAY_OPEN_THETA_START, CUTAWAY_OPEN_THETA_LENGTH]}
          />
          <meshStandardMaterial
            color="#BAE6FD"
            emissive="#38BDF8"
            emissiveIntensity={0.18}
            transparent
            opacity={0.22}
            roughness={0.08}
            metalness={0.15}
            depthWrite={false}
          />
        </mesh>
        {/* Light Cyan Viewing Pane Frame Rim Strips */}
        <mesh position={[rightCutX * 0.695, 0.94, rightCutZ * 0.695]}>
          <cylinderGeometry args={[0.02, 0.02, 1.48, 10]} />
          <meshStandardMaterial color="#7DD3FC" emissive="#38BDF8" emissiveIntensity={0.85} />
        </mesh>
        <mesh position={[leftCutX * 0.695, 0.94, leftCutZ * 0.695]}>
          <cylinderGeometry args={[0.02, 0.02, 1.48, 10]} />
          <meshStandardMaterial color="#7DD3FC" emissive="#38BDF8" emissiveIntensity={0.85} />
        </mesh>

        {/* Warm Internal Reactor Core Light */}
        <pointLight ref={coreLightRef} position={[0, 0.72, 0.45]} color="#FB923C" intensity={3.2} distance={6.5} />
      </group>

      {/* VISIBLE RISING WHITE STEAM BUBBLES INSIDE & ABOVE VESSEL */}
      <instancedMesh
        ref={vesselBubblesRef}
        args={[undefined, undefined, VESSEL_BUBBLE_COUNT]}
        frustumCulled={false}
        renderOrder={5}
      >
        <sphereGeometry args={[1, 10, 10]} />
        <meshStandardMaterial
          color="#FFFFFF"
          emissive="#E0F2FE"
          emissiveIntensity={0.9}
          transparent
          opacity={0.88}
          depthWrite={false}
        />
      </instancedMesh>

      {/* 3. HIGH-CONTRAST GLOWING PIPING NETWORK (Orange Hot Steam vs. Cyan Cold Return) */}
      <mesh geometry={steamPipeGeo} castShadow>
        <meshStandardMaterial
          color="#F97316"
          emissive="#EA580C"
          emissiveIntensity={0.72}
          roughness={0.28}
          metalness={0.62}
        />
      </mesh>
      <mesh geometry={condenserPipeGeo} castShadow>
        <meshStandardMaterial color="#94A3B8" roughness={0.38} metalness={0.68} />
      </mesh>
      <mesh geometry={returnPipeGeo} castShadow>
        <meshStandardMaterial
          color="#06B6D4"
          emissive="#0284C7"
          emissiveIntensity={0.65}
          roughness={0.28}
          metalness={0.58}
        />
      </mesh>
      {/* Concrete Pipe Support Stanchions Grounded at y = -0.04 */}
      {[
        [1.1, 0.13, -0.68] as [number, number, number],
        [-0.35, 0.13, -0.62] as [number, number, number],
        [-0.62, 0.64, 0.22] as [number, number, number],
      ].map(([px, py, pz], i) => (
        <mesh key={`stanchion-${i}`} position={[px, py, pz]} castShadow>
          <boxGeometry args={[0.14, py * 2 + EMBED, 0.14]} />
          <meshStandardMaterial color="#334155" roughness={0.74} metalness={0.24} />
        </mesh>
      ))}

      {/* 4. TURBINE & GENERATOR HALL (x = 0.76, z = 0.42) */}
      <group position={[0.76, 0, 0.42]}>
        <mesh position={[0, 0.06, 0]} receiveShadow castShadow>
          <boxGeometry args={[1.68, 0.2, 1.24]} />
          <meshStandardMaterial color="#1E293B" roughness={0.78} metalness={0.18} />
        </mesh>
        <mesh position={[0, 0.72, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.54, 1.2, 1.1]} />
          <meshStandardMaterial color="#334155" roughness={0.52} metalness={0.44} />
        </mesh>
        <mesh position={[0, 1.41, 0]} castShadow>
          <boxGeometry args={[1.66, 0.26, 1.22]} />
          <meshStandardMaterial color="#475569" roughness={0.44} metalness={0.5} />
        </mesh>

        {/* Front Turbine Inspection Bay & Spinning Rotor */}
        <mesh position={[0, 0.7, 0.56]}>
          <boxGeometry args={[1.1, 0.56, 0.04]} />
          <meshStandardMaterial color="#090D16" roughness={0.35} metalness={0.5} />
        </mesh>
        <group ref={turbineRotorRef} position={[0, 0.7, 0.58]}>
          <mesh rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.072, 0.072, 0.96, 16]} />
            <meshStandardMaterial color="#E2E8F0" roughness={0.22} metalness={0.88} />
          </mesh>
          {[-0.28, 0, 0.28].map((tx, idx) => (
            <mesh key={`disc-${idx}`} position={[tx, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.19, 0.19, 0.065, 8]} />
              <meshStandardMaterial
                color={idx === 1 ? '#FACC15' : '#94A3B8'}
                emissive={idx === 1 ? '#CA8A04' : '#000000'}
                emissiveIntensity={idx === 1 ? 0.35 : 0}
                roughness={0.28}
                metalness={0.82}
              />
            </mesh>
          ))}
        </group>

        {/* Roof Warning Beacon Mast (embedded 0.04 into roof) */}
        <mesh position={[0.48, 1.72, 0.28]} castShadow>
          <cylinderGeometry args={[0.036, 0.046, 0.44, 12]} />
          <meshStandardMaterial color="#94A3B8" roughness={0.32} metalness={0.82} />
        </mesh>
        <mesh position={[0.48, 1.98, 0.28]}>
          <sphereGeometry args={[0.115, 16, 16]} />
          <meshStandardMaterial
            ref={beaconMatRef}
            color="#22C55E"
            emissive="#22C55E"
            emissiveIntensity={1.4}
            roughness={0.18}
          />
        </mesh>
        <pointLight ref={beaconLightRef} position={[0.48, 2.14, 0.28]} color="#22C55E" intensity={1.2} distance={5} />
      </group>

      {/* 5. CRISP CONCRETE-WHITE HYPERBOLIC COOLING TOWER WITH DARK INTERIOR THROAT (x = 2.45, z = -0.65) */}
      <group position={[2.45, 0, -0.65]}>
        <mesh position={[0, 0.09, 0]} receiveShadow castShadow>
          <cylinderGeometry args={[1.06, 1.16, 0.26, 40]} />
          <meshStandardMaterial color="#273247" roughness={0.76} metalness={0.18} />
        </mesh>
        {/* Crisp Concrete-White Hyperbolic Shell */}
        <mesh geometry={hyperbolicTowerGeo} castShadow receiveShadow>
          <meshStandardMaterial color="#E2E8F0" roughness={0.72} metalness={0.08} side={THREE.DoubleSide} />
        </mesh>
        {/* Dark Interior Throat Disc for High-Contrast Depth */}
        <mesh position={[0, 2.48, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.53, 32]} />
          <meshStandardMaterial color="#090D16" roughness={0.95} metalness={0.05} />
        </mesh>
        {/* Crisp Red Aviation Warning Rim Band */}
        <mesh position={[0, 2.58, 0]}>
          <cylinderGeometry args={[0.625, 0.615, 0.14, 36, 1, true]} />
          <meshStandardMaterial color="#EF4444" roughness={0.55} metalness={0.14} side={THREE.DoubleSide} />
        </mesh>
      </group>

      {/* Live Rising Steam Plume Above Hyperbolic Cooling Tower */}
      <instancedMesh
        ref={towerPlumeRef}
        args={[undefined, undefined, TOWER_PLUME_COUNT]}
        frustumCulled={false}
        renderOrder={6}
      >
        <dodecahedronGeometry args={[0.62, 1]} />
        <meshStandardMaterial
          ref={towerPlumeMatRef}
          color="#F8FAFC"
          emissive="#E2E8F0"
          emissiveIntensity={0.25}
          transparent
          opacity={0.44}
          roughness={0.9}
          depthWrite={false}
        />
      </instancedMesh>
    </group>
  );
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
        camera={{ position: [0.3, 3.1, 6.0], fov: 39 }}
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
        <fog attach="fog" args={['#07080F', 13, 25]} />
        <StudioEnv />

        {/* Boosted Studio 3-Point + Hemisphere Lighting Rig */}
        <hemisphereLight args={['#BAE6FD', '#0F172A', 0.72]} />
        <directionalLight
          position={[5, 8.5, 6]}
          intensity={2.05}
          color="#FFF7ED"
          castShadow={!isSoftwareGl}
          shadow-bias={-0.0005}
          shadow-normalBias={0.02}
        />
        <directionalLight position={[-5.5, 4.5, -4]} intensity={1.15} color="#60A5FA" />

        <NuclearPlantScene reactor={reactor} />

        <OrbitControls
          makeDefault
          target={[0.15, 1.15, 0]}
          enablePan={false}
          enableDamping={!isSoftwareGl}
          dampingFactor={0.07}
          minDistance={3.0}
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
