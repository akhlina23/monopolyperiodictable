import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { AtomicModelId } from './chemistryMaterialData';
import { sampleQuantumProbabilityCloud } from '../../utils/quantumWavefunctions';
import { Flame, RotateCcw, Sparkles, Zap } from 'lucide-react';

interface AtomicModel3DViewerProps {
  modelId: AtomicModelId;
  caption: string;
}

const _dummy = new THREE.Object3D();

function createSoftGlowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.32, 'rgba(255,255,255,0.85)');
    grad.addColorStop(0.7, 'rgba(255,255,255,0.2)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createDaltonSurfaceTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 256, 128);
    grad.addColorStop(0, '#D97706');
    grad.addColorStop(0.45, '#F59E0B');
    grad.addColorStop(1, '#92400E');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 128);

    // Subtle mineral/metallic micro-grain
    for (let i = 0; i < 650; i++) {
      const x = (i * 53) % 256;
      const y = (i * 97) % 128;
      const r = 1 + (i % 3);
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,244,214,0.14)' : 'rgba(69,26,3,0.16)';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/* -------------------------------------------------------------------------- */
/* 1. DALTON: Rotating Textured Solid Sphere                                  */
/* -------------------------------------------------------------------------- */
const DaltonModel3D: React.FC = () => {
  const sphereRef = useRef<THREE.Mesh>(null);
  const ringRef = useRef<THREE.Mesh>(null);
  const surfaceTex = useMemo(() => createDaltonSurfaceTexture(), []);

  useEffect(() => {
    return () => {
      surfaceTex.dispose();
    };
  }, [surfaceTex]);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    if (sphereRef.current) {
      sphereRef.current.rotation.y += dt * 0.55;
      sphereRef.current.rotation.x += dt * 0.14;
    }
    if (ringRef.current) {
      ringRef.current.rotation.z -= dt * 0.2;
    }
  });

  return (
    <group>
      <mesh ref={sphereRef}>
        <sphereGeometry args={[1.65, 48, 48]} />
        <meshStandardMaterial
          map={surfaceTex}
          roughness={0.42}
          metalness={0.28}
          emissive="#B45309"
          emissiveIntensity={0.18}
        />
      </mesh>
      <mesh ref={ringRef} rotation={[Math.PI / 2.6, 0.25, 0]}>
        <torusGeometry args={[2.15, 0.014, 12, 96]} />
        <meshBasicMaterial color="#F59E0B" transparent opacity={0.28} />
      </mesh>
    </group>
  );
};

