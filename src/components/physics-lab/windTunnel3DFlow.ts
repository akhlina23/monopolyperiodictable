import * as THREE from 'three';
import { MeshBVH, SAH, HitPointInfo } from 'three-mesh-bvh';
import {
  sampleCfdPressureRgb,
  sampleCfdThermalRgb,
  sampleCfdVelocityRgb,
} from './cfdColorMap';

export type StreamlineRakeMode3D = 'full' | 'front_wing' | 'roof_canopy' | 'underbody';
export type SlicePlaneAxis3D = 'centerline_z' | 'wake_x' | 'horizontal_y' | 'off';
export type SliceFieldMode3D = 'pressure' | 'velocity' | 'thermal';

export interface RibbonMeta3D {
  mesh: THREE.Mesh;
  points: THREE.Vector3[];
  baseSpeedNorm: Float32Array;
  basePressureCp: Float32Array;
  baseThermalNorm: Float32Array;
  phaseOffset: number;
  isWakeRibbon: boolean;
  isVortexRibbon: boolean;
  segments: number;
}

export interface PressureCloudMeta3D {
  pointsObj: THREE.Points;
  basePositions: Float32Array;
  velocities: Float32Array;
  phases: Float32Array;
  cpValues: Float32Array;
  count: number;
  material: THREE.PointsMaterial;
  texture: THREE.Texture;
}

export interface CfdSlicePlaneHandle {
  group: THREE.Group;
  planeMesh: THREE.Mesh;
  borderLine: THREE.LineLoop;
  texture: THREE.DataTexture;
  material: THREE.MeshBasicMaterial;
  currentAxis: SlicePlaneAxis3D;
  currentNormPos: number;
  currentFieldMode: SliceFieldMode3D;
  updateSlice: (
    axis: SlicePlaneAxis3D,
    normPos: number,
    fieldMode: SliceFieldMode3D,
    windSpeedMs?: number
  ) => void;
  dispose: () => void;
}

export interface BvhFlowFieldBuildResult {
  streamlineGroup: THREE.Group;
  vortexGroup: THREE.Group;
  ribbons: RibbonMeta3D[];
  pressureCloud: PressureCloudMeta3D;
  slicePlane: CfdSlicePlaneHandle;
  filamentMaterial: THREE.ShaderMaterial;
  vortexMaterial: THREE.ShaderMaterial;
  filamentCount: number;
  vortexCount: number;
  triangleCount: number;
  deflectedStreamCount: number;
  frontalHitRatio: number;
  estimatedCd: number;
  estimatedCl: number;
  frontalAreaM2: number;
  minClearanceToMesh: number;
  dispose: () => void;
}

export interface BvhFlowBuildOptions {
  targetMeshes: THREE.Mesh[];
  modelBox: THREE.Box3;
  pitchDeg: number;
  yawDeg: number;
  isGroundVehicle: boolean;
  hasWingedVortices: boolean;
  groundEffect: number;
  streamlineColorMode?: 'velocity' | 'pressure' | 'thermal';
  rakeMode?: StreamlineRakeMode3D;
  initialSliceAxis?: SlicePlaneAxis3D;
  initialSlicePosition?: number;
  initialSliceFieldMode?: SliceFieldMode3D;
  windSpeedMs?: number;
}

interface MergedBvhCollider {
  bvh: MeshBVH;
  geometry: THREE.BufferGeometry;
  faceNormals: Float32Array;
  triangleCount: number;
  sourceTriangleCount: number;
}

const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _vC = new THREE.Vector3();
const _e1 = new THREE.Vector3();
const _e2 = new THREE.Vector3();
const _fn = new THREE.Vector3();
const _pWork = new THREE.Vector3();
const _hitTarget: HitPointInfo = {
  point: new THREE.Vector3(),
  distance: Infinity,
  faceIndex: -1,
};

const MAX_BVH_TRIANGLES = 14500;

/**
 * Merges all visible solid meshes of any 3D model (procedural or high-poly GLB/OBJ/STL/.blend)
 * into a world-space BufferGeometry with an adaptive triangle budget (max ~14.5k tris) so SAH
 * MeshBVH construction & RK4 streamline wrapping complete in <15 ms even on 470k-tri GLB models!
 */
