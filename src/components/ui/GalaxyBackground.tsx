import React, { useEffect, useRef } from 'react';

export interface FluidTriBandPaletteInput {
  primary: string;
  depth: string;
  highlight: string;
}

export interface GalaxyBackgroundProps {
  /** 'contained' fills its positioned parent; 'fixed' covers the full viewport */
  positioning?: 'contained' | 'fixed';
  /** Subtle intensity preset: 'observatory' keeps tables/text ultra-crisp */
  intensity?: 'observatory' | 'vivid';
  /** Active element/flask accent hex smoothly blended into the cosmic fluid dye palette */
  accentHex?: string;
  /** Optional explicit 3-band palette (primary, depth, highlight) with smooth RGB lerping */
  paletteColors?: FluidTriBandPaletteInput;
  /** Automatically dims fluid and lowers background FPS (~20 FPS) when heavy 3D WebGL scenes are active */
  gpuGuardActive?: boolean;
  className?: string;
}

export interface GalaxyFluidPulseDetail {
  clientX: number;
  clientY: number;
  hexColor: string;
}

export const GALAXY_FLUID_PULSE_EVENT = 'ptm:galaxy-fluid-pulse';

/**
 * Triggers an immediate vibrant fluid splat at the specified viewport coordinates
 * using the active Erlenmeyer flask reagent hex color.
 */
export function triggerGalaxyFluidPulse(detail: GalaxyFluidPulseDetail): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent<GalaxyFluidPulseDetail>(GALAXY_FLUID_PULSE_EVENT, { detail }));
}

interface StarNode {
  x: number;
  y: number;
  depth: number;
  radius: number;
  baseAlpha: number;
  twinkleSpeed: number;
  twinklePhase: number;
  driftX: number;
  driftY: number;
  rgb: [number, number, number];
}

// High-saturation Purple Galaxy, Deep Cosmic Dark Blue, and Neon Electric Blue dye palettes
const PURPLE_GALAXY_PALETTE: [number, number, number][] = [
  [0.486, 0.227, 0.929], // #7C3AED Cosmic Violet
  [0.659, 0.333, 0.969], // #A855F7 Purple Galaxy
  [0.753, 0.149, 0.827], // #C026D3 Magenta-Violet Highlight
];

const DEEP_COSMIC_BLUE_PALETTE: [number, number, number][] = [
  [0.114, 0.306, 0.847], // #1D4ED8 Deep Cosmic Cobalt
  [0.192, 0.18, 0.506], // #312E81 Rich Cosmic Indigo
  [0.095, 0.19, 0.58], // Deep Midnight Royal Blue
];

const NEON_ELECTRIC_BLUE_PALETTE: [number, number, number][] = [
  [0.0, 0.824, 1.0], // #00D2FF Neon Electric Cyan
  [0.145, 0.388, 0.922], // #2563EB Electric Royal Blue
  [0.22, 0.741, 0.973], // #38BDF8 Glowing Neon Sky Filament
];

export interface SyncedFluidPalette {
  primaryBand: [number, number, number][];
  cosmicDepthBand: [number, number, number][];
  highlightBand: [number, number, number][];
  all: [number, number, number][];
}

export function hexToNormalizedRgb(hex?: string): [number, number, number] | null {
  if (!hex || typeof hex !== 'string') return null;
  const clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return null;
    return [r / 255, g / 255, b / 255];
  }
  if (clean.length >= 6) {
    const num = parseInt(clean.slice(0, 6), 16);
    if (Number.isNaN(num)) return null;
    return [((num >> 16) & 255) / 255, ((num >> 8) & 255) / 255, (num & 255) / 255];
  }
  return null;
}

function blendRgb(
  a: [number, number, number],
  b: [number, number, number],
  t: number
): [number, number, number] {
  const k = Math.max(0, Math.min(1, t));
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
}

/**
 * Builds a high-contrast cosmic fluid dye palette blending the active element's color
 * with deep cosmic blue/indigo (#1D4ED8 / #312E81) so foreground atoms & text stay sharp.
 */
export function buildSyncedFluidPalette(accentHex?: string): SyncedFluidPalette {
  const accent = hexToNormalizedRgb(accentHex);
  if (!accent) {
    return {
      primaryBand: PURPLE_GALAXY_PALETTE,
      cosmicDepthBand: DEEP_COSMIC_BLUE_PALETTE,
      highlightBand: NEON_ELECTRIC_BLUE_PALETTE,
      all: [
        ...PURPLE_GALAXY_PALETTE,
        ...DEEP_COSMIC_BLUE_PALETTE,
        ...NEON_ELECTRIC_BLUE_PALETTE,
      ],
    };
  }

  const deepIndigo: [number, number, number] = [0.192, 0.18, 0.506]; // #312E81
  const cosmicCobalt: [number, number, number] = [0.114, 0.306, 0.847]; // #1D4ED8
  const neonCyan: [number, number, number] = [0.0, 0.824, 1.0]; // #00D2FF

  const primaryBand: [number, number, number][] = [
    accent,
    blendRgb(accent, [1, 1, 1], 0.2),
    blendRgb(accent, deepIndigo, 0.28),
  ];

  const cosmicDepthBand: [number, number, number][] = [
    cosmicCobalt,
    deepIndigo,
    blendRgb(accent, cosmicCobalt, 0.55),
  ];

  const highlightBand: [number, number, number][] = [
    blendRgb(accent, neonCyan, 0.35),
    accent,
    blendRgb(accent, [0.22, 0.741, 0.973], 0.45),
  ];

  return {
    primaryBand,
    cosmicDepthBand,
    highlightBand,
    all: [...primaryBand, ...primaryBand, ...cosmicDepthBand, ...highlightBand],
  };
}

function buildTriBandFluidPalette(colors: FluidTriBandPaletteInput): SyncedFluidPalette {
  const primary = hexToNormalizedRgb(colors.primary) ?? [0.486, 0.227, 0.929];
  const depth = hexToNormalizedRgb(colors.depth) ?? [0.192, 0.18, 0.506];
  const highlight = hexToNormalizedRgb(colors.highlight) ?? [0.0, 0.824, 1.0];

  const primaryBand: [number, number, number][] = [
    primary,
    blendRgb(primary, highlight, 0.24),
    blendRgb(primary, depth, 0.28),
  ];

  const cosmicDepthBand: [number, number, number][] = [
    depth,
    blendRgb(depth, [0.04, 0.07, 0.2], 0.28),
    blendRgb(depth, primary, 0.32),
  ];

  const highlightBand: [number, number, number][] = [
    highlight,
    blendRgb(highlight, [1, 1, 1], 0.18),
    blendRgb(highlight, primary, 0.34),
  ];

  return {
    primaryBand,
    cosmicDepthBand,
    highlightBand,
    all: [...primaryBand, ...primaryBand, ...cosmicDepthBand, ...highlightBand],
  };
}

