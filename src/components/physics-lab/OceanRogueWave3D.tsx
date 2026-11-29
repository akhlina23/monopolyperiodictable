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
  computeOceanTelemetry,
  sampleOceanSurface,
} from './oceanWavePhysics';
import { buildHumanScaleFigure3D, buildOceanPreset3D } from './oceanPresets3D';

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

// Pre-allocated color & vector helpers outside render loop (zero per-frame GC)
const _cTrough = new THREE.Color(0x061428);
const _cMid = new THREE.Color(0x0b3656);
const _cSlope = new THREE.Color(0x0e7490);
const _cCrest = new THREE.Color(0x38bdf8);
const _cFoam = new THREE.Color(0xeef8ff);
const _tmpCol = new THREE.Color();

/**
 * 3D Stormy North Sea Midnight Blue Ocean & Rogue Wave Hydrodynamics Viewport (Three.js):
 *  - High-resolution displaced 3D ocean surface mesh with dynamic vertex color subsurface cyan & whitecap foam
 *  - Stormy North Sea Midnight Blue lighting: cool overcast HemisphereLight, moonlit rim DirectionalLight,
 *    RoomEnvironment specular reflections, exponential North Sea storm mist fog, and warm rig deck beacons
 *  - 4 multi-part procedural marine presets + Custom .GLB/.GLTF/.OBJ/.STL upload with live heave/pitch/roll buoyancy
 *  - Toggleable 1.75 m high-visibility human figure for true 9-story wave scale intuition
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
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    // Stormy North Sea Midnight Blue sky & horizon-matched fog
    scene.background = new THREE.Color(0x071120);
    scene.fog = new THREE.FogExp2(0x091628, 0.0046);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(44, width / height, 0.5, 650);
    camera.position.set(-46, 26, 62);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.minDistance = 16;
    controls.maxDistance = 175;
    controls.maxPolarAngle = Math.PI * 0.485;
    controls.target.set(0, 8, 0);
    controls.update();

    // Stormy North Sea 3-Point Lighting Rig
    const hemiLight = new THREE.HemisphereLight(0x5b7fa6, 0x061322, 1.15);
    scene.add(hemiLight);

    // Cool moonlight / stormy break key light
    const keyLight = new THREE.DirectionalLight(0xcbe6ff, 2.2);
    keyLight.position.set(-55, 78, 42);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 10;
    keyLight.shadow.camera.far = 220;
    keyLight.shadow.camera.left = -75;
    keyLight.shadow.camera.right = 75;
    keyLight.shadow.camera.top = 75;
    keyLight.shadow.camera.bottom = -75;
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    // Subtle warm horizon rim light (stormy distant squall glow)
    const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.05);
    rimLight.position.set(68, 28, -58);
    scene.add(rimLight);

    // Deep atmospheric storm sky dome & subtle distant rain streaks
    const skyDome = new THREE.Mesh(
      new THREE.SphereGeometry(280, 24, 16),
      new THREE.MeshBasicMaterial({
        color: 0x0a192f,
        side: THREE.BackSide,
      })
    );
    scene.add(skyDome);

    // Subtle North Sea seabed plane below ocean
    const seabedGeo = new THREE.PlaneGeometry(340, 260, 1, 1);
    seabedGeo.rotateX(-Math.PI / 2);
    const seabedMesh = new THREE.Mesh(
      seabedGeo,
      new THREE.MeshStandardMaterial({
        color: 0x050d1a,
        roughness: 0.95,
        metalness: 0.02,
      })
    );
    seabedMesh.position.y = -48;
    scene.add(seabedMesh);

    // Dynamic 3D Ocean Surface Mesh (160 m × 120 m)
    const segX = isSoftwareGl ? 68 : 96;
    const segZ = isSoftwareGl ? 52 : 72;
    const oceanW = 160;
    const oceanD = 120;
    const oceanGeo = new THREE.PlaneGeometry(oceanW, oceanD, segX, segZ);
    oceanGeo.rotateX(-Math.PI / 2);

    const posAttr = oceanGeo.attributes.position as THREE.BufferAttribute;
    const vertCount = posAttr.count;
    const baseX = new Float32Array(vertCount);
    const baseZ = new Float32Array(vertCount);
    const colorArray = new Float32Array(vertCount * 3);
    for (let i = 0; i < vertCount; i++) {
      baseX[i] = posAttr.getX(i);
      baseZ[i] = posAttr.getZ(i);
    }
    oceanGeo.setAttribute('color', new THREE.BufferAttribute(colorArray, 3));

    const oceanMat = new THREE.MeshPhysicalMaterial({
      vertexColors: true,
      roughness: 0.24,
      metalness: 0.14,
      clearcoat: 0.65,
      clearcoatRoughness: 0.22,
      side: THREE.DoubleSide,
    });
    const oceanMesh = new THREE.Mesh(oceanGeo, oceanMat);
    oceanMesh.receiveShadow = !isSoftwareGl;
    scene.add(oceanMesh);

    // Subtle translucent side water-curtain skirts so edges never look paper-thin
    const skirtMat = new THREE.MeshStandardMaterial({
      color: 0x061a33,
      roughness: 0.6,
      metalness: 0.1,
      transparent: true,
      opacity: 0.82,
      side: THREE.DoubleSide,
    });
    const waterBoxSkirt = new THREE.Mesh(new THREE.BoxGeometry(oceanW, 38, oceanD), skirtMat);
    waterBoxSkirt.position.y = -24;
    scene.add(waterBoxSkirt);

    // Active Marine Vessel / Structure Root
    const vesselPivot = new THREE.Group();
    scene.add(vesselPivot);

    const humanFigure = buildHumanScaleFigure3D();
    vesselPivot.add(humanFigure);

    let activeBuiltPresetKey = '';
    let activePresetMesh: THREE.Group | null = null;
    let activeRotatingBeam: THREE.Object3D | undefined;
    let isUploadedRef = false;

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

      // Position pivot horizontally for Island coast vs open sea center
      if (preset === 'island_lighthouse') {
        vesselPivot.position.set(42, 0, 0);
        controls.target.set(16, 10, 0);
      } else if (preset === 'sampan') {
        vesselPivot.position.set(0, 0, 0);
        controls.target.set(0, 4, 0);
      } else {
        vesselPivot.position.set(0, 0, 0);
        controls.target.set(0, 10, 0);
      }
      vesselPivot.rotation.set(0, 0, 0);
    };

    rebuildActivePreset(stateRef.current.presetId, stateRef.current.custom3D);

    // Storm spray particles (Instanced / Points)
    const sprayCount = isSoftwareGl ? 140 : 280;
    const sprayPositions = new Float32Array(sprayCount * 3);
    for (let i = 0; i < sprayCount; i++) {
      sprayPositions[i * 3] = (Math.random() - 0.5) * 140;
      sprayPositions[i * 3 + 1] = 2 + Math.random() * 28;
      sprayPositions[i * 3 + 2] = (Math.random() - 0.5) * 100;
    }
    const sprayGeo = new THREE.BufferGeometry();
    sprayGeo.setAttribute('position', new THREE.BufferAttribute(sprayPositions, 3));
    const sprayMat = new THREE.PointsMaterial({
      color: 0xdbeafe,
      size: 0.65,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    const sprayPoints = new THREE.Points(sprayGeo, sprayMat);
    scene.add(sprayPoints);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    let lastTs = performance.now();
    let simTime = 0;
    let lastHudEmit = 0;
    let smoothHeave = 0;
    let smoothPitch = 0;
    let smoothRoll = 0;
    let normalFrameCounter = 0;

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

      // 1. Displace 3D Ocean Surface Vertices + Subsurface Cyan & Whitecap Foam Colors
      const colAttr = oceanGeo.attributes.color as THREE.BufferAttribute;
      const hsNorm = Math.max(4, p.significantHeightM);
      for (let i = 0; i < vertCount; i++) {
        const x = baseX[i];
        const z = baseZ[i];
        const samp = sampleOceanSurface(x, z, simTime, p, preset);
        posAttr.setY(i, samp.y);

        // North Sea Midnight Blue -> Deep Teal -> Bright Subsurface Cyan -> Whitecap Foam
        const hNorm = Math.max(-1, Math.min(1.6, samp.y / (hsNorm * 0.95)));
        if (hNorm < 0) {
          _tmpCol.lerpColors(_cTrough, _cMid, Math.max(0, 1 + hNorm));
        } else if (hNorm < 0.65) {
          _tmpCol.lerpColors(_cMid, _cSlope, hNorm / 0.65);
        } else {
          _tmpCol.lerpColors(_cSlope, _cCrest, Math.min(1, (hNorm - 0.65) / 0.7));
        }
        if (samp.foam > 0.12) {
          _tmpCol.lerp(_cFoam, Math.min(0.92, samp.foam * 0.92));
        }
        colAttr.setXYZ(i, _tmpCol.r, _tmpCol.g, _tmpCol.b);
      }
      posAttr.needsUpdate = true;
      colAttr.needsUpdate = true;
      normalFrameCounter++;
      if (!isSoftwareGl || normalFrameCounter % 2 === 0) {
        oceanGeo.computeVertexNormals();
      }

      // 2. Compute Telemetry & Update Floating Vessel / Fixed Rig Kinematics
      const telemetry = computeOceanTelemetry(simTime, p, preset);
      if (now - lastHudEmit > 95) {
        lastHudEmit = now;
        emitHud(telemetry);
      }

      const isFixed = preset === 'oil_rig' || preset === 'island_lighthouse';
      if (isFixed) {
        vesselPivot.position.y = 0;
        vesselPivot.rotation.set(0, 0, 0);
      } else {
        const damp = 1 - Math.exp(-7.5 * dt);
        smoothHeave += (telemetry.vessel.heaveM - smoothHeave) * damp;
        smoothPitch += (telemetry.vessel.pitchRad - smoothPitch) * damp;
        smoothRoll += (telemetry.vessel.rollRad - smoothRoll) * damp;
        vesselPivot.position.y = smoothHeave;
        vesselPivot.rotation.z = smoothPitch;
        vesselPivot.rotation.x = -smoothRoll;
      }

      if (activeRotatingBeam && isRun) {
        activeRotatingBeam.rotation.y += dt * 1.15;
      }

      // 3. Animate wind-driven storm sea spray
      if (isRun) {
        const windSpeed = 8 + (p.windEnergyPct / 100) * 26;
        const spAttr = sprayGeo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < sprayCount; i++) {
          let sx = spAttr.getX(i) + windSpeed * dt;
          let sy = spAttr.getY(i) - 3.2 * dt;
          if (sx > 70) sx = -70;
          if (sy < 0.5) sy = 14 + Math.random() * 18;
          spAttr.setXY(i, sx, sy);
        }
        spAttr.needsUpdate = true;
      }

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
      oceanGeo.dispose();
      oceanMat.dispose();
      seabedGeo.dispose();
      (seabedMesh.material as THREE.Material).dispose();
      waterBoxSkirt.geometry.dispose();
      skirtMat.dispose();
      skyDome.geometry.dispose();
      (skyDome.material as THREE.Material).dispose();
      sprayGeo.dispose();
      sprayMat.dispose();
      renderer.dispose();
    };
  }, []);

  return (
    <div className="relative w-full h-[440px] sm:h-[490px] rounded-2xl overflow-hidden border border-white/12 bg-[#071120]">
      <div ref={mountRef} className="w-full h-full" />
      {/* Subtle non-blur camera hint in corner */}
      <div className="pointer-events-none absolute top-3 left-3 px-2.5 py-1 rounded-lg bg-[#071120]/85 border border-white/12 text-[10.5px] font-mono text-[#BAE6FD]">
        Laut Utara 3D · Drag Orbit · Scroll Zoom
      </div>
    </div>
  );
};
