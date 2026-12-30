import * as THREE from 'three';

export type RgbThemeId = 'rainbow' | 'crimson' | 'cyan' | 'magenta' | 'amber' | 'off';

export const RGB_THEME_OPTIONS: Array<{
  id: RgbThemeId;
  label: string;
  swatchHex: string;
  baseColorHex: number;
}> = [
  { id: 'crimson', label: 'Crimson RGB', swatchHex: '#FF1E56', baseColorHex: 0xff1e56 },
  { id: 'rainbow', label: 'Rainbow Wave', swatchHex: '#38BDF8', baseColorHex: 0x38bdf8 },
  { id: 'cyan', label: 'Cyber Cyan', swatchHex: '#06B6D4', baseColorHex: 0x06b6d4 },
  { id: 'magenta', label: 'AI Magenta', swatchHex: '#EC4899', baseColorHex: 0xec4899 },
  { id: 'amber', label: 'Gold Ring', swatchHex: '#F59E0B', baseColorHex: 0xf59e0b },
  { id: 'off', label: 'RGB Off', swatchHex: '#475569', baseColorHex: 0x1e293b },
];

export interface CoolingTextureBundle {
  pcbMap: THREE.CanvasTexture;
  ventMap: THREE.CanvasTexture;
  brushedMetalMap: THREE.CanvasTexture;
  smokePuffMap: THREE.CanvasTexture;
  contactShadowMap: THREE.CanvasTexture;
  lcdDisplayMap: THREE.CanvasTexture;
  dispose: () => void;
}

