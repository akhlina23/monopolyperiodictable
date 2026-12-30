import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { CATALOG_MAP, CircuitWire, PlacedComponent } from './tinkeringCatalog';
import { CircuitSimulationSnapshot } from './tinkeringCircuitSolver';
import { getPinWorldPos } from './Tinkering2DCanvas';

export interface Tinkering3DPreviewProps {
  components: PlacedComponent[];
  wires: CircuitWire[];
  snapshot: CircuitSimulationSnapshot;
  selectedCompId: string | null;
  onSelectComp: (id: string | null) => void;
}

const SCALE = 0.02; // 50px in 2D = 1 unit in 3D

function detectSoftwareWebGL(): boolean {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    if (!gl) return true;
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    if (!dbg) return false;
    const renderer = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '');
    return /swiftshader|llvmpipe|software|mesa offscreen/i.test(renderer);
  } catch {
    return false;
  }
}

function ledColorHex(name: string): number {
  switch (name) {
    case 'green':
      return 0x22c55e;
    case 'blue':
      return 0x3b82f6;
    case 'cyan':
      return 0x06b6d4;
    case 'yellow':
      return 0xeab308;
    case 'orange':
      return 0xf97316;
    case 'white':
      return 0xf8fafc;
    default:
      return 0xef4444;
  }
}

