import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Camera, RotateCcw } from 'lucide-react';
import {
  BENCH_HALF_H,
  BENCH_HALF_W,
  LaserSourceState,
  OpticalElement,
  OpticsTraceResult,
  getElementOutlineWorld,
  wavelengthToHex,
} from './opticsPhysics';

export interface OpticsBench3DProps {
  laser: LaserSourceState;
  elements: OpticalElement[];
  selectedElementId: string | null;
  traceResult: OpticsTraceResult;
  onSelectElement: (id: string | null) => void;
}

const BEAM_Y = 0.82;
const OPTIC_HEIGHT = 1.05;

const _vStart = new THREE.Vector3();
const _vEnd = new THREE.Vector3();
const _vDir = new THREE.Vector3();
const _vMid = new THREE.Vector3();
const _vUp = new THREE.Vector3(0, 1, 0);
const _quat = new THREE.Quaternion();
const _mat4 = new THREE.Matrix4();
const _scale = new THREE.Vector3(1, 1, 1);
const _color = new THREE.Color();

function detectSoftwareWebGL(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function disposeGroupTree(root: THREE.Object3D) {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) mesh.geometry.dispose();
    const mat = mesh.material;
    if (Array.isArray(mat)) {
      mat.forEach((m) => m.dispose());
    } else if (mat) {
      mat.dispose();
    }
  });
}

function createBreadboardTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  // Dark anodized aluminum optical table surface
  ctx.fillStyle = '#0D1320';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle brushed grain
  ctx.strokeStyle = 'rgba(255,255,255,0.018)';
  ctx.lineWidth = 1;
  for (let y = 0; y < 512; y += 3) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }

  // Metric breadboard grid lines
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.14)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 512; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }

  // M6 threaded optical breadboard holes
  for (let y = 32; y < 512; y += 64) {
    for (let x = 32; x < 512; x += 64) {
      ctx.fillStyle = '#04070E';
      ctx.beginPath();
      ctx.arc(x, y, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 3.5);
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}

/**
 * Build a grounded 3D optical pedestal mount sitting flush at y = 0 up to cradleY (zero floating gaps).
 */
function createGroundedPedestal(cradleY: number, isSelected: boolean): THREE.Group {
  const mount = new THREE.Group();

  const baseMat = new THREE.MeshStandardMaterial({
    color: isSelected ? 0x451a03 : 0x1e293b,
    metalness: 0.72,
    roughness: 0.34,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    metalness: 0.92,
    roughness: 0.18,
  });
  const collarMat = new THREE.MeshStandardMaterial({
    color: isSelected ? 0xf59e0b : 0x38bdf8,
    metalness: 0.65,
    roughness: 0.28,
  });

  // 1. Wide pedestal flange resting cleanly on breadboard (y = 0)
  const flangeH = 0.07;
  const flange = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, flangeH, 24), baseMat);
  flange.position.y = flangeH * 0.5;
  flange.castShadow = true;
  flange.receiveShadow = true;
  mount.add(flange);

  // 2. Knurled clamping base sleeve
  const sleeveH = 0.16;
  const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, sleeveH, 20), baseMat);
  sleeve.position.y = flangeH + sleeveH * 0.5 - 0.01;
  sleeve.castShadow = true;
  mount.add(sleeve);

  // 3. Accent locking ring
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.165, 0.045, 20), collarMat);
  collar.position.y = flangeH + sleeveH - 0.02;
  mount.add(collar);

  // 4. Stainless steel optical post extending seamlessly into the optical cradle
  const postBottom = flangeH + sleeveH - 0.02;
  const postH = Math.max(0.08, cradleY - postBottom + 0.04);
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, postH, 16), steelMat);
  post.position.y = postBottom + postH * 0.5;
  post.castShadow = true;
  mount.add(post);

  return mount;
}

/**
 * Build a composite grounded 3D Laser Emitter assembly (5 distinct parts, zero floating gaps).
 */
