import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { ChemicalCompound } from '../../data/compounds';

export type ReactionPhaseState = 'idle' | 'running' | 'completed';

interface PackagingSampleScene3DProps {
  compound: ChemicalCompound;
  reactionState: ReactionPhaseState;
  reactionRunId: number;
  autoRotate: boolean;
  isSoftwareGl: boolean;
  onReactionComplete: () => void;
}

const REACTION_DURATION_SEC = 4.2;

// Module-scoped scratch objects to ensure zero allocations inside useFrame
const SCRATCH_COLOR_A = new THREE.Color();
const SCRATCH_COLOR_B = new THREE.Color();
const SCRATCH_COLOR_C = new THREE.Color();

function seededRandom(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h) + 1;
}

function createContainerLabelTexture(compound: ChemicalCompound): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 320;
  const ctx = canvas.getContext('2d')!;

  // Clean laboratory reagent stock background
  ctx.fillStyle = '#F3F5FA';
  ctx.fillRect(0, 0, 512, 320);

  // Subtle top accent band
  ctx.fillStyle = compound.packaging.labelAccent || '#2563EB';
  ctx.fillRect(0, 0, 512, 54);

  // Top header text
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 18px "Inter", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('ANALYTICAL GRADE · LAB REAGENT', 22, 28);

  // Outer crisp frame
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 4;
  ctx.strokeRect(10, 64, 492, 246);

  // Bold Chemical Formula
  ctx.fillStyle = '#0F172A';
  ctx.font = '800 54px "JetBrains Mono", monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  const formulaDisplay =
    compound.formula.length > 10 ? compound.formula.slice(0, 12) : compound.formula;
  ctx.fillText(formulaDisplay, 26, 80);

  // Indonesian Name
  ctx.fillStyle = '#1E293B';
  ctx.font = '700 24px "Inter", system-ui, sans-serif';
  ctx.fillText(compound.nameId.slice(0, 26), 26, 148);

  // English Name
  ctx.fillStyle = '#475569';
  ctx.font = '500 18px "Inter", system-ui, sans-serif';
  ctx.fillText(compound.nameEn.slice(0, 30), 26, 180);

  // Divider line
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(24, 214);
  ctx.lineTo(488, 214);
  ctx.stroke();

  // Bottom specs row
  ctx.fillStyle = '#0F172A';
  ctx.font = '700 17px "JetBrains Mono", monospace';
  ctx.fillText(`Mr ${compound.molarMassGmol} g/mol`, 26, 228);
  ctx.fillStyle = '#334155';
  ctx.font = '600 16px "Inter", system-ui, sans-serif';
  ctx.fillText(`Net: ${compound.packaging.netContentLabel}`, 26, 256);

  // Hazard band bottom right
  const hazardText = compound.packaging.hazardLabel || 'Standard';
  const isDanger = /flammable|toxic|corrosive|oxidizer|irritant|gas/i.test(hazardText);

  // Mini GHS diamond graphic
  ctx.save();
  ctx.translate(442, 134);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(-26, -26, 52, 52);
  ctx.strokeStyle = isDanger ? '#DC2626' : '#0284C7';
  ctx.lineWidth = 5;
  ctx.strokeRect(-26, -26, 52, 52);
  ctx.restore();

  ctx.fillStyle = isDanger ? '#B91C1C' : '#0369A1';
  ctx.font = '800 22px "Inter", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(isDanger ? '!' : '✓', 442, 135);

  // Hazard label footer right
  ctx.fillStyle = isDanger ? '#DC2626' : '#0F766E';
  ctx.fillRect(256, 226, 228, 36);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 15px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(hazardText.toUpperCase().slice(0, 20), 370, 245);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

