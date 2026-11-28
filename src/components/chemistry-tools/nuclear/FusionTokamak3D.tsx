import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { evaluateFusionIgnition } from './nuclearPhysics';

interface FusionTokamak3DProps {
  plasmaTempMK: number;
  magneticFieldT: number;
  triggerId: number;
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
}) => {
  const plasmaMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const plasmaMeshRef = useRef<THREE.Mesh>(null);
  const deutRef = useRef<THREE.Group>(null);
  const tritRef = useRef<THREE.Group>(null);
  const heliumRef = useRef<THREE.Group>(null);
  const neutronRef = useRef<THREE.Mesh>(null);
  const shockwaveRef = useRef<THREE.Mesh>(null);
  const shockwaveMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const flashLightRef = useRef<THREE.PointLight>(null);

  const animTimerRef = useRef<number>(-1);
  const animSuccessRef = useRef<boolean>(false);

  const evalInfo = useMemo(
    () => evaluateFusionIgnition(plasmaTempMK, magneticFieldT),
    [plasmaTempMK, magneticFieldT]
  );

  useEffect(() => {
    if (triggerId > 0) {
      animTimerRef.current = 0;
      animSuccessRef.current = evalInfo.canFuse;
    }
  }, [triggerId, evalInfo.canFuse]);

  useFrame(({ clock }, delta) => {
    const dt = Math.min(0.05, delta);
    const t = clock.getElapsedTime();
    const tempRatio = Math.max(0, Math.min(1, (plasmaTempMK - 10) / 240));
    const fieldRatio = Math.max(0, Math.min(1, (magneticFieldT - 1) / 13));

    // Plasma torus glow & magnetic pinch compression
    if (plasmaMatRef.current && plasmaMeshRef.current) {
      SCRATCH_COLOR_A.set('#7C3AED'); // Cooler purple plasma
      SCRATCH_COLOR_B.set('#38BDF8'); // Ultra-hot cyan-white plasma
      plasmaMatRef.current.color.copy(SCRATCH_COLOR_A).lerp(SCRATCH_COLOR_B, tempRatio);
      plasmaMatRef.current.emissive.copy(plasmaMatRef.current.color);
      plasmaMatRef.current.emissiveIntensity = 0.8 + tempRatio * 2.2;
      plasmaMatRef.current.opacity = 0.35 + fieldRatio * 0.42;

      const pinchScale = 1.15 - fieldRatio * 0.34;
      plasmaMeshRef.current.scale.set(1, pinchScale, 1);
      plasmaMeshRef.current.rotation.y = t * (0.4 + tempRatio * 1.4);
    }

    const majorR = 1.08;
    const centerY = 0.84;

    if (animTimerRef.current >= 0) {
      animTimerRef.current += dt;
      const elapsed = animTimerRef.current;

      if (elapsed < 0.7) {
        // Approach phase along the front arc of the torus
        const k = elapsed / 0.7;
        const sep = THREE.MathUtils.lerp(0.85, 0.10, k * k);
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
          // FUSION SUCCESS: He-4 + Fast Neutron + Shockwave Flash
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
          // COULOMB REPULSION: Bounce apart with electrostatic spark!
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
        if (shockwaveRef.current) shockwaveRef.current.visible = false;
        if (flashLightRef.current) flashLightRef.current.intensity = 0;
      }
    } else {
      // Ambient orbiting Deuterium & Tritium inside plasma ring
      const speed = 1.1 + tempRatio * 2.4;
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
      if (shockwaveRef.current) shockwaveRef.current.visible = false;
      if (flashLightRef.current) flashLightRef.current.intensity = 0;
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
        <cylinderGeometry args={[0.46, 0.40, 0.14, 32]} />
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
          roughness={0.1}
          depthWrite={false}
        />
      </mesh>

      {/* Deuterium Nucleus (1 Proton + 1 Neutron) */}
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

      {/* Tritium Nucleus (1 Proton + 2 Neutrons) */}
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

      {/* Ejected High-Energy Neutron */}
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
      <pointLight ref={flashLightRef} position={[0, 0.84, 1.15]} color="#38BDF8" intensity={0} distance={7} />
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
        <fog attach="fog" args={['#07080F', 9, 18]} />
        <StudioEnv />

        <ambientLight intensity={0.45} color="#CBD5E1" />
        <directionalLight position={[4, 6, 4]} intensity={1.3} color="#FFF7ED" castShadow={!isSoftwareGl} />
        <directionalLight position={[-4, 3, -3]} intensity={0.65} color="#93C5FD" />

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
          enableDamping
          dampingFactor={0.07}
          minDistance={2.4}
          maxDistance={7.2}
          maxPolarAngle={Math.PI / 2 - 0.06}
        />
      </Canvas>
      <div className="pointer-events-none absolute bottom-2 right-2.5 text-[10px] font-mono text-[#94A3B8]/80 bg-[#09090D]/80 px-2 py-0.5 rounded border border-white/10">
        Tokamak 3D · Seret putar · Gulir zoom
      </div>
    </div>
  );
};
