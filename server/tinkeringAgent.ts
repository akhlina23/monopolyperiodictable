import { GoogleGenAI } from '@google/genai';
import {
  autoRouteCircuitWires,
  CATALOG_MAP,
  CircuitWire,
  COMPONENT_CATALOG,
  PlacedComponent,
  WIRE_COLORS,
} from '../src/components/electric-lab/tinkeringCatalog';

export interface TinkeringAgentRequest {
  prompt: string;
  components: PlacedComponent[];
  wires: CircuitWire[];
  code: string;
  checks?: Array<{ id: string; level: string; message: string }>;
  serialLogs?: Array<{ timeMs: number; text: string }>;
}

export interface TinkeringAgentProposal {
  summary: string;
  mode: 'fix' | 'build' | 'modify';
  diagnosis: string[];
  components: PlacedComponent[];
  wires: CircuitWire[];
  code: string;
  droppedWiresCount?: number;
}

export class TinkeringAgentError extends Error {
  status: number;
  code: string;

  constructor(message: string, status = 500, code = 'TINKERING_AGENT_ERROR') {
    super(message);
    this.name = 'TinkeringAgentError';
    this.status = status;
    this.code = code;
  }
}

const VALID_WIRE_HEXES = new Set(WIRE_COLORS.map((w) => w.hex.toLowerCase()));

/**
 * Compact catalog manifest embedded into system_instruction so Gemini outputs exact component types & valid pin names.
 */
function buildCatalogReferenceText(): string {
  return COMPONENT_CATALOG.map((item) => {
    const pinSample =
      item.type === 'breadboard-small'
        ? 'tp_1..tp_25, tn_1..tn_25, bp_1..bp_25, bn_1..bn_25, a1..e30, f1..j30'
        : item.type === 'breadboard-mini'
        ? 'a1..e17, f1..j17'
        : item.pins.map((p) => p.name).join(', ');
    return `- type="${item.type}" (${item.name}, ${item.width}x${item.height}px): pins=[${pinSample}]`;
  }).join('\n');
}

const CATALOG_REFERENCE_TEXT = buildCatalogReferenceText();

const TINKERING_AGENT_SCHEMA = {
  type: 'object',
  properties: {
    summary: {
      type: 'string',
      description: 'Ringkasan singkat dalam Bahasa Indonesia mengenai perbaikan atau rangkaian yang dibangun.',
    },
    mode: {
      type: 'string',
      enum: ['fix', 'build', 'modify'],
    },
    diagnosis: {
      type: 'array',
      items: { type: 'string' },
      description: 'Daftar poin diagnosa error atau penjelasan cara kerja rangkaian (Bahasa Indonesia).',
    },
    components: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          type: { type: 'string' },
          label: { type: 'string' },
          x: { type: 'number' },
          y: { type: 'number' },
          rotation: { type: 'number' },
          props: {
            type: 'object',
            additionalProperties: true,
          },
        },
        required: ['id', 'type', 'label', 'x', 'y'],
      },
    },
    wires: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          fromCompId: { type: 'string' },
          fromPin: { type: 'string' },
          toCompId: { type: 'string' },
          toPin: { type: 'string' },
          color: { type: 'string' },
        },
        required: ['fromCompId', 'fromPin', 'toCompId', 'toPin', 'color'],
      },
    },
    code: {
      type: 'string',
      description: 'Kode lengkap Arduino/ESP32 C++ (.ino) yang 100% sinkron dengan nomor pin kabel.',
    },
  },
  required: ['summary', 'mode', 'diagnosis', 'components', 'wires', 'code'],
};

/**
 * Deterministic pin alias resolver so minor LLM naming variations (e.g. GPIO2 -> D2, GND -> GND.1, anode -> A)
 * always map to exact catalog pin identifiers.
 */