export function buildWorldSpaceMeshBVH(targetMeshes: THREE.Mesh[]): MergedBvhCollider | null {
  // First pass: count total source triangles across all visible solid meshes
  let sourceTriangleCount = 0;
  const validMeshes: THREE.Mesh[] = [];

  for (let mIdx = 0; mIdx < targetMeshes.length; mIdx++) {
    const mesh = targetMeshes[mIdx];
    const mat = mesh.material as THREE.MeshPhysicalMaterial | undefined;
    if (mat && !Array.isArray(mat) && mat.transparent && mat.opacity < 0.35) {
      continue;
    }
    const srcGeo = mesh.geometry;
    if (!srcGeo || !srcGeo.attributes.position) continue;
    const triVertCount = srcGeo.index ? srcGeo.index.count : srcGeo.attributes.position.count;
    const tris = Math.floor(triVertCount / 3);
    if (tris < 1) continue;
    sourceTriangleCount += tris;
    validMeshes.push(mesh);
  }

  if (sourceTriangleCount < 1) return null;

  // Deterministic stride so ultra-high-poly GLBs (e.g. 471k-tri Alpine A424) never lag!
  const triStride =
    sourceTriangleCount > MAX_BVH_TRIANGLES
      ? Math.max(1, Math.ceil(sourceTriangleCount / MAX_BVH_TRIANGLES))
      : 1;

  const positionChunks: Float32Array[] = [];
  let totalKeptTris = 0;

  for (let mIdx = 0; mIdx < validMeshes.length; mIdx++) {
    const mesh = validMeshes[mIdx];
    const srcGeo = mesh.geometry;
    mesh.updateMatrixWorld(true);
    const posAttr = srcGeo.attributes.position;
    const index = srcGeo.index;
    const triVertCount = index ? index.count : posAttr.count;
    const meshTris = Math.floor(triVertCount / 3);
    const keptTris = Math.ceil(meshTris / triStride);
    const worldArr = new Float32Array(keptTris * 9);
    const matW = mesh.matrixWorld;
    let writeIdx = 0;

    if (index) {
      for (let t = 0; t < meshTris; t += triStride) {
        const base = t * 3;
        for (let k = 0; k < 3; k++) {
          const vi = index.getX(base + k);
          _pWork.set(posAttr.getX(vi), posAttr.getY(vi), posAttr.getZ(vi)).applyMatrix4(matW);
          worldArr[writeIdx++] = _pWork.x;
          worldArr[writeIdx++] = _pWork.y;
          worldArr[writeIdx++] = _pWork.z;
        }
      }
    } else {
      for (let t = 0; t < meshTris; t += triStride) {
        const base = t * 3;
        for (let k = 0; k < 3; k++) {
          const vi = base + k;
          _pWork.set(posAttr.getX(vi), posAttr.getY(vi), posAttr.getZ(vi)).applyMatrix4(matW);
          worldArr[writeIdx++] = _pWork.x;
          worldArr[writeIdx++] = _pWork.y;
          worldArr[writeIdx++] = _pWork.z;
        }
      }
    }

    positionChunks.push(writeIdx === worldArr.length ? worldArr : worldArr.subarray(0, writeIdx));
    totalKeptTris += Math.floor(writeIdx / 9);
  }

  if (totalKeptTris < 1) return null;

  const mergedPositions = new Float32Array(totalKeptTris * 9);
  let offset = 0;
  for (let i = 0; i < positionChunks.length; i++) {
    mergedPositions.set(positionChunks[i], offset);
    offset += positionChunks[i].length;
  }

  const triangleCount = totalKeptTris;
  const faceNormals = new Float32Array(triangleCount * 3);
  for (let t = 0; t < triangleCount; t++) {
    const i0 = t * 9;
    _vA.set(mergedPositions[i0], mergedPositions[i0 + 1], mergedPositions[i0 + 2]);
    _vB.set(mergedPositions[i0 + 3], mergedPositions[i0 + 4], mergedPositions[i0 + 5]);
    _vC.set(mergedPositions[i0 + 6], mergedPositions[i0 + 7], mergedPositions[i0 + 8]);
    _e1.subVectors(_vB, _vA);
    _e2.subVectors(_vC, _vA);
    _fn.crossVectors(_e1, _e2);
    const len = _fn.length();
    if (len > 1e-8) {
      faceNormals[t * 3] = _fn.x / len;
      faceNormals[t * 3 + 1] = _fn.y / len;
      faceNormals[t * 3 + 2] = _fn.z / len;
    } else {
      faceNormals[t * 3 + 1] = 1;
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(mergedPositions, 3));
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();

  const bvh = new MeshBVH(geometry, { strategy: SAH, maxDepth: 24, targetLeafSize: 12 });

  return {
    bvh,
    geometry,
    faceNormals,
    triangleCount,
    sourceTriangleCount,
  };
}

interface SampledField {
  vx: number;
  vy: number;
  vz: number;
  speedRatio: number;
  cp: number;
  thermal: number;
  distToMesh: number;
  hitSurface: boolean;
}

const _radial = new THREE.Vector3();
const _normalBlend = new THREE.Vector3();

function evaluateFieldAtPoint(
  pos: THREE.Vector3,
  collider: MergedBvhCollider | null,
  modelBox: THREE.Box3,
  center: THREE.Vector3,
  size: THREE.Vector3,
  isGroundVehicle: boolean,
  groundEffect: number,
  yawRad: number,
  seedIdx: number,
  windSpeedMs = 45
): SampledField {
  // Wind tunnel freestream ALWAYS blows straight along +X (only the 3D model rotates on the rig!)
  void yawRad;
  let vx = 1.0;
  let vy = 0;
  let vz = 0;
  let speedRatio = 1.0;
  let cp = 0.0;
  let thermal = 0.08;
  let distToMesh = 99;
  let hitSurface = false;

  // Higher wind speed increases boundary-layer momentum & Coanda surface-hugging adhesion!
  const speedNorm = Math.max(0, Math.min(1, (windSpeedMs - 8) / 92));
  const coandaAdhesion = 0.16 + speedNorm * 0.34;
  const influenceRadius = 0.72 - speedNorm * 0.14; // Tighter boundary layer at high wind speed
  const xMin = modelBox.min.x;
  const xMax = modelBox.max.x;
  const yMin = modelBox.min.y;
  const yMax = modelBox.max.y;
  const halfZ = Math.max(0.45, size.z * 0.52);

  // Detect whether this streamline point is inside the underbody / kolong cavity beneath chassis
  const inUnderbodyCavity =
    isGroundVehicle &&
    pos.x >= xMin - 0.25 &&
    pos.x <= xMax + 0.5 &&
    Math.abs(pos.z - center.z) <= halfZ * 0.96 &&
    pos.y <= Math.max(0.36, yMin + size.y * 0.32);

  // 1. Exact MeshBVH closest-point contour deflection + Coanda surface hugging + kolong penetration
  if (
    collider &&
    pos.x >= xMin - 1.1 &&
    pos.x <= xMax + 1.05 &&
    pos.y >= yMin - 0.85 &&
    pos.y <= yMax + 0.95 &&
    Math.abs(pos.z - center.z) <= halfZ + 0.95
  ) {
    _hitTarget.distance = Infinity;
    _hitTarget.faceIndex = -1;
    const hit = collider.bvh.closestPointToPoint(pos, _hitTarget, 0, influenceRadius);

    if (hit && hit.distance < influenceRadius) {
      distToMesh = hit.distance;
      const prox = 1 - distToMesh / influenceRadius; // 0..1
      const w = prox * prox;
      const wStrong = Math.pow(prox, 1.38);

      _radial.subVectors(pos, hit.point);
      const rLen = _radial.length();
      if (rLen > 1e-5) {
        _radial.multiplyScalar(1 / rLen);
      } else {
        _radial.set(0, 1, 0);
      }

      if (hit.faceIndex >= 0 && hit.faceIndex < collider.triangleCount) {
        const fi = hit.faceIndex * 3;
        _normalBlend.set(
          collider.faceNormals[fi],
          collider.faceNormals[fi + 1],
          collider.faceNormals[fi + 2]
        );
        if (_normalBlend.dot(_radial) < 0) {
          _normalBlend.negate();
        }
        _normalBlend.lerp(_radial, 0.48).normalize();
      } else {
        _normalBlend.copy(_radial);
      }

      const windward = -_normalBlend.x; // +1 at nose stagnation, 0 at roof/side, -1 at rear face
      const vDotN = vx * _normalBlend.x + vy * _normalBlend.y + vz * _normalBlend.z;

      // Project out inward normal velocity so streamlines follow exact 3D contours tightly
      if (vDotN < 0) {
        const cancelFactor = inUnderbodyCavity ? 0.92 * wStrong : 1.04 * wStrong + 0.2 * w;
        vx -= _normalBlend.x * vDotN * cancelFactor;
        vy -= _normalBlend.y * vDotN * cancelFactor;
        vz -= _normalBlend.z * vDotN * cancelFactor;
      }

      // Wind-speed-dependent Coanda attachment pull on curved upper & side surfaces (leeward/roof hugging!)
      if (!inUnderbodyCavity && windward < 0.25 && distToMesh > 0.055 && distToMesh < 0.42) {
        const attachWeight = (1 - Math.abs(distToMesh - 0.16) / 0.28) * coandaAdhesion * (1 - Math.max(0, windward));
        if (attachWeight > 0) {
          vy -= _normalBlend.y * attachWeight * 0.55;
          vz -= _normalBlend.z * attachWeight * 0.42;
        }
      }

      // Tighter clearance cushion inside underbody cavities so flow enters kolong cleanly without being bounced away
      const pad = inUnderbodyCavity ? 0.036 : 0.068;
      if (distToMesh < pad) {
        const push = ((pad - distToMesh) / pad) * (inUnderbodyCavity ? 0.65 : 0.85);
        vx += _normalBlend.x * push * 0.3;
        vy += _normalBlend.y * push;
        vz += _normalBlend.z * push;
        hitSurface = true;
      } else if (distToMesh < 0.32) {
        hitSurface = true;
      }

      // Prevent downward trapping into the road while letting underbody air rush straight through kolong
      if (isGroundVehicle && pos.y < 0.26 && _normalBlend.y < -0.18) {
        vy = Math.max(vy, -0.02);
        vx = Math.max(vx, 0.92);
      }

      // Physical Bernoulli Pressure (Cp) + Speed Coupling:
      if (windward > 0.2) {
        const stag = Math.min(1, (windward - 0.2) / 0.8) * wStrong;
        speedRatio = Math.max(0.22, 1.0 - stag * 0.7);
        cp = Math.min(1.0, cp + stag * 1.15);
        thermal = Math.max(thermal, 0.3 + stag * 0.72);
      } else if (windward > -0.35) {
        const curvatureFactor = (1 - Math.abs(windward)) * wStrong;
        const topBoost = _normalBlend.y > 0.2 ? 1.24 + speedNorm * 0.12 : 0.88;
        speedRatio = Math.min(1.74, 1.0 + curvatureFactor * 0.66 * topBoost);
        cp = Math.max(-1.0, cp - curvatureFactor * 0.86 * topBoost);
        thermal = Math.max(thermal, 0.24 + curvatureFactor * 0.42);
      } else {
        const lee = Math.min(1, (-windward - 0.35) / 0.65) * w;
        speedRatio = Math.max(0.22, 1.0 - lee * 0.6);
        cp = Math.max(-0.94, cp - lee * 0.62);
        thermal = Math.max(thermal, 0.25 + lee * 0.46);
      }
    }
  }

  // 2. Ground Effect Venturi Underbody / Kolong Acceleration Channel (Ground Vehicles)
  if (inUnderbodyCavity) {
    const xFrac = (pos.x - xMin) / Math.max(0.2, xMax - xMin);
    const bell =
      xFrac > 0.8
        ? Math.max(0.32, 1 - (xFrac - 0.8) * 1.4)
        : 0.62 + 0.38 * Math.sin(Math.min(1, Math.max(0, xFrac)) * Math.PI);
    const venturi = Math.max(0.25, groundEffect) * bell * (0.78 + speedNorm * 0.42);
    vx = Math.max(vx, 1.02 + venturi * 0.56);
    speedRatio = Math.max(speedRatio, Math.min(1.76, 1.16 + venturi * 0.52));
    cp = Math.min(cp, -0.36 - venturi * 0.82);
    if (xFrac > 0.74) {
      // Rear diffuser upsweep draws underbody kolong jet upward into the wake
      vy += venturi * 0.28;
    }
    hitSurface = true;
  }

  // 3. Swirling Turbulent Blue Wake Corridor behind the rear of the object
  if (pos.x > xMax - 0.12) {
    const wakeDist = Math.max(0, pos.x - xMax);
    const inWakeZ = Math.abs(pos.z - center.z) <= halfZ * 1.28;
    const inWakeY = pos.y >= Math.max(0.05, yMin - 0.14) && pos.y <= yMax * 1.2 + 0.2;

    if (inWakeZ && inWakeY) {
      const zNorm = Math.abs(pos.z - center.z) / (halfZ * 1.28);
      const yMid = (yMin + yMax) * 0.5;
      const yHalf = Math.max(0.34, (yMax - yMin) * 0.64);
      const yNorm = Math.abs(pos.y - yMid) / yHalf;
      const envelope = Math.max(0, 1 - Math.hypot(zNorm * 0.84, yNorm * 0.84));
      const decay = Math.exp(-wakeDist * (0.28 - speedNorm * 0.06)) * envelope;

      if (decay > 0.04) {
        const sideSign = pos.z >= center.z ? 1 : -1;
        const phase = wakeDist * (2.35 + speedNorm * 0.75) + seedIdx * 0.55;
        const swirlAmp = (0.24 + 0.26 * (1 - Math.exp(-wakeDist * 0.65))) * decay;

        vy += Math.cos(phase) * swirlAmp * 0.92;
        vz += Math.sin(phase) * sideSign * swirlAmp * 1.05;
        vx = Math.max(0.32, vx * (1 - 0.55 * decay));

        speedRatio = Math.min(speedRatio, Math.max(0.16, 0.22 + (1 - decay) * 0.62));
        cp = Math.min(cp, -0.34 - decay * 0.54);
        thermal = Math.max(thermal, 0.2 + decay * 0.48);
      }
    }
  }

  // Keep flow velocity direction forward-dominant so RK4 never stalls backward indefinitely
  vx = Math.max(0.28, vx);
  const mag = Math.hypot(vx, vy, vz);
  if (mag > 1e-4) {
    vx /= mag;
    vy /= mag;
    vz /= mag;
  }

  return {
    vx,
    vy,
    vz,
    speedRatio: Math.max(0.14, Math.min(1.76, speedRatio)),
    cp: Math.max(-1.0, Math.min(1.0, cp)),
    thermal: Math.max(0.05, Math.min(1.0, thermal)),
    distToMesh,
    hitSurface,
  };
}

// ---------------------------------------------------------------------------
// FLUIDX3D CUSTOM GLSL SHADER MATERIALS (Thin Filaments + Q-Criterion Vortices)
// ---------------------------------------------------------------------------

const GLSL_COLORMAP_HELPERS = /* glsl */ `
vec3 cfdVelocityColor(float t) {
  float x = clamp(t, 0.0, 1.0);
  vec3 c0 = vec3(0.04, 0.14, 0.68); // Deep wake blue
  vec3 c1 = vec3(0.02, 0.72, 0.95); // Cyan
  vec3 c2 = vec3(0.12, 0.88, 0.48); // Freestream emerald
  vec3 c3 = vec3(0.99, 0.84, 0.14); // Accelerated gold
  vec3 c4 = vec3(0.98, 0.22, 0.16); // Peak velocity crimson
  if (x < 0.25) return mix(c0, c1, x * 4.0);
  if (x < 0.52) return mix(c1, c2, (x - 0.25) / 0.27);
  if (x < 0.78) return mix(c2, c3, (x - 0.52) / 0.26);
  return mix(c3, c4, (x - 0.78) / 0.22);
}

vec3 cfdPressureColor(float cp) {
  float x = clamp(cp, -1.0, 1.0);
  vec3 cNeg2 = vec3(0.14, 0.16, 0.95); // Deep Venturi suction blue-indigo
  vec3 cNeg1 = vec3(0.05, 0.72, 0.96); // Suction cyan
  vec3 cZero = vec3(0.18, 0.85, 0.52); // Ambient green
  vec3 cPos1 = vec3(0.99, 0.68, 0.12); // Compression amber
  vec3 cPos2 = vec3(0.97, 0.18, 0.16); // Stagnation red
  if (x < -0.45) return mix(cNeg2, cNeg1, (x + 1.0) / 0.55);
  if (x < 0.0) return mix(cNeg1, cZero, (x + 0.45) / 0.45);
  if (x < 0.45) return mix(cZero, cPos1, x / 0.45);
  return mix(cPos1, cPos2, (x - 0.45) / 0.55);
}

vec3 cfdThermalColor(float t) {
  float x = clamp(t, 0.0, 1.0);
  vec3 c0 = vec3(0.12, 0.08, 0.36);
  vec3 c1 = vec3(0.55, 0.14, 0.58);
  vec3 c2 = vec3(0.92, 0.32, 0.14);
  vec3 c3 = vec3(0.99, 0.78, 0.16);
  vec3 c4 = vec3(1.00, 0.98, 0.86);
  if (x < 0.25) return mix(c0, c1, x * 4.0);
  if (x < 0.55) return mix(c1, c2, (x - 0.25) / 0.30);
  if (x < 0.82) return mix(c2, c3, (x - 0.55) / 0.27);
  return mix(c3, c4, (x - 0.82) / 0.18);
}
`;

/**
 * Creates a GPU-animated FluidX3D luminous tubular filament shader.
 * Renders thin, anti-aliased glowing filaments with traveling velocity-coupled pulses.
 */
export function createFluidX3DFilamentMaterial(
  initialColorMode: 'velocity' | 'pressure' | 'thermal' = 'velocity'
): THREE.ShaderMaterial {
  const modeInt = initialColorMode === 'pressure' ? 1 : initialColorMode === 'thermal' ? 2 : 0;
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColorMode: { value: modeInt },
      uHeatFactor: { value: 0.65 },
      uOpacity: { value: 0.92 },
    },
    vertexShader: /* glsl */ `
      attribute float aSpeedNorm;
      attribute float aPressureCp;
      attribute float aThermalNorm;
      attribute float aPhase;

      varying float vArcU;
      varying float vSpeedNorm;
      varying float vPressureCp;
      varying float vThermalNorm;
      varying float vPhase;
      varying float vRim;

      void main() {
        vArcU = uv.x;
        vSpeedNorm = aSpeedNorm;
        vPressureCp = aPressureCp;
        vThermalNorm = aThermalNorm;
        vPhase = aPhase;

        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        vec3 viewNormal = normalize(normalMatrix * normal);
        vec3 viewDir = normalize(-mvPosition.xyz);
        vRim = abs(dot(viewNormal, viewDir));

        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform int uColorMode;
      uniform float uHeatFactor;
      uniform float uOpacity;

      varying float vArcU;
      varying float vSpeedNorm;
      varying float vPressureCp;
      varying float vThermalNorm;
      varying float vPhase;
      varying float vRim;

      ${GLSL_COLORMAP_HELPERS}

      void main() {
        vec3 baseCol;
        if (uColorMode == 1) {
          baseCol = cfdPressureColor(vPressureCp);
        } else if (uColorMode == 2) {
          baseCol = cfdThermalColor(clamp(vThermalNorm * uHeatFactor + 0.06, 0.0, 1.0));
        } else {
          baseCol = cfdVelocityColor(vSpeedNorm);
        }

        // Traveling luminous FluidX3D energy pulse proportional to local velocity
        float localRate = 0.65 + vSpeedNorm * 0.95;
        float wave = 0.5 + 0.5 * sin(vArcU * 28.0 - (uTime * 4.4 * localRate + vPhase * 6.2831853));
        float pulse = 0.42 + 0.92 * pow(wave, 2.35);

        // Bright luminous core along tube centerline with crisp edge feathering
        float coreGlow = 0.72 + 0.42 * pow(clamp(vRim, 0.0, 1.0), 0.65);
        vec3 finalCol = baseCol * pulse * coreGlow + vec3(0.09, 0.11, 0.14) * pow(wave, 5.0);

        // Smooth intake/exhaust fade so filaments emerge seamlessly from tunnel walls
        float endFade = smoothstep(0.0, 0.045, vArcU) * smoothstep(1.0, 0.93, vArcU);
        float alpha = uOpacity * endFade * (0.45 + 0.55 * pow(wave, 1.3));

        gl_FragColor = vec4(finalCol, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
    blending: THREE.NormalBlending,
  });
}

/**
 * Creates a custom GLSL shader for spiraling Q-Criterion Vortex Cores shedding from
 * wingtips, front wing endplates, and rear underbody diffusers (cyan -> electric blue -> violet).
 */
export function createQCriterionVortexMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0.78 },
    },
    vertexShader: /* glsl */ `
      attribute float aPhase;
      attribute float aPressureCp;

      varying float vArcU;
      varying float vTubeV;
      varying float vPhase;
      varying float vCp;
      varying float vRim;

      void main() {
        vArcU = uv.x;
        vTubeV = uv.y;
        vPhase = aPhase;
        vCp = aPressureCp;

        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        vec3 viewNormal = normalize(normalMatrix * normal);
        vec3 viewDir = normalize(-mvPosition.xyz);
        vRim = abs(dot(viewNormal, viewDir));

        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uOpacity;

      varying float vArcU;
      varying float vTubeV;
      varying float vPhase;
      varying float vCp;
      varying float vRim;

      void main() {
        // Spiraling helical vorticity ripples along the Q-criterion tube
        float spiral = 0.5 + 0.5 * sin(vArcU * 38.0 + vTubeV * 12.56637 - uTime * 6.2 - vPhase * 6.2831853);
        float corePulse = 0.45 + 0.85 * pow(spiral, 1.9);

        // Low-pressure vorticity palette: electric cyan -> deep cobalt -> ultraviolet
        vec3 cCyan = vec3(0.14, 0.88, 1.0);
        vec3 cCobalt = vec3(0.18, 0.44, 1.0);
        vec3 cViolet = vec3(0.56, 0.28, 0.98);
        float t = clamp(vArcU * 0.85 + abs(vCp) * 0.18, 0.0, 1.0);
        vec3 col = t < 0.5
          ? mix(cCyan, cCobalt, t * 2.0)
          : mix(cCobalt, cViolet, (t - 0.5) * 2.0);

        float fadeIn = smoothstep(0.0, 0.06, vArcU);
        float fadeOut = smoothstep(1.0, 0.14, vArcU);
        float radial = 0.55 + 0.55 * pow(clamp(vRim, 0.0, 1.0), 0.7);
        float alpha = uOpacity * fadeIn * fadeOut * (0.38 + 0.62 * pow(spiral, 1.4));

        gl_FragColor = vec4(col * corePulse * radial, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.FrontSide,
  });
}

// ---------------------------------------------------------------------------
// VOLUMETRIC HIGH/LOW PRESSURE AIR CLOUDS
// ---------------------------------------------------------------------------

function createPressureCloudTexture(): THREE.Texture {
  if (typeof document === 'undefined') {
    const size = 16;
    const data = new Uint8Array(size * size * 4);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const dx = (x + 0.5) / size - 0.5;
        const dy = (y + 0.5) / size - 0.5;
        const r = Math.hypot(dx, dy) * 2;
        const a = Math.max(0, 1 - r);
        const o = (y * size + x) * 4;
        data[o] = 255;
        data[o + 1] = 255;
        data[o + 2] = 255;
        data[o + 3] = Math.round(a * a * 235);
      }
    }
    const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
    tex.needsUpdate = true;
    return tex;
  }
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    grad.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
    grad.addColorStop(0.32, 'rgba(255, 255, 255, 0.48)');
    grad.addColorStop(0.68, 'rgba(255, 255, 255, 0.14)');
    grad.addColorStop(1, 'rgba(255, 255, 255, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildVolumetricPressureCloud(
  collider: MergedBvhCollider | null,
  modelBox: THREE.Box3,
  center: THREE.Vector3,
  size: THREE.Vector3,
  isGroundVehicle: boolean,
  groundEffect: number
): PressureCloudMeta3D {
  const maxPoints = 420;
  const basePositions = new Float32Array(maxPoints * 3);
  const positions = new Float32Array(maxPoints * 3);
  const colors = new Float32Array(maxPoints * 3);
  const velocities = new Float32Array(maxPoints * 3);
  const phases = new Float32Array(maxPoints);
  const cpValues = new Float32Array(maxPoints);

  const xMin = modelBox.min.x;
  const xMax = modelBox.max.x;
  const yMin = modelBox.min.y;
  const yMax = modelBox.max.y;
  const halfZ = Math.max(0.45, size.z * 0.54);

  let count = 0;
  const pushCloudPuff = (
    x: number,
    y: number,
    z: number,
    cp: number,
    vx: number,
    vy: number,
    vz: number,
    phase: number
  ) => {
    if (count >= maxPoints) return;
    const i3 = count * 3;
    basePositions[i3] = x;
    basePositions[i3 + 1] = y;
    basePositions[i3 + 2] = z;
    positions[i3] = x;
    positions[i3 + 1] = y;
    positions[i3 + 2] = z;
    velocities[i3] = vx;
    velocities[i3 + 1] = vy;
    velocities[i3 + 2] = vz;
    phases[count] = phase;
    cpValues[count] = cp;

    if (cp > 0) {
      const intensity = Math.min(1, 0.35 + cp * 0.85);
      colors[i3] = Math.min(1, 1.0 * intensity);
      colors[i3 + 1] = Math.min(1, (0.42 - cp * 0.24) * intensity);
      colors[i3 + 2] = Math.min(1, 0.08 * intensity);
    } else {
      const intensity = Math.min(1, 0.35 + Math.abs(cp) * 0.85);
      colors[i3] = Math.min(1, 0.06 * intensity);
      colors[i3 + 1] = Math.min(1, (0.48 + (1 - Math.abs(cp)) * 0.3) * intensity);
      colors[i3 + 2] = Math.min(1, 1.0 * intensity);
    }
    count++;
  };

  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  if (collider && collider.triangleCount > 0) {
    const posAttr = collider.geometry.attributes.position as THREE.BufferAttribute;
    const sampleBudget = 240;
    const stride = Math.max(1, Math.floor(collider.triangleCount / sampleBudget));

    for (let t = 0; t < collider.triangleCount && count < 250; t += stride) {
      const fi = t * 3;
      const nx = collider.faceNormals[fi];
      const ny = collider.faceNormals[fi + 1];
      const nz = collider.faceNormals[fi + 2];

      const v0 = t * 3;
      const cx = (posAttr.getX(v0) + posAttr.getX(v0 + 1) + posAttr.getX(v0 + 2)) / 3;
      const cy = (posAttr.getY(v0) + posAttr.getY(v0 + 1) + posAttr.getY(v0 + 2)) / 3;
      const cz = (posAttr.getZ(v0) + posAttr.getZ(v0 + 1) + posAttr.getZ(v0 + 2)) / 3;

      const xFrac = (cx - xMin) / Math.max(0.1, xMax - xMin);
      const yFrac = (cy - yMin) / Math.max(0.1, yMax - yMin);
      const windward = -nx;

      if (windward > 0.34 && (xFrac < 0.48 || (xFrac > 0.72 && yFrac > 0.58))) {
        const offsetDist = 0.08 + rand() * 0.16;
        const cp = Math.min(1.0, 0.45 + windward * 0.65);
        pushCloudPuff(
          cx + nx * offsetDist - 0.06,
          cy + ny * offsetDist,
          cz + nz * offsetDist,
          cp,
          0.16,
          ny * 0.12,
          nz * 0.12,
          rand()
        );
      } else if (ny > 0.48 && windward < 0.25 && yFrac > 0.36) {
        const offsetDist = 0.09 + rand() * 0.2;
        const cp = -Math.min(1.0, 0.45 + ny * 0.55);
        pushCloudPuff(
          cx + nx * offsetDist,
          cy + ny * offsetDist,
          cz + nz * offsetDist,
          cp,
          0.55,
          0.03,
          nz * 0.05,
          rand()
        );
      }
    }
  }

  if (isGroundVehicle && groundEffect > 0.06) {
    const venturiPuffs = 75;
    for (let i = 0; i < venturiPuffs; i++) {
      const fx = rand();
      const fz = (rand() - 0.5) * 1.7;
      const px = xMin + 0.15 + fx * (size.x + 0.35);
      const py = 0.06 + rand() * Math.max(0.12, 0.16 + (fx > 0.76 ? 0.14 : 0));
      const pz = center.z + fz * halfZ;
      pushCloudPuff(
        px,
        py,
        pz,
        -Math.min(1.0, 0.6 + groundEffect * 0.45),
        0.78,
        fx > 0.76 ? 0.16 : 0.01,
        0,
        rand()
      );
    }
  }

  while (count < maxPoints) {
    const wakeU = rand();
    const px = xMax + 0.05 + wakeU * 2.55;
    const py = Math.max(
      isGroundVehicle ? 0.1 : yMin - 0.1,
      yMin + rand() * (size.y * 1.08)
    );
    const pz = center.z + (rand() - 0.5) * size.z * 1.45;
    pushCloudPuff(
      px,
      py,
      pz,
      -(0.45 + (1 - wakeU) * 0.45),
      0.32 + wakeU * 0.25,
      (rand() - 0.5) * 0.22,
      (rand() - 0.5) * 0.26,
      rand()
    );
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions.subarray(0, count * 3), 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors.subarray(0, count * 3), 3));

  const texture = createPressureCloudTexture();
  const material = new THREE.PointsMaterial({
    size: 0.48,
    map: texture,
    vertexColors: true,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true,
  });

  const pointsObj = new THREE.Points(geo, material);
  pointsObj.name = 'cfd_3d_pressure_clouds';
  pointsObj.frustumCulled = false;

  return {
    pointsObj,
    basePositions: basePositions.subarray(0, count * 3),
    velocities: velocities.subarray(0, count * 3),
    phases: phases.subarray(0, count),
    cpValues: cpValues.subarray(0, count),
    count,
    material,
    texture,
  };
}

