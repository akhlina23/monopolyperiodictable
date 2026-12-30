import { CATALOG_MAP, CircuitWire, PlacedComponent } from './tinkeringCatalog';

export interface McuDriveState {
  pinMode: Record<string, 'INPUT' | 'OUTPUT' | 'INPUT_PULLUP'>;
  pinDigital: Record<string, 0 | 1>;
  pinPwm: Record<string, number>; // 0..255
  pinToneHz: Record<string, number>;
  servoAngles: Record<string, number>; // pinName -> degrees 0..180
  lcdLines: [string, string];
  lcdBacklight: boolean;
  neopixelColors: Record<string, string[]>; // pinName -> hex[]
}

export interface LedRuntimeState {
  on: boolean;
  brightness: number; // 0..1
  currentMa: number;
  overcurrent: boolean;
}

export interface RgbLedRuntimeState {
  r: number;
  g: number;
  b: number;
}

export interface MultimeterRuntimeState {
  valueText: string;
  unit: string;
  numericValue: number;
}

export interface CircuitCheckItem {
  id: string;
  level: 'ok' | 'warn' | 'error';
  message: string;
}

export interface CircuitSimulationSnapshot {
  running: boolean;
  simTimeMs: number;
  nodeVoltage: Record<string, number>; // pinKey -> voltage (V)
  ledStates: Record<string, LedRuntimeState>;
  rgbStates: Record<string, RgbLedRuntimeState>;
  motorRpm: Record<string, number>; // signed RPM
  bulbBrightness: Record<string, number>; // 0..1
  buzzerFreq: Record<string, number>; // Hz (0 = silent)
  servoAngle: Record<string, number>; // 0..180
  lcdText: Record<string, { line1: string; line2: string; backlight: boolean; powered: boolean }>;
  neopixelColors: Record<string, string[]>;
  sevenSegValues: Record<string, number[]>; // 8 segments
  multimeterReadings: Record<string, MultimeterRuntimeState>;
  oscilloscopeSamples: Record<string, number[]>; // compId -> last 48 voltage samples
  powerSupplyCurrentMa: Record<string, number>;
  mcuPowered: Record<string, boolean>;
  totalCurrentMa: number;
  checks: CircuitCheckItem[];
  // Inputs fed back to MCU runtime
  mcuPinInputVoltage: Record<string, Record<string, number>>; // mcuCompId -> pinName -> voltage
  sensorReadings: {
    dhtTemp: number;
    dhtHumidity: number;
    ultrasonicCm: number;
    pirMotion: boolean;
    ldrLux: number;
    gasPpm: number;
  };
}

export function createEmptyMcuDriveState(): McuDriveState {
  return {
    pinMode: {},
    pinDigital: {},
    pinPwm: {},
    pinToneHz: {},
    servoAngles: {},
    lcdLines: ['                ', '                '],
    lcdBacklight: true,
    neopixelColors: {},
  };
}

export function pinKey(compId: string, pinName: string): string {
  return `${compId}:${pinName}`;
}

export function resolveMcuPinName(compType: string, rawPin: string | number): string {
  const s = String(rawPin).trim().toUpperCase();
  if (compType === 'esp32-devkit-v1') {
    if (s.startsWith('D') || s === 'RX0' || s === 'TX0' || s === 'RX2' || s === 'TX2' || s === 'VP' || s === 'VN') {
      return s;
    }
    if (/^\d+$/.test(s)) {
      if (s === '16') return 'RX2';
      if (s === '17') return 'TX2';
      if (s === '36') return 'VP';
      if (s === '39') return 'VN';
      return `D${s}`;
    }
    return s;
  }
  if (compType === 'arduino-uno' || compType === 'arduino-nano') {
    if (s.startsWith('A') && /^\d$/.test(s.slice(1))) return s;
    if (/^\d+$/.test(s)) {
      const n = Number(s);
      if (n >= 14 && n <= 19) return `A${n - 14}`;
      return String(n);
    }
    if (s.startsWith('D') && /^\d+$/.test(s.slice(1))) return s.slice(1);
    return s;
  }
  if (compType === 'microbit') {
    if (/^\d+$/.test(s)) return `P${s}`;
    return s;
  }
  if (compType === 'attiny85') {
    if (/^\d+$/.test(s)) return `PB${s}`;
    return s;
  }
  return s;
}

class UnionFind {
  private parent = new Map<string, string>();

  find(x: string): string {
    if (!this.parent.has(x)) {
      this.parent.set(x, x);
      return x;
    }
    let root = x;
    while (this.parent.get(root) !== root) {
      root = this.parent.get(root)!;
    }
    let curr = x;
    while (curr !== root) {
      const next = this.parent.get(curr)!;
      this.parent.set(curr, root);
      curr = next;
    }
    return root;
  }

  union(a: string, b: string) {
    const ra = this.find(a);
    const rb = this.find(b);
    if (ra !== rb) this.parent.set(ra, rb);
  }
}

