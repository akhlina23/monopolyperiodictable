import { describe, expect, it } from 'vitest';
import {
  autoRouteCircuitWires,
  buildOrthogonalRoundedWirePath,
  CATALOG_MAP,
  CIRCUIT_TEMPLATES,
  COMPONENT_CATALOG,
} from '../components/electric-lab/tinkeringCatalog';
import {
  createEmptyMcuDriveState,
  solveTinkeringCircuit,
} from '../components/electric-lab/tinkeringCircuitSolver';
import {
  compileSketch,
  generateStarterCodeFromWiring,
  stepSketchRuntime,
} from '../components/electric-lab/tinkeringSketchRunner';
import {
  resolveCatalogPinName,
  sanitizeTinkeringProposal,
} from '../../server/tinkeringAgent';

describe('Electronics Tinkering Lab Engine', () => {
  it('includes ESP32, Arduino, breadboards, instruments, and logic ICs in catalog', () => {
    expect(CATALOG_MAP['esp32-devkit-v1']).toBeDefined();
    expect(CATALOG_MAP['esp32-devkit-v1'].isMicrocontroller).toBe(true);
    expect(CATALOG_MAP['arduino-uno']).toBeDefined();
    expect(CATALOG_MAP['breadboard-small']).toBeDefined();
    expect(CATALOG_MAP['multimeter']).toBeDefined();
    expect(CATALOG_MAP['oscilloscope']).toBeDefined();
    expect(CATALOG_MAP['ic-555']).toBeDefined();
    expect(COMPONENT_CATALOG.length).toBeGreaterThanOrEqual(35);
  });

  it('solves Tinkercad Basic DC template with breadboard continuity, LED current, motor RPM, and multimeter V', () => {
    const dcTpl = CIRCUIT_TEMPLATES.find((t) => t.id === 'tinkercad-basic-dc')!;
    expect(dcTpl).toBeDefined();

    const snap = solveTinkeringCircuit(dcTpl.components, dcTpl.wires, {}, 1000, true);
    expect(snap.ledStates['led1'].on).toBe(true);
    expect(snap.ledStates['led1'].overcurrent).toBe(false);
    expect(snap.motorRpm['mot1']).toBeGreaterThan(500);
    expect(snap.bulbBrightness['bulb1']).toBeGreaterThan(0.5);
    expect(snap.multimeterReadings['dmm1'].numericValue).toBeCloseTo(9, 1);
  });

  it('flags LED overcurrent warning when resistor is bypassed on 9V supply', () => {
    const comps = [
      { id: 'bat', type: 'battery-9v', label: '9V', x: 0, y: 0, rotation: 0, props: { voltage: 9 } },
      { id: 'led', type: 'led', label: 'LED1', x: 100, y: 0, rotation: 0, props: { color: 'red' } },
    ];
    const wires = [
      { id: 'w1', fromCompId: 'bat', fromPin: '+', toCompId: 'led', toPin: 'A', color: '#ef4444' },
      { id: 'w2', fromCompId: 'led', fromPin: 'C', toCompId: 'bat', toPin: '-', color: '#1e293b' },
    ];
    const snap = solveTinkeringCircuit(comps, wires, {}, 100, true);
    expect(snap.ledStates['led'].overcurrent).toBe(true);
    expect(snap.checks.some((c) => c.level === 'warn')).toBe(true);
  });

  it('runs ESP32 C++ sketch with digitalWrite, analogRead, PWM, and Serial.println', () => {
    const espTpl = CIRCUIT_TEMPLATES.find((t) => t.id === 'esp32-blink-dimmer')!;
    const rt = compileSketch(espTpl.code, 'esp32-devkit-v1');

    // Step 1: setup()
    stepSketchRuntime(rt, {
      mcuType: 'esp32-devkit-v1',
      simTimeMs: 0,
      pinInputVoltages: { D34: 2.1, D15: 3.3 },
      sensors: { dhtTemp: 25, dhtHumidity: 50, ultrasonicCm: 40, pirMotion: false, ldrLux: 400, gasPpm: 150 },
    });
    expect(rt.setupDone).toBe(true);
    expect(rt.serialLogs.some((l) => l.text.includes('ESP32 Tinkering Lab siap!'))).toBe(true);

    // Step 2: loop()
    stepSketchRuntime(rt, {
      mcuType: 'esp32-devkit-v1',
      simTimeMs: 60,
      pinInputVoltages: { D34: 2.1, D15: 3.3 },
      sensors: { dhtTemp: 25, dhtHumidity: 50, ultrasonicCm: 40, pirMotion: false, ldrLux: 400, gasPpm: 150 },
    });
    expect(rt.drive.pinDigital['D2']).toBe(1);
    expect(rt.drive.pinPwm['D4']).toBeGreaterThan(100);

    const snap = solveTinkeringCircuit(espTpl.components, espTpl.wires, { mcu1: rt.drive }, 60, true);
    expect(snap.ledStates['led1'].on).toBe(true);
    expect(snap.ledStates['led2'].on).toBe(true);
  });

  it('drives DHT22 + LCD 16x2 + Buzzer alarm in ESP32 Weather Station template', () => {
    const wxTpl = CIRCUIT_TEMPLATES.find((t) => t.id === 'esp32-weather-lcd')!;
    const rt = compileSketch(wxTpl.code, 'esp32-devkit-v1');
    const env = {
      mcuType: 'esp32-devkit-v1',
      simTimeMs: 0,
      pinInputVoltages: {},
      sensors: { dhtTemp: 39.5, dhtHumidity: 70, ultrasonicCm: 40, pirMotion: false, ldrLux: 400, gasPpm: 150 },
    };
    stepSketchRuntime(rt, env);
    stepSketchRuntime(rt, { ...env, simTimeMs: 60 });

    const snap = solveTinkeringCircuit(wxTpl.components, wxTpl.wires, { mcu1: rt.drive }, 60, true);
    expect(snap.lcdText['lcd1'].line1).toContain('39.5');
    expect(snap.buzzerFreq['buz1']).toBe(1200);
    expect(snap.ledStates['led1'].on).toBe(true);
  });

  it('auto-generates valid ESP32 starter code from circuit wiring', () => {
    const espTpl = CIRCUIT_TEMPLATES[0];
    const generated = generateStarterCodeFromWiring(espTpl.components, espTpl.wires);
    expect(generated).toContain('Serial.begin(115200)');
    expect(generated).toContain('void setup()');
    expect(generated).toContain('void loop()');
    expect(createEmptyMcuDriveState().lcdBacklight).toBe(true);
  });

  it('routes orthogonal Tinkercad-style wires with rounded corner fillets', () => {
    const espTpl = CIRCUIT_TEMPLATES[0];
    const routed = autoRouteCircuitWires(espTpl.components, espTpl.wires);
    expect(routed.length).toBe(espTpl.wires.length);
    expect(routed.some((w) => (w.waypoints?.length ?? 0) >= 1)).toBe(true);

    const pathD = buildOrthogonalRoundedWirePath([
      { x: 0, y: 0 },
      { x: 80, y: 0 },
      { x: 80, y: 60 },
    ]);
    expect(pathD).toContain('M 0.0 0.0');
    expect(pathD).toContain('Q 80.0 0.0');
    expect(pathD).toContain('L 80.0 60.0');
  });

  it('sanitizes Tinkering AI Agent proposals and resolves common pin aliases', () => {
    expect(resolveCatalogPinName('esp32-devkit-v1', 'GPIO2')).toBe('D2');
    expect(resolveCatalogPinName('esp32-devkit-v1', 'GND')).toBe('GND.1');
    expect(resolveCatalogPinName('led', 'anode')).toBe('A');
    expect(resolveCatalogPinName('servo', 'VCC')).toBe('V+');

    const proposal = sanitizeTinkeringProposal({
      summary: 'Test LED Blink Build',
      components: [
        { id: 'mcu1', type: 'esp32-devkit-v1', label: 'ESP32', x: 80, y: 80, rotation: 0, props: {} },
        { id: 'r1', type: 'resistor', label: 'R1', x: 320, y: 120, rotation: 0, props: { resistance: 220 } },
        { id: 'led1', type: 'led', label: 'LED1', x: 440, y: 110, rotation: 0, props: { color: 'red' } },
        { id: 'bad', type: 'non-existent-chip', label: 'Bad', x: 0, y: 0, rotation: 0, props: {} },
      ],
      wires: [
        { id: 'w1', fromCompId: 'mcu1', fromPin: 'GPIO2', toCompId: 'r1', toPin: '1', color: '#22c55e' },
        { id: 'w2', fromCompId: 'r1', fromPin: '2', toCompId: 'led1', toPin: 'anode', color: '#ef4444' },
        { id: 'w3', fromCompId: 'led1', fromPin: 'cathode', toCompId: 'mcu1', toPin: 'GND', color: '#1e293b' },
      ],
      code: 'void setup() { pinMode(2, OUTPUT); }\nvoid loop() { digitalWrite(2, HIGH); }',
    });

    expect(proposal.components.length).toBe(3);
    expect(proposal.wires.length).toBe(3);
    expect(proposal.wires[0].fromPin).toBe('D2');
    expect(proposal.wires[1].toPin).toBe('A');
    expect(proposal.wires[2].fromPin).toBe('C');
    expect(proposal.wires[2].toPin).toBe('GND.1');
  });
});