function build3DLaserEmitter(laser: LaserSourceState): THREE.Group {
  const group = new THREE.Group();
  const emitterHex = laser.isWhiteLight ? '#F8FAFC' : wavelengthToHex(laser.wavelengthNm);

  // Grounded pedestal from y = 0 directly into laser body bottom
  const pedestal = createGroundedPedestal(BEAM_Y - 0.18, false);
  group.add(pedestal);

  // Rotating head at BEAM_Y
  const head = new THREE.Group();
  head.position.y = BEAM_Y;
  head.rotation.y = (laser.angleDeg * Math.PI) / 180;

  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.78,
    roughness: 0.28,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    metalness: 0.9,
    roughness: 0.2,
  });
  const glowMat = new THREE.MeshBasicMaterial({
    color: emitterHex,
  });

  // Main CNC milled laser chassis
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.34, 0.36), bodyMat);
  chassis.position.x = -0.26;
  chassis.castShadow = true;
  head.add(chassis);

  // Cooling fins collar
  const finRing = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.22, 20), bodyMat);
  finRing.rotation.z = Math.PI / 2;
  finRing.position.x = 0.22;
  head.add(finRing);

  // Brass collimating nozzle
  const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.18, 20), brassMat);
  nozzle.rotation.z = Math.PI / 2;
  nozzle.position.x = 0.34;
  head.add(nozzle);

  // Glowing front optical aperture lens
  const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.072, 0.03, 20), glowMat);
  lens.rotation.z = Math.PI / 2;
  lens.position.x = 0.43;
  head.add(lens);

  // Top status wavelength strip
  const strip = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.025, 0.08), glowMat);
  strip.position.set(-0.26, 0.175, 0);
  head.add(strip);

  group.add(head);
  group.position.set(laser.x, 0, -laser.y);
  return group;
}

/**
 * Build a grounded 3D optical element (Prism, Convex/Concave Lens, Mirror, or Fiber Core).
 * Translucent glass strictly uses opacity: 0.45 and depthWrite: false for crisp visibility.
 */