export function getBreadboardGroupId(pinName: string): string | null {
  if (pinName.startsWith('tp_')) return 'rail_tp';
  if (pinName.startsWith('tn_')) return 'rail_tn';
  if (pinName.startsWith('bp_')) return 'rail_bp';
  if (pinName.startsWith('bn_')) return 'rail_bn';
  const m = pinName.match(/^([a-j])(\d+)$/);
  if (m) {
    const row = m[1];
    const col = m[2];
    const half = row <= 'e' ? 'top' : 'bot';
    return `${half}_${col}`;
  }
  return null;
}

function parseResistanceOhms(val: unknown): number {
  if (typeof val === 'number' && Number.isFinite(val)) return Math.max(0.1, val);
  const s = String(val ?? '220').trim().toLowerCase();
  if (s.endsWith('k')) return Math.max(0.1, parseFloat(s) * 1000 || 1000);
  if (s.endsWith('m')) return Math.max(0.1, parseFloat(s) * 1_000_000 || 1_000_000);
  return Math.max(0.1, parseFloat(s) || 220);
}

function getLedVf(color: string): number {
  switch (color) {
    case 'blue':
    case 'cyan':
    case 'white':
      return 2.55;
    case 'green':
      return 2.1;
    default:
      return 1.9;
  }
}

