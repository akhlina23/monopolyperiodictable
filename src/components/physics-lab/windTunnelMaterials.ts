import type React from 'react';
import * as THREE from 'three';
import {
  createBrushedSteelTextures,
  CarbonFiberTextures,
  BrushedSteelTextures,
} from './material/metrologyMaterials3D';

export type WindTunnelMaterialId =
  | 'carbon'
  | 'steel'
  | 'aluminium'
  | 'titanium'
  | 'clay'
  | 'plastic';

export interface WindTunnelMaterialSpec {
  id: WindTunnelMaterialId;
  label: string;
  shortLabel: string;
  roughnessUm: number; // Effective sand-grain surface roughness ks (µm)
  skinFrictionFactor: number; // Multiplier on parasitic skin-friction drag
  swatchHex: string;
  accentHex: string;
  description: string;
}

export const WIND_TUNNEL_MATERIALS: WindTunnelMaterialSpec[] = [
  {
    id: 'carbon',
    label: 'Carbon Fiber (2×2 Twill)',
    shortLabel: 'Carbon Fiber',
    roughnessUm: 1.5,
    skinFrictionFactor: 0.96,
    swatchHex: '#1f2937',
    accentHex: '#64748b',
    description: 'Serat karbon tenun 2×2 berlapis clearcoat halus — sangat ringan & hambatan gesek kulit minimum.',
  },
  {
    id: 'steel',
    label: 'Brushed Steel (Raw Metal)',
    shortLabel: 'Steel',
    roughnessUm: 4.2,
    skinFrictionFactor: 1.0,
    swatchHex: '#9aa8b8',
    accentHex: '#cbd5e1',
    description: 'Baja tahan karat hasil bubut/brush khas model uji terowongan angin berpresisi tinggi.',
  },
  {
    id: 'aluminium',
    label: 'Machined Aluminium',
    shortLabel: 'Aluminium',
    roughnessUm: 2.4,
    skinFrictionFactor: 0.98,
    swatchHex: '#cfd8e3',
    accentHex: '#e2e8f0',
    description: 'Aluminium dirgantara satin terang — refleksi bersih untuk inspeksi kontur aliran & bayangan.',
  },
  {
    id: 'titanium',
    label: 'Titanium Gunmetal',
    shortLabel: 'Titanium',
    roughnessUm: 3.1,
    skinFrictionFactor: 0.99,
    swatchHex: '#526071',
    accentHex: '#94a3b8',
    description: 'Paduan titanium gelap tahan panas tinggi untuk pengujian kecepatan transonik & dirgantara.',
  },
  {
    id: 'clay',
    label: 'Wind Tunnel Clay (Plain)',
    shortLabel: 'Plain Clay',
    roughnessUm: 8.5,
    skinFrictionFactor: 1.04,
    swatchHex: '#b8bec6',
    accentHex: '#d8dee6',
    description: 'Model tanah liat / resin matte polos tanpa cat — standar klasik studio aerodinamika otomotif.',
  },
  {
    id: 'plastic',
    label: 'Engineering Plastic (ABS)',
    shortLabel: 'Plastic',
    roughnessUm: 5.8,
    skinFrictionFactor: 1.02,
    swatchHex: '#7c8798',
    accentHex: '#aeb8c6',
    description: 'Polimer teknik ABS satin abu-abu untuk prototipe cetak 3D skala laboratorium.',
  },
];

export function getWindTunnelMaterialSpec(id: WindTunnelMaterialId): WindTunnelMaterialSpec {
  return WIND_TUNNEL_MATERIALS.find((m) => m.id === id) ?? WIND_TUNNEL_MATERIALS[0];
}

export function shouldPreserveRubberTires(id: WindTunnelMaterialId): boolean {
  return id === 'carbon' || id === 'steel' || id === 'aluminium' || id === 'titanium';
}

export interface WindTunnelMaterialLibrary {
  materials: Record<WindTunnelMaterialId, THREE.MeshPhysicalMaterial>;
  rubberTire: THREE.MeshPhysicalMaterial;
  metalRim: THREE.MeshPhysicalMaterial;
  tunnelCarbonTrim: THREE.MeshPhysicalMaterial;
  dispose: () => void;
}

