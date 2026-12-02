import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  detectSoftwareWebGL,
  disposeObject3DTree,
  scheduleSoftwareAfterDraw,
} from './threeLabUtils';
import {
  OceanPresetId,
  OceanSimParams,
  OceanTelemetry,
  buildGpuOceanUniformPack,
  computeOceanTelemetry,
  computeVesselBuoyancy4Point,
  sampleWaveHeight,
} from './oceanWavePhysics';
import { buildHumanScaleFigure3D, buildOceanPreset3D } from './oceanPresets3D';
import { OceanWindCompassHUD } from './OceanWindCompassHUD';

export interface Custom3DUploadedVessel {
  group: THREE.Group;
  humanAnchor: THREE.Vector3;
  label: string;
  nonce: number;
}

export interface OceanRogueWave3DProps {
  params: OceanSimParams;
  presetId: OceanPresetId;
  running: boolean;
  custom3D: Custom3DUploadedVessel | null;
  onTelemetry: (telemetry: OceanTelemetry) => void;
  onAdvanceRogueAge: (dtSec: number) => void;
}

/* ============================================================================
 * 60 FPS GPU GERSTNER OCEAN GLSL SHADERS (Dramatic North Sea Swells + Whitecaps)
 * Mirrors oceanWavePhysics.ts -> sampleWaveHeight() 1:1 on the GPU!
 * ========================================================================== */