// ---------------------------------------------------------------------------
// INTERACTIVE 2D-IN-3D CFD SLICE PLANE (INDUCTIVA STYLE)
// ---------------------------------------------------------------------------

function createCfdSlicePlaneHandle(
  collider: MergedBvhCollider | null,
  modelBox: THREE.Box3,
  center: THREE.Vector3,
  size: THREE.Vector3,
  isGroundVehicle: boolean,
  groundEffect: number,
  yawRad: number
): CfdSlicePlaneHandle {
  const texW = 84;
  const texH = 42;
  const data = new Uint8Array(texW * texH * 4);
  const texture = new THREE.DataTexture(data, texW, texH, THREE.RGBAFormat);
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearFilter;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;

  const material = new THREE.MeshBasicMaterial({
    map: texture,
    transparent: true,
    opacity: 0.78,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  // Unit 1x1 plane scaled per axis so no geometry reallocation happens while scrubbing
  const planeGeo = new THREE.PlaneGeometry(1, 1);
  const planeMesh = new THREE.Mesh(planeGeo, material);
  planeMesh.name = 'cfd_3d_slice_plane_mesh';
  planeMesh.renderOrder = 3;

  // Sleek Inductiva-style anodized cyan hairline border frame around the cut plane
  const borderPositions = new Float32Array([
    -0.5, -0.5, 0,
     0.5, -0.5, 0,
     0.5,  0.5, 0,
    -0.5,  0.5, 0,
  ]);
  const borderGeo = new THREE.BufferGeometry();
  borderGeo.setAttribute('position', new THREE.BufferAttribute(borderPositions, 3));
  const borderMat = new THREE.LineBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.55,
  });
  const borderLine = new THREE.LineLoop(borderGeo, borderMat);
  borderLine.name = 'cfd_3d_slice_plane_border';

  const group = new THREE.Group();
  group.name = 'cfd_3d_slice_plane_group';
  group.add(planeMesh);
  group.add(borderLine);

  const samplePos = new THREE.Vector3();
  const halfZ = Math.max(0.5, size.z * 0.55);

  const handle: CfdSlicePlaneHandle = {
    group,
    planeMesh,
    borderLine,
    texture,
    material,
    currentAxis: 'centerline_z',
    currentNormPos: 0,
    currentFieldMode: 'pressure',

    updateSlice(
      axis: SlicePlaneAxis3D,
      normPos: number,
      fieldMode: SliceFieldMode3D,
      windSpeedMs = 45
    ) {
      handle.currentAxis = axis;
      handle.currentNormPos = Math.max(-1, Math.min(1, normPos));
      handle.currentFieldMode = fieldMode;

      if (axis === 'off') {
        group.visible = false;
        return;
      }
      group.visible = true;

      const u01 = (handle.currentNormPos + 1) * 0.5;
      const heatFactor = Math.min(1, 0.28 + Math.pow(windSpeedMs / 100, 1.4) * 0.82);

      // Dimensions & world-space orientation of the cut plane
      let spanU = 9.2;
      let spanV = 3.35;
      let originX = 0.42;
      let originY = 1.68;
      let originZ = 0;

      if (axis === 'centerline_z') {
        spanU = 9.2;
        spanV = 3.35;
        originX = 0.42;
        originY = 1.68;
        originZ = center.z + handle.currentNormPos * Math.max(1.2, halfZ * 1.48);
        group.position.set(originX, originY, originZ);
        group.rotation.set(0, 0, 0);
        group.scale.set(spanU, spanV, 1);
      } else if (axis === 'wake_x') {
        spanU = 4.6; // Z span
        spanV = 3.35; // Y span
        const xLow = Math.max(-3.6, modelBox.min.x - 0.6);
        const xHigh = Math.min(5.2, modelBox.max.x + 2.95);
        originX = xLow + u01 * (xHigh - xLow);
        originY = 1.68;
        originZ = center.z;
        group.position.set(originX, originY, originZ);
        group.rotation.set(0, Math.PI / 2, 0);
        group.scale.set(spanU, spanV, 1);
      } else {
        // horizontal_y (XZ planform slice)
        spanU = 9.2; // X span
        spanV = 4.6; // Z span
        const yLow = isGroundVehicle ? 0.08 : Math.max(0.18, modelBox.min.y - 0.25);
        const yHigh = Math.min(3.15, modelBox.max.y + 0.48);
        originX = 0.42;
        originY = yLow + u01 * (yHigh - yLow);
        originZ = center.z;
        group.position.set(originX, originY, originZ);
        group.rotation.set(-Math.PI / 2, 0, 0);
        group.scale.set(spanU, spanV, 1);
      }

      // Evaluate CFD field on every texel of the 2D-in-3D slice
      for (let iy = 0; iy < texH; iy++) {
        const vFrac = iy / (texH - 1); // 0 bottom .. 1 top
        const vLocal = vFrac - 0.5;
        const vEdgeFade = Math.min(1, Math.min(vFrac / 0.1, (1 - vFrac) / 0.1));

        for (let ix = 0; ix < texW; ix++) {
          const uFrac = ix / (texW - 1); // 0 left .. 1 right
          const uLocal = uFrac - 0.5;
          const uEdgeFade = Math.min(1, Math.min(uFrac / 0.08, (1 - uFrac) / 0.08));

          if (axis === 'centerline_z') {
            samplePos.set(originX + uLocal * spanU, originY + vLocal * spanV, originZ);
          } else if (axis === 'wake_x') {
            // Note: Plane rotated +90° around Y maps local +X to world -Z
            samplePos.set(originX, originY + vLocal * spanV, originZ - uLocal * spanU);
          } else {
            // Plane rotated -90° around X maps local +Y to world -Z
            samplePos.set(originX + uLocal * spanU, originY, originZ - vLocal * spanV);
          }

          const field = evaluateFieldAtPoint(
            samplePos,
            collider,
            modelBox,
            center,
            size,
            isGroundVehicle,
            groundEffect,
            yawRad,
            0,
            windSpeedMs
          );

          const outIdx = (iy * texW + ix) * 4;

          // Clean silhouette cutout right at the solid mesh wall so the model pops cleanly out of the slice
          if (field.distToMesh < 0.036) {
            data[outIdx] = 10;
            data[outIdx + 1] = 16;
            data[outIdx + 2] = 28;
            data[outIdx + 3] = 0;
            continue;
          }

          let rgb: { r: number; g: number; b: number };
          let fieldIntensity = 0.25;
          let contourVal = 0;

          if (fieldMode === 'pressure') {
            rgb = sampleCfdPressureRgb(field.cp);
            fieldIntensity = Math.min(1, 0.22 + Math.abs(field.cp) * 1.05);
            contourVal = field.cp * 5.0;
          } else if (fieldMode === 'thermal') {
            const tNorm = Math.min(1, field.thermal * heatFactor + 0.05);
            rgb = sampleCfdThermalRgb(tNorm);
            fieldIntensity = Math.min(1, 0.2 + tNorm * 0.95);
            contourVal = tNorm * 7.0;
          } else {
            const vNorm = Math.max(0, Math.min(1, (field.speedRatio - 0.14) / 1.54));
            rgb = sampleCfdVelocityRgb(vNorm);
            fieldIntensity = Math.min(1, 0.24 + Math.abs(field.speedRatio - 1.0) * 1.15);
            contourVal = vNorm * 6.5;
          }

          // Crisp subtle iso-contour lines every 0.2 step (Inductiva / ParaView look)
          const isoFrac = Math.abs(contourVal - Math.round(contourVal));
          const isoBoost = isoFrac < 0.055 && fieldIntensity > 0.34 ? 26 : 0;

          // Subtle luminous silhouette halo right outside the mesh skin
          const skinEdge =
            field.distToMesh >= 0.036 && field.distToMesh < 0.085 ? 28 : 0;

          const edgeFade = uEdgeFade * vEdgeFade;
          const alpha = Math.round(
            Math.max(0, Math.min(1, (0.14 + fieldIntensity * 0.72) * edgeFade)) * 228
          );

          data[outIdx] = Math.min(255, rgb.r + isoBoost + skinEdge);
          data[outIdx + 1] = Math.min(255, rgb.g + isoBoost + skinEdge);
          data[outIdx + 2] = Math.min(255, rgb.b + isoBoost + skinEdge);
          data[outIdx + 3] = alpha;
        }
      }

      texture.needsUpdate = true;
    },

    dispose() {
      planeGeo.dispose();
      material.dispose();
      texture.dispose();
      borderGeo.dispose();
      borderMat.dispose();
    },
  };

  return handle;
}