/* -------------------------------------------------------------------------- */
/* 2. THOMSON: Translucent Positive Sphere + Vibrating Embedded Electrons     */
/* -------------------------------------------------------------------------- */
const ThomsonModel3D: React.FC = () => {
  const groupRef = useRef<THREE.Group>(null);
  const electronsRef = useRef<THREE.InstancedMesh>(null);

  const electronSeeds = useMemo(() => {
    const count = 16;
    const seeds: { x: number; y: number; z: number; phase: number; speed: number }[] = [];
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < count; i++) {
      const yNorm = 1 - (i / (count - 1)) * 2;
      const rRing = Math.sqrt(Math.max(0, 1 - yNorm * yNorm));
      const theta = goldenAngle * i;
      const radial = i % 3 === 0 ? 0.62 : 1.18;
      seeds.push({
        x: Math.cos(theta) * rRing * radial,
        y: yNorm * radial,
        z: Math.sin(theta) * rRing * radial,
        phase: i * 0.9,
        speed: 2.2 + (i % 4) * 0.45,
      });
    }
    return seeds;
  }, []);

  useFrame((state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const t = state.clock.elapsedTime;
    if (groupRef.current) {
      groupRef.current.rotation.y += dt * 0.35;
    }
    if (electronsRef.current) {
      for (let i = 0; i < electronSeeds.length; i++) {
        const s = electronSeeds[i];
        const amp = 0.075;
        _dummy.position.set(
          s.x + Math.sin(t * s.speed + s.phase) * amp,
          s.y + Math.cos(t * (s.speed * 0.85) + s.phase) * amp,
          s.z + Math.sin(t * (s.speed * 1.1) - s.phase) * amp
        );
        _dummy.scale.setScalar(1);
        _dummy.updateMatrix();
        electronsRef.current.setMatrixAt(i, _dummy.matrix);
      }
      electronsRef.current.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <group ref={groupRef}>
      {/* Embedded vibrating negative electrons (kismis) */}
      <instancedMesh ref={electronsRef} args={[undefined, undefined, electronSeeds.length]}>
        <sphereGeometry args={[0.16, 18, 18]} />
        <meshStandardMaterial
          color="#38BDF8"
          emissive="#0EA5E9"
          emissiveIntensity={0.95}
          roughness={0.2}
          metalness={0.1}
        />
      </instancedMesh>

      {/* Subtle inner positive core glow */}
      <mesh>
        <sphereGeometry args={[0.85, 24, 24]} />
        <meshBasicMaterial color="#F43F5E" transparent opacity={0.14} depthWrite={false} />
      </mesh>

      {/* Translucent glowing positive sphere (roti bermuatan positif) */}
      <mesh>
        <sphereGeometry args={[1.68, 40, 40]} />
        <meshPhysicalMaterial
          color="#FB7185"
          emissive="#E11D48"
          emissiveIntensity={0.32}
          transparent
          opacity={0.32}
          roughness={0.22}
          metalness={0.05}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
};

/* -------------------------------------------------------------------------- */
/* 3. RUTHERFORD: Tiny Dense Nucleus + Orbiting Electrons + Alpha Beams       */
/* -------------------------------------------------------------------------- */
interface AlphaParticleState {
  progress: number;
  speed: number;
  impactY: number;
  impactZ: number;
  mode: 'straight' | 'slight' | 'sharp';
  deflectSignY: number;
  deflectSignZ: number;
}

const RutherfordModel3D: React.FC<{ burstTrigger: number }> = ({ burstTrigger }) => {
  const electronsRef = useRef<THREE.Group>(null);
  const alphaMeshRef = useRef<THREE.InstancedMesh>(null);
  const lastTriggerRef = useRef(burstTrigger);

  const particlesRef = useRef<AlphaParticleState[]>(
    Array.from({ length: 28 }, (_, i) => {
      const mode: 'straight' | 'slight' | 'sharp' =
        i < 4 ? 'sharp' : i < 9 ? 'slight' : 'straight';
      const angle = (i / 28) * Math.PI * 2;
      const radial =
        mode === 'sharp'
          ? 0.08 + (i % 2) * 0.06
          : mode === 'slight'
          ? 0.32 + (i % 3) * 0.08
          : 0.72 + (i % 5) * 0.25;
      return {
        progress: (i * 0.09) % 1,
        speed: mode === 'sharp' ? 0.34 : 0.42 + (i % 4) * 0.04,
        impactY: Math.cos(angle) * radial,
        impactZ: Math.sin(angle) * radial,
        mode,
        deflectSignY: Math.cos(angle) >= 0 ? 1 : -1,
        deflectSignZ: Math.sin(angle) >= 0 ? 1 : -1,
      };
    })
  );

  // Trigger a fresh synchronized burst of alpha particles
  useEffect(() => {
    if (burstTrigger !== lastTriggerRef.current) {
      lastTriggerRef.current = burstTrigger;
      const list = particlesRef.current;
      for (let i = 0; i < list.length; i++) {
        list[i].progress = (i % 6) * 0.035;
      }
    }
  }, [burstTrigger]);

  const electronOrbits = useMemo(
    () => [
      { radius: 1.55, tiltX: 0.55, tiltZ: 0.2, speed: 2.1, phase: 0 },
      { radius: 1.75, tiltX: -0.7, tiltZ: 0.65, speed: 1.7, phase: 2.1 },
      { radius: 1.95, tiltX: 1.05, tiltZ: -0.5, speed: 1.45, phase: 4.2 },
    ],
    []
  );

  useFrame((state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const t = state.clock.elapsedTime;

    if (electronsRef.current) {
      electronsRef.current.children.forEach((orbitGroup, idx) => {
        const cfg = electronOrbits[idx];
        const electronMesh = orbitGroup.children[1];
        if (electronMesh && cfg) {
          const ang = t * cfg.speed + cfg.phase;
          electronMesh.position.set(
            Math.cos(ang) * cfg.radius,
            0,
            Math.sin(ang) * cfg.radius
          );
        }
      });
    }

    if (alphaMeshRef.current) {
      const list = particlesRef.current;
      for (let i = 0; i < list.length; i++) {
        const p = list[i];
        p.progress += dt * p.speed;
        if (p.progress > 1) p.progress -= 1;

        let x = -3.4 + p.progress * 6.8;
        let y = p.impactY;
        let z = p.impactZ;

        if (p.mode === 'slight' && p.progress > 0.5) {
          const after = (p.progress - 0.5) * 2;
          y += p.deflectSignY * after * 1.15;
          z += p.deflectSignZ * after * 0.65;
        } else if (p.mode === 'sharp') {
          if (p.progress <= 0.48) {
            const approach = p.progress / 0.48;
            x = -3.4 + approach * 3.12;
          } else {
            // Sharp deflection >= 90 deg / backscatter off dense positive nucleus
            const after = (p.progress - 0.48) / 0.52;
            x = -0.28 - after * 2.15;
            y = p.impactY + p.deflectSignY * after * 2.45;
            z = p.impactZ + p.deflectSignZ * after * 1.1;
          }
        }

        _dummy.position.set(x, y, z);
        _dummy.scale.setScalar(p.mode === 'sharp' ? 1.25 : 0.9);
        _dummy.updateMatrix();
        alphaMeshRef.current.setMatrixAt(i, _dummy.matrix);
      }
      alphaMeshRef.current.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <group>
      {/* Tiny dense positive gold nucleus */}
      <mesh>
        <sphereGeometry args={[0.22, 24, 24]} />
        <meshStandardMaterial
          color="#EF4444"
          emissive="#DC2626"
          emissiveIntensity={1.2}
          roughness={0.2}
        />
      </mesh>
      <mesh>
        <sphereGeometry args={[0.32, 18, 18]} />
        <meshBasicMaterial color="#FF8733" transparent opacity={0.22} depthWrite={false} />
      </mesh>

      {/* Thin translucent gold foil reference plane */}
      <mesh rotation={[0, Math.PI / 2, 0]}>
        <ringGeometry args={[0.38, 2.25, 48]} />
        <meshBasicMaterial
          color="#F59E0B"
          transparent
          opacity={0.08}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>

      {/* 3D tilted orbiting electrons */}
      <group ref={electronsRef}>
        {electronOrbits.map((orb, idx) => (
          <group key={idx} rotation={[orb.tiltX, 0, orb.tiltZ]}>
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[orb.radius, 0.012, 10, 80]} />
              <meshBasicMaterial color="#38BDF8" transparent opacity={0.32} />
            </mesh>
            <mesh>
              <sphereGeometry args={[0.095, 16, 16]} />
              <meshStandardMaterial
                color="#38BDF8"
                emissive="#0284C7"
                emissiveIntensity={1.1}
              />
            </mesh>
          </group>
        ))}
      </group>

      {/* Animated Alpha-Particle Beams (He²⁺) */}
      <instancedMesh ref={alphaMeshRef} args={[undefined, undefined, 28]}>
        <sphereGeometry args={[0.075, 12, 12]} />
        <meshBasicMaterial color="#FBBF24" />
      </instancedMesh>
    </group>
  );
};

/* -------------------------------------------------------------------------- */
/* 4. BOHR: Concentric n=1,2,3 Shells + Jumping Electron + Photon Pulse       */
/* -------------------------------------------------------------------------- */
interface BohrTriggerState {
  id: number;
  direction: 'excite' | 'emit';
}

const BohrModel3D: React.FC<{ trigger: BohrTriggerState | null }> = ({ trigger }) => {
  const jumpingElectronRef = useRef<THREE.Mesh>(null);
  const steadyElectronRef = useRef<THREE.Mesh>(null);
  const photonRingRef = useRef<THREE.Mesh>(null);
  const photonOrbRef = useRef<THREE.Mesh>(null);

  const animStateRef = useRef({
    currentN: 1,
    targetN: 3,
    transitionT: 1,
    timer: 0,
    isEmitting: false,
    photonProgress: 1,
    lastTriggerId: -1,
  });

  useEffect(() => {
    if (trigger && trigger.id !== animStateRef.current.lastTriggerId) {
      const s = animStateRef.current;
      s.lastTriggerId = trigger.id;
      s.timer = 0;
      s.transitionT = 0;
      s.photonProgress = 0;
      if (trigger.direction === 'excite') {
        s.currentN = 1;
        s.targetN = 3;
        s.isEmitting = false;
      } else {
        s.currentN = 3;
        s.targetN = 1;
        s.isEmitting = true;
      }
    }
  }, [trigger]);

  const shellRadii = [0, 0.95, 1.65, 2.35];

  useFrame((state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const t = state.clock.elapsedTime;
    const s = animStateRef.current;

    // Continuous auto-cycle every 3.4 seconds
    s.timer += dt;
    if (s.timer >= 3.4) {
      s.timer = 0;
      const goingUp = s.targetN === 1;
      s.currentN = s.targetN;
      s.targetN = goingUp ? 3 : 1;
      s.isEmitting = !goingUp;
      s.transitionT = 0;
      s.photonProgress = 0;
    }

    if (s.transitionT < 1) {
      s.transitionT = Math.min(1, s.transitionT + dt * 1.45);
    }
    if (s.photonProgress < 1) {
      s.photonProgress = Math.min(1, s.photonProgress + dt * 1.15);
    }

    const ease = s.transitionT * s.transitionT * (3 - 2 * s.transitionT);
    const rStart = shellRadii[s.currentN];
    const rEnd = shellRadii[s.targetN];
    const rNow = rStart + (rEnd - rStart) * ease;
    const angle = t * 1.65;

    if (jumpingElectronRef.current) {
      jumpingElectronRef.current.position.set(
        Math.cos(angle) * rNow,
        0,
        Math.sin(angle) * rNow
      );
    }

    if (steadyElectronRef.current) {
      const a2 = -t * 2.25 + 1.4;
      steadyElectronRef.current.position.set(
        Math.cos(a2) * shellRadii[2],
        0,
        Math.sin(a2) * shellRadii[2]
      );
    }

    // Photon wave pulse (ΔE = hν)
    if (photonRingRef.current && photonOrbRef.current) {
      const active = s.photonProgress < 1;
      photonRingRef.current.visible = active;
      photonOrbRef.current.visible = active;

      if (active) {
        const p = s.photonProgress;
        const ringMat = photonRingRef.current.material as THREE.MeshBasicMaterial;
        const orbMat = photonOrbRef.current.material as THREE.MeshBasicMaterial;

        if (s.isEmitting) {
          // Outgoing golden-amber photon emitted (n=3 -> n=1)
          const ringScale = 0.8 + p * 2.8;
          photonRingRef.current.scale.setScalar(ringScale);
          ringMat.color.set('#F59E0B');
          ringMat.opacity = (1 - p) * 0.85;

          const orbDist = 1.1 + p * 2.6;
          photonOrbRef.current.position.set(
            Math.cos(angle) * orbDist,
            Math.sin(p * Math.PI * 6) * 0.18,
            Math.sin(angle) * orbDist
          );
          orbMat.color.set('#FBBF24');
          orbMat.opacity = 1 - p * 0.7;
        } else {
          // Incoming sky-cyan photon absorbed (n=1 -> n=3)
          const ringScale = 3.2 - p * 2.1;
          photonRingRef.current.scale.setScalar(Math.max(0.4, ringScale));
          ringMat.color.set('#38BDF8');
          ringMat.opacity = Math.sin(p * Math.PI) * 0.8;

          const orbDist = 3.5 - p * 2.2;
          photonOrbRef.current.position.set(
            Math.cos(angle) * orbDist,
            Math.sin(p * Math.PI * 6) * 0.16,
            Math.sin(angle) * orbDist
          );
          orbMat.color.set('#38BDF8');
          orbMat.opacity = Math.sin(p * Math.PI);
        }
      }
    }
  });

  return (
    <group rotation={[0.48, 0, 0.15]}>
      {/* Central positive nucleus */}
      <mesh>
        <sphereGeometry args={[0.28, 24, 24]} />
        <meshStandardMaterial
          color="#EF4444"
          emissive="#DC2626"
          emissiveIntensity={1.1}
          roughness={0.25}
        />
      </mesh>

      {/* Quantized concentric orbits n = 1 (K), 2 (L), 3 (M) */}
      {[1, 2, 3].map((n) => (
        <mesh key={n} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[shellRadii[n], n === 1 ? 0.022 : 0.017, 14, 100]} />
          <meshBasicMaterial
            color={n === 1 ? '#10B981' : n === 2 ? '#38BDF8' : '#A855F7'}
            transparent
            opacity={0.58}
          />
        </mesh>
      ))}

      {/* Steady orbital electron on n = 2 */}
      <mesh ref={steadyElectronRef}>
        <sphereGeometry args={[0.1, 16, 16]} />
        <meshStandardMaterial color="#38BDF8" emissive="#0284C7" emissiveIntensity={1} />
      </mesh>

      {/* Jumping electron undergoing ΔE = hν transition */}
      <mesh ref={jumpingElectronRef}>
        <sphereGeometry args={[0.145, 20, 20]} />
        <meshStandardMaterial color="#FBBF24" emissive="#F59E0B" emissiveIntensity={1.45} />
      </mesh>

      {/* Expanding/Contracting Photon Wave Ring */}
      <mesh ref={photonRingRef} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1, 0.028, 12, 72]} />
        <meshBasicMaterial color="#F59E0B" transparent opacity={0} />
      </mesh>

      {/* Photon Wave Packet Orb */}
      <mesh ref={photonOrbRef}>
        <sphereGeometry args={[0.11, 14, 14]} />
        <meshBasicMaterial color="#FBBF24" transparent opacity={0} />
      </mesh>
    </group>
  );
};