function cloneSyncedPalette(src: SyncedFluidPalette): SyncedFluidPalette {
  const primaryBand = src.primaryBand.map((c) => [c[0], c[1], c[2]] as [number, number, number]);
  const cosmicDepthBand = src.cosmicDepthBand.map((c) => [c[0], c[1], c[2]] as [number, number, number]);
  const highlightBand = src.highlightBand.map((c) => [c[0], c[1], c[2]] as [number, number, number]);
  return {
    primaryBand,
    cosmicDepthBand,
    highlightBand,
    all: [...primaryBand, ...primaryBand, ...cosmicDepthBand, ...highlightBand],
  };
}

function lerpBandInPlace(
  curr: [number, number, number][],
  target: [number, number, number][],
  alpha: number
): void {
  const len = Math.min(curr.length, target.length);
  for (let i = 0; i < len; i++) {
    curr[i][0] += (target[i][0] - curr[i][0]) * alpha;
    curr[i][1] += (target[i][1] - curr[i][1]) * alpha;
    curr[i][2] += (target[i][2] - curr[i][2]) * alpha;
  }
}

function lerpSyncedPaletteInPlace(
  curr: SyncedFluidPalette,
  target: SyncedFluidPalette,
  alpha: number
): void {
  lerpBandInPlace(curr.primaryBand, target.primaryBand, alpha);
  lerpBandInPlace(curr.cosmicDepthBand, target.cosmicDepthBand, alpha);
  lerpBandInPlace(curr.highlightBand, target.highlightBand, alpha);
}

function createSeededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildStars(count: number): StarNode[] {
  const rand = createSeededRandom(20261127);
  const palette: [number, number, number][] = [
    [244, 241, 234],
    [244, 241, 234],
    [165, 243, 252],
    [147, 197, 253],
    [233, 213, 255],
  ];
  const stars: StarNode[] = [];
  for (let i = 0; i < count; i++) {
    const depth = 0.24 + Math.pow(rand(), 1.65) * 0.76;
    stars.push({
      x: rand(),
      y: rand(),
      depth,
      radius: 0.45 + depth * 1.15,
      baseAlpha: 0.25 + depth * 0.62,
      twinkleSpeed: 0.65 + rand() * 1.6,
      twinklePhase: rand() * Math.PI * 2,
      driftX: (rand() - 0.5) * 0.0038 * depth,
      driftY: (rand() - 0.5) * 0.0022 * depth,
      rgb: palette[Math.floor(rand() * palette.length)],
    });
  }
  return stars;
}

/* -------------------------------------------------------------------------- */
/* WebGL Navier-Stokes Fluid Simulation Shaders                               */
/* -------------------------------------------------------------------------- */

const BASE_VERTEX_SHADER = `
  precision highp float;
  attribute vec2 aPosition;
  varying vec2 vUv;
  varying vec2 vL;
  varying vec2 vR;
  varying vec2 vT;
  varying vec2 vB;
  uniform vec2 texelSize;
  void main () {
    vUv = aPosition * 0.5 + 0.5;
    vL = vUv - vec2(texelSize.x, 0.0);
    vR = vUv + vec2(texelSize.x, 0.0);
    vT = vUv + vec2(0.0, texelSize.y);
    vB = vUv - vec2(0.0, texelSize.y);
    gl_Position = vec4(aPosition, 0.0, 1.0);
  }
`;

const SPLAT_SHADER = `
  precision highp float;
  precision highp sampler2D;
  varying vec2 vUv;
  uniform sampler2D uTarget;
  uniform float aspectRatio;
  uniform vec3 color;
  uniform vec2 point;
  uniform float radius;
  void main () {
    vec2 p = vUv - point.xy;
    p.x *= aspectRatio;
    vec3 splat = exp(-dot(p, p) / radius) * color;
    vec3 base = texture2D(uTarget, vUv).xyz;
    gl_FragColor = vec4(base + splat, 1.0);
  }
`;

const ADVECTION_SHADER = `
  precision highp float;
  precision highp sampler2D;
  varying vec2 vUv;
  uniform sampler2D uVelocity;
  uniform sampler2D uSource;
  uniform vec2 texelSize;
  uniform float dt;
  uniform float dissipation;
  void main () {
    vec2 coord = vUv - dt * texture2D(uVelocity, vUv).xy * texelSize;
    vec4 result = texture2D(uSource, coord);
    float decay = 1.0 + dissipation * dt;
    gl_FragColor = result / decay;
  }
`;

const DIVERGENCE_SHADER = `
  precision mediump float;
  precision mediump sampler2D;
  varying vec2 vUv;
  varying vec2 vL;
  varying vec2 vR;
  varying vec2 vT;
  varying vec2 vB;
  uniform sampler2D uVelocity;
  void main () {
    float L = texture2D(uVelocity, vL).x;
    float R = texture2D(uVelocity, vR).x;
    float T = texture2D(uVelocity, vT).y;
    float B = texture2D(uVelocity, vB).y;
    vec2 C = texture2D(uVelocity, vUv).xy;
    if (vL.x < 0.0) { L = -C.x; }
    if (vR.x > 1.0) { R = -C.x; }
    if (vT.y > 1.0) { T = -C.y; }
    if (vB.y < 0.0) { B = -C.y; }
    float div = 0.5 * (R - L + T - B);
    gl_FragColor = vec4(div, 0.0, 0.0, 1.0);
  }
`;

const CURL_SHADER = `
  precision mediump float;
  precision mediump sampler2D;
  varying vec2 vUv;
  varying vec2 vL;
  varying vec2 vR;
  varying vec2 vT;
  varying vec2 vB;
  uniform sampler2D uVelocity;
  void main () {
    float L = texture2D(uVelocity, vL).y;
    float R = texture2D(uVelocity, vR).y;
    float T = texture2D(uVelocity, vT).x;
    float B = texture2D(uVelocity, vB).x;
    float vorticity = R - L - T + B;
    gl_FragColor = vec4(0.5 * vorticity, 0.0, 0.0, 1.0);
  }
`;

const VORTICITY_SHADER = `
  precision highp float;
  precision highp sampler2D;
  varying vec2 vUv;
  varying vec2 vL;
  varying vec2 vR;
  varying vec2 vT;
  varying vec2 vB;
  uniform sampler2D uVelocity;
  uniform sampler2D uCurl;
  uniform float curl;
  uniform float dt;
  void main () {
    float L = texture2D(uCurl, vL).x;
    float R = texture2D(uCurl, vR).x;
    float T = texture2D(uCurl, vT).x;
    float B = texture2D(uCurl, vB).x;
    float C = texture2D(uCurl, vUv).x;
    vec2 force = 0.5 * vec2(abs(T) - abs(B), abs(R) - abs(L));
    force /= length(force) + 0.0001;
    force *= curl * C;
    force.y *= -1.0;
    vec2 vel = texture2D(uVelocity, vUv).xy;
    vel += force * dt;
    vel = clamp(vel, -1000.0, 1000.0);
    gl_FragColor = vec4(vel, 0.0, 1.0);
  }
`;