export function resolveCatalogPinName(compType: string, rawPin: string): string | null {
  const def = CATALOG_MAP[compType];
  if (!def) return null;

  const trimmed = String(rawPin || '').trim();
  if (!trimmed) return null;

  // 1. Exact match
  if (def.pins.some((p) => p.name === trimmed)) return trimmed;

  const lower = trimmed.toLowerCase();
  const upper = trimmed.toUpperCase();

  // 2. Case-insensitive match
  const ci = def.pins.find((p) => p.name.toLowerCase() === lower);
  if (ci) return ci.name;

  // 3. Common aliases by component family
  if (compType === 'esp32-devkit-v1') {
    if (upper === 'GND' || upper === 'GROUND') return 'GND.1';
    if (upper === '5V' || upper === 'VCC' || upper === 'VBUS') return 'VIN';
    if (upper === '3.3V' || upper === '3V') return '3V3';
    const gpioMatch = upper.match(/^(?:GPIO|IO|P)(\d+)$/);
    if (gpioMatch) {
      const candidate = `D${gpioMatch[1]}`;
      if (def.pins.some((p) => p.name === candidate)) return candidate;
    }
    if (/^\d+$/.test(upper)) {
      const candidate = `D${upper}`;
      if (def.pins.some((p) => p.name === candidate)) return candidate;
    }
  }

  if (compType === 'arduino-uno' || compType === 'arduino-nano') {
    if (upper === 'GND' || upper === 'GROUND') return 'GND.1';
    if (upper === 'VCC') return '5V';
    if (upper === '3V3' || upper === '3V') return '3.3V';
    const dMatch = upper.match(/^D(\d+)$/);
    if (dMatch && def.pins.some((p) => p.name === dMatch[1])) return dMatch[1];
  }

  if (compType === 'led') {
    if (['anode', '+', 'pos', 'positive', 'in', '1'].includes(lower)) return 'A';
    if (['cathode', 'katoda', '-', 'neg', 'negative', 'gnd', '2'].includes(lower)) return 'C';
  }

  if (compType === 'diode') {
    if (['anode', '+', '1'].includes(lower)) return 'A';
    if (['cathode', 'c', '-', '2'].includes(lower)) return 'K';
  }

  if (compType === 'resistor') {
    if (['a', 'l', 'left', 'in', 't1'].includes(lower)) return '1';
    if (['b', 'r', 'right', 'out', 't2'].includes(lower)) return '2';
  }

  if (compType === 'buzzer') {
    if (['gnd', '-', 'neg', 'c'].includes(lower)) return '1';
    if (['vcc', '+', 'pos', 'sig', 'signal', 'in', 'a'].includes(lower)) return '2';
  }

  if (compType === 'servo') {
    if (['vcc', '5v', 'vin', '+', 'power'].includes(lower)) return 'V+';
    if (['sig', 'signal', 'data', 'in', 's'].includes(lower)) return 'PWM';
    if (['ground', '-'].includes(lower)) return 'GND';
  }

  if (compType === 'pushbutton') {
    if (['1', 'a', 'in', 'left', '1l'].includes(lower)) return '1.l';
    if (['2', 'b', 'out', 'right', '2r'].includes(lower)) return '2.r';
    if (['1r'].includes(lower)) return '1.r';
    if (['2l'].includes(lower)) return '2.l';
  }

  if (compType === 'dht22') {
    if (['data', 'out', 'sig', 'dat'].includes(lower)) return 'SDA';
  }

  if (compType === 'potentiometer') {
    if (['out', 'wiper', 'w', 's', 'signal', '2'].includes(lower)) return 'SIG';
    if (['5v', '3v3', '3.3v', '+', '1'].includes(lower)) return 'VCC';
    if (['-', '3'].includes(lower)) return 'GND';
  }

  if (compType === 'rgb-led') {
    if (['red'].includes(lower)) return 'R';
    if (['green'].includes(lower)) return 'G';
    if (['blue'].includes(lower)) return 'B';
    if (['gnd', 'cathode', 'c', '-'].includes(lower)) return 'COM';
  }

  if (compType === 'neopixel-ring') {
    if (['in', 'data', 'sig', 'di'].includes(lower)) return 'DIN';
    if (['5v', '3v3', 'v+'].includes(lower)) return 'VCC';
  }

  if (compType === 'battery-9v' || compType === 'battery-aa-pack' || compType === 'battery-coin-3v' || compType === 'power-supply') {
    if (['vcc', 'pos', 'positive', '5v', '9v'].includes(lower)) return '+';
    if (['gnd', 'neg', 'negative', 'com'].includes(lower)) return '-';
  }

  if (compType === 'multimeter') {
    if (['gnd', '-', 'black'].includes(lower)) return 'COM';
    if (['+', 'red', 'v/ohm', 'v/ω'].includes(lower)) return 'V';
  }

  if (compType === 'dc-motor') {
    if (['1', '-', 'gnd'].includes(lower)) return 'T1';
    if (['2', '+', 'vcc'].includes(lower)) return 'T2';
  }

  return null;
}