/**
 * Generates ultra-fine automotive 2x2 diagonal twill carbon fiber PBR textures
 * specifically calibrated for 3D Wind Tunnel vehicles & aerospace models.
 * Uses 32x32 tight interlocking rectangular tows per 512px tile (8 full twill cycles)
 * with razor-thin epoxy seams so threads look crisp and micro-woven instead of chunky.
 */
function createFineWindTunnelCarbonTextures(
  repeatX = 9.0,
  repeatY = 9.0,
  maxAniso = 8
): CarbonFiberTextures {
  const size = 512;
  const cell = 16; // 32x32 cells per tile = 8 crisp 2x2 twill cycles per UV tile

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;

  const emissiveCanvas = document.createElement('canvas');
  emissiveCanvas.width = size;
  emissiveCanvas.height = size;
  const eCtx = emissiveCanvas.getContext('2d')!;

  // Deep obsidian epoxy resin bed between tight carbon fiber tows
  cCtx.fillStyle = '#070a10';
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#242424';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#7c7c7c';
  rCtx.fillRect(0, 0, size, size);
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, size, size);

  const cols = size / cell;
  const rows = size / cell;

  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      // Classic 2x2 diagonal carbon twill
      const isWarpOver = (col + row) % 4 < 2;
      const x = col * cell;
      const y = row * cell;
      const gap = 0.85;

      if (isWarpOver) {
        // Tight horizontal carbon fiber tow with sleek directional sheen
        const g = cCtx.createLinearGradient(x, y, x + cell, y + cell * 0.2);
        g.addColorStop(0, '#121822');
        g.addColorStop(0.28, '#364254');
        g.addColorStop(0.5, '#687990');
        g.addColorStop(0.74, '#344052');
        g.addColorStop(1, '#10151e');
        cCtx.fillStyle = g;
        cCtx.fillRect(x + 0.5, y + gap, cell - 1.0, cell - gap * 2);

        // Fine horizontal carbon micro-strands
        cCtx.fillStyle = 'rgba(226, 236, 248, 0.24)';
        cCtx.fillRect(x + 1, y + gap + 1.2, cell - 2, 1.4);
        cCtx.fillStyle = 'rgba(6, 10, 16, 0.28)';
        cCtx.fillRect(x + 1, y + cell * 0.52, cell - 2, 1.0);

        const bg = bCtx.createLinearGradient(x, y, x + cell, y);
        bg.addColorStop(0, '#4a4a4a');
        bg.addColorStop(0.5, '#e8e8e8');
        bg.addColorStop(1, '#4a4a4a');
        bCtx.fillStyle = bg;
        bCtx.fillRect(x + 0.5, y + gap, cell - 1.0, cell - gap * 2);

        rCtx.fillStyle = '#282828';
        rCtx.fillRect(x + 0.5, y + gap, cell - 1.0, cell - gap * 2);

        const eg = eCtx.createLinearGradient(x, y, x + cell, y);
        eg.addColorStop(0, '#080b10');
        eg.addColorStop(0.5, '#8ea1ba');
        eg.addColorStop(1, '#080b10');
        eCtx.fillStyle = eg;
        eCtx.fillRect(x + 1, y + gap + 0.5, cell - 2, cell - gap * 2 - 1);
      } else {
        // Tight vertical orthogonal carbon fiber tow
        const g = cCtx.createLinearGradient(x, y, x + cell * 0.2, y + cell);
        g.addColorStop(0, '#0a0e16');
        g.addColorStop(0.32, '#1f2836');
        g.addColorStop(0.54, '#364357');
        g.addColorStop(0.8, '#19212d');
        g.addColorStop(1, '#090d14');
        cCtx.fillStyle = g;
        cCtx.fillRect(x + gap, y + 0.5, cell - gap * 2, cell - 1.0);

        cCtx.fillStyle = 'rgba(186, 204, 224, 0.16)';
        cCtx.fillRect(x + gap + 1.2, y + 1, 1.3, cell - 2);
        cCtx.fillStyle = 'rgba(4, 7, 12, 0.3)';
        cCtx.fillRect(x + cell * 0.54, y + 1, 1.0, cell - 2);

        const bg = bCtx.createLinearGradient(x, y, x, y + cell);
        bg.addColorStop(0, '#3e3e3e');
        bg.addColorStop(0.5, '#c2c2c2');
        bg.addColorStop(1, '#3e3e3e');
        bCtx.fillStyle = bg;
        bCtx.fillRect(x + gap, y + 0.5, cell - gap * 2, cell - 1.0);

        rCtx.fillStyle = '#4e4e4e';
        rCtx.fillRect(x + gap, y + 0.5, cell - gap * 2, cell - 1.0);

        const eg = eCtx.createLinearGradient(x, y, x, y + cell);
        eg.addColorStop(0, '#030508');
        eg.addColorStop(0.5, '#344154');
        eg.addColorStop(1, '#030508');
        eCtx.fillStyle = eg;
        eCtx.fillRect(x + gap + 0.5, y + 1, cell - gap * 2 - 1, cell - 2);
      }
    }
  }

  const configure = (tex: THREE.CanvasTexture, isColor: boolean): THREE.CanvasTexture => {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.anisotropy = Math.min(16, Math.max(1, maxAniso));
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = true;
    if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  };

  return {
    map: configure(new THREE.CanvasTexture(colorCanvas), true),
    bumpMap: configure(new THREE.CanvasTexture(bumpCanvas), false),
    roughnessMap: configure(new THREE.CanvasTexture(roughCanvas), false),
    emissiveMap: configure(new THREE.CanvasTexture(emissiveCanvas), true),
  };
}