export function createCoolingTextureBundle(maxAnisotropy: number): CoolingTextureBundle {
  // 1. Detailed Dark Motherboard / GPU PCB Texture with copper/gold traces & SMD pads
  const pcbCanvas = document.createElement('canvas');
  pcbCanvas.width = 512;
  pcbCanvas.height = 512;
  const pCtx = pcbCanvas.getContext('2d')!;
  pCtx.fillStyle = '#0B1220';
  pCtx.fillRect(0, 0, 512, 512);

  // Subtle matte fiberglass weave
  pCtx.strokeStyle = 'rgba(30, 41, 59, 0.55)';
  pCtx.lineWidth = 1;
  for (let i = 0; i < 512; i += 8) {
    pCtx.beginPath();
    pCtx.moveTo(i, 0);
    pCtx.lineTo(i, 512);
    pCtx.stroke();
    pCtx.beginPath();
    pCtx.moveTo(0, i);
    pCtx.lineTo(512, i);
    pCtx.stroke();
  }

  // Orthogonal & 45-degree circuit traces
  pCtx.strokeStyle = 'rgba(56, 189, 248, 0.24)';
  pCtx.lineWidth = 2;
  for (let t = 0; t < 44; t++) {
    const sx = ((t * 73) % 480) + 16;
    const sy = ((t * 119) % 480) + 16;
    const len = 40 + ((t * 37) % 140);
    pCtx.beginPath();
    pCtx.moveTo(sx, sy);
    pCtx.lineTo(sx + len * 0.6, sy);
    pCtx.lineTo(sx + len, sy + (t % 2 === 0 ? 36 : -36));
    pCtx.stroke();

    // Gold via pads
    pCtx.fillStyle = '#D97706';
    pCtx.beginPath();
    pCtx.arc(sx, sy, 3, 0, Math.PI * 2);
    pCtx.fill();
  }

  // Silver SMD solder pads & micro capacitors
  for (let c = 0; c < 90; c++) {
    const cx = ((c * 59) % 490) + 10;
    const cy = ((c * 97) % 490) + 10;
    pCtx.fillStyle = c % 4 === 0 ? '#CBD5E1' : '#334155';
    pCtx.fillRect(cx, cy, 6, 3);
  }

  const pcbMap = new THREE.CanvasTexture(pcbCanvas);
  pcbMap.colorSpace = THREE.SRGBColorSpace;
  pcbMap.anisotropy = maxAnisotropy;
  pcbMap.wrapS = THREE.RepeatWrapping;
  pcbMap.wrapT = THREE.RepeatWrapping;

  // 2. Perforated Chassis Airflow Mesh / Server Raised Floor Vent Texture
  const ventCanvas = document.createElement('canvas');
  ventCanvas.width = 256;
  ventCanvas.height = 256;
  const vCtx = ventCanvas.getContext('2d')!;
  vCtx.fillStyle = '#E2E8F0';
  vCtx.fillRect(0, 0, 256, 256);
  vCtx.fillStyle = '#0F172A';
  for (let y = 8; y < 256; y += 16) {
    for (let x = 8; x < 256; x += 16) {
      vCtx.beginPath();
      vCtx.arc(x + ((y / 16) % 2) * 8, y, 4.5, 0, Math.PI * 2);
      vCtx.fill();
    }
  }
  const ventMap = new THREE.CanvasTexture(ventCanvas);
  ventMap.colorSpace = THREE.SRGBColorSpace;
  ventMap.anisotropy = maxAnisotropy;
  ventMap.wrapS = THREE.RepeatWrapping;
  ventMap.wrapT = THREE.RepeatWrapping;
  ventMap.repeat.set(3, 3);

  // 3. Brushed Aluminum / Satin Metal Roughness-like Streak Albedo
  const metalCanvas = document.createElement('canvas');
  metalCanvas.width = 256;
  metalCanvas.height = 256;
  const mCtx = metalCanvas.getContext('2d')!;
  mCtx.fillStyle = '#CBD5E1';
  mCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 2) {
    const lum = 190 + Math.round(Math.sin(y * 1.7) * 18 + Math.cos(y * 0.43) * 14);
    mCtx.fillStyle = `rgb(${lum},${lum + 4},${lum + 10})`;
    mCtx.fillRect(0, y, 256, 1.5);
  }
  const brushedMetalMap = new THREE.CanvasTexture(metalCanvas);
  brushedMetalMap.colorSpace = THREE.SRGBColorSpace;
  brushedMetalMap.anisotropy = maxAnisotropy;
  brushedMetalMap.wrapS = THREE.RepeatWrapping;
  brushedMetalMap.wrapT = THREE.RepeatWrapping;

  // 4. Soft Volumetric Smoke / Steam Puff Sprite Texture
  const smokeCanvas = document.createElement('canvas');
  smokeCanvas.width = 128;
  smokeCanvas.height = 128;
  const sCtx = smokeCanvas.getContext('2d')!;
  const sGrad = sCtx.createRadialGradient(64, 64, 6, 64, 64, 60);
  sGrad.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
  sGrad.addColorStop(0.42, 'rgba(226, 232, 240, 0.56)');
  sGrad.addColorStop(0.76, 'rgba(148, 163, 184, 0.18)');
  sGrad.addColorStop(1, 'rgba(15, 23, 42, 0)');
  sCtx.fillStyle = sGrad;
  sCtx.fillRect(0, 0, 128, 128);
  const smokePuffMap = new THREE.CanvasTexture(smokeCanvas);
  smokePuffMap.colorSpace = THREE.SRGBColorSpace;

  // 5. Soft Ground Contact Shadow Texture
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 256;
  shadowCanvas.height = 256;
  const shCtx = shadowCanvas.getContext('2d')!;
  const shGrad = shCtx.createRadialGradient(128, 128, 16, 128, 128, 122);
  shGrad.addColorStop(0, 'rgba(2, 6, 23, 0.65)');
  shGrad.addColorStop(0.55, 'rgba(2, 6, 23, 0.28)');
  shGrad.addColorStop(1, 'rgba(2, 6, 23, 0)');
  shCtx.fillStyle = shGrad;
  shCtx.fillRect(0, 0, 256, 256);
  const contactShadowMap = new THREE.CanvasTexture(shadowCanvas);
  contactShadowMap.colorSpace = THREE.SRGBColorSpace;

  // 6. AIO CPU Block / PSU OLED Telemetry Screen Texture
  const lcdCanvas = document.createElement('canvas');
  lcdCanvas.width = 256;
  lcdCanvas.height = 128;
  const lCtx = lcdCanvas.getContext('2d')!;
  lCtx.fillStyle = '#090E1A';
  lCtx.fillRect(0, 0, 256, 128);
  lCtx.strokeStyle = '#38BDF8';
  lCtx.lineWidth = 4;
  lCtx.strokeRect(6, 6, 244, 116);
  lCtx.fillStyle = '#38BDF8';
  lCtx.font = 'bold 20px ui-monospace, monospace';
  lCtx.fillText('NEXUS THERMAL', 22, 42);
  lCtx.fillStyle = '#F8FAFC';
  lCtx.font = 'bold 34px ui-monospace, monospace';
  lCtx.fillText('SYNC ACTIVE', 20, 88);
  lCtx.fillStyle = '#34D399';
  lCtx.fillRect(22, 100, 180, 6);
  const lcdDisplayMap = new THREE.CanvasTexture(lcdCanvas);
  lcdDisplayMap.colorSpace = THREE.SRGBColorSpace;
  lcdDisplayMap.anisotropy = maxAnisotropy;

  return {
    pcbMap,
    ventMap,
    brushedMetalMap,
    smokePuffMap,
    contactShadowMap,
    lcdDisplayMap,
    dispose: () => {
      pcbMap.dispose();
      ventMap.dispose();
      brushedMetalMap.dispose();
      smokePuffMap.dispose();
      contactShadowMap.dispose();
      lcdDisplayMap.dispose();
    },
  };
}