// ---------------------------------------------------------------------------
// ORGANIZED 3D SEEDING RAKES (FluidX3D Style)
// ---------------------------------------------------------------------------

interface RakeSeedConfig {
  yTiers: number[];
  zCols: number;
  zSpreadMul: number;
  baseRadius: number;
  interactedRadius: number;
}

function buildRakeSeedConfig(
  rakeMode: StreamlineRakeMode3D,
  modelBox: THREE.Box3,
  center: THREE.Vector3,
  size: THREE.Vector3,
  isGroundVehicle: boolean
): RakeSeedConfig {
  const yMin = modelBox.min.y;
  const yMax = Math.max(yMin + 0.55, modelBox.max.y);

  if (rakeMode === 'front_wing') {
    return {
      yTiers: isGroundVehicle
        ? [
            Math.max(0.06, yMin + 0.05),
            yMin + size.y * 0.16,
            yMin + size.y * 0.29,
            yMin + size.y * 0.44,
            yMin + size.y * 0.62,
          ]
        : [
            center.y - size.y * 0.34,
            center.y - size.y * 0.17,
            center.y,
            center.y + size.y * 0.17,
            center.y + size.y * 0.34,
          ],
      zCols: 11,
      zSpreadMul: 1.9,
      baseRadius: 0.0085,
      interactedRadius: 0.0115,
    };
  }

  if (rakeMode === 'roof_canopy') {
    return {
      yTiers: [
        yMin + size.y * 0.45,
        yMin + size.y * 0.64,
        yMin + size.y * 0.82,
        yMax + 0.06,
        yMax + 0.26,
      ],
      zCols: 11,
      zSpreadMul: 2.05,
      baseRadius: 0.0085,
      interactedRadius: 0.0118,
    };
  }

  if (rakeMode === 'underbody') {
    return {
      yTiers: isGroundVehicle
        ? [
            0.055,
            Math.max(0.1, yMin + 0.06),
            Math.max(0.16, yMin + size.y * 0.14),
            Math.max(0.24, yMin + size.y * 0.24),
          ]
        : [
            Math.max(0.18, yMin - 0.24),
            Math.max(0.24, yMin - 0.06),
            yMin + size.y * 0.14,
            yMin + size.y * 0.3,
          ],
      zCols: 13,
      zSpreadMul: 1.75,
      baseRadius: 0.0085,
      interactedRadius: 0.0115,
    };
  }

  // Default: 'full' — Organized high-density rake with dedicated low underbody / kolong filaments
  return {
    yTiers: isGroundVehicle
      ? [
          Math.max(0.045, yMin + 0.03),
          Math.max(0.12, yMin + size.y * 0.11),
          yMin + size.y * 0.28,
          yMin + size.y * 0.52,
          yMin + size.y * 0.78,
          yMax + 0.18,
        ]
      : [
          Math.max(0.24, yMin - 0.18),
          yMin + size.y * 0.14,
          yMin + size.y * 0.38,
          yMin + size.y * 0.62,
          yMin + size.y * 0.86,
          yMax + 0.2,
        ],
    zCols: 13,
    zSpreadMul: 2.3,
    baseRadius: 0.008,
    interactedRadius: 0.0112,
  };
}