function createMicroGrainTexture(
  baseHex: string,
  grainContrast: number,
  repeat = 4,
  maxAniso = 6
): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const size = 256;
  const cCanvas = document.createElement('canvas');
  cCanvas.width = size;
  cCanvas.height = size;
  const cCtx = cCanvas.getContext('2d')!;
  cCtx.fillStyle = baseHex;
  cCtx.fillRect(0, 0, size, size);

  const bCanvas = document.createElement('canvas');
  bCanvas.width = size;
  bCanvas.height = size;
  const bCtx = bCanvas.getContext('2d')!;
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  let seed = 9187;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 3200; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const w = 1 + rand() * 3.5;
    const h = 1 + rand() * 1.8;
    const bright = rand() > 0.5;
    const a = grainContrast * (0.35 + rand() * 0.65);
    cCtx.fillStyle = bright ? `rgba(255,255,255,${a})` : `rgba(12,18,28,${a})`;
    cCtx.fillRect(x, y, w, h);

    const bv = bright ? Math.round(138 + rand() * 55) : Math.round(70 + rand() * 50);
    bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bCtx.fillRect(x, y, w, h);
  }

  const map = new THREE.CanvasTexture(cCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(repeat, repeat);
  map.anisotropy = Math.min(8, Math.max(1, maxAniso));

  const bumpMap = new THREE.CanvasTexture(bCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(repeat, repeat);
  bumpMap.anisotropy = Math.min(8, Math.max(1, maxAniso));

  return { map, bumpMap };
}

/**
 * Generates clean box-projected UVs for meshes lacking UV attributes (e.g. STL, raw .blend,
 * or untextured GLB parts) so woven Carbon Fiber and Brushed Steel always render crisply
 * without stretching or distortion.
 */
export function ensureBoxProjectedUVs(geometry: THREE.BufferGeometry, uvScale = 1.6): void {
  const posAttr = geometry.attributes.position;
  if (!posAttr) return;

  // Check if existing UVs are missing or degenerate (all identical)
  const existingUv = geometry.attributes.uv;
  if (existingUv && existingUv.count === posAttr.count) {
    let minU = Infinity;
    let maxU = -Infinity;
    const stride = Math.max(1, Math.floor(existingUv.count / 120));
    for (let i = 0; i < existingUv.count; i += stride) {
      const u = existingUv.getX(i);
      if (u < minU) minU = u;
      if (u > maxU) maxU = u;
    }
    if (maxU - minU > 0.02) return;
  }

  if (!geometry.attributes.normal) {
    geometry.computeVertexNormals();
  }
  const normAttr = geometry.attributes.normal;
  const uvs = new Float32Array(posAttr.count * 2);

  geometry.computeBoundingBox();
  const size = new THREE.Vector3();
  geometry.boundingBox?.getSize(size);
  const maxDim = Math.max(size.x, size.y, size.z, 0.001);
  const invScale = uvScale / maxDim;

  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i) * invScale;
    const y = posAttr.getY(i) * invScale;
    const z = posAttr.getZ(i) * invScale;
    const ax = Math.abs(normAttr.getX(i));
    const ay = Math.abs(normAttr.getY(i));
    const az = Math.abs(normAttr.getZ(i));

    if (ay >= ax && ay >= az) {
      uvs[i * 2] = x;
      uvs[i * 2 + 1] = z;
    } else if (ax >= ay && ax >= az) {
      uvs[i * 2] = z;
      uvs[i * 2 + 1] = y;
    } else {
      uvs[i * 2] = x;
      uvs[i * 2 + 1] = y;
    }
  }

  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
}