export interface CoolingMaterialPalette {
  whiteCaseSatin: THREE.MeshPhysicalMaterial;
  whiteCaseTrim: THREE.MeshStandardMaterial;
  darkChassisSteel: THREE.MeshStandardMaterial;
  brushedAluminum: THREE.MeshStandardMaterial;
  gunmetalShroud: THREE.MeshStandardMaterial;
  polishedCopper: THREE.MeshStandardMaterial;
  chromeFitting: THREE.MeshStandardMaterial;
  pcbBoard: THREE.MeshStandardMaterial;
  rubberBlack: THREE.MeshStandardMaterial;
  perforatedMesh: THREE.MeshStandardMaterial;
  temperedGlass: THREE.MeshPhysicalMaterial;
  lcdScreen: THREE.MeshStandardMaterial;
  rgbAccent: THREE.MeshStandardMaterial;
  rgbSecondary: THREE.MeshStandardMaterial;
  chipDieHeat: THREE.MeshStandardMaterial;
  intakeArrowMat: THREE.MeshStandardMaterial;
  exhaustArrowMat: THREE.MeshStandardMaterial;
  coolantColdMat: THREE.MeshPhysicalMaterial;
  coolantHotMat: THREE.MeshPhysicalMaterial;
  dispose: () => void;
}

