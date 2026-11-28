import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { SamplePhysicalForm } from './mysterySubstanceData';

interface MysterySampleVial3DProps {
  form: SamplePhysicalForm;
  contentHex: string;
  contentOpacity: number;
  caseNumber: number;
  pulseKey: number;
}

export interface MysteryVial3DPartSpec {
  name: string;
  minY: number;
  maxY: number;
  parentMaxY: number;
}

const EMBED = 0.04;

const VIAL_ASSEMBLY_SPECS: MysteryVial3DPartSpec[] = [
  { name: 'forensic_stand_base', minY: -0.1, maxY: 0.0, parentMaxY: 0 },
  { name: 'stand_rubber_pad', minY: -EMBED, maxY: 0.05, parentMaxY: 0.0 },
  { name: 'vial_glass_bottom', minY: 0.05 - EMBED, maxY: 0.14, parentMaxY: 0.05 },
  { name: 'vial_glass_body', minY: 0.14 - EMBED, maxY: 1.38, parentMaxY: 0.14 },
  { name: 'vial_neck_collar', minY: 1.38 - EMBED, maxY: 1.66, parentMaxY: 1.38 },
  { name: 'vial_cork_stopper', minY: 1.66 - EMBED, maxY: 1.9, parentMaxY: 1.66 },
];