function normalizeWireColor(rawColor: string | undefined, fromPin: string, toPin: string): string {
  const candidate = String(rawColor || '').trim().toLowerCase();
  if (VALID_WIRE_HEXES.has(candidate)) return candidate;
  const mapByName: Record<string, string> = {
    red: '#ef4444',
    black: '#1e293b',
    green: '#10b981',
    blue: '#0ea5e9',
    yellow: '#f59e0b',
    purple: '#a855f7',
    violet: '#a855f7',
    orange: '#f97316',
    white: '#e2e8f0',
  };
  if (mapByName[candidate]) return mapByName[candidate];
  const combined = `${fromPin} ${toPin}`.toLowerCase();
  if (combined.includes('gnd') || combined.includes('com') || combined.includes('bn_') || combined.includes('tn_')) {
    return '#1e293b';
  }
  if (combined.includes('vcc') || combined.includes('3v3') || combined.includes('5v') || combined.includes('vin') || combined.includes('v+')) {
    return '#ef4444';
  }
  return '#0ea5e9';
}

/**
 * Validate, sanitize, and orthogonally auto-route an agent proposal so the UI never receives broken components or invalid pins.
 */
export function sanitizeTinkeringProposal(raw: Partial<TinkeringAgentProposal>): TinkeringAgentProposal {
  const rawComponents = Array.isArray(raw.components) ? raw.components : [];
  const usedIds = new Set<string>();
  const idRemap = new Map<string, string>();
  const cleanComponents: PlacedComponent[] = [];

  for (let i = 0; i < rawComponents.length; i++) {
    const item = rawComponents[i];
    if (!item || typeof item.type !== 'string') continue;
    const def = CATALOG_MAP[item.type];
    if (!def) continue;

    const origId = String(item.id || `c_${i + 1}`).trim() || `c_${i + 1}`;
    let safeId = origId;
    let suffix = 2;
    while (usedIds.has(safeId)) {
      safeId = `${origId}_${suffix++}`;
    }
    usedIds.add(safeId);
    idRemap.set(origId, safeId);

    const x = Number.isFinite(Number(item.x))
      ? Math.max(24, Math.min(920, Math.round(Number(item.x) / 6) * 6))
      : 80 + (i % 4) * 160;
    const y = Number.isFinite(Number(item.y))
      ? Math.max(24, Math.min(540, Math.round(Number(item.y) / 6) * 6))
      : 90 + Math.floor(i / 4) * 150;
    const rotRaw = Number(item.rotation ?? 0);
    const rotation = ((Math.round(rotRaw / 90) * 90) % 360 + 360) % 360;

    const mergedProps: Record<string, string | number | boolean> = {
      ...def.defaultProps,
    };
    if (item.props && typeof item.props === 'object') {
      for (const [k, v] of Object.entries(item.props)) {
        if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') {
          mergedProps[k] = v;
        }
      }
    }

    cleanComponents.push({
      id: safeId,
      type: def.type,
      label: String(item.label || `${def.shortName} #${i + 1}`).slice(0, 32),
      x,
      y,
      rotation,
      props: mergedProps,
    });
  }

  const compById = new Map(cleanComponents.map((c) => [c.id, c]));
  const rawWires = Array.isArray(raw.wires) ? raw.wires : [];
  const cleanWires: CircuitWire[] = [];
  let droppedWiresCount = 0;

  for (let i = 0; i < rawWires.length; i++) {
    const w = rawWires[i];
    if (!w) {
      droppedWiresCount++;
      continue;
    }
    const fromId = idRemap.get(String(w.fromCompId)) ?? String(w.fromCompId);
    const toId = idRemap.get(String(w.toCompId)) ?? String(w.toCompId);
    const c1 = compById.get(fromId);
    const c2 = compById.get(toId);
    if (!c1 || !c2) {
      droppedWiresCount++;
      continue;
    }

    const p1 = resolveCatalogPinName(c1.type, w.fromPin);
    const p2 = resolveCatalogPinName(c2.type, w.toPin);
    if (!p1 || !p2 || (fromId === toId && p1 === p2)) {
      droppedWiresCount++;
      continue;
    }

    cleanWires.push({
      id: String(w.id || `w_ai_${i + 1}`),
      fromCompId: fromId,
      fromPin: p1,
      toCompId: toId,
      toPin: p2,
      color: normalizeWireColor(w.color, p1, p2),
    });
  }

  // Auto-route wires into neat Tinkercad 90-degree orthogonal lanes
  const routedWires = autoRouteCircuitWires(cleanComponents, cleanWires);

  const diagnosis = Array.isArray(raw.diagnosis)
    ? raw.diagnosis.map((d) => String(d)).filter(Boolean).slice(0, 8)
    : [];

  const mode = raw.mode === 'fix' || raw.mode === 'build' || raw.mode === 'modify' ? raw.mode : 'build';

  return {
    summary: String(raw.summary || 'Rencana rangkaian dan kode C++ siap diterapkan.'),
    mode,
    diagnosis,
    components: cleanComponents,
    wires: routedWires,
    code: typeof raw.code === 'string' && raw.code.trim().length > 0
      ? raw.code
      : '// Kode belum dihasilkan oleh AI Agent.',
    droppedWiresCount,
  };
}