const OCEAN_VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uHs;
  uniform float uWindNorm;
  uniform vec2 uPrimaryDir;
  uniform vec2 uWaveDirs[6];
  uniform vec4 uWaveParams[6]; // x = amp, y = k, z = omega, w = steepness Q
  uniform float uWavePhases[6];
  uniform vec3 uRogueParams;   // x = rogueAmp, y = rogueSign, z = rogueRadius
  uniform vec3 uTsunamiParams; // x = active, y = frontU, z = tsunamiAmp
  uniform float uIsIsland;

  varying vec3 vWorldPos;
  varying vec3 vNormal;
  varying float vWaveY;
  varying float vFoamMask;
  varying float vFogDepth;

  void main() {
    vec2 baseXZ = position.xz;

    // 1. Island shoreline damping & coastal surf ring around (42, 0)
    float islandDamp = 1.0;
    float shoreSurf = 0.0;
    if (uIsIsland > 0.5) {
      float iDist = length(baseXZ - vec2(42.0, 0.0));
      float tShore = clamp((iDist - 13.5) / 8.5, 0.0, 1.0);
      float sShore = tShore * tShore * (3.0 - 2.0 * tShore);
      islandDamp = 0.03 + 0.97 * sShore;
      float surfU = (iDist - 17.5) / 3.1;
      shoreSurf = exp(-surfU * surfU);
    }

    // 2. Smooth distant horizon taper beyond 185 m
    float distOrigin = length(baseXZ);
    float farT = clamp((distOrigin - 185.0) / 145.0, 0.0, 1.0);
    float farScale = 1.0 - 0.62 * farT * farT;
    float envScale = islandDamp * farScale;

    // 3. Multi-octave Gerstner wave sum + analytical tangent/binormal derivatives
    vec3 disp = vec3(0.0);
    vec3 tangentX = vec3(1.0, 0.0, 0.0);
    vec3 tangentZ = vec3(0.0, 0.0, 1.0);
    float crestPinch = 0.0;

    for (int i = 0; i < 6; i++) {
      vec2 d = uWaveDirs[i];
      float A = uWaveParams[i].x * envScale;
      float k = uWaveParams[i].y;
      float omega = uWaveParams[i].z;
      float Q = uWaveParams[i].w;
      float ph = dot(baseXZ, d) * k - omega * uTime + uWavePhases[i];

      float c = cos(ph);
      float s = sin(ph);
      float qa = Q * A;
      float ka = k * A;
      float qka = Q * ka;

      // Trochoidal crest pinching + vertical elevation (matches JS sampleWaveHeight!)
      disp.x -= qa * d.x * s;
      disp.z -= qa * d.y * s;
      disp.y += A * c;

      // Analytical partial derivatives ∂P/∂x and ∂P/∂z
      tangentX.x -= qka * d.x * d.x * c;
      tangentX.y -= ka * d.x * s;
      tangentX.z -= qka * d.x * d.y * c;

      tangentZ.x -= qka * d.x * d.y * c;
      tangentZ.y -= ka * d.y * s;
      tangentZ.z -= qka * d.y * d.y * c;

      crestPinch += qka * max(0.0, c);
    }

    // 4. Focused Rogue Wave / Rogue Hole Gaussian crest + flanking side troughs
    float rogueAmp = uRogueParams.x * envScale;
    if (rogueAmp > 0.005) {
      float rogueSign = uRogueParams.y;
      float rad = max(8.0, uRogueParams.z);
      float invR2 = 1.0 / (rad * rad);
      float r2 = dot(baseXZ, baseXZ);
      float core = exp(-r2 * invR2);

      float r = sqrt(r2 + 0.0001);
      float ringCenter = rad * 1.28;
      float ringWidth = rad * 0.56;
      float ringDiff = (r - ringCenter) / ringWidth;
      float ring = exp(-ringDiff * ringDiff);

      float yRogue = rogueSign * rogueAmp * (core - 0.30 * ring);
      disp.y += yRogue;

      // Exact radial partial derivatives for crisp Rogue Wave normal shading
      float dCoreDr = -2.0 * r * invR2 * core;
      float dRingDr = -2.0 * ringDiff / ringWidth * ring;
      float dYdr = rogueSign * rogueAmp * (dCoreDr - 0.30 * dRingDr);
      tangentX.y += dYdr * (baseXZ.x / r);
      tangentZ.y += dYdr * (baseXZ.y / r);

      crestPinch += max(0.0, rogueSign) * core * 0.72;
    }

    // 5. Advancing Tsunami Shoaling Bore along primary wind vector
    if (uTsunamiParams.x > 0.5) {
      float tAmp = uTsunamiParams.z * envScale;
      float rogueSign = uRogueParams.y;
      float uProj = dot(baseXZ, uPrimaryDir);
      float du = uProj - uTsunamiParams.y;
      float asymW = du > 0.0 ? 11.5 : 26.0;
      float bore = tAmp * exp(-(du * du) / (asymW * asymW));
      float dbD = (du - 16.0) / 11.5;
      float drawback = -tAmp * 0.24 * exp(-dbD * dbD);
      disp.y += rogueSign * (bore + drawback);

      float dBoreDu = bore * (-2.0 * du / (asymW * asymW));
      float dDrawDu = drawback * (-2.0 * dbD / 11.5);
      float dTotalDu = rogueSign * (dBoreDu + dDrawDu);
      tangentX.y += dTotalDu * uPrimaryDir.x;
      tangentZ.y += dTotalDu * uPrimaryDir.y;

      crestPinch += clamp(bore / max(4.0, tAmp), 0.0, 1.0) * 0.85;
    }

    vec3 displaced = vec3(baseXZ.x + disp.x, disp.y, baseXZ.y + disp.z);
    // Right-handed upward normal: cross(∂P/∂z, ∂P/∂x) -> (0, +1, 0) for flat water
    vec3 analyticNormal = normalize(cross(tangentZ, tangentX));

    // Whitecap foam mask from Gerstner crest pinch, steep slopes, elevation & coastal surf
    float slopeSteep = 1.0 - clamp(analyticNormal.y, 0.0, 1.0);
    float crestHeightNorm = clamp(disp.y / max(2.8, uHs * 0.82), 0.0, 1.6);
    float foam =
      smoothstep(0.24, 0.78, crestPinch) * (0.55 + 0.45 * uWindNorm) +
      smoothstep(0.07, 0.34, slopeSteep) * 0.72 +
      smoothstep(0.42, 1.18, crestHeightNorm) * 0.58 +
      shoreSurf * 0.92;
    vFoamMask = clamp(foam * step(0.05, islandDamp), 0.0, 1.0);

    vWaveY = disp.y;
    vNormal = analyticNormal;

    vec4 worldPosition = modelMatrix * vec4(displaced, 1.0);
    vWorldPos = worldPosition.xyz;
    vec4 mvPosition = viewMatrix * worldPosition;
    vFogDepth = -mvPosition.z;

    gl_Position = projectionMatrix * mvPosition;
  }