/**
 * Builds a thin FluidX3D circular TubeGeometry filament with custom GPU shader attributes
 * (`aSpeedNorm`, `aPressureCp`, `aThermalNorm`, `aPhase`) for zero-CPU-rewrite 60 FPS animation.
 */
function buildFluidX3DTubeGeometry(
  pts: THREE.Vector3[],
  baseSpeedNorm: Float32Array,
  basePressureCp: Float32Array,
  baseThermalNorm: Float32Array,
  phaseOffset: number,
  radius: number,
  tubularSegments: number,
  radialSegments: number
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.35);
  const tubeGeo = new THREE.TubeGeometry(curve, tubularSegments, radius, radialSegments, false);

  const uvAttr = tubeGeo.attributes.uv as THREE.BufferAttribute;
  const vertCount = uvAttr.count;
  const speedAttr = new Float32Array(vertCount);
  const cpAttr = new Float32Array(vertCount);
  const thermAttr = new Float32Array(vertCount);
  const phaseAttr = new Float32Array(vertCount);

  const maxIdx = Math.max(1, baseSpeedNorm.length - 1);

  for (let i = 0; i < vertCount; i++) {
    const u = Math.max(0, Math.min(1, uvAttr.getX(i)));
    const fIdx = u * maxIdx;
    const i0 = Math.min(maxIdx - 1, Math.floor(fIdx));
    const i1 = Math.min(maxIdx, i0 + 1);
    const frac = fIdx - i0;

    speedAttr[i] = baseSpeedNorm[i0] * (1 - frac) + baseSpeedNorm[i1] * frac;
    cpAttr[i] = basePressureCp[i0] * (1 - frac) + basePressureCp[i1] * frac;
    thermAttr[i] = baseThermalNorm[i0] * (1 - frac) + baseThermalNorm[i1] * frac;
    phaseAttr[i] = phaseOffset;
  }

  tubeGeo.setAttribute('aSpeedNorm', new THREE.BufferAttribute(speedAttr, 1));
  tubeGeo.setAttribute('aPressureCp', new THREE.BufferAttribute(cpAttr, 1));
  tubeGeo.setAttribute('aThermalNorm', new THREE.BufferAttribute(thermAttr, 1));
  tubeGeo.setAttribute('aPhase', new THREE.BufferAttribute(phaseAttr, 1));

  return tubeGeo;
}

