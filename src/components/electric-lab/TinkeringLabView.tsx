import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import CodeMirror from '@uiw/react-codemirror';
import { cpp } from '@codemirror/lang-cpp';
import { vscodeDark } from '@uiw/codemirror-theme-vscode';
import {
  AlertTriangle,
  Bot,
  Box,
  Cable,
  Check,
  CheckCircle2,
  Code2,
  Cpu,
  GitBranch,
  Layers,
  Loader2,
  MousePointer2,
  Play,
  RotateCw,
  Search,
  Send,
  Sliders,
  Sparkles,
  Square,
  Terminal,
  Trash2,
  Undo2,
  Volume2,
  VolumeX,
  Wrench,
  X,
} from 'lucide-react';
import {
  autoRouteCircuitWires,
  CATALOG_MAP,
  CIRCUIT_TEMPLATES,
  CircuitWire,
  COMPONENT_CATALOG,
  PlacedComponent,
  TINKERING_CATEGORIES,
  TinkeringCategory,
  WIRE_COLORS,
  WireWaypoint,
} from './tinkeringCatalog';
import {
  CircuitSimulationSnapshot,
  McuDriveState,
  solveTinkeringCircuit,
} from './tinkeringCircuitSolver';
import {
  compileSketch,
  generateStarterCodeFromWiring,
  SerialLogEntry,
  SketchRuntime,
  stepSketchRuntime,
} from './tinkeringSketchRunner';
import { Tinkering2DCanvas } from './Tinkering2DCanvas';
import { Tinkering3DPreview } from './Tinkering3DPreview';

export interface TinkeringLabViewProps {
  onHeavy3DChange?: (active: boolean) => void;
}

interface WorkspaceState {
  templateId: string;
  components: PlacedComponent[];
  wires: CircuitWire[];
  code: string;
}

const STORAGE_KEY = 'electric_tinkering_lab_v1';

function loadInitialWorkspace(): WorkspaceState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as WorkspaceState;
      if (Array.isArray(parsed.components) && Array.isArray(parsed.wires) && typeof parsed.code === 'string') {
        return parsed;
      }
    }
  } catch {
    // Fallback to default ESP32 starter template
  }
  const tpl = CIRCUIT_TEMPLATES[0];
  return {
    templateId: tpl.id,
    components: tpl.components.map((c) => ({ ...c, props: { ...c.props } })),
    wires: tpl.wires.map((w) => ({ ...w })),
    code: tpl.code,
  };
}

interface AgentProposal {
  summary: string;
  mode: 'fix' | 'build' | 'modify';
  diagnosis: string[];
  components: PlacedComponent[];
  wires: CircuitWire[];
  code: string;
  droppedWiresCount?: number;
}

const AGENT_QUICK_PROMPTS = [
  {
    label: 'Perbaiki Error',
    prompt:
      'Analisis seluruh rangkaian, wiring, hasil Circuit Checks, dan kode C++ saat ini. Perbaiki semua error (LED tanpa resistor, korsleting, pin tidak cocok, atau kode salah) agar siap disimulasikan dengan sempurna.',
  },
  {
    label: 'ESP32 Lampu LDR',
    prompt:
      'Bangun rangkaian ESP32 DevKit V1 dengan sensor cahaya LDR (photoresistor), LED putih + resistor 220 Ohm, dan LCD 16x2 I2C. Saat cahaya gelap (lux < 300), LED otomatis menyala dan LCD menampilkan status MALAM/SIANG.',
  },
  {
    label: 'Arduino Alarm Jarak',
    prompt:
      'Bangun rangkaian Arduino Uno R3 dengan sensor ultrasonik HC-SR04, Piezo Buzzer, LED merah + resistor 220 Ohm, dan LED hijau + resistor 220 Ohm. Jika objek lebih dekat dari 25 cm, buzzer berbunyi dan LED merah menyala.',
  },
  {
    label: 'ESP32 Monitor Suhu',
    prompt:
      'Bangun rangkaian ESP32 DevKit V1 dengan sensor DHT22, LCD 16x2 I2C, dan NeoPixel Ring 12 LED. Tampilkan suhu & kelembapan di LCD dan ubah warna NeoPixel biru (dingin) hingga merah (panas > 32C).',
  },
];