`;

const OCEAN_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uHs;
  uniform float uWindNorm;
  uniform vec2 uPrimaryDir;
  uniform vec3 uFogColor;
  uniform float uFogDensity;
  uniform vec3 uSunDir;
  uniform vec3 uRimDir;

  varying vec3 vWorldPos;
  varying vec3 vNormal;
  varying float vWaveY;
  varying float vFoamMask;
  varying float vFogDepth;

  // Lightweight procedural value noise for organic North Sea whitecap foam & wind streaks
  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  float fbmFoam(vec2 p) {
    float v = 0.58 * vnoise(p);
    v += 0.28 * vnoise(p * 2.15 + vec2(3.7, -2.1));
    v += 0.14 * vnoise(p * 4.4 - vec2(1.4, 5.2));
    return v;
  }

  void main() {
    vec3 N = normalize(vNormal);
    vec3 V = normalize(cameraPosition - vWorldPos);
    vec3 L = normalize(uSunDir);
    vec3 RDir = normalize(uRimDir);

    // Subtle micro-ripple normal perturbation advected in exact wind direction
    vec2 drift = uPrimaryDir * (uTime * (1.8 + 2.4 * uWindNorm));
    vec2 rippleUv = vWorldPos.xz * 0.16 - drift * 0.35;
    float nA = vnoise(rippleUv);
    float nB = vnoise(rippleUv * 1.9 + vec2(7.3, -4.1));
    N = normalize(N + vec3((nA - 0.5) * 0.14, 0.0, (nB - 0.5) * 0.14));

    float NdotV = max(dot(N, V), 0.001);
    float NdotL = max(dot(N, L), 0.0);

    // 1. Dramatic North Sea Base Water Gradient (Deep Midnight Trough -> Pelagic Slate -> Teal Crest)
    float hNorm = clamp(vWaveY / max(3.2, uHs * 0.85), -1.0, 1.4);
    vec3 colTrough = vec3(0.014, 0.055, 0.125);
    vec3 colMid    = vec3(0.032, 0.150, 0.275);
    vec3 colSlope  = vec3(0.045, 0.320, 0.435);
    vec3 colTeal   = vec3(0.115, 0.620, 0.715);

    vec3 waterColor = mix(colTrough, colMid, smoothstep(-0.95, 0.15, hNorm));
    waterColor = mix(waterColor, colSlope, smoothstep(0.10, 0.78, hNorm));

    // Diffuse moonlight + North Sea hemisphere ambient
    vec3 litWater = waterColor * (0.48 + 0.82 * NdotL);

    // 2. Translucent Teal Subsurface Scattering on Thin Elevated Wave Crests
    float backScatter = pow(max(0.0, dot(V, normalize(-L + N * 0.55))), 3.0);
    float crestThin = smoothstep(0.15, 1.15, hNorm) * (0.45 + 0.55 * (1.0 - NdotV));
    litWater += colTeal * (backScatter * 0.42 + crestThin * 0.40);

    // 3. Schlick Fresnel Sky Reflection (Stormy Moonlit North Sea Horizon)
    float fresnel = 0.03 + 0.97 * pow(1.0 - NdotV, 4.4);
    vec3 reflDir = reflect(-V, N);
    float skyGrad = smoothstep(-0.05, 0.65, reflDir.y);
    vec3 skyReflect = mix(vec3(0.065, 0.165, 0.285), vec3(0.18, 0.36, 0.54), skyGrad);
    litWater = mix(litWater, skyReflect, fresnel * 0.72);

    // 4. Crisp Dual Specular Highlights (Moonlight Break + Cyan Storm Rim)
    vec3 Hsun = normalize(L + V);
    float specSun = pow(max(dot(N, Hsun), 0.0), 110.0) * 1.35;
    float specBroad = pow(max(dot(N, Hsun), 0.0), 18.0) * 0.22;
    vec3 Hrim = normalize(RDir + V);
    float specRim = pow(max(dot(N, Hrim), 0.0), 36.0) * 0.34;
    litWater += vec3(0.84, 0.94, 1.0) * (specSun + specBroad) + vec3(0.22, 0.74, 0.96) * specRim;

    // 5. Procedural Whitecap Foam + Wind-Driven Streak Lines along Steep Crests
    vec2 windPerp = vec2(-uPrimaryDir.y, uPrimaryDir.x);
    vec2 foamCoord = vec2(
      dot(vWorldPos.xz, uPrimaryDir) * 0.095 - uTime * (0.28 + 0.42 * uWindNorm),
      dot(vWorldPos.xz, windPerp) * 0.24
    );
    float foamNoise = fbmFoam(foamCoord);
    float foamDetail = smoothstep(0.24, 0.74, vFoamMask * 1.15 + (foamNoise - 0.46) * 0.68);
    // Faint wind-driven foam lanes across stormy seas at higher Beaufort knots
    float windStreaks = smoothstep(0.68, 0.92, foamNoise) * uWindNorm * 0.22 * smoothstep(-0.2, 0.6, hNorm);
    float totalFoam = clamp(foamDetail * 0.92 + windStreaks, 0.0, 0.95);

    vec3 foamColor = vec3(0.89, 0.96, 1.0) * (0.72 + 0.36 * NdotL);
    vec3 finalColor = mix(litWater, foamColor, totalFoam);

    // 6. Seamless Exponential Horizon Fog (Matches Three.js FogExp2 exactly)
    float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * vFogDepth * vFogDepth);
    finalColor = mix(finalColor, uFogColor, clamp(fogFactor, 0.0, 1.0));

    gl_FragColor = vec4(finalColor, 1.0);
  }
`;

