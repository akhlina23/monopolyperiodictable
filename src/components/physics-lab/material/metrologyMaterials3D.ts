import * as THREE from 'three';

export interface BrushedSteelTextures {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

export interface KnurlTextures {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

export interface HammeredFrameTextures {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

export interface CarbonFiberTextures {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
}

function configureRepeatTexture(
  tex: THREE.CanvasTexture,
  repeatX: number,
  repeatY: number,
  isColor: boolean,
  maxAniso: number
): THREE.CanvasTexture {
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.min(8, Math.max(1, maxAniso));
  return tex;
}

/**
 * Generates high-contrast brushed stainless-steel PBR maps (albedo, bump, roughness).
 * Engineered so machined steel surfaces keep visible metallic grain and dark/light
 * specular streaks instead of washing out under studio IBL.
 */
export function createBrushedSteelTextures(maxAniso = 8): BrushedSteelTextures {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d')!;

  const grad = cCtx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, '#9eb0c4');
  grad.addColorStop(0.24, '#cbd6e3');
  grad.addColorStop(0.48, '#8d9fb4');
  grad.addColorStop(0.74, '#bcc9d8');
  grad.addColorStop(1, '#98a9be');
  cCtx.fillStyle = grad;
  cCtx.fillRect(0, 0, size, size);

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;
  rCtx.fillStyle = '#5c5c5c';
  rCtx.fillRect(0, 0, size, size);

  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // Fine continuous directional machining hairlines
  for (let i = 0; i < 2200; i++) {
    const y = rand() * size;
    const h = 0.6 + rand() * 1.6;
    const bright = rand() > 0.48;
    const alpha = 0.06 + rand() * 0.14;
    cCtx.fillStyle = bright
      ? `rgba(248,252,255,${alpha})`
      : `rgba(15,23,42,${alpha * 1.15})`;
    cCtx.fillRect(0, y, size, h);

    const bVal = bright
      ? Math.round(145 + rand() * 82)
      : Math.round(42 + rand() * 72);
    bCtx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
    bCtx.fillRect(0, y, size, h);

    const rVal = bright
      ? Math.round(48 + rand() * 44)
      : Math.round(92 + rand() * 64);
    rCtx.fillStyle = `rgb(${rVal},${rVal},${rVal})`;
    rCtx.fillRect(0, y, size, h);
  }

  // Short micro-scratches for authentic lathe/mill brushed character
  for (let i = 0; i < 420; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const w = 24 + rand() * 120;
    const bright = rand() > 0.5;
    cCtx.fillStyle = bright ? 'rgba(255,255,255,0.16)' : 'rgba(15,23,42,0.16)';
    cCtx.fillRect(x, y, w, 1);
    bCtx.fillStyle = bright ? '#d6d6d6' : '#3a3a3a';
    bCtx.fillRect(x, y, w, 1);
  }

  const map = configureRepeatTexture(new THREE.CanvasTexture(colorCanvas), 2.5, 1.5, true, maxAniso);
  const bumpMap = configureRepeatTexture(new THREE.CanvasTexture(bumpCanvas), 2.5, 1.5, false, maxAniso);
  const roughnessMap = configureRepeatTexture(new THREE.CanvasTexture(roughCanvas), 2.5, 1.5, false, maxAniso);