/**
 * Creates a shared reusable library of all 6 uniform raw Wind Tunnel surface PBR materials
 * plus a glossy carbon-fiber structural accent material for the 3D wind tunnel chamber frame.
 */
export function createWindTunnelMaterialLibrary(maxAniso = 6): WindTunnelMaterialLibrary {
  const disposableTextures: THREE.Texture[] = [];

  let carbonTex: CarbonFiberTextures | null = null;
  let steelTex: BrushedSteelTextures | null = null;
  let clayTex: { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } | null = null;
  let plasticTex: { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } | null = null;
  let trimCarbonTex: CarbonFiberTextures | null = null;

  if (typeof document !== 'undefined') {
    // Ultra-fine automotive 2x2 micro-weave carbon fiber (tight stitches, never chunky!)
    carbonTex = createFineWindTunnelCarbonTextures(9.5, 9.5, maxAniso);
    steelTex = createBrushedSteelTextures(maxAniso);
    clayTex = createMicroGrainTexture('#b6bdc6', 0.08, 4.5, maxAniso);
    plasticTex = createMicroGrainTexture('#788394', 0.05, 5.0, maxAniso);
    trimCarbonTex = createFineWindTunnelCarbonTextures(12.0, 3.8, maxAniso);

    disposableTextures.push(
      carbonTex.map,
      carbonTex.bumpMap,
      carbonTex.roughnessMap,
      carbonTex.emissiveMap,
      steelTex.map,
      steelTex.bumpMap,
      steelTex.roughnessMap,
      clayTex.map,
      clayTex.bumpMap,
      plasticTex.map,
      plasticTex.bumpMap,
      trimCarbonTex.map,
      trimCarbonTex.bumpMap,
      trimCarbonTex.roughnessMap,
      trimCarbonTex.emissiveMap
    );
  }

  const materials: Record<WindTunnelMaterialId, THREE.MeshPhysicalMaterial> = {
    carbon: new THREE.MeshPhysicalMaterial({
      color: 0xdce6f2,
      map: carbonTex?.map ?? null,
      bumpMap: carbonTex?.bumpMap ?? null,
      bumpScale: 0.0085,
      roughnessMap: carbonTex?.roughnessMap ?? null,
      emissive: new THREE.Color(0x9fb8d4),
      emissiveMap: carbonTex?.emissiveMap ?? null,
      emissiveIntensity: 0.2,
      metalness: 0.56,
      roughness: 0.32,
      clearcoat: 0.94,
      clearcoatRoughness: 0.12,
      envMapIntensity: 1.48,
      side: THREE.DoubleSide,
    }),

    steel: new THREE.MeshPhysicalMaterial({
      color: 0xd8e0ea,
      map: steelTex?.map ?? null,
      bumpMap: steelTex?.bumpMap ?? null,
      bumpScale: 0.012,
      roughnessMap: steelTex?.roughnessMap ?? null,
      metalness: 0.88,
      roughness: 0.28,
      clearcoat: 0.28,
      clearcoatRoughness: 0.24,
      envMapIntensity: 1.55,
      side: THREE.DoubleSide,
    }),

    aluminium: new THREE.MeshPhysicalMaterial({
      color: 0xe6edf5,
      map: steelTex?.map ?? null,
      bumpMap: steelTex?.bumpMap ?? null,
      bumpScale: 0.006,
      roughnessMap: steelTex?.roughnessMap ?? null,
      metalness: 0.82,
      roughness: 0.24,
      clearcoat: 0.42,
      clearcoatRoughness: 0.18,
      envMapIntensity: 1.65,
      side: THREE.DoubleSide,
    }),

    titanium: new THREE.MeshPhysicalMaterial({
      color: 0x738296,
      map: steelTex?.map ?? null,
      bumpMap: steelTex?.bumpMap ?? null,
      bumpScale: 0.01,
      roughnessMap: steelTex?.roughnessMap ?? null,
      metalness: 0.86,
      roughness: 0.32,
      clearcoat: 0.35,
      clearcoatRoughness: 0.22,
      envMapIntensity: 1.4,
      side: THREE.DoubleSide,
    }),

    clay: new THREE.MeshPhysicalMaterial({
      color: 0xd0d6de,
      map: clayTex?.map ?? null,
      bumpMap: clayTex?.bumpMap ?? null,
      bumpScale: 0.009,
      metalness: 0.14,
      roughness: 0.62,
      clearcoat: 0.08,
      clearcoatRoughness: 0.55,
      envMapIntensity: 1.0,
      side: THREE.DoubleSide,
    }),

    plastic: new THREE.MeshPhysicalMaterial({
      color: 0x8d99aa,
      map: plasticTex?.map ?? null,
      bumpMap: plasticTex?.bumpMap ?? null,
      bumpScale: 0.007,
      metalness: 0.06,
      roughness: 0.42,
      clearcoat: 0.48,
      clearcoatRoughness: 0.26,
      envMapIntensity: 1.15,
      side: THREE.DoubleSide,
    }),
  };

  let rubberTex: { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } | null = null;
  if (typeof document !== 'undefined') {
    rubberTex = createMicroGrainTexture('#1a1e26', 0.14, 7.0, maxAniso);
    disposableTextures.push(rubberTex.map, rubberTex.bumpMap);
  }

  const rubberTire = new THREE.MeshPhysicalMaterial({
    color: 0x1b1f27,
    map: rubberTex?.map ?? null,
    bumpMap: rubberTex?.bumpMap ?? null,
    bumpScale: 0.016,
    metalness: 0.04,
    roughness: 0.86,
    clearcoat: 0.06,
    clearcoatRoughness: 0.72,
    envMapIntensity: 0.55,
    side: THREE.DoubleSide,
  });

  // Forged brushed alloy metal for wheel rims, hubs, spokes & brake rotors (default except Plain Clay & Plastic)
  const metalRim = new THREE.MeshPhysicalMaterial({
    color: 0xdce4ef,
    map: steelTex?.map ?? null,
    bumpMap: steelTex?.bumpMap ?? null,
    bumpScale: 0.008,
    roughnessMap: steelTex?.roughnessMap ?? null,
    metalness: 0.92,
    roughness: 0.22,
    clearcoat: 0.44,
    clearcoatRoughness: 0.16,
    envMapIntensity: 1.75,
    side: THREE.DoubleSide,
  });

  const tunnelCarbonTrim = new THREE.MeshPhysicalMaterial({
    color: 0xd2deec,
    map: trimCarbonTex?.map ?? null,
    bumpMap: trimCarbonTex?.bumpMap ?? null,
    bumpScale: 0.009,
    roughnessMap: trimCarbonTex?.roughnessMap ?? null,
    emissive: new THREE.Color(0x88a2be),
    emissiveMap: trimCarbonTex?.emissiveMap ?? null,
    emissiveIntensity: 0.18,
    metalness: 0.54,
    roughness: 0.34,
    clearcoat: 0.88,
    clearcoatRoughness: 0.15,
    envMapIntensity: 1.35,
  });

  return {
    materials,
    rubberTire,
    metalRim,
    tunnelCarbonTrim,
    dispose: () => {
      Object.values(materials).forEach((m) => m.dispose());
      rubberTire.dispose();
      metalRim.dispose();
      tunnelCarbonTrim.dispose();
      disposableTextures.forEach((t) => t.dispose());
    },
  };
}

