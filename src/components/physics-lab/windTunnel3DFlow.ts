import * as THREE from 'three';
import { MeshBVH, SAH, HitPointInfo } from 'three-mesh-bvh';
import {
  sampleCfdPressureRgb,
  sampleCfdThermalRgb,
  sampleCfdVelocityRgb,
} from './cfdColorMap';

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

export interface BvhFlowFieldBuildResult {
  streamlineGroup: THREE.Group;
  ribbons: RibbonMeta3D[];
  pressureCloud: PressureCloudMeta3D;
  triangleCount: number;
  deflectedStreamCount: number;
  frontalHitRatio: number;
  estimatedCd: number;
  estimatedCl: number;
  frontalAreaM2: number;
  minClearanceToMesh: number;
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
}

interface MergedBvhCollider {
  bvh: MeshBVH;
  geometry: THREE.BufferGeometry;
  faceNormals: Float32Array;
  triangleCount: number;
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

/**
 * Merges all visible solid meshes of any 3D model (procedural or uploaded GLB/OBJ/STL)
 * into a single world-space BufferGeometry and builds a SAH MeshBVH for ultra-fast
 * closest-point contour queries & RK4 streamline wrapping.
 */
export function buildWorldSpaceMeshBVH(targetMeshes: THREE.Mesh[]): MergedBvhCollider | null {
  const positionChunks: Float32Array[] = [];
  let totalVerts = 0;

  for (let mIdx = 0; mIdx < targetMeshes.length; mIdx++) {
    const mesh = targetMeshes[mIdx];
    const mat = mesh.material as THREE.MeshPhysicalMaterial | undefined;
    // Ignore translucent cutaway ghost shells so flow wraps cleanly over solid payload/fairing
    if (mat && !Array.isArray(mat) && mat.transparent && mat.opacity < 0.35) {
      continue;
    }
    const srcGeo = mesh.geometry;
    if (!srcGeo || !srcGeo.attributes.position) continue;

    mesh.updateMatrixWorld(true);
    const posAttr = srcGeo.attributes.position;
    const index = srcGeo.index;
    const triVertCount = index ? index.count : posAttr.count;
    if (triVertCount < 3) continue;

    const worldArr = new Float32Array(triVertCount * 3);
    const matW = mesh.matrixWorld;

    if (index) {
      for (let i = 0; i < triVertCount; i++) {
        const vi = index.getX(i);
        _pWork.set(posAttr.getX(vi), posAttr.getY(vi), posAttr.getZ(vi)).applyMatrix4(matW);
        worldArr[i * 3] = _pWork.x;
        worldArr[i * 3 + 1] = _pWork.y;
        worldArr[i * 3 + 2] = _pWork.z;
      }
    } else {
      for (let i = 0; i < triVertCount; i++) {
        _pWork.set(posAttr.getX(i), posAttr.getY(i), posAttr.getZ(i)).applyMatrix4(matW);
        worldArr[i * 3] = _pWork.x;
        worldArr[i * 3 + 1] = _pWork.y;
        worldArr[i * 3 + 2] = _pWork.z;
      }
    }

    positionChunks.push(worldArr);
    totalVerts += triVertCount;
  }

  if (totalVerts < 3) return null;

  const mergedPositions = new Float32Array(totalVerts * 3);
  let offset = 0;
  for (let i = 0; i < positionChunks.length; i++) {
    mergedPositions.set(positionChunks[i], offset);
    offset += positionChunks[i].length;
  }

  const triangleCount = Math.floor(totalVerts / 3);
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

  const bvh = new MeshBVH(geometry, { strategy: SAH, maxDepth: 28, targetLeafSize: 10 });

  return {
    bvh,
    geometry,
    faceNormals,
    triangleCount,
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
  seedIdx: number
): SampledField {
  // Base oncoming freestream (+X with subtle yaw cross-component)
  let vx = Math.cos(yawRad * 0.45);
  let vy = 0;
  let vz = Math.sin(yawRad * 0.45) * 0.35;
  let speedRatio = 1.0;
  let cp = 0.0;
  let thermal = 0.08;
  let distToMesh = 99;
  let hitSurface = false;

  const influenceRadius = 0.78;
  const xMin = modelBox.min.x;
  const xMax = modelBox.max.x;
  const yMin = modelBox.min.y;
  const yMax = modelBox.max.y;
  const halfZ = Math.max(0.45, size.z * 0.52);

  // 1. Exact three-mesh-bvh closest-point contour deflection & Bernoulli pressure/speed coupling
  if (
    collider &&
    pos.x >= xMin - 1.15 &&
    pos.x <= xMax + 1.05 &&
    pos.y >= yMin - 0.9 &&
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
      const wStrong = Math.pow(prox, 1.35);

      // Blend outward radial vector (pos - hit.point) with triangle face normal for smooth continuous wrapping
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
        // Ensure face normal points outward toward sample point
        if (_normalBlend.dot(_radial) < 0) {
          _normalBlend.negate();
        }
        _normalBlend.lerp(_radial, 0.52).normalize();
      } else {
        _normalBlend.copy(_radial);
      }

      // Check windward facing: n_x < 0 means surface faces directly into oncoming +X wind
      const windward = -_normalBlend.x; // +1 at nose stagnation, 0 at roof/side, -1 at rear face
      const vDotN = vx * _normalBlend.x + vy * _normalBlend.y + vz * _normalBlend.z;

      // Project out inward normal velocity so streamlines hug around actual 3D contours!
      if (vDotN < 0) {
        const cancelFactor = 1.08 * wStrong + 0.28 * w;
        vx -= _normalBlend.x * vDotN * cancelFactor;
        vy -= _normalBlend.y * vDotN * cancelFactor;
        vz -= _normalBlend.z * vDotN * cancelFactor;
      }

      // Gentle Coandă contour adherence right outside the skin + outward clearance repulsion if very close
      const pad = 0.085;
      if (distToMesh < pad) {
        const push = ((pad - distToMesh) / pad) * 0.92;
        vx += _normalBlend.x * push * 0.35;
        vy += _normalBlend.y * push;
        vz += _normalBlend.z * push;
        hitSurface = true;
      } else if (distToMesh < 0.32) {
        hitSurface = true;
      }

      // Prevent downward trapping into the solid road for ground vehicles
      if (isGroundVehicle && pos.y < 0.24 && _normalBlend.y < -0.15) {
        vy = Math.max(vy, 0.02);
      }

      // Physical Bernoulli Pressure (Cp) + Speed Coupling:
      if (windward > 0.22) {
        // High-Pressure Stagnation Cushion (Red/Orange) ahead of nose, windshield, front wing, splitter
        const stag = Math.min(1, (windward - 0.22) / 0.78) * wStrong;
        speedRatio = Math.max(0.24, 1.0 - stag * 0.68);
        cp = Math.min(1.0, cp + stag * 1.12);
        thermal = Math.max(thermal, 0.3 + stag * 0.72);
      } else if (windward > -0.35) {
        // Tangential Acceleration over curved upper wings, roof, canopy, sidepods -> Low Pressure Suction (Blue/Cyan)
        const curvatureFactor = (1 - Math.abs(windward)) * wStrong;
        const topBoost = _normalBlend.y > 0.2 ? 1.18 : 0.85;
        speedRatio = Math.min(1.68, 1.0 + curvatureFactor * 0.64 * topBoost);
        cp = Math.max(-1.0, cp - curvatureFactor * 0.82 * topBoost);
        thermal = Math.max(thermal, 0.24 + curvatureFactor * 0.42);
      } else {
        // Leeward / rear suction base-pressure drop
        const lee = Math.min(1, (-windward - 0.35) / 0.65) * w;
        speedRatio = Math.max(0.26, 1.0 - lee * 0.56);
        cp = Math.max(-0.9, cp - lee * 0.58);
        thermal = Math.max(thermal, 0.25 + lee * 0.46);
      }
    }
  }