export const Tinkering3DPreview: React.FC<Tinkering3DPreviewProps> = ({
  components,
  wires,
  snapshot,
  selectedCompId,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const circuitGroupRef = useRef<THREE.Group | null>(null);
  const dynamicRefs = useRef<{
    leds: Map<string, THREE.MeshStandardMaterial>;
    servos: Map<string, THREE.Object3D>;
    motors: Map<string, THREE.Object3D>;
    bulbs: Map<string, THREE.MeshStandardMaterial>;
    lcdScreens: Map<string, THREE.MeshStandardMaterial>;
  }>({
    leds: new Map(),
    servos: new Map(),
    motors: new Map(),
    bulbs: new Map(),
    lcdScreens: new Map(),
  });
  const snapshotRef = useRef(snapshot);
  snapshotRef.current = snapshot;

  const [camPreset, setCamPreset] = useState<'iso' | 'top' | 'front'>('iso');

  // Initialize Three.js BenchTwin-style 3D workbench once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSw = detectSoftwareWebGL();
    const width = container.clientWidth || 720;
    const height = container.clientHeight || 560;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0c1322');

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 140);
    camera.position.set(0, 11.5, 13.5);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSw,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isSw ? 1 : 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.maxPolarAngle = Math.PI / 2 - 0.06;
    controls.minDistance = 4;
    controls.maxDistance = 32;
    controls.target.set(0, 0.4, 0);
    controlsRef.current = controls;

    // Bench lights
    const hemi = new THREE.HemisphereLight(0xe2e8f0, 0x1e293b, 0.9);
    scene.add(hemi);
    const dir = new THREE.DirectionalLight(0xffffff, 1.2);
    dir.position.set(8, 16, 10);
    scene.add(dir);

    // BenchTwin-inspired anti-static workbench mat + subtle grid
    const matGeo = new THREE.BoxGeometry(24, 0.25, 16);
    const matMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.78,
      metalness: 0.08,
    });
    const benchMat = new THREE.Mesh(matGeo, matMat);
    benchMat.position.y = -0.14;
    scene.add(benchMat);

    const grid = new THREE.GridHelper(22, 44, 0x38bdf8, 0x334155);
    grid.position.y = 0.002;
    scene.add(grid);

    const circuitGroup = new THREE.Group();
    scene.add(circuitGroup);
    circuitGroupRef.current = circuitGroup;

    let rafId = 0;
    const animate = () => {
      rafId = requestAnimationFrame(animate);
      controls.update();

      // Update live animated materials & actuators from latest snapshot
      const snap = snapshotRef.current;
      dynamicRefs.current.leds.forEach((mat, id) => {
        const st = snap.ledStates[id];
        mat.emissiveIntensity = st?.on ? 0.8 + st.brightness * 2.2 : 0.04;
      });
      dynamicRefs.current.servos.forEach((horn, id) => {
        const deg = snap.servoAngle[id] ?? 90;
        horn.rotation.y = ((deg - 90) * Math.PI) / 180;
      });
      dynamicRefs.current.motors.forEach((rotor, id) => {
        const rpm = snap.motorRpm[id] ?? 0;
        if (rpm !== 0) rotor.rotation.y += rpm * 0.0005;
      });
      dynamicRefs.current.bulbs.forEach((mat, id) => {
        const br = snap.bulbBrightness[id] ?? 0;
        mat.emissiveIntensity = br * 2.4;
      });
      dynamicRefs.current.lcdScreens.forEach((mat, id) => {
        const lcd = snap.lcdText[id];
        mat.emissiveIntensity = lcd?.backlight ? 0.75 : 0.05;
      });

      renderer.render(scene, camera);
    };
    animate();

    const ro = new ResizeObserver(() => {
      if (!container) return;
      const cw = container.clientWidth || 720;
      const ch = container.clientHeight || 560;
      camera.aspect = cw / ch;
      camera.updateProjectionMatrix();
      renderer.setSize(cw, ch);
    });
    ro.observe(container);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      controls.dispose();
      envTex.dispose();
      pmrem.dispose();
      scene.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry) mesh.geometry.dispose();
        if (mesh.material) {
          if (Array.isArray(mesh.material)) mesh.material.forEach((m) => m.dispose());
          else mesh.material.dispose();
        }
      });
      renderer.dispose();
    };
  }, []);

  // Rebuild simple 3D meshes whenever components or wires change
  useEffect(() => {
    const group = circuitGroupRef.current;
    if (!group) return;

    // Clear previous meshes & dispose
    while (group.children.length > 0) {
      const child = group.children[0];
      group.remove(child);
      child.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry) mesh.geometry.dispose();
        if (mesh.material) {
          if (Array.isArray(mesh.material)) mesh.material.forEach((m) => m.dispose());
          else mesh.material.dispose();
        }
      });
    }
    dynamicRefs.current.leds.clear();
    dynamicRefs.current.servos.clear();
    dynamicRefs.current.motors.clear();
    dynamicRefs.current.bulbs.clear();
    dynamicRefs.current.lcdScreens.clear();

    if (components.length === 0) return;

    // Compute 2D bounding center to center the 3D circuit on the mat
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const c of components) {
      const def = CATALOG_MAP[c.type];
      if (!def) continue;
      minX = Math.min(minX, c.x);
      maxX = Math.max(maxX, c.x + def.width);
      minY = Math.min(minY, c.y);
      maxY = Math.max(maxY, c.y + def.height);
    }
    const cx2d = (minX + maxX) / 2;
    const cy2d = (minY + maxY) / 2;

    const to3D = (x2d: number, y2d: number, h3d = 0): THREE.Vector3 =>
      new THREE.Vector3((x2d - cx2d) * SCALE, h3d, (y2d - cy2d) * SCALE);

    for (const comp of components) {
      const def = CATALOG_MAP[comp.type];
      if (!def) continue;
      const w3 = def.width * SCALE;
      const d3 = def.height * SCALE;
      const center = to3D(comp.x + def.width / 2, comp.y + def.height / 2, 0);
      const itemGroup = new THREE.Group();
      itemGroup.position.set(center.x, 0, center.z);
      itemGroup.rotation.y = (-comp.rotation * Math.PI) / 180;

      const isSel = selectedCompId === comp.id;

      if (comp.type === 'breadboard-small' || comp.type === 'breadboard-mini') {
        const body = new THREE.Mesh(
          new THREE.BoxGeometry(w3, 0.24, d3),
          new THREE.MeshStandardMaterial({ color: 0xf1efe9, roughness: 0.65 })
        );
        body.position.y = 0.12;
        itemGroup.add(body);
        const trench = new THREE.Mesh(
          new THREE.BoxGeometry(w3 - 0.15, 0.04, 0.18),
          new THREE.MeshStandardMaterial({ color: 0xd6d3cb, roughness: 0.8 })
        );
        trench.position.y = 0.24;
        itemGroup.add(trench);
        if (comp.type === 'breadboard-small') {
          for (const zOff of [-d3 * 0.43, d3 * 0.43]) {
            const redRail = new THREE.Mesh(
              new THREE.BoxGeometry(w3 - 0.4, 0.015, 0.03),
              new THREE.MeshStandardMaterial({ color: 0xef4444 })
            );
            redRail.position.set(0, 0.245, zOff);
            itemGroup.add(redRail);
          }
        }
      } else if (comp.type === 'esp32-devkit-v1') {
        const pcb = new THREE.Mesh(
          new THREE.BoxGeometry(w3, 0.12, d3),
          new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.5, metalness: 0.2 })
        );
        pcb.position.y = 0.14;
        itemGroup.add(pcb);
        const shield = new THREE.Mesh(
          new THREE.BoxGeometry(w3 * 0.66, 0.16, d3 * 0.38),
          new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.25, metalness: 0.85 })
        );
        shield.position.set(0, 0.28, -d3 * 0.15);
        itemGroup.add(shield);
        const usb = new THREE.Mesh(
          new THREE.BoxGeometry(0.36, 0.14, 0.28),
          new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.85, roughness: 0.2 })
        );
        usb.position.set(0, 0.22, d3 * 0.46);
        itemGroup.add(usb);
      } else if (comp.type === 'arduino-uno' || comp.type === 'arduino-nano') {
        const pcb = new THREE.Mesh(
          new THREE.BoxGeometry(w3, 0.12, d3),
          new THREE.MeshStandardMaterial({ color: 0x0e7490, roughness: 0.48, metalness: 0.15 })
        );
        pcb.position.y = 0.14;
        itemGroup.add(pcb);
        const mcuChip = new THREE.Mesh(
          new THREE.BoxGeometry(w3 * 0.42, 0.14, d3 * 0.16),
          new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.6 })
        );
        mcuChip.position.set(0.3, 0.25, 0.25);
        itemGroup.add(mcuChip);
        const usb = new THREE.Mesh(
          new THREE.BoxGeometry(0.55, 0.36, 0.55),
          new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.85, roughness: 0.25 })
        );
        usb.position.set(-w3 * 0.42, 0.36, -d3 * 0.2);
        itemGroup.add(usb);
      } else if (comp.type === 'led') {
        const col = ledColorHex(String(comp.props.color ?? 'red'));
        const mat = new THREE.MeshStandardMaterial({
          color: col,
          emissive: col,
          emissiveIntensity: 0.08,
          roughness: 0.2,
          transparent: true,
          opacity: 0.92,
        });
        dynamicRefs.current.leds.set(comp.id, mat);
        const dome = new THREE.Mesh(new THREE.SphereGeometry(0.18, 16, 12), mat);
        dome.position.y = 0.42;
        itemGroup.add(dome);
        const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.24, 16), mat);
        cyl.position.y = 0.28;
        itemGroup.add(cyl);
      } else if (comp.type === 'resistor') {
        const body = new THREE.Mesh(
          new THREE.CylinderGeometry(0.08, 0.08, w3 * 0.55, 12),
          new THREE.MeshStandardMaterial({ color: 0xd6b588, roughness: 0.65 })
        );
        body.rotation.z = Math.PI / 2;
        body.position.y = 0.22;
        itemGroup.add(body);
      } else if (comp.type === 'servo') {
        const body = new THREE.Mesh(
          new THREE.BoxGeometry(w3 * 0.5, 0.72, d3 * 0.45),
          new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.45 })
        );
        body.position.y = 0.36;
        itemGroup.add(body);
        const hornPivot = new THREE.Group();
        hornPivot.position.set(0.25, 0.76, 0);
        const horn = new THREE.Mesh(
          new THREE.BoxGeometry(0.9, 0.08, 0.22),
          new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 })
        );
        horn.position.x = 0.3;
        hornPivot.add(horn);
        itemGroup.add(hornPivot);
        dynamicRefs.current.servos.set(comp.id, hornPivot);
      } else if (comp.type === 'dc-motor') {
        const can = new THREE.Mesh(
          new THREE.CylinderGeometry(0.45, 0.45, 0.85, 18),
          new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.7, roughness: 0.3 })
        );
        can.position.y = 0.44;
        itemGroup.add(can);
        const rotor = new THREE.Mesh(
          new THREE.BoxGeometry(0.8, 0.08, 0.14),
          new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.35 })
        );
        rotor.position.y = 0.94;
        itemGroup.add(rotor);
        dynamicRefs.current.motors.set(comp.id, rotor);
      } else if (comp.type === 'light-bulb') {
        const mat = new THREE.MeshStandardMaterial({
          color: 0xfef08a,
          emissive: 0xfacc15,
          emissiveIntensity: 0,
          transparent: true,
          opacity: 0.88,
          roughness: 0.15,
        });
        dynamicRefs.current.bulbs.set(comp.id, mat);
        const glass = new THREE.Mesh(new THREE.SphereGeometry(0.36, 16, 12), mat);
        glass.position.y = 0.62;
        itemGroup.add(glass);
        const base = new THREE.Mesh(
          new THREE.CylinderGeometry(0.2, 0.18, 0.32, 14),
          new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.8 })
        );
        base.position.y = 0.18;
        itemGroup.add(base);
      } else if (comp.type === 'lcd1602') {
        const pcb = new THREE.Mesh(
          new THREE.BoxGeometry(w3, 0.16, d3),
          new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.55 })
        );
        pcb.position.y = 0.14;
        itemGroup.add(pcb);
        const screenMat = new THREE.MeshStandardMaterial({
          color: 0x84cc16,
          emissive: 0x65a30d,
          emissiveIntensity: 0.2,
          roughness: 0.3,
        });
        dynamicRefs.current.lcdScreens.set(comp.id, screenMat);
        const screen = new THREE.Mesh(new THREE.BoxGeometry(w3 * 0.82, 0.18, d3 * 0.58), screenMat);
        screen.position.y = 0.28;
        itemGroup.add(screen);
      } else if (comp.type === 'hc-sr04') {
        const pcb = new THREE.Mesh(
          new THREE.BoxGeometry(w3, 0.12, d3 * 0.72),
          new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.45 })
        );
        pcb.position.y = 0.14;
        itemGroup.add(pcb);
        for (const xOff of [-w3 * 0.25, w3 * 0.25]) {
          const can = new THREE.Mesh(
            new THREE.CylinderGeometry(0.45, 0.45, 0.48, 18),
            new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.8, roughness: 0.25 })
          );
          can.position.set(xOff, 0.42, 0);
          itemGroup.add(can);
        }
      } else {
        // Generic sleek hardware enclosure for remaining parts (batteries, sensors, ICs, multimeter, PSU, oscilloscope)
        const boxColor =
          comp.type === 'multimeter'
            ? 0xca8a04
            : comp.type === 'battery-9v'
            ? 0xd97706
            : comp.type === 'dht22'
            ? 0xf1f5f9
            : comp.type === 'oscilloscope' || comp.type === 'power-supply'
            ? 0x334155
            : 0x1e293b;
        const height3 =
          comp.type === 'battery-9v' || comp.type === 'power-supply' || comp.type === 'oscilloscope'
            ? 0.7
            : comp.type === 'potentiometer' || comp.type === 'buzzer'
            ? 0.55
            : 0.34;
        const box = new THREE.Mesh(
          new THREE.BoxGeometry(Math.max(0.35, w3 * 0.85), height3, Math.max(0.35, d3 * 0.85)),
          new THREE.MeshStandardMaterial({ color: boxColor, roughness: 0.55, metalness: 0.15 })
        );
        box.position.y = height3 / 2 + 0.04;
        itemGroup.add(box);
      }

      // Highlight selected part with thin cyan ring on mat
      if (isSel) {
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(Math.max(w3, d3) * 0.46, Math.max(w3, d3) * 0.5, 32),
          new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide })
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.y = 0.02;
        itemGroup.add(ring);
      }

      group.add(itemGroup);
    }

    // 3D Arched Jumper Wires
    for (const w of wires) {
      const c1 = components.find((c) => c.id === w.fromCompId);
      const c2 = components.find((c) => c.id === w.toCompId);
      if (!c1 || !c2) continue;
      const p1 = getPinWorldPos(c1, w.fromPin);
      const p2 = getPinWorldPos(c2, w.toPin);
      if (!p1 || !p2) continue;
      const v1 = to3D(p1.x, p1.y, 0.28);
      const v2 = to3D(p2.x, p2.y, 0.28);
      const mid = v1.clone().lerp(v2, 0.5);
      mid.y += Math.min(2.1, 0.45 + v1.distanceTo(v2) * 0.18);
      const curve = new THREE.QuadraticBezierCurve3(v1, mid, v2);
      const tubeGeo = new THREE.TubeGeometry(curve, 16, 0.032, 6, false);
      const tubeMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(w.color),
        roughness: 0.45,
        metalness: 0.05,
      });
      group.add(new THREE.Mesh(tubeGeo, tubeMat));
    }
  }, [components, wires, selectedCompId]);

  const applyCamera = (preset: 'iso' | 'top' | 'front') => {
    setCamPreset(preset);
    const cam = cameraRef.current;
    const ctrl = controlsRef.current;
    if (!cam || !ctrl) return;
    if (preset === 'iso') cam.position.set(0, 11.5, 13.5);
    else if (preset === 'top') cam.position.set(0, 18.5, 0.01);
    else cam.position.set(0, 4.5, 16);
    ctrl.target.set(0, 0.4, 0);
    ctrl.update();
  };

  return (
    <div className="relative w-full h-[540px] lg:h-[600px] rounded-xl overflow-hidden border border-slate-800 bg-[#0c1322]">
      <div ref={mountRef} className="w-full h-full" />

      {/* Crisp solid bottom-center BenchTwin-style camera preset bar (no backdrop-blur over WebGL) */}
      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-1 p-1 rounded-lg bg-slate-950 border border-slate-700">
        {(['iso', 'top', 'front'] as const).map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => applyCamera(p)}
            className={`px-2.5 py-1 rounded text-[11px] font-mono font-bold uppercase cursor-pointer transition-colors ${
              camPreset === p
                ? 'bg-cyan-600 text-white'
                : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            {p}
          </button>
        ))}
      </div>

      <div className="absolute top-3 left-3 px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-800 font-mono text-[11px] text-slate-300 pointer-events-none">
        3D Preview (Simple Bench) · Edit &amp; tarik kabel di mode 2D
      </div>
    </div>
  );
};