  return { map, bumpMap, roughnessMap };
}

/**
 * Generates high-contrast machined diamond or ribbed metallic knurling PBR maps
 * (albedo + bump + roughness) so knurled thimbles, lock rings, and screws look crisp & metallic.
 */
export function createKnurlTextures(
  style: 'diamond' | 'ribbed' = 'diamond',
  repeatX = 5,
  repeatY = 2.2,
  maxAniso = 8
): KnurlTextures {
  const size = 256;
  const cCanvas = document.createElement('canvas');
  cCanvas.width = size;
  cCanvas.height = size;
  const cCtx = cCanvas.getContext('2d')!;

  const bCanvas = document.createElement('canvas');
  bCanvas.width = size;
  bCanvas.height = size;
  const bCtx = bCanvas.getContext('2d')!;

  const rCanvas = document.createElement('canvas');
  rCanvas.width = size;
  rCanvas.height = size;
  const rCtx = rCanvas.getContext('2d')!;

  if (style === 'ribbed') {
    cCtx.fillStyle = '#334155';
    cCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#282828';
    bCtx.fillRect(0, 0, size, size);
    rCtx.fillStyle = '#9c9c9c';
    rCtx.fillRect(0, 0, size, size);

    for (let x = 0; x < size; x += 12) {
      const g = cCtx.createLinearGradient(x, 0, x + 9, 0);
      g.addColorStop(0, '#5a6a7e');
      g.addColorStop(0.35, '#e2ebf4');
      g.addColorStop(0.75, '#96a7bc');
      g.addColorStop(1, '#263242');
      cCtx.fillStyle = g;
      cCtx.fillRect(x, 0, 9, size);

      bCtx.fillStyle = '#e8e8e8';
      bCtx.fillRect(x + 1, 0, 6, size);

      rCtx.fillStyle = '#424242';
      rCtx.fillRect(x + 1, 0, 6, size);
    }
  } else {
    // Deep recessed groove base
    cCtx.fillStyle = '#1e2836';
    cCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#1e1e1e';
    bCtx.fillRect(0, 0, size, size);
    rCtx.fillStyle = '#b4b4b4';
    rCtx.fillRect(0, 0, size, size);

    // Draw raised metallic diamond pyramids across tileable grid
    const step = 16;
    const half = step / 2;
    for (let row = -1; row <= size / half + 1; row++) {
      for (let col = -1; col <= size / step + 1; col++) {
        const cx = col * step + (row % 2 === 0 ? 0 : half);
        const cy = row * half;
        const inset = 1.6;
        const rx = half - inset;
        const ry = half - inset;

        // Top-left illuminated metallic facet
        cCtx.fillStyle = '#dce6f2';
        cCtx.beginPath();
        cCtx.moveTo(cx, cy - ry);
        cCtx.lineTo(cx, cy);
        cCtx.lineTo(cx - rx, cy);
        cCtx.closePath();
        cCtx.fill();

        // Top-right satin metallic facet
        cCtx.fillStyle = '#aebdce';
        cCtx.beginPath();
        cCtx.moveTo(cx, cy - ry);
        cCtx.lineTo(cx + rx, cy);
        cCtx.lineTo(cx, cy);
        cCtx.closePath();
        cCtx.fill();

        // Bottom-left mid metallic facet
        cCtx.fillStyle = '#8b9cb1';
        cCtx.beginPath();
        cCtx.moveTo(cx - rx, cy);
        cCtx.lineTo(cx, cy);
        cCtx.lineTo(cx, cy + ry);
        cCtx.closePath();
        cCtx.fill();

        // Bottom-right shaded metallic facet
        cCtx.fillStyle = '#56667b';
        cCtx.beginPath();
        cCtx.moveTo(cx, cy);
        cCtx.lineTo(cx + rx, cy);
        cCtx.lineTo(cx, cy + ry);
        cCtx.closePath();
        cCtx.fill();

        // Specular pyramid tip glint
        cCtx.fillStyle = '#f8fafc';
        cCtx.fillRect(cx - 1.2, cy - 1.2, 2.4, 2.4);

        // Bump pyramid height
        const bg = bCtx.createRadialGradient(cx, cy, 0.5, cx, cy, rx);
        bg.addColorStop(0, '#ffffff');
        bg.addColorStop(0.55, '#b8b8b8');
        bg.addColorStop(1, '#262626');
        bCtx.fillStyle = bg;
        bCtx.beginPath();
        bCtx.moveTo(cx, cy - ry);
        bCtx.lineTo(cx + rx, cy);
        bCtx.lineTo(cx, cy + ry);
        bCtx.lineTo(cx - rx, cy);
        bCtx.closePath();
        bCtx.fill();

        // Glossy diamond crests, rough dark valleys
        rCtx.fillStyle = '#404040';
        rCtx.beginPath();
        rCtx.moveTo(cx, cy - ry * 0.85);
        rCtx.lineTo(cx + rx * 0.85, cy);
        rCtx.lineTo(cx, cy + ry * 0.85);
        rCtx.lineTo(cx - rx * 0.85, cy);
        rCtx.closePath();
        rCtx.fill();
      }
    }
  }

  const map = configureRepeatTexture(new THREE.CanvasTexture(cCanvas), repeatX, repeatY, true, maxAniso);
  const bumpMap = configureRepeatTexture(new THREE.CanvasTexture(bCanvas), repeatX, repeatY, false, maxAniso);
  const roughnessMap = configureRepeatTexture(new THREE.CanvasTexture(rCanvas), repeatX, repeatY, false, maxAniso);

  return { map, bumpMap, roughnessMap };
}

/**
 * Legacy helper returning just the knurl bump texture.
 */
export function createKnurlTexture(style: 'diamond' | 'ribbed' = 'diamond'): THREE.CanvasTexture {
  const { map, bumpMap, roughnessMap } = createKnurlTextures(style);
  map.dispose();
  roughnessMap.dispose();
  return bumpMap;
}

/**
 * Generates a deeply textured cast-metal hammertone gunmetal-titanium finish for the
 * Micrometer C-Frame ("bahan penjepitnya") with metallic peened dimples and sheen.
 */
export function createHammeredFrameTexture(maxAniso = 8): HammeredFrameTextures {
  const size = 512;
  const cCanvas = document.createElement('canvas');
  cCanvas.width = size;
  cCanvas.height = size;
  const cCtx = cCanvas.getContext('2d')!;
  cCtx.fillStyle = '#47555a';
  cCtx.fillRect(0, 0, size, size);

  const bCanvas = document.createElement('canvas');
  bCanvas.width = size;
  bCanvas.height = size;
  const bCtx = bCanvas.getContext('2d')!;
  bCtx.fillStyle = '#828282';
  bCtx.fillRect(0, 0, size, size);

  const rCanvas = document.createElement('canvas');
  rCanvas.width = size;
  rCanvas.height = size;
  const rCtx = rCanvas.getContext('2d')!;
  rCtx.fillStyle = '#686868';
  rCtx.fillRect(0, 0, size, size);

  let seed = 4242;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // Large hammered metallic dimples with bright forged rims and darker centers
  for (let i = 0; i < 620; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 4.5 + rand() * 10.5;

    const cg = cCtx.createRadialGradient(x - r * 0.25, y - r * 0.25, r * 0.1, x, y, r);
    cg.addColorStop(0, 'rgba(18, 25, 30, 0.36)');
    cg.addColorStop(0.62, 'rgba(92, 108, 114, 0.22)');
    cg.addColorStop(0.86, 'rgba(208, 222, 228, 0.32)');
    cg.addColorStop(1, 'rgba(42, 52, 58, 0)');
    cCtx.fillStyle = cg;
    cCtx.beginPath();
    cCtx.arc(x, y, r, 0, Math.PI * 2);
    cCtx.fill();

    const bg = bCtx.createRadialGradient(x, y, r * 0.1, x, y, r);
    bg.addColorStop(0, 'rgba(38, 38, 38, 0.65)');
    bg.addColorStop(0.75, 'rgba(225, 225, 225, 0.55)');
    bg.addColorStop(1, 'rgba(128, 128, 128, 0)');
    bCtx.fillStyle = bg;
    bCtx.beginPath();
    bCtx.arc(x, y, r, 0, Math.PI * 2);
    bCtx.fill();

    const rg = rCtx.createRadialGradient(x, y, r * 0.1, x, y, r);
    rg.addColorStop(0, 'rgba(148, 148, 148, 0.55)');
    rg.addColorStop(0.78, 'rgba(46, 46, 46, 0.6)');
    rg.addColorStop(1, 'rgba(104, 104, 104, 0)');
    rCtx.fillStyle = rg;
    rCtx.beginPath();
    rCtx.arc(x, y, r, 0, Math.PI * 2);
    rCtx.fill();
  }

  // Fine sand-blasted metallic micro-peen sparkles
  for (let i = 0; i < 3600; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 0.7 + rand() * 1.9;
    const bright = rand() > 0.46;
    cCtx.fillStyle = bright
      ? `rgba(226, 236, 242, ${0.14 + rand() * 0.22})`
      : `rgba(12, 18, 24, ${0.18 + rand() * 0.22})`;
    cCtx.beginPath();
    cCtx.arc(x, y, r, 0, Math.PI * 2);
    cCtx.fill();

    const bv = bright ? 205 : 62;
    bCtx.fillStyle = `rgba(${bv},${bv},${bv},0.48)`;
    bCtx.fillRect(x, y, r * 1.4, r * 1.4);
  }

  const map = configureRepeatTexture(new THREE.CanvasTexture(cCanvas), 1.6, 1.6, true, maxAniso);
  const bumpMap = configureRepeatTexture(new THREE.CanvasTexture(bCanvas), 1.6, 1.6, false, maxAniso);
  const roughnessMap = configureRepeatTexture(new THREE.CanvasTexture(rCanvas), 1.6, 1.6, false, maxAniso);

  return { map, bumpMap, roughnessMap };
}

/**
 * Generates high-contrast glossy 2x2 Twill Woven Carbon Fiber PBR textures
 * (albedo, bump, roughness, and subtle weave-crest emissive sheen map)
 * so the woven carbon-fiber pattern visibly gleams under studio lighting from any angle.
 */
export function createCarbonFiberTextures(
  repeatX = 2.4,
  repeatY = 2.4,
  maxAniso = 8
): CarbonFiberTextures {
  const size = 256;
  const cell = 32; // 8x8 cells per tile -> 2 bold, crisp 2x2 twill cycles per UV repeat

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

  // Deep jet-black epoxy matrix grooves between woven tows
  cCtx.fillStyle = '#05070b';
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#181818';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#8c8c8c';
  rCtx.fillRect(0, 0, size, size);
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, size, size);

