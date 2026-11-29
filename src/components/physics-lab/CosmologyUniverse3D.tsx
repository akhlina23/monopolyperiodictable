import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  Compass,
  Globe2,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Triangle,
} from 'lucide-react';
import { COSMOLOGY_MODELS, UniverseModelId } from './warpCosmologyPhysics';
import {
  detectSoftwareWebGL,
  disposeObject3DTree,
  scheduleSoftwareAfterDraw,
} from './threeLabUtils';

const _tmpCol = new THREE.Color();

function createSoftHaloTexture(inner: string, outer: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 3, 64, 64, 64);
  grad.addColorStop(0, inner);
  grad.addColorStop(0.4, outer);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Helper to create a glowing 3D laser tube triangle connecting 3 curved geodesic edge arrays.
 */
function buildLaserTriangleGroup(
  edges: THREE.Vector3[][],
  colorHex: number
): THREE.Group {
  const grp = new THREE.Group();
  const tubeMat = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0.96,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const nodeMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
  });
  const nodeGeo = new THREE.SphereGeometry(0.16, 14, 14);

  for (const pts of edges) {
    const curve = new THREE.CatmullRomCurve3(pts);
    const tubeGeo = new THREE.TubeGeometry(curve, 36, 0.055, 8, false);
    grp.add(new THREE.Mesh(tubeGeo, tubeMat));

    const vNode = new THREE.Mesh(nodeGeo, nodeMat);
    vNode.position.copy(pts[0]);
    grp.add(vNode);
  }
  return grp;
}

/**
 * Builds the 3D scene root for any of the 6 cosmological universe models.
 */