const CLEAR_SHADER = `
  precision mediump float;
  precision mediump sampler2D;
  varying vec2 vUv;
  uniform sampler2D uTexture;
  uniform float value;
  void main () {
    gl_FragColor = value * texture2D(uTexture, vUv);
  }
`;

const PRESSURE_SHADER = `
  precision mediump float;
  precision mediump sampler2D;
  varying vec2 vUv;
  varying vec2 vL;
  varying vec2 vR;
  varying vec2 vT;
  varying vec2 vB;
  uniform sampler2D uPressure;
  uniform sampler2D uDivergence;
  void main () {
    float L = texture2D(uPressure, vL).x;
    float R = texture2D(uPressure, vR).x;
    float T = texture2D(uPressure, vT).x;
    float B = texture2D(uPressure, vB).x;
    float divergence = texture2D(uDivergence, vUv).x;
    float pressure = (L + R + B + T - divergence) * 0.25;
    gl_FragColor = vec4(pressure, 0.0, 0.0, 1.0);
  }
`;

const GRADIENT_SUBTRACT_SHADER = `
  precision mediump float;
  precision mediump sampler2D;
  varying vec2 vUv;
  varying vec2 vL;
  varying vec2 vR;
  varying vec2 vT;
  varying vec2 vB;
  uniform sampler2D uPressure;
  uniform sampler2D uVelocity;
  void main () {
    float L = texture2D(uPressure, vL).x;
    float R = texture2D(uPressure, vR).x;
    float T = texture2D(uPressure, vT).x;
    float B = texture2D(uPressure, vB).x;
    vec2 vel = texture2D(uVelocity, vUv).xy;
    vel.xy -= vec2(R - L, T - B);
    gl_FragColor = vec4(vel, 0.0, 1.0);
  }
`;

const DISPLAY_SHADER = `
  precision highp float;
  precision highp sampler2D;
  varying vec2 vUv;
  varying vec2 vL;
  varying vec2 vR;
  varying vec2 vT;
  varying vec2 vB;
  uniform sampler2D uTexture;
  uniform float uGlowGain;
  uniform vec3 uFilamentA;
  uniform vec3 uFilamentB;
  uniform vec3 uDeepFloor;
  void main () {
    vec3 c = texture2D(uTexture, vUv).rgb;
    vec3 lc = texture2D(uTexture, vL).rgb;
    vec3 rc = texture2D(uTexture, vR).rgb;
    vec3 tc = texture2D(uTexture, vT).rgb;
    vec3 bc = texture2D(uTexture, vB).rgb;

    // Chroma boost so blended advection ribbons stay richly colored instead of washing to slate-gray
    float luma = dot(c, vec3(0.2126, 0.7152, 0.0722));
    vec3 vivid = max(mix(vec3(luma), c, 1.48), 0.0);

    // Silk-like cosmic filament ridge highlights tinted dynamically by active palette
    float dx = length(rc) - length(lc);
    float dy = length(tc) - length(bc);
    vec3 normal = normalize(vec3(dx * 3.1, dy * 3.1, 0.062));
    vec3 lightDir = normalize(vec3(0.45, 0.72, 0.85));
    float spec = pow(max(dot(normal, lightDir), 0.0), 8.0) * 0.56;
    float edgeMask = smoothstep(0.035, 0.42, length(vec2(dx, dy)) + luma * 0.45);

    float intensity = max(vivid.r, max(vivid.g, vivid.b));
    float mixRatio = clamp(vivid.r / (vivid.b + vivid.g * 0.5 + 0.08), 0.0, 1.0);
    vec3 filamentTint = mix(uFilamentA, uFilamentB, mixRatio);

    // Deep atmospheric undertone prevents low-density tails from turning gray
    vec3 deepCosmicFloor = uDeepFloor * smoothstep(0.01, 0.34, intensity) * 0.42;

    vec3 silkColor = vivid * uGlowGain + deepCosmicFloor + filamentTint * spec * edgeMask;

    // Hue/chroma-preserving luminance compression
    float peak = max(silkColor.r, max(silkColor.g, silkColor.b));
    float mappedPeak = peak / (1.0 + peak * 0.42);
    silkColor *= mappedPeak / max(peak, 0.0001);

    float alpha = clamp(pow(intensity, 0.84) * 1.24 * uGlowGain, 0.0, 0.92);
    gl_FragColor = vec4(silkColor, alpha);
  }
`;

interface FBO {
  texture: WebGLTexture;
  fbo: WebGLFramebuffer;
  width: number;
  height: number;
  texelSizeX: number;
  texelSizeY: number;
  attach: (id: number) => number;
}

interface DoubleFBO {
  width: number;
  height: number;
  texelSizeX: number;
  texelSizeY: number;
  read: FBO;
  write: FBO;
  swap: () => void;
}

interface FluidProgram {
  program: WebGLProgram;
  uniforms: Record<string, WebGLUniformLocation | null>;
}

interface WebGLFluidEngine {
  splat: (
    x: number,
    y: number,
    dx: number,
    dy: number,
    color: [number, number, number],
    radiusScale?: number
  ) => void;
  step: (dt: number) => void;
  render: (
    glowGain: number,
    filamentA: [number, number, number],
    filamentB: [number, number, number],
    deepFloor: [number, number, number]
  ) => void;
  resize: (width: number, height: number) => void;
  dispose: () => void;
}