function build3DOpticalElement(el: OpticalElement, isSelected: boolean): THREE.Group {
  const root = new THREE.Group();
  const opticBottomY = BEAM_Y - OPTIC_HEIGHT * 0.5;

  // Grounded optical post & cradle base (anchored at y = 0)
  const pedestal = createGroundedPedestal(opticBottomY + 0.02, isSelected);
  pedestal.position.set(el.x, 0, -el.y);
  root.add(pedestal);

  // For wide fiber core, add two extra support posts near its ends so it rests solidly
  if (el.kind === 'fiber_core') {
    const rad = (el.angleDeg * Math.PI) / 180;
    const halfSpan = el.size * 0.65;
    for (const sign of [-1, 1]) {
      const support = createGroundedPedestal(opticBottomY + 0.02, isSelected);
      support.position.set(
        el.x + Math.cos(rad) * halfSpan * sign,
        0,
        -(el.y + Math.sin(rad) * halfSpan * sign)
      );
      root.add(support);
    }
  }

  // Optical element geometry derived directly from the exact 2D physics outline (100% 2D-3D sync)
  const outlineWorld = getElementOutlineWorld(el);
  const frameMat = new THREE.MeshStandardMaterial({
    color: isSelected ? 0xf59e0b : 0x334155,
    metalness: 0.82,
    roughness: 0.28,
  });

  if (el.kind === 'flat_mirror' || el.kind === 'curved_mirror') {
    // Build a thick 3D mirror ribbon + reflective front coating
    const shape = new THREE.Shape();
    const thickness = 0.12;
    const rad = (el.angleDeg * Math.PI) / 180;
    const backDx = Math.cos(rad) * thickness;
    const backDy = Math.sin(rad) * thickness;

    shape.moveTo(outlineWorld[0].x, outlineWorld[0].y);
    for (let i = 1; i < outlineWorld.length; i++) {
      shape.lineTo(outlineWorld[i].x, outlineWorld[i].y);
    }
    for (let i = outlineWorld.length - 1; i >= 0; i--) {
      shape.lineTo(outlineWorld[i].x + backDx, outlineWorld[i].y + backDy);
    }
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: OPTIC_HEIGHT,
      bevelEnabled: true,
      bevelThickness: 0.02,
      bevelSize: 0.015,
      bevelSegments: 2,
    });
    // Rotate X by -PI/2 so 2D (x, y) maps cleanly to 3D (x, z = -y) and extrude depth goes upward (+Y)
    geo.rotateX(-Math.PI / 2);

    const mirrorMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      metalness: 0.96,
      roughness: 0.05,
    });
    const mirrorMesh = new THREE.Mesh(geo, mirrorMat);
    mirrorMesh.position.y = opticBottomY;
    mirrorMesh.castShadow = true;
    mirrorMesh.userData.elementId = el.id;
    root.add(mirrorMesh);

    // Bottom support cradle plate connecting pedestal to mirror
    const cradle = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 0.32), frameMat);
    cradle.position.set(el.x, opticBottomY - 0.02, -el.y);
    root.add(cradle);
  } else {
    // Translucent Optical Glass (Prism, Convex Lens, Concave Lens, Optical Fiber Core)
    const shape = new THREE.Shape();
    shape.moveTo(outlineWorld[0].x, outlineWorld[0].y);
    for (let i = 1; i < outlineWorld.length; i++) {
      shape.lineTo(outlineWorld[i].x, outlineWorld[i].y);
    }
    shape.closePath();

    const glassGeo = new THREE.ExtrudeGeometry(shape, {
      depth: OPTIC_HEIGHT,
      bevelEnabled: true,
      bevelThickness: 0.018,
      bevelSize: 0.014,
      bevelSegments: 2,
    });
    glassGeo.rotateX(-Math.PI / 2);

    const glassMat = new THREE.MeshPhysicalMaterial({
      color: el.kind === 'fiber_core' ? 0x7dd3fc : 0xbae6fd,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
      roughness: 0.08,
      metalness: 0.05,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      side: THREE.DoubleSide,
    });
    const glassMesh = new THREE.Mesh(glassGeo, glassMat);
    glassMesh.position.y = opticBottomY;
    glassMesh.renderOrder = 3;
    glassMesh.userData.elementId = el.id;
    root.add(glassMesh);

    // Crisp Fresnel glass edge lines so the prism/lens contours gleam cleanly
    const edgesGeo = new THREE.EdgesGeometry(glassGeo, 24);
    const edgesMat = new THREE.LineBasicMaterial({
      color: isSelected ? 0xfbbf24 : 0x7dd3fc,
      transparent: true,
      opacity: isSelected ? 0.92 : 0.55,
      depthWrite: false,
    });
    const edgeLines = new THREE.LineSegments(edgesGeo, edgesMat);
    edgeLines.position.y = opticBottomY;
    edgeLines.renderOrder = 4;
    root.add(edgeLines);

    // Machined optical cradle platform beneath the glass optic (flush with bottom of optic & post)
    const cradleRadius = el.kind === 'prism' ? el.size * 0.48 : 0.28;
    const cradle = new THREE.Mesh(new THREE.CylinderGeometry(cradleRadius, cradleRadius * 0.85, 0.06, 24), frameMat);
    cradle.position.set(el.x, opticBottomY - 0.025, -el.y);
    root.add(cradle);
  }

  return root;
}