export async function runTinkeringAgent(
  payload: TinkeringAgentRequest
): Promise<TinkeringAgentProposal> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new TinkeringAgentError(
      'GEMINI_API_KEY belum dikonfigurasi pada server environment.',
      503,
      'MISSING_GEMINI_KEY'
    );
  }

  const userPrompt = String(payload.prompt || '').trim();
  if (!userPrompt) {
    throw new TinkeringAgentError('Prompt permintaan tidak boleh kosong.', 400, 'EMPTY_PROMPT');
  }

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });

  const systemInstruction = `Kamu adalah AI Electronics & Embedded Systems Coding Agent untuk Electronics Tinkering Lab (gaya Tinkercad + Wokwi + BenchTwin).
Tugasmu:
1. Menganalisis rangkaian saat ini (komponen, kabel, hasil Circuit Checks, kode C++, dan Serial Monitor) untuk memperbaiki error wiring, korsleting, LED tanpa resistor (selalu pasang resistor 220-330 Ohm seri dengan LED!), pin mengambang, atau ketidaksesuaian nomor pin antara kabel dan kode C++.
2. Atau membangun rangkaian baru yang 100% akurat secara elektronika & kode C++ (ESP32, Arduino Uno/Nano, sensor DHT22/HC-SR04/PIR/LDR/MQ-2, LCD1602 I2C, Servo, Buzzer, NeoPixel, Breadboard, dsb).

ATURAN WAJIB:
- Gunakan HANYA tipe komponen dan nama pin PERSIS dari daftar katalog berikut:
${CATALOG_REFERENCE_TEXT}
- Tata posisi (x, y) komponen rapi di area kanvas x=50..760, y=50..420 agar tidak saling bertumpuk.
- Pastikan setiap LED selalu dihubungkan SERI dengan resistor (mis. 220 atau 330 Ohm, props: { value: "220" }) agar tidak overcurrent!
- Pastikan semua perangkat berbagi Ground (GND.1 / GND) bersama mikrokontroler/sumber daya.
- Kode C++ harus kompatibel dengan simulator Arduino/ESP32 kami (pinMode, digitalWrite, digitalRead, analogWrite, analogRead, map, tone, noTone, delay, Serial.begin/print/println, LiquidCrystal_I2C lcd(0x27,16,2), DHT dht(pin, DHT22), Servo, pulseIn/HC-SR04, Adafruit_NeoPixel).
- Untuk ESP32: pin digital di kode memakai angka GPIO (misal pin 2 untuk pin D2, pin 15 untuk D15, pin 34 untuk D34, SDA=D21, SCL=D22).
- Gunakan warna kabel standar: Merah #ef4444 (VCC/3V3/5V/VIN), Hitam #1e293b (GND), Hijau #10b981 / Biru #0ea5e9 / Kuning #f59e0b / Ungu #a855f7 / Oranye #f97316 untuk sinyal.
- Berikan jawaban JSON sesuai schema dengan penjelasan dalam Bahasa Indonesia yang jelas dan ringkas.`;

  const currentContext = {
    components: (payload.components || []).map((c) => ({
      id: c.id,
      type: c.type,
      label: c.label,
      x: c.x,
      y: c.y,
      rotation: c.rotation,
      props: c.props,
    })),
    wires: (payload.wires || []).map((w) => ({
      id: w.id,
      fromCompId: w.fromCompId,
      fromPin: w.fromPin,
      toCompId: w.toCompId,
      toPin: w.toPin,
      color: w.color,
    })),
    checks: payload.checks || [],
    recentSerialLogs: (payload.serialLogs || []).slice(-12),
    code: payload.code || '',
  };

  const userInput = `PERMINTAAN PENGGUNA:
${userPrompt}

KONDISI RANGKAIAN SAAT INI (JSON):
${JSON.stringify(currentContext, null, 2)}`;

  let interaction: any;
  try {
    interaction = await ai.interactions.create({
      model: 'gemini-4-hydrogen',
      store: false,
      system_instruction: systemInstruction,
      input: userInput,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: TINKERING_AGENT_SCHEMA,
      },
    } as any);
  } catch (err: any) {
    const status = typeof err?.status === 'number' ? err.status : 502;
    throw new TinkeringAgentError(
      err?.message || 'Gagal menghubungi model Gemini 4 Hydrogen untuk Tinkering Agent.',
      status,
      'GEMINI_INTERACTION_FAILED'
    );
  }

  const rawText: string =
    interaction?.output_text ??
    (Array.isArray(interaction?.outputs)
      ? interaction.outputs
          .map((o: any) => (typeof o?.text === 'string' ? o.text : ''))
          .join('')
      : '');

  if (!rawText || !rawText.trim()) {
    throw new TinkeringAgentError(
      'Model AI tidak mengembalikan respons JSON yang valid.',
      502,
      'EMPTY_AI_RESPONSE'
    );
  }

  let parsed: Partial<TinkeringAgentProposal>;
  try {
    const cleaned = rawText
      .trim()
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/\s*```$/i, '');
    parsed = JSON.parse(cleaned);
  } catch {
    throw new TinkeringAgentError(
      'Respons AI tidak dapat di-parse sebagai JSON rangkaian.',
      502,
      'INVALID_JSON_RESPONSE'
    );
  }

  const proposal = sanitizeTinkeringProposal(parsed);
  if (proposal.components.length === 0) {
    throw new TinkeringAgentError(
      'AI tidak menghasilkan komponen valid yang dikenali katalog Tinkering Lab.',
      422,
      'NO_VALID_COMPONENTS'
    );
  }

  return proposal;
}
