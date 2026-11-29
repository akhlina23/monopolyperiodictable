import * as THREE from 'three';

export type PlanetTextureId =
  | 'sun'
  | 'mercury'
  | 'venus'
  | 'earth'
  | 'mars'
  | 'jupiter'
  | 'saturn'
  | 'uranus'
  | 'neptune'
  | 'blue_giant'
  | 'pyros'
  | 'aqualon'
  | 'crystallis'
  | 'vortexia'
  | 'moon'
  | 'rocky'
  | 'gas_giant'
  | 'ringed'
  | 'white_dwarf'
  | 'neutron_star';

function seededRand(seedInit: number): () => number {
  let s = seedInit >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Procedurally generate crisp, zero-404 equirectangular CanvasTexture for Solar System
 * planets, Kepler-Nova fictional exoplanets, stars, and stellar remnants.
 */
export function createCelestialSurfaceTexture(
  texId: PlanetTextureId,
  fallbackHex = '#94A3B8'
): THREE.CanvasTexture {
  const W = 256;
  const H = 128;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  if (texId === 'sun' || texId === 'blue_giant' || texId === 'white_dwarf' || texId === 'neutron_star') {
    const isBlue = texId === 'blue_giant';
    const isWD = texId === 'white_dwarf';
    const isNS = texId === 'neutron_star';
    const base = isNS ? '#E0F2FE' : isWD ? '#F8FAFC' : isBlue ? '#38BDF8' : '#F59E0B';
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, W, H);

    const rand = seededRand(isBlue ? 311 : isNS ? 777 : 109);
    for (let i = 0; i < 180; i++) {
      const x = rand() * W;
      const y = rand() * H;
      const r = 4 + rand() * 14;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      if (isBlue) {
        g.addColorStop(0, 'rgba(224, 242, 254, 0.72)');
        g.addColorStop(1, 'rgba(37, 99, 235, 0)');
      } else if (isNS) {
        g.addColorStop(0, 'rgba(255, 255, 255, 0.9)');
        g.addColorStop(1, 'rgba(56, 189, 248, 0)');
      } else if (isWD) {
        g.addColorStop(0, 'rgba(255, 255, 255, 0.9)');
        g.addColorStop(1, 'rgba(147, 197, 253, 0)');
      } else {
        g.addColorStop(0, rand() > 0.28 ? 'rgba(254, 240, 138, 0.72)' : 'rgba(180, 83, 9, 0.55)');
        g.addColorStop(1, 'rgba(245, 158, 11, 0)');
      }
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (texId === 'earth') {
    // Deep blue oceans
    const ocean = ctx.createLinearGradient(0, 0, 0, H);
    ocean.addColorStop(0, '#0C4A6E');
    ocean.addColorStop(0.5, '#0369A1');
    ocean.addColorStop(1, '#0C4A6E');
    ctx.fillStyle = ocean;
    ctx.fillRect(0, 0, W, H);

    // Continents (green & desert ochre blobs)
    const continents = [
      { x: 48, y: 42, rx: 28, ry: 18, c: '#22C55E' },
      { x: 64, y: 74, rx: 14, ry: 22, c: '#16A34A' },
      { x: 132, y: 44, rx: 32, ry: 16, c: '#15803D' },
      { x: 138, y: 70, rx: 18, ry: 20, c: '#CA8A04' },
      { x: 196, y: 48, rx: 28, ry: 18, c: '#22C55E' },
      { x: 214, y: 86, rx: 14, ry: 10, c: '#D97706' },
    ];
    for (const cont of continents) {
      ctx.fillStyle = cont.c;
      ctx.beginPath();
      ctx.ellipse(cont.x, cont.y, cont.rx, cont.ry, 0.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Polar ice caps
    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(0, 0, W, 11);
    ctx.fillRect(0, H - 11, W, 11);

    // Swirling translucent white cloud wisps
    const rand = seededRand(2025);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.48)';
    for (let i = 0; i < 42; i++) {
      ctx.beginPath();
      ctx.ellipse(rand() * W, 14 + rand() * (H - 28), 8 + rand() * 22, 2 + rand() * 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (texId === 'mars') {
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, '#9A3412');
    grad.addColorStop(0.5, '#DC2626');
    grad.addColorStop(1, '#7C2D12');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    const rand = seededRand(404);
    for (let i = 0; i < 65; i++) {
      ctx.fillStyle = rand() > 0.5 ? 'rgba(124, 45, 18, 0.42)' : 'rgba(251, 146, 60, 0.32)';
      ctx.beginPath();
      ctx.ellipse(rand() * W, 12 + rand() * (H - 24), 6 + rand() * 18, 4 + rand() * 9, rand(), 0, Math.PI * 2);
      ctx.fill();
    }
    // Crisp white polar ice caps
    ctx.fillStyle = '#F1F5F9';
    ctx.fillRect(0, 0, W, 8);
    ctx.fillRect(0, H - 7, W, 7);
  } else if (texId === 'jupiter') {
    const bands = [
      '#A16207', '#FDE68A', '#B45309', '#FEF3C7', '#9A3412',
      '#FED7AA', '#C2410C', '#FDE68A', '#92400E', '#FDBA74',
    ];
    const bandH = H / bands.length;
    bands.forEach((col, i) => {
      ctx.fillStyle = col;
      ctx.fillRect(0, i * bandH, W, bandH + 1);
    });
    // Subtle zonal turbulence waves
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.lineWidth = 2;
    for (let b = 1; b < bands.length; b++) {
      ctx.beginPath();
      for (let x = 0; x <= W; x += 8) {
        const y = b * bandH + Math.sin((x / W) * Math.PI * 8 + b) * 2.2;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    // Great Red Spot
    ctx.fillStyle = '#DC2626';
    ctx.beginPath();
    ctx.ellipse(W * 0.62, H * 0.64, 20, 11, -0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#FED7AA';
    ctx.lineWidth = 2;
    ctx.stroke();
  } else if (texId === 'saturn') {
    const bands = ['#D6B57C', '#F3E3B8', '#C69D59', '#FDE68A', '#B88E4A', '#EFE0B9', '#C9A25E'];
    const bandH = H / bands.length;
    bands.forEach((col, i) => {
      ctx.fillStyle = col;
      ctx.fillRect(0, i * bandH, W, bandH + 1);
    });
  } else if (texId === 'venus') {
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, '#D97706');
    grad.addColorStop(0.5, '#FCD34D');
    grad.addColorStop(1, '#B45309');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(254, 243, 199, 0.35)';
    for (let y = 10; y < H; y += 16) {
      ctx.fillRect(0, y, W, 6);
    }
  } else if (texId === 'mercury' || texId === 'moon' || texId === 'rocky') {
    ctx.fillStyle = texId === 'mercury' ? '#94A3B8' : texId === 'moon' ? '#CBD5E1' : fallbackHex;
    ctx.fillRect(0, 0, W, H);
    const rand = seededRand(texId === 'mercury' ? 88 : 99);
    for (let i = 0; i < 85; i++) {
      const x = rand() * W;
      const y = rand() * H;
      const r = 2 + rand() * 8;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.3)';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(241, 245, 249, 0.22)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  } else if (texId === 'uranus') {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#67E8F9');
    g.addColorStop(0.5, '#22D3EE');
    g.addColorStop(1, '#0891B2');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  } else if (texId === 'neptune') {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#1D4ED8');
    g.addColorStop(0.5, '#2563EB');
    g.addColorStop(1, '#1E3A8A');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(147, 197, 253, 0.32)';
    ctx.fillRect(0, H * 0.35, W, 8);
    ctx.fillStyle = '#172554';
    ctx.beginPath();
    ctx.ellipse(W * 0.4, H * 0.58, 16, 9, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (texId === 'pyros') {
    // Magma-cracked obsidian volcanic exoplanet
    ctx.fillStyle = '#1C1917';
    ctx.fillRect(0, 0, W, H);
    const rand = seededRand(666);
    for (let i = 0; i < 34; i++) {
      ctx.strokeStyle = rand() > 0.4 ? '#F97316' : '#EF4444';
      ctx.lineWidth = 1.6 + rand() * 2.2;
      ctx.beginPath();
      let x = rand() * W;
      let y = rand() * H;
      ctx.moveTo(x, y);
      for (let s = 0; s < 5; s++) {
        x += (rand() - 0.5) * 44;
        y += (rand() - 0.5) * 28;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(254, 240, 138, 0.72)';
    for (let i = 0; i < 16; i++) {
      ctx.beginPath();
      ctx.arc(rand() * W, rand() * H, 2 + rand() * 3, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (texId === 'aqualon') {
    // Bioluminescent ocean exoplanet
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#082F49');
    g.addColorStop(0.5, '#0E7490');
    g.addColorStop(1, '#082F49');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    const rand = seededRand(7771);
    for (let i = 0; i < 36; i++) {
      const x = rand() * W;
      const y = 12 + rand() * (H - 24);
      const r = 6 + rand() * 14;
      const rg = ctx.createRadialGradient(x, y, 0, x, y, r);
      rg.addColorStop(0, 'rgba(45, 212, 191, 0.85)');
      rg.addColorStop(0.5, 'rgba(56, 189, 248, 0.35)');
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (texId === 'crystallis') {
    // Purple-teal crystalline ice giant
    const bands = ['#4C1D95', '#0D9488', '#7C3AED', '#2DD4BF', '#5B21B6', '#14B8A6', '#4C1D95'];
    const bh = H / bands.length;
    bands.forEach((c, i) => {
      ctx.fillStyle = c;
      ctx.fillRect(0, i * bh, W, bh + 1);
    });
    ctx.fillStyle = 'rgba(240, 253, 250, 0.25)';
    for (let x = 0; x < W; x += 24) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 12, H * 0.5);
      ctx.lineTo(x, H);
      ctx.closePath();
      ctx.fill();
    }
  } else if (texId === 'vortexia') {
    // Emerald swirling gas giant
    const bands = ['#064E3B', '#10B981', '#047857', '#34D399', '#065F46', '#6EE7B7', '#064E3B'];
    const bh = H / bands.length;
    bands.forEach((c, i) => {
      ctx.fillStyle = c;
      ctx.fillRect(0, i * bh, W, bh + 1);
    });
    // Twin emerald vortex storms
    ctx.fillStyle = '#A7F3D0';
    ctx.beginPath();
    ctx.ellipse(W * 0.35, H * 0.44, 16, 8, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#022C22';
    ctx.beginPath();
    ctx.ellipse(W * 0.72, H * 0.62, 13, 7, -0.15, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Generic banded gas giant / ringed planet
    ctx.fillStyle = fallbackHex;
    ctx.fillRect(0, 0, W, H);
    for (let y = 0; y < H; y += 10) {
      ctx.fillStyle = y % 20 === 0 ? 'rgba(255,255,255,0.22)' : 'rgba(15,23,42,0.22)';
      ctx.fillRect(0, y, W, 5);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

/**
 * Multi-band translucent planetary ring texture (Saturn golden rings or Crystallis purple-teal rings).
 */
export function createPlanetaryRingTexture(style: 'saturn' | 'crystallis' | 'default'): THREE.CanvasTexture {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d')!;
  const cx = S / 2;
  const cy = S / 2;

  const grad = ctx.createRadialGradient(cx, cy, S * 0.24, cx, cy, S * 0.49);
  if (style === 'saturn') {
    grad.addColorStop(0.0, 'rgba(0,0,0,0)');
    grad.addColorStop(0.12, 'rgba(214, 181, 124, 0.35)');
    grad.addColorStop(0.28, 'rgba(253, 230, 138, 0.85)');
    grad.addColorStop(0.46, 'rgba(234, 179, 8, 0.62)');
    grad.addColorStop(0.54, 'rgba(15, 23, 42, 0.08)'); // Cassini division
    grad.addColorStop(0.62, 'rgba(254, 243, 199, 0.78)');
    grad.addColorStop(0.84, 'rgba(217, 119, 6, 0.42)');
    grad.addColorStop(1.0, 'rgba(0,0,0,0)');
  } else if (style === 'crystallis') {
    grad.addColorStop(0.0, 'rgba(0,0,0,0)');
    grad.addColorStop(0.16, 'rgba(45, 212, 191, 0.78)');
    grad.addColorStop(0.44, 'rgba(168, 85, 247, 0.68)');
    grad.addColorStop(0.55, 'rgba(15, 23, 42, 0.08)');
    grad.addColorStop(0.68, 'rgba(94, 234, 212, 0.82)');
    grad.addColorStop(1.0, 'rgba(0,0,0,0)');
  } else {
    grad.addColorStop(0.0, 'rgba(0,0,0,0)');
    grad.addColorStop(0.2, 'rgba(253, 230, 138, 0.72)');
    grad.addColorStop(0.6, 'rgba(245, 158, 11, 0.45)');
    grad.addColorStop(1.0, 'rgba(0,0,0,0)');
  }

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, S * 0.49, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