export const OpticsBench3D: React.FC<OpticsBench3DProps> = ({
  laser,
  elements,
  selectedElementId,
  traceResult,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [cameraPreset, setCameraPreset] = useState<'iso' | 'top' | 'prism'>('iso');

  const sceneRefs = useRef<{
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    controls: OrbitControls;
    dynamicGroup: THREE.Group;
    pulseMesh: THREE.InstancedMesh;
    segmentsRef: OpticsTraceResult['segments'];
    targetCamPos: THREE.Vector3 | null;
    targetLookAt: THREE.Vector3 | null;
  } | null>(null);

  // Initialize Three.js 3D Optical Bench once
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
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const initW = Math.max(320, container.clientWidth);
    const initH = Math.max(300, container.clientHeight);
    renderer.setSize(initW, initH, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x040711);
    scene.fog = new THREE.FogExp2(0x040711, 0.028);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(42, initW / initH, 0.1, 100);
    camera.position.set(0.2, 6.2, 8.2);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0.15, 0.72, 0);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.minDistance = 3.2;
    controls.maxDistance = 20;
    controls.maxPolarAngle = Math.PI * 0.485;
    controls.update();

    // 3-Point Warm/Cool Studio Lab Lighting
    const hemi = new THREE.HemisphereLight(0x93c5fd, 0x0f172a, 0.85);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff4e0, 1.85);
    keyLight.position.set(-5, 9, 6);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.left = -8;
    keyLight.shadow.camera.right = 8;
    keyLight.shadow.camera.top = 6;
    keyLight.shadow.camera.bottom = -6;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.15);
    rimLight.position.set(6, 5, -6);
    scene.add(rimLight);

    // Grounded Anodized Aluminum Optical Breadboard Table (top surface sits strictly at y = 0)
    const breadboardTex = createBreadboardTexture(renderer.capabilities.getMaxAnisotropy());
    const tableW = BENCH_HALF_W * 2 + 0.8;
    const tableD = BENCH_HALF_H * 2 + 0.8;
    const tableH = 0.24;

    const tableMat = new THREE.MeshStandardMaterial({
      map: breadboardTex,
      roughness: 0.46,
      metalness: 0.55,
    });
    const tableMesh = new THREE.Mesh(new THREE.BoxGeometry(tableW, tableH, tableD), tableMat);
    tableMesh.position.y = -tableH * 0.5;
    tableMesh.receiveShadow = true;
    scene.add(tableMesh);

    // Brushed Steel Perimeter Trim Rails
    const railMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      metalness: 0.88,
      roughness: 0.24,
    });
    const frontRail = new THREE.Mesh(new THREE.BoxGeometry(tableW + 0.14, 0.28, 0.08), railMat);
    frontRail.position.set(0, -tableH * 0.5, tableD * 0.5 + 0.04);
    scene.add(frontRail);
    const backRail = new THREE.Mesh(new THREE.BoxGeometry(tableW + 0.14, 0.28, 0.08), railMat);
    backRail.position.set(0, -tableH * 0.5, -tableD * 0.5 - 0.04);
    scene.add(backRail);

    // Subtle dark laboratory floor beneath the bench
    const labFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(42, 42),
      new THREE.MeshStandardMaterial({ color: 0x03060e, roughness: 0.9, metalness: 0.1 })
    );
    labFloor.rotation.x = -Math.PI / 2;
    labFloor.position.y = -0.26;
    scene.add(labFloor);

    // Dynamic group for optical elements + volumetric laser beams
    const dynamicGroup = new THREE.Group();
    scene.add(dynamicGroup);

    // Animated luminous photon pulse nodes gliding along active 3D beams
    const PULSE_COUNT = 72;
    const pulseGeo = new THREE.SphereGeometry(0.042, 10, 10);
    const pulseMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const pulseMesh = new THREE.InstancedMesh(pulseGeo, pulseMat, PULSE_COUNT);
    pulseMesh.frustumCulled = false;
    pulseMesh.renderOrder = 6;
    scene.add(pulseMesh);

    const refsObj = {
      scene,
      camera,
      controls,
      dynamicGroup,
      pulseMesh,
      segmentsRef: [] as OpticsTraceResult['segments'],
      targetCamPos: null as THREE.Vector3 | null,
      targetLookAt: null as THREE.Vector3 | null,
    };
    sceneRefs.current = refsObj;

    const cancelCamAnim = () => {
      refsObj.targetCamPos = null;
      refsObj.targetLookAt = null;
    };
    controls.addEventListener('start', cancelCamAnim);

    const onResize = () => {
      if (!container) return;
      const w = Math.max(320, container.clientWidth);
      const h = Math.max(300, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    const ro = new ResizeObserver(onResize);
    ro.observe(container);

    let frameId = 0;
    let disposed = false;
    let prevTime = performance.now();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, (now - prevTime) / 1000);
      prevTime = now;
      const elapsed = now * 0.001;

      if (refsObj.targetCamPos && refsObj.targetLookAt) {
        const alpha = 1 - Math.exp(-6 * dt);
        camera.position.lerp(refsObj.targetCamPos, alpha);
        controls.target.lerp(refsObj.targetLookAt, alpha);
        if (
          camera.position.distanceTo(refsObj.targetCamPos) < 0.03 &&
          controls.target.distanceTo(refsObj.targetLookAt) < 0.03
        ) {
          refsObj.targetCamPos = null;
          refsObj.targetLookAt = null;
        }
      }

      // Animate glowing photon pulses flowing along traced 3D ray segments
      const segs = refsObj.segmentsRef;
      if (segs.length > 0) {
        for (let i = 0; i < PULSE_COUNT; i++) {
          const seg = segs[i % segs.length];
          const phase = (elapsed * 0.85 + (i / PULSE_COUNT) * 3.7) % 1;
          const px = seg.x1 + (seg.x2 - seg.x1) * phase;
          const pz = -(seg.y1 + (seg.y2 - seg.y1) * phase);
          const s = 0.65 + Math.sin(phase * Math.PI) * 0.55;
          _scale.set(s, s, s);
          _vMid.set(px, BEAM_Y, pz);
          _quat.identity();
          _mat4.compose(_vMid, _quat, _scale);
          pulseMesh.setMatrixAt(i, _mat4);
          _color.set(seg.colorHex);
          pulseMesh.setColorAt(i, _color);
        }
        pulseMesh.instanceMatrix.needsUpdate = true;
        if (pulseMesh.instanceColor) pulseMesh.instanceColor.needsUpdate = true;
      } else {
        _scale.set(0, 0, 0);
        _vMid.set(0, -10, 0);
        _quat.identity();
        _mat4.compose(_vMid, _quat, _scale);
        for (let i = 0; i < PULSE_COUNT; i++) {
          pulseMesh.setMatrixAt(i, _mat4);
        }
        pulseMesh.instanceMatrix.needsUpdate = true;
      }

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    }

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }
    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      ro.disconnect();
      controls.removeEventListener('start', cancelCamAnim);
      controls.dispose();
      disposeGroupTree(dynamicGroup);
      pulseGeo.dispose();
      pulseMat.dispose();
      tableMesh.geometry.dispose();
      tableMat.dispose();
      breadboardTex.dispose();
      frontRail.geometry.dispose();
      backRail.geometry.dispose();
      railMat.dispose();
      labFloor.geometry.dispose();
      (labFloor.material as THREE.Material).dispose();
      envRT.dispose();
      renderer.dispose();
      sceneRefs.current = null;
    };
  }, []);

  // Rebuild optical bench elements + volumetric 3D laser beams whenever optical state updates
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs) return;

    const { dynamicGroup } = refs;
    disposeGroupTree(dynamicGroup);
    dynamicGroup.clear();
    refs.segmentsRef = traceResult.segments;

    // 1. Add grounded 3D Laser Emitter
    dynamicGroup.add(build3DLaserEmitter(laser));

    // 2. Add grounded 3D Optical Elements (translucent glass opacity: 0.45, depthWrite: false)
    for (const el of elements) {
      dynamicGroup.add(build3DOpticalElement(el, el.id === selectedElementId));
    }

    // 3. Add Volumetric Glowing 3D Laser Beams for all traced segments
    const coreUnitGeo = new THREE.CylinderGeometry(0.018, 0.018, 1, 10, 1, true);
    const haloUnitGeo = new THREE.CylinderGeometry(0.062, 0.062, 1, 12, 1, true);

    for (const seg of traceResult.segments) {
      _vStart.set(seg.x1, BEAM_Y, -seg.y1);
      _vEnd.set(seg.x2, BEAM_Y, -seg.y2);
      _vDir.subVectors(_vEnd, _vStart);
      const len = _vDir.length();
      if (len < 0.01) continue;

      _vMid.addVectors(_vStart, _vEnd).multiplyScalar(0.5);
      _vDir.normalize();
      _quat.setFromUnitVectors(_vUp, _vDir);

      // Core intense beam
      const coreMat = new THREE.MeshBasicMaterial({
        color: seg.colorHex === '#FFFFFF' ? 0xffffff : seg.colorHex,
        transparent: true,
        opacity: Math.min(0.95, seg.intensity * 0.92),
        depthWrite: false,
      });
      const coreMesh = new THREE.Mesh(coreUnitGeo.clone(), coreMat);
      coreMesh.position.copy(_vMid);
      coreMesh.quaternion.copy(_quat);
      coreMesh.scale.set(1, len, 1);
      coreMesh.renderOrder = 5;
      dynamicGroup.add(coreMesh);

      // Outer volumetric additive glow sheath
      const haloMat = new THREE.MeshBasicMaterial({
        color: seg.colorHex,
        transparent: true,
        opacity: Math.min(0.42, seg.intensity * 0.34),
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const haloMesh = new THREE.Mesh(haloUnitGeo.clone(), haloMat);
      haloMesh.position.copy(_vMid);
      haloMesh.quaternion.copy(_quat);
      haloMesh.scale.set(1, len, 1);
      haloMesh.renderOrder = 5;
      dynamicGroup.add(haloMesh);
    }

    coreUnitGeo.dispose();
    haloUnitGeo.dispose();

    // 4. Add impact flare orbs at ray-surface interactions
    const flareGeo = new THREE.SphereGeometry(0.07, 12, 12);
    for (const hit of traceResult.interactions.slice(0, 12)) {
      const flareMat = new THREE.MeshBasicMaterial({
        color: hit.isTir ? 0xfbbf24 : 0x7dd3fc,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const flare = new THREE.Mesh(flareGeo.clone(), flareMat);
      flare.position.set(hit.x, BEAM_Y, -hit.y);
      flare.renderOrder = 6;
      dynamicGroup.add(flare);
    }
    flareGeo.dispose();
  }, [laser, elements, selectedElementId, traceResult]);

  const applyCameraPreset = (preset: 'iso' | 'top' | 'prism') => {
    setCameraPreset(preset);
    const refs = sceneRefs.current;
    if (!refs) return;
    if (preset === 'iso') {
      refs.targetCamPos = new THREE.Vector3(0.2, 6.2, 8.2);
      refs.targetLookAt = new THREE.Vector3(0.15, 0.72, 0);
    } else if (preset === 'top') {
      refs.targetCamPos = new THREE.Vector3(0.0, 11.2, 0.35);
      refs.targetLookAt = new THREE.Vector3(0.0, 0.72, 0);
    } else {
      const focusEl = elements.find((e) => e.id === selectedElementId) ?? elements[0];
      const fx = focusEl ? focusEl.x : 0;
      const fz = focusEl ? -focusEl.y : 0;
      refs.targetCamPos = new THREE.Vector3(fx - 1.4, 2.35, fz + 3.6);
      refs.targetLookAt = new THREE.Vector3(fx, BEAM_Y, fz);
    }
  };

  return (
    <div className="relative w-full h-[460px] sm:h-[510px] rounded-xl overflow-hidden border border-white/12 bg-[#040711]">
      <div ref={mountRef} className="w-full h-full" />

      {/* Top-Left Camera Hint (Opaque Surface — Zero backdrop-blur Over WebGL) */}
      <div className="pointer-events-none absolute top-3 left-3 px-2.5 py-1.5 rounded-lg bg-[#070B16]/92 border border-white/10 text-[11px] text-[#CBD5E1]">
        Seret untuk orbit 3D · Gulir untuk zoom · Sinkron otomatis dengan tata letak 2D
      </div>

      {/* Bottom-Center Compact Camera Dock */}
      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#070B16]/92 border border-white/12 text-xs">
        <Camera className="w-3.5 h-3.5 text-[#38BDF8] mr-1 shrink-0" />
        <button
          type="button"
          onClick={() => applyCameraPreset('iso')}
          className={`px-2.5 py-1 rounded-lg font-medium cursor-pointer transition-colors whitespace-nowrap ${
            cameraPreset === 'iso'
              ? 'bg-[#2563EB] text-white'
              : 'text-[#CBD5E1] hover:bg-white/10'
          }`}
        >
          Isometrik
        </button>
        <button
          type="button"
          onClick={() => applyCameraPreset('top')}
          className={`px-2.5 py-1 rounded-lg font-medium cursor-pointer transition-colors whitespace-nowrap ${
            cameraPreset === 'top'
              ? 'bg-[#2563EB] text-white'
              : 'text-[#CBD5E1] hover:bg-white/10'
          }`}
        >
          Atas (2D)
        </button>
        <button
          type="button"
          onClick={() => applyCameraPreset('prism')}
          className={`px-2.5 py-1 rounded-lg font-medium cursor-pointer transition-colors whitespace-nowrap ${
            cameraPreset === 'prism'
              ? 'bg-[#2563EB] text-white'
              : 'text-[#CBD5E1] hover:bg-white/10'
          }`}
        >
          Fokus Optik
        </button>
        <button
          type="button"
          onClick={() => applyCameraPreset('iso')}
          title="Reset Kamera"
          className="p-1.5 rounded-lg text-[#94A3B8] hover:text-white hover:bg-white/10 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