function buildUniverseModelGroup(
  modelId: UniverseModelId,
  haloTex: THREE.CanvasTexture
): {
  root: THREE.Group;
  laserGroup: THREE.Group;
  animate: (t: number, dt: number) => void;
} {
  const root = new THREE.Group();
  let laserGroup = new THREE.Group();
  let animate: (t: number, dt: number) => void = () => {};

  if (modelId === 'flat') {
    // 1. Flat Euclidean ΛCDM: 3D luminous cosmic web lattice + observable universe horizon shell
    const boxSize = 8.4;
    const gridHelperA = new THREE.GridHelper(boxSize, 12, 0x38bdf8, 0x1d4ed8);
    gridHelperA.position.y = -2.2;
    const gridHelperB = new THREE.GridHelper(boxSize, 12, 0x22d3ee, 0x1e3a8a);
    gridHelperB.position.y = 2.2;
    root.add(gridHelperA, gridHelperB);

    // Vertical cosmic lattice pillars
    const pillarPts: THREE.Vector3[] = [];
    for (let x = -4.2; x <= 4.21; x += 2.1) {
      for (let z = -4.2; z <= 4.21; z += 2.1) {
        pillarPts.push(new THREE.Vector3(x, -2.2, z), new THREE.Vector3(x, 2.2, z));
      }
    }
    const pillarGeo = new THREE.BufferGeometry().setFromPoints(pillarPts);
    const pillarMat = new THREE.LineBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.25,
    });
    root.add(new THREE.LineSegments(pillarGeo, pillarMat));

    // Observable Universe horizon bubble (translucent sphere)
    const obsGeo = new THREE.SphereGeometry(4.1, 36, 28);
    const obsMat = new THREE.MeshPhysicalMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.16,
      transparent: true,
      opacity: 0.11,
      roughness: 0.2,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    root.add(new THREE.Mesh(obsGeo, obsMat));

    // Galaxy filament nodes inside observable universe
    const galCount = 260;
    const galPos = new Float32Array(galCount * 3);
    const galCol = new Float32Array(galCount * 3);
    let s = 1043;
    const rnd = () => {
      s = (s * 1664525 + 1013904223) % 4294967296;
      return s / 4294967296;
    };
    for (let i = 0; i < galCount; i++) {
      galPos[i * 3] = (rnd() - 0.5) * 7.6;
      galPos[i * 3 + 1] = (rnd() - 0.5) * 3.8;
      galPos[i * 3 + 2] = (rnd() - 0.5) * 7.6;
      _tmpCol.setHex(rnd() > 0.5 ? 0x7dd3fc : 0xfde68a);
      galCol[i * 3] = _tmpCol.r;
      galCol[i * 3 + 1] = _tmpCol.g;
      galCol[i * 3 + 2] = _tmpCol.b;
    }
    const galGeo = new THREE.BufferGeometry();
    galGeo.setAttribute('position', new THREE.BufferAttribute(galPos, 3));
    galGeo.setAttribute('color', new THREE.BufferAttribute(galCol, 3));
    root.add(
      new THREE.Points(
        galGeo,
        new THREE.PointsMaterial({
          size: 0.2,
          vertexColors: true,
          transparent: true,
          opacity: 0.9,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      )
    );

    // Exact flat Euclidean Laser Triangle (Σθ = 180°)
    const a = new THREE.Vector3(-2.8, 0.2, 1.9);
    const b = new THREE.Vector3(2.8, 0.2, 1.9);
    const c = new THREE.Vector3(0, 0.2, -2.7);
    laserGroup = buildLaserTriangleGroup(
      [
        [a, b],
        [b, c],
        [c, a],
      ],
      0x38bdf8
    );
    root.add(laserGroup);
  } else if (modelId === 'closed') {
    // 2. Closed Positive Curvature Hypersphere (k = +1, Ω₀ > 1)
    const R = 4.15;
    const sphereGeo = new THREE.SphereGeometry(R, 40, 32);
    const sphereMat = new THREE.MeshStandardMaterial({
      color: 0xd97706,
      emissive: 0xb45309,
      emissiveIntensity: 0.22,
      transparent: true,
      opacity: 0.2,
      roughness: 0.25,
      metalness: 0.15,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    root.add(new THREE.Mesh(sphereGeo, sphereMat));

    const wireSphere = new THREE.Mesh(
      new THREE.SphereGeometry(R + 0.02, 24, 18),
      new THREE.MeshBasicMaterial({
        color: 0xf59e0b,
        wireframe: true,
        transparent: true,
        opacity: 0.34,
      })
    );
    root.add(wireSphere);

    // Geodesic spherical laser triangle bowing outward (Σθ > 180°)
    const slerpArc = (v1: THREE.Vector3, v2: THREE.Vector3, steps = 20) => {
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= steps; i++) {
        const f = i / steps;
        const p = new THREE.Vector3().lerpVectors(v1, v2, f).normalize().multiplyScalar(R + 0.09);
        pts.push(p);
      }
      return pts;
    };
    const pNorth = new THREE.Vector3(0, 1, 0).normalize();
    const pEq1 = new THREE.Vector3(0.92, -0.15, 0.38).normalize();
    const pEq2 = new THREE.Vector3(-0.35, -0.15, 0.92).normalize();
    laserGroup = buildLaserTriangleGroup(
      [slerpArc(pNorth, pEq1), slerpArc(pEq1, pEq2), slerpArc(pEq2, pNorth)],
      0xfbbf24
    );
    root.add(laserGroup);
  } else if (modelId === 'open') {
    // 3. Open Negative Curvature Hyperbolic Saddle (k = -1, Pringle geometry)
    const seg = 52;
    const span = 8.8;
    const saddleGeo = new THREE.PlaneGeometry(span, span, seg, seg);
    saddleGeo.rotateX(-Math.PI / 2);
    const pos = saddleGeo.attributes.position as THREE.BufferAttribute;
    const col = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const y = (x * x - z * z) * 0.145;
      pos.setY(i, y);
      const t = Math.max(0, Math.min(1, (y + 2.8) / 5.6));
      col[i * 3] = 0.42 + t * 0.56;
      col[i * 3 + 1] = 0.16 + (1 - Math.abs(t - 0.5) * 2) * 0.25;
      col[i * 3 + 2] = 0.72 - t * 0.25;
    }
    saddleGeo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    saddleGeo.computeVertexNormals();

    root.add(
      new THREE.Mesh(
        saddleGeo,
        new THREE.MeshBasicMaterial({
          vertexColors: true,
          wireframe: true,
          transparent: true,
          opacity: 0.72,
        })
      )
    );
    root.add(
      new THREE.Mesh(
        saddleGeo,
        new THREE.MeshBasicMaterial({
          vertexColors: true,
          transparent: true,
          opacity: 0.18,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      )
    );

    // Hyperbolic inward-bowing laser triangle (Σθ < 180°)
    const saddleY = (x: number, z: number) => (x * x - z * z) * 0.145 + 0.12;
    const buildSaddleArc = (ax: number, az: number, bx: number, bz: number) => {
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= 20; i++) {
        const f = i / 20;
        const bow = Math.sin(f * Math.PI) * 0.34;
        const x = (ax + (bx - ax) * f) * (1 - bow);
        const z = (az + (bz - az) * f) * (1 - bow);
        pts.push(new THREE.Vector3(x, saddleY(x, z), z));
      }
      return pts;
    };
    laserGroup = buildLaserTriangleGroup(
      [
        buildSaddleArc(-2.8, 2.2, 2.8, 2.2),
        buildSaddleArc(2.8, 2.2, 0, -3.1),
        buildSaddleArc(0, -3.1, -2.8, 2.2),
      ],
      0xf472b6
    );
    root.add(laserGroup);
  } else if (modelId === 'torus') {
    // 4. Flat Finite 3-Torus / Donut Topology (T³) + Periodic Wrapping Light Beam
    const majorR = 3.5;
    const minorR = 1.45;
    const torusGeo = new THREE.TorusGeometry(majorR, minorR, 28, 64);
    torusGeo.rotateX(Math.PI / 2);

    root.add(
      new THREE.Mesh(
        torusGeo,
        new THREE.MeshStandardMaterial({
          color: 0x10b981,
          emissive: 0x059669,
          emissiveIntensity: 0.24,
          transparent: true,
          opacity: 0.2,
          roughness: 0.25,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      )
    );
    root.add(
      new THREE.Mesh(
        new THREE.TorusGeometry(majorR, minorR + 0.015, 18, 48).rotateX(Math.PI / 2),
        new THREE.MeshBasicMaterial({
          color: 0x34d399,
          wireframe: true,
          transparent: true,
          opacity: 0.42,
        })
      )
    );

    // Periodic wrapping light beam (circles both poloidal & toroidal loops)
    const beamPts: THREE.Vector3[] = [];
    for (let i = 0; i <= 140; i++) {
      const u = (i / 140) * Math.PI * 2;
      const v = u * 2;
      const rr = majorR + (minorR + 0.09) * Math.cos(v);
      beamPts.push(
        new THREE.Vector3(rr * Math.cos(u), (minorR + 0.09) * Math.sin(v), rr * Math.sin(u))
      );
    }
    const beamCurve = new THREE.CatmullRomCurve3(beamPts, true);
    root.add(
      new THREE.Mesh(
        new THREE.TubeGeometry(beamCurve, 120, 0.045, 8, true),
        new THREE.MeshBasicMaterial({
          color: 0x67e8f9,
          transparent: true,
          opacity: 0.8,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      )
    );

    // Traveling photon bead along periodic loop
    const photon = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 14, 14),
      new THREE.MeshBasicMaterial({ color: 0xfef08a })
    );
    root.add(photon);

    // Local flat patch laser triangle on upper torus surface (Σθ = 180° locally)
    const torusPt = (u: number, v: number) => {
      const rr = majorR + (minorR + 0.1) * Math.cos(v);
      return new THREE.Vector3(rr * Math.cos(u), (minorR + 0.1) * Math.sin(v), rr * Math.sin(u));
    };
    const buildTorusEdge = (u1: number, v1: number, u2: number, v2: number) => {
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= 14; i++) {
        const f = i / 14;
        pts.push(torusPt(u1 + (u2 - u1) * f, v1 + (v2 - v1) * f));
      }
      return pts;
    };
    laserGroup = buildLaserTriangleGroup(
      [
        buildTorusEdge(-0.35, 1.15, 0.35, 1.15),
        buildTorusEdge(0.35, 1.15, 0, 1.95),
        buildTorusEdge(0, 1.95, -0.35, 1.15),
      ],
      0x34d399
    );
    root.add(laserGroup);

    animate = (t: number) => {
      const frac = (t * 0.14) % 1;
      photon.position.copy(beamCurve.getPointAt(frac));
    };
  } else if (modelId === 'holographic') {
    // 5. Holographic Principle & AdS/CFT (Maldacena 1997 / ER = EPR Wormhole)
    const R = 4.45;
    // Outer CFT Quantum Boundary Sphere
    root.add(
      new THREE.Mesh(
        new THREE.SphereGeometry(R, 36, 28),
        new THREE.MeshBasicMaterial({
          color: 0xa78bfa,
          wireframe: true,
          transparent: true,
          opacity: 0.24,
        })
      )
    );

    // Quantum boundary particles (entangled qubits on the 2D skin)
    const qCount = 220;
    const qPos = new Float32Array(qCount * 3);
    const qCol = new Float32Array(qCount * 3);
    let s = 7731;
    const rnd = () => {
      s = (s * 1664525 + 1013904223) % 4294967296;
      return s / 4294967296;
    };
    const boundaryNodes: THREE.Vector3[] = [];
    for (let i = 0; i < qCount; i++) {
      const th = rnd() * Math.PI * 2;
      const ph = Math.acos(2 * rnd() - 1);
      const px = R * Math.sin(ph) * Math.cos(th);
      const py = R * Math.cos(ph);
      const pz = R * Math.sin(ph) * Math.sin(th);
      qPos[i * 3] = px;
      qPos[i * 3 + 1] = py;
      qPos[i * 3 + 2] = pz;
      if (i < 24) boundaryNodes.push(new THREE.Vector3(px, py, pz));
      _tmpCol.setHex(i % 2 === 0 ? 0x38bdf8 : 0xc084fc);
      qCol[i * 3] = _tmpCol.r;
      qCol[i * 3 + 1] = _tmpCol.g;
      qCol[i * 3 + 2] = _tmpCol.b;
    }
    const qGeo = new THREE.BufferGeometry();
    qGeo.setAttribute('position', new THREE.BufferAttribute(qPos, 3));
    qGeo.setAttribute('color', new THREE.BufferAttribute(qCol, 3));
    root.add(
      new THREE.Points(
        qGeo,
        new THREE.PointsMaterial({
          size: 0.22,
          vertexColors: true,
          transparent: true,
          opacity: 0.92,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      )
    );

    // Entanglement geodesic arcs diving into the emergent AdS bulk
    const arcMat = new THREE.LineBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.36,
      blending: THREE.AdditiveBlending,
    });
    for (let i = 0; i < boundaryNodes.length; i += 2) {
      const p1 = boundaryNodes[i];
      const p2 = boundaryNodes[(i + 1) % boundaryNodes.length];
      const mid = new THREE.Vector3().addVectors(p1, p2).multiplyScalar(0.24);
      const c = new THREE.QuadraticBezierCurve3(p1, mid, p2);
      const g = new THREE.BufferGeometry().setFromPoints(c.getPoints(20));
      root.add(new THREE.Line(g, arcMat));
    }

    // Twin Entangled Black Holes connected by an Einstein–Rosen (ER = EPR) Wormhole Bridge
    const bhMat = new THREE.MeshBasicMaterial({ color: 0x02040a });
    const bhA = new THREE.Mesh(new THREE.SphereGeometry(0.62, 24, 24), bhMat);
    bhA.position.set(-2.35, 0, 0);
    const bhB = new THREE.Mesh(new THREE.SphereGeometry(0.62, 24, 24), bhMat);
    bhB.position.set(2.35, 0, 0);
    root.add(bhA, bhB);

    const accMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ringA = new THREE.Mesh(new THREE.RingGeometry(0.7, 1.35, 48), accMat);
    ringA.position.set(-2.35, 0, 0);
    ringA.rotation.x = Math.PI / 2 - 0.3;
    const ringB = new THREE.Mesh(new THREE.RingGeometry(0.7, 1.35, 48), accMat);
    ringB.position.set(2.35, 0, 0);
    ringB.rotation.x = Math.PI / 2 + 0.3;
    root.add(ringA, ringB);

    // Wormhole throat (LatheGeometry rotated horizontally between -2.35 and +2.35)
    const throatPts: THREE.Vector2[] = [];
    for (let i = 0; i <= 24; i++) {
      const f = i / 24;
      const x = (f - 0.5) * 4.5;
      const radius = 0.24 + 0.44 * Math.pow((f - 0.5) * 2, 2);
      throatPts.push(new THREE.Vector2(radius, x));
    }
    const throatGeo = new THREE.LatheGeometry(throatPts, 28);
    throatGeo.rotateZ(Math.PI / 2);
    const throatMat = new THREE.MeshBasicMaterial({
      color: 0xc084fc,
      wireframe: true,
      transparent: true,
      opacity: 0.65,
      blending: THREE.AdditiveBlending,
    });
    const throatMesh = new THREE.Mesh(throatGeo, throatMat);
    root.add(throatMesh);

    const haloA = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: haloTex,
        color: 0xa78bfa,
        transparent: true,
        opacity: 0.55,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    haloA.position.set(-2.35, 0, 0);
    haloA.scale.setScalar(3.4);
    const haloB = haloA.clone();
    haloB.position.set(2.35, 0, 0);
    root.add(haloA, haloB);

    // Emergent AdS geodesic triangle dipping inward toward bulk
    const h1 = new THREE.Vector3(0, R - 0.1, 0);
    const h2 = new THREE.Vector3(0, -1.6, R * 0.9);
    const h3 = new THREE.Vector3(0, -1.6, -R * 0.9);
    const buildAdSEdge = (p1: THREE.Vector3, p2: THREE.Vector3) => {
      const mid = new THREE.Vector3().addVectors(p1, p2).multiplyScalar(0.28);
      return new THREE.QuadraticBezierCurve3(p1, mid, p2).getPoints(20);
    };
    laserGroup = buildLaserTriangleGroup(
      [buildAdSEdge(h1, h2), buildAdSEdge(h2, h3), buildAdSEdge(h3, h1)],
      0xc084fc
    );
    root.add(laserGroup);

    animate = (_t: number, dt: number) => {
      throatMesh.rotation.x += dt * 0.85;
      ringA.rotation.z += dt * 1.4;
      ringB.rotation.z -= dt * 1.4;
    };
  } else {
    // 6. Eternal Inflation Multiverse (Pocket Universe Bubble Foam)
    const bubbles: Array<{
      mesh: THREE.Mesh;
      halo: THREE.Sprite;
      basePos: THREE.Vector3;
      baseRadius: number;
      phase: number;
    }> = [];

    const specs = [
      { pos: [0, 0, 0], r: 1.75, color: 0x38bdf8 },
      { pos: [2.9, 1.1, 0.8], r: 1.25, color: 0xa78bfa },
      { pos: [-2.7, 0.9, 1.4], r: 1.15, color: 0x34d399 },
      { pos: [1.1, -1.8, -2.2], r: 1.32, color: 0xf59e0b },
      { pos: [-1.8, -1.5, -2.1], r: 1.05, color: 0xf472b6 },
      { pos: [2.6, -1.3, 2.3], r: 0.92, color: 0x22d3ee },
      { pos: [-3.1, 1.4, -1.5], r: 0.96, color: 0x818cf8 },
      { pos: [0.3, 2.7, -1.6], r: 0.88, color: 0xfbbf24 },
      { pos: [-0.8, 2.5, 2.2], r: 0.78, color: 0x67e8f9 },
      { pos: [3.6, 0.2, -1.7], r: 0.75, color: 0xfb7185 },
    ];

    for (let i = 0; i < specs.length; i++) {
      const sp = specs[i];
      const bGeo = new THREE.SphereGeometry(sp.r, 28, 22);
      const bMat = new THREE.MeshPhysicalMaterial({
        color: sp.color,
        emissive: sp.color,
        emissiveIntensity: 0.34,
        transparent: true,
        opacity: 0.28,
        roughness: 0.15,
        metalness: 0.1,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const bMesh = new THREE.Mesh(bGeo, bMat);
      bMesh.position.set(sp.pos[0], sp.pos[1], sp.pos[2]);

      const wire = new THREE.Mesh(
        new THREE.SphereGeometry(sp.r * 1.01, 14, 10),
        new THREE.MeshBasicMaterial({
          color: sp.color,
          wireframe: true,
          transparent: true,
          opacity: 0.3,
        })
      );
      bMesh.add(wire);
      root.add(bMesh);

      const halo = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: haloTex,
          color: sp.color,
          transparent: true,
          opacity: 0.48,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      halo.position.copy(bMesh.position);
      halo.scale.setScalar(sp.r * 3.1);
      root.add(halo);

      bubbles.push({
        mesh: bMesh,
        halo,
        basePos: bMesh.position.clone(),
        baseRadius: sp.r,
        phase: i * 0.85,
      });
    }

    // Quantum inflating vacuum foam filaments connecting pocket universes
    const linePts: THREE.Vector3[] = [];
    for (let i = 1; i < bubbles.length; i++) {
      linePts.push(bubbles[0].basePos, bubbles[i].basePos);
    }
    root.add(
      new THREE.LineSegments(
        new THREE.BufferGeometry().setFromPoints(linePts),
        new THREE.LineBasicMaterial({
          color: 0x818cf8,
          transparent: true,
          opacity: 0.32,
          blending: THREE.AdditiveBlending,
        })
      )
    );

    // Local flat laser triangle inside our central pocket universe (Σθ ≈ 180°)
    const p1 = new THREE.Vector3(-0.95, 0, 0.72);
    const p2 = new THREE.Vector3(0.95, 0, 0.72);
    const p3 = new THREE.Vector3(0, 0, -1.05);
    laserGroup = buildLaserTriangleGroup(
      [
        [p1, p2],
        [p2, p3],
        [p3, p1],
      ],
      0x22d3ee
    );
    root.add(laserGroup);

    animate = (t: number) => {
      for (let i = 0; i < bubbles.length; i++) {
        const b = bubbles[i];
        const pulse = 1 + Math.sin(t * 1.45 + b.phase) * 0.08;
        b.mesh.scale.setScalar(pulse);
        const drift = 1 + Math.sin(t * 0.8 + b.phase) * 0.05;
        b.mesh.position.copy(b.basePos).multiplyScalar(drift);
        b.halo.position.copy(b.mesh.position);
        b.halo.scale.setScalar(b.baseRadius * 3.1 * pulse);
      }
    };
  }

  return { root, laserGroup, animate };
}

export const CosmologyUniverse3D: React.FC = () => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [selectedModel, setSelectedModel] = useState<UniverseModelId>('flat');
  const [showLaserTest, setShowLaserTest] = useState<boolean>(true);
  const [autoRotate, setAutoRotate] = useState<boolean>(true);

  const stateRef = useRef({ selectedModel, showLaserTest, autoRotate });
  stateRef.current = { selectedModel, showLaserTest, autoRotate };

  const activeMeta = useMemo(
    () => COSMOLOGY_MODELS.find((m) => m.id === selectedModel) ?? COSMOLOGY_MODELS[0],
    [selectedModel]
  );

  const controlsRef = useRef<OrbitControls | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));

    const initW = Math.max(320, container.clientWidth);
    const initH = Math.max(320, container.clientHeight);
    renderer.setSize(initW, initH, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x02040b);
    scene.fog = new THREE.FogExp2(0x02040b, 0.012);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(44, initW / initH, 0.1, 200);
    camera.position.set(8.6, 6.2, 10.4);
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 0, 0);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.minDistance = 5.0;
    controls.maxDistance = 30.0;
    controls.update();
    controlsRef.current = controls;

    // Cinematic Deep-Space Lighting Rig
    scene.add(new THREE.AmbientLight(0x1e293b, 0.45));
    scene.add(new THREE.HemisphereLight(0x93c5fd, 0x0b1020, 0.85));
    const keyPt = new THREE.PointLight(0xfff1c1, 3.2, 50, 0.9);
    keyPt.position.set(8, 9, 10);
    const rimCyan = new THREE.DirectionalLight(0x38bdf8, 1.1);
    rimCyan.position.set(-10, 12, -10);
    scene.add(keyPt, rimCyan);

    const haloTex = createSoftHaloTexture('rgba(255,255,255,0.95)', 'rgba(167,139,250,0.42)');

    // Deep-Space Starfield
    const starCount = 1000;
    const starPos = new Float32Array(starCount * 3);
    const starCol = new Float32Array(starCount * 3);
    let seed = 8087;
    const rnd = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };
    for (let i = 0; i < starCount; i++) {
      const th = rnd() * Math.PI * 2;
      const ph = Math.acos(2 * rnd() - 1);
      const r = 36 + rnd() * 54;
      starPos[i * 3] = r * Math.sin(ph) * Math.cos(th);
      starPos[i * 3 + 1] = r * Math.cos(ph);
      starPos[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th);
      const t = rnd();
      _tmpCol.setHex(t > 0.65 ? 0xbae6fd : t > 0.35 ? 0xf8fafc : 0xe9d5ff);
      starCol[i * 3] = _tmpCol.r;
      starCol[i * 3 + 1] = _tmpCol.g;
      starCol[i * 3 + 2] = _tmpCol.b;
    }
    const starsGeo = new THREE.BufferGeometry();
    starsGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    starsGeo.setAttribute('color', new THREE.BufferAttribute(starCol, 3));
    const stars = new THREE.Points(
      starsGeo,
      new THREE.PointsMaterial({
        size: 0.24,
        vertexColors: true,
        transparent: true,
        opacity: 0.82,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    scene.add(stars);

    const modelHolder = new THREE.Group();
    scene.add(modelHolder);

    let currentBuiltModelId: UniverseModelId | null = null;
    let activeModelObj: ReturnType<typeof buildUniverseModelGroup> | null = null;

    const mountModel = (id: UniverseModelId) => {
      if (activeModelObj) {
        modelHolder.remove(activeModelObj.root);
        disposeObject3DTree(activeModelObj.root);
      }
      activeModelObj = buildUniverseModelGroup(id, haloTex);
      activeModelObj.laserGroup.visible = stateRef.current.showLaserTest;
      modelHolder.add(activeModelObj.root);
      currentBuiltModelId = id;
    };

    mountModel(stateRef.current.selectedModel);

    const ro = new ResizeObserver(() => {
      const w = Math.max(320, container.clientWidth);
      const h = Math.max(320, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    });
    ro.observe(container);

    let frameId = 0;
    let disposed = false;
    let prev = performance.now();
    let elapsed = 0;

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - prev) / 1000));
      prev = now;
      elapsed += dt;

      const st = stateRef.current;
      if (st.selectedModel !== currentBuiltModelId) {
        mountModel(st.selectedModel);
      }
      if (activeModelObj) {
        activeModelObj.laserGroup.visible = st.showLaserTest;
        activeModelObj.animate(elapsed, dt);
        if (st.autoRotate) {
          modelHolder.rotation.y += dt * 0.22;
        }
      }
      stars.rotation.y += dt * 0.005;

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

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }
    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      ro.disconnect();
      controls.dispose();
      controlsRef.current = null;
      cameraRef.current = null;
      disposeObject3DTree(scene);
      haloTex.dispose();
      envRT.dispose();
      renderer.dispose();
    };
  }, []);

  const handleResetView = () => {
    if (cameraRef.current && controlsRef.current) {
      cameraRef.current.position.set(8.6, 6.2, 10.4);
      controlsRef.current.target.set(0, 0, 0);
      controlsRef.current.update();
    }
  };

  return (
    <div className="space-y-4">
      {/* 6 Major Scientific Universe Models Switcher */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
        {COSMOLOGY_MODELS.map((model) => {
          const active = selectedModel === model.id;
          return (
            <button
              key={model.id}
              type="button"
              onClick={() => setSelectedModel(model.id)}
              className={`text-left px-3 py-2 rounded-xl border cursor-pointer transition-colors space-y-0.5 ${
                active
                  ? 'bg-slate-900 text-white shadow-md'
                  : 'bg-slate-900/65 border-white/10 text-[#CBD5E1] hover:border-white/25 hover:text-white'
              }`}
              style={
                active
                  ? { borderColor: model.accentHex, backgroundColor: `${model.accentHex}22` }
                  : undefined
              }
            >
              <div className="font-display text-xs font-bold leading-snug truncate">
                {model.shortTitle}
              </div>
              <div
                className="font-mono text-[10px] truncate"
                style={{ color: active ? model.accentHex : '#94A3B8' }}
              >
                {model.curvatureK}
              </div>
            </button>
          );
        })}
      </div>

      {/* Live Cosmology Telemetry Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
        <div className="rounded-xl bg-slate-900/75 border border-white/10 px-3 py-2">
          <div className="text-[11px] text-[#94A3B8]">Parameter Kerapatan (Ω₀)</div>
          <div
            className="font-mono tabular-nums text-xs sm:text-sm font-bold mt-0.5"
            style={{ color: activeMeta.accentHex }}
          >
            {activeMeta.omegaLabel}
          </div>
        </div>
        <div className="rounded-xl bg-slate-900/75 border border-white/10 px-3 py-2">
          <div className="text-[11px] text-[#94A3B8]">Kelengkungan Ruang (k)</div>
          <div className="font-mono tabular-nums text-xs sm:text-sm font-bold text-[#F4F1EA] mt-0.5">
            {activeMeta.curvatureK}
          </div>
        </div>
        <div className="rounded-xl bg-slate-900/75 border border-white/10 px-3 py-2">
          <div className="text-[11px] text-[#94A3B8]">Uji Segitiga Laser (Σθ)</div>
          <div className="font-mono tabular-nums text-xs sm:text-sm font-bold text-[#FDE68A] mt-0.5">
            {activeMeta.triangleSum}
          </div>
        </div>
        <div className="rounded-xl bg-slate-900/75 border border-white/10 px-3 py-2">
          <div className="text-[11px] text-[#94A3B8]">Topologi Geometri</div>
          <div className="text-xs font-semibold text-[#CBD5E1] mt-0.5 leading-snug">
            {activeMeta.topology}
          </div>
        </div>
        <div className="rounded-xl bg-slate-900/75 border border-white/10 px-3 py-2 col-span-2 sm:col-span-1">
          <div className="text-[11px] text-[#94A3B8]">Nasib Kosmik</div>
          <div className="text-xs font-semibold text-[#CBD5E1] mt-0.5 leading-snug">
            {activeMeta.fate}
          </div>
        </div>
      </div>

      {/* Interactive 3D Cosmology Viewport */}
      <div className="relative w-full h-[460px] sm:h-[520px] rounded-xl overflow-hidden border border-white/12 bg-[#02040B]">
        <div ref={mountRef} style={{ cursor: 'grab', touchAction: 'none' }} className="w-full h-full" />

        {/* Top-Left Model Title Overlay (Opaque — Zero backdrop-blur Over WebGL) */}
        <div className="pointer-events-none absolute top-3 left-3 px-3 py-2 rounded-lg bg-[#070B16]/92 border border-white/12 max-w-md space-y-0.5">
          <div className="flex items-center gap-1.5 text-xs font-display font-bold text-[#F4F1EA]">
            <Globe2 className="w-3.5 h-3.5 shrink-0" style={{ color: activeMeta.accentHex }} />
            <span>{activeMeta.title}</span>
          </div>
          <div className="text-[11px] text-[#94A3B8]">
            Seret untuk memutar 360° · Gulir untuk zoom · Uji segitiga laser kosmik aktif
          </div>
        </div>

        {/* Bottom-Center Controls Dock */}
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex flex-wrap items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#070B16]/94 border border-white/12 text-xs">
          <button
            type="button"
            onClick={() => setShowLaserTest((v) => !v)}
            className={`px-2.5 py-1 rounded-lg font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              showLaserTest
                ? 'bg-[#F59E0B]/25 border border-[#F59E0B]/60 text-[#FEF3C7]'
                : 'bg-slate-900/80 border border-white/10 text-[#94A3B8] hover:text-white'
            }`}
          >
            <Triangle className="w-3.5 h-3.5" />
            <span>Uji Segitiga Laser ({activeMeta.triangleSum})</span>
          </button>

          <button
            type="button"
            onClick={() => setAutoRotate((v) => !v)}
            className={`px-2.5 py-1 rounded-lg font-medium inline-flex items-center gap-1 cursor-pointer whitespace-nowrap ${
              autoRotate
                ? 'bg-[#38BDF8]/22 border border-[#38BDF8]/50 text-[#E0F2FE]'
                : 'bg-slate-900/80 border border-white/10 text-[#94A3B8] hover:text-white'
            }`}
          >
            {autoRotate ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span>{autoRotate ? 'Rotasi Aktif' : 'Rotasi Dijeda'}</span>
          </button>

          <button
            type="button"
            onClick={handleResetView}
            className="px-2.5 py-1 rounded-lg bg-slate-900/80 hover:bg-slate-800 border border-white/10 text-[#CBD5E1] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Kamera</span>
          </button>
        </div>
      </div>

      {/* Model Insight + Laser Geometry Explanation */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
        <div className="lg:col-span-7 rounded-xl bg-slate-900/65 border border-white/10 p-4 space-y-1.5">
          <div className="flex items-center gap-1.5 text-xs font-display font-bold text-[#F4F1EA]">
            <Sparkles className="w-4 h-4" style={{ color: activeMeta.accentHex }} />
            <span>Karakteristik Geometri &amp; Fisika Model</span>
          </div>
          <p className="text-xs text-[#CBD5E1] leading-relaxed">{activeMeta.summary}</p>
        </div>

        <div className="lg:col-span-5 rounded-xl bg-slate-900/65 border border-white/10 p-4 space-y-1.5">
          <div className="flex items-center gap-1.5 text-xs font-display font-bold text-[#FDE68A]">
            <Compass className="w-4 h-4 text-[#F59E0B]" />
            <span>Eksperimen Segitiga Laser Kosmik</span>
          </div>
          <p className="text-xs text-[#CBD5E1] leading-relaxed">{activeMeta.laserTestNote}</p>
        </div>
      </div>
    </div>
  );
};