  const cols = size / cell;
  const rows = size / cell;

  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      // Classic 2x2 diagonal twill weave
      const isWarpOver = (col + row) % 4 < 2;
      const x = col * cell;
      const y = row * cell;
      const pad = 2.2;

      if (isWarpOver) {
        // Horizontal carbon fiber tow catching gleaming top-edge specular light
        const g = cCtx.createLinearGradient(x, y, x + cell, y + cell * 0.35);
        g.addColorStop(0, '#0f141d');
        g.addColorStop(0.22, '#3a4659');
        g.addColorStop(0.45, '#7e8fa6');
        g.addColorStop(0.62, '#4a586d');
        g.addColorStop(1, '#0c1017');
        cCtx.fillStyle = g;
        cCtx.fillRect(x + 1.2, y + pad, cell - 2.4, cell - pad * 2);

        // Crisp metallic leading-edge specular highlight rim
        const topRim = cCtx.createLinearGradient(x, y + pad, x + cell, y + pad);
        topRim.addColorStop(0, 'rgba(148,163,184,0.12)');
        topRim.addColorStop(0.48, 'rgba(226,236,248,0.62)');
        topRim.addColorStop(1, 'rgba(148,163,184,0.08)');
        cCtx.fillStyle = topRim;
        cCtx.fillRect(x + 2, y + pad + 0.8, cell - 4, 3.2);

        // Fine carbon micro-filaments running horizontally
        for (let f = 6; f < cell - pad * 2; f += 4.5) {
          cCtx.fillStyle = f % 9 === 0 ? 'rgba(226,232,240,0.16)' : 'rgba(6,10,16,0.34)';
          cCtx.fillRect(x + 1.5, y + pad + f, cell - 3, 1.3);
        }

        // Pillowed bump height
        const bg = bCtx.createLinearGradient(x, y, x + cell, y);
        bg.addColorStop(0, '#444444');
        bg.addColorStop(0.25, '#c8c8c8');
        bg.addColorStop(0.5, '#ffffff');
        bg.addColorStop(0.75, '#c8c8c8');
        bg.addColorStop(1, '#444444');
        bCtx.fillStyle = bg;
        bCtx.fillRect(x + 1.2, y + pad, cell - 2.4, cell - pad * 2);

        // Ultra-glossy clearcoated warp tow ridge
        rCtx.fillStyle = '#242424';
        rCtx.fillRect(x + 1.2, y + pad, cell - 2.4, cell - pad * 2);

        // Subtle luminous sheen on warp crest so weave always glows softly
        const eg = eCtx.createLinearGradient(x, y, x + cell, y);
        eg.addColorStop(0, '#06080c');
        eg.addColorStop(0.45, '#b8c8dc');
        eg.addColorStop(0.65, '#5a6b82');
        eg.addColorStop(1, '#040609');
        eCtx.fillStyle = eg;
        eCtx.fillRect(x + 2, y + pad + 1, cell - 4, cell - pad * 2 - 2);
      } else {
        // Vertical carbon fiber tow (deeper orthogonal anisotropic sheen)
        const g = cCtx.createLinearGradient(x, y, x + cell * 0.35, y + cell);
        g.addColorStop(0, '#090d14');
        g.addColorStop(0.28, '#232c3b');
        g.addColorStop(0.52, '#435065');
        g.addColorStop(0.78, '#1a222f');
        g.addColorStop(1, '#070a10');
        cCtx.fillStyle = g;
        cCtx.fillRect(x + pad, y + 1.2, cell - pad * 2, cell - 2.4);

        // Subtle left-edge glint on vertical tow
        const leftRim = cCtx.createLinearGradient(x + pad, y, x + pad, y + cell);
        leftRim.addColorStop(0, 'rgba(148,163,184,0.06)');
        leftRim.addColorStop(0.5, 'rgba(186,204,224,0.34)');
        leftRim.addColorStop(1, 'rgba(148,163,184,0.04)');
        cCtx.fillStyle = leftRim;
        cCtx.fillRect(x + pad + 0.8, y + 2, 2.8, cell - 4);

        // Vertical micro-filaments
        for (let f = 6; f < cell - pad * 2; f += 4.5) {
          cCtx.fillStyle = f % 9 === 0 ? 'rgba(203,213,225,0.1)' : 'rgba(4,7,12,0.38)';
          cCtx.fillRect(x + pad + f, y + 1.5, 1.3, cell - 3);
        }

        const bg = bCtx.createLinearGradient(x, y, x, y + cell);
        bg.addColorStop(0, '#3a3a3a');
        bg.addColorStop(0.5, '#d2d2d2');
        bg.addColorStop(1, '#3a3a3a');
        bCtx.fillStyle = bg;
        bCtx.fillRect(x + pad, y + 1.2, cell - pad * 2, cell - 2.4);

        // Slightly more satin vertical tow for authentic woven directional shimmer
        rCtx.fillStyle = '#525252';
        rCtx.fillRect(x + pad, y + 1.2, cell - pad * 2, cell - 2.4);

        // Darker vertical emissive sheen to maximize 2x2 diagonal twill contrast
        const eg = eCtx.createLinearGradient(x, y, x, y + cell);
        eg.addColorStop(0, '#020305');
        eg.addColorStop(0.5, '#3b485c');
        eg.addColorStop(1, '#020305');
        eCtx.fillStyle = eg;
        eCtx.fillRect(x + pad + 1, y + 2, cell - pad * 2 - 2, cell - 4);
      }
    }
  }

  const map = configureRepeatTexture(new THREE.CanvasTexture(colorCanvas), repeatX, repeatY, true, maxAniso);
  const bumpMap = configureRepeatTexture(new THREE.CanvasTexture(bumpCanvas), repeatX, repeatY, false, maxAniso);
  const roughnessMap = configureRepeatTexture(new THREE.CanvasTexture(roughCanvas), repeatX, repeatY, false, maxAniso);
  const emissiveMap = configureRepeatTexture(new THREE.CanvasTexture(emissiveCanvas), repeatX, repeatY, true, maxAniso);

  return { map, bumpMap, roughnessMap, emissiveMap };
}