  // 2. Ground Effect Venturi Underbody Suction Channel (Ground Vehicles ONLY)
  if (
    isGroundVehicle &&
    groundEffect > 0.04 &&
    pos.x >= xMin - 0.15 &&
    pos.x <= xMax + 0.55 &&
    Math.abs(pos.z - center.z) <= halfZ * 0.92 &&
    pos.y <= Math.max(0.26, yMin + 0.28)
  ) {
    const xFrac = (pos.x - xMin) / Math.max(0.2, xMax - xMin);
    const bell = xFrac > 0.82 ? Math.max(0.3, 1 - (xFrac - 0.82) * 1.5) : 0.6 + 0.4 * Math.sin(Math.min(1, Math.max(0, xFrac)) * Math.PI);
    const venturi = groundEffect * bell;
    vx = Math.max(vx, 1.0 + venturi * 0.52);
    speedRatio = Math.max(speedRatio, Math.min(1.68, 1.16 + venturi * 0.5));
    cp = Math.min(cp, -0.42 - venturi * 0.78);
    if (xFrac > 0.74) {
      // Rear diffuser upsweep draws underbody jet upward into the wake
      vy += venturi * 0.24;
    }
    hitSurface = true;
  }

  // 3. Swirling Turbulent Blue Wake Corridor behind the rear of the object
  if (pos.x > xMax - 0.12) {
    const wakeDist = Math.max(0, pos.x - xMax);
    const inWakeZ = Math.abs(pos.z - center.z) <= halfZ * 1.24;
    const inWakeY = pos.y >= Math.max(0.05, yMin - 0.14) && pos.y <= yMax * 1.18 + 0.18;

    if (inWakeZ && inWakeY) {
      const zNorm = Math.abs(pos.z - center.z) / (halfZ * 1.24);
      const yMid = (yMin + yMax) * 0.5;
      const yHalf = Math.max(0.32, (yMax - yMin) * 0.62);
      const yNorm = Math.abs(pos.y - yMid) / yHalf;
      const envelope = Math.max(0, 1 - Math.hypot(zNorm * 0.85, yNorm * 0.85));
      const decay = Math.exp(-wakeDist * 0.26) * envelope;

      if (decay > 0.04) {
        const sideSign = pos.z >= center.z ? 1 : -1;
        const phase = wakeDist * 2.55 + seedIdx * 0.55;
        const swirlAmp = (0.28 + 0.24 * (1 - Math.exp(-wakeDist * 0.65))) * decay;

        vy += Math.cos(phase) * swirlAmp * 0.92;
        vz += Math.sin(phase) * sideSign * swirlAmp * 1.05;
        vx = Math.max(0.32, vx * (1 - 0.55 * decay));

        speedRatio = Math.min(speedRatio, Math.max(0.16, 0.24 + (1 - decay) * 0.62));
        cp = Math.min(cp, -0.32 - decay * 0.52);
        thermal = Math.max(thermal, 0.2 + decay * 0.48);
      }
    }
  }