function createWebGLFluidEngine(canvas: HTMLCanvasElement): WebGLFluidEngine | null {
  const params: WebGLContextAttributes = {
    alpha: true,
    depth: false,
    stencil: false,
    antialias: false,
    preserveDrawingBuffer: false,
    powerPreference: 'high-performance',
  };

  let gl: WebGL2RenderingContext | WebGLRenderingContext | null = canvas.getContext(
    'webgl2',
    params
  ) as WebGL2RenderingContext | null;
  const isWebGL2 = Boolean(gl);
  if (!gl) {
    gl = (canvas.getContext('webgl', params) ||
      canvas.getContext('experimental-webgl', params)) as WebGLRenderingContext | null;
  }
  if (!gl) return null;

  let halfFloatTexType: number;
  let internalRGBA: number;
  let internalRG: number;
  let internalR: number;
  let formatRGBA: number;
  let formatRG: number;
  let formatR: number;
  let filtering: number;

  if (isWebGL2) {
    const gl2 = gl as WebGL2RenderingContext;
    const colorBufferFloat = gl2.getExtension('EXT_color_buffer_float');
    const linearExt = gl2.getExtension('OES_texture_float_linear');
    if (!colorBufferFloat) return null;
    halfFloatTexType = gl2.HALF_FLOAT;
    internalRGBA = gl2.RGBA16F;
    internalRG = gl2.RG16F;
    internalR = gl2.R16F;
    formatRGBA = gl2.RGBA;
    formatRG = gl2.RG;
    formatR = gl2.RED;
    filtering = linearExt ? gl2.LINEAR : gl2.NEAREST;
  } else {
    const halfFloatExt = gl.getExtension('OES_texture_half_float');
    const linearExt = gl.getExtension('OES_texture_half_float_linear');
    if (!halfFloatExt) return null;
    halfFloatTexType = halfFloatExt.HALF_FLOAT_OES;
    internalRGBA = gl.RGBA;
    internalRG = gl.RGBA;
    internalR = gl.RGBA;
    formatRGBA = gl.RGBA;
    formatRG = gl.RGBA;
    formatR = gl.RGBA;
    filtering = linearExt ? gl.LINEAR : gl.NEAREST;
  }

  const createdShaders: WebGLShader[] = [];
  const createdPrograms: WebGLProgram[] = [];
  const createdTextures: WebGLTexture[] = [];
  const createdFBOs: WebGLFramebuffer[] = [];

  const compileShader = (type: number, source: string): WebGLShader | null => {
    const shader = gl!.createShader(type);
    if (!shader) return null;
    gl!.shaderSource(shader, source);
    gl!.compileShader(shader);
    if (!gl!.getShaderParameter(shader, gl!.COMPILE_STATUS)) {
      gl!.deleteShader(shader);
      return null;
    }
    createdShaders.push(shader);
    return shader;
  };

  const baseVS = compileShader(gl.VERTEX_SHADER, BASE_VERTEX_SHADER);
  if (!baseVS) return null;

  const buildProgram = (fragSrc: string): FluidProgram | null => {
    const fs = compileShader(gl!.FRAGMENT_SHADER, fragSrc);
    if (!fs) return null;
    const program = gl!.createProgram();
    if (!program) return null;
    gl!.attachShader(program, baseVS);
    gl!.attachShader(program, fs);
    gl!.bindAttribLocation(program, 0, 'aPosition');
    gl!.linkProgram(program);
    if (!gl!.getProgramParameter(program, gl!.LINK_STATUS)) {
      gl!.deleteProgram(program);
      return null;
    }
    createdPrograms.push(program);

    const uniforms: Record<string, WebGLUniformLocation | null> = {};
    const count = gl!.getProgramParameter(program, gl!.ACTIVE_UNIFORMS);
    for (let i = 0; i < count; i++) {
      const info = gl!.getActiveUniform(program, i);
      if (info) {
        uniforms[info.name] = gl!.getUniformLocation(program, info.name);
      }
    }
    return { program, uniforms };
  };

  const splatProg = buildProgram(SPLAT_SHADER);
  const advectionProg = buildProgram(ADVECTION_SHADER);
  const divergenceProg = buildProgram(DIVERGENCE_SHADER);
  const curlProg = buildProgram(CURL_SHADER);
  const vorticityProg = buildProgram(VORTICITY_SHADER);
  const clearProg = buildProgram(CLEAR_SHADER);
  const pressureProg = buildProgram(PRESSURE_SHADER);
  const gradSubProg = buildProgram(GRADIENT_SUBTRACT_SHADER);
  const displayProg = buildProgram(DISPLAY_SHADER);

  if (
    !splatProg ||
    !advectionProg ||
    !divergenceProg ||
    !curlProg ||
    !vorticityProg ||
    !clearProg ||
    !pressureProg ||
    !gradSubProg ||
    !displayProg
  ) {
    return null;
  }

  // Fullscreen quad geometry
  const vbo = gl.createBuffer();
  const ibo = gl.createBuffer();
  if (!vbo || !ibo) return null;

  gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, -1, 1, 1, 1, 1, -1]), gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array([0, 1, 2, 0, 2, 3]), gl.STATIC_DRAW);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.enableVertexAttribArray(0);

  const createFBO = (
    w: number,
    h: number,
    internalFormat: number,
    format: number,
    filter: number
  ): FBO | null => {
    gl!.activeTexture(gl!.TEXTURE0);
    const texture = gl!.createTexture();
    const fbo = gl!.createFramebuffer();
    if (!texture || !fbo) return null;
    createdTextures.push(texture);
    createdFBOs.push(fbo);

    gl!.bindTexture(gl!.TEXTURE_2D, texture);
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MIN_FILTER, filter);
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MAG_FILTER, filter);
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_S, gl!.CLAMP_TO_EDGE);
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_T, gl!.CLAMP_TO_EDGE);
    gl!.texImage2D(gl!.TEXTURE_2D, 0, internalFormat, w, h, 0, format, halfFloatTexType, null);

    gl!.bindFramebuffer(gl!.FRAMEBUFFER, fbo);
    gl!.framebufferTexture2D(gl!.FRAMEBUFFER, gl!.COLOR_ATTACHMENT0, gl!.TEXTURE_2D, texture, 0);
    const status = gl!.checkFramebufferStatus(gl!.FRAMEBUFFER);
    if (status !== gl!.FRAMEBUFFER_COMPLETE) {
      return null;
    }
    gl!.viewport(0, 0, w, h);
    gl!.clearColor(0, 0, 0, 0);
    gl!.clear(gl!.COLOR_BUFFER_BIT);

    return {
      texture,
      fbo,
      width: w,
      height: h,
      texelSizeX: 1 / w,
      texelSizeY: 1 / h,
      attach(id: number) {
        gl!.activeTexture(gl!.TEXTURE0 + id);
        gl!.bindTexture(gl!.TEXTURE_2D, texture);
        return id;
      },
    };
  };

  const createDoubleFBO = (
    w: number,
    h: number,
    internalFormat: number,
    format: number,
    filter: number
  ): DoubleFBO | null => {
    const f1 = createFBO(w, h, internalFormat, format, filter);
    const f2 = createFBO(w, h, internalFormat, format, filter);
    if (!f1 || !f2) return null;
    return {
      width: w,
      height: h,
      texelSizeX: f1.texelSizeX,
      texelSizeY: f1.texelSizeY,
      read: f1,
      write: f2,
      swap() {
        const tmp = this.read;
        this.read = this.write;
        this.write = tmp;
      },
    };
  };

  // GPU-friendly simulation grid (128 velocity, 384 dye -> silky 60fps with minimal GPU cost)
  const SIM_W = 128;
  const SIM_H = 128;
  const DYE_W = 384;
  const DYE_H = 384;

  const velocity = createDoubleFBO(SIM_W, SIM_H, internalRG, formatRG, filtering);
  const dye = createDoubleFBO(DYE_W, DYE_H, internalRGBA, formatRGBA, filtering);
  const divergence = createFBO(SIM_W, SIM_H, internalR, formatR, gl.NEAREST);
  const curl = createFBO(SIM_W, SIM_H, internalR, formatR, gl.NEAREST);
  const pressure = createDoubleFBO(SIM_W, SIM_H, internalR, formatR, gl.NEAREST);

  if (!velocity || !dye || !divergence || !curl || !pressure) {
    return null;
  }

  let canvasWidth = Math.max(1, canvas.width);
  let canvasHeight = Math.max(1, canvas.height);

  const blit = (target: FBO | null) => {
    if (target == null) {
      gl!.viewport(0, 0, canvasWidth, canvasHeight);
      gl!.bindFramebuffer(gl!.FRAMEBUFFER, null);
    } else {
      gl!.viewport(0, 0, target.width, target.height);
      gl!.bindFramebuffer(gl!.FRAMEBUFFER, target.fbo);
    }
    gl!.drawElements(gl!.TRIANGLES, 6, gl!.UNSIGNED_SHORT, 0);
  };

  const splat = (
    x: number,
    y: number,
    dx: number,
    dy: number,
    color: [number, number, number],
    radiusScale = 1
  ) => {
    const aspect = canvasWidth / Math.max(1, canvasHeight);
    const velRadius = 0.0042 * radiusScale * (aspect > 1 ? aspect : 1);
    const dyeRadius = 0.0052 * radiusScale * (aspect > 1 ? aspect : 1);

    gl!.disable(gl!.BLEND);
    gl!.useProgram(splatProg.program);
    gl!.uniform1i(splatProg.uniforms.uTarget, velocity.read.attach(0));
    gl!.uniform1f(splatProg.uniforms.aspectRatio, aspect);
    gl!.uniform2f(splatProg.uniforms.point, x, y);
    gl!.uniform3f(splatProg.uniforms.color, dx, dy, 0.0);
    gl!.uniform1f(splatProg.uniforms.radius, velRadius);
    blit(velocity.write);
    velocity.swap();

    gl!.uniform1i(splatProg.uniforms.uTarget, dye.read.attach(0));
    gl!.uniform3f(splatProg.uniforms.color, color[0], color[1], color[2]);
    gl!.uniform1f(splatProg.uniforms.radius, dyeRadius);
    blit(dye.write);
    dye.swap();
  };

  const step = (dt: number) => {
    gl!.disable(gl!.BLEND);

    // 1. Curl
    gl!.useProgram(curlProg.program);
    gl!.uniform2f(curlProg.uniforms.texelSize, velocity.texelSizeX, velocity.texelSizeY);
    gl!.uniform1i(curlProg.uniforms.uVelocity, velocity.read.attach(0));
    blit(curl);

    // 2. Vorticity confinement (keeps swirls organic & curling like liquid silk)
    gl!.useProgram(vorticityProg.program);
    gl!.uniform2f(vorticityProg.uniforms.texelSize, velocity.texelSizeX, velocity.texelSizeY);
    gl!.uniform1i(vorticityProg.uniforms.uVelocity, velocity.read.attach(0));
    gl!.uniform1i(vorticityProg.uniforms.uCurl, curl.attach(1));
    gl!.uniform1f(vorticityProg.uniforms.curl, 26.0);
    gl!.uniform1f(vorticityProg.uniforms.dt, dt);
    blit(velocity.write);
    velocity.swap();

    // 3. Divergence
    gl!.useProgram(divergenceProg.program);
    gl!.uniform2f(divergenceProg.uniforms.texelSize, velocity.texelSizeX, velocity.texelSizeY);
    gl!.uniform1i(divergenceProg.uniforms.uVelocity, velocity.read.attach(0));
    blit(divergence);

    // 4. Pressure clear & Jacobi solve (10 iterations)
    gl!.useProgram(clearProg.program);
    gl!.uniform1i(clearProg.uniforms.uTexture, pressure.read.attach(0));
    gl!.uniform1f(clearProg.uniforms.value, 0.8);
    blit(pressure.write);
    pressure.swap();

    gl!.useProgram(pressureProg.program);
    gl!.uniform2f(pressureProg.uniforms.texelSize, velocity.texelSizeX, velocity.texelSizeY);
    gl!.uniform1i(pressureProg.uniforms.uDivergence, divergence.attach(0));
    for (let i = 0; i < 10; i++) {
      gl!.uniform1i(pressureProg.uniforms.uPressure, pressure.read.attach(1));
      blit(pressure.write);
      pressure.swap();
    }

    // 5. Gradient subtract (project velocity to divergence-free)
    gl!.useProgram(gradSubProg.program);
    gl!.uniform2f(gradSubProg.uniforms.texelSize, velocity.texelSizeX, velocity.texelSizeY);
    gl!.uniform1i(gradSubProg.uniforms.uPressure, pressure.read.attach(0));
    gl!.uniform1i(gradSubProg.uniforms.uVelocity, velocity.read.attach(1));
    blit(velocity.write);
    velocity.swap();

    // 6. Advect velocity (slow gentle drag)
    gl!.useProgram(advectionProg.program);
    gl!.uniform2f(advectionProg.uniforms.texelSize, velocity.texelSizeX, velocity.texelSizeY);
    gl!.uniform1i(advectionProg.uniforms.uVelocity, velocity.read.attach(0));
    gl!.uniform1i(advectionProg.uniforms.uSource, velocity.read.attach(0));
    gl!.uniform1f(advectionProg.uniforms.dt, dt);
    gl!.uniform1f(advectionProg.uniforms.dissipation, 0.42);
    blit(velocity.write);
    velocity.swap();

    // 7. Advect dye (luminous slow-drifting trails preserving rich galaxy chroma)
    gl!.uniform2f(advectionProg.uniforms.texelSize, velocity.texelSizeX, velocity.texelSizeY);
    gl!.uniform1i(advectionProg.uniforms.uVelocity, velocity.read.attach(0));
    gl!.uniform1i(advectionProg.uniforms.uSource, dye.read.attach(1));
    gl!.uniform1f(advectionProg.uniforms.dt, dt);
    gl!.uniform1f(advectionProg.uniforms.dissipation, 0.18);
    blit(dye.write);
    dye.swap();
  };

  const render = (
    glowGain: number,
    filamentA: [number, number, number],
    filamentB: [number, number, number],
    deepFloor: [number, number, number]
  ) => {
    gl!.viewport(0, 0, canvasWidth, canvasHeight);
    gl!.bindFramebuffer(gl!.FRAMEBUFFER, null);
    gl!.clearColor(0, 0, 0, 0);
    gl!.clear(gl!.COLOR_BUFFER_BIT);
    gl!.enable(gl!.BLEND);
    gl!.blendFunc(gl!.SRC_ALPHA, gl!.ONE_MINUS_SRC_ALPHA);

    gl!.useProgram(displayProg.program);
    gl!.uniform2f(displayProg.uniforms.texelSize, dye.texelSizeX, dye.texelSizeY);
    gl!.uniform1i(displayProg.uniforms.uTexture, dye.read.attach(0));
    gl!.uniform1f(displayProg.uniforms.uGlowGain, glowGain);
    gl!.uniform3f(displayProg.uniforms.uFilamentA, filamentA[0], filamentA[1], filamentA[2]);
    gl!.uniform3f(displayProg.uniforms.uFilamentB, filamentB[0], filamentB[1], filamentB[2]);
    gl!.uniform3f(displayProg.uniforms.uDeepFloor, deepFloor[0], deepFloor[1], deepFloor[2]);
    gl!.drawElements(gl!.TRIANGLES, 6, gl!.UNSIGNED_SHORT, 0);
  };

  const resize = (w: number, h: number) => {
    canvasWidth = Math.max(1, w);
    canvasHeight = Math.max(1, h);
  };

  const dispose = () => {
    createdTextures.forEach((t) => gl!.deleteTexture(t));
    createdFBOs.forEach((f) => gl!.deleteFramebuffer(f));
    createdPrograms.forEach((p) => gl!.deleteProgram(p));
    createdShaders.forEach((s) => gl!.deleteShader(s));
    gl!.deleteBuffer(vbo);
    gl!.deleteBuffer(ibo);
  };

  return { splat, step, render, resize, dispose };
}