const LabContainer3D: React.FC<{
  compound: ChemicalCompound;
  labelTexture: THREE.CanvasTexture;
}> = ({ compound, labelTexture }) => {
  const { containerType, containerColor, capColor, labelAccent, sampleColor } = compound.packaging;

  if (containerType === 'jerrycan') {
    return (
      <group position={[-1.12, 0, 0]} rotation={[0, 0.28, 0]}>
        {/* Molded HDPE lower base plinth */}
        <mesh position={[0, 0.08, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.28, 0.16, 0.82]} />
          <meshStandardMaterial color={containerColor} roughness={0.62} metalness={0.05} />
        </mesh>
        {/* Main jerrycan torso */}
        <mesh position={[0, 0.86, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.32, 1.42, 0.86]} />
          <meshStandardMaterial color={containerColor} roughness={0.56} metalness={0.05} />
        </mesh>
        {/* Side structural grip ribs (left & right) */}
        {[-0.67, 0.67].map((xPos, i) => (
          <group key={i} position={[xPos, 0.85, 0]}>
            {[-0.25, 0, 0.25].map((yOff, j) => (
              <mesh key={j} position={[0, yOff, 0]}>
                <boxGeometry args={[0.04, 0.11, 0.64]} />
                <meshStandardMaterial color={containerColor} roughness={0.68} metalness={0.06} />
              </mesh>
            ))}
          </group>
        ))}
        {/* Sloped upper shoulder block */}
        <mesh position={[0, 1.66, 0]} castShadow>
          <boxGeometry args={[1.18, 0.2, 0.76]} />
          <meshStandardMaterial color={containerColor} roughness={0.55} metalness={0.05} />
        </mesh>
        {/* Integrated carrying handle (2 pillars + bridge) */}
        <mesh position={[-0.36, 1.88, 0]} castShadow>
          <boxGeometry args={[0.14, 0.28, 0.2]} />
          <meshStandardMaterial color={containerColor} roughness={0.58} metalness={0.05} />
        </mesh>
        <mesh position={[0.08, 1.88, 0]} castShadow>
          <boxGeometry args={[0.14, 0.28, 0.2]} />
          <meshStandardMaterial color={containerColor} roughness={0.58} metalness={0.05} />
        </mesh>
        <mesh position={[-0.14, 2.02, 0]} castShadow>
          <boxGeometry args={[0.6, 0.12, 0.22]} />
          <meshStandardMaterial color={containerColor} roughness={0.54} metalness={0.06} />
        </mesh>
        {/* Offset pouring spout neck */}
        <mesh position={[0.42, 1.84, 0]} castShadow>
          <cylinderGeometry args={[0.14, 0.16, 0.2, 20]} />
          <meshStandardMaterial color={containerColor} roughness={0.5} metalness={0.08} />
        </mesh>
        {/* Ribbed threaded cap */}
        <mesh position={[0.42, 1.98, 0]} castShadow>
          <cylinderGeometry args={[0.175, 0.175, 0.14, 20]} />
          <meshStandardMaterial color={capColor} roughness={0.44} metalness={0.12} />
        </mesh>
        {/* Tamper collar ring */}
        <mesh position={[0.42, 1.89, 0]}>
          <cylinderGeometry args={[0.18, 0.18, 0.035, 20]} />
          <meshStandardMaterial color={labelAccent} roughness={0.4} metalness={0.15} />
        </mesh>
        {/* Front crisp reagent label */}
        <mesh position={[0, 0.9, 0.436]}>
          <planeGeometry args={[1.08, 0.68]} />
          <meshStandardMaterial
            map={labelTexture}
            roughness={0.42}
            metalness={0.04}
            polygonOffset
            polygonOffsetFactor={-1}
          />
        </mesh>
      </group>
    );
  }

  if (containerType === 'reagent_bottle') {
    return (
      <group position={[-1.12, 0, 0]} rotation={[0, 0.18, 0]}>
        {/* Thick glass bottle base */}
        <mesh position={[0, 0.07, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.58, 0.6, 0.14, 32]} />
          <meshStandardMaterial
            color={containerColor}
            roughness={0.16}
            metalness={0.12}
            transparent
            opacity={0.78}
          />
        </mesh>
        {/* Inner chemical liquid volume */}
        <mesh position={[0, 0.68, 0]}>
          <cylinderGeometry args={[0.51, 0.52, 1.12, 28]} />
          <meshStandardMaterial
            color={sampleColor}
            roughness={0.18}
            metalness={0.08}
            transparent
            opacity={0.84}
          />
        </mesh>
        {/* Meniscus glossy liquid top */}
        <mesh position={[0, 1.245, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.51, 28]} />
          <meshStandardMaterial color={sampleColor} roughness={0.1} metalness={0.15} />
        </mesh>
        {/* Outer translucent glass bottle cylinder */}
        <mesh position={[0, 0.82, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.59, 0.59, 1.38, 32]} />
          <meshStandardMaterial
            color={containerColor}
            roughness={0.12}
            metalness={0.1}
            transparent
            opacity={0.42}
            depthWrite={false}
          />
        </mesh>
        {/* Tapered glass shoulder cone */}
        <mesh position={[0, 1.68, 0]} castShadow>
          <cylinderGeometry args={[0.24, 0.59, 0.36, 32]} />
          <meshStandardMaterial
            color={containerColor}
            roughness={0.12}
            metalness={0.1}
            transparent
            opacity={0.48}
            depthWrite={false}
          />
        </mesh>
        {/* Glass neck & pouring collar */}
        <mesh position={[0, 1.94, 0]} castShadow>
          <cylinderGeometry args={[0.23, 0.24, 0.18, 24]} />
          <meshStandardMaterial
            color={containerColor}
            roughness={0.14}
            metalness={0.1}
            transparent
            opacity={0.62}
          />
        </mesh>
        <mesh position={[0, 1.92, 0]}>
          <torusGeometry args={[0.24, 0.032, 12, 24]} />
          <meshStandardMaterial color={labelAccent} roughness={0.4} metalness={0.15} />
        </mesh>
        {/* Chemical-resistant GL45 screw cap */}
        <mesh position={[0, 2.12, 0]} castShadow>
          <cylinderGeometry args={[0.27, 0.27, 0.24, 24]} />
          <meshStandardMaterial color={capColor} roughness={0.42} metalness={0.14} />
        </mesh>
        {/* Curved front reagent label */}
        <mesh position={[0, 0.84, 0]} rotation={[0, -Math.PI * 0.55, 0]}>
          <cylinderGeometry args={[0.602, 0.602, 0.72, 32, 1, true, 0, Math.PI * 1.1]} />
          <meshStandardMaterial
            map={labelTexture}
            roughness={0.45}
            metalness={0.02}
            side={THREE.DoubleSide}
          />
        </mesh>
      </group>
    );
  }

  if (containerType === 'jar_shaker') {
    return (
      <group position={[-1.12, 0, 0]} rotation={[0, 0.2, 0]}>
        {/* Stainless rimmed glass base */}
        <mesh position={[0, 0.06, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.56, 0.58, 0.12, 12]} />
          <meshStandardMaterial color="#94A3B8" roughness={0.28} metalness={0.72} />
        </mesh>
        {/* Inner granular salt/sugar crystal fill */}
        <mesh position={[0, 0.68, 0]}>
          <cylinderGeometry args={[0.49, 0.5, 1.12, 16]} />
          <meshStandardMaterial color={sampleColor} roughness={0.86} metalness={0.04} />
        </mesh>
        {/* 12-faceted clear glass jar body */}
        <mesh position={[0, 0.76, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.57, 0.57, 1.28, 12]} />
          <meshStandardMaterial
            color={containerColor}
            roughness={0.14}
            metalness={0.08}
            transparent
            opacity={0.38}
            depthWrite={false}
          />
        </mesh>
        {/* Tapered neck shoulder */}
        <mesh position={[0, 1.48, 0]}>
          <cylinderGeometry args={[0.46, 0.56, 0.16, 16]} />
          <meshStandardMaterial
            color={containerColor}
            roughness={0.18}
            metalness={0.08}
            transparent
            opacity={0.5}
          />
        </mesh>
        {/* Metallic screw shaker cap */}
        <mesh position={[0, 1.66, 0]} castShadow>
          <cylinderGeometry args={[0.48, 0.48, 0.22, 24]} />
          <meshStandardMaterial color={capColor} roughness={0.28} metalness={0.68} />
        </mesh>
        {/* Shaker dome top & subtle accent ring */}
        <mesh position={[0, 1.77, 0]} castShadow>
          <sphereGeometry args={[0.47, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2.6]} />
          <meshStandardMaterial color={capColor} roughness={0.26} metalness={0.72} />
        </mesh>
        <mesh position={[0, 1.56, 0]}>
          <cylinderGeometry args={[0.495, 0.495, 0.045, 24]} />
          <meshStandardMaterial color={labelAccent} roughness={0.4} metalness={0.2} />
        </mesh>
        {/* Curved front label */}
        <mesh position={[0, 0.78, 0]} rotation={[0, -Math.PI * 0.52, 0]}>
          <cylinderGeometry args={[0.585, 0.585, 0.66, 28, 1, true, 0, Math.PI * 1.04]} />
          <meshStandardMaterial
            map={labelTexture}
            roughness={0.44}
            metalness={0.04}
            side={THREE.DoubleSide}
          />
        </mesh>
      </group>
    );
  }

  if (containerType === 'gas_cylinder') {
    return (
      <group position={[-1.12, 0, 0]} rotation={[0, 0.22, 0]}>
        {/* Heavy steel foot ring */}
        <mesh position={[0, 0.08, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.47, 0.5, 0.16, 28]} />
          <meshStandardMaterial color="#1E293B" roughness={0.52} metalness={0.65} />
        </mesh>
        {/* Main pressurized steel body */}
        <mesh position={[0, 1.0, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.46, 0.46, 1.72, 32]} />
          <meshStandardMaterial color={containerColor} roughness={0.34} metalness={0.56} />
        </mesh>
        {/* Hemispherical steel dome shoulder */}
        <mesh position={[0, 1.86, 0]} castShadow>
          <sphereGeometry args={[0.46, 32, 18, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshStandardMaterial color={containerColor} roughness={0.32} metalness={0.58} />
        </mesh>
        {/* Color-coded hazard identification collar */}
        <mesh position={[0, 1.76, 0]}>
          <cylinderGeometry args={[0.468, 0.468, 0.14, 32]} />
          <meshStandardMaterial color={labelAccent} roughness={0.4} metalness={0.25} />
        </mesh>
        {/* Neck mounting boss */}
        <mesh position={[0, 2.34, 0]} castShadow>
          <cylinderGeometry args={[0.14, 0.17, 0.16, 20]} />
          <meshStandardMaterial color="#334155" roughness={0.38} metalness={0.72} />
        </mesh>
        {/* Brass valve block & stem */}
        <mesh position={[0, 2.52, 0]} castShadow>
          <cylinderGeometry args={[0.095, 0.11, 0.24, 18]} />
          <meshStandardMaterial color="#D4AF37" roughness={0.26} metalness={0.84} />
        </mesh>
        {/* Brass side outlet nozzle directed toward sample */}
        <mesh position={[0.18, 2.52, 0]} rotation={[0, 0, -Math.PI / 2]}>
          <cylinderGeometry args={[0.045, 0.05, 0.24, 14]} />
          <meshStandardMaterial color="#D4AF37" roughness={0.24} metalness={0.85} />
        </mesh>
        {/* Mini pressure regulator gauge */}
        <mesh position={[-0.17, 2.54, 0.05]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.1, 0.1, 0.05, 20]} />
          <meshStandardMaterial color="#E2E8F0" roughness={0.22} metalness={0.6} />
        </mesh>
        {/* Valve handwheel rim & spokes */}
        <mesh position={[0, 2.68, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <torusGeometry args={[0.19, 0.032, 10, 24]} />
          <meshStandardMaterial color={capColor} roughness={0.38} metalness={0.42} />
        </mesh>
        <mesh position={[0, 2.68, 0]}>
          <boxGeometry args={[0.36, 0.035, 0.04]} />
          <meshStandardMaterial color={capColor} roughness={0.38} metalness={0.42} />
        </mesh>
        <mesh position={[0, 2.68, 0]}>
          <boxGeometry args={[0.04, 0.035, 0.36]} />
          <meshStandardMaterial color={capColor} roughness={0.38} metalness={0.42} />
        </mesh>
        {/* Curved front stencil label */}
        <mesh position={[0, 1.02, 0]} rotation={[0, -Math.PI * 0.56, 0]}>
          <cylinderGeometry args={[0.472, 0.472, 0.68, 32, 1, true, 0, Math.PI * 1.12]} />
          <meshStandardMaterial
            map={labelTexture}
            roughness={0.44}
            metalness={0.08}
            side={THREE.DoubleSide}
          />
        </mesh>
      </group>
    );
  }

  // Default: powder_tub (wide matte HDPE chemical drum/tub)
  return (
    <group position={[-1.12, 0, 0]} rotation={[0, 0.22, 0]}>
      {/* Base foot bevel */}
      <mesh position={[0, 0.06, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.68, 0.65, 0.12, 32]} />
        <meshStandardMaterial color={containerColor} roughness={0.62} metalness={0.05} />
      </mesh>
      {/* Main HDPE chemical tub */}
      <mesh position={[0, 0.72, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.7, 0.69, 1.24, 32]} />
        <meshStandardMaterial color={containerColor} roughness={0.58} metalness={0.05} />
      </mesh>
      {/* Accent safety collar band */}
      <mesh position={[0, 1.32, 0]}>
        <cylinderGeometry args={[0.72, 0.72, 0.065, 32]} />
        <meshStandardMaterial color={labelAccent} roughness={0.42} metalness={0.12} />
      </mesh>
      {/* Wide-mouth ribbed screw lid */}
      <mesh position={[0, 1.48, 0]} castShadow>
        <cylinderGeometry args={[0.73, 0.73, 0.26, 28]} />
        <meshStandardMaterial color={capColor} roughness={0.46} metalness={0.12} />
      </mesh>
      {/* Lid top recessed rim */}
      <mesh position={[0, 1.62, 0]}>
        <cylinderGeometry args={[0.65, 0.69, 0.04, 28]} />
        <meshStandardMaterial color={capColor} roughness={0.42} metalness={0.16} />
      </mesh>
      {/* Curved front reagent label */}
      <mesh position={[0, 0.72, 0]} rotation={[0, -Math.PI * 0.5, 0]}>
        <cylinderGeometry args={[0.712, 0.712, 0.76, 32, 1, true, 0, Math.PI]} />
        <meshStandardMaterial
          map={labelTexture}
          roughness={0.42}
          metalness={0.04}
          side={THREE.DoubleSide}
        />
      </mesh>
    </group>
  );
};

interface CrystalSeed {
  x: number;
  y: number;
  z: number;
  rx: number;
  ry: number;
  rz: number;
  scale: number;
}

interface ParticleSeed {
  angle: number;
  radius: number;
  speed: number;
  phase: number;
  size: number;
  tiltX: number;
  tiltZ: number;
  burstDx: number;
  burstDz: number;
}

export const PackagingSampleScene3D: React.FC<PackagingSampleScene3DProps> = ({
  compound,
  reactionState,
  reactionRunId,
  autoRotate,
  isSoftwareGl,
  onReactionComplete,
}) => {
  const stageGroupRef = useRef<THREE.Group>(null);
  const progressRef = useRef(0);
  const completedNotifiedRef = useRef(false);

  // Refs for animated meshes across all 6 reaction archetypes
  const puddleGroupRef = useRef<THREE.Group>(null);
  const puddleMatRef = useRef<THREE.MeshStandardMaterial>(null);

  const solidGroupRef = useRef<THREE.Group>(null);
  const solutionPoolRef = useRef<THREE.Mesh>(null);
  const solutionMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const pipetteGroupRef = useRef<THREE.Group>(null);

  const bacteriaRefs = useRef<Array<THREE.Mesh | null>>([]);
  const bacteriaMatRefs = useRef<Array<THREE.MeshStandardMaterial | null>>([]);
  const dropletRefs = useRef<Array<THREE.Mesh | null>>([]);
  const vaporRefs = useRef<Array<THREE.Mesh | null>>([]);
  const vaporMatRefs = useRef<Array<THREE.MeshStandardMaterial | null>>([]);
  const bubbleRefs = useRef<Array<THREE.Mesh | null>>([]);

  const phRigRef = useRef<THREE.Group>(null);
  const phTipMatRef = useRef<THREE.MeshStandardMaterial>(null);

  const flameGroupRef = useRef<THREE.Group>(null);
  const flameOuterRef = useRef<THREE.Mesh>(null);
  const flameInnerRef = useRef<THREE.Mesh>(null);
  const flameLightRef = useRef<THREE.PointLight>(null);
  const emberRefs = useRef<Array<THREE.Mesh | null>>([]);

  const splintGroupRef = useRef<THREE.Group>(null);
  const splintFlareRef = useRef<THREE.Mesh>(null);

  // Label texture created per compound and disposed cleanly on change/unmount
  const labelTexture = useMemo(() => createContainerLabelTexture(compound), [compound]);
  useEffect(() => {
    return () => {
      labelTexture.dispose();
    };
  }, [labelTexture]);

  // Deterministic crystal & particle layouts keyed by compound ID
  const { crystalSeeds, particleSeeds } = useMemo(() => {
    const rng = seededRandom(hashString(compound.id));
    const crystals: CrystalSeed[] = [];
    for (let i = 0; i < 22; i++) {
      const layer = i < 12 ? 0 : i < 19 ? 1 : 2;
      const r =
        layer === 0
          ? 0.14 + rng() * 0.44
          : layer === 1
          ? 0.06 + rng() * 0.28
          : rng() * 0.14;
      const a = rng() * Math.PI * 2;
      crystals.push({
        x: Math.cos(a) * r,
        y: 0.07 + layer * 0.11 + rng() * 0.05,
        z: Math.sin(a) * r,
        rx: rng() * Math.PI,
        ry: rng() * Math.PI,
        rz: rng() * Math.PI,
        scale: 0.085 + rng() * 0.075,
      });
    }

    const particles: ParticleSeed[] = [];
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2 + (rng() - 0.5) * 0.4;
      const r = 0.08 + rng() * 0.56;
      particles.push({
        angle: a,
        radius: r,
        speed: 0.7 + rng() * 0.9,
        phase: rng(),
        size: 0.05 + rng() * 0.065,
        tiltX: (rng() - 0.5) * 1.1,
        tiltZ: (rng() - 0.5) * 1.1,
        burstDx: Math.cos(a) * (0.28 + rng() * 0.35),
        burstDz: Math.sin(a) * (0.28 + rng() * 0.35),
      });
    }
    return { crystalSeeds: crystals, particleSeeds: particles };
  }, [compound.id]);

  // Reset animation progress when state goes idle or compound/run changes
  useEffect(() => {
    if (reactionState === 'idle') {
      progressRef.current = 0;
      completedNotifiedRef.current = false;
    } else if (reactionState === 'running') {
      progressRef.current = 0;
      completedNotifiedRef.current = false;
    }
  }, [reactionState, reactionRunId, compound.id]);

  const actionType = compound.interaction.actionType;
  const gasBehavior = compound.interaction.gasBehavior || 'inert_stream';
  const isSlowEvap = compound.id === 'c3h8o3'; // Glycerol boils at 290°C

  useFrame((state, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const tNow = state.clock.elapsedTime;

    if (stageGroupRef.current && autoRotate) {
      stageGroupRef.current.rotation.y += delta * 0.16;
    }

    if (reactionState === 'running') {
      progressRef.current = Math.min(1, progressRef.current + delta / REACTION_DURATION_SEC);
      if (progressRef.current >= 1 && !completedNotifiedRef.current) {
        completedNotifiedRef.current = true;
        onReactionComplete();
      }
    } else if (reactionState === 'completed') {
      progressRef.current = 1;
    } else {
      progressRef.current = 0;
    }

    const p = progressRef.current;

    // 1. DISINFECT BACTERIA (C2H5OH, H2O2, NaClO)
    if (actionType === 'disinfect_bacteria') {
      for (let i = 0; i < 18; i++) {
        const mesh = bacteriaRefs.current[i];
        const mat = bacteriaMatRefs.current[i];
        const seed = particleSeeds[i];
        if (!mesh || !mat) continue;

        if (reactionState === 'idle') {
          mesh.visible = false;
          continue;
        }

        const dropT = THREE.MathUtils.clamp((p - seed.phase * 0.12) / 0.22, 0, 1);
        const swellT = THREE.MathUtils.clamp((p - 0.24) / 0.3, 0, 1);
        const lysisT = THREE.MathUtils.clamp((p - 0.54 - seed.phase * 0.08) / 0.4, 0, 1);

        if (lysisT >= 0.99) {
          mesh.visible = false;
          continue;
        }
        mesh.visible = true;

        const baseX = Math.cos(seed.angle) * (seed.radius * 0.88);
        const baseZ = Math.sin(seed.angle) * (seed.radius * 0.88);
        const yFall = THREE.MathUtils.lerp(1.55 + seed.phase * 0.5, 0.075, dropT * dropT);
        const wriggle = (1 - lysisT) * Math.sin(tNow * 14 + i * 1.9) * 0.03 * dropT;

        mesh.position.set(
          baseX + wriggle + seed.burstDx * lysisT * 1.15,
          yFall + lysisT * 0.16,
          baseZ + wriggle * 0.8 + seed.burstDz * lysisT * 1.15
        );
        mesh.rotation.set(
          seed.tiltX + lysisT * 2.4,
          seed.angle + tNow * (1.8 - lysisT),
          seed.tiltZ + lysisT * 1.8
        );

        const s = (1 + swellT * 0.45) * (1 - lysisT * 0.92);
        mesh.scale.set(s, s * (1 - lysisT * 0.45), s);

        // Color shift: vibrant lime green -> stressed yellow -> coral lysis
        SCRATCH_COLOR_A.set('#65A30D');
        SCRATCH_COLOR_B.set('#FACC15');
        SCRATCH_COLOR_C.set('#FB7185');
        if (lysisT > 0) {
          mat.color.copy(SCRATCH_COLOR_B).lerp(SCRATCH_COLOR_C, lysisT);
        } else {
          mat.color.copy(SCRATCH_COLOR_A).lerp(SCRATCH_COLOR_B, swellT);
        }
        mat.opacity = Math.max(0, 1 - lysisT);
      }
    }

    // 2. DISSOLVE WATER (NaCl, Sucrose, CuSO4, KMnO4, etc.)
    if (actionType === 'dissolve_water') {
      const dissolveT = THREE.MathUtils.clamp((p - 0.16) / 0.78, 0, 1);
      if (solidGroupRef.current) {
        const solidScale = Math.max(0.01, 1 - dissolveT * 0.98);
        solidGroupRef.current.scale.set(solidScale, solidScale * (1 - dissolveT * 0.4), solidScale);
        solidGroupRef.current.visible = dissolveT < 0.98;
      }
      if (solutionPoolRef.current && solutionMatRef.current) {
        const poolT = THREE.MathUtils.clamp((p - 0.06) / 0.65, 0, 1);
        solutionPoolRef.current.visible = poolT > 0.01;
        const poolR = 0.2 + poolT * 0.82;
        solutionPoolRef.current.scale.set(poolR, 1, poolR);
        solutionMatRef.current.opacity = 0.25 + poolT * 0.62;
      }
      if (pipetteGroupRef.current) {
        const pourActive = reactionState === 'running' && p < 0.68;
        pipetteGroupRef.current.visible = pourActive;
        if (pourActive) {
          pipetteGroupRef.current.position.y = 1.62 + Math.sin(tNow * 3) * 0.03;
          pipetteGroupRef.current.rotation.z = -0.42 - Math.sin(p * Math.PI) * 0.18;
        }
      }
      for (let i = 0; i < 16; i++) {
        const drop = dropletRefs.current[i];
        const seed = particleSeeds[i];
        if (!drop) continue;
        const active = reactionState === 'running' && p < 0.62;
        drop.visible = active;
        if (active) {
          const cycle = (tNow * 2.1 + seed.phase) % 1;
          drop.position.set(
            (seed.radius - 0.34) * 0.22,
            THREE.MathUtils.lerp(1.42, 0.06, cycle * cycle),
            Math.sin(seed.angle) * 0.09
          );
          const ds = 0.055 * (1 - cycle * 0.25);
          drop.scale.set(ds, ds * 1.45, ds);
        }
      }
    }

    // 3. EVAPORATE VAPOR (Acetone, Methanol, Ammonia, Benzene, Water, Glycerol)
    if (actionType === 'evaporate_vapor' || compound.physicalState === 'liquid') {
      const isEvapAction = actionType === 'evaporate_vapor';
      if (puddleGroupRef.current && puddleMatRef.current) {
        if (isEvapAction) {
          const shrinkFactor = isSlowEvap ? 0.12 : 0.72;
          const s = 1 - p * shrinkFactor;
          puddleGroupRef.current.scale.set(s, Math.max(0.25, 1 - p * (shrinkFactor * 0.8)), s);
          puddleMatRef.current.opacity = isSlowEvap ? 0.88 : Math.max(0.16, 0.86 - p * 0.68);
        } else {
          puddleGroupRef.current.scale.set(1, 1, 1);
          puddleMatRef.current.opacity = 0.85;
        }
      }

      const activeVaporCount = isEvapAction && reactionState !== 'idle' ? 24 : 8;
      for (let i = 0; i < 24; i++) {
        const mesh = vaporRefs.current[i];
        const mat = vaporMatRefs.current[i];
        const seed = particleSeeds[i];
        if (!mesh || !mat) continue;

        if (i >= activeVaporCount) {
          mesh.visible = false;
          continue;
        }
        mesh.visible = true;
        const speedMult = isEvapAction && reactionState === 'running' ? (isSlowEvap ? 0.65 : 1.75) : 0.42;
        const cycle = (tNow * seed.speed * 0.36 * speedMult + seed.phase) % 1;
        const maxH = isEvapAction && reactionState === 'running' ? (isSlowEvap ? 1.05 : 2.15) : 0.85;
        const spread = 0.55 + cycle * 0.55;
        mesh.position.set(
          Math.cos(seed.angle + cycle * 1.4) * seed.radius * spread,
          0.08 + cycle * maxH,
          Math.sin(seed.angle + cycle * 1.4) * seed.radius * spread
        );
        const s = seed.size * (0.7 + cycle * 1.9);
        mesh.scale.set(s, s * 0.85, s);
        const baseAlpha = isEvapAction && reactionState === 'running' ? (isSlowEvap ? 0.22 : 0.42) : 0.14;
        mat.opacity = Math.sin(cycle * Math.PI) * baseAlpha;
      }
    }

    // 4. PH INDICATOR & EFFERVESCENCE (Acids, Bases, Carbonates, Oxides, Aspirin)
    if (actionType === 'ph_reaction') {
      if (phRigRef.current && phTipMatRef.current) {
        if (reactionState === 'idle') {
          phRigRef.current.visible = false;
        } else {
          phRigRef.current.visible = true;
          const dipT = THREE.MathUtils.clamp(p / 0.3, 0, 1);
          const colorT = THREE.MathUtils.clamp((p - 0.28) / 0.55, 0, 1);
          // Dip down smoothly into sample dish then lift slightly at completion so color is clear
          const liftT = THREE.MathUtils.clamp((p - 0.86) / 0.14, 0, 1);
          const yPos =
            THREE.MathUtils.lerp(1.72, 0.32, Math.sin(dipT * Math.PI * 0.5)) + liftT * 0.22;
          phRigRef.current.position.set(0, yPos, 0);
          phRigRef.current.rotation.z = Math.sin(tNow * 2) * 0.025;

          SCRATCH_COLOR_A.set('#FEF3C7');
          SCRATCH_COLOR_B.set(compound.interaction.pHStripHex || '#22C55E');
          phTipMatRef.current.color.copy(SCRATCH_COLOR_A).lerp(SCRATCH_COLOR_B, colorT);
        }
      }

      // Effervescent fizz bubbles when fizzing === true
      const showFizz = Boolean(compound.interaction.fizzing) && reactionState !== 'idle' && p > 0.18;
      for (let i = 0; i < 16; i++) {
        const b = bubbleRefs.current[i];
        const seed = particleSeeds[i];
        if (!b) continue;
        b.visible = showFizz;
        if (showFizz) {
          const cycle = (tNow * (1.2 + seed.speed * 0.6) + seed.phase) % 1;
          b.position.set(
            Math.cos(seed.angle) * seed.radius * 0.62,
            0.08 + cycle * 0.92,
            Math.sin(seed.angle) * seed.radius * 0.62
          );
          const bs = 0.032 + Math.sin(cycle * Math.PI) * 0.036;
          b.scale.set(bs, bs, bs);
        }
      }
    }

    // 5. COMBUSTION FLAME (CH4, C3H8, C8H18, C2H4, CO)
    if (actionType === 'combustion_flame') {
      const burning = reactionState === 'running';
      const intensity = burning
        ? Math.sin(Math.min(1, p / 0.16) * (Math.PI / 2)) *
          (1 - THREE.MathUtils.clamp((p - 0.78) / 0.22, 0, 1))
        : 0;

      if (flameGroupRef.current) {
        flameGroupRef.current.visible = intensity > 0.02;
        const flicker = 0.92 + Math.sin(tNow * 28) * 0.08 + Math.cos(tNow * 19) * 0.05;
        if (flameOuterRef.current) {
          flameOuterRef.current.scale.set(
            intensity * (0.95 + Math.sin(tNow * 22) * 0.07),
            intensity * flicker * 1.15,
            intensity * (0.95 + Math.cos(tNow * 24) * 0.07)
          );
        }
        if (flameInnerRef.current) {
          flameInnerRef.current.scale.set(
            intensity * 0.92,
            intensity * (0.95 + Math.sin(tNow * 33) * 0.09),
            intensity * 0.92
          );
        }
        if (flameLightRef.current) {
          flameLightRef.current.intensity = intensity * (2.6 + Math.sin(tNow * 31) * 0.55);
        }
      }

      for (let i = 0; i < 14; i++) {
        const ember = emberRefs.current[i];
        const seed = particleSeeds[i];
        if (!ember) continue;
        ember.visible = intensity > 0.05;
        if (ember.visible) {
          const cycle = (tNow * (1.4 + seed.speed * 0.8) + seed.phase) % 1;
          ember.position.set(
            Math.cos(seed.angle + cycle * 2.2) * (0.1 + cycle * 0.34),
            0.22 + cycle * 1.85,
            Math.sin(seed.angle + cycle * 2.2) * (0.1 + cycle * 0.34)
          );
          const es = 0.032 * (1 - cycle * 0.7) * intensity;
          ember.scale.set(es, es, es);
        }
      }
    }

    // 6. GAS PROPERTY DEMONSTRATION (CO2, O2, N2, He, O3, SO2, NO2)
    if (actionType === 'gas_property') {
      const activeGas = reactionState !== 'idle';
      const isOxidizer = gasBehavior === 'oxidizer_flare';

      if (splintGroupRef.current && splintFlareRef.current) {
        splintGroupRef.current.visible = isOxidizer && activeGas;
        if (isOxidizer && activeGas) {
          const dipT = THREE.MathUtils.clamp(p / 0.25, 0, 1);
          const flareT =
            reactionState === 'running'
              ? THREE.MathUtils.clamp((p - 0.2) / 0.2, 0, 1) *
                (1 - THREE.MathUtils.clamp((p - 0.85) / 0.15, 0, 1))
              : 0.35;
          splintGroupRef.current.position.set(0.18, THREE.MathUtils.lerp(1.6, 0.42, dipT), 0);
          const fScale = 0.35 + flareT * (1.15 + Math.sin(tNow * 26) * 0.15);
          splintFlareRef.current.scale.set(fScale, fScale * 1.4, fScale);
          if (flameLightRef.current) {
            flameLightRef.current.intensity = flareT * 3.0;
          }
        } else if (flameLightRef.current) {
          flameLightRef.current.intensity = 0;
        }
      }

      const count = activeGas ? 24 : 8;
      for (let i = 0; i < 24; i++) {
        const mesh = vaporRefs.current[i];
        const mat = vaporMatRefs.current[i];
        const seed = particleSeeds[i];
        if (!mesh || !mat) continue;

        if (i >= count) {
          mesh.visible = false;
          continue;
        }
        mesh.visible = true;
        const speed = activeGas ? 0.55 : 0.22;
        const cycle = (tNow * seed.speed * speed + seed.phase) % 1;

        if (gasBehavior === 'dense_sink' && activeGas) {
          // Heavy CO2 rises slightly above dish rim then cascades down onto the obsidian bench
          const archR = 0.12 + cycle * 1.15;
          const archY =
            cycle < 0.35
              ? 0.12 + Math.sin((cycle / 0.35) * Math.PI * 0.5) * 0.36
              : THREE.MathUtils.lerp(0.48, 0.035, (cycle - 0.35) / 0.65);
          mesh.position.set(
            Math.cos(seed.angle) * archR,
            archY,
            Math.sin(seed.angle) * archR
          );
          const s = seed.size * (1.1 + cycle * 2.2);
          mesh.scale.set(s * 1.3, s * 0.65, s * 1.3);
          mat.opacity = Math.sin(cycle * Math.PI) * 0.48;
        } else if (gasBehavior === 'buoyant_rise' && activeGas) {
          // Ultra-light Helium shoots straight upward rapidly
          mesh.position.set(
            Math.cos(seed.angle + cycle * 1.8) * (0.08 + cycle * 0.28),
            0.14 + cycle * 2.85,
            Math.sin(seed.angle + cycle * 1.8) * (0.08 + cycle * 0.28)
          );
          const s = seed.size * (0.85 + cycle * 1.25);
          mesh.scale.set(s, s, s);
          mat.opacity = Math.sin(cycle * Math.PI) * 0.52;
        } else {
          // Tinted plume (NO2/SO2/O3), inert stream (N2), or ambient gas mist
          const hMax = activeGas ? 1.85 : 0.68;
          mesh.position.set(
            Math.cos(seed.angle + cycle * 1.2) * (0.1 + cycle * 0.62),
            0.12 + cycle * hMax,
            Math.sin(seed.angle + cycle * 1.2) * (0.1 + cycle * 0.62)
          );
          const s = seed.size * (0.9 + cycle * 2.1);
          mesh.scale.set(s, s * 0.9, s);
          const alpha = activeGas
            ? gasBehavior === 'tinted_plume'
              ? 0.52
              : 0.34
            : 0.14;
          mat.opacity = Math.sin(cycle * Math.PI) * alpha;
        }
      }
    }
  });

  const sampleColor = compound.packaging.sampleColor;
  const solutionColor = compound.packaging.solutionColor || '#7DD3FC';

  return (
    <group ref={stageGroupRef} position={[0, -0.35, 0]}>
      {/* Dark Obsidian Lab Bench Platform (top surface strictly at y = 0) */}
      <group>
        {/* Main dark obsidian lab bench disc */}
        <mesh position={[0, -0.075, 0]} receiveShadow>
          <cylinderGeometry args={[3.15, 3.25, 0.15, 64]} />
          <meshStandardMaterial color="#0C101B" roughness={0.44} metalness={0.32} />
        </mesh>
        {/* Anodized chamfer trim rim */}
        <mesh position={[0, -0.02, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[3.16, 0.032, 12, 64]} />
          <meshStandardMaterial color="#253047" roughness={0.35} metalness={0.72} />
        </mesh>
        {/* Subtle engraved instrument ring on obsidian surface */}
        <mesh position={[0, 0.002, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[2.76, 2.79, 64]} />
          <meshBasicMaterial color="#38BDF8" transparent opacity={0.18} />
        </mesh>
        {/* Soft dark contact shadows under container and sample dish */}
        <mesh position={[-1.12, 0.003, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.92, 32]} />
          <meshBasicMaterial color="#020308" transparent opacity={0.55} />
        </mesh>
        <mesh position={[1.32, 0.003, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[1.02, 32]} />
          <meshBasicMaterial color="#020308" transparent opacity={0.5} />
        </mesh>
      </group>

      {/* Left: Grounded Multi-Part 3D Packaging Container */}
      <LabContainer3D compound={compound} labelTexture={labelTexture} />

      {/* Right: Physical Sample Station on Shallow Borosilicate Watch-Dish */}
      <group position={[1.32, 0, 0]}>
        {/* Borosilicate laboratory watch-dish / sample saucer */}
        <mesh position={[0, 0.02, 0]} receiveShadow>
          <cylinderGeometry args={[0.96, 0.88, 0.04, 40]} />
          <meshStandardMaterial
            color="#94A3B8"
            roughness={0.14}
            metalness={0.12}
            transparent
            opacity={0.28}
          />
        </mesh>
        <mesh position={[0, 0.045, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.94, 0.025, 12, 48]} />
          <meshStandardMaterial
            color="#CBD5E1"
            roughness={0.16}
            metalness={0.25}
            transparent
            opacity={0.55}
          />
        </mesh>

        {/* PHYSICAL SAMPLE: LIQUID PUDDLE */}
        {compound.physicalState === 'liquid' && (
          <group ref={puddleGroupRef} position={[0, 0.042, 0]}>
            <mesh receiveShadow>
              <cylinderGeometry args={[0.76, 0.79, 0.032, 36]} />
              <meshStandardMaterial
                ref={puddleMatRef}
                color={sampleColor}
                roughness={0.1}
                metalness={0.12}
                transparent
                opacity={0.86}
              />
            </mesh>
            {/* Secondary organic puddle lobe */}
            <mesh position={[0.24, -0.004, 0.16]}>
              <cylinderGeometry args={[0.42, 0.44, 0.024, 24]} />
              <meshStandardMaterial
                color={sampleColor}
                roughness={0.1}
                metalness={0.12}
                transparent
                opacity={0.78}
              />
            </mesh>
          </group>
        )}

        {/* PHYSICAL SAMPLE: SOLID CRYSTAL / POWDER MOUND */}
        {compound.physicalState === 'solid' && (
          <>
            <group ref={solidGroupRef} position={[0, 0.03, 0]}>
              {crystalSeeds.map((c, idx) => (
                <mesh
                  key={idx}
                  position={[c.x, c.y, c.z]}
                  rotation={[c.rx, c.ry, c.rz]}
                  scale={[c.scale, c.scale, c.scale]}
                  castShadow
                  receiveShadow
                >
                  <octahedronGeometry args={[1, 0]} />
                  <meshStandardMaterial
                    color={sampleColor}
                    roughness={0.48}
                    metalness={0.12}
                  />
                </mesh>
              ))}
            </group>

            {/* Expanding tinted solution pool during dissolve_water */}
            {actionType === 'dissolve_water' && (
              <mesh
                ref={solutionPoolRef}
                position={[0, 0.046, 0]}
                visible={false}
                receiveShadow
              >
                <cylinderGeometry args={[0.82, 0.84, 0.03, 36]} />
                <meshStandardMaterial
                  ref={solutionMatRef}
                  color={solutionColor}
                  roughness={0.1}
                  metalness={0.12}
                  transparent
                  opacity={0.75}
                />
              </mesh>
            )}
          </>
        )}

        {/* PHYSICAL SAMPLE: GAS DIFFUSER CUP */}
        {compound.physicalState === 'gas' && (
          <group position={[0, 0.04, 0]}>
            <mesh position={[0, 0.08, 0]} castShadow>
              <cylinderGeometry args={[0.28, 0.34, 0.16, 24]} />
              <meshStandardMaterial color="#475569" roughness={0.32} metalness={0.75} />
            </mesh>
            <mesh position={[0, 0.165, 0]}>
              <cylinderGeometry args={[0.22, 0.22, 0.03, 24]} />
              <meshStandardMaterial color="#0F172A" roughness={0.45} metalness={0.6} />
            </mesh>
            {/* Subtle glowing indicator ring on diffuser */}
            <mesh position={[0, 0.12, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.31, 0.015, 10, 28]} />
              <meshStandardMaterial
                color={compound.packaging.labelAccent}
                emissive={compound.packaging.labelAccent}
                emissiveIntensity={0.6}
                roughness={0.3}
              />
            </mesh>
          </group>
        )}

        {/* REACTION 1: BACTERIA MESHES (disinfect_bacteria) */}
        {actionType === 'disinfect_bacteria' && (
          <group>
            {particleSeeds.slice(0, 18).map((_, idx) => (
              <mesh
                key={idx}
                ref={(el) => {
                  bacteriaRefs.current[idx] = el;
                }}
                visible={false}
                castShadow={!isSoftwareGl}
              >
                <capsuleGeometry args={[0.042, 0.09, 6, 12]} />
                <meshStandardMaterial
                  ref={(el) => {
                    bacteriaMatRefs.current[idx] = el;
                  }}
                  color="#65A30D"
                  emissive="#4D7C0F"
                  emissiveIntensity={0.35}
                  roughness={0.35}
                  transparent
                  opacity={1}
                />
              </mesh>
            ))}
          </group>
        )}

        {/* REACTION 2: WATER POURING PIPETTE & DROPLETS (dissolve_water) */}
        {actionType === 'dissolve_water' && (
          <group>
            <group ref={pipetteGroupRef} position={[0.32, 1.62, 0]} visible={false}>
              {/* Tilted glass beaker / wash-bottle spout */}
              <mesh castShadow>
                <cylinderGeometry args={[0.2, 0.24, 0.62, 20]} />
                <meshStandardMaterial
                  color="#E0F2FE"
                  roughness={0.12}
                  metalness={0.1}
                  transparent
                  opacity={0.48}
                />
              </mesh>
              <mesh position={[0, -0.1, 0]}>
                <cylinderGeometry args={[0.18, 0.21, 0.34, 20]} />
                <meshStandardMaterial color="#38BDF8" roughness={0.15} transparent opacity={0.72} />
              </mesh>
              <mesh position={[-0.22, -0.22, 0]} rotation={[0, 0, Math.PI / 3]}>
                <cylinderGeometry args={[0.04, 0.055, 0.32, 12]} />
                <meshStandardMaterial
                  color="#E0F2FE"
                  roughness={0.15}
                  transparent
                  opacity={0.62}
                />
              </mesh>
            </group>
            {particleSeeds.slice(0, 16).map((_, idx) => (
              <mesh
                key={idx}
                ref={(el) => {
                  dropletRefs.current[idx] = el;
                }}
                visible={false}
              >
                <sphereGeometry args={[1, 10, 10]} />
                <meshStandardMaterial
                  color="#7DD3FC"
                  roughness={0.08}
                  metalness={0.12}
                  transparent
                  opacity={0.82}
                />
              </mesh>
            ))}
          </group>
        )}

        {/* REACTION 3 & 6: VAPOR / GAS PLUME PARTICLES */}
        {(compound.physicalState === 'liquid' ||
          actionType === 'evaporate_vapor' ||
          actionType === 'gas_property') && (
          <group>
            {particleSeeds.map((_, idx) => (
              <mesh
                key={idx}
                ref={(el) => {
                  vaporRefs.current[idx] = el;
                }}
                visible={false}
              >
                <sphereGeometry args={[1, 12, 10]} />
                <meshStandardMaterial
                  ref={(el) => {
                    vaporMatRefs.current[idx] = el;
                  }}
                  color={
                    actionType === 'gas_property' && gasBehavior === 'tinted_plume'
                      ? sampleColor
                      : '#E2E8F0'
                  }
                  roughness={0.9}
                  metalness={0}
                  transparent
                  opacity={0.22}
                  depthWrite={false}
                />
              </mesh>
            ))}
          </group>
        )}

        {/* REACTION 4: UNIVERSAL pH STRIP + EFFERVESCENT BUBBLES (ph_reaction) */}
        {actionType === 'ph_reaction' && (
          <group>
            <group ref={phRigRef} position={[0, 1.72, 0]} visible={false}>
              {/* Stainless lab tweezers handle */}
              <mesh position={[0, 0.85, 0]} castShadow>
                <boxGeometry args={[0.06, 0.65, 0.035]} />
                <meshStandardMaterial color="#CBD5E1" roughness={0.25} metalness={0.85} />
              </mesh>
              {/* Upper dry universal indicator paper */}
              <mesh position={[0, 0.34, 0]}>
                <boxGeometry args={[0.16, 0.42, 0.014]} />
                <meshStandardMaterial color="#FEF3C7" roughness={0.88} metalness={0} />
              </mesh>
              {/* Lower dipped indicator tip (transitions smoothly to pHStripHex) */}
              <mesh position={[0, 0.0, 0]}>
                <boxGeometry args={[0.162, 0.28, 0.016]} />
                <meshStandardMaterial
                  ref={phTipMatRef}
                  color="#FEF3C7"
                  roughness={0.78}
                  metalness={0}
                />
              </mesh>
            </group>

            {compound.interaction.fizzing &&
              particleSeeds.slice(0, 16).map((_, idx) => (
                <mesh
                  key={idx}
                  ref={(el) => {
                    bubbleRefs.current[idx] = el;
                  }}
                  visible={false}
                >
                  <sphereGeometry args={[1, 10, 10]} />
                  <meshStandardMaterial
                    color="#E0F2FE"
                    roughness={0.1}
                    metalness={0.1}
                    transparent
                    opacity={0.72}
                  />
                </mesh>
              ))}
          </group>
        )}

        {/* REACTION 5: CONTROLLED COMBUSTION FLAME (combustion_flame) */}
        {actionType === 'combustion_flame' && (
          <group ref={flameGroupRef} position={[0, 0.16, 0]} visible={false}>
            {/* Outer warm orange-amber flame cone */}
            <mesh ref={flameOuterRef} position={[0, 0.56, 0]}>
              <coneGeometry args={[0.34, 1.18, 20]} />
              <meshBasicMaterial
                color="#FB923C"
                transparent
                opacity={0.78}
                depthWrite={false}
              />
            </mesh>
            {/* Inner hot blue combustion core */}
            <mesh ref={flameInnerRef} position={[0, 0.34, 0]}>
              <coneGeometry args={[0.2, 0.72, 18]} />
              <meshBasicMaterial
                color="#38BDF8"
                transparent
                opacity={0.92}
                depthWrite={false}
              />
            </mesh>
            <pointLight
              ref={flameLightRef}
              position={[0, 0.7, 0]}
              color="#FF9F43"
              intensity={0}
              distance={6}
            />
            {particleSeeds.slice(0, 14).map((_, idx) => (
              <mesh
                key={idx}
                ref={(el) => {
                  emberRefs.current[idx] = el;
                }}
                visible={false}
              >
                <sphereGeometry args={[1, 8, 8]} />
                <meshBasicMaterial color="#FDE047" />
              </mesh>
            ))}
          </group>
        )}

        {/* REACTION 6 SPECIAL: OXYGEN GLOWING SPLINT FLARE */}
        {actionType === 'gas_property' && gasBehavior === 'oxidizer_flare' && (
          <group ref={splintGroupRef} position={[0.18, 1.6, 0]} rotation={[0, 0, -0.35]} visible={false}>
            <mesh position={[0, 0.52, 0]}>
              <boxGeometry args={[0.045, 1.05, 0.025]} />
              <meshStandardMaterial color="#B45309" roughness={0.85} />
            </mesh>
            <mesh ref={splintFlareRef} position={[0, -0.02, 0]}>
              <sphereGeometry args={[0.14, 14, 12]} />
              <meshBasicMaterial color="#FEF08A" transparent opacity={0.92} />
            </mesh>
            <pointLight
              ref={flameLightRef}
              position={[0, 0, 0]}
              color="#FEF08A"
              intensity={0}
              distance={5}
            />
          </group>
        )}
      </group>
    </group>
  );
};