  // Keep flow velocity direction forward-dominant so RK4 never stalls backward indefinitely
  vx = Math.max(0.28, vx);
  const mag = Math.hypot(vx, vy, vz);
  if (mag > 1e-4) {
    // Normalize direction to ~1 while preserving actual physical speedRatio for coloring
    vx /= mag;
    vy /= mag;
    vz /= mag;
  }

  return {
    vx,
    vy,
    vz,
    speedRatio: Math.max(0.14, Math.min(1.72, speedRatio)),
    cp: Math.max(-1.0, Math.min(1.0, cp)),
    thermal: Math.max(0.05, Math.min(1.0, thermal)),
    distToMesh,
    hitSurface,
  };
}

/**
 * Creates a soft glowing radial sprite texture for volumetric High/Low Pressure air clouds.
 */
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

/**
 * Generates animated Volumetric High-Pressure (Glowing Red/Orange) & Low-Pressure (Glowing Deep Blue/Cyan)
 * air clouds directly around the BVH surface contours, Venturi underbody, and rear turbulent wake!
 */
function buildVolumetricPressureCloud(
  collider: MergedBvhCollider | null,
  modelBox: THREE.Box3,
  center: THREE.Vector3,
  size: THREE.Vector3,
  isGroundVehicle: boolean,
  groundEffect: number
): PressureCloudMeta3D {
  const maxPoints = 460;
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

    // High contrast glowing Red/Orange for High Pressure (+Cp) vs Deep Blue/Cyan for Low Pressure (-Cp)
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

  // Deterministic pseudo-random helper so cloud distribution is stable & balanced
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // A. Sample surface-hugging High-Pressure (front noses/wings/windshield) & Low-Pressure (upper skin) clouds from BVH triangles
  if (collider && collider.triangleCount > 0) {
    const posAttr = collider.geometry.attributes.position as THREE.BufferAttribute;
    const sampleBudget = 270;
    const stride = Math.max(1, Math.floor(collider.triangleCount / sampleBudget));

    for (let t = 0; t < collider.triangleCount && count < 280; t += stride) {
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
      const windward = -nx; // +1 facing wind

      // High-pressure stagnation zone in front of windward leading faces (nose, front wing, windshield, rear wing face)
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
        // Low-pressure suction air racing over curved upper roof / wings / canopy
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

  // B. Underbody Venturi Ground Effect Low-Pressure Suction Plume (Ground Vehicles ONLY)
  if (isGroundVehicle && groundEffect > 0.06) {
    const venturiPuffs = 85;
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

  // C. Swirling Blue Low-Pressure Rear Wake Turbulence Clouds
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
    size: 0.52,
    map: texture,
    vertexColors: true,
    transparent: true,
    opacity: 0.42,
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

/**
 * Main 3D CFD Streamline + BVH + RK4 + Volumetric Pressure Air Cloud builder.
 * Wraps dense RK4 streamlines tightly around the exact 3D mesh contours (procedural or uploaded)
 * and builds animated High-Pressure (Red/Orange) & Low-Pressure (Blue/Cyan) air clouds.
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
  } = options;

  const streamlineGroup = new THREE.Group();
  streamlineGroup.name = 'cfd_3d_bvh_rk4_streamlines';
  const ribbons: RibbonMeta3D[] = [];

  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  modelBox.getSize(size);
  modelBox.getCenter(center);

  const collider = buildWorldSpaceMeshBVH(targetMeshes);

  const xStart = -4.6;
  const xEnd = 5.6;
  const segCount = 62;
  const stepH = (xEnd - xStart) / segCount;
  const yawRad = (yawDeg * Math.PI) / 180;
  const pitchRad = (pitchDeg * Math.PI) / 180;

  const yMin = modelBox.min.y;
  const yMax = Math.max(yMin + 0.55, modelBox.max.y);
  const halfZ = Math.max(0.5, size.z * 0.55);

  // Seed vertical tiers dynamically so:
  // - Ground vehicles have an explicit underbody Venturi tier + hood/roof/wing tiers
  // - Floating aerospace objects have full 360° underbelly, fuselage-center, canopy, and upper tiers!
  const yTiers = isGroundVehicle
    ? [
        Math.max(0.08, yMin + 0.08),
        yMin + size.y * 0.28,
        yMin + size.y * 0.54,
        yMin + size.y * 0.82,
        yMax + 0.22,
      ]
    : [
        Math.max(0.28, yMin - 0.16),
        yMin + size.y * 0.18,
        center.y,
        yMin + size.y * 0.82,
        yMax + 0.18,
      ];

  const zCols = 11;

  const ribbonMat = new THREE.MeshBasicMaterial({
    vertexColors: true,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
  });

  const vortexMat = new THREE.MeshBasicMaterial({
    vertexColors: true,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const buildRibbonMesh = (
    pts: THREE.Vector3[],
    spds: number[],
    cps: number[],
    therms: number[],
    halfWidth: number,
    mat: THREE.Material,
    phaseOffset: number,
    isWakeRibbon: boolean,
    isVortexRibbon: boolean
  ) => {
    const count = pts.length;
    const positions = new Float32Array(count * 2 * 3);
    const colors = new Float32Array(count * 2 * 3);
    const indices: number[] = [];
    const baseSpeedNorm = new Float32Array(count);
    const basePressureCp = new Float32Array(count);
    const baseThermalNorm = new Float32Array(count);

    const tangent = new THREE.Vector3();
    const sideVec = new THREE.Vector3();
    const upRef = new THREE.Vector3(0, 1, 0);

    for (let i = 0; i < count; i++) {
      const pt = pts[i];
      const prev = pts[Math.max(0, i - 1)];
      const next = pts[Math.min(count - 1, i + 1)];
      tangent.subVectors(next, prev).normalize();
      sideVec.crossVectors(tangent, upRef);
      if (sideVec.lengthSq() < 1e-4) sideVec.set(0, 0, 1);
      else sideVec.normalize();

      const wx = sideVec.x * halfWidth;
      const wy = isVortexRibbon ? halfWidth * 0.72 : 0.013;
      const wz = sideVec.z * halfWidth;

      const v0 = i * 2;
      const v1 = v0 + 1;

      positions[v0 * 3] = pt.x - wx;
      positions[v0 * 3 + 1] = pt.y - wy;
      positions[v0 * 3 + 2] = pt.z - wz;

      positions[v1 * 3] = pt.x + wx;
      positions[v1 * 3 + 1] = pt.y + wy;
      positions[v1 * 3 + 2] = pt.z + wz;

      const norm = Math.max(0, Math.min(1, (spds[i] - 0.14) / 1.54));
      baseSpeedNorm[i] = norm;
      basePressureCp[i] = Math.max(-1, Math.min(1, cps[i]));
      baseThermalNorm[i] = Math.max(0, Math.min(1, therms[i]));

      const rgb =
        streamlineColorMode === 'pressure'
          ? sampleCfdPressureRgb(basePressureCp[i])
          : streamlineColorMode === 'thermal'
          ? sampleCfdThermalRgb(baseThermalNorm[i])
          : sampleCfdVelocityRgb(norm);

      colors[v0 * 3] = rgb.r / 255;
      colors[v0 * 3 + 1] = rgb.g / 255;
      colors[v0 * 3 + 2] = rgb.b / 255;
      colors[v1 * 3] = rgb.r / 255;
      colors[v1 * 3 + 1] = rgb.g / 255;
      colors[v1 * 3 + 2] = rgb.b / 255;

      if (i < count - 1) {
        indices.push(v0, v1, v0 + 2);
        indices.push(v1, v1 + 2, v0 + 2);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.setIndex(indices);

    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    streamlineGroup.add(mesh);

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

  // 1. Primary 55 True RK4 Streamline Ribbons tightly wrapping the 3D MeshBVH contour!
  for (let ty = 0; ty < yTiers.length; ty++) {
    const seedY = yTiers[ty];
    for (let cz = 0; cz < zCols; cz++) {
      totalStreams++;
      const fracZ = zCols > 1 ? cz / (zCols - 1) - 0.5 : 0;
      const seedZ = center.z + fracZ * (halfZ * 2.45);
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
          seedIdx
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
          seedIdx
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
          seedIdx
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
          seedIdx
        );
        k4.set(f4.vx, f4.vy, f4.vz);

        // Combine RK4 step
        const stepX = (k1.x + 2 * k2.x + 2 * k3.x + k4.x) / 6;
        const stepY = (k1.y + 2 * k2.y + 2 * k3.y + k4.y) / 6;
        const stepZ = (k1.z + 2 * k2.z + 2 * k3.z + k4.z) / 6;

        pCur.x += Math.max(0.45, stepX) * stepH;
        pCur.y += stepY * stepH;
        pCur.z += stepZ * stepH;

        // Hard BVH surface skin-clearance guard so no streamline ever penetrates inside mesh triangles
        if (
          collider &&
          pCur.x >= modelBox.min.x - 0.15 &&
          pCur.x <= modelBox.max.x + 0.15 &&
          Math.abs(pCur.z - center.z) <= halfZ + 0.25
        ) {
          pushHit.distance = Infinity;
          pushHit.faceIndex = -1;
          const skinHit = collider.bvh.closestPointToPoint(pCur, pushHit, 0, 0.065);
          if (skinHit && skinHit.distance < 0.055) {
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
            pCur.copy(skinHit.point).addScaledVector(pushVec, 0.06);
          }
        }

        // Floor containment (only above rolling road for ground vehicles; generous tunnel floor for floating objects)
        pCur.y = Math.max(isGroundVehicle ? 0.045 : 0.12, Math.min(3.55, pCur.y));
        pCur.z = Math.max(-2.85, Math.min(2.85, pCur.z));

        const dyDeflect = pCur.y - seedY;
        if (dyDeflect > 0.04) upperDeflectionSum += dyDeflect;
        else if (dyDeflect < -0.04) lowerDeflectionSum += -dyDeflect;
      }

      if (interacted) deflectedStreamCount++;

      buildRibbonMesh(
        pts,
        spds,
        cps,
        therms,
        interacted ? 0.023 : 0.015,
        ribbonMat,
        (ty * 0.23 + cz * 0.17) % 1.0,
        interacted,
        false
      );
    }
  }

  // 2. Counter-Rotating Spiraling 3D Wingtip & Rear-Diffuser Helical Vortices
  if (hasWingedVortices) {
    const vortexOrigins: Array<{
      y: number;
      z: number;
      sign: number;
      radius: number;
      isDiffuser: boolean;
    }> = [
      { y: yMax * 0.9, z: center.z - halfZ * 0.94, sign: -1, radius: 0.22, isDiffuser: false },
      { y: yMax * 0.9, z: center.z + halfZ * 0.94, sign: 1, radius: 0.22, isDiffuser: false },
    ];

    if (isGroundVehicle) {
      vortexOrigins.push(
        {
          y: Math.max(0.14, yMin + 0.18),
          z: center.z - halfZ * 0.62,
          sign: 1,
          radius: 0.16 + groundEffect * 0.1,
          isDiffuser: true,
        },
        {
          y: Math.max(0.14, yMin + 0.18),
          z: center.z + halfZ * 0.62,
          sign: -1,
          radius: 0.16 + groundEffect * 0.1,
          isDiffuser: true,
        }
      );
    }

    const vSegs = 56;
    const vStartX = modelBox.max.x - 0.18;
    const vLen = xEnd - vStartX;

    vortexOrigins.forEach((vo, vIdx) => {
      for (let strand = 0; strand < 2; strand++) {
        const pts: THREE.Vector3[] = [];
        const spds: number[] = [];
        const cps: number[] = [];
        const therms: number[] = [];
        const strandPhase = strand * Math.PI;

        for (let s = 0; s <= vSegs; s++) {
          const u = s / vSegs;
          const x = vStartX + u * vLen;
          const expand = 0.28 + u * 1.18;
          const r = vo.radius * expand;
          const theta = u * Math.PI * 6.5 * vo.sign + strandPhase;

          const coreY = Math.max(
            0.12,
            vo.y + (vo.isDiffuser ? u * 0.34 : -u * 0.08) + Math.sin(theta) * r * 0.85
          );
          const coreZ = vo.z + vo.sign * u * 0.16 + Math.cos(theta) * r;

          pts.push(new THREE.Vector3(x, coreY, coreZ));
          spds.push(vo.isDiffuser ? 0.24 + (1 - u) * 0.34 : 0.2 + (1 - u) * 0.4);
          cps.push(-(0.55 + (1 - u) * 0.42)); // Deep blue low-pressure vortex core!
          therms.push(0.56 * (1 - u * 0.65));
        }

        buildRibbonMesh(
          pts,
          spds,
          cps,
          therms,
          0.021,
          vortexMat,
          (vIdx * 0.23 + strand * 0.5) % 1.0,
          true,
          true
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

  // Dispose temporary merged BVH geometry cleanly after building streamlines & pressure clouds
  const triangleCount = collider?.triangleCount ?? 0;
  collider?.geometry.dispose();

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

  return {
    streamlineGroup,
    ribbons,
    pressureCloud,
    triangleCount,
    deflectedStreamCount,
    frontalHitRatio,
    estimatedCd,
    estimatedCl,
    frontalAreaM2,
    minClearanceToMesh: Number.isFinite(minClearanceToMesh) ? minClearanceToMesh : 0,
  };
}