export const TinkeringLabView: React.FC<TinkeringLabViewProps> = ({ onHeavy3DChange }) => {
  const initial = useMemo(() => loadInitialWorkspace(), []);

  const [templateId, setTemplateId] = useState<string>(initial.templateId);
  const [components, setComponents] = useState<PlacedComponent[]>(initial.components);
  const [wires, setWires] = useState<CircuitWire[]>(initial.wires);
  const [code, setCode] = useState<string>(initial.code);
  const [history, setHistory] = useState<
    Array<{ components: PlacedComponent[]; wires: CircuitWire[]; code: string }>
  >([]);

  // Workbench UI state
  const [viewMode, setViewMode] = useState<'2d' | '3d'>('2d');
  const [toolMode, setToolMode] = useState<'select' | 'wire'>('select');
  const [wireColor, setWireColor] = useState<string>(WIRE_COLORS[2].hex);
  const [selectedCompId, setSelectedCompId] = useState<string | null>(initial.components[0]?.id ?? null);
  const [selectedWireId, setSelectedWireId] = useState<string | null>(null);
  const [rightTab, setRightTab] = useState<'inspector' | 'code' | 'agent'>('inspector');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<TinkeringCategory | 'All'>('All');
  const [audioMuted, setAudioMuted] = useState(true);

  // AI Coding & Circuit Agent state (Preview -> Apply flow)
  const [agentPrompt, setAgentPrompt] = useState('');
  const [agentLoading, setAgentLoading] = useState(false);
  const [agentError, setAgentError] = useState<string | null>(null);
  const [agentProposal, setAgentProposal] = useState<AgentProposal | null>(null);
  const [agentShowCodePreview, setAgentShowCodePreview] = useState(false);
  const [agentLastAppliedNotice, setAgentLastAppliedNotice] = useState<string | null>(null);

  // Simulation state
  const [running, setRunning] = useState(false);
  const [simTimeMs, setSimTimeMs] = useState(0);
  const [serialLogs, setSerialLogs] = useState<SerialLogEntry[]>([]);
  const [mcuDriveMap, setMcuDriveMap] = useState<Record<string, McuDriveState>>({});
  const [oscBuffers, setOscBuffers] = useState<Record<string, number[]>>({});

  // Refs for stable simulation timer loop
  const componentsRef = useRef(components);
  componentsRef.current = components;
  const wiresRef = useRef(wires);
  wiresRef.current = wires;
  const runtimesRef = useRef<Record<string, SketchRuntime>>({});
  const simTimeRef = useRef(0);
  const oscBuffersRef = useRef(oscBuffers);
  oscBuffersRef.current = oscBuffers;
  const audioCtxRef = useRef<AudioContext | null>(null);
  const audioOscRef = useRef<OscillatorNode | null>(null);

  // Notify hub when 3D preview is mounted
  useEffect(() => {
    onHeavy3DChange?.(viewMode === '3d');
    return () => onHeavy3DChange?.(false);
  }, [viewMode, onHeavy3DChange]);

  // Persist workspace to localStorage
  useEffect(() => {
    const t = window.setTimeout(() => {
      try {
        localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({ templateId, components, wires, code })
        );
      } catch {
        // Ignore storage quota errors
      }
    }, 350);
    return () => window.clearTimeout(t);
  }, [templateId, components, wires, code]);

  // Compute deterministic live circuit snapshot
  const snapshot: CircuitSimulationSnapshot = useMemo(
    () => solveTinkeringCircuit(components, wires, mcuDriveMap, simTimeMs, running, oscBuffers),
    [components, wires, mcuDriveMap, simTimeMs, running, oscBuffers]
  );

  // Optional gentle Web Audio piezo tone when unmuted & buzzer active
  useEffect(() => {
    const activeFreq = Object.values(snapshot.buzzerFreq).find((f) => f > 0) ?? 0;
    if (!running || audioMuted || activeFreq === 0) {
      if (audioOscRef.current) {
        try {
          audioOscRef.current.stop();
          audioOscRef.current.disconnect();
        } catch {
          // Ignore
        }
        audioOscRef.current = null;
      }
      return;
    }

    try {
      const AudioCtor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!audioCtxRef.current && AudioCtor) {
        audioCtxRef.current = new AudioCtor();
      }
      const ctx = audioCtxRef.current;
      if (!ctx) return;
      if (ctx.state === 'suspended') {
        void ctx.resume();
      }
      if (!audioOscRef.current) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'square';
        gain.gain.value = 0.035;
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        audioOscRef.current = osc;
      }
      audioOscRef.current.frequency.setValueAtTime(activeFreq, ctx.currentTime);
    } catch {
      // Audio unavailable
    }
  }, [running, audioMuted, snapshot.buzzerFreq]);

  // Clean up audio on unmount
  useEffect(() => {
    return () => {
      try {
        audioOscRef.current?.stop();
        void audioCtxRef.current?.close();
      } catch {
        // Ignore
      }
    };
  }, []);

  // Simulation loop (runs at ~16 Hz = 60ms ticks for smooth PWM, LEDs, LCD, 555, Oscilloscope, and Serial Monitor)
  useEffect(() => {
    if (!running) return;

    // Compile sketch for every placed microcontroller
    const compiled: Record<string, SketchRuntime> = {};
    for (const c of componentsRef.current) {
      if (CATALOG_MAP[c.type]?.isMicrocontroller) {
        compiled[c.id] = compileSketch(code, c.type);
      }
    }
    runtimesRef.current = compiled;
    simTimeRef.current = 0;
    setSimTimeMs(0);
    setSerialLogs([]);

    const tickMs = 60;
    const interval = window.setInterval(() => {
      simTimeRef.current += tickMs;
      const nowMs = simTimeRef.current;

      const curDrive: Record<string, McuDriveState> = {};
      for (const [id, rt] of Object.entries(runtimesRef.current)) {
        curDrive[id] = rt.drive;
      }

      // First solve circuit to obtain latest sensor & button voltages fed into MCU inputs
      const preSnap = solveTinkeringCircuit(
        componentsRef.current,
        wiresRef.current,
        curDrive,
        nowMs,
        true,
        oscBuffersRef.current
      );

      // Step every microcontroller sketch runtime
      const nextDrive: Record<string, McuDriveState> = {};
      const collectedLogs: SerialLogEntry[] = [];
      for (const [mcuId, rt] of Object.entries(runtimesRef.current)) {
        stepSketchRuntime(rt, {
          mcuType: rt.mcuType,
          simTimeMs: nowMs,
          pinInputVoltages: preSnap.mcuPinInputVoltage[mcuId] ?? {},
          sensors: preSnap.sensorReadings,
        });
        nextDrive[mcuId] = {
          pinMode: { ...rt.drive.pinMode },
          pinDigital: { ...rt.drive.pinDigital },
          pinPwm: { ...rt.drive.pinPwm },
          pinToneHz: { ...rt.drive.pinToneHz },
          servoAngles: { ...rt.drive.servoAngles },
          lcdLines: [rt.drive.lcdLines[0], rt.drive.lcdLines[1]],
          lcdBacklight: rt.drive.lcdBacklight,
          neopixelColors: { ...rt.drive.neopixelColors },
        };
        collectedLogs.push(...rt.serialLogs);
      }

      // Update oscilloscope sample buffers
      const postSnap = solveTinkeringCircuit(
        componentsRef.current,
        wiresRef.current,
        nextDrive,
        nowMs,
        true,
        oscBuffersRef.current
      );

      setMcuDriveMap(nextDrive);
      setOscBuffers(postSnap.oscilloscopeSamples);
      setSimTimeMs(nowMs);
      setSerialLogs(collectedLogs.slice(-60));
    }, tickMs);

    return () => window.clearInterval(interval);
  }, [running, code]);

  // Undo snapshot helper (captures components, wires with waypoints, and code)
  const pushHistory = useCallback(() => {
    setHistory((prev) => [
      ...prev.slice(-19),
      {
        components: components.map((c) => ({ ...c, props: { ...c.props } })),
        wires: wires.map((w) => ({
          ...w,
          waypoints: w.waypoints ? w.waypoints.map((wp) => ({ ...wp })) : undefined,
        })),
        code,
      },
    ]);
  }, [components, wires, code]);

  const handleUndo = useCallback(() => {
    setHistory((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      setComponents(last.components);
      setWires(last.wires);
      setCode(last.code);
      return prev.slice(0, -1);
    });
  }, []);

  const handleLoadTemplate = (tplId: string) => {
    const tpl = CIRCUIT_TEMPLATES.find((t) => t.id === tplId);
    if (!tpl) return;
    setRunning(false);
    setTemplateId(tpl.id);
    setComponents(tpl.components.map((c) => ({ ...c, props: { ...c.props } })));
    setWires(tpl.wires.map((w) => ({ ...w })));
    setCode(tpl.code);
    setMcuDriveMap({});
    setOscBuffers({});
    setSerialLogs([]);
    setSelectedCompId(tpl.components[0]?.id ?? null);
    setSelectedWireId(null);
    setHistory([]);
  };

  const handleAddComponent = (type: string) => {
    const def = CATALOG_MAP[type];
    if (!def) return;
    pushHistory();
    const countOfType = components.filter((c) => c.type === type).length + 1;
    const newId = `c_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
    const offset = (components.length % 7) * 28;
    const newComp: PlacedComponent = {
      id: newId,
      type,
      label: `${def.shortName} #${countOfType}`,
      x: 180 + offset,
      y: 120 + (offset % 140),
      rotation: 0,
      props: { ...def.defaultProps },
    };
    setComponents((prev) => [...prev, newComp]);
    setSelectedCompId(newId);
    setSelectedWireId(null);
  };

  const handleMoveComp = useCallback((id: string, x: number, y: number) => {
    setComponents((prev) => prev.map((c) => (c.id === id ? { ...c, x, y } : c)));
  }, []);

  const handleUpdateCompProp = useCallback(
    (id: string, key: string, value: string | number | boolean) => {
      setComponents((prev) =>
        prev.map((c) => (c.id === id ? { ...c, props: { ...c.props, [key]: value } } : c))
      );
    },
    []
  );

  const handleRotateSelected = useCallback(() => {
    if (!selectedCompId) return;
    pushHistory();
    setComponents((prev) =>
      prev.map((c) => (c.id === selectedCompId ? { ...c, rotation: (c.rotation + 90) % 360 } : c))
    );
  }, [selectedCompId, pushHistory]);

  const handleDeleteSelected = useCallback(() => {
    if (selectedWireId) {
      pushHistory();
      setWires((prev) => prev.filter((w) => w.id !== selectedWireId));
      setSelectedWireId(null);
      return;
    }
    if (selectedCompId) {
      pushHistory();
      setComponents((prev) => prev.filter((c) => c.id !== selectedCompId));
      setWires((prev) =>
        prev.filter((w) => w.fromCompId !== selectedCompId && w.toCompId !== selectedCompId)
      );
      setSelectedCompId(null);
    }
  }, [selectedCompId, selectedWireId, pushHistory]);

  const handleAddWire = useCallback(
    (
      fromCompId: string,
      fromPin: string,
      toCompId: string,
      toPin: string,
      waypoints?: WireWaypoint[]
    ) => {
      pushHistory();
      const newWire: CircuitWire = {
        id: `w_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
        fromCompId,
        fromPin,
        toCompId,
        toPin,
        color: wireColor,
        waypoints: waypoints && waypoints.length > 0 ? waypoints : undefined,
      };
      setWires((prev) => [...prev, newWire]);
      setSelectedWireId(newWire.id);
    },
    [wireColor, pushHistory]
  );

  const handleUpdateWireWaypoints = useCallback(
    (wireId: string, waypoints: WireWaypoint[]) => {
      setWires((prev) =>
        prev.map((w) =>
          w.id === wireId
            ? { ...w, waypoints: waypoints.length > 0 ? waypoints : undefined }
            : w
        )
      );
    },
    []
  );

  const handleAutoRouteWires = useCallback(() => {
    if (wires.length === 0) return;
    pushHistory();
    setWires((prev) => autoRouteCircuitWires(components, prev));
  }, [components, wires.length, pushHistory]);

  // Call Gemini 4 Hydrogen Tinkering AI Coding Agent (returns a Preview Proposal first)
  const handleRunAgent = useCallback(
    async (customPrompt?: string) => {
      const text = (customPrompt ?? agentPrompt).trim();
      if (!text || agentLoading) return;
      if (customPrompt) setAgentPrompt(customPrompt);
      setRightTab('agent');
      setAgentLoading(true);
      setAgentError(null);
      setAgentProposal(null);
      setAgentLastAppliedNotice(null);

      try {
        const res = await fetch('/api/ai/tinkering-agent', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            prompt: text,
            components,
            wires,
            code,
            checks: snapshot.checks,
            serialLogs: serialLogs.slice(-12),
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data?.error || `HTTP ${res.status}: Gagal menghubungi AI Tinkering Agent.`);
        }
        if (!data?.proposal) {
          throw new Error('Respons AI Agent tidak menyertakan rencana rangkaian.');
        }
        setAgentProposal(data.proposal as AgentProposal);
        setAgentShowCodePreview(false);
      } catch (err: unknown) {
        const msg =
          err instanceof Error
            ? err.message
            : 'Terjadi kesalahan saat menghubungi AI Tinkering Agent.';
        setAgentError(msg);
      } finally {
        setAgentLoading(false);
      }
    },
    [agentPrompt, agentLoading, components, wires, code, snapshot.checks, serialLogs]
  );

  const handleApplyAgentProposal = useCallback(() => {
    if (!agentProposal) return;
    pushHistory();
    setRunning(false);
    setMcuDriveMap({});
    setOscBuffers({});
    setSerialLogs([]);
    setComponents(agentProposal.components.map((c) => ({ ...c, props: { ...c.props } })));
    setWires(
      agentProposal.wires.map((w) => ({
        ...w,
        waypoints: w.waypoints ? w.waypoints.map((wp) => ({ ...wp })) : undefined,
      }))
    );
    setCode(agentProposal.code);
    setSelectedCompId(agentProposal.components[0]?.id ?? null);
    setSelectedWireId(null);
    setViewMode('2d');
    setAgentLastAppliedNotice(
      `Diterapkan: ${agentProposal.summary} (Tekan Ctrl+Z untuk Undo jika perlu)`
    );
    setAgentProposal(null);
  }, [agentProposal, pushHistory]);

  // Pre-validate agent proposal with deterministic electrical solver before user clicks Apply
  const proposalPreCheck = useMemo(() => {
    if (!agentProposal) return null;
    return solveTinkeringCircuit(
      agentProposal.components,
      agentProposal.wires,
      {},
      0,
      true,
      {}
    );
  }, [agentProposal]);

  // Keyboard shortcuts (R = rotate, W = wire mode, V = select mode, Delete = remove, Ctrl+Z = undo)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable ||
          target.closest('.cm-editor'))
      ) {
        return;
      }
      if (e.key === 'r' || e.key === 'R') {
        handleRotateSelected();
      } else if (e.key === 'w' || e.key === 'W') {
        setToolMode('wire');
      } else if (e.key === 'v' || e.key === 'V') {
        setToolMode('select');
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        handleDeleteSelected();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        handleUndo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleRotateSelected, handleDeleteSelected, handleUndo]);

  // Filtered catalog list
  const filteredCatalog = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return COMPONENT_CATALOG.filter((item) => {
      if (activeCategory !== 'All' && item.category !== activeCategory) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.shortName.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q)
      );
    });
  }, [searchQuery, activeCategory]);

  const selectedComp = useMemo(
    () => components.find((c) => c.id === selectedCompId) ?? null,
    [components, selectedCompId]
  );
  const selectedWire = useMemo(
    () => wires.find((w) => w.id === selectedWireId) ?? null,
    [wires, selectedWireId]
  );

  // Interactive sensor/input components currently on the workbench (for quick live control)
  const liveInteractiveParts = useMemo(
    () =>
      components.filter((c) =>
        ['dht22', 'hc-sr04', 'pir-sensor', 'photoresistor', 'gas-sensor', 'ntc-temp', 'potentiometer', 'solar-cell', 'power-supply', 'ic-555'].includes(
          c.type
        )
      ),
    [components]
  );

  const primaryMcu = components.find((c) => CATALOG_MAP[c.type]?.isMicrocontroller);
  const hasErrorOrWarn = snapshot.checks.some((c) => c.level !== 'ok');

  return (
    <section className="rounded-2xl bg-[#090f1d] border border-slate-800 p-3 sm:p-4 space-y-3">
      {/* ================================================================= */}
      {/* TOP WORKBENCH COMMAND TOOLBAR                                     */}
      {/* ================================================================= */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-800">
        {/* Left: Template Picker + 2D/3D Toggle */}
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Pilih Template Rangkaian"
            value={templateId}
            onChange={(e) => handleLoadTemplate(e.target.value)}
            className="px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs font-medium text-slate-100 cursor-pointer focus:outline-none focus:border-cyan-400"
          >
            {CIRCUIT_TEMPLATES.map((tpl) => (
              <option key={tpl.id} value={tpl.id}>
                [{tpl.boardBadge}] {tpl.name}
              </option>
            ))}
          </select>

          <div className="inline-flex items-center p-0.5 rounded-lg bg-slate-950 border border-slate-800">
            <button
              type="button"
              onClick={() => setViewMode('2d')}
              className={`px-2.5 py-1 rounded-md text-xs font-mono font-bold flex items-center gap-1.5 cursor-pointer transition-colors ${
                viewMode === '2d'
                  ? 'bg-cyan-600 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>2D Tinkering</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('3d')}
              className={`px-2.5 py-1 rounded-md text-xs font-mono font-bold flex items-center gap-1.5 cursor-pointer transition-colors ${
                viewMode === '3d'
                  ? 'bg-cyan-600 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Box className="w-3.5 h-3.5" />
              <span>3D Simple</span>
            </button>
          </div>
        </div>

        {/* Center: Mode Tools + Wire Color + Rotate/Delete/Undo */}
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="inline-flex items-center p-0.5 rounded-lg bg-slate-950 border border-slate-800">
            <button
              type="button"
              onClick={() => setToolMode('select')}
              className={`px-2.5 py-1 rounded-md text-xs font-medium flex items-center gap-1 cursor-pointer ${
                toolMode === 'select' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-slate-200'
              }`}
              title="Mode Pilih & Geser (V)"
            >
              <MousePointer2 className="w-3.5 h-3.5" />
              <span>Pilih</span>
            </button>
            <button
              type="button"
              onClick={() => setToolMode('wire')}
              className={`px-2.5 py-1 rounded-md text-xs font-medium flex items-center gap-1 cursor-pointer ${
                toolMode === 'wire' ? 'bg-slate-800 text-cyan-300' : 'text-slate-400 hover:text-slate-200'
              }`}
              title="Mode Tarik Kabel (W)"
            >
              <Cable className="w-3.5 h-3.5" />
              <span>Kabel</span>
            </button>
          </div>

          {/* Wire Color Swatches */}
          <div className="hidden sm:flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-950 border border-slate-800">
            {WIRE_COLORS.map((wc) => (
              <button
                key={wc.id}
                type="button"
                title={wc.label}
                onClick={() => setWireColor(wc.hex)}
                className={`w-4 h-4 rounded-full cursor-pointer transition-transform ${
                  wireColor === wc.hex ? 'ring-2 ring-white scale-110' : 'opacity-75 hover:opacity-100'
                }`}
                style={{ backgroundColor: wc.hex }}
              />
            ))}
          </div>

          <button
            type="button"
            onClick={handleAutoRouteWires}
            disabled={wires.length === 0 || running}
            title="Rapikan jalur semua kabel menjadi siku 90° otomatis"
            className="px-2 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-cyan-300 hover:border-cyan-500/60 disabled:opacity-40 cursor-pointer flex items-center gap-1 text-[11px] font-medium"
          >
            <GitBranch className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Rapikan Kabel</span>
          </button>
          <button
            type="button"
            onClick={handleRotateSelected}
            disabled={!selectedCompId || running}
            title="Putar Komponen 90° (R)"
            className="p-1.5 rounded-lg bg-slate-950 border border-slate-800 text-slate-300 hover:border-slate-600 disabled:opacity-40 cursor-pointer"
          >
            <RotateCw className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleDeleteSelected}
            disabled={(!selectedCompId && !selectedWireId) || running}
            title="Hapus Komponen / Kabel (Del)"
            className="p-1.5 rounded-lg bg-slate-950 border border-slate-800 text-rose-300 hover:border-rose-500/60 disabled:opacity-40 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleUndo}
            disabled={history.length === 0}
            title="Undo (Ctrl+Z)"
            className="p-1.5 rounded-lg bg-slate-950 border border-slate-800 text-slate-300 hover:border-slate-600 disabled:opacity-40 cursor-pointer"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setAudioMuted((m) => !m)}
            title={audioMuted ? 'Aktifkan Suara Piezo Buzzer' : 'Bisukan Suara Buzzer'}
            className={`p-1.5 rounded-lg bg-slate-950 border text-xs cursor-pointer ${
              audioMuted ? 'border-slate-800 text-slate-400' : 'border-cyan-500/60 text-cyan-300'
            }`}
          >
            {audioMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
          </button>
        </div>

        {/* Right: Start / Stop Simulation Button */}
        <div className="flex items-center gap-2">
          <div className="hidden xl:flex items-center gap-2 font-mono text-[11px] text-slate-400 tabular-nums px-2">
            <span>{components.length} parts</span>
            <span>·</span>
            <span>{wires.length} kabel</span>
            <span>·</span>
            <span className={running ? 'text-emerald-400 font-bold' : 'text-slate-400'}>
              {running ? `${(simTimeMs / 1000).toFixed(1)}s` : 'Siap'}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setRunning((r) => !r)}
            className={`px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors ${
              running
                ? 'bg-rose-600 hover:bg-rose-500 text-white'
                : 'bg-emerald-600 hover:bg-emerald-500 text-white'
            }`}
          >
            {running ? <Square className="w-3.5 h-3.5 fill-current" /> : <Play className="w-3.5 h-3.5 fill-current" />}
            <span>{running ? 'Stop Simulation' : 'Start Simulation'}</span>
          </button>
        </div>
      </div>

      {/* ================================================================= */}
      {/* 3-COLUMN ASYMMETRIC LAB WORKBENCH                                 */}
      {/* ================================================================= */}
      <div className="grid grid-cols-1 xl:grid-cols-[248px_minmax(0,1fr)_355px] gap-3 items-start">
        {/* 1. LEFT: COMPONENT LIBRARY (Tinkercad + Wokwi + BenchTwin) */}
        <aside className="rounded-xl bg-slate-950 border border-slate-800 flex flex-col h-[340px] xl:h-[600px] overflow-hidden">
          <div className="p-2.5 border-b border-slate-800 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-slate-300">
                Pustaka Komponen ({filteredCatalog.length})
              </span>
              <span className="font-mono text-[10px] text-cyan-400">Wokwi · Tinkercad</span>
            </div>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari ESP32, LED, sensor..."
                className="w-full pl-8 pr-2.5 py-1.5 rounded-lg bg-[#0d1424] border border-slate-800 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-500"
              />
            </div>

            {/* Category filter strip */}
            <div className="flex gap-1 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => setActiveCategory('All')}
                className={`px-2 py-0.5 rounded text-[10px] font-mono whitespace-nowrap cursor-pointer ${
                  activeCategory === 'All'
                    ? 'bg-cyan-600 text-white'
                    : 'bg-slate-900 text-slate-400 hover:text-slate-200'
                }`}
              >
                Semua
              </button>
              {TINKERING_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setActiveCategory(cat)}
                  className={`px-2 py-0.5 rounded text-[10px] font-mono whitespace-nowrap cursor-pointer ${
                    activeCategory === cat
                      ? 'bg-cyan-600 text-white'
                      : 'bg-slate-900 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
            {filteredCatalog.map((item) => (
              <button
                key={item.type}
                type="button"
                onClick={() => handleAddComponent(item.type)}
                className="w-full p-2 rounded-lg bg-[#0d1424] hover:bg-slate-900 border border-slate-800/90 hover:border-cyan-500/50 text-left cursor-pointer transition-colors group"
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span className="text-xs font-semibold text-slate-100 group-hover:text-cyan-300 truncate">
                    {item.name}
                  </span>
                  <span className="font-mono text-[9px] text-slate-500 shrink-0">
                    {item.source}
                  </span>
                </div>
                <p className="text-[10.5px] text-slate-400 line-clamp-2 mt-0.5 leading-snug">
                  {item.description}
                </p>
              </button>
            ))}
            {filteredCatalog.length === 0 && (
              <div className="p-4 text-center text-xs text-slate-500">
                Tidak ada komponen yang cocok.
              </div>
            )}
          </div>
        </aside>

        {/* 2. CENTER: PRIMARY 2D TINKERING WORKBENCH OR SIMPLE 3D VIEW */}
        <div className="min-w-0">
          {viewMode === '2d' ? (
            <Tinkering2DCanvas
              components={components}
              wires={wires}
              snapshot={snapshot}
              mode={toolMode}
              wireColor={wireColor}
              selectedCompId={selectedCompId}
              selectedWireId={selectedWireId}
              onSelectComp={setSelectedCompId}
              onSelectWire={setSelectedWireId}
              onMoveComp={handleMoveComp}
              onUpdateCompProp={handleUpdateCompProp}
              onAddWire={handleAddWire}
              onUpdateWireWaypoints={handleUpdateWireWaypoints}
            />
          ) : (
            <Tinkering3DPreview
              components={components}
              wires={wires}
              snapshot={snapshot}
              selectedCompId={selectedCompId}
              onSelectComp={setSelectedCompId}
            />
          )}
        </div>

        {/* 3. RIGHT: INSPECTOR + CODEMIRROR C++ EDITOR + AI CODING AGENT */}
        <aside className="rounded-xl bg-slate-950 border border-slate-800 flex flex-col h-[540px] xl:h-[600px] overflow-hidden">
          {/* Tab Header (3 Tabs) */}
          <div className="grid grid-cols-3 border-b border-slate-800 bg-[#0d1424]">
            <button
              type="button"
              onClick={() => setRightTab('inspector')}
              className={`py-2.5 text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer border-b-2 transition-colors ${
                rightTab === 'inspector'
                  ? 'border-cyan-400 text-cyan-300 bg-slate-950'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              <Sliders className="w-3.5 h-3.5" />
              <span>Inspektor</span>
            </button>
            <button
              type="button"
              onClick={() => setRightTab('code')}
              className={`py-2.5 text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer border-b-2 transition-colors ${
                rightTab === 'code'
                  ? 'border-cyan-400 text-cyan-300 bg-slate-950'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              <Code2 className="w-3.5 h-3.5" />
              <span>Kode C++</span>
            </button>
            <button
              type="button"
              onClick={() => setRightTab('agent')}
              className={`py-2.5 text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer border-b-2 transition-colors ${
                rightTab === 'agent'
                  ? 'border-emerald-400 text-emerald-300 bg-slate-950'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              <Bot className="w-3.5 h-3.5" />
              <span>AI Agent</span>
            </button>
          </div>

          {rightTab === 'inspector' ? (
            <div className="flex-1 overflow-y-auto p-3 space-y-3.5 text-xs">
              {/* BenchTwin-style Circuit Checks & Project Summary */}
              <div className="p-3 rounded-lg bg-[#0d1424] border border-slate-800 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
                    Circuit Checks
                  </span>
                  <span
                    className={`font-mono text-[10px] font-bold flex items-center gap-1 ${
                      hasErrorOrWarn ? 'text-amber-400' : 'text-emerald-400'
                    }`}
                  >
                    {hasErrorOrWarn ? (
                      <AlertTriangle className="w-3 h-3" />
                    ) : (
                      <CheckCircle2 className="w-3 h-3" />
                    )}
                    {hasErrorOrWarn ? 'Perlu Perhatian' : 'All Clear'}
                  </span>
                </div>

                {snapshot.checks.map((chk) => (
                  <p
                    key={chk.id}
                    className={`text-[11px] leading-snug ${
                      chk.level === 'error'
                        ? 'text-rose-400'
                        : chk.level === 'warn'
                        ? 'text-amber-300'
                        : 'text-slate-300'
                    }`}
                  >
                    {chk.message}
                  </p>
                ))}

                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-800/80 font-mono text-[11px] tabular-nums">
                  <div>
                    <div className="text-[10px] text-slate-500">Board</div>
                    <div className="text-slate-100 font-semibold truncate">
                      {primaryMcu ? CATALOG_MAP[primaryMcu.type]?.shortName : 'Analog DC'}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-500">Arus Total</div>
                    <div className="text-cyan-300 font-semibold">
                      ≈ {running ? snapshot.totalCurrentMa.toFixed(0) : 0} mA
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-500">Status</div>
                    <div className={running ? 'text-emerald-400 font-semibold' : 'text-slate-400'}>
                      {running ? 'RUNNING' : 'IDLE'}
                    </div>
                  </div>
                </div>
              </div>

              {/* Selected Component Properties */}
              {selectedComp && (
                <div className="p-3 rounded-lg bg-[#0d1424] border border-cyan-500/40 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="font-mono text-[10px] text-cyan-400">Komponen Terpilih</div>
                      <div className="font-bold text-slate-100">
                        {CATALOG_MAP[selectedComp.type]?.name}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={handleRotateSelected}
                      className="px-2 py-1 rounded bg-slate-900 border border-slate-700 text-[10px] font-mono text-slate-300 hover:text-white cursor-pointer"
                    >
                      {selectedComp.rotation}° ↻
                    </button>
                  </div>

                  {/* Label Input */}
                  <label className="block space-y-1">
                    <span className="text-[10px] font-mono text-slate-400">Label</span>
                    <input
                      type="text"
                      value={selectedComp.label}
                      onChange={(e) =>
                        setComponents((prev) =>
                          prev.map((c) =>
                            c.id === selectedComp.id ? { ...c, label: e.target.value } : c
                          )
                        )
                      }
                      className="w-full px-2.5 py-1.5 rounded bg-slate-950 border border-slate-800 text-xs text-slate-100"
                    />
                  </label>

                  {/* Resistor Ohms */}
                  {selectedComp.type === 'resistor' && (
                    <div className="space-y-1.5">
                      <span className="text-[10px] font-mono text-slate-400">Resistansi (Ω)</span>
                      <div className="flex flex-wrap gap-1">
                        {['10', '100', '220', '330', '1000', '10000'].map((ohm) => (
                          <button
                            key={ohm}
                            type="button"
                            onClick={() => handleUpdateCompProp(selectedComp.id, 'value', ohm)}
                            className={`px-2 py-1 rounded font-mono text-[10px] cursor-pointer ${
                              String(selectedComp.props.value) === ohm
                                ? 'bg-cyan-600 text-white'
                                : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
                            }`}
                          >
                            {Number(ohm) >= 1000 ? `${Number(ohm) / 1000}kΩ` : `${ohm}Ω`}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* LED Color & Live Current */}
                  {selectedComp.type === 'led' && (
                    <div className="space-y-2">
                      <span className="text-[10px] font-mono text-slate-400">Warna LED</span>
                      <div className="flex flex-wrap gap-1.5">
                        {['red', 'green', 'blue', 'cyan', 'yellow', 'orange', 'white'].map((col) => (
                          <button
                            key={col}
                            type="button"
                            onClick={() => handleUpdateCompProp(selectedComp.id, 'color', col)}
                            className={`px-2 py-1 rounded text-[10px] font-mono capitalize cursor-pointer border ${
                              selectedComp.props.color === col
                                ? 'border-white bg-slate-800 text-white'
                                : 'border-slate-800 bg-slate-950 text-slate-400'
                            }`}
                          >
                            {col}
                          </button>
                        ))}
                      </div>
                      {running && snapshot.ledStates[selectedComp.id] && (
                        <div className="font-mono text-[11px] tabular-nums text-slate-300 pt-1">
                          Arus LED:{' '}
                          <span
                            className={
                              snapshot.ledStates[selectedComp.id].overcurrent
                                ? 'text-rose-400 font-bold'
                                : 'text-emerald-400 font-bold'
                            }
                          >
                            {snapshot.ledStates[selectedComp.id].currentMa.toFixed(1)} mA
                          </span>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Battery Voltage */}
                  {(selectedComp.type === 'battery-9v' || selectedComp.type === 'battery-aa-pack') && (
                    <label className="block space-y-1">
                      <div className="flex justify-between font-mono text-[10px] text-slate-400">
                        <span>Tegangan Baterai</span>
                        <span className="text-cyan-300 tabular-nums">
                          {Number(selectedComp.props.voltage ?? 9)} V
                        </span>
                      </div>
                      <input
                        type="range"
                        min={1.5}
                        max={12}
                        step={1.5}
                        value={Number(selectedComp.props.voltage ?? 9)}
                        onChange={(e) =>
                          handleUpdateCompProp(selectedComp.id, 'voltage', Number(e.target.value))
                        }
                        className="w-full accent-cyan-500"
                      />
                    </label>
                  )}

                  {/* Pushbutton manual hold button for accessibility */}
                  {selectedComp.type === 'pushbutton' && (
                    <button
                      type="button"
                      onPointerDown={() => handleUpdateCompProp(selectedComp.id, 'pressed', true)}
                      onPointerUp={() => handleUpdateCompProp(selectedComp.id, 'pressed', false)}
                      onPointerLeave={() => handleUpdateCompProp(selectedComp.id, 'pressed', false)}
                      className="w-full py-2 rounded-lg bg-emerald-600/20 border border-emerald-500/60 text-emerald-200 font-mono text-xs font-bold cursor-pointer active:bg-emerald-600 active:text-white"
                    >
                      Tahan untuk Menekan Tombol
                    </button>
                  )}
                </div>
              )}

              {/* Selected Wire Editor */}
              {selectedWire && (
                <div className="p-3 rounded-lg bg-[#0d1424] border border-cyan-500/40 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[10px] text-cyan-400">Kabel Terpilih</span>
                    <button
                      type="button"
                      onClick={handleDeleteSelected}
                      className="text-[11px] font-mono text-rose-400 hover:underline cursor-pointer"
                    >
                      Hapus Kabel
                    </button>
                  </div>
                  <div className="font-mono text-[11px] text-slate-300">
                    {selectedWire.fromPin} → {selectedWire.toPin}
                  </div>
                  <div className="flex items-center gap-1.5 pt-1">
                    {WIRE_COLORS.map((wc) => (
                      <button
                        key={wc.id}
                        type="button"
                        onClick={() =>
                          setWires((prev) =>
                            prev.map((w) =>
                              w.id === selectedWire.id ? { ...w, color: wc.hex } : w
                            )
                          )
                        }
                        className={`w-5 h-5 rounded-full cursor-pointer ${
                          selectedWire.color === wc.hex ? 'ring-2 ring-white' : 'opacity-75'
                        }`}
                        style={{ backgroundColor: wc.hex }}
                      />
                    ))}
                  </div>
                </div>
              )}

              {/* Live Sensor & Variable Input Sliders (Always accessible during simulation!) */}
              {liveInteractiveParts.length > 0 && (
                <div className="p-3 rounded-lg bg-[#0d1424] border border-slate-800 space-y-3">
                  <div className="font-mono text-[10px] uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                    <Cpu className="w-3.5 h-3.5" />
                    <span>Kontrol Sensor &amp; Input Live</span>
                  </div>

                  {liveInteractiveParts.map((part) => (
                    <div key={part.id} className="space-y-1.5 pt-1.5 border-t border-slate-800/70 first:border-t-0 first:pt-0">
                      <div className="font-semibold text-[11px] text-slate-200">{part.label}</div>

                      {part.type === 'potentiometer' && (
                        <label className="block space-y-1">
                          <div className="flex justify-between font-mono text-[10px] text-slate-400 tabular-nums">
                            <span>Putaran Dial</span>
                            <span className="text-cyan-300">{Number(part.props.value ?? 50)}%</span>
                          </div>
                          <input
                            type="range"
                            min={0}
                            max={100}
                            value={Number(part.props.value ?? 50)}
                            onChange={(e) =>
                              handleUpdateCompProp(part.id, 'value', Number(e.target.value))
                            }
                            className="w-full accent-cyan-500"
                          />
                        </label>
                      )}

                      {part.type === 'dht22' && (
                        <>
                          <label className="block space-y-1">
                            <div className="flex justify-between font-mono text-[10px] text-slate-400 tabular-nums">
                              <span>Suhu Lingkungan</span>
                              <span className="text-amber-300">
                                {Number(part.props.temperature ?? 26.5).toFixed(1)} °C
                              </span>
                            </div>
                            <input
                              type="range"
                              min={-10}
                              max={60}
                              step={0.5}
                              value={Number(part.props.temperature ?? 26.5)}
                              onChange={(e) =>
                                handleUpdateCompProp(part.id, 'temperature', Number(e.target.value))
                              }
                              className="w-full accent-amber-500"
                            />
                          </label>
                          <label className="block space-y-1">
                            <div className="flex justify-between font-mono text-[10px] text-slate-400 tabular-nums">
                              <span>Kelembapan</span>
                              <span className="text-cyan-300">
                                {Number(part.props.humidity ?? 58)}% RH
                              </span>
                            </div>
                            <input
                              type="range"
                              min={10}
                              max={98}
                              value={Number(part.props.humidity ?? 58)}
                              onChange={(e) =>
                                handleUpdateCompProp(part.id, 'humidity', Number(e.target.value))
                              }
                              className="w-full accent-cyan-500"
                            />
                          </label>
                        </>
                      )}

                      {part.type === 'hc-sr04' && (
                        <label className="block space-y-1">
                          <div className="flex justify-between font-mono text-[10px] text-slate-400 tabular-nums">
                            <span>Jarak Objek</span>
                            <span className="text-emerald-300">
                              {Number(part.props.distanceCm ?? 45)} cm
                            </span>
                          </div>
                          <input
                            type="range"
                            min={4}
                            max={200}
                            value={Number(part.props.distanceCm ?? 45)}
                            onChange={(e) =>
                              handleUpdateCompProp(part.id, 'distanceCm', Number(e.target.value))
                            }
                            className="w-full accent-emerald-500"
                          />
                        </label>
                      )}

                      {part.type === 'pir-sensor' && (
                        <button
                          type="button"
                          onClick={() =>
                            handleUpdateCompProp(part.id, 'motion', !Boolean(part.props.motion))
                          }
                          className={`w-full py-1.5 rounded font-mono text-[11px] font-bold cursor-pointer border ${
                            Boolean(part.props.motion)
                              ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                              : 'bg-slate-900 border-slate-700 text-slate-400'
                          }`}
                        >
                          {Boolean(part.props.motion)
                            ? 'Gerakan Terdeteksi (HIGH)'
                            : 'Tidak Ada Gerakan (LOW)'}
                        </button>
                      )}

                      {part.type === 'photoresistor' && (
                        <label className="block space-y-1">
                          <div className="flex justify-between font-mono text-[10px] text-slate-400 tabular-nums">
                            <span>Intensitas Cahaya</span>
                            <span className="text-amber-300">{Number(part.props.lux ?? 420)} Lux</span>
                          </div>
                          <input
                            type="range"
                            min={0}
                            max={1000}
                            value={Number(part.props.lux ?? 420)}
                            onChange={(e) =>
                              handleUpdateCompProp(part.id, 'lux', Number(e.target.value))
                            }
                            className="w-full accent-amber-400"
                          />
                        </label>
                      )}

                      {part.type === 'gas-sensor' && (
                        <label className="block space-y-1">
                          <div className="flex justify-between font-mono text-[10px] text-slate-400 tabular-nums">
                            <span>Konsentrasi Gas/Asap</span>
                            <span className="text-rose-300">{Number(part.props.gasPpm ?? 180)} ppm</span>
                          </div>
                          <input
                            type="range"
                            min={20}
                            max={1000}
                            value={Number(part.props.gasPpm ?? 180)}
                            onChange={(e) =>
                              handleUpdateCompProp(part.id, 'gasPpm', Number(e.target.value))
                            }
                            className="w-full accent-rose-500"
                          />
                        </label>
                      )}

                      {part.type === 'ntc-temp' && (
                        <label className="block space-y-1">
                          <div className="flex justify-between font-mono text-[10px] text-slate-400 tabular-nums">
                            <span>Suhu Termistor</span>
                            <span className="text-amber-300">{Number(part.props.temperature ?? 25)} °C</span>
                          </div>
                          <input
                            type="range"
                            min={-10}
                            max={80}
                            value={Number(part.props.temperature ?? 25)}
                            onChange={(e) =>
                              handleUpdateCompProp(part.id, 'temperature', Number(e.target.value))
                            }
                            className="w-full accent-amber-500"
                          />
                        </label>
                      )}

                      {part.type === 'solar-cell' && (
                        <label className="block space-y-1">
                          <div className="flex justify-between font-mono text-[10px] text-slate-400 tabular-nums">
                            <span>Intensitas Matahari</span>
                            <span className="text-amber-300">{Number(part.props.sunlight ?? 85)}%</span>
                          </div>
                          <input
                            type="range"
                            min={0}
                            max={100}
                            value={Number(part.props.sunlight ?? 85)}
                            onChange={(e) =>
                              handleUpdateCompProp(part.id, 'sunlight', Number(e.target.value))
                            }
                            className="w-full accent-amber-400"
                          />
                        </label>
                      )}

                      {part.type === 'power-supply' && (
                        <label className="block space-y-1">
                          <div className="flex justify-between font-mono text-[10px] text-slate-400 tabular-nums">
                            <span>Tegangan Output DC</span>
                            <span className="text-cyan-300">
                              {Number(part.props.voltage ?? 5).toFixed(1)} V
                            </span>
                          </div>
                          <input
                            type="range"
                            min={0}
                            max={24}
                            step={0.5}
                            value={Number(part.props.voltage ?? 5)}
                            onChange={(e) =>
                              handleUpdateCompProp(part.id, 'voltage', Number(e.target.value))
                            }
                            className="w-full accent-cyan-500"
                          />
                        </label>
                      )}

                      {part.type === 'ic-555' && (
                        <label className="block space-y-1">
                          <div className="flex justify-between font-mono text-[10px] text-slate-400 tabular-nums">
                            <span>Frekuensi Clock 555</span>
                            <span className="text-emerald-300">
                              {Number(part.props.freqHz ?? 2).toFixed(1)} Hz
                            </span>
                          </div>
                          <input
                            type="range"
                            min={0.5}
                            max={10}
                            step={0.5}
                            value={Number(part.props.freqHz ?? 2)}
                            onChange={(e) =>
                              handleUpdateCompProp(part.id, 'freqHz', Number(e.target.value))
                            }
                            className="w-full accent-emerald-500"
                          />
                        </label>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : rightTab === 'code' ? (
            /* CODE EDITOR (CodeMirror 6 C++) + SERIAL MONITOR */
            <div className="flex-1 flex flex-col min-h-0">
              <div className="px-3 py-2 border-b border-slate-800 flex items-center justify-between gap-2 bg-[#0d1424]">
                <span className="font-mono text-[10.5px] text-slate-300 truncate">
                  sketch.ino · {primaryMcu ? CATALOG_MAP[primaryMcu.type]?.shortName : 'C++ Arduino/ESP32'}
                </span>
                <button
                  type="button"
                  onClick={() => setCode(generateStarterCodeFromWiring(components, wires))}
                  className="px-2 py-1 rounded bg-cyan-600/20 hover:bg-cyan-600/35 border border-cyan-500/40 text-cyan-200 font-mono text-[10px] font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap"
                  title="Buat starter kode C++ otomatis dari pin yang terhubung"
                >
                  <Sparkles className="w-3 h-3" />
                  <span>Auto-Code Wiring</span>
                </button>
              </div>

              <div className="flex-1 min-h-0 overflow-auto border-b border-slate-800 text-[12px]">
                <CodeMirror
                  value={code}
                  height="330px"
                  theme={vscodeDark}
                  extensions={[cpp()]}
                  onChange={(val) => setCode(val)}
                  basicSetup={{
                    lineNumbers: true,
                    highlightActiveLineGutter: true,
                    foldGutter: false,
                  }}
                />
              </div>

              {/* Serial Monitor */}
              <div className="h-[155px] flex flex-col bg-[#050811]">
                <div className="px-3 py-1.5 border-b border-slate-800 flex items-center justify-between">
                  <div className="flex items-center gap-1.5 font-mono text-[10.5px] text-emerald-400">
                    <Terminal className="w-3.5 h-3.5" />
                    <span>Serial Monitor</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSerialLogs([])}
                    className="font-mono text-[10px] text-slate-400 hover:text-slate-200 cursor-pointer"
                  >
                    Bersihkan
                  </button>
                </div>
                <div className="flex-1 overflow-y-auto p-2.5 font-mono text-[11px] space-y-0.5 tabular-nums">
                  {serialLogs.length === 0 ? (
                    <div className="text-slate-500">
                      {running
                        ? 'Menunggu output Serial.println()...'
                        : 'Tekan Start Simulation untuk melihat output Serial.'}
                    </div>
                  ) : (
                    serialLogs.map((entry, idx) => (
                      <div key={idx} className="text-slate-200 leading-snug">
                        <span className="text-slate-500 mr-2">
                          [{(entry.timeMs / 1000).toFixed(2)}s]
                        </span>
                        <span>{entry.text}</span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          ) : (
            /* AI CODING & CIRCUIT AGENT (Preview -> Apply Flow) */
            <div className="flex-1 flex flex-col min-h-0 p-3 space-y-3 overflow-y-auto text-xs">
              <div className="p-2.5 rounded-lg bg-[#0d1424] border border-slate-800 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 font-semibold text-slate-100">
                    <Wrench className="w-3.5 h-3.5 text-emerald-400" />
                    <span>AI Circuit &amp; Coding Agent</span>
                  </div>
                  <span className="font-mono text-[10px] text-emerald-400">Preview → Terapkan</span>
                </div>
                <p className="text-[11px] text-slate-400 leading-snug">
                  Minta AI memperbaiki error rangkaian saat ini atau merakit proyek ESP32/Arduino baru beserta kabel siku 90° dan kode C++ siap jalan.
                </p>

                {/* Quick action templates */}
                <div className="grid grid-cols-2 gap-1.5 pt-1">
                  {AGENT_QUICK_PROMPTS.map((qp) => (
                    <button
                      key={qp.label}
                      type="button"
                      disabled={agentLoading}
                      onClick={() => void handleRunAgent(qp.prompt)}
                      className="px-2 py-1.5 rounded-md bg-slate-900 hover:bg-slate-800 border border-slate-800 hover:border-emerald-500/50 text-[10.5px] font-medium text-slate-200 text-left cursor-pointer disabled:opacity-50 truncate"
                    >
                      {qp.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Prompt Input Form */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleRunAgent();
                }}
                className="space-y-2"
              >
                <textarea
                  rows={3}
                  value={agentPrompt}
                  onChange={(e) => setAgentPrompt(e.target.value)}
                  placeholder="Contoh: Perbaiki LED yang overcurrent, atau buatkan ESP32 dengan HC-SR04 + Servo..."
                  className="w-full p-2.5 rounded-lg bg-[#0d1424] border border-slate-800 focus:border-emerald-500 text-xs text-slate-100 placeholder:text-slate-500 resize-none focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={agentLoading || !agentPrompt.trim()}
                  className="w-full py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                >
                  {agentLoading ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Menganalisis &amp; Merancang Rangkaian...</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-3.5 h-3.5" />
                      <span>Buat Rencana Build / Fix</span>
                    </>
                  )}
                </button>
              </form>

              {/* Applied confirmation banner */}
              {agentLastAppliedNotice && (
                <div className="p-2.5 rounded-lg bg-emerald-950/60 border border-emerald-500/40 text-emerald-200 text-[11px] flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-400" />
                  <span>{agentLastAppliedNotice}</span>
                </div>
              )}

              {/* Error banner */}
              {agentError && (
                <div className="p-2.5 rounded-lg bg-rose-950/60 border border-rose-500/50 text-rose-200 text-[11px] flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
                  <span>{agentError}</span>
                </div>
              )}

              {/* Preview Proposal Card (User reviews BEFORE applying) */}
              {agentProposal && (
                <div className="p-3 rounded-lg bg-[#0d1424] border border-emerald-500/50 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-emerald-400">
                      Preview Rencana ·{' '}
                      {agentProposal.mode === 'fix'
                        ? 'Perbaikan Error'
                        : agentProposal.mode === 'modify'
                        ? 'Modifikasi'
                        : 'Build Baru'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setAgentProposal(null)}
                      className="text-slate-400 hover:text-slate-200 cursor-pointer"
                      title="Tutup Preview"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <p className="text-slate-100 font-medium leading-snug">
                    {agentProposal.summary}
                  </p>

                  {agentProposal.diagnosis.length > 0 && (
                    <ul className="space-y-1 text-[11px] text-slate-300 list-disc pl-4">
                      {agentProposal.diagnosis.map((item, idx) => (
                        <li key={idx} className="leading-snug">
                          {item}
                        </li>
                      ))}
                    </ul>
                  )}

                  {/* Stats & Solver Pre-Check */}
                  <div className="grid grid-cols-3 gap-2 p-2 rounded bg-slate-950 border border-slate-800 font-mono text-[10.5px] tabular-nums">
                    <div>
                      <div className="text-slate-500">Komponen</div>
                      <div className="text-slate-100 font-bold">{agentProposal.components.length}</div>
                    </div>
                    <div>
                      <div className="text-slate-500">Kabel 90°</div>
                      <div className="text-cyan-300 font-bold">{agentProposal.wires.length}</div>
                    </div>
                    <div>
                      <div className="text-slate-500">Pra-Cek</div>
                      <div
                        className={
                          proposalPreCheck?.checks.some((c) => c.level === 'error')
                            ? 'text-rose-400 font-bold'
                            : 'text-emerald-400 font-bold'
                        }
                      >
                        {proposalPreCheck?.checks.some((c) => c.level === 'error')
                          ? 'Ada Error'
                          : 'Valid'}
                      </div>
                    </div>
                  </div>

                  {/* Toggle C++ Code Preview */}
                  <div>
                    <button
                      type="button"
                      onClick={() => setAgentShowCodePreview((s) => !s)}
                      className="text-[11px] font-mono text-cyan-400 hover:underline cursor-pointer"
                    >
                      {agentShowCodePreview ? 'Sembunyikan Preview Kode C++' : 'Lihat Preview Kode C++'}
                    </button>
                    {agentShowCodePreview && (
                      <pre className="mt-1.5 p-2 rounded bg-slate-950 border border-slate-800 text-[10px] font-mono text-slate-300 overflow-x-auto max-h-40">
                        {agentProposal.code}
                      </pre>
                    )}
                  </div>

                  {/* Confirm / Cancel Buttons */}
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <button
                      type="button"
                      onClick={handleApplyAgentProposal}
                      className="py-2 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Terapkan Build/Fix</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setAgentProposal(null)}
                      className="py-2 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 font-semibold text-xs cursor-pointer"
                    >
                      Batal
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </aside>
      </div>
    </section>
  );
};
