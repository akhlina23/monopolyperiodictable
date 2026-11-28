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

export interface ContainerPartVerticalBounds {
  name: string;
  bottomY: number;
  topY: number;
  parentName: string | null;
}

export type ResolvedContainerArchetype =
  | 'jerrycan'
  | 'reagent_bottle'
  | 'jar_shaker'
  | 'gas_cylinder'
  | 'powder_tub';

const VALID_ARCHETYPES: ReadonlySet<string> = new Set([
  'jerrycan',
  'reagent_bottle',
  'jar_shaker',
  'gas_cylinder',
  'powder_tub',
]);

export function resolveContainerArchetype(rawType?: string | null): ResolvedContainerArchetype {
  if (rawType && VALID_ARCHETYPES.has(rawType)) {
    return rawType as ResolvedContainerArchetype;
  }
  return 'reagent_bottle';
}

/**
 * Ensures clear and amber glass containers always remain unmistakably visible
 * against the dark obsidian studio background (never pitch-black or invisible).
 */
export function normalizeGlassTint(hex: string): string {
  const c = new THREE.Color(hex || '#CBD5E1');
  const hsl = { h: 0, s: 0, l: 0 };
  c.getHSL(hsl);
  if (hsl.l < 0.42) {
    // Lift dark amber/brown reagent glass (e.g. #78350F, #92400E) to warm luminous amber glass
    c.setHSL(hsl.h, Math.min(0.85, Math.max(0.55, hsl.s)), 0.48);
  } else if (hsl.s < 0.08 && hsl.l > 0.85) {
    // Give ultra-pale clear glass a crisp borosilicate cool tint so edges read cleanly
    return '#BFD7F5';
  }
  return `#${c.getHexString()}`;
}

/**
 * Ensures opaque steel cylinders and HDPE tubs never blend into the #07080F backdrop.
 */
export function ensureVisibleBodyColor(hex: string): string {
  const c = new THREE.Color(hex || '#CBD5E1');
  const hsl = { h: 0, s: 0, l: 0 };
  c.getHSL(hsl);
  if (hsl.l < 0.28) {
    c.setHSL(hsl.h, hsl.s, 0.3);
  }
  return `#${c.getHexString()}`;
}

// Strict bottom-up parametric vertical layout specs with >= 0.04 unit overlap at every joint
const EMBED = 0.04;
const DEEP_EMBED = 0.05;

function buildJerrycanLayout() {
  const baseH = 0.16;
  const baseBottom = 0;
  const baseTop = baseBottom + baseH; // 0.16

  const bodyH = 1.44;
  const bodyBottom = baseTop - EMBED; // 0.12
  const bodyTop = bodyBottom + bodyH; // 1.56

  const shoulderH = 0.22;
  const shoulderBottom = bodyTop - EMBED; // 1.52
  const shoulderTop = shoulderBottom + shoulderH; // 1.74

  const pillarH = 0.30;
  const pillarBottom = shoulderTop - DEEP_EMBED; // 1.69
  const pillarTop = pillarBottom + pillarH; // 1.99

  const bridgeH = 0.12;
  const bridgeBottom = pillarTop - EMBED; // 1.95
  const bridgeTop = bridgeBottom + bridgeH; // 2.07

  const neckH = 0.22;
  const neckBottom = shoulderTop - DEEP_EMBED; // 1.69
  const neckTop = neckBottom + neckH; // 1.91

  const collarH = 0.05;
  const collarBottom = neckTop - 0.07; // 1.84
  const collarTop = collarBottom + collarH; // 1.89

  const capH = 0.16;
  const capBottom = neckTop - DEEP_EMBED; // 1.86
  const capTop = capBottom + capH; // 2.02

  return {
    base: { y: (baseBottom + baseTop) / 2, h: baseH, bottomY: baseBottom, topY: baseTop },
    body: { y: (bodyBottom + bodyTop) / 2, h: bodyH, bottomY: bodyBottom, topY: bodyTop },
    shoulder: {
      y: (shoulderBottom + shoulderTop) / 2,
      h: shoulderH,
      bottomY: shoulderBottom,
      topY: shoulderTop,
    },
    pillar: {
      y: (pillarBottom + pillarTop) / 2,
      h: pillarH,
      bottomY: pillarBottom,
      topY: pillarTop,
    },
    bridge: {
      y: (bridgeBottom + bridgeTop) / 2,
      h: bridgeH,
      bottomY: bridgeBottom,
      topY: bridgeTop,
    },
    neck: { y: (neckBottom + neckTop) / 2, h: neckH, bottomY: neckBottom, topY: neckTop },
    collar: {
      y: (collarBottom + collarTop) / 2,
      h: collarH,
      bottomY: collarBottom,
      topY: collarTop,
    },
    cap: { y: (capBottom + capTop) / 2, h: capH, bottomY: capBottom, topY: capTop },
  };
}

function buildReagentBottleLayout() {
  const baseH = 0.14;
  const baseBottom = 0;
  const baseTop = baseBottom + baseH; // 0.14

  const bodyH = 1.40;
  const bodyBottom = baseTop - EMBED; // 0.10
  const bodyTop = bodyBottom + bodyH; // 1.50

  const liquidH = 1.18;
  const liquidBottom = baseTop - EMBED; // 0.10
  const liquidTop = liquidBottom + liquidH; // 1.28

  const shoulderH = 0.38;
  const shoulderBottom = bodyTop - EMBED; // 1.46
  const shoulderTop = shoulderBottom + shoulderH; // 1.84

  const neckH = 0.22;
  const neckBottom = shoulderTop - EMBED; // 1.80
  const neckTop = neckBottom + neckH; // 2.02

  const capH = 0.26;
  const capBottom = neckTop - DEEP_EMBED; // 1.97
  const capTop = capBottom + capH; // 2.23

  return {
    base: { y: (baseBottom + baseTop) / 2, h: baseH, bottomY: baseBottom, topY: baseTop },
    body: { y: (bodyBottom + bodyTop) / 2, h: bodyH, bottomY: bodyBottom, topY: bodyTop },
    liquid: {
      y: (liquidBottom + liquidTop) / 2,
      h: liquidH,
      bottomY: liquidBottom,
      topY: liquidTop,
    },
    shoulder: {
      y: (shoulderBottom + shoulderTop) / 2,
      h: shoulderH,
      bottomY: shoulderBottom,
      topY: shoulderTop,
    },
    neck: { y: (neckBottom + neckTop) / 2, h: neckH, bottomY: neckBottom, topY: neckTop },
    cap: { y: (capBottom + capTop) / 2, h: capH, bottomY: capBottom, topY: capTop },
  };
}