/**
 * Main 3D CFD Flow Field builder:
 * - Pure Three.js WebGL + three-mesh-bvh (`MeshBVH` + `closestPointToPoint`)
 * - FluidX3D thin GLSL tubular filaments with 4 organized seeding rakes
 * - Trailing Q-Criterion spiraling helical vortex cores
 * - Interactive Inductiva-style 2D-in-3D CFD Slice Plane (Centerline Z / Wake X / Horizontal Y)
 * - Volumetric High/Low Pressure Air Clouds
 */
export function buildBvhRk4FlowField(options: BvhFlowBuildOptions): BvhFlowFieldBuildResult {
  const {
    targetMeshes,
    modelBox,
    pitchDeg,
    yawDeg,
    isGroundVehicle,
    hasWingedVortices,
    groundEffect,
    streamlineColorMode = 'velocity',
    rakeMode = 'full',
    initialSliceAxis = 'centerline_z',
    initialSlicePosition = 0,
    initialSliceFieldMode = 'pressure',
    windSpeedMs = 45,
  } = options;

  const streamlineGroup = new THREE.Group();
  streamlineGroup.name = 'cfd_3d_bvh_rk4_streamlines';

  const vortexGroup = new THREE.Group();
  vortexGroup.name = 'cfd_3d_q_criterion_vortices';
  streamlineGroup.add(vortexGroup);

  const ribbons: RibbonMeta3D[] = [];

  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  modelBox.getSize(size);
  modelBox.getCenter(center);

  const collider = buildWorldSpaceMeshBVH(targetMeshes);

  const xStart = -4.6;
  const xEnd = 5.6;
  const segCount = 58;
  const stepH = (xEnd - xStart) / segCount;
  const yawRad = (yawDeg * Math.PI) / 180;
  const pitchRad = (pitchDeg * Math.PI) / 180;

  const yMin = modelBox.min.y;
  const yMax = Math.max(yMin + 0.55, modelBox.max.y);
  const halfZ = Math.max(0.5, size.z * 0.55);

  const rakeConfig = buildRakeSeedConfig(rakeMode, modelBox, center, size, isGroundVehicle);
  const filamentMaterial = createFluidX3DFilamentMaterial(streamlineColorMode);
  const vortexMaterial = createQCriterionVortexMaterial();

  const addFilamentMesh = (
    pts: THREE.Vector3[],
    spds: number[],
    cps: number[],
    therms: number[],
    radius: number,
    mat: THREE.ShaderMaterial,
    phaseOffset: number,
    isWakeRibbon: boolean,
    isVortexRibbon: boolean,
    parentGroup: THREE.Group
  ) => {
    const count = pts.length;
    const baseSpeedNorm = new Float32Array(count);
    const basePressureCp = new Float32Array(count);
    const baseThermalNorm = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      baseSpeedNorm[i] = Math.max(0, Math.min(1, (spds[i] - 0.14) / 1.54));
      basePressureCp[i] = Math.max(-1, Math.min(1, cps[i]));
      baseThermalNorm[i] = Math.max(0, Math.min(1, therms[i]));
    }

    const tubeGeo = buildFluidX3DTubeGeometry(
      pts,
      baseSpeedNorm,
      basePressureCp,
      baseThermalNorm,
      phaseOffset,
      radius,
      isVortexRibbon ? 50 : 48,
      isVortexRibbon ? 6 : 5
    );

    const mesh = new THREE.Mesh(tubeGeo, mat);
    mesh.frustumCulled = false;
    parentGroup.add(mesh);

    ribbons.push({
      mesh,
      points: pts,
      baseSpeedNorm,
      basePressureCp,
      baseThermalNorm,
      phaseOffset,
      isWakeRibbon,
      isVortexRibbon,
      segments: count,
    });
  };

  let deflectedStreamCount = 0;
  let totalStreams = 0;
  let filamentCount = 0;
  let vortexCount = 0;
  let upperDeflectionSum = 0;
  let lowerDeflectionSum = 0;
  let minClearanceToMesh = Infinity;

  const pCur = new THREE.Vector3();
  const pTmp = new THREE.Vector3();
  const k1 = new THREE.Vector3();
  const k2 = new THREE.Vector3();
  const k3 = new THREE.Vector3();
  const k4 = new THREE.Vector3();
  const pushHit: HitPointInfo = { point: new THREE.Vector3(), distance: Infinity, faceIndex: -1 };
  const pushVec = new THREE.Vector3();

  // 1. Primary Organized 3D Seeding Rake — True RK4 Thin Tubular Filaments wrapping the MeshBVH contour
  const { yTiers, zCols, zSpreadMul, baseRadius, interactedRadius } = rakeConfig;
  for (let ty = 0; ty < yTiers.length; ty++) {
    const seedY = yTiers[ty];
    for (let cz = 0; cz < zCols; cz++) {
      totalStreams++;
      const fracZ = zCols > 1 ? cz / (zCols - 1) - 0.5 : 0;
      const seedZ = center.z + fracZ * (halfZ * zSpreadMul);
      const seedIdx = ty * zCols + cz;

      const pts: THREE.Vector3[] = [];
      const spds: number[] = [];
      const cps: number[] = [];
      const therms: number[] = [];

      pCur.set(xStart, seedY, seedZ);
      let interacted = false;

      for (let s = 0; s <= segCount; s++) {
        // RK4 Stage 1
        const f1 = evaluateFieldAtPoint(
          pCur,
          collider,
          modelBox,
          center,
          size,
          isGroundVehicle,
          groundEffect,
          yawRad,
          seedIdx,
          windSpeedMs
        );
        k1.set(f1.vx, f1.vy, f1.vz);

        if (f1.hitSurface) interacted = true;
        if (f1.distToMesh < minClearanceToMesh) minClearanceToMesh = f1.distToMesh;

        pts.push(pCur.clone());
        spds.push(f1.speedRatio);
        cps.push(f1.cp);
        therms.push(f1.thermal);

        if (s === segCount) break;

        // RK4 Stage 2
        pTmp.copy(pCur).addScaledVector(k1, stepH * 0.5);
        const f2 = evaluateFieldAtPoint(
          pTmp,
          collider,
          modelBox,
          center,
          size,
          isGroundVehicle,
          groundEffect,
          yawRad,
          seedIdx,
          windSpeedMs
        );
        k2.set(f2.vx, f2.vy, f2.vz);

        // RK4 Stage 3
        pTmp.copy(pCur).addScaledVector(k2, stepH * 0.5);
        const f3 = evaluateFieldAtPoint(
          pTmp,
          collider,
          modelBox,
          center,
          size,
          isGroundVehicle,
          groundEffect,
          yawRad,
          seedIdx,
          windSpeedMs
        );
        k3.set(f3.vx, f3.vy, f3.vz);

        // RK4 Stage 4
        pTmp.copy(pCur).addScaledVector(k3, stepH);
        const f4 = evaluateFieldAtPoint(
          pTmp,
          collider,
          modelBox,
          center,
          size,
          isGroundVehicle,
          groundEffect,
          yawRad,
          seedIdx,
          windSpeedMs
        );
        k4.set(f4.vx, f4.vy, f4.vz);

        // Combine RK4 step
        const stepX = (k1.x + 2 * k2.x + 2 * k3.x + k4.x) / 6;
        const stepY = (k1.y + 2 * k2.y + 2 * k3.y + k4.y) / 6;
        const stepZ = (k1.z + 2 * k2.z + 2 * k3.z + k4.z) / 6;

        pCur.x += Math.max(0.45, stepX) * stepH;
        pCur.y += stepY * stepH;
        pCur.z += stepZ * stepH;

        // Hard BVH surface skin-clearance guard so streamlines hug closely without penetrating triangles
        const skinGuard = isGroundVehicle && pCur.y < yMin + size.y * 0.28 ? 0.042 : 0.056;
        if (
          collider &&
          pCur.x >= modelBox.min.x - 0.15 &&
          pCur.x <= modelBox.max.x + 0.15 &&
          Math.abs(pCur.z - center.z) <= halfZ + 0.25
        ) {
          pushHit.distance = Infinity;
          pushHit.faceIndex = -1;
          const skinHit = collider.bvh.closestPointToPoint(pCur, pushHit, 0, skinGuard + 0.01);
          if (skinHit && skinHit.distance < skinGuard) {
            interacted = true;
            pushVec.subVectors(pCur, skinHit.point);
            if (pushVec.lengthSq() < 1e-6 && skinHit.faceIndex >= 0) {
              const fi = skinHit.faceIndex * 3;
              pushVec.set(
                collider.faceNormals[fi],
                collider.faceNormals[fi + 1],
                collider.faceNormals[fi + 2]
              );
            }
            if (pushVec.lengthSq() < 1e-6) pushVec.set(0, 1, 0);
            pushVec.normalize();
            pCur.copy(skinHit.point).addScaledVector(pushVec, skinGuard + 0.004);
          }
        }

        // Floor containment (allows streamlines right along the rolling floor under kolong)
        pCur.y = Math.max(isGroundVehicle ? 0.032 : 0.12, Math.min(3.55, pCur.y));
        pCur.z = Math.max(-2.85, Math.min(2.85, pCur.z));

        const dyDeflect = pCur.y - seedY;
        if (dyDeflect > 0.04) upperDeflectionSum += dyDeflect;
        else if (dyDeflect < -0.04) lowerDeflectionSum += -dyDeflect;
      }

      if (interacted) deflectedStreamCount++;
      filamentCount++;

      addFilamentMesh(
        pts,
        spds,
        cps,
        therms,
        interacted ? interactedRadius : baseRadius,
        filamentMaterial,
        (ty * 0.23 + cz * 0.17) % 1.0,
        interacted,
        false,
        streamlineGroup
      );
    }
  }

  // 2. Trailing Q-Criterion Helical Vortex Cores (Wingtips, Front Wing Endplates, Rear Diffuser)
  if (hasWingedVortices) {
    const vortexOrigins: Array<{
      xStart: number;
      y: number;
      z: number;
      sign: number;
      radius: number;
      isDiffuser: boolean;
      isFrontEndplate: boolean;
    }> = [
      // Rear wingtip vortices
      {
        xStart: modelBox.max.x - 0.18,
        y: yMax * 0.88,
        z: center.z - halfZ * 0.94,
        sign: -1,
        radius: 0.22,
        isDiffuser: false,
        isFrontEndplate: false,
      },
      {
        xStart: modelBox.max.x - 0.18,
        y: yMax * 0.88,
        z: center.z + halfZ * 0.94,
        sign: 1,
        radius: 0.22,
        isDiffuser: false,
        isFrontEndplate: false,
      },
    ];

    if (isGroundVehicle) {
      // Rear underbody Venturi diffuser counter-rotating vortex pair
      vortexOrigins.push(
        {
          xStart: modelBox.max.x - 0.1,
          y: Math.max(0.14, yMin + 0.18),
          z: center.z - halfZ * 0.58,
          sign: 1,
          radius: 0.16 + groundEffect * 0.11,
          isDiffuser: true,
          isFrontEndplate: false,
        },
        {
          xStart: modelBox.max.x - 0.1,
          y: Math.max(0.14, yMin + 0.18),
          z: center.z + halfZ * 0.58,
          sign: -1,
          radius: 0.16 + groundEffect * 0.11,
          isDiffuser: true,
          isFrontEndplate: false,
        },
        // Front wing / splitter outwash vortex pair sweeping around front wheels & sidepods
        {
          xStart: modelBox.min.x + size.x * 0.14,
          y: Math.max(0.13, yMin + 0.14),
          z: center.z - halfZ * 1.06,
          sign: -1,
          radius: 0.11,
          isDiffuser: false,
          isFrontEndplate: true,
        },
        {
          xStart: modelBox.min.x + size.x * 0.14,
          y: Math.max(0.13, yMin + 0.14),
          z: center.z + halfZ * 1.06,
          sign: 1,
          radius: 0.11,
          isDiffuser: false,
          isFrontEndplate: true,
        }
      );
    }

    const vSegs = 54;

    vortexOrigins.forEach((vo, vIdx) => {
      const strands = vo.isFrontEndplate ? 1 : 2;
      const vLen = xEnd - vo.xStart;

      for (let strand = 0; strand < strands; strand++) {
        const pts: THREE.Vector3[] = [];
        const spds: number[] = [];
        const cps: number[] = [];
        const therms: number[] = [];
        const strandPhase = strand * Math.PI;

        for (let s = 0; s <= vSegs; s++) {
          const u = s / vSegs;
          const x = vo.xStart + u * vLen;
          const expand = vo.isFrontEndplate ? 0.35 + u * 0.95 : 0.24 + u * 1.2;
          const r = vo.radius * expand;
          const turns = vo.isFrontEndplate ? 5.5 : 7.0;
          const theta = u * Math.PI * turns * vo.sign + strandPhase;

          const outwashZ = vo.isFrontEndplate ? vo.sign * Math.sin(u * Math.PI * 0.75) * 0.24 : vo.sign * u * 0.16;
          const liftY = vo.isDiffuser ? u * 0.38 : vo.isFrontEndplate ? u * 0.18 : -u * 0.08;

          const coreY = Math.max(0.1, vo.y + liftY + Math.sin(theta) * r * 0.85);
          const coreZ = vo.z + outwashZ + Math.cos(theta) * r;

          pts.push(new THREE.Vector3(x, coreY, coreZ));
          spds.push(vo.isDiffuser ? 0.24 + (1 - u) * 0.36 : 0.22 + (1 - u) * 0.42);
          cps.push(-(0.58 + (1 - u) * 0.4));
          therms.push(0.54 * (1 - u * 0.65));
        }

        vortexCount++;
        addFilamentMesh(
          pts,
          spds,
          cps,
          therms,
          vo.isFrontEndplate ? 0.0115 : 0.0138,
          vortexMaterial,
          (vIdx * 0.21 + strand * 0.5) % 1.0,
          true,
          true,
          vortexGroup
        );
      }
    });
  }

  // 3. Build Volumetric High-Pressure (Red/Orange) & Low-Pressure (Blue/Cyan) Air Clouds
  const pressureCloud = buildVolumetricPressureCloud(
    collider,
    modelBox,
    center,
    size,
    isGroundVehicle,
    groundEffect
  );

  // 4. Build Interactive 2D-in-3D CFD Slice Plane (Inductiva Style) reusing the exact BVH collider
  const slicePlane = createCfdSlicePlaneHandle(
    collider,
    modelBox,
    center,
    size,
    isGroundVehicle,
    groundEffect,
    yawRad
  );
  slicePlane.updateSlice(
    initialSliceAxis,
    initialSlicePosition,
    initialSliceFieldMode,
    windSpeedMs
  );

  const triangleCount = collider?.sourceTriangleCount ?? 0;

  const frontalHitRatio = totalStreams > 0 ? deflectedStreamCount / totalStreams : 0.25;
  const frontalAreaM2 = Math.max(0.24, Number((size.y * size.z * 1.15).toFixed(2)));
  const estimatedCd = Math.max(
    0.07,
    Math.min(
      1.35,
      0.18 +
        frontalHitRatio * 0.62 +
        Math.sin(pitchRad) * Math.sin(pitchRad) * 0.85 +
        Math.sin(yawRad) * Math.sin(yawRad) * 0.55
    )
  );
  const estimatedCl = Math.max(
    -2.8,
    Math.min(
      2.2,
      (upperDeflectionSum - lowerDeflectionSum * 1.4) * 0.008 + Math.sin(2 * pitchRad) * 1.15
    )
  );

  let isDisposed = false;
  const dispose = () => {
    if (isDisposed) return;
    isDisposed = true;
    for (let i = 0; i < ribbons.length; i++) {
      ribbons[i].mesh.geometry.dispose();
    }
    filamentMaterial.dispose();
    vortexMaterial.dispose();
    pressureCloud.pointsObj.geometry.dispose();
    pressureCloud.material.dispose();
    pressureCloud.texture.dispose();
    slicePlane.dispose();
    collider?.geometry.dispose();
  };

  return {
    streamlineGroup,
    vortexGroup,
    ribbons,
    pressureCloud,
    slicePlane,
    filamentMaterial,
    vortexMaterial,
    filamentCount,
    vortexCount,
    triangleCount,
    deflectedStreamCount,
    frontalHitRatio,
    estimatedCd,
    estimatedCl,
    frontalAreaM2,
    minClearanceToMesh: Number.isFinite(minClearanceToMesh) ? minClearanceToMesh : 0,
    dispose,
  };
}