/* -------------------------------------------------------------------------- */
/* 5. QUANTUM: Dense 3D Probability Cloud (|ψ|²) Around Central Nucleus       */
/* -------------------------------------------------------------------------- */
const QuantumCloudModel3D: React.FC = () => {
  const cloudRef = useRef<THREE.Points>(null);
  const spriteTex = useMemo(() => createSoftGlowTexture(), []);

  const cloudGeometry = useMemo(() => {
    const cloud = sampleQuantumProbabilityCloud(3, 2, 0, 3200);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(cloud.positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(cloud.colors, 3));
    return geo;
  }, []);

  useEffect(() => {
    return () => {
      cloudGeometry.dispose();
      spriteTex.dispose();
    };
  }, [cloudGeometry, spriteTex]);

  useFrame((state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    if (cloudRef.current) {
      cloudRef.current.rotation.y += dt * 0.36;
      cloudRef.current.rotation.x = Math.sin(state.clock.elapsedTime * 0.35) * 0.18;
    }
  });

  return (
    <group>
      {/* Compact dense nucleus */}
      <mesh>
        <sphereGeometry args={[0.16, 20, 20]} />
        <meshStandardMaterial
          color="#EF4444"
          emissive="#DC2626"
          emissiveIntensity={1.25}
        />
      </mesh>

      {/* Luminous 3D quantum probability cloud */}
      <points ref={cloudRef} geometry={cloudGeometry}>
        <pointsMaterial
          size={0.11}
          map={spriteTex}
          vertexColors
          transparent
          opacity={0.78}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </points>
    </group>
  );
};