/**
 * Build a sleek floating 3D wind vector arrow aligned along local +X (pointing in travel direction).
 */
function buildFloatingWindArrow3D(colorHex: number): THREE.Group {
  const arrow = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0.82,
    depthWrite: false,
  });

  const shaftGeo = new THREE.CylinderGeometry(0.24, 0.16, 11.5, 8);
  shaftGeo.rotateZ(-Math.PI / 2);
  const shaft = new THREE.Mesh(shaftGeo, mat);
  shaft.position.x = -1.8;

  const headGeo = new THREE.ConeGeometry(1.15, 3.8, 10);
  headGeo.rotateZ(-Math.PI / 2);
  const head = new THREE.Mesh(headGeo, mat);
  head.position.x = 5.4;

  const glowMat = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0.26,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const finGeo = new THREE.PlaneGeometry(6.4, 2.2);
  finGeo.rotateX(-Math.PI / 2);
  const fin = new THREE.Mesh(finGeo, glowMat);
  fin.position.x = -2.2;

  arrow.add(shaft, head, fin);
  return arrow;
}

/**
 * Build a stormy vertical-gradient horizon sky dome blending seamlessly into North Sea FogExp2.
 */
function buildStormSkyDome(): THREE.Mesh {
  const geo = new THREE.SphereGeometry(480, 28, 18);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const cols = new Float32Array(pos.count * 3);
  const horizonCol = new THREE.Color(0x081628);
  const midSkyCol = new THREE.Color(0x050e1c);
  const zenithCol = new THREE.Color(0x02060e);
  const moonBreakCol = new THREE.Color(0x16314f);
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const len = Math.max(1, Math.hypot(x, y, z));
    const ny = y / len;
    const nx = x / len;
    const nz = z / len;

    if (ny <= 0.05) {
      tmp.copy(horizonCol);
    } else if (ny < 0.35) {
      tmp.lerpColors(horizonCol, midSkyCol, (ny - 0.05) / 0.3);
    } else {
      tmp.lerpColors(midSkyCol, zenithCol, Math.min(1, (ny - 0.35) / 0.55));
    }

    const moonDot = Math.max(0, nx * -0.58 + ny * 0.62 + nz * 0.52);
    if (moonDot > 0.72) {
      const halo = Math.pow((moonDot - 0.72) / 0.28, 2.2) * 0.65;
      tmp.lerp(moonBreakCol, halo);
    }
    cols[i * 3] = tmp.r;
    cols[i * 3 + 1] = tmp.g;
    cols[i * 3 + 2] = tmp.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  const mat = new THREE.MeshBasicMaterial({
    vertexColors: true,
    side: THREE.BackSide,
    fog: false,
    depthWrite: false,
  });
  return new THREE.Mesh(geo, mat);
}

/**
 * 60 FPS GPU-Accelerated 3D Ocean & Rogue Wave Hydrodynamics Viewport (Three.js):
 *  - Custom GLSL ShaderMaterial handles 100% of multi-octave Gerstner swells, analytical normals,
 *    dramatic North Sea subsurface scattering, whitecap foam, and exponential horizon fog on the GPU.
 *  - Single shared unit wind direction vector strictly synchronizes GPU wave travel, 3D floating wind
 *    arrows, lightweight rain streaks (<= 90 lines), and the top-right Compass HUD.
 *  - Fast JS sampleWaveHeight(x, z, t) mirrors the GPU shader 1:1 to drive lively 4-point hull
 *    buoyancy (bow, stern, port, starboard) for Perahu Sampan & Kapal Kargo.
 */