/* -------------------------------------------------------------------------- */
/* Main Cosmic Fluid + Starfield Background Component                         */
/* -------------------------------------------------------------------------- */

const GalaxyBackgroundComponent: React.FC<GalaxyBackgroundProps> = ({
  positioning = 'fixed',
  intensity = 'observatory',
  accentHex,
  paletteColors,
  gpuGuardActive = false,
  className = '',
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const starCanvasRef = useRef<HTMLCanvasElement>(null);
  const fluidCanvasRef = useRef<HTMLCanvasElement>(null);

  const initialPalette = paletteColors
    ? buildTriBandFluidPalette(paletteColors)
    : buildSyncedFluidPalette(accentHex);

  const targetPaletteRef = useRef<SyncedFluidPalette>(initialPalette);
  const syncedPaletteRef = useRef<SyncedFluidPalette>(cloneSyncedPalette(initialPalette));
  const liveFluidRef = useRef<WebGLFluidEngine | null>(null);
  const gpuGuardRef = useRef<boolean>(gpuGuardActive);
  const lastPaletteSignatureRef = useRef<string>(
    paletteColors
      ? `${paletteColors.primary}|${paletteColors.depth}|${paletteColors.highlight}`
      : accentHex ?? 'default'
  );

  useEffect(() => {
    gpuGuardRef.current = gpuGuardActive;
  }, [gpuGuardActive]);

  // Smoothly update live dye target palette whenever paletteColors or accentHex changes
  // WITHOUT restarting or clearing the WebGL context.
  useEffect(() => {
    const nextSignature = paletteColors
      ? `${paletteColors.primary}|${paletteColors.depth}|${paletteColors.highlight}`
      : accentHex ?? 'default';

    const nextPalette = paletteColors
      ? buildTriBandFluidPalette(paletteColors)
      : buildSyncedFluidPalette(accentHex);

    targetPaletteRef.current = nextPalette;

    if (lastPaletteSignatureRef.current !== nextSignature) {
      lastPaletteSignatureRef.current = nextSignature;
      const fluid = liveFluidRef.current;
      if (fluid) {
        const primaryRgb = nextPalette.primaryBand[0];
        const highlightRgb = nextPalette.highlightBand[0];
        const ribbons: [number, number, number][] = [primaryRgb, highlightRgb];
        const intensityScale = gpuGuardRef.current ? 0.36 : 0.56;
        for (let i = 0; i < 2; i++) {
          const x = 0.18 + Math.random() * 0.64;
          const y = 0.18 + Math.random() * 0.64;
          const ang = Math.random() * Math.PI * 2;
          const force = 95 + Math.random() * 95;
          const rgb = ribbons[i];
          fluid.splat(
            x,
            y,
            Math.cos(ang) * force,
            Math.sin(ang) * force,
            [rgb[0] * intensityScale, rgb[1] * intensityScale, rgb[2] * intensityScale],
            1.32
          );
        }
      }
    }
  }, [accentHex, paletteColors?.primary, paletteColors?.depth, paletteColors?.highlight]);

  useEffect(() => {
    const container = containerRef.current;
    const starCanvas = starCanvasRef.current;
    const fluidCanvas = fluidCanvasRef.current;
    if (!container || !starCanvas || !fluidCanvas) return;

    const starCtx = starCanvas.getContext('2d', { alpha: true });
    const stars = buildStars(126);
    const baseGlowGain = intensity === 'vivid' ? 1.38 : 1.18;
    let currentGlowGain = gpuGuardRef.current ? baseGlowGain * 0.56 : baseGlowGain;
    let currentStarScale = gpuGuardRef.current ? 0.58 : 1.0;

    let width = 1;
    let height = 1;
    let lastWindowWidth = -1;
    let lastWindowHeight = -1;
    let lastDpr = -1;
    let rafId = 0;
    let isVisible = true;
    let isTabVisible = typeof document !== 'undefined' ? !document.hidden : true;
    let lastTime = 0;
    let elapsedSec = 0;
    let nextAmbientSplatSec = 2.0;
    let lastGuardedRenderMs = 0;

    const pointerParallaxTarget = { x: 0, y: 0 };
    const pointerParallaxCurr = { x: 0, y: 0 };
    const lastPointerUv = { x: 0.5, y: 0.5, initialized: false };

    const reducedMotionQuery =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;
    let prefersReducedMotion = reducedMotionQuery?.matches ?? false;

    const fluid = createWebGLFluidEngine(fluidCanvas);
    liveFluidRef.current = fluid;

    const scaleRgb = (
      base: [number, number, number],
      scale: number
    ): [number, number, number] => [base[0] * scale, base[1] * scale, base[2] * scale];

    const pickFrom = (
      palette: [number, number, number][],
      scale: number
    ): [number, number, number] => {
      const base = palette[Math.floor(Math.random() * palette.length)];
      return scaleRgb(base, scale);
    };

    const pickCosmicColor = (scale = 0.56): [number, number, number] =>
      pickFrom(syncedPaletteRef.current.all, scale);

    const spawnInitialSwirls = () => {
      if (!fluid) return;
      const pal = syncedPaletteRef.current;
      // 9 randomized asymmetric cosmic swirls weaving the active element color with deep cosmic blue & neon highlights
      const bands: [number, number, number][][] = [
        pal.primaryBand,
        pal.highlightBand,
        pal.cosmicDepthBand,
      ];
      for (let i = 0; i < 9; i++) {
        const x = 0.12 + Math.random() * 0.76;
        const y = 0.14 + Math.random() * 0.72;
        const angle = Math.random() * Math.PI * 2;
        const speed = 150 + Math.random() * 205;
        const band = bands[i % bands.length];
        const color = pickFrom(band, band === pal.cosmicDepthBand ? 0.84 : 0.76);
        fluid.splat(x, y, Math.cos(angle) * speed, Math.sin(angle) * speed, color, 1.45);
      }
      // Warm up 12 simulation steps so initial folds already curl into luminous galaxy silk
      for (let s = 0; s < 12; s++) {
        fluid.step(0.016);
      }
    };

    const drawStars = (timeSec: number, alphaScale = 1) => {
      if (!starCtx) return;
      starCtx.clearRect(0, 0, width, height);
      const px = pointerParallaxCurr.x;
      const py = pointerParallaxCurr.y;

      for (let i = 0; i < stars.length; i++) {
        const star = stars[i];
        const nx = (((star.x + timeSec * star.driftX) % 1) + 1) % 1;
        const ny = (((star.y + timeSec * star.driftY) % 1) + 1) % 1;
        const sx = nx * width + px * 22 * star.depth;
        const sy = ny * height + py * 16 * star.depth;

        const twinkle =
          0.58 + 0.42 * Math.sin(timeSec * star.twinkleSpeed + star.twinklePhase);
        const alpha = Math.min(0.92, star.baseAlpha * twinkle * alphaScale);
        const [r, g, b] = star.rgb;

        starCtx.fillStyle = `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
        starCtx.beginPath();
        starCtx.arc(sx, sy, star.radius, 0, Math.PI * 2);
        starCtx.fill();

        if (star.depth > 0.85) {
          starCtx.fillStyle = `rgba(${r}, ${g}, ${b}, ${(alpha * 0.2).toFixed(3)})`;
          starCtx.beginPath();
          starCtx.arc(sx, sy, star.radius * 2.6, 0, Math.PI * 2);
          starCtx.fill();
        }
      }
    };

    const renderFluidFrame = () => {
      if (!fluid) return;
      const pal = syncedPaletteRef.current;
      const filamentA = pal.highlightBand[0];
      const filamentB = pal.primaryBand[0];
      const depthColor = pal.cosmicDepthBand[0];
      const deepFloor: [number, number, number] = [
        depthColor[0] * 0.48,
        depthColor[1] * 0.48,
        depthColor[2] * 0.48,
      ];
      fluid.render(currentGlowGain, filamentA, filamentB, deepFloor);
    };

    const resize = (force = false) => {
      const nextWinW = Math.max(1, Math.floor(window.innerWidth || 1));
      const nextWinH = Math.max(1, Math.floor(window.innerHeight || 1));
      const dpr = Math.min(window.devicePixelRatio || 1, 1.25);

      // Guard against minor DOM/scrollbar layout shifts during tab switches:
      // never reassign canvas dimensions (which clears the WebGL drawing buffer) unless
      // window.innerWidth, window.innerHeight, or DPR actually changed.
      if (
        !force &&
        nextWinW === lastWindowWidth &&
        nextWinH === lastWindowHeight &&
        dpr === lastDpr
      ) {
        return;
      }

      lastWindowWidth = nextWinW;
      lastWindowHeight = nextWinH;
      lastDpr = dpr;

      const targetW =
        positioning === 'fixed'
          ? nextWinW
          : Math.max(1, Math.floor(container.getBoundingClientRect().width || nextWinW));
      const targetH =
        positioning === 'fixed'
          ? nextWinH
          : Math.max(1, Math.floor(container.getBoundingClientRect().height || nextWinH));

      const pixelW = Math.max(1, Math.floor(targetW * dpr));
      const pixelH = Math.max(1, Math.floor(targetH * dpr));

      width = targetW;
      height = targetH;

      if (starCanvas.width !== pixelW || starCanvas.height !== pixelH) {
        starCanvas.width = pixelW;
        starCanvas.height = pixelH;
        starCtx?.setTransform(dpr, 0, 0, dpr, 0, 0);
      }

      if (fluidCanvas.width !== pixelW || fluidCanvas.height !== pixelH) {
        fluidCanvas.width = pixelW;
        fluidCanvas.height = pixelH;
        fluid?.resize(pixelW, pixelH);
      }

      // Immediately redraw existing simulation state on resize to eliminate any single-frame blank flash
      drawStars(elapsedSec, currentStarScale);
      renderFluidFrame();
    };

    const tick = (now: number) => {
      if (!isVisible || !isTabVisible || prefersReducedMotion) {
        rafId = 0;
        return;
      }

      const isGuarded = gpuGuardRef.current;

      // GPU Performance Guard: throttle background simulation + redraw to ~20 FPS (50ms)
      // when heavy foreground 3D WebGL labs are active so 3D scenes stay locked at 60 FPS.
      if (isGuarded && lastGuardedRenderMs > 0 && now - lastGuardedRenderMs < 50) {
        rafId = window.requestAnimationFrame(tick);
        return;
      }
      lastGuardedRenderMs = now;

      const rawDt = lastTime === 0 ? 0.016 : (now - lastTime) / 1000;
      lastTime = now;
      const dt = Math.min(Math.max(rawDt, 0.004), isGuarded ? 0.05 : 0.033);
      elapsedSec += dt;

      // Smooth continuous RGB palette lerp toward target theme / SPU category
      const colorLerp = 1 - Math.exp(-3.2 * dt);
      lerpSyncedPaletteInPlace(syncedPaletteRef.current, targetPaletteRef.current, colorLerp);

      // Smooth GPU guard dimming transition
      const targetGlow = isGuarded ? baseGlowGain * 0.56 : baseGlowGain;
      const targetStarScale = isGuarded ? 0.58 : 1.0;
      const guardLerp = 1 - Math.exp(-4.5 * dt);
      currentGlowGain += (targetGlow - currentGlowGain) * guardLerp;
      currentStarScale += (targetStarScale - currentStarScale) * guardLerp;

      // Smooth starfield parallax
      const lerpAlpha = 1 - Math.exp(-4.0 * dt);
      pointerParallaxCurr.x += (pointerParallaxTarget.x - pointerParallaxCurr.x) * lerpAlpha;
      pointerParallaxCurr.y += (pointerParallaxTarget.y - pointerParallaxCurr.y) * lerpAlpha;

      drawStars(elapsedSec, currentStarScale);

      if (fluid) {
        // Gentle slow-drifting ambient cosmic swirl so canvas morphs organically while idle
        if (elapsedSec >= nextAmbientSplatSec) {
          nextAmbientSplatSec =
            elapsedSec + (isGuarded ? 3.8 + Math.random() * 2.2 : 1.9 + Math.random() * 1.5);
          const x = 0.12 + Math.random() * 0.76;
          const y = 0.14 + Math.random() * 0.72;
          const ang = Math.random() * Math.PI * 2;
          const force = isGuarded ? 55 + Math.random() * 65 : 85 + Math.random() * 125;
          fluid.splat(
            x,
            y,
            Math.cos(ang) * force,
            Math.sin(ang) * force,
            pickCosmicColor(isGuarded ? 0.36 : 0.52),
            1.28
          );
        }

        fluid.step(isGuarded ? Math.min(dt, 0.025) : dt);
        renderFluidFrame();
      }

      rafId = window.requestAnimationFrame(tick);
    };

    const startLoop = () => {
      if (prefersReducedMotion) {
        drawStars(0, currentStarScale);
        renderFluidFrame();
        return;
      }
      if (!rafId && isVisible && isTabVisible) {
        lastTime = 0;
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const stopLoop = () => {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const mapClientToContainerUv = (clientX: number, clientY: number) => {
      if (positioning === 'fixed') {
        const w = Math.max(1, window.innerWidth);
        const h = Math.max(1, window.innerHeight);
        const u = clientX / w;
        const v = 1.0 - clientY / h;
        return { u, v, inside: u >= 0 && u <= 1 && v >= 0 && v <= 1 };
      }
      const rect = container.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      const u = (clientX - rect.left) / rect.width;
      const v = 1.0 - (clientY - rect.top) / rect.height;
      return { u, v, inside: u >= 0 && u <= 1 && v >= 0 && v <= 1 };
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (window.innerWidth > 0 && window.innerHeight > 0) {
        pointerParallaxTarget.x = e.clientX / window.innerWidth - 0.5;
        pointerParallaxTarget.y = e.clientY / window.innerHeight - 0.5;
      }

      if (!fluid || prefersReducedMotion || gpuGuardRef.current) return;
      const uv = mapClientToContainerUv(e.clientX, e.clientY);
      if (!uv || !uv.inside) {
        lastPointerUv.initialized = false;
        return;
      }

      if (!lastPointerUv.initialized) {
        lastPointerUv.x = uv.u;
        lastPointerUv.y = uv.v;
        lastPointerUv.initialized = true;
        return;
      }

      const dx = (uv.u - lastPointerUv.x) * 2600;
      const dy = (uv.v - lastPointerUv.y) * 2600;
      lastPointerUv.x = uv.u;
      lastPointerUv.y = uv.v;

      if (dx * dx + dy * dy > 1.5) {
        fluid.splat(uv.u, uv.v, dx, dy, pickCosmicColor(0.38), 0.78);
      }
    };

    const handlePointerDown = (e: PointerEvent) => {
      if (!fluid || prefersReducedMotion) return;
      const uv = mapClientToContainerUv(e.clientX, e.clientY);
      if (!uv || !uv.inside) return;

      // Every click weaves a vivid 3-lobe synced element + highlight + deep cosmic blue fluid splat
      const pal = syncedPaletteRef.current;
      const baseAngle = Math.random() * Math.PI * 2;
      const lobeColors: [number, number, number][] = [
        pickFrom(pal.primaryBand, 0.82),
        pickFrom(pal.highlightBand, 0.74),
        pickFrom(pal.cosmicDepthBand, 0.8),
      ];
      for (let k = 0; k < 3; k++) {
        const ang = baseAngle + (k * Math.PI * 2) / 3 + (Math.random() - 0.5) * 0.42;
        const mag = 175 + Math.random() * 155;
        fluid.splat(
          uv.u,
          uv.v,
          Math.cos(ang) * mag,
          Math.sin(ang) * mag,
          lobeColors[k],
          1.25
        );
      }
    };

    const handleFluidPulse = (evt: Event) => {
      if (!fluid || prefersReducedMotion) return;
      const custom = evt as CustomEvent<GalaxyFluidPulseDetail>;
      if (!custom.detail) return;
      const uv = mapClientToContainerUv(custom.detail.clientX, custom.detail.clientY);
      if (!uv) return;
      const clampedU = Math.max(0.05, Math.min(0.95, uv.u));
      const clampedV = Math.max(0.05, Math.min(0.95, uv.v));

      const exactRgb = hexToNormalizedRgb(custom.detail.hexColor) ?? [0.486, 0.227, 0.929];
      const brightRgb = blendRgb(exactRgb, [1, 1, 1], 0.22);
      const cosmicRim = pickFrom(syncedPaletteRef.current.cosmicDepthBand, 0.76);

      // Vibrant 4-lobe chemical reaction burst right behind the Erlenmeyer flask
      const baseAngle = Math.random() * Math.PI * 2;
      const burstColors: [number, number, number][] = [
        scaleRgb(exactRgb, 0.96),
        scaleRgb(brightRgb, 0.82),
        scaleRgb(exactRgb, 0.9),
        cosmicRim,
      ];
      for (let k = 0; k < 4; k++) {
        const ang = baseAngle + (k * Math.PI) / 2 + (Math.random() - 0.5) * 0.35;
        const mag = 220 + Math.random() * 170;
        fluid.splat(
          clampedU,
          clampedV,
          Math.cos(ang) * mag,
          Math.sin(ang) * mag,
          burstColors[k],
          1.52
        );
      }
    };

    const handleWindowResize = () => {
      resize(false);
    };

    const handleVisibilityChange = () => {
      isTabVisible = !document.hidden;
      if (isTabVisible) startLoop();
      else stopLoop();
    };

    const handleReducedMotionChange = (e: MediaQueryListEvent) => {
      prefersReducedMotion = e.matches;
      if (prefersReducedMotion) {
        stopLoop();
        drawStars(0, currentStarScale);
        renderFluidFrame();
      } else {
        startLoop();
      }
    };

    const intersectionObserver =
      positioning !== 'fixed' && typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            (entries) => {
              isVisible = entries[0]?.isIntersecting ?? true;
              if (isVisible) startLoop();
              else stopLoop();
            },
            { threshold: 0.01 }
          )
        : null;
    intersectionObserver?.observe(container);

    resize(true);
    spawnInitialSwirls();
    drawStars(0, currentStarScale);
    renderFluidFrame();
    startLoop();

    window.addEventListener('resize', handleWindowResize, { passive: true });
    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerdown', handlePointerDown, { passive: true });
    window.addEventListener(GALAXY_FLUID_PULSE_EVENT, handleFluidPulse);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    reducedMotionQuery?.addEventListener?.('change', handleReducedMotionChange);

    return () => {
      stopLoop();
      liveFluidRef.current = null;
      intersectionObserver?.disconnect();
      window.removeEventListener('resize', handleWindowResize);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener(GALAXY_FLUID_PULSE_EVENT, handleFluidPulse);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      reducedMotionQuery?.removeEventListener?.('change', handleReducedMotionChange);
      fluid?.dispose();
    };
  }, [intensity, positioning]);

  const positionClass = positioning === 'fixed' ? 'fixed inset-0' : 'absolute inset-0';

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className={`pointer-events-none select-none overflow-hidden bg-[#04050A] ${positionClass} ${className}`}
    >
      {/* Layer 1: Subtle Deep-Space Twinkling Starfield Behind the Fluid */}
      <canvas ref={starCanvasRef} className="absolute inset-0 w-full h-full block" />

      {/* Layer 2: Real-Time Interactive WebGL Navier-Stokes Cosmic Fluid Simulation */}
      <canvas ref={fluidCanvasRef} className="absolute inset-0 w-full h-full block opacity-95" />

      {/* Subtle Dark Vignette preserving Purple/Blue Fluid Vibrancy while keeping Foreground UI Crisp */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 48%, rgba(4, 5, 10, 0.22) 0%, rgba(4, 5, 10, 0.30) 58%, rgba(4, 5, 10, 0.58) 100%)',
        }}
      />
    </div>
  );
};

export const GalaxyBackground = React.memo(GalaxyBackgroundComponent);