export function createCoolingMaterialPalette(
  textures: CoolingTextureBundle,
  isSoftwareGl: boolean
): CoolingMaterialPalette {
  // High-end White Satin Powder-Coated Case (Default for PC & AI Server Node)
  const whiteCaseSatin = new THREE.MeshPhysicalMaterial({
    color: 0xf1f5f9,
    roughness: 0.32,
    metalness: 0.1,
    clearcoat: 0.35,
    clearcoatRoughness: 0.25,
  });

  const whiteCaseTrim = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.42,
    metalness: 0.16,
  });

  const darkChassisSteel = new THREE.MeshStandardMaterial({
    color: 0x111827,
    roughness: 0.48,
    metalness: 0.55,
  });

  const brushedAluminum = new THREE.MeshStandardMaterial({
    color: 0xdbe3ee,
    map: textures.brushedMetalMap,
    roughness: 0.22,
    metalness: 0.9,
  });

  const gunmetalShroud = new THREE.MeshStandardMaterial({
    color: 0x262f3f,
    map: textures.brushedMetalMap,
    roughness: 0.28,
    metalness: 0.82,
  });

  const polishedCopper = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    roughness: 0.16,
    metalness: 0.94,
  });

  const chromeFitting = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.1,
    metalness: 0.98,
  });

  const pcbBoard = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.pcbMap,
    roughness: 0.68,
    metalness: 0.14,
  });

  const rubberBlack = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.82,
    metalness: 0.06,
  });

  const perforatedMesh = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    map: textures.ventMap,
    roughness: 0.45,
    metalness: 0.35,
  });

  // Reflective Panoramic Tempered Glass (depthWrite: false to avoid interior flicker)
  const temperedGlass = new THREE.MeshPhysicalMaterial({
    color: 0xe0f2fe,
    roughness: 0.06,
    metalness: 0.05,
    transmission: isSoftwareGl ? 0 : 0.78,
    transparent: true,
    opacity: isSoftwareGl ? 0.24 : 0.32,
    ior: 1.52,
    thickness: 0.2,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    depthWrite: false,
    side: THREE.FrontSide,
  });

  const lcdScreen = new THREE.MeshStandardMaterial({
    map: textures.lcdDisplayMap,
    emissive: new THREE.Color(0x38bdf8),
    emissiveMap: textures.lcdDisplayMap,
    emissiveIntensity: 0.65,
    roughness: 0.12,
    metalness: 0.2,
  });

  // Dynamic RGB Materials (updated live in render loop)
  const rgbAccent = new THREE.MeshStandardMaterial({
    color: 0xff1e56,
    emissive: new THREE.Color(0xff1e56),
    emissiveIntensity: 2.2,
    roughness: 0.2,
    metalness: 0.1,
  });

  const rgbSecondary = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: new THREE.Color(0x38bdf8),
    emissiveIntensity: 1.85,
    roughness: 0.22,
    metalness: 0.1,
  });

  const chipDieHeat = new THREE.MeshStandardMaterial({
    color: 0x0ea5e9,
    emissive: new THREE.Color(0x0ea5e9),
    emissiveIntensity: 0.8,
    roughness: 0.24,
    metalness: 0.55,
  });

  const intakeArrowMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: new THREE.Color(0x0ea5e9),
    emissiveIntensity: 1.25,
    roughness: 0.25,
    metalness: 0.1,
    transparent: true,
    opacity: 0.88,
  });

  const exhaustArrowMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    emissive: new THREE.Color(0xef4444),
    emissiveIntensity: 1.3,
    roughness: 0.25,
    metalness: 0.1,
    transparent: true,
    opacity: 0.9,
  });

  const coolantColdMat = new THREE.MeshPhysicalMaterial({
    color: 0x38bdf8,
    emissive: new THREE.Color(0x0284c7),
    emissiveIntensity: 0.55,
    roughness: 0.14,
    metalness: 0.08,
    clearcoat: 0.9,
  });

  const coolantHotMat = new THREE.MeshPhysicalMaterial({
    color: 0xfb7185,
    emissive: new THREE.Color(0xf43f5e),
    emissiveIntensity: 0.65,
    roughness: 0.14,
    metalness: 0.08,
    clearcoat: 0.9,
  });

  const all = [
    whiteCaseSatin,
    whiteCaseTrim,
    darkChassisSteel,
    brushedAluminum,
    gunmetalShroud,
    polishedCopper,
    chromeFitting,
    pcbBoard,
    rubberBlack,
    perforatedMesh,
    temperedGlass,
    lcdScreen,
    rgbAccent,
    rgbSecondary,
    chipDieHeat,
    intakeArrowMat,
    exhaustArrowMat,
    coolantColdMat,
    coolantHotMat,
  ];

  return {
    whiteCaseSatin,
    whiteCaseTrim,
    darkChassisSteel,
    brushedAluminum,
    gunmetalShroud,
    polishedCopper,
    chromeFitting,
    pcbBoard,
    rubberBlack,
    perforatedMesh,
    temperedGlass,
    lcdScreen,
    rgbAccent,
    rgbSecondary,
    chipDieHeat,
    intakeArrowMat,
    exhaustArrowMat,
    coolantColdMat,
    coolantHotMat,
    dispose: () => {
      all.forEach((m) => m.dispose());
    },
  };
}