export const OceanRogueWave3D: React.FC<OceanRogueWave3DProps> = ({
  params,
  presetId,
  running,
  custom3D,
  onTelemetry,
  onAdvanceRogueAge,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);

  const stateRef = useRef({
    params,
    presetId,
    running,
    custom3D,
    onTelemetry,
    onAdvanceRogueAge,
  });
  stateRef.current = {
    params,
    presetId,
    running,
    custom3D,
    onTelemetry,
    onAdvanceRogueAge,
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let disposed = false;
    let frameId = 0;
    const isSoftwareGl = detectSoftwareWebGL();

    const width = Math.max(320, container.clientWidth);
    const height = Math.max(340, container.clientHeight);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    // Strict pixel ratio cap (<= 1.5) for rock-solid 60 FPS across Retina / HiDPI displays
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const FOG_COLOR_HEX = 0x081628;
    const FOG_DENSITY = 0.0049;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(FOG_COLOR_HEX);
    scene.fog = new THREE.FogExp2(FOG_COLOR_HEX, FOG_DENSITY);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(44, width / height, 0.6, 950);
    camera.position.set(-50, 26, 66);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.minDistance = 16;
    controls.maxDistance = 190;
    controls.maxPolarAngle = Math.PI * 0.478;
    controls.target.set(0, 8, 0);
    controls.update();

    // Stormy North Sea 3-Point Lighting Rig for Vessels, Oil Rig & Lighthouse
    const hemiLight = new THREE.HemisphereLight(0x648cb8, 0x051120, 1.18);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xd6eeff, 2.35);
    keyLight.position.set(-70, 92, 52);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 10;
    keyLight.shadow.camera.far = 260;
    keyLight.shadow.camera.left = -85;
    keyLight.shadow.camera.right = 85;
    keyLight.shadow.camera.top = 85;
    keyLight.shadow.camera.bottom = -85;
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.15);
    rimLight.position.set(82, 34, -68);
    scene.add(rimLight);

    const skyDome = buildStormSkyDome();
    scene.add(skyDome);

    // Vast deep seabed far below
    const seabedGeo = new THREE.PlaneGeometry(720, 720, 1, 1);
    seabedGeo.rotateX(-Math.PI / 2);
    const seabedMat = new THREE.MeshStandardMaterial({
      color: 0x030a15,
      roughness: 0.96,
      metalness: 0.02,
    });
    const seabedMesh = new THREE.Mesh(seabedGeo, seabedMat);
    seabedMesh.position.y = -62;
    scene.add(seabedMesh);

    // VAST 640 m × 640 m Radial-Dense Ocean Geometry (STATIC on CPU — 100% displaced on GPU!)
    const segs = isSoftwareGl ? 92 : 148;
    const oceanGeo = new THREE.PlaneGeometry(2, 2, segs, segs);
    oceanGeo.rotateX(-Math.PI / 2);
    const posAttr = oceanGeo.attributes.position as THREE.BufferAttribute;
    const warpCoord = (u: number) => {
      const a = Math.abs(u);
      return Math.sign(u) * (0.34 * a + 0.66 * Math.pow(a, 2.2)) * 320;
    };
    for (let i = 0; i < posAttr.count; i++) {
      posAttr.setXYZ(i, warpCoord(posAttr.getX(i)), 0, warpCoord(posAttr.getZ(i)));
    }
    posAttr.needsUpdate = true;

    // Pre-allocated uniform arrays (zero per-frame GC allocations!)
    const uWaveDirs = Array.from({ length: 6 }, () => new THREE.Vector2(1, 0));
    const uWaveParams = Array.from({ length: 6 }, () => new THREE.Vector4(1, 0.1, 1, 0.3));
    const uWavePhases = [0, 0, 0, 0, 0, 0];

    const oceanUniforms = {
      uTime: { value: 0 },
      uHs: { value: 11.8 },
      uWindNorm: { value: 0.8 },
      uPrimaryDir: { value: new THREE.Vector2(1, 0) },
      uWaveDirs: { value: uWaveDirs },
      uWaveParams: { value: uWaveParams },
      uWavePhases: { value: uWavePhases },
      uRogueParams: { value: new THREE.Vector3(0, 1, 19) },
      uTsunamiParams: { value: new THREE.Vector3(0, -90, 0) },
      uIsIsland: { value: 0 },
      uFogColor: { value: new THREE.Color(FOG_COLOR_HEX) },
      uFogDensity: { value: FOG_DENSITY },
      uSunDir: { value: new THREE.Vector3(-70, 92, 52).normalize() },
      uRimDir: { value: new THREE.Vector3(82, 34, -68).normalize() },
    };

    const oceanMat = new THREE.ShaderMaterial({
      uniforms: oceanUniforms,
      vertexShader: OCEAN_VERTEX_SHADER,
      fragmentShader: OCEAN_FRAGMENT_SHADER,
      side: THREE.FrontSide,
    });
    const oceanMesh = new THREE.Mesh(oceanGeo, oceanMat);
    oceanMesh.frustumCulled = false;
    scene.add(oceanMesh);

    // Floating 3D Surface Wind Vector Arrows (3 Cyan Storm A / Primary + 3 Amber Storm B for Crossing Seas)
    const windArrowsGroup = new THREE.Group();
    scene.add(windArrowsGroup);
    const primaryArrows: THREE.Group[] = [];
    const secondaryArrows: THREE.Group[] = [];
    for (let i = 0; i < 3; i++) {
      const a = buildFloatingWindArrow3D(0x38bdf8);
      primaryArrows.push(a);
      windArrowsGroup.add(a);
      const b = buildFloatingWindArrow3D(0xf59e0b);
      secondaryArrows.push(b);
      windArrowsGroup.add(b);
    }

    // Active Marine Vessel / Structure Root
    const vesselPivot = new THREE.Group();
    scene.add(vesselPivot);

    const humanFigure = buildHumanScaleFigure3D();
    vesselPivot.add(humanFigure);

    let activeBuiltPresetKey = '';
    let activePresetMesh: THREE.Group | null = null;
    let activeRotatingBeam: THREE.Object3D | undefined;
    let isUploadedRef = false;
    let smoothHeave = 0;
    let smoothPitch = 0;
    let smoothRoll = 0;

    const rebuildActivePreset = (preset: OceanPresetId, uploaded: Custom3DUploadedVessel | null) => {
      const key =
        preset === 'custom' && uploaded ? `custom_${uploaded.nonce}` : `preset_${preset}`;
      if (key === activeBuiltPresetKey) return;
      activeBuiltPresetKey = key;

      if (activePresetMesh) {
        vesselPivot.remove(activePresetMesh);
        if (!isUploadedRef) {
          disposeObject3DTree(activePresetMesh);
        }
        activePresetMesh = null;
        activeRotatingBeam = undefined;
      }

      if (preset === 'custom' && uploaded) {
        isUploadedRef = true;
        activePresetMesh = uploaded.group;
        vesselPivot.add(activePresetMesh);
        humanFigure.position.copy(uploaded.humanAnchor);
      } else {
        isUploadedRef = false;
        const safePreset = preset === 'custom' ? 'oil_rig' : preset;
        const built = buildOceanPreset3D(safePreset);
        activePresetMesh = built.group;
        activeRotatingBeam = built.rotatingBeam;
        vesselPivot.add(activePresetMesh);
        humanFigure.position.copy(built.humanAnchor);
      }

      if (preset === 'island_lighthouse') {
        vesselPivot.position.set(42, 0, 0);
        controls.target.set(18, 12, 0);
      } else if (preset === 'sampan') {
        vesselPivot.position.set(0, 0, 0);
        controls.target.set(0, 3.5, 0);
      } else {
        vesselPivot.position.set(0, 0, 0);
        controls.target.set(0, 10, 0);
      }
      vesselPivot.rotation.set(0, 0, 0);
      smoothHeave = 0;
      smoothPitch = 0;
      smoothRoll = 0;
    };

    rebuildActivePreset(stateRef.current.presetId, stateRef.current.custom3D);

    // Lightweight Directional 3D Storm Wind & Rain Streaks (Single BufferGeometry, <= 90 lines!)
    const streakCount = isSoftwareGl ? 56 : 84;
    const streakOrigins = new Float32Array(streakCount * 3);
    const streakLengths = new Float32Array(streakCount);
    const streakPositions = new Float32Array(streakCount * 6);
    for (let i = 0; i < streakCount; i++) {
      streakOrigins[i * 3] = (Math.random() - 0.5) * 180;
      streakOrigins[i * 3 + 1] = 2 + Math.random() * 54;
      streakOrigins[i * 3 + 2] = (Math.random() - 0.5) * 180;
      streakLengths[i] = 3.0 + Math.random() * 4.2;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(streakPositions, 3));
    const rainMat = new THREE.LineBasicMaterial({
      color: 0xcbe6ff,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
    });
    const rainLines = new THREE.LineSegments(rainGeo, rainMat);
    scene.add(rainLines);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    let lastTs = performance.now();
    let simTime = 0;
    let lastHudEmit = 0;

    const handleResize = () => {
      if (!mountRef.current || disposed) return;
      const w = Math.max(320, mountRef.current.clientWidth);
      const h = Math.max(340, mountRef.current.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    const onContextLost = (e: Event) => {
      e.preventDefault();
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    const tick = () => {
      if (disposed) return;

      const now = performance.now();
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;

      const {
        params: p,
        presetId: preset,
        running: isRun,
        custom3D: c3d,
        onTelemetry: emitHud,
        onAdvanceRogueAge: tickAge,
      } = stateRef.current;

      rebuildActivePreset(preset, c3d);
      humanFigure.visible = p.showHumanScale;

      if (isRun) {
        simTime += dt;
        if (p.roguePulseAgeSec !== null) {
          tickAge(dt);
        }
      }

      // 1. Update GPU Ocean Shader Uniforms (ZERO CPU vertex loop or normal recomputation!)
      const pack = buildGpuOceanUniformPack(simTime, p, preset);
      oceanUniforms.uTime.value = simTime;
      oceanUniforms.uHs.value = pack.hsM;
      oceanUniforms.uWindNorm.value = pack.windNorm;
      oceanUniforms.uPrimaryDir.value.set(pack.primaryDirX, pack.primaryDirZ);
      for (let i = 0; i < 6; i++) {
        const w = pack.waves[i];
        uWaveDirs[i].set(w.dirX, w.dirZ);
        uWaveParams[i].set(w.amp, w.k, w.omega, w.steepness);
        uWavePhases[i] = w.phase;
      }
      oceanUniforms.uRogueParams.value.set(pack.rogueAmp, pack.rogueSign, pack.rogueRadius);
      oceanUniforms.uTsunamiParams.value.set(pack.tsunamiActive, pack.tsunamiFrontU, pack.tsunamiAmp);
      oceanUniforms.uIsIsland.value = pack.isIsland;

      // 2. Live 4-Point Buoyancy (Bow, Stern, Port, Starboard) for Perahu Sampan & Kapal Kargo
      // Mirrors the exact GPU shader wave height so hull visibly rides, pitches & plunges on every wave!
      const isFixed = preset === 'oil_rig' || preset === 'island_lighthouse';
      if (isFixed) {
        vesselPivot.position.y = 0;
        vesselPivot.rotation.set(0, 0, 0);
      } else {
        const buoy = computeVesselBuoyancy4Point(
          vesselPivot.position.x,
          vesselPivot.position.z,
          simTime,
          pack,
          preset
        );
        // Sampan reacts snappily to steep crests & troughs; Cargo Ship carries heavier inertia
        const responseRate = preset === 'sampan' ? 12.5 : 7.5;
        const damp = 1 - Math.exp(-responseRate * dt);
        smoothHeave += (buoy.heaveM - smoothHeave) * damp;
        smoothPitch += (buoy.pitchRad - smoothPitch) * damp;
        smoothRoll += (buoy.rollRad - smoothRoll) * damp;
        vesselPivot.position.y = smoothHeave;
        // Bow sits along +X -> positive pitch lifts bow (+rotation.z); Starboard sits along +Z -> positive roll lifts +Z (-rotation.x)
        vesselPivot.rotation.z = smoothPitch;
        vesselPivot.rotation.x = -smoothRoll;
      }

      // Smoothly rotate lighthouse volumetric spotlight beam around lantern Y axis
      if (activeRotatingBeam && isRun) {
        activeRotatingBeam.rotation.y += dt * 0.95;
      }

      // 3. Throttled Ocean Telemetry HUD (every ~120 ms — zero frame-rate impact)
      if (now - lastHudEmit > 120) {
        lastHudEmit = now;
        const telemetry = computeOceanTelemetry(simTime, p, preset);
        emitHud(telemetry);
      }

      // 4. Synchronize 3D Floating Wind Arrows with the EXACT same dir1 / dir2 vectors feeding the GPU shader
      const isCrossing = p.mode === 'crossing_seas' && p.crossingAngleDeg > 0;
      const glideSpeed = 6.5 + pack.windNorm * 18.0;
      const anchorCenterX = preset === 'island_lighthouse' ? 12 : 0;

      // Storm A / Primary Cyan Arrows along (pack.dir1X, pack.dir1Z)
      const yawA = Math.atan2(-pack.dir1Z, pack.dir1X);
      const perpAX = -pack.dir1Z;
      const perpAZ = pack.dir1X;
      const lateralSlotsA = isCrossing ? [-26, -42, -56] : [-38, 0, 38];
      for (let i = 0; i < 3; i++) {
        const arr = primaryArrows[i];
        arr.visible = true;
        const alongOffset = (((simTime * glideSpeed + i * 32) % 96) - 48);
        const lat = lateralSlotsA[i];
        const ax = anchorCenterX + pack.dir1X * alongOffset + perpAX * lat;
        const az = pack.dir1Z * alongOffset + perpAZ * lat;
        const surfY = sampleWaveHeight(ax, az, simTime, pack);
        arr.position.set(ax, Math.max(5.5, surfY + 6.5), az);
        arr.rotation.set(0, yawA, 0);
        const s = 0.85 + pack.windNorm * 0.45;
        arr.scale.set(s, s, s);
      }

      // Storm B Amber Arrows along (pack.dir2X, pack.dir2Z) in Crossing Seas mode
      const yawB = Math.atan2(-pack.dir2Z, pack.dir2X);
      const perpBX = -pack.dir2Z;
      const perpBZ = pack.dir2X;
      const lateralSlotsB = [26, 42, 56];
      for (let i = 0; i < 3; i++) {
        const arr = secondaryArrows[i];
        arr.visible = isCrossing;
        if (!isCrossing) continue;
        const alongOffset = (((simTime * glideSpeed + i * 32 + 16) % 96) - 48);
        const lat = lateralSlotsB[i];
        const ax = anchorCenterX + pack.dir2X * alongOffset + perpBX * lat;
        const az = pack.dir2Z * alongOffset + perpBZ * lat;
        const surfY = sampleWaveHeight(ax, az, simTime, pack);
        arr.position.set(ax, Math.max(5.5, surfY + 6.5), az);
        arr.rotation.set(0, yawB, 0);
        const s = 0.85 + pack.windNorm * 0.45;
        arr.scale.set(s, s, s);
      }

      // 5. Animate Lightweight Rain/Wind Streaks (<= 90 lines) strictly along (pack.primaryDirX, pack.primaryDirZ)
      const horizSpeed = 12 + pack.windNorm * 56;
      const fallSpeed = 24 + pack.windNorm * 22;
      const vx = pack.primaryDirX * horizSpeed;
      const vz = pack.primaryDirZ * horizSpeed;
      const streakTimeFactor = 0.085 + pack.windNorm * 0.045;
      rainMat.opacity = 0.16 + pack.windNorm * 0.34;
      const streakAttr = rainGeo.attributes.position as THREE.BufferAttribute;

      for (let i = 0; i < streakCount; i++) {
        let ox = streakOrigins[i * 3];
        let oy = streakOrigins[i * 3 + 1];
        let oz = streakOrigins[i * 3 + 2];
        if (isRun) {
          ox += vx * dt;
          oy -= fallSpeed * dt;
          oz += vz * dt;
          if (ox > 95) ox -= 190;
          if (ox < -95) ox += 190;
          if (oz > 95) oz -= 190;
          if (oz < -95) oz += 190;
          if (oy < 0.5) oy = 40 + (i % 18) * 1.1;
          streakOrigins[i * 3] = ox;
          streakOrigins[i * 3 + 1] = oy;
          streakOrigins[i * 3 + 2] = oz;
        }
        const lenScale = streakLengths[i] * streakTimeFactor;
        const baseIdx = i * 2;
        streakAttr.setXYZ(baseIdx, ox, oy, oz);
        streakAttr.setXYZ(
          baseIdx + 1,
          ox - vx * lenScale,
          oy + fallSpeed * lenScale,
          oz - vz * lenScale
        );
      }
      streakAttr.needsUpdate = true;

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        scheduleSoftwareAfterDraw(
          renderer,
          () => disposed,
          (id) => {
            frameId = id;
          },
          tick
        );
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', handleResize);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      controls.dispose();
      envTex.dispose();
      if (activePresetMesh && !isUploadedRef) {
        disposeObject3DTree(activePresetMesh);
      }
      disposeObject3DTree(humanFigure);
      disposeObject3DTree(windArrowsGroup);
      oceanGeo.dispose();
      oceanMat.dispose();
      seabedGeo.dispose();
      seabedMat.dispose();
      skyDome.geometry.dispose();
      (skyDome.material as THREE.Material).dispose();
      rainGeo.dispose();
      rainMat.dispose();
      renderer.dispose();
    };
  }, []);

  return (
    <div className="relative w-full h-[440px] sm:h-[490px] rounded-2xl overflow-hidden border border-white/12 bg-[#081628]">
      <div ref={mountRef} className="w-full h-full" />
      {/* Top-Left Camera Hint (solid dark surface — zero backdrop-blur over WebGL) */}
      <div className="pointer-events-none absolute top-3 left-3 px-2.5 py-1 rounded-lg bg-[#071120]/90 border border-white/12 text-[10.5px] font-mono text-[#BAE6FD]">
        Laut Utara 3D · GPU Gerstner 60 FPS · Drag Orbit · Scroll Zoom
      </div>
      {/* Top-Right Wind Direction Compass HUD */}
      <OceanWindCompassHUD params={params} />
    </div>
  );
};