function buildJarShakerLayout() {
  const baseH = 0.14;
  const baseBottom = 0;
  const baseTop = baseBottom + baseH; // 0.14

  const bodyH = 1.28;
  const bodyBottom = baseTop - EMBED; // 0.10
  const bodyTop = bodyBottom + bodyH; // 1.38

  const fillH = 1.14;
  const fillBottom = baseTop - EMBED; // 0.10
  const fillTop = fillBottom + fillH; // 1.24

  const shoulderH = 0.22;
  const shoulderBottom = bodyTop - EMBED; // 1.34
  const shoulderTop = shoulderBottom + shoulderH; // 1.56

  const capH = 0.24;
  const capBottom = shoulderTop - DEEP_EMBED; // 1.51
  const capTop = capBottom + capH; // 1.75

  // Hemisphere (thetaLength = PI/2) has its flat base at local y = 0; embed 0.04 inside capTop
  const domeRadius = 0.47;
  const domeScaleY = 0.46;
  const domeBottom = capTop - EMBED; // 1.71
  const domeTop = domeBottom + domeRadius * domeScaleY; // ~1.926

  return {
    base: { y: (baseBottom + baseTop) / 2, h: baseH, bottomY: baseBottom, topY: baseTop },
    body: { y: (bodyBottom + bodyTop) / 2, h: bodyH, bottomY: bodyBottom, topY: bodyTop },
    fill: { y: (fillBottom + fillTop) / 2, h: fillH, bottomY: fillBottom, topY: fillTop },
    shoulder: {
      y: (shoulderBottom + shoulderTop) / 2,
      h: shoulderH,
      bottomY: shoulderBottom,
      topY: shoulderTop,
    },
    cap: { y: (capBottom + capTop) / 2, h: capH, bottomY: capBottom, topY: capTop },
    dome: {
      y: domeBottom,
      radius: domeRadius,
      scaleY: domeScaleY,
      bottomY: domeBottom,
      topY: domeTop,
    },
  };
}

function buildGasCylinderLayout() {
  const footH = 0.16;
  const footBottom = 0;
  const footTop = footBottom + footH; // 0.16

  const bodyH = 1.74;
  const bodyBottom = footTop - EMBED; // 0.12
  const bodyTop = bodyBottom + bodyH; // 1.86

  const domeRadius = 0.46;
  const domeBottom = bodyTop - EMBED; // 1.82 (hemisphere flat base at local y = 0)
  const domeTop = domeBottom + domeRadius; // 2.28

  // Embed boss deeply (0.10) into curved dome so even its outer rim sits well inside dome
  const bossH = 0.22;
  const bossBottom = domeTop - 0.10; // 2.18
  const bossTop = bossBottom + bossH; // 2.40

  const valveH = 0.28;
  const valveBottom = bossTop - DEEP_EMBED; // 2.35
  const valveTop = valveBottom + valveH; // 2.63

  const wheelHubH = 0.08;
  const wheelBottom = valveTop - EMBED; // 2.59
  const wheelTop = wheelBottom + wheelHubH; // 2.67

  return {
    foot: { y: (footBottom + footTop) / 2, h: footH, bottomY: footBottom, topY: footTop },
    body: { y: (bodyBottom + bodyTop) / 2, h: bodyH, bottomY: bodyBottom, topY: bodyTop },
    dome: { y: domeBottom, radius: domeRadius, bottomY: domeBottom, topY: domeTop },
    boss: { y: (bossBottom + bossTop) / 2, h: bossH, bottomY: bossBottom, topY: bossTop },
    valve: { y: (valveBottom + valveTop) / 2, h: valveH, bottomY: valveBottom, topY: valveTop },
    wheel: {
      y: (wheelBottom + wheelTop) / 2,
      h: wheelHubH,
      bottomY: wheelBottom,
      topY: wheelTop,
    },
  };
}

function buildPowderTubLayout() {
  const baseH = 0.14;
  const baseBottom = 0;
  const baseTop = baseBottom + baseH; // 0.14

  const bodyH = 1.26;
  const bodyBottom = baseTop - EMBED; // 0.10
  const bodyTop = bodyBottom + bodyH; // 1.36

  const collarH = 0.08;
  const collarBottom = bodyTop - 0.07; // 1.29
  const collarTop = collarBottom + collarH; // 1.37

  const lidH = 0.28;
  const lidBottom = bodyTop - DEEP_EMBED; // 1.31
  const lidTop = lidBottom + lidH; // 1.59

  const rimH = 0.07;
  const rimBottom = lidTop - EMBED; // 1.55
  const rimTop = rimBottom + rimH; // 1.62

  return {
    base: { y: (baseBottom + baseTop) / 2, h: baseH, bottomY: baseBottom, topY: baseTop },
    body: { y: (bodyBottom + bodyTop) / 2, h: bodyH, bottomY: bodyBottom, topY: bodyTop },
    collar: {
      y: (collarBottom + collarTop) / 2,
      h: collarH,
      bottomY: collarBottom,
      topY: collarTop,
    },
    lid: { y: (lidBottom + lidTop) / 2, h: lidH, bottomY: lidBottom, topY: lidTop },
    rim: { y: (rimBottom + rimTop) / 2, h: rimH, bottomY: rimBottom, topY: rimTop },
  };
}