// Known tire mesh names for GLB models whose Sketchfab exports use generic Object_* names
const PRESET_EXPLICIT_TIRE_MESHES: Record<string, Set<string>> = {
  f1: new Set(['Object_13', 'Object_14']),
  lemans: new Set(['Object_209', 'Object_212', 'Object_215', 'Object_218']),
};

// Known wheel rim / hub / brake disc mesh names for GLB models with generic Object_* names
const PRESET_EXPLICIT_RIM_MESHES: Record<string, Set<string>> = {
  f1: new Set(['Object_11', 'Object_12']),
  lemans: new Set([
    'Object_65',
    'Object_68',
    'Object_71',
    'Object_74',
    'Object_77',
    'Object_80',
    'Object_83',
    'Object_86',
    'Object_89',
    'Object_92',
    'Object_95',
    'Object_98',
    'Object_188',
    'Object_191',
    'Object_194',
    'Object_197',
    'Object_200',
    'Object_203',
    'Object_206',
    'Object_221',
    'Object_224',
    'Object_233',
    'Object_236',
    'Object_239',
    'Object_242',
    'Object_245',
    'Object_248',
  ]),
};

/**
 * Tags tire/rubber wheel meshes (`mesh.userData.__isRubberTire = true`) AND metallic wheel
 * rims / hubs / brake rotors (`mesh.userData.__isMetalRim = true`) on both licensed GLB models
 * and procedural vehicles so Carbon Fiber, Steel, Aluminium, and Titanium finishes preserve
 * realistic matte-black rubber tires and machined metallic rims (while Clay & Plastic stay uniform).
 */