export function solveTinkeringCircuit(
  components: PlacedComponent[],
  wires: CircuitWire[],
  mcuStates: Record<string, McuDriveState>,
  simTimeMs: number,
  running: boolean,
  prevOscBuffers: Record<string, number[]> = {}
): CircuitSimulationSnapshot {
  const uf = new UnionFind();
  const compById = new Map<string, PlacedComponent>(components.map((c) => [c.id, c]));

  // 1. Register all pins + breadboard internal metal strips
  for (const comp of components) {
    const def = CATALOG_MAP[comp.type];
    if (!def) continue;
    for (const p of def.pins) {
      uf.find(pinKey(comp.id, p.name));
    }

    if (comp.type === 'breadboard-small' || comp.type === 'breadboard-mini') {
      const groupFirst = new Map<string, string>();
      for (const p of def.pins) {
        const gid = getBreadboardGroupId(p.name);
        if (!gid) continue;
        const pk = pinKey(comp.id, p.name);
        if (groupFirst.has(gid)) {
          uf.union(groupFirst.get(gid)!, pk);
        } else {
          groupFirst.set(gid, pk);
        }
      }
    }

    // MCU internal shared GND pins
    if (comp.type === 'esp32-devkit-v1') {
      uf.union(pinKey(comp.id, 'GND.1'), pinKey(comp.id, 'GND.2'));
    } else if (comp.type === 'arduino-uno') {
      uf.union(pinKey(comp.id, 'GND.1'), pinKey(comp.id, 'GND.2'));
      uf.union(pinKey(comp.id, 'GND.1'), pinKey(comp.id, 'GND.3'));
    } else if (comp.type === 'arduino-nano') {
      uf.union(pinKey(comp.id, 'GND.1'), pinKey(comp.id, 'GND.2'));
    }

    // Pushbutton internal wiring: 1.l-1.r always connected, 2.l-2.r always connected; when pressed all 4 connected
    if (comp.type === 'pushbutton') {
      uf.union(pinKey(comp.id, '1.l'), pinKey(comp.id, '1.r'));
      uf.union(pinKey(comp.id, '2.l'), pinKey(comp.id, '2.r'));
      if (Boolean(comp.props.pressed)) {
        uf.union(pinKey(comp.id, '1.l'), pinKey(comp.id, '2.l'));
      }
    }

    // Slide switch: value=0 -> 1&2 connected; value=1 -> 2&3 connected
    if (comp.type === 'slide-switch') {
      const val = Number(comp.props.value ?? 1);
      if (val === 0) {
        uf.union(pinKey(comp.id, '1'), pinKey(comp.id, '2'));
      } else {
        uf.union(pinKey(comp.id, '2'), pinKey(comp.id, '3'));
      }
    }

    // DIP Switch 8: bits 0..3 connect 1a-1b .. 4a-4b
    if (comp.type === 'dip-switch-8') {
      const mask = Number(comp.props.mask ?? 0);
      for (let i = 0; i < 4; i++) {
        if ((mask & (1 << i)) !== 0) {
          uf.union(pinKey(comp.id, `${i + 1}a`), pinKey(comp.id, `${i + 1}b`));
        }
      }
    }
  }

  // 2. Apply user wires
  for (const w of wires) {
    if (!compById.has(w.fromCompId) || !compById.has(w.toCompId)) continue;
    uf.union(pinKey(w.fromCompId, w.fromPin), pinKey(w.toCompId, w.toPin));
  }

  // Track net voltages (root -> voltage)
  const netVoltage = new Map<string, number>();
  const netIsGnd = new Set<string>();
  const netIsPower = new Set<string>();
  const checks: CircuitCheckItem[] = [];
  const mcuPowered: Record<string, boolean> = {};

  const setNetV = (pk: string, v: number, isGnd = false, isPower = false) => {
    const r = uf.find(pk);
    if (isGnd) netIsGnd.add(r);
    if (isPower) netIsPower.add(r);
    if (!netVoltage.has(r) || Math.abs(v) > Math.abs(netVoltage.get(r)!)) {
      netVoltage.set(r, v);
    }
  };

  // 3. Apply primary voltage sources (when running!)
  if (running) {
    for (const comp of components) {
      if (comp.type === 'battery-9v' || comp.type === 'battery-aa-pack' || comp.type === 'battery-coin-3v' || comp.type === 'potato-battery') {
        const v = Number(comp.props.voltage ?? 9);
        setNetV(pinKey(comp.id, '-'), 0, true, false);
        setNetV(pinKey(comp.id, '+'), v, false, true);
      } else if (comp.type === 'solar-cell') {
        const sun = Math.max(0, Math.min(100, Number(comp.props.sunlight ?? 85)));
        setNetV(pinKey(comp.id, '-'), 0, true, false);
        setNetV(pinKey(comp.id, '+'), Number(((sun / 100) * 5.2).toFixed(2)), false, true);
      } else if (comp.type === 'power-supply') {
        const enabled = comp.props.enabled !== false;
        const v = enabled ? Number(comp.props.voltage ?? 5) : 0;
        setNetV(pinKey(comp.id, '-'), 0, true, false);
        setNetV(pinKey(comp.id, '+'), v, false, enabled && v > 0.1);
      } else if (CATALOG_MAP[comp.type]?.isMicrocontroller) {
        // USB-powered microcontroller during simulation
        mcuPowered[comp.id] = true;
        const logicV = CATALOG_MAP[comp.type]?.logicVoltage ?? 5;
        if (comp.type === 'esp32-devkit-v1') {
          setNetV(pinKey(comp.id, 'GND.1'), 0, true, false);
          setNetV(pinKey(comp.id, '3V3'), 3.3, false, true);
          setNetV(pinKey(comp.id, 'VIN'), 5.0, false, true);
        } else if (comp.type === 'arduino-uno' || comp.type === 'arduino-nano') {
          setNetV(pinKey(comp.id, 'GND.1'), 0, true, false);
          setNetV(pinKey(comp.id, '5V'), 5.0, false, true);
          setNetV(pinKey(comp.id, '3.3V'), 3.3, false, true);
          setNetV(pinKey(comp.id, 'VIN'), 5.0, false, true);
        } else if (comp.type === 'microbit') {
          setNetV(pinKey(comp.id, 'GND'), 0, true, false);
          setNetV(pinKey(comp.id, '3V'), 3.3, false, true);
        } else if (comp.type === 'attiny85') {
          setNetV(pinKey(comp.id, 'GND'), 0, true, false);
          setNetV(pinKey(comp.id, 'VCC'), 5.0, false, true);
        }

        // Drive active GPIO outputs & INPUT_PULLUP weak highs
        const drive = mcuStates[comp.id];
        if (drive) {
          for (const [pName, mode] of Object.entries(drive.pinMode)) {
            const pk = pinKey(comp.id, pName);
            if (mode === 'OUTPUT') {
              if (drive.pinPwm[pName] !== undefined) {
                const v = (Math.max(0, Math.min(255, drive.pinPwm[pName])) / 255) * logicV;
                setNetV(pk, v, v < 0.05, false);
              } else if (drive.pinToneHz[pName] && drive.pinToneHz[pName] > 0) {
                setNetV(pk, logicV * 0.5, false, false);
              } else {
                const hi = drive.pinDigital[pName] === 1;
                setNetV(pk, hi ? logicV : 0, !hi, false);
              }
            }
          }
          // Also apply any pinDigital / pinPwm written even without explicit pinMode
          for (const [pName, val] of Object.entries(drive.pinDigital)) {
            if (drive.pinMode[pName] !== 'OUTPUT') {
              setNetV(pinKey(comp.id, pName), val ? logicV : 0, !val, false);
            }
          }
          for (const [pName, pwm] of Object.entries(drive.pinPwm)) {
            if (drive.pinMode[pName] !== 'OUTPUT') {
              setNetV(pinKey(comp.id, pName), (Math.max(0, Math.min(255, pwm)) / 255) * logicV, false, false);
            }
          }
        }
      }
    }

    // Check for direct power-to-ground short circuit!
    for (const r of netIsPower) {
      if (netIsGnd.has(r)) {
        checks.push({
          id: `short_${r}`,
          level: 'error',
          message: 'Korsleting terdeteksi! Jalur VCC terhubung langsung ke GND tanpa beban.',
        });
      }
    }

    // 4. Evaluate active analog/sensor/IC sources (2 relaxation passes so chains like 555 -> 74HC08 -> Resistor -> LED settle!)
    for (let pass = 0; pass < 3; pass++) {
      // Passive resistor propagation & series tracking
      for (const comp of components) {
        if (comp.type === 'potentiometer') {
          const vcc = netVoltage.get(uf.find(pinKey(comp.id, 'VCC')));
          const gnd = netVoltage.get(uf.find(pinKey(comp.id, 'GND')));
          if (vcc !== undefined && gnd !== undefined) {
            const frac = Math.max(0, Math.min(1, Number(comp.props.value ?? 50) / 100));
            const sigV = gnd + (vcc - gnd) * frac;
            netVoltage.set(uf.find(pinKey(comp.id, 'SIG')), sigV);
          }
        } else if (comp.type === 'photoresistor') {
          const vcc = netVoltage.get(uf.find(pinKey(comp.id, 'VCC')));
          const gnd = netVoltage.get(uf.find(pinKey(comp.id, 'GND')));
          if (vcc !== undefined && gnd !== undefined) {
            const lux = Math.max(0, Math.min(1000, Number(comp.props.lux ?? 420)));
            const frac = lux / 1000;
            netVoltage.set(uf.find(pinKey(comp.id, 'AO')), gnd + (vcc - gnd) * frac);
            netVoltage.set(uf.find(pinKey(comp.id, 'DO')), lux > 300 ? vcc : gnd);
          }
        } else if (comp.type === 'gas-sensor') {
          const vcc = netVoltage.get(uf.find(pinKey(comp.id, 'VCC')));
          const gnd = netVoltage.get(uf.find(pinKey(comp.id, 'GND')));
          if (vcc !== undefined && gnd !== undefined) {
            const ppm = Math.max(0, Math.min(1000, Number(comp.props.gasPpm ?? 180)));
            netVoltage.set(uf.find(pinKey(comp.id, 'AOUT')), gnd + (vcc - gnd) * (ppm / 1000));
            netVoltage.set(uf.find(pinKey(comp.id, 'DOUT')), ppm > 400 ? vcc : gnd);
          }
        } else if (comp.type === 'ntc-temp') {
          const vcc = netVoltage.get(uf.find(pinKey(comp.id, 'VCC')));
          const gnd = netVoltage.get(uf.find(pinKey(comp.id, 'GND')));
          if (vcc !== undefined && gnd !== undefined) {
            const temp = Math.max(-10, Math.min(80, Number(comp.props.temperature ?? 25)));
            const frac = (temp + 10) / 90;
            netVoltage.set(uf.find(pinKey(comp.id, 'OUT')), gnd + (vcc - gnd) * frac);
          }
        } else if (comp.type === 'pir-sensor') {
          const vcc = netVoltage.get(uf.find(pinKey(comp.id, 'VCC')));
          const gnd = netVoltage.get(uf.find(pinKey(comp.id, 'GND')));
          if (vcc !== undefined && gnd !== undefined) {
            netVoltage.set(uf.find(pinKey(comp.id, 'OUT')), Boolean(comp.props.motion) ? vcc : gnd);
          }
        } else if (comp.type === 'ic-555') {
          const vcc = netVoltage.get(uf.find(pinKey(comp.id, 'VCC')));
          const gnd = netVoltage.get(uf.find(pinKey(comp.id, 'GND')));
          if (vcc !== undefined && gnd !== undefined && vcc - gnd >= 2.5) {
            const freq = Math.max(0.2, Math.min(20, Number(comp.props.freqHz ?? 2.0)));
            const periodMs = 1000 / freq;
            const high = (simTimeMs % periodMs) < periodMs * 0.5;
            netVoltage.set(uf.find(pinKey(comp.id, 'OUT')), high ? vcc : gnd);
          }
        } else if (
          comp.type === 'ic-74hc08' ||
          comp.type === 'ic-74hc32' ||
          comp.type === 'ic-74hc04' ||
          comp.type === 'ic-74hc00'
        ) {
          const vcc = netVoltage.get(uf.find(pinKey(comp.id, 'VCC')));
          const gnd = netVoltage.get(uf.find(pinKey(comp.id, 'GND')));
          if (vcc !== undefined && gnd !== undefined && vcc - gnd >= 2.0) {
            const thresh = gnd + (vcc - gnd) * 0.5;
            const isHi = (p: string) => (netVoltage.get(uf.find(pinKey(comp.id, p))) ?? gnd) > thresh;
            if (comp.type === 'ic-74hc04') {
              netVoltage.set(uf.find(pinKey(comp.id, '1Y')), !isHi('1A') ? vcc : gnd);
              netVoltage.set(uf.find(pinKey(comp.id, '2Y')), !isHi('2A') ? vcc : gnd);
            } else {
              const evalGate = (a: boolean, b: boolean) => {
                if (comp.type === 'ic-74hc08') return a && b;
                if (comp.type === 'ic-74hc32') return a || b;
                return !(a && b); // 74HC00 NAND
              };
              netVoltage.set(uf.find(pinKey(comp.id, '1Y')), evalGate(isHi('1A'), isHi('1B')) ? vcc : gnd);
              netVoltage.set(uf.find(pinKey(comp.id, '2Y')), evalGate(isHi('2A'), isHi('2B')) ? vcc : gnd);
            }
          }
        } else if (comp.type === 'npn-transistor') {
          const vB = netVoltage.get(uf.find(pinKey(comp.id, 'B'))) ?? 0;
          const vE = netVoltage.get(uf.find(pinKey(comp.id, 'E')));
          const vC = netVoltage.get(uf.find(pinKey(comp.id, 'C')));
          if (vE !== undefined && vB - vE >= 0.7) {
            if (vC === undefined) {
              netVoltage.set(uf.find(pinKey(comp.id, 'C')), vE + 0.2);
            }
          }
        } else if (comp.type === 'diode') {
          const vA = netVoltage.get(uf.find(pinKey(comp.id, 'A')));
          const vK = netVoltage.get(uf.find(pinKey(comp.id, 'K')));
          if (vA !== undefined && vK === undefined && vA > 0.7) {
            netVoltage.set(uf.find(pinKey(comp.id, 'K')), Math.max(0, vA - 0.7));
          }
        }
      }
    }
  }

  // Helper: trace through series resistors from a net root to find source voltage & series resistance!
  const resistorNeighbors = new Map<string, Array<{ toRoot: string; ohms: number }>>();
  for (const comp of components) {
    if (comp.type === 'resistor') {
      const r1 = uf.find(pinKey(comp.id, '1'));
      const r2 = uf.find(pinKey(comp.id, '2'));
      const ohms = parseResistanceOhms(comp.props.value);
      if (!resistorNeighbors.has(r1)) resistorNeighbors.set(r1, []);
      if (!resistorNeighbors.has(r2)) resistorNeighbors.set(r2, []);
      resistorNeighbors.get(r1)!.push({ toRoot: r2, ohms });
      resistorNeighbors.get(r2)!.push({ toRoot: r1, ohms });
    }
  }

  const resolveEffectiveNode = (
    startPinKey: string
  ): { voltage: number | undefined; seriesOhms: number } => {
    const startRoot = uf.find(startPinKey);
    if (netVoltage.has(startRoot)) {
      return { voltage: netVoltage.get(startRoot), seriesOhms: 0 };
    }
    // BFS through series resistors (up to 4 hops)
    const queue: Array<{ root: string; ohms: number }> = [{ root: startRoot, ohms: 0 }];
    const visited = new Set<string>([startRoot]);
    let best: { voltage: number; seriesOhms: number } | null = null;
    while (queue.length > 0) {
      const cur = queue.shift()!;
      const edges = resistorNeighbors.get(cur.root) ?? [];
      for (const e of edges) {
        if (visited.has(e.toRoot)) continue;
        visited.add(e.toRoot);
        const totalOhms = cur.ohms + e.ohms;
        if (netVoltage.has(e.toRoot)) {
          const v = netVoltage.get(e.toRoot)!;
          if (!best || totalOhms < best.seriesOhms) {
            best = { voltage: v, seriesOhms: totalOhms };
          }
        } else if (totalOhms < 2_000_000) {
          queue.push({ root: e.toRoot, ohms: totalOhms });
        }
      }
    }
    return best ? { voltage: best.voltage, seriesOhms: best.seriesOhms } : { voltage: undefined, seriesOhms: 0 };
  };

  // Note: Do NOT collapse passive resistor nets into netVoltage before evaluating LEDs/loads,
  // so resolveEffectiveNode accurately accumulates series resistance (ohms) for Ohm's law & overcurrent checks.

  // 5. Evaluate all Output Components & Instruments
  const ledStates: Record<string, LedRuntimeState> = {};
  const rgbStates: Record<string, RgbLedRuntimeState> = {};
  const motorRpm: Record<string, number> = {};
  const bulbBrightness: Record<string, number> = {};
  const buzzerFreq: Record<string, number> = {};
  const servoAngle: Record<string, number> = {};
  const lcdText: Record<string, { line1: string; line2: string; backlight: boolean; powered: boolean }> = {};
  const neopixelColors: Record<string, string[]> = {};
  const sevenSegValues: Record<string, number[]> = {};
  const multimeterReadings: Record<string, MultimeterRuntimeState> = {};
  const oscilloscopeSamples: Record<string, number[]> = {};
  const powerSupplyCurrentMa: Record<string, number> = {};

  let totalCurrentMa = 0;

  // Base MCU operating current
  for (const comp of components) {
    if (mcuPowered[comp.id]) {
      totalCurrentMa += comp.type === 'esp32-devkit-v1' ? 80 : 35;
    }
  }

  // Gather active MCU drive objects (first powered MCU drives LCD/NeoPixel/Servo if wired)
  const findConnectedMcuDrive = (targetCompId: string, targetPin: string): { mcuId: string; mcuPin: string; drive: McuDriveState } | null => {
    const targetRoot = uf.find(pinKey(targetCompId, targetPin));
    for (const c of components) {
      if (!CATALOG_MAP[c.type]?.isMicrocontroller) continue;
      const drive = mcuStates[c.id];
      if (!drive) continue;
      const def = CATALOG_MAP[c.type];
      for (const p of def.pins) {
        if (uf.find(pinKey(c.id, p.name)) === targetRoot) {
          return { mcuId: c.id, mcuPin: p.name, drive };
        }
      }
    }
    return null;
  };

  for (const comp of components) {
    if (comp.type === 'led') {
      if (!running) {
        ledStates[comp.id] = { on: false, brightness: 0, currentMa: 0, overcurrent: false };
      } else {
        const aNode = resolveEffectiveNode(pinKey(comp.id, 'A'));
        const cNode = resolveEffectiveNode(pinKey(comp.id, 'C'));
        if (aNode.voltage !== undefined && cNode.voltage !== undefined) {
          const dv = aNode.voltage - cNode.voltage;
          const vf = getLedVf(String(comp.props.color ?? 'red'));
          const totalR = aNode.seriesOhms + cNode.seriesOhms;
          if (dv > vf * 0.55) {
            const effectiveR = Math.max(18, totalR);
            const currentMa = ((Math.max(0.15, dv - vf * 0.72)) / effectiveR) * 1000;
            const brightness = Math.max(0.12, Math.min(1, currentMa / 12));
            const overcurrent = totalR < 35 && dv >= 3.2 && currentMa > 32;
            ledStates[comp.id] = {
              on: true,
              brightness,
              currentMa: Number(currentMa.toFixed(1)),
              overcurrent,
            };
            totalCurrentMa += Math.min(60, currentMa);
            if (overcurrent) {
              checks.push({
                id: `led_oc_${comp.id}`,
                level: 'warn',
                message: `${comp.label} menerima arus berlebih (${currentMa.toFixed(0)} mA) — tambahkan resistor seri 220Ω.`,
              });
            }
          } else {
            ledStates[comp.id] = { on: false, brightness: 0, currentMa: 0, overcurrent: false };
          }
        } else {
          ledStates[comp.id] = { on: false, brightness: 0, currentMa: 0, overcurrent: false };
        }
      }
    } else if (comp.type === 'rgb-led') {
      if (!running) {
        rgbStates[comp.id] = { r: 0, g: 0, b: 0 };
      } else {
        const com = resolveEffectiveNode(pinKey(comp.id, 'COM')).voltage ?? 0;
        const rV = (resolveEffectiveNode(pinKey(comp.id, 'R')).voltage ?? com) - com;
        const gV = (resolveEffectiveNode(pinKey(comp.id, 'G')).voltage ?? com) - com;
        const bV = (resolveEffectiveNode(pinKey(comp.id, 'B')).voltage ?? com) - com;
        rgbStates[comp.id] = {
          r: Math.max(0, Math.min(1, rV / 3.3)),
          g: Math.max(0, Math.min(1, gV / 3.3)),
          b: Math.max(0, Math.min(1, bV / 3.3)),
        };
        if (rV > 1 || gV > 1 || bV > 1) totalCurrentMa += 18;
      }
    } else if (comp.type === 'dc-motor') {
      if (!running) {
        motorRpm[comp.id] = 0;
      } else {
        const t1 = resolveEffectiveNode(pinKey(comp.id, 'T1'));
        const t2 = resolveEffectiveNode(pinKey(comp.id, 'T2'));
        if (t1.voltage !== undefined && t2.voltage !== undefined) {
          const dv = t2.voltage - t1.voltage;
          const rSeries = t1.seriesOhms + t2.seriesOhms;
          const atten = 20 / (20 + rSeries);
          const rpm = Math.abs(dv) > 0.6 ? Math.round(dv * 185 * atten) : 0;
          motorRpm[comp.id] = rpm;
          if (Math.abs(rpm) > 5) totalCurrentMa += Math.min(250, Math.abs(dv) * 24 * atten);
        } else {
          motorRpm[comp.id] = 0;
        }
      }
    } else if (comp.type === 'light-bulb') {
      if (!running) {
        bulbBrightness[comp.id] = 0;
      } else {
        const n1 = resolveEffectiveNode(pinKey(comp.id, '1'));
        const n2 = resolveEffectiveNode(pinKey(comp.id, '2'));
        if (n1.voltage !== undefined && n2.voltage !== undefined) {
          const dv = Math.abs(n1.voltage - n2.voltage);
          const atten = 48 / (48 + n1.seriesOhms + n2.seriesOhms);
          const br = Math.max(0, Math.min(1, (dv * atten) / 8.0));
          bulbBrightness[comp.id] = br;
          if (br > 0.05) totalCurrentMa += br * 120;
        } else {
          bulbBrightness[comp.id] = 0;
        }
      }
    } else if (comp.type === 'buzzer') {
      if (!running) {
        buzzerFreq[comp.id] = 0;
      } else {
        const conn = findConnectedMcuDrive(comp.id, '2');
        const p1 = resolveEffectiveNode(pinKey(comp.id, '1')).voltage;
        const p2 = resolveEffectiveNode(pinKey(comp.id, '2')).voltage;
        const toneHz = conn ? conn.drive.pinToneHz[conn.mcuPin] ?? 0 : 0;
        if (toneHz > 0 && p1 !== undefined) {
          buzzerFreq[comp.id] = toneHz;
          totalCurrentMa += 15;
        } else if (p1 !== undefined && p2 !== undefined && Math.abs(p2 - p1) >= 2.0) {
          buzzerFreq[comp.id] = 880;
          totalCurrentMa += 12;
        } else {
          buzzerFreq[comp.id] = 0;
        }
      }
    } else if (comp.type === 'servo') {
      const baseAngle = Number(comp.props.angle ?? 90);
      if (!running) {
        servoAngle[comp.id] = baseAngle;
      } else {
        const vp = resolveEffectiveNode(pinKey(comp.id, 'V+')).voltage;
        const gnd = resolveEffectiveNode(pinKey(comp.id, 'GND')).voltage;
        const conn = findConnectedMcuDrive(comp.id, 'PWM');
        if (vp !== undefined && gnd !== undefined && vp - gnd >= 2.8) {
          if (conn && conn.drive.servoAngles[conn.mcuPin] !== undefined) {
            servoAngle[comp.id] = conn.drive.servoAngles[conn.mcuPin];
          } else if (conn && conn.drive.pinPwm[conn.mcuPin] !== undefined) {
            servoAngle[comp.id] = Math.round((conn.drive.pinPwm[conn.mcuPin] / 255) * 180);
          } else {
            servoAngle[comp.id] = baseAngle;
          }
          totalCurrentMa += 45;
        } else {
          servoAngle[comp.id] = baseAngle;
        }
      }
    } else if (comp.type === 'lcd1602') {
      if (!running) {
        lcdText[comp.id] = { line1: '', line2: '', backlight: false, powered: false };
      } else {
        const vcc = resolveEffectiveNode(pinKey(comp.id, 'VCC')).voltage;
        const gnd = resolveEffectiveNode(pinKey(comp.id, 'GND')).voltage;
        const powered = vcc !== undefined && gnd !== undefined && vcc - gnd >= 2.8;
        const connSda = findConnectedMcuDrive(comp.id, 'SDA');
        if (powered && connSda) {
          lcdText[comp.id] = {
            line1: connSda.drive.lcdLines[0],
            line2: connSda.drive.lcdLines[1],
            backlight: connSda.drive.lcdBacklight,
            powered: true,
          };
          totalCurrentMa += 22;
        } else {
          lcdText[comp.id] = {
            line1: powered ? 'LCD1602 READY   ' : '',
            line2: powered ? 'Waiting I2C...  ' : '',
            backlight: powered,
            powered,
          };
        }
      }
    } else if (comp.type === 'neopixel-ring') {
      const count = Number(comp.props.pixels ?? 12);
      if (!running) {
        neopixelColors[comp.id] = Array(count).fill('#1e293b');
      } else {
        const vcc = resolveEffectiveNode(pinKey(comp.id, 'VCC')).voltage;
        const gnd = resolveEffectiveNode(pinKey(comp.id, 'GND')).voltage;
        const conn = findConnectedMcuDrive(comp.id, 'DIN');
        if (vcc !== undefined && gnd !== undefined && vcc - gnd >= 2.8 && conn) {
          const cols = conn.drive.neopixelColors[conn.mcuPin];
          neopixelColors[comp.id] = cols && cols.length ? cols.slice(0, count) : Array(count).fill('#1e293b');
          totalCurrentMa += 65;
        } else {
          neopixelColors[comp.id] = Array(count).fill('#1e293b');
        }
      }
    } else if (comp.type === '7segment') {
      const segOrder = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'DP'];
      if (!running) {
        sevenSegValues[comp.id] = Array(8).fill(0);
      } else {
        const com = resolveEffectiveNode(pinKey(comp.id, 'COM.1')).voltage ?? resolveEffectiveNode(pinKey(comp.id, 'COM.2')).voltage ?? 0;
        sevenSegValues[comp.id] = segOrder.map((seg) => {
          const v = resolveEffectiveNode(pinKey(comp.id, seg)).voltage;
          return v !== undefined && Math.abs(v - com) >= 1.8 ? 1 : 0;
        });
      }
    } else if (comp.type === 'multimeter') {
      const mode = String(comp.props.mode ?? 'V');
      if (!running) {
        multimeterReadings[comp.id] = { valueText: '0.00', unit: mode === 'mA' ? 'mA' : mode === 'Ω' ? 'Ω' : 'V', numericValue: 0 };
      } else {
        const vRed = resolveEffectiveNode(pinKey(comp.id, 'V'));
        const vBlk = resolveEffectiveNode(pinKey(comp.id, 'COM'));
        if (mode === 'V') {
          const dv = vRed.voltage !== undefined && vBlk.voltage !== undefined ? vRed.voltage - vBlk.voltage : 0;
          multimeterReadings[comp.id] = {
            valueText: dv.toFixed(2),
            unit: 'V',
            numericValue: dv,
          };
        } else if (mode === 'mA') {
          const dv = vRed.voltage !== undefined && vBlk.voltage !== undefined ? vRed.voltage - vBlk.voltage : 0;
          const r = Math.max(220, vRed.seriesOhms + vBlk.seriesOhms);
          const ma = (dv / r) * 1000;
          multimeterReadings[comp.id] = {
            valueText: ma.toFixed(1),
            unit: 'mA',
            numericValue: ma,
          };
        } else {
          // Resistance estimate between probes
          const r = vRed.seriesOhms + vBlk.seriesOhms;
          multimeterReadings[comp.id] = {
            valueText: r > 0 ? r.toFixed(0) : 'OL',
            unit: 'Ω',
            numericValue: r,
          };
        }
      }
    } else if (comp.type === 'oscilloscope') {
      const prev = prevOscBuffers[comp.id] ?? Array(44).fill(0);
      if (!running) {
        oscilloscopeSamples[comp.id] = prev;
      } else {
        const ch1 = resolveEffectiveNode(pinKey(comp.id, 'CH1')).voltage ?? 0;
        const gnd = resolveEffectiveNode(pinKey(comp.id, 'GND')).voltage ?? 0;
        const sample = ch1 - gnd;
        oscilloscopeSamples[comp.id] = [...prev.slice(1), Number(sample.toFixed(2))];
      }
    }
  }

  for (const comp of components) {
    if (comp.type === 'power-supply') {
      powerSupplyCurrentMa[comp.id] = running && comp.props.enabled !== false ? Number(totalCurrentMa.toFixed(1)) : 0;
    }
  }

  // 6. Collect MCU pin input voltages (including INPUT_PULLUP behavior!) & Sensor values
  const mcuPinInputVoltage: Record<string, Record<string, number>> = {};
  for (const comp of components) {
    if (!CATALOG_MAP[comp.type]?.isMicrocontroller) continue;
    const def = CATALOG_MAP[comp.type];
    const logicV = def.logicVoltage ?? 5;
    const drive = mcuStates[comp.id];
    const map: Record<string, number> = {};
    for (const p of def.pins) {
      const root = uf.find(pinKey(comp.id, p.name));
      const v = netVoltage.get(root);
      if (v !== undefined) {
        map[p.name] = v;
      } else if (drive?.pinMode[p.name] === 'INPUT_PULLUP') {
        map[p.name] = logicV;
      } else {
        map[p.name] = 0;
      }
    }
    mcuPinInputVoltage[comp.id] = map;
  }

  const dhtComp = components.find((c) => c.type === 'dht22');
  const sonarComp = components.find((c) => c.type === 'hc-sr04');
  const pirComp = components.find((c) => c.type === 'pir-sensor');
  const ldrComp = components.find((c) => c.type === 'photoresistor');
  const gasComp = components.find((c) => c.type === 'gas-sensor');

  const sensorReadings = {
    dhtTemp: Number(dhtComp?.props.temperature ?? 26.5),
    dhtHumidity: Number(dhtComp?.props.humidity ?? 58),
    ultrasonicCm: Number(sonarComp?.props.distanceCm ?? 45),
    pirMotion: Boolean(pirComp?.props.motion ?? false),
    ldrLux: Number(ldrComp?.props.lux ?? 420),
    gasPpm: Number(gasComp?.props.gasPpm ?? 180),
  };

  // Expose flattened nodeVoltage by pinKey for UI tooltips
  const flatNodeVoltage: Record<string, number> = {};
  for (const comp of components) {
    const def = CATALOG_MAP[comp.type];
    if (!def) continue;
    for (const p of def.pins) {
      const pk = pinKey(comp.id, p.name);
      const v = resolveEffectiveNode(pk).voltage;
      if (v !== undefined) flatNodeVoltage[pk] = Number(v.toFixed(2));
    }
  }

  if (checks.length === 0) {
    checks.push({
      id: 'all_clear',
      level: 'ok',
      message: running
        ? 'Semua jalur rangkaian aman (tidak ada korsleting atau beban berlebih).'
        : 'Rangkaian siap disimulasikan. Tekan Start Simulation untuk memulai.',
    });
  }

  return {
    running,
    simTimeMs,
    nodeVoltage: flatNodeVoltage,
    ledStates,
    rgbStates,
    motorRpm,
    bulbBrightness,
    buzzerFreq,
    servoAngle,
    lcdText,
    neopixelColors,
    sevenSegValues,
    multimeterReadings,
    oscilloscopeSamples,
    powerSupplyCurrentMa,
    mcuPowered,
    totalCurrentMa: Number(totalCurrentMa.toFixed(1)),
    checks,
    mcuPinInputVoltage,
    sensorReadings,
  };
}