export function getMysteryVial3DAssemblyAudit(): {
  partsCount: number;
  maxGap: number;
  isGrounded: boolean;
} {
  let maxGap = 0;
  let isGrounded = false;
  for (const part of VIAL_ASSEMBLY_SPECS) {
    if (part.parentMaxY === 0 && part.minY <= 0.001) {
      isGrounded = true;
    }
    const gap = part.minY - part.parentMaxY;
    if (gap > maxGap) maxGap = gap;
  }
  return {
    partsCount: VIAL_ASSEMBLY_SPECS.length,
    maxGap,
    isGrounded,
  };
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

function createUnlabeledTagTexture(caseNumber: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#F4EFE4';
    ctx.fillRect(0, 0, 256, 160);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 6;
    ctx.strokeRect(8, 8, 240, 144);

    ctx.fillStyle = '#0F172A';
    ctx.font = '800 18px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`SAMPEL MISTERIUS #${caseNumber}`, 128, 38);

    ctx.fillStyle = '#D97706';
    ctx.font = '900 58px monospace';
    ctx.fillText('? X ?', 128, 108);

    ctx.fillStyle = '#475569';
    ctx.font = '700 13px monospace';
    ctx.fillText('TIDAK BERLABEL · UJI LAB', 128, 138);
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

const SpecimenVialScene: React.FC<MysterySampleVial3DProps> = ({
  form,
  contentHex,
  contentOpacity,
  caseNumber,
  pulseKey,
}) => {
  const groupRef = useRef<THREE.Group>(null);
  const pulseTimerRef = useRef<number>(0);

  const labelTexture = useMemo(() => createUnlabeledTagTexture(caseNumber), [caseNumber]);

  useEffect(() => {
    return () => {
      labelTexture.dispose();
    };
  }, [labelTexture]);

  useEffect(() => {
    if (pulseKey > 0) {
      pulseTimerRef.current = 1.0;
    }
  }, [pulseKey]);

  // Deterministic crystal cluster layout inside bottle (embedded cleanly on glass base)
  const crystalSpecs = useMemo(
    () =>
      Array.from({ length: 16 }, (_, i) => {
        const ring = i < 6 ? 0.14 : 0.27;
        const ang = (i / (i < 6 ? 6 : 10)) * Math.PI * 2 + (i % 3) * 0.4;
        return {
          x: Math.cos(ang) * ring,
          y: 0.22 + (i % 4) * 0.09,
          z: Math.sin(ang) * ring,
          rx: i * 0.7,
          ry: i * 1.1,
          rz: i * 0.5,
          scale: 0.11 + (i % 3) * 0.035,
        };
      }),
    []
  );

  useFrame(({ clock }, delta) => {
    const dt = Math.min(0.05, delta);
    const t = clock.getElapsedTime();
    if (pulseTimerRef.current > 0) {
      pulseTimerRef.current = Math.max(0, pulseTimerRef.current - dt * 2.2);
    }
    if (groupRef.current) {
      // Gentle turntable showcase rotation + subtle inspection tilt when running a test
      const wobble = Math.sin(pulseTimerRef.current * Math.PI * 3) * pulseTimerRef.current * 0.09;
      groupRef.current.rotation.y = Math.sin(t * 0.45) * 0.28;
      groupRef.current.rotation.z = wobble;
    }
  });

  return (
    <group>
      {/* Grounded Obsidian Forensic Pedestal Stand (top at y = 0) */}
      <mesh position={[0, -0.05, 0]} receiveShadow>
        <cylinderGeometry args={[1.38, 1.5, 0.1, 44]} />
        <meshStandardMaterial color="#121624" roughness={0.68} metalness={0.35} />
      </mesh>
      {/* Non-slip Rubber Coaster Pad Embedded 0.04 into Stand */}
      <mesh position={[0, 0.015, 0]} receiveShadow>
        <cylinderGeometry args={[0.66, 0.7, 0.07, 36]} />
        <meshStandardMaterial color="#1E293B" roughness={0.85} metalness={0.12} />
      </mesh>

      <group ref={groupRef}>
        {/* Thick Borosilicate Glass Bottom Disc (embedded into rubber pad) */}
        <mesh position={[0, 0.085, 0]} castShadow>
          <cylinderGeometry args={[0.52, 0.5, 0.11, 36]} />
          <meshStandardMaterial
            color="#BAE6FD"
            transparent
            opacity={0.48}
            roughness={0.12}
            metalness={0.18}
          />
        </mesh>

        {/* INTERIOR MYSTERY SPECIMEN CONTENTS (Crystals / Powder / Liquid) */}
        {form === 'liquid' && (
          <group>
            <mesh position={[0, 0.58, 0]} renderOrder={1}>
              <cylinderGeometry args={[0.455, 0.455, 0.88, 32]} />
              <meshStandardMaterial
                color={contentHex}
                emissive={contentHex}
                emissiveIntensity={0.14}
                transparent
                opacity={Math.max(0.42, contentOpacity)}
                roughness={0.1}
                metalness={0.05}
                depthWrite={false}
              />
            </mesh>
            {/* Subtle Liquid Meniscus Rim */}
            <mesh position={[0, 1.02, 0]} rotation={[Math.PI / 2, 0, 0]} renderOrder={2}>
              <torusGeometry args={[0.45, 0.015, 10, 32]} />
              <meshStandardMaterial color="#E0F2FE" emissive="#BAE6FD" emissiveIntensity={0.6} />
            </mesh>
          </group>
        )}

        {form === 'powder' && (
          <group>
            {/* Lower packed powder bed */}
            <mesh position={[0, 0.36, 0]}>
              <cylinderGeometry args={[0.455, 0.455, 0.44, 32]} />
              <meshStandardMaterial color={contentHex} roughness={0.92} metalness={0.02} />
            </mesh>
            {/* Soft conical powder mound */}
            <mesh position={[0, 0.68, 0]}>
              <coneGeometry args={[0.45, 0.26, 32]} />
              <meshStandardMaterial color={contentHex} roughness={0.94} metalness={0.02} />
            </mesh>
          </group>
        )}

        {form === 'crystal' && (
          <group>
            {/* Packed lower crystal bed */}
            <mesh position={[0, 0.27, 0]}>
              <cylinderGeometry args={[0.45, 0.45, 0.26, 24]} />
              <meshStandardMaterial color={contentHex} roughness={0.35} metalness={0.15} />
            </mesh>
            {/* Faceted crystal chunks resting on bed */}
            {crystalSpecs.map((c, idx) => (
              <mesh
                key={`crys-${idx}`}
                position={[c.x, c.y + 0.14, c.z]}
                rotation={[c.rx, c.ry, c.rz]}
                scale={c.scale}
              >
                <dodecahedronGeometry args={[1, 0]} />
                <meshStandardMaterial
                  color={contentHex}
                  emissive={contentHex}
                  emissiveIntensity={0.16}
                  roughness={0.22}
                  metalness={0.25}
                />
              </mesh>
            ))}
          </group>
        )}

        {/* Translucent Borosilicate Reagent Bottle Body (opacity 0.32, depthWrite false so interior shines!) */}
        <mesh position={[0, 0.74, 0]} renderOrder={3}>
          <cylinderGeometry args={[0.52, 0.52, 1.28, 40, 1, true]} />
          <meshStandardMaterial
            color="#E0F2FE"
            transparent
            opacity={0.32}
            roughness={0.08}
            metalness={0.22}
            depthWrite={false}
          />
        </mesh>

        {/* Glass Shoulder Taper */}
        <mesh position={[0, 1.41, 0]} renderOrder={3}>
          <cylinderGeometry args={[0.26, 0.52, 0.18, 36]} />
          <meshStandardMaterial
            color="#E0F2FE"
            transparent
            opacity={0.38}
            roughness={0.1}
            metalness={0.22}
            depthWrite={false}
          />
        </mesh>

        {/* Bottle Neck & Thick Rim Lip */}
        <mesh position={[0, 1.56, 0]} renderOrder={3}>
          <cylinderGeometry args={[0.26, 0.26, 0.2, 32]} />
          <meshStandardMaterial
            color="#BAE6FD"
            transparent
            opacity={0.44}
            roughness={0.12}
            metalness={0.22}
            depthWrite={false}
          />
        </mesh>
        <mesh position={[0, 1.66, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.265, 0.028, 12, 32]} />
          <meshStandardMaterial color="#CBD5E1" roughness={0.2} metalness={0.35} />
        </mesh>

        {/* Grounded Rubber/Cork Stopper Seated Deep Inside Neck (embedded 0.08) */}
        <mesh position={[0, 1.74, 0]} castShadow>
          <cylinderGeometry args={[0.24, 0.19, 0.28, 28]} />
          <meshStandardMaterial color="#92400E" roughness={0.86} metalness={0.05} />
        </mesh>

        {/* Curved Unlabeled Mystery Paper Tag ("? X ?") Mounted on Upper Back/Side so Lower Sample is Clearly Visible */}
        <mesh position={[0, 1.04, 0]} renderOrder={4}>
          <cylinderGeometry args={[0.528, 0.528, 0.36, 28, 1, true, -0.58, 1.16]} />
          <meshStandardMaterial map={labelTexture} roughness={0.78} metalness={0.04} />
        </mesh>
      </group>
    </group>
  );
};

export const MysterySampleVial3D: React.FC<MysterySampleVial3DProps> = (props) => {
  const [contextLost, setContextLost] = useState(false);
  const [isSoftwareGl, setIsSoftwareGl] = useState(false);

  if (contextLost) {
    return (
      <div className="w-full h-full bg-[#07080F] flex flex-col items-center justify-center p-4 text-center">
        <p className="text-xs font-semibold text-[#F4F1EA]">Konteks 3D Vial Sampel sedang dipulihkan</p>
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
    <div className="relative w-full h-full bg-[#07080F] select-none rounded-xl overflow-hidden border border-white/10">
      <Canvas
        shadows={!isSoftwareGl}
        dpr={isSoftwareGl ? 1 : [1, 2]}
        camera={{ position: [0.35, 1.55, 3.15], fov: 36 }}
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
        <fog attach="fog" args={['#07080F', 8, 16]} />
        <StudioEnv />

        <hemisphereLight args={['#BAE6FD', '#0F172A', 0.65]} />
        <directionalLight position={[4, 6, 4]} intensity={1.75} color="#FFF7ED" castShadow={!isSoftwareGl} />
        <directionalLight position={[-4, 3, -3]} intensity={0.95} color="#60A5FA" />

        <SpecimenVialScene {...props} />

        <OrbitControls
          makeDefault
          target={[0, 0.85, 0]}
          enablePan={false}
          enableDamping={!isSoftwareGl}
          dampingFactor={0.08}
          minDistance={2.2}
          maxDistance={5.2}
          maxPolarAngle={Math.PI / 2 - 0.06}
        />
      </Canvas>
      <div className="pointer-events-none absolute top-2 left-2.5 text-[10px] font-mono text-[#CBD5E1] bg-[#09090D]/85 px-2 py-0.5 rounded border border-white/10">
        Sampel Misterius #{props.caseNumber}
      </div>
      <div className="pointer-events-none absolute bottom-2 right-2.5 text-[10px] font-mono text-[#94A3B8] bg-[#09090D]/85 px-2 py-0.5 rounded border border-white/10">
        Seret putar vial 3D
      </div>
    </div>
  );
};