const JERRYCAN_LAYOUT = buildJerrycanLayout();
const REAGENT_BOTTLE_LAYOUT = buildReagentBottleLayout();
const JAR_SHAKER_LAYOUT = buildJarShakerLayout();
const GAS_CYLINDER_LAYOUT = buildGasCylinderLayout();
const POWDER_TUB_LAYOUT = buildPowderTubLayout();

export function getContainerStackAudit(
  archetype: ResolvedContainerArchetype
): ContainerPartVerticalBounds[] {
  switch (archetype) {
    case 'jerrycan':
      return [
        { name: 'base', bottomY: JERRYCAN_LAYOUT.base.bottomY, topY: JERRYCAN_LAYOUT.base.topY, parentName: null },
        { name: 'body', bottomY: JERRYCAN_LAYOUT.body.bottomY, topY: JERRYCAN_LAYOUT.body.topY, parentName: 'base' },
        { name: 'shoulder', bottomY: JERRYCAN_LAYOUT.shoulder.bottomY, topY: JERRYCAN_LAYOUT.shoulder.topY, parentName: 'body' },
        { name: 'pillar', bottomY: JERRYCAN_LAYOUT.pillar.bottomY, topY: JERRYCAN_LAYOUT.pillar.topY, parentName: 'shoulder' },
        { name: 'bridge', bottomY: JERRYCAN_LAYOUT.bridge.bottomY, topY: JERRYCAN_LAYOUT.bridge.topY, parentName: 'pillar' },
        { name: 'neck', bottomY: JERRYCAN_LAYOUT.neck.bottomY, topY: JERRYCAN_LAYOUT.neck.topY, parentName: 'shoulder' },
        { name: 'collar', bottomY: JERRYCAN_LAYOUT.collar.bottomY, topY: JERRYCAN_LAYOUT.collar.topY, parentName: 'neck' },
        { name: 'cap', bottomY: JERRYCAN_LAYOUT.cap.bottomY, topY: JERRYCAN_LAYOUT.cap.topY, parentName: 'neck' },
      ];
    case 'reagent_bottle':
      return [
        { name: 'base', bottomY: REAGENT_BOTTLE_LAYOUT.base.bottomY, topY: REAGENT_BOTTLE_LAYOUT.base.topY, parentName: null },
        { name: 'body', bottomY: REAGENT_BOTTLE_LAYOUT.body.bottomY, topY: REAGENT_BOTTLE_LAYOUT.body.topY, parentName: 'base' },
        { name: 'liquid', bottomY: REAGENT_BOTTLE_LAYOUT.liquid.bottomY, topY: REAGENT_BOTTLE_LAYOUT.liquid.topY, parentName: 'base' },
        { name: 'shoulder', bottomY: REAGENT_BOTTLE_LAYOUT.shoulder.bottomY, topY: REAGENT_BOTTLE_LAYOUT.shoulder.topY, parentName: 'body' },
        { name: 'neck', bottomY: REAGENT_BOTTLE_LAYOUT.neck.bottomY, topY: REAGENT_BOTTLE_LAYOUT.neck.topY, parentName: 'shoulder' },
        { name: 'cap', bottomY: REAGENT_BOTTLE_LAYOUT.cap.bottomY, topY: REAGENT_BOTTLE_LAYOUT.cap.topY, parentName: 'neck' },
      ];
    case 'jar_shaker':
      return [
        { name: 'base', bottomY: JAR_SHAKER_LAYOUT.base.bottomY, topY: JAR_SHAKER_LAYOUT.base.topY, parentName: null },
        { name: 'body', bottomY: JAR_SHAKER_LAYOUT.body.bottomY, topY: JAR_SHAKER_LAYOUT.body.topY, parentName: 'base' },
        { name: 'fill', bottomY: JAR_SHAKER_LAYOUT.fill.bottomY, topY: JAR_SHAKER_LAYOUT.fill.topY, parentName: 'base' },
        { name: 'shoulder', bottomY: JAR_SHAKER_LAYOUT.shoulder.bottomY, topY: JAR_SHAKER_LAYOUT.shoulder.topY, parentName: 'body' },
        { name: 'cap', bottomY: JAR_SHAKER_LAYOUT.cap.bottomY, topY: JAR_SHAKER_LAYOUT.cap.topY, parentName: 'shoulder' },
        { name: 'dome', bottomY: JAR_SHAKER_LAYOUT.dome.bottomY, topY: JAR_SHAKER_LAYOUT.dome.topY, parentName: 'cap' },
      ];
    case 'gas_cylinder':
      return [
        { name: 'foot', bottomY: GAS_CYLINDER_LAYOUT.foot.bottomY, topY: GAS_CYLINDER_LAYOUT.foot.topY, parentName: null },
        { name: 'body', bottomY: GAS_CYLINDER_LAYOUT.body.bottomY, topY: GAS_CYLINDER_LAYOUT.body.topY, parentName: 'foot' },
        { name: 'dome', bottomY: GAS_CYLINDER_LAYOUT.dome.bottomY, topY: GAS_CYLINDER_LAYOUT.dome.topY, parentName: 'body' },
        { name: 'boss', bottomY: GAS_CYLINDER_LAYOUT.boss.bottomY, topY: GAS_CYLINDER_LAYOUT.boss.topY, parentName: 'dome' },
        { name: 'valve', bottomY: GAS_CYLINDER_LAYOUT.valve.bottomY, topY: GAS_CYLINDER_LAYOUT.valve.topY, parentName: 'boss' },
        { name: 'wheel', bottomY: GAS_CYLINDER_LAYOUT.wheel.bottomY, topY: GAS_CYLINDER_LAYOUT.wheel.topY, parentName: 'valve' },
      ];
    case 'powder_tub':
      return [
        { name: 'base', bottomY: POWDER_TUB_LAYOUT.base.bottomY, topY: POWDER_TUB_LAYOUT.base.topY, parentName: null },
        { name: 'body', bottomY: POWDER_TUB_LAYOUT.body.bottomY, topY: POWDER_TUB_LAYOUT.body.topY, parentName: 'base' },
        { name: 'collar', bottomY: POWDER_TUB_LAYOUT.collar.bottomY, topY: POWDER_TUB_LAYOUT.collar.topY, parentName: 'body' },
        { name: 'lid', bottomY: POWDER_TUB_LAYOUT.lid.bottomY, topY: POWDER_TUB_LAYOUT.lid.topY, parentName: 'body' },
        { name: 'rim', bottomY: POWDER_TUB_LAYOUT.rim.bottomY, topY: POWDER_TUB_LAYOUT.rim.topY, parentName: 'lid' },
      ];
  }
}