/* -------------------------------------------------------------------------- */
/* MAIN EXPORTED 3D VIEWER WRAPPER                                            */
/* -------------------------------------------------------------------------- */
export const AtomicModel3DViewer: React.FC<AtomicModel3DViewerProps> = ({
  modelId,
  caption,
}) => {
  const [rutherfordBurst, setRutherfordBurst] = useState(0);
  const [bohrTrigger, setBohrTrigger] = useState<BohrTriggerState | null>(null);
  const [resetKey, setResetKey] = useState(0);

  return (
    <div className="flex flex-col rounded-xl border border-white/10 bg-[#0A0C14]/70 overflow-hidden">
      {/* Top Viewer Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 border-b border-white/10 bg-[#10121B]/85">
        <div className="flex items-center gap-2">
          <Sparkles className="w-3.5 h-3.5 text-[#38BDF8]" />
          <span className="text-xs font-bold tracking-wide text-[#F4F1EA]">
            Simulasi 3D Interaktif —{' '}
            <span className="text-[#FF8733] uppercase font-mono">
              {modelId === 'quantum' ? 'Mekanika Kuantum' : modelId}
            </span>
          </span>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {modelId === 'rutherford' && (
            <button
              type="button"
              onClick={() => setRutherfordBurst((c) => c + 1)}
              className="px-2.5 py-1 rounded-md bg-[#F59E0B] hover:bg-[#FBBF24] text-[#09090D] text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-colors"
            >
              <Flame className="w-3 h-3" />
              <span>Tembakkan Berkas Sinar α</span>
            </button>
          )}

          {modelId === 'bohr' && (
            <>
              <button
                type="button"
                onClick={() =>
                  setBohrTrigger((prev) => ({
                    id: (prev?.id ?? 0) + 1,
                    direction: 'excite',
                  }))
                }
                className="px-2.5 py-1 rounded-md bg-[#38BDF8]/20 hover:bg-[#38BDF8]/35 border border-[#38BDF8]/50 text-[#38BDF8] text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-colors"
              >
                <Zap className="w-3 h-3" />
                <span>Eksitasi (n₁→n₃)</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  setBohrTrigger((prev) => ({
                    id: (prev?.id ?? 0) + 1,
                    direction: 'emit',
                  }))
                }
                className="px-2.5 py-1 rounded-md bg-[#F59E0B]/20 hover:bg-[#F59E0B]/35 border border-[#F59E0B]/50 text-[#FBBF24] text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-colors"
              >
                <Sparkles className="w-3 h-3" />
                <span>Emisi Foton (n₃→n₁)</span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => setResetKey((k) => k + 1)}
            title="Reset sudut kamera 3D"
            className="px-2 py-1 rounded-md bg-[#1B1E2B] hover:bg-[#2A2E40] border border-white/10 text-[#A6A9B7] hover:text-white text-[10px] font-semibold flex items-center gap-1 cursor-pointer transition-colors"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Reset Kamera</span>
          </button>
        </div>
      </div>

      {/* Opaque #07080F WebGL 3D Stage (Fluid excluded behind 3D models) */}
      <div className="relative h-[300px] sm:h-[340px] w-full bg-[#07080F]">
        <Canvas
          key={resetKey}
          camera={{ position: [0, 1.85, 5.4], fov: 44 }}
          gl={{ alpha: false, antialias: true, powerPreference: 'high-performance' }}
          dpr={[1, 1.75]}
          onCreated={({ gl }) => {
            gl.setClearColor('#07080F', 1);
          }}
        >
          <color attach="background" args={['#07080F']} />
          <ambientLight intensity={0.65} />
          <directionalLight position={[5, 6, 5]} intensity={1.35} color="#FFF7ED" />
          <pointLight position={[-4, -3, -4]} intensity={0.75} color="#38BDF8" />

          {modelId === 'dalton' && <DaltonModel3D />}
          {modelId === 'thomson' && <ThomsonModel3D />}
          {modelId === 'rutherford' && <RutherfordModel3D burstTrigger={rutherfordBurst} />}
          {modelId === 'bohr' && <BohrModel3D trigger={bohrTrigger} />}
          {modelId === 'quantum' && <QuantumCloudModel3D />}

          <OrbitControls
            enableDamping
            dampingFactor={0.08}
            enablePan={false}
            minDistance={3.0}
            maxDistance={9.0}
          />
        </Canvas>

        {/* Corner Legend Overlay (no backdrop-blur over canvas) */}
        <div className="pointer-events-none absolute bottom-2 left-2.5 right-2.5 flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono">
          <span className="px-2 py-0.5 rounded bg-[#090B12]/85 border border-white/10 text-[#A6A9B7]">
            Seret untuk memutar · Gulir untuk zoom
          </span>
          {modelId === 'bohr' && (
            <span className="px-2 py-0.5 rounded bg-[#090B12]/85 border border-white/10 text-[#F4F1EA]">
              <span className="text-[#10B981]">n=1 (K)</span> ·{' '}
              <span className="text-[#38BDF8]">n=2 (L)</span> ·{' '}
              <span className="text-[#A855F7]">n=3 (M)</span> ·{' '}
              <span className="text-[#FBBF24]">ΔE = hν</span>
            </span>
          )}
          {modelId === 'rutherford' && (
            <span className="px-2 py-0.5 rounded bg-[#090B12]/85 border border-white/10 text-[#F4F1EA]">
              <span className="text-[#FBBF24]">● Sinar α (He²⁺)</span> ·{' '}
              <span className="text-[#EF4444]">● Inti Emas (+)</span> ·{' '}
              <span className="text-[#38BDF8]">● Elektron (−)</span>
            </span>
          )}
          {modelId === 'quantum' && (
            <span className="px-2 py-0.5 rounded bg-[#090B12]/85 border border-white/10 text-[#F4F1EA]">
              <span className="text-[#F59E0B]">● Fase +ψ</span> ·{' '}
              <span className="text-[#38BDF8]">● Fase −ψ</span> · Awan Probabilitas |ψ|²
            </span>
          )}
        </div>
      </div>

      {/* Caption Bar */}
      <div className="px-3.5 py-2.5 border-t border-white/10 bg-[#10121B]/85 text-xs text-[#C7CAD6] leading-relaxed">
        {caption}
      </div>
    </div>
  );
};