export function tagRubberTireMeshes(root: THREE.Object3D, presetId?: string): void {
  const explicitTires = presetId ? PRESET_EXPLICIT_TIRE_MESHES[presetId] : undefined;
  const explicitRims = presetId ? PRESET_EXPLICIT_RIM_MESHES[presetId] : undefined;

  root.traverse((child) => {
    if (!(child as THREE.Mesh).isMesh) return;
    const mesh = child as THREE.Mesh;

    if (explicitTires && explicitTires.has(mesh.name)) {
      mesh.userData.__isRubberTire = true;
      return;
    }

    if (explicitRims && explicitRims.has(mesh.name)) {
      mesh.userData.__isMetalRim = true;
      return;
    }

    // Walk up ancestor names to catch Sketchfab parent groups like "Tire-LF_n3d_14", "Wheel-Wheel-LF_n3d_7", "Wheel_01"
    let fullChain = mesh.name || '';
    let cur: THREE.Object3D | null = mesh.parent;
    let depth = 0;
    while (cur && depth < 4) {
      if (cur.name) fullChain += ' ' + cur.name;
      cur = cur.parent;
      depth++;
    }

    // Never flag steering wheel, seats, interior trim, or exhaust pipes as exterior wheel parts
    if (/steering|seat|interior|pipe/i.test(fullChain)) {
      return;
    }

    // Check rubber tires first (excluding brake/rim/hub/nut/cap parts)
    if (
      /(tire|tyre|rubber|tread|ban_karet)/i.test(fullChain) &&
      !/(rim|velg|spoke|brake|caliper|disc|rotor|hub|nut|cap)/i.test(fullChain)
    ) {
      mesh.userData.__isRubberTire = true;
      return;
    }

    // Check metallic wheel rims, spokes, hubs, brake discs, calipers, wheel caps & NASCAR/GT3 wheel meshes
    if (
      /(wheel_rim|wheel_hub|wheel_axle|wheel_cap|wheel-wheel|wheel-hub|wheel-nut|wheel-brakedisc|wheel-caliper|\brim\b|velg|spoke|alloy|brakedisc|brake_disc|caliper|brake|rotor|hub|\bwheel_0\d+)/i.test(
        fullChain
      )
    ) {
      mesh.userData.__isMetalRim = true;
      return;
    }

    // Procedural fallback wheel-tire & rim detection
    const mat = mesh.material as THREE.MeshStandardMaterial | undefined;
    if (
      mat &&
      !Array.isArray(mat) &&
      mat.color &&
      typeof mat.roughness === 'number' &&
      (mesh.geometry?.type === 'CylinderGeometry' || mesh.geometry?.type === 'TorusGeometry')
    ) {
      if (
        mat.roughness >= 0.72 &&
        mat.metalness <= 0.25 &&
        mat.color.r < 0.16 &&
        mat.color.g < 0.17 &&
        mat.color.b < 0.2
      ) {
        mesh.userData.__isRubberTire = true;
      } else if (mat.metalness >= 0.65 && /wheel|rim|hub|axle/i.test(fullChain)) {
        mesh.userData.__isMetalRim = true;
      }
    }
  });
}