const LabContainer3D: React.FC<{
  compound: ChemicalCompound;
  labelTexture: THREE.CanvasTexture;
}> = ({ compound, labelTexture }) => {
  const { containerType, containerColor, capColor, labelAccent, sampleColor } = compound.packaging;
  const archetype = resolveContainerArchetype(containerType);
  const bodyHex = ensureVisibleBodyColor(containerColor);
  const glassHex = normalizeGlassTint(containerColor);
  const groupKey = `${compound.id}-${archetype}`;

  if (archetype === 'jerrycan') {
    const L = JERRYCAN_LAYOUT;
    return (
      <group key={groupKey} position={[-1.12, 0, 0]} rotation={[0, 0.28, 0]}>
        {/* Molded HDPE lower base plinth (bottom strictly at y = 0) */}
        <mesh position={[0, L.base.y, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.28, L.base.h, 0.82]} />
          <meshStandardMaterial color={bodyHex} roughness={0.58} metalness={0.06} />
        </mesh>
        {/* Main jerrycan torso (embedded 0.04 into plinth) */}
        <mesh position={[0, L.body.y, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.32, L.body.h, 0.86]} />
          <meshStandardMaterial color={bodyHex} roughness={0.52} metalness={0.06} />
        </mesh>
        {/* Side structural grip ribs (embedded flush into left & right walls) */}
        {[-0.65, 0.65].map((xPos, i) => (
          <group key={i} position={[xPos, L.body.y, 0]}>
            {[-0.26, 0, 0.26].map((yOff, j) => (
              <mesh key={j} position={[0, yOff, 0]}>
                <boxGeometry args={[0.06, 0.11, 0.64]} />
                <meshStandardMaterial color={bodyHex} roughness={0.64} metalness={0.08} />
              </mesh>
            ))}
          </group>
        ))}
        {/* Upper molded shoulder deck (embedded 0.04 into torso) */}
        <mesh position={[0, L.shoulder.y, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.24, L.shoulder.h, 0.80]} />
          <meshStandardMaterial color={bodyHex} roughness={0.52} metalness={0.06} />
        </mesh>
        {/* Integrated carrying handle (2 pillars embedded 0.05 into shoulder + bridge embedded 0.04 onto pillars) */}
        <mesh position={[-0.34, L.pillar.y, 0]} castShadow>
          <boxGeometry args={[0.15, L.pillar.h, 0.22]} />
          <meshStandardMaterial color={bodyHex} roughness={0.54} metalness={0.06} />
        </mesh>
        <mesh position={[0.06, L.pillar.y, 0]} castShadow>
          <boxGeometry args={[0.15, L.pillar.h, 0.22]} />
          <meshStandardMaterial color={bodyHex} roughness={0.54} metalness={0.06} />
        </mesh>
        <mesh position={[-0.14, L.bridge.y, 0]} castShadow>
          <boxGeometry args={[0.58, L.bridge.h, 0.24]} />
          <meshStandardMaterial color={bodyHex} roughness={0.5} metalness={0.08} />
        </mesh>
        {/* Offset pouring spout neck (embedded 0.05 into shoulder deck at x = 0.38) */}
        <mesh position={[0.38, L.neck.y, 0]} castShadow>
          <cylinderGeometry args={[0.145, 0.17, L.neck.h, 24]} />
          <meshStandardMaterial color={bodyHex} roughness={0.48} metalness={0.08} />
        </mesh>
        {/* Tamper-evident collar ring seated snugly between neck & cap */}
        <mesh position={[0.38, L.collar.y, 0]}>
          <cylinderGeometry args={[0.185, 0.185, L.collar.h, 24]} />
          <meshStandardMaterial color={labelAccent} roughness={0.38} metalness={0.16} />
        </mesh>
        {/* Ribbed threaded cap (embedded 0.05 down onto spout neck & collar) */}
        <mesh position={[0.38, L.cap.y, 0]} castShadow>
          <cylinderGeometry args={[0.18, 0.18, L.cap.h, 24]} />
          <meshStandardMaterial color={capColor} roughness={0.42} metalness={0.14} />
        </mesh>
        {/* Crisp opaque front reagent label */}
        <mesh position={[0, L.body.y + 0.04, 0.436]} renderOrder={3}>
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

  if (archetype === 'reagent_bottle') {
    const L = REAGENT_BOTTLE_LAYOUT;
    return (
      <group key={groupKey} position={[-1.12, 0, 0]} rotation={[0, 0.18, 0]}>
        {/* Solid glass base plinth (opaque so bottle is firmly grounded & unmistakable) */}
        <mesh position={[0, L.base.y, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.59, 0.61, L.base.h, 32]} />
          <meshStandardMaterial color={glassHex} roughness={0.22} metalness={0.18} />
        </mesh>
        {/* Solid opaque inner chemical liquid column (never vanishes due to transparent sorting) */}
        <mesh position={[0, L.liquid.y, 0]} renderOrder={1}>
          <cylinderGeometry args={[0.51, 0.52, L.liquid.h, 28]} />
          <meshStandardMaterial color={sampleColor} roughness={0.18} metalness={0.1} />
        </mesh>
        {/* Glossy liquid meniscus cap */}
        <mesh position={[0, L.liquid.topY + 0.002, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={1}>
          <circleGeometry args={[0.51, 28]} />
          <meshStandardMaterial color={sampleColor} roughness={0.1} metalness={0.16} />
        </mesh>
        {/* Clearly visible translucent glass body (no transmission: 1; opacity 0.54 + clearcoat) */}
        <mesh position={[0, L.body.y, 0]} renderOrder={2}>
          <cylinderGeometry args={[0.59, 0.59, L.body.h, 32]} />
          <meshPhysicalMaterial
            color={glassHex}
            emissive={glassHex}
            emissiveIntensity={0.08}
            roughness={0.15}
            metalness={0.1}
            clearcoat={1}
            clearcoatRoughness={0.12}
            transparent
            opacity={0.54}
            depthWrite={false}
          />
        </mesh>
        {/* Solid glass shoulder ring highlight separating body and taper */}
        <mesh position={[0, L.body.topY - 0.02, 0]} rotation={[Math.PI / 2, 0, 0]} renderOrder={2}>
          <torusGeometry args={[0.585, 0.022, 10, 32]} />
          <meshStandardMaterial color={glassHex} roughness={0.2} metalness={0.25} />
        </mesh>
        {/* Visible translucent tapered glass shoulder (embedded 0.04 into body) */}
        <mesh position={[0, L.shoulder.y, 0]} renderOrder={2}>
          <cylinderGeometry args={[0.24, 0.59, L.shoulder.h, 32]} />
          <meshPhysicalMaterial
            color={glassHex}
            emissive={glassHex}
            emissiveIntensity={0.08}
            roughness={0.15}
            metalness={0.1}
            clearcoat={1}
            clearcoatRoughness={0.12}
            transparent
            opacity={0.58}
            depthWrite={false}
          />
        </mesh>
        {/* Translucent thick glass neck (embedded 0.04 into shoulder) */}
        <mesh position={[0, L.neck.y, 0]} renderOrder={2}>
          <cylinderGeometry args={[0.235, 0.245, L.neck.h, 24]} />
          <meshPhysicalMaterial
            color={glassHex}
            emissive={glassHex}
            emissiveIntensity={0.08}
            roughness={0.15}
            metalness={0.12}
            transparent
            opacity={0.65}
            depthWrite={false}
          />
        </mesh>
        {/* Horizontal pouring drip collar ring (rotated horizontally around neck!) */}
        <mesh position={[0, L.cap.bottomY + 0.01, 0]} rotation={[Math.PI / 2, 0, 0]} renderOrder={3}>
          <torusGeometry args={[0.248, 0.032, 12, 28]} />
          <meshStandardMaterial color={labelAccent} roughness={0.38} metalness={0.18} />
        </mesh>
        {/* Solid opaque chemical-resistant GL45 screw cap (embedded 0.05 down onto glass neck) */}
        <mesh position={[0, L.cap.y, 0]} castShadow renderOrder={3}>
          <cylinderGeometry args={[0.275, 0.275, L.cap.h, 24]} />
          <meshStandardMaterial color={capColor} roughness={0.42} metalness={0.14} />
        </mesh>
        {/* Crisp 100% opaque curved front reagent label */}
        <mesh position={[0, L.body.y + 0.02, 0]} rotation={[0, -Math.PI * 0.55, 0]} renderOrder={3}>
          <cylinderGeometry args={[0.605, 0.605, 0.72, 32, 1, true, 0, Math.PI * 1.1]} />
          <meshStandardMaterial
            map={labelTexture}
            roughness={0.44}
            metalness={0.03}
            side={THREE.DoubleSide}
          />
        </mesh>
      </group>
    );
  }

  if (archetype === 'jar_shaker') {
    const L = JAR_SHAKER_LAYOUT;
    return (
      <group key={groupKey} position={[-1.12, 0, 0]} rotation={[0, 0.2, 0]}>
        {/* Solid brushed stainless rimmed base */}
        <mesh position={[0, L.base.y, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.57, 0.59, L.base.h, 12]} />
          <meshStandardMaterial color="#94A3B8" roughness={0.28} metalness={0.72} />
        </mesh>
        {/* Solid opaque inner granular salt/crystal fill */}
        <mesh position={[0, L.fill.y, 0]} renderOrder={1}>
          <cylinderGeometry args={[0.49, 0.50, L.fill.h, 16]} />
          <meshStandardMaterial color={sampleColor} roughness={0.82} metalness={0.04} />
        </mesh>
        {/* Clearly visible 12-faceted translucent glass jar body (opacity 0.52 + clearcoat) */}
        <mesh position={[0, L.body.y, 0]} renderOrder={2}>
          <cylinderGeometry args={[0.575, 0.575, L.body.h, 12]} />
          <meshPhysicalMaterial
            color={glassHex}
            emissive={glassHex}
            emissiveIntensity={0.09}
            roughness={0.15}
            metalness={0.1}
            clearcoat={1}
            clearcoatRoughness={0.12}
            transparent
            opacity={0.52}
            depthWrite={false}
          />
        </mesh>
        {/* Glass shoulder transition (embedded 0.04 into jar body) */}
        <mesh position={[0, L.shoulder.y, 0]} renderOrder={2}>
          <cylinderGeometry args={[0.46, 0.57, L.shoulder.h, 16]} />
          <meshPhysicalMaterial
            color={glassHex}
            emissive={glassHex}
            emissiveIntensity={0.09}
            roughness={0.16}
            metalness={0.12}
            clearcoat={1}
            transparent
            opacity={0.58}
            depthWrite={false}
          />
        </mesh>
        {/* Solid accent seal collar seated around neck-to-cap seam */}
        <mesh position={[0, L.cap.bottomY + 0.02, 0]} renderOrder={3}>
          <cylinderGeometry args={[0.50, 0.50, 0.055, 24]} />
          <meshStandardMaterial color={labelAccent} roughness={0.38} metalness={0.22} />
        </mesh>
        {/* Solid metallic screw shaker cap (embedded 0.05 down onto glass shoulder) */}
        <mesh position={[0, L.cap.y, 0]} castShadow renderOrder={3}>
          <cylinderGeometry args={[0.485, 0.485, L.cap.h, 24]} />
          <meshStandardMaterial color={capColor} roughness={0.28} metalness={0.68} />
        </mesh>
        {/* Flattened hemisphere dome cap (flat base at local y=0, embedded 0.04 inside cap!) */}
        <mesh
          position={[0, L.dome.y, 0]}
          scale={[1, L.dome.scaleY, 1]}
          castShadow
          renderOrder={3}
        >
          <sphereGeometry args={[L.dome.radius, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshStandardMaterial color={capColor} roughness={0.24} metalness={0.74} />
        </mesh>
        {/* Subtle recessed shaker perforation holes on top of dome */}
        {[
          [0, 0],
          [0.12, 0],
          [-0.12, 0],
          [0, 0.12],
          [0, -0.12],
        ].map(([hx, hz], idx) => (
          <mesh key={idx} position={[hx, L.dome.topY - 0.012, hz]} renderOrder={3}>
            <cylinderGeometry args={[0.022, 0.022, 0.025, 10]} />
            <meshStandardMaterial color="#0F172A" roughness={0.6} metalness={0.2} />
          </mesh>
        ))}
        {/* Crisp 100% opaque curved front label */}
        <mesh position={[0, L.body.y + 0.02, 0]} rotation={[0, -Math.PI * 0.52, 0]} renderOrder={3}>
          <cylinderGeometry args={[0.59, 0.59, 0.66, 28, 1, true, 0, Math.PI * 1.04]} />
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

  if (archetype === 'gas_cylinder') {
    const L = GAS_CYLINDER_LAYOUT;
    return (
      <group key={groupKey} position={[-1.12, 0, 0]} rotation={[0, 0.22, 0]}>
        {/* Heavy steel foot ring */}
        <mesh position={[0, L.foot.y, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.47, 0.5, L.foot.h, 28]} />
          <meshStandardMaterial color="#2A3548" roughness={0.48} metalness={0.65} />
        </mesh>
        {/* Main pressurized steel body (embedded 0.04 into foot ring) */}
        <mesh position={[0, L.body.y, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.46, 0.46, L.body.h, 32]} />
          <meshStandardMaterial color={bodyHex} roughness={0.34} metalness={0.54} />
        </mesh>
        {/* Hemispherical steel dome shoulder (embedded 0.04 into body top) */}
        <mesh position={[0, L.dome.y, 0]} castShadow>
          <sphereGeometry args={[L.dome.radius, 32, 18, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshStandardMaterial color={bodyHex} roughness={0.32} metalness={0.56} />
        </mesh>
        {/* Color-coded hazard identification collar */}
        <mesh position={[0, L.body.topY - 0.1, 0]}>
          <cylinderGeometry args={[0.47, 0.47, 0.15, 32]} />
          <meshStandardMaterial color={labelAccent} roughness={0.4} metalness={0.25} />
        </mesh>
        {/* Neck mounting boss (deeply embedded 0.10 into curved dome top) */}
        <mesh position={[0, L.boss.y, 0]} castShadow>
          <cylinderGeometry args={[0.145, 0.175, L.boss.h, 20]} />
          <meshStandardMaterial color="#475569" roughness={0.36} metalness={0.72} />
        </mesh>
        {/* Brass valve block & vertical stem (embedded 0.05 into neck boss) */}
        <mesh position={[0, L.valve.y, 0]} castShadow>
          <cylinderGeometry args={[0.095, 0.115, L.valve.h, 18]} />
          <meshStandardMaterial color="#D4AF37" roughness={0.26} metalness={0.84} />
        </mesh>
        {/* Brass side outlet nozzle firmly anchored inside valve block */}
        <mesh position={[0.15, L.valve.y, 0]} rotation={[0, 0, -Math.PI / 2]}>
          <cylinderGeometry args={[0.045, 0.052, 0.24, 14]} />
          <meshStandardMaterial color="#D4AF37" roughness={0.24} metalness={0.85} />
        </mesh>
        {/* Brass pressure gauge mounting arm + dial (zero floating gap!) */}
        <mesh position={[-0.12, L.valve.y + 0.01, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.028, 0.032, 0.2, 12]} />
          <meshStandardMaterial color="#D4AF37" roughness={0.26} metalness={0.84} />
        </mesh>
        <mesh position={[-0.21, L.valve.y + 0.01, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.095, 0.095, 0.05, 20]} />
          <meshStandardMaterial color="#E2E8F0" roughness={0.22} metalness={0.62} />
        </mesh>
        {/* Valve handwheel center hub nut + spokes + torus rim (embedded 0.04 onto brass valve stem!) */}
        <mesh position={[0, L.wheel.y, 0]} castShadow>
          <cylinderGeometry args={[0.065, 0.065, L.wheel.h, 16]} />
          <meshStandardMaterial color={capColor} roughness={0.36} metalness={0.45} />
        </mesh>
        <mesh position={[0, L.wheel.y, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <torusGeometry args={[0.19, 0.032, 10, 24]} />
          <meshStandardMaterial color={capColor} roughness={0.38} metalness={0.42} />
        </mesh>
        <mesh position={[0, L.wheel.y, 0]}>
          <boxGeometry args={[0.36, 0.036, 0.042]} />
          <meshStandardMaterial color={capColor} roughness={0.38} metalness={0.42} />
        </mesh>
        <mesh position={[0, L.wheel.y, 0]}>
          <boxGeometry args={[0.042, 0.036, 0.36]} />
          <meshStandardMaterial color={capColor} roughness={0.38} metalness={0.42} />
        </mesh>
        {/* Crisp 100% opaque curved front stencil label */}
        <mesh position={[0, L.body.y + 0.03, 0]} rotation={[0, -Math.PI * 0.56, 0]} renderOrder={3}>
          <cylinderGeometry args={[0.474, 0.474, 0.68, 32, 1, true, 0, Math.PI * 1.12]} />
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

  // powder_tub (wide matte HDPE chemical drum/tub)
  const L = POWDER_TUB_LAYOUT;
  return (
    <group key={groupKey} position={[-1.12, 0, 0]} rotation={[0, 0.22, 0]}>
      {/* Base foot bevel */}
      <mesh position={[0, L.base.y, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.68, 0.65, L.base.h, 32]} />
        <meshStandardMaterial color={bodyHex} roughness={0.6} metalness={0.06} />
      </mesh>
      {/* Main HDPE chemical tub (embedded 0.04 into base) */}
      <mesh position={[0, L.body.y, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.7, 0.69, L.body.h, 32]} />
        <meshStandardMaterial color={bodyHex} roughness={0.55} metalness={0.06} />
      </mesh>
      {/* Accent safety tamper-seal collar */}
      <mesh position={[0, L.collar.y, 0]}>
        <cylinderGeometry args={[0.725, 0.725, L.collar.h, 32]} />
        <meshStandardMaterial color={labelAccent} roughness={0.4} metalness={0.14} />
      </mesh>
      {/* Wide-mouth ribbed screw lid (embedded 0.05 down onto tub body & collar) */}
      <mesh position={[0, L.lid.y, 0]} castShadow>
        <cylinderGeometry args={[0.735, 0.735, L.lid.h, 28]} />
        <meshStandardMaterial color={capColor} roughness={0.44} metalness={0.14} />
      </mesh>
      {/* Lid top raised grip cap (embedded 0.04 into lid) */}
      <mesh position={[0, L.rim.y, 0]}>
        <cylinderGeometry args={[0.64, 0.69, L.rim.h, 28]} />
        <meshStandardMaterial color={capColor} roughness={0.4} metalness={0.18} />
      </mesh>
      {/* Crisp 100% opaque curved front reagent label */}
      <mesh position={[0, L.body.y, 0]} rotation={[0, -Math.PI * 0.5, 0]} renderOrder={3}>
        <cylinderGeometry args={[0.714, 0.714, 0.76, 32, 1, true, 0, Math.PI]} />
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

  // Refs for animated meshes across all 7 reaction archetypes
  const puddleGroupRef = useRef<THREE.Group>(null);
  const puddleMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const puddleLobeMatRef = useRef<THREE.MeshStandardMaterial>(null);

  const solidGroupRef = useRef<THREE.Group>(null);
  const solutionPoolRef = useRef<THREE.Mesh>(null);
  const solutionMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const pipetteGroupRef = useRef<THREE.Group>(null);
  const dropperGroupRef = useRef<THREE.Group>(null);
  const rippleRingRef = useRef<THREE.Mesh>(null);
  const rippleMatRef = useRef<THREE.MeshBasicMaterial>(null);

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

    // 3. EVAPORATE VAPOR & SOLID SUBLIMATION (Acetone, Methanol, Ammonia, Benzene, Water, Glycerol, Br2, I2)
    if (actionType === 'evaporate_vapor' || compound.physicalState === 'liquid') {
      const isEvapAction = actionType === 'evaporate_vapor';
      const hasColoredVapor = Boolean(compound.interaction.vaporColorHex);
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

      // Solid sublimation (e.g., I2 violet crystal sublimation) gently reduces crystal mound slightly
      if (isEvapAction && compound.physicalState === 'solid' && solidGroupRef.current) {
        const subScale = 1 - p * 0.16;
        solidGroupRef.current.scale.set(subScale, subScale, subScale);
        solidGroupRef.current.visible = true;
      }

      const activeVaporCount = isEvapAction && reactionState !== 'idle' ? 24 : hasColoredVapor ? 12 : 8;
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
        const speedMult =
          isEvapAction && reactionState !== 'idle' ? (isSlowEvap ? 0.65 : 1.75) : 0.42;
        const cycle = (tNow * seed.speed * 0.36 * speedMult + seed.phase) % 1;
        const maxH =
          isEvapAction && reactionState !== 'idle' ? (isSlowEvap ? 1.05 : 2.15) : 0.85;
        const spread = 0.55 + cycle * 0.55;
        mesh.position.set(
          Math.cos(seed.angle + cycle * 1.4) * seed.radius * spread,
          0.08 + cycle * maxH,
          Math.sin(seed.angle + cycle * 1.4) * seed.radius * spread
        );
        const s = seed.size * (hasColoredVapor ? 0.95 + cycle * 2.15 : 0.7 + cycle * 1.9);
        mesh.scale.set(s, s * 0.85, s);
        const baseAlpha =
          isEvapAction && reactionState !== 'idle'
            ? isSlowEvap
              ? 0.22
              : hasColoredVapor
              ? 0.58
              : 0.42
            : hasColoredVapor
            ? 0.24
            : 0.14;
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

    // 7. LIVE INDICATOR COLOR-SHIFT DROPPER (Phenolphthalein, Methyl Orange, Methylene Blue)
    if (actionType === 'indicator_shift') {
      const targetHex = compound.interaction.targetColorHex || '#EC4899';
      const shiftT =
        reactionState === 'idle'
          ? 0
          : reactionState === 'completed'
          ? 1
          : THREE.MathUtils.clamp((p - 0.2) / 0.65, 0, 1);

      SCRATCH_COLOR_A.set(compound.packaging.sampleColor);
      SCRATCH_COLOR_B.set(targetHex);
      if (puddleMatRef.current) {
        puddleMatRef.current.color.copy(SCRATCH_COLOR_A).lerp(SCRATCH_COLOR_B, shiftT);
      }
      if (puddleLobeMatRef.current) {
        puddleLobeMatRef.current.color.copy(SCRATCH_COLOR_A).lerp(SCRATCH_COLOR_B, shiftT);
      }

      if (dropperGroupRef.current) {
        const dropperActive = reactionState === 'running' && p < 0.65;
        dropperGroupRef.current.visible = dropperActive;
        if (dropperActive) {
          dropperGroupRef.current.position.y = 1.56 + Math.sin(tNow * 5.2) * 0.03;
          dropperGroupRef.current.rotation.z = -0.28 - Math.sin(p * Math.PI) * 0.12;
        }
      }

      for (let i = 0; i < 8; i++) {
        const drop = dropletRefs.current[i];
        const seed = particleSeeds[i];
        if (!drop) continue;
        const dropActive = reactionState === 'running' && p < 0.58;
        drop.visible = dropActive;
        if (dropActive) {
          const cycle = (tNow * 2.2 + i * 0.18) % 1;
          drop.position.set(
            (seed.radius - 0.34) * 0.08,
            THREE.MathUtils.lerp(1.18, 0.06, cycle * cycle),
            Math.sin(seed.angle) * 0.04
          );
          const ds = 0.045 * (1 - cycle * 0.2);
          drop.scale.set(ds, ds * 1.6, ds);
        }
      }

      if (rippleRingRef.current && rippleMatRef.current) {
        const rippleT = THREE.MathUtils.clamp((p - 0.16) / 0.72, 0, 1);
        const showRipple = reactionState === 'running' && rippleT > 0.01 && rippleT < 0.99;
        rippleRingRef.current.visible = showRipple;
        if (showRipple) {
          const rScale = 0.15 + rippleT * 0.95;
          rippleRingRef.current.scale.set(rScale, rScale, 1);
          rippleMatRef.current.opacity = Math.sin(rippleT * Math.PI) * 0.72;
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
                ref={puddleLobeMatRef}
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
                    compound.interaction.vaporColorHex
                      ? compound.interaction.vaporColorHex
                      : actionType === 'gas_property' && gasBehavior === 'tinted_plume'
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

        {/* REACTION 7: LIVE INDICATOR COLOR-SHIFT DROPPER & DIFFUSION RIPPLE */}
        {actionType === 'indicator_shift' && (
          <group>
            {/* Glass laboratory dropper pipette above watch-dish */}
            <group ref={dropperGroupRef} position={[0.16, 1.56, 0]} visible={false}>
              {/* Rubber dropper bulb */}
              <mesh position={[0, 0.46, 0]} castShadow>
                <capsuleGeometry args={[0.095, 0.16, 8, 16]} />
                <meshStandardMaterial
                  color={compound.interaction.targetColorHex || '#EC4899'}
                  roughness={0.55}
                  metalness={0.05}
                />
              </mesh>
              {/* Anodized collar ring */}
              <mesh position={[0, 0.28, 0]}>
                <cylinderGeometry args={[0.082, 0.075, 0.08, 20]} />
                <meshStandardMaterial color="#334155" roughness={0.35} metalness={0.75} />
              </mesh>
              {/* Borosilicate glass dropper barrel */}
              <mesh position={[0, -0.02, 0]}>
                <cylinderGeometry args={[0.058, 0.052, 0.56, 20]} />
                <meshStandardMaterial
                  color="#E2E8F0"
                  roughness={0.14}
                  metalness={0.1}
                  transparent
                  opacity={0.58}
                  depthWrite={false}
                />
              </mesh>
              {/* Tapered glass dropper tip */}
              <mesh position={[0, -0.4, 0]}>
                <cylinderGeometry args={[0.05, 0.018, 0.22, 16]} />
                <meshStandardMaterial
                  color="#E2E8F0"
                  roughness={0.14}
                  metalness={0.1}
                  transparent
                  opacity={0.62}
                  depthWrite={false}
                />
              </mesh>
            </group>

            {/* Falling reagent droplets */}
            {particleSeeds.slice(0, 8).map((_, idx) => (
              <mesh
                key={idx}
                ref={(el) => {
                  dropletRefs.current[idx] = el;
                }}
                visible={false}
              >
                <sphereGeometry args={[1, 10, 10]} />
                <meshStandardMaterial
                  color={compound.interaction.targetColorHex || '#EC4899'}
                  roughness={0.1}
                  metalness={0.1}
                  transparent
                  opacity={0.86}
                />
              </mesh>
            ))}

            {/* Radial color-diffusion ripple across puddle surface */}
            <mesh
              ref={rippleRingRef}
              position={[0, 0.064, 0]}
              rotation={[-Math.PI / 2, 0, 0]}
              visible={false}
            >
              <ringGeometry args={[0.62, 0.78, 40]} />
              <meshBasicMaterial
                ref={rippleMatRef}
                color={compound.interaction.targetColorHex || '#EC4899'}
                transparent
                opacity={0}
                depthWrite={false}
              />
            </mesh>
          </group>
        )}
      </group>
    </group>
  );
};