export interface UniformMaterialApplyOptions {
  rubberMaterial?: THREE.Material;
  keepRubberTires?: boolean;
  metalRimMaterial?: THREE.Material;
  keepMetalRims?: boolean;
}

/**
 * Overrides ALL meshes in a loaded or procedural 3D model with the selected raw
 * wind-tunnel surface material (Carbon Fiber / Steel / Aluminium / Titanium / Clay / Plastic)
 * so NO colorful liveries remain — while preserving realistic black rubber tires AND
 * machined metallic wheel rims when enabled (Carbon Fiber, Steel, Aluminium, Titanium).
 */
export function applyUniformWindTunnelMaterial(
  root: THREE.Object3D,
  material: THREE.Material,
  options?: UniformMaterialApplyOptions
): void {
  const useRubber = Boolean(options?.keepRubberTires && options?.rubberMaterial);
  const rubberMat = options?.rubberMaterial;
  const useMetalRim = Boolean(
    (options?.keepMetalRims ?? options?.keepRubberTires) && options?.metalRimMaterial
  );
  const metalRimMat = options?.metalRimMaterial;

  root.traverse((child) => {
    if (!(child as THREE.Mesh).isMesh) return;
    const mesh = child as THREE.Mesh;
    const curMat = mesh.material as THREE.MeshPhysicalMaterial | undefined;
    // Keep translucent SpaceX cutaway ghost half-shell untouched
    if (curMat && !Array.isArray(curMat) && curMat.transparent && curMat.opacity < 0.35) {
      return;
    }
    if (mesh.geometry) {
      ensureBoxProjectedUVs(mesh.geometry, 2.6);
    }
    const targetMat =
      useRubber && mesh.userData.__isRubberTire && rubberMat
        ? rubberMat
        : useMetalRim && mesh.userData.__isMetalRim && metalRimMat
        ? metalRimMat
        : material;
    // Store reference so CFD surface mode can cleanly restore each mesh's exact studio material (body vs tire vs metal rim)
    mesh.userData.__studioMaterial = targetMat;
    mesh.userData.__origMaterial = targetMat;
    mesh.material = targetMat;
  });
}

/**
 * Shared CSS background pattern string for subtle Carbon Fiber 2x2 weave accents
 * on Aerodynamics & Wind Tunnel instrument headers and control trays.
 */
export const CARBON_FIBER_UI_STYLE: React.CSSProperties = {
  backgroundImage:
    'repeating-linear-gradient(45deg, rgba(148,163,184,0.065) 0px, rgba(148,163,184,0.065) 3px, rgba(15,23,42,0.0) 3px, rgba(15,23,42,0.0) 6px), repeating-linear-gradient(-45deg, rgba(56,189,248,0.045) 0px, rgba(56,189,248,0.045) 3px, rgba(2,6,23,0.22) 3px, rgba(2,6,23,0.22) 6px)',
  backgroundSize: '12px 12px',
};
