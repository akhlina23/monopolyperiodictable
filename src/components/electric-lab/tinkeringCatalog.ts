export type TinkeringCategory =
  | 'Microcontrollers'
  | 'Breadboards'
  | 'General'
  | 'Input & Sensors'
  | 'Output & Displays'
  | 'Power & Everyday'
  | 'Instruments'
  | 'ICs & Logic';

export interface ComponentPinDef {
  name: string;
  x: number;
  y: number;
  kind?: 'power' | 'gnd' | 'gpio' | 'analog' | 'pwm' | 'i2c' | 'passive' | 'breadboard';
  label?: string;
}

export interface ComponentCatalogItem {
  type: string;
  name: string;
  shortName: string;
  category: TinkeringCategory;
  source: 'Wokwi' | 'Tinkercad' | 'BenchTwin';
  description: string;
  wokwiTag?: string;
  width: number;
  height: number;
  defaultProps: Record<string, string | number | boolean>;
  pins: ComponentPinDef[];
  isMicrocontroller?: boolean;
  logicVoltage?: number;
}

export interface PlacedComponent {
  id: string;
  type: string;
  label: string;
  x: number;
  y: number;
  rotation: number; // 0, 90, 180, 270
  props: Record<string, string | number | boolean>;
}

export interface WireWaypoint {
  x: number;
  y: number;
}

export interface CircuitWire {
  id: string;
  fromCompId: string;
  fromPin: string;
  toCompId: string;
  toPin: string;
  color: string;
  waypoints?: WireWaypoint[];
}

export interface CircuitTemplate {
  id: string;
  name: string;
  subtitle: string;
  boardBadge: string;
  description: string;
  components: PlacedComponent[];
  wires: CircuitWire[];
  code: string;
}

export const WIRE_COLORS = [
  { id: 'red', label: 'Merah (VCC)', hex: '#ef4444' },
  { id: 'black', label: 'Hitam (GND)', hex: '#1e293b' },
  { id: 'emerald', label: 'Hijau (Signal)', hex: '#10b981' },
  { id: 'sky', label: 'Biru (Data/RX)', hex: '#0ea5e9' },
  { id: 'amber', label: 'Kuning (PWM/SDA)', hex: '#f59e0b' },
  { id: 'violet', label: 'Ungu (SCL/CLK)', hex: '#a855f7' },
  { id: 'orange', label: 'Oranye (Analog)', hex: '#f97316' },
  { id: 'slate', label: 'Putih (Aux)', hex: '#e2e8f0' },
];

export const TINKERING_CATEGORIES: TinkeringCategory[] = [
  'Microcontrollers',
  'Breadboards',
  'General',
  'Input & Sensors',
  'Output & Displays',
  'Power & Everyday',
  'Instruments',
  'ICs & Logic',
];

// Generate breadboard small (30 cols x 10 terminal rows + top/bottom +/- rails)
function buildBreadboardSmallPins(): ComponentPinDef[] {
  const pins: ComponentPinDef[] = [];
  const pitch = 12;
  const startX = 24;
  // Top power rails (25 holes grouped in 5s, simplified continuous 25 columns)
  for (let c = 1; c <= 25; c++) {
    const x = startX + 18 + (c - 1) * pitch + Math.floor((c - 1) / 5) * 6;
    pins.push({ name: `tp_${c}`, x, y: 14, kind: 'breadboard', label: `Top Rail + (${c})` });
    pins.push({ name: `tn_${c}`, x, y: 26, kind: 'breadboard', label: `Top Rail - (${c})` });
    pins.push({ name: `bp_${c}`, x, y: 186, kind: 'breadboard', label: `Bottom Rail + (${c})` });
    pins.push({ name: `bn_${c}`, x, y: 198, kind: 'breadboard', label: `Bottom Rail - (${c})` });
  }
  const topRows = ['a', 'b', 'c', 'd', 'e'];
  const botRows = ['f', 'g', 'h', 'i', 'j'];
  for (let col = 1; col <= 30; col++) {
    const x = startX + (col - 1) * pitch;
    topRows.forEach((r, idx) => {
      pins.push({
        name: `${r}${col}`,
        x,
        y: 48 + idx * pitch,
        kind: 'breadboard',
        label: `Col ${col} Row ${r.toUpperCase()}`,
      });
    });
    botRows.forEach((r, idx) => {
      pins.push({
        name: `${r}${col}`,
        x,
        y: 120 + idx * pitch,
        kind: 'breadboard',
        label: `Col ${col} Row ${r.toUpperCase()}`,
      });
    });
  }
  return pins;
}

function buildBreadboardMiniPins(): ComponentPinDef[] {
  const pins: ComponentPinDef[] = [];
  const pitch = 12;
  const startX = 18;
  const topRows = ['a', 'b', 'c', 'd', 'e'];
  const botRows = ['f', 'g', 'h', 'i', 'j'];
  for (let col = 1; col <= 17; col++) {
    const x = startX + (col - 1) * pitch;
    topRows.forEach((r, idx) => {
      pins.push({
        name: `${r}${col}`,
        x,
        y: 18 + idx * pitch,
        kind: 'breadboard',
        label: `Mini Col ${col}${r.toUpperCase()}`,
      });
    });
    botRows.forEach((r, idx) => {
      pins.push({
        name: `${r}${col}`,
        x,
        y: 90 + idx * pitch,
        kind: 'breadboard',
        label: `Mini Col ${col}${r.toUpperCase()}`,
      });
    });
  }
  return pins;
}

export const BREADBOARD_SMALL_PINS = buildBreadboardSmallPins();
export const BREADBOARD_MINI_PINS = buildBreadboardMiniPins();

export const COMPONENT_CATALOG: ComponentCatalogItem[] = [
  // =========================================================================
  // 1. MICROCONTROLLERS (ESP32, Arduino Uno, Nano, micro:bit, ATtiny85)
  // =========================================================================
  {
    type: 'esp32-devkit-v1',
    name: 'ESP32 DevKit V1 (Wi-Fi/BLE)',
    shortName: 'ESP32',
    category: 'Microcontrollers',
    source: 'Wokwi',
    description: 'Mikrokontroler dual-core 3.3V dengan Wi-Fi, Bluetooth, ADC 12-bit, PWM & I2C.',
    wokwiTag: 'wokwi-esp32-devkit-v1',
    width: 107,
    height: 204,
    isMicrocontroller: true,
    logicVoltage: 3.3,
    defaultProps: {},
    pins: [
      { name: 'VIN', x: 5, y: 158.5, kind: 'power' },
      { name: 'GND.2', x: 5, y: 149, kind: 'gnd' },
      { name: 'D13', x: 5, y: 139.5, kind: 'pwm' },
      { name: 'D12', x: 5, y: 130.4, kind: 'pwm' },
      { name: 'D14', x: 5, y: 120, kind: 'pwm' },
      { name: 'D27', x: 5, y: 110.8, kind: 'pwm' },
      { name: 'D26', x: 5, y: 101, kind: 'pwm' },
      { name: 'D25', x: 5, y: 91.3, kind: 'pwm' },
      { name: 'D33', x: 5, y: 81.7, kind: 'analog' },
      { name: 'D32', x: 5, y: 72.2, kind: 'analog' },
      { name: 'D35', x: 5, y: 62.9, kind: 'analog' },
      { name: 'D34', x: 5, y: 53.1, kind: 'analog' },
      { name: 'VN', x: 5, y: 44, kind: 'analog' },
      { name: 'VP', x: 5, y: 34, kind: 'analog' },
      { name: 'EN', x: 5, y: 24, kind: 'gpio' },
      { name: '3V3', x: 101.3, y: 158.5, kind: 'power' },
      { name: 'GND.1', x: 101.3, y: 149, kind: 'gnd' },
      { name: 'D15', x: 101.3, y: 139.5, kind: 'pwm' },
      { name: 'D2', x: 101.3, y: 130.4, kind: 'pwm' },
      { name: 'D4', x: 101.3, y: 120, kind: 'pwm' },
      { name: 'RX2', x: 101.3, y: 110.8, kind: 'gpio' },
      { name: 'TX2', x: 101.3, y: 101, kind: 'gpio' },
      { name: 'D5', x: 101.3, y: 91.3, kind: 'pwm' },
      { name: 'D18', x: 101.3, y: 81.7, kind: 'pwm' },
      { name: 'D19', x: 101.3, y: 72.2, kind: 'pwm' },
      { name: 'D21', x: 101.3, y: 62.9, kind: 'i2c', label: 'D21 (I2C SDA)' },
      { name: 'RX0', x: 101.3, y: 53.1, kind: 'gpio' },
      { name: 'TX0', x: 101.3, y: 44, kind: 'gpio' },
      { name: 'D22', x: 101.3, y: 34, kind: 'i2c', label: 'D22 (I2C SCL)' },
      { name: 'D23', x: 101.3, y: 24, kind: 'pwm' },
    ],
  },
  {
    type: 'arduino-uno',
    name: 'Arduino Uno R3',
    shortName: 'Uno R3',
    category: 'Microcontrollers',
    source: 'Wokwi',
    description: 'Papan mikrokontroler 5V ATmega328P klasik dengan 14 pin digital & 6 pin analog.',
    wokwiTag: 'wokwi-arduino-uno',
    width: 274,
    height: 202,
    isMicrocontroller: true,
    logicVoltage: 5,
    defaultProps: {},
    pins: [
      { name: 'GND.1', x: 115.5, y: 9, kind: 'gnd' },
      { name: '13', x: 125, y: 9, kind: 'gpio' },
      { name: '12', x: 134.5, y: 9, kind: 'gpio' },
      { name: '11', x: 144, y: 9, kind: 'pwm' },
      { name: '10', x: 153.5, y: 9, kind: 'pwm' },
      { name: '9', x: 163, y: 9, kind: 'pwm' },
      { name: '8', x: 173, y: 9, kind: 'gpio' },
      { name: '7', x: 189, y: 9, kind: 'gpio' },
      { name: '6', x: 198.5, y: 9, kind: 'pwm' },
      { name: '5', x: 208, y: 9, kind: 'pwm' },
      { name: '4', x: 217.5, y: 9, kind: 'gpio' },
      { name: '3', x: 227, y: 9, kind: 'pwm' },
      { name: '2', x: 236.5, y: 9, kind: 'gpio' },
      { name: '1', x: 246, y: 9, kind: 'gpio' },
      { name: '0', x: 255.5, y: 9, kind: 'gpio' },
      { name: '3.3V', x: 150, y: 191.5, kind: 'power' },
      { name: '5V', x: 160, y: 191.5, kind: 'power' },
      { name: 'GND.2', x: 169.5, y: 191.5, kind: 'gnd' },
      { name: 'GND.3', x: 179, y: 191.5, kind: 'gnd' },
      { name: 'VIN', x: 188.5, y: 191.5, kind: 'power' },
      { name: 'A0', x: 208, y: 191.5, kind: 'analog' },
      { name: 'A1', x: 217.5, y: 191.5, kind: 'analog' },
      { name: 'A2', x: 227, y: 191.5, kind: 'analog' },
      { name: 'A3', x: 236.5, y: 191.5, kind: 'analog' },
      { name: 'A4', x: 246, y: 191.5, kind: 'i2c', label: 'A4 (SDA)' },
      { name: 'A5', x: 255.5, y: 191.5, kind: 'i2c', label: 'A5 (SCL)' },
    ],
  },
  {
    type: 'arduino-nano',
    name: 'Arduino Nano',
    shortName: 'Nano',
    category: 'Microcontrollers',
    source: 'Wokwi',
    description: 'Versi ringkas Arduino 5V yang mudah dipasang langsung di atas breadboard.',
    wokwiTag: 'wokwi-arduino-nano',
    width: 170,
    height: 68,
    isMicrocontroller: true,
    logicVoltage: 5,
    defaultProps: {},
    pins: [
      { name: '12', x: 19.7, y: 4.8, kind: 'gpio' },
      { name: '11', x: 29.3, y: 4.8, kind: 'pwm' },
      { name: '10', x: 38.9, y: 4.8, kind: 'pwm' },
      { name: '9', x: 48.5, y: 4.8, kind: 'pwm' },
      { name: '8', x: 58.1, y: 4.8, kind: 'gpio' },
      { name: '7', x: 67.7, y: 4.8, kind: 'gpio' },
      { name: '6', x: 77.3, y: 4.8, kind: 'pwm' },
      { name: '5', x: 86.9, y: 4.8, kind: 'pwm' },
      { name: '4', x: 96.5, y: 4.8, kind: 'gpio' },
      { name: '3', x: 106.1, y: 4.8, kind: 'pwm' },
      { name: '2', x: 115.7, y: 4.8, kind: 'gpio' },
      { name: 'GND.2', x: 125.3, y: 4.8, kind: 'gnd' },
      { name: '13', x: 19.7, y: 62.4, kind: 'gpio' },
      { name: '3.3V', x: 29.3, y: 62.4, kind: 'power' },
      { name: 'A0', x: 48.5, y: 62.4, kind: 'analog' },
      { name: 'A1', x: 58.1, y: 62.4, kind: 'analog' },
      { name: 'A2', x: 67.7, y: 62.4, kind: 'analog' },
      { name: 'A3', x: 77.3, y: 62.4, kind: 'analog' },
      { name: 'A4', x: 86.9, y: 62.4, kind: 'i2c' },
      { name: 'A5', x: 96.5, y: 62.4, kind: 'i2c' },
      { name: '5V', x: 125.3, y: 62.4, kind: 'power' },
      { name: 'GND.1', x: 144.5, y: 62.4, kind: 'gnd' },
      { name: 'VIN', x: 154.1, y: 62.4, kind: 'power' },
    ],
  },
  {
    type: 'microbit',
    name: 'BBC micro:bit',
    shortName: 'micro:bit',
    category: 'Microcontrollers',
    source: 'Tinkercad',
    description: 'Board edukasi 3.3V dengan matriks LED 5x5 dan tombol A/B terintegrasi.',
    width: 140,
    height: 116,
    isMicrocontroller: true,
    logicVoltage: 3.3,
    defaultProps: { buttonA: false, buttonB: false },
    pins: [
      { name: 'P0', x: 20, y: 108, kind: 'gpio' },
      { name: 'P1', x: 45, y: 108, kind: 'gpio' },
      { name: 'P2', x: 70, y: 108, kind: 'gpio' },
      { name: '3V', x: 95, y: 108, kind: 'power' },
      { name: 'GND', x: 120, y: 108, kind: 'gnd' },
    ],
  },
  {
    type: 'attiny85',
    name: 'ATtiny85 MCU',
    shortName: 'ATtiny85',
    category: 'Microcontrollers',
    source: 'Tinkercad',
    description: 'IC mikrokontroler mini 8-pin DIP (5V) untuk proyek ultra-kompak.',
    width: 72,
    height: 54,
    isMicrocontroller: true,
    logicVoltage: 5,
    defaultProps: {},
    pins: [
      { name: 'PB5', x: 12, y: 4, kind: 'gpio' },
      { name: 'PB3', x: 28, y: 4, kind: 'gpio' },
      { name: 'PB4', x: 44, y: 4, kind: 'gpio' },
      { name: 'GND', x: 60, y: 4, kind: 'gnd' },
      { name: 'PB0', x: 12, y: 50, kind: 'pwm' },
      { name: 'PB1', x: 28, y: 50, kind: 'pwm' },
      { name: 'PB2', x: 44, y: 50, kind: 'gpio' },
      { name: 'VCC', x: 60, y: 50, kind: 'power' },
    ],
  },

  // =========================================================================
  // 2. BREADBOARDS
  // =========================================================================
  {
    type: 'breadboard-small',
    name: 'Breadboard Small (400-pt)',
    shortName: 'Breadboard',
    category: 'Breadboards',
    source: 'Tinkercad',
    description: 'Papan proto 30 kolom (a-e & f-j terhubung vertikal) + jalur daya +/- atas & bawah.',
    width: 396,
    height: 212,
    defaultProps: {},
    pins: BREADBOARD_SMALL_PINS,
  },
  {
    type: 'breadboard-mini',
    name: 'Breadboard Mini (170-pt)',
    shortName: 'Mini Board',
    category: 'Breadboards',
    source: 'Tinkercad',
    description: 'Breadboard mini 17 kolom untuk rangkaian ringkas dan uji coba sensor cepat.',
    width: 228,
    height: 156,
    defaultProps: {},
    pins: BREADBOARD_MINI_PINS,
  },

  // =========================================================================
  // 3. GENERAL / PASSIVE (Tinkercad General Category)
  // =========================================================================
  {
    type: 'resistor',
    name: 'Resistor',
    shortName: 'Resistor',
    category: 'General',
    source: 'Wokwi',
    description: 'Penghambat arus listrik (Ω) dengan gelang warna otomatis sesuai nilai resistansi.',
    wokwiTag: 'wokwi-resistor',
    width: 60,
    height: 16,
    defaultProps: { value: '220' },
    pins: [
      { name: '1', x: 0, y: 5.65, kind: 'passive' },
      { name: '2', x: 58.8, y: 5.65, kind: 'passive' },
    ],
  },
  {
    type: 'capacitor',
    name: 'Ceramic Capacitor',
    shortName: 'Capacitor',
    category: 'General',
    source: 'Tinkercad',
    description: 'Kapasitor keramik non-polar untuk filtering sinyal dan decoupling daya.',
    width: 36,
    height: 46,
    defaultProps: { capacitanceUf: 0.1 },
    pins: [
      { name: '1', x: 12, y: 42, kind: 'passive' },
      { name: '2', x: 24, y: 42, kind: 'passive' },
    ],
  },
  {
    type: 'polarized-capacitor',
    name: 'Polarized Capacitor',
    shortName: 'Elco Cap',
    category: 'General',
    source: 'Tinkercad',
    description: 'Kapasitor elektrolit polar (+ / -) untuk penstabil suplai tegangan DC.',
    width: 38,
    height: 52,
    defaultProps: { capacitanceUf: 100 },
    pins: [
      { name: '-', x: 13, y: 48, kind: 'gnd' },
      { name: '+', x: 25, y: 48, kind: 'power' },
    ],
  },
  {
    type: 'diode',
    name: 'Diode (1N4007)',
    shortName: 'Diode',
    category: 'General',
    source: 'Tinkercad',
    description: 'Dioda penyearah satu arah (Anoda ke Katoda, Vf ≈ 0.7V) untuk proteksi arus balik.',
    width: 60,
    height: 22,
    defaultProps: { forwardDrop: 0.7 },
    pins: [
      { name: 'A', x: 3, y: 11, kind: 'passive', label: 'Anode (+)' },
      { name: 'K', x: 57, y: 11, kind: 'passive', label: 'Cathode (-)' },
    ],
  },
  {
    type: 'inductor',
    name: 'Inductor Coil',
    shortName: 'Inductor',
    category: 'General',
    source: 'Tinkercad',
    description: 'Kumparan induktor penyimpan energi medan magnet untuk filter & rangkaian LC.',
    width: 64,
    height: 24,
    defaultProps: { inductanceMh: 10 },
    pins: [
      { name: '1', x: 3, y: 12, kind: 'passive' },
      { name: '2', x: 61, y: 12, kind: 'passive' },
    ],
  },

  // =========================================================================
  // 4. INPUT & SENSORS (Wokwi + Tinkercad + BenchTwin)
  // =========================================================================
  {
    type: 'pushbutton',
    name: 'Tactile Pushbutton',
    shortName: 'Button',
    category: 'Input & Sensors',
    source: 'Wokwi',
    description: 'Tombol tekan sesaat 4-kaki (1.l-1.r & 2.l-2.r tersambung saat ditekan).',
    wokwiTag: 'wokwi-pushbutton',
    width: 68,
    height: 46,
    defaultProps: { color: 'green', pressed: false },
    pins: [
      { name: '1.l', x: 0, y: 13, kind: 'passive' },
      { name: '2.l', x: 0, y: 32, kind: 'passive' },
      { name: '1.r', x: 67, y: 13, kind: 'passive' },
      { name: '2.r', x: 67, y: 32, kind: 'passive' },
    ],
  },
  {
    type: 'slide-switch',
    name: 'Slide Switch (SPDT)',
    shortName: 'Switch',
    category: 'Input & Sensors',
    source: 'Wokwi',
    description: 'Saklar geser 3-pin: pin tengah (2) terhubung ke pin 1 (kiri) atau pin 3 (kanan).',
    wokwiTag: 'wokwi-slide-switch',
    width: 34,
    height: 38,
    defaultProps: { value: 1 },
    pins: [
      { name: '1', x: 6.5, y: 34, kind: 'passive' },
      { name: '2', x: 16, y: 34, kind: 'passive', label: 'Common' },
      { name: '3', x: 25.5, y: 34, kind: 'passive' },
    ],
  },
  {
    type: 'potentiometer',
    name: 'Potentiometer (10kΩ)',
    shortName: 'Pot',
    category: 'Input & Sensors',
    source: 'Wokwi',
    description: 'Resistor variabel putar (pembagi tegangan analog 0–100% pada pin SIG).',
    wokwiTag: 'wokwi-potentiometer',
    width: 78,
    height: 76,
    defaultProps: { value: 50, min: 0, max: 100 },
    pins: [
      { name: 'GND', x: 29, y: 68.5, kind: 'gnd' },
      { name: 'SIG', x: 39, y: 68.5, kind: 'analog' },
      { name: 'VCC', x: 49, y: 68.5, kind: 'power' },
    ],
  },
  {
    type: 'dip-switch-8',
    name: 'DIP Switch 8-Ch',
    shortName: 'DIP 8',
    category: 'Input & Sensors',
    source: 'Wokwi',
    description: 'Deretan 8 saklar biner SPST untuk input bit digital dan konfigurasi alamat.',
    wokwiTag: 'wokwi-dip-switch-8',
    width: 84,
    height: 56,
    defaultProps: { mask: 0 },
    pins: [
      { name: '1a', x: 8.1, y: 51.3, kind: 'passive' },
      { name: '2a', x: 17.7, y: 51.3, kind: 'passive' },
      { name: '3a', x: 27.3, y: 51.3, kind: 'passive' },
      { name: '4a', x: 36.9, y: 51.3, kind: 'passive' },
      { name: '1b', x: 8.1, y: 3, kind: 'passive' },
      { name: '2b', x: 17.7, y: 3, kind: 'passive' },
      { name: '3b', x: 27.3, y: 3, kind: 'passive' },
      { name: '4b', x: 36.9, y: 3, kind: 'passive' },
    ],
  },
  {
    type: 'dht22',
    name: 'DHT22 Temp & Humidity',
    shortName: 'DHT22',
    category: 'Input & Sensors',
    source: 'Wokwi',
    description: 'Sensor digital suhu (°C) dan kelembapan (%RH) dengan slider simulasi lingkungan.',
    wokwiTag: 'wokwi-dht22',
    width: 58,
    height: 118,
    defaultProps: { temperature: 26.5, humidity: 58 },
    pins: [
      { name: 'VCC', x: 15, y: 114.9, kind: 'power' },
      { name: 'SDA', x: 24.5, y: 114.9, kind: 'gpio', label: 'DATA' },
      { name: 'NC', x: 34.1, y: 114.9, kind: 'passive' },
      { name: 'GND', x: 43.8, y: 114.9, kind: 'gnd' },
    ],
  },
  {
    type: 'hc-sr04',
    name: 'Ultrasonic HC-SR04',
    shortName: 'HC-SR04',
    category: 'Input & Sensors',
    source: 'Wokwi',
    description: 'Sensor jarak ultrasonik 2–400 cm (TRIG & ECHO) untuk radar & palang otomatis.',
    wokwiTag: 'wokwi-hc-sr04',
    width: 172,
    height: 98,
    defaultProps: { distanceCm: 45 },
    pins: [
      { name: 'VCC', x: 71.3, y: 94.5, kind: 'power' },
      { name: 'TRIG', x: 81.3, y: 94.5, kind: 'gpio' },
      { name: 'ECHO', x: 91.3, y: 94.5, kind: 'gpio' },
      { name: 'GND', x: 101.3, y: 94.5, kind: 'gnd' },
    ],
  },
  {
    type: 'pir-sensor',
    name: 'PIR Motion Sensor',
    shortName: 'PIR',
    category: 'Input & Sensors',
    source: 'Wokwi',
    description: 'Sensor gerak inframerah pasif (output HIGH saat mendeteksi gerakan).',
    wokwiTag: 'wokwi-pir-motion-sensor',
    width: 92,
    height: 96,
    defaultProps: { motion: false },
    pins: [
      { name: 'VCC', x: 36.2, y: 92, kind: 'power' },
      { name: 'OUT', x: 45.9, y: 92, kind: 'gpio' },
      { name: 'GND', x: 55.6, y: 92, kind: 'gnd' },
    ],
  },
  {
    type: 'photoresistor',
    name: 'Photoresistor (LDR)',
    shortName: 'LDR',
    category: 'Input & Sensors',
    source: 'Wokwi',
    description: 'Modul sensor intensitas cahaya (Lux) dengan output analog AO dan digital DO.',
    wokwiTag: 'wokwi-photoresistor-sensor',
    width: 174,
    height: 62,
    defaultProps: { lux: 420 },
    pins: [
      { name: 'VCC', x: 172, y: 16, kind: 'power' },
      { name: 'GND', x: 172, y: 26, kind: 'gnd' },
      { name: 'DO', x: 172, y: 35.8, kind: 'gpio' },
      { name: 'AO', x: 172, y: 45.5, kind: 'analog' },
    ],
  },
  {
    type: 'gas-sensor',
    name: 'MQ-2 Gas & Smoke Sensor',
    shortName: 'Gas MQ-2',
    category: 'Input & Sensors',
    source: 'Wokwi',
    description: 'Sensor deteksi gas & asap (ppm) dengan keluaran analog AOUT & digital DOUT.',
    wokwiTag: 'wokwi-gas-sensor',
    width: 138,
    height: 62,
    defaultProps: { gasPpm: 180 },
    pins: [
      { name: 'AOUT', x: 137, y: 16.5, kind: 'analog' },
      { name: 'DOUT', x: 137, y: 26.4, kind: 'gpio' },
      { name: 'GND', x: 137, y: 36.5, kind: 'gnd' },
      { name: 'VCC', x: 137, y: 46.2, kind: 'power' },
    ],
  },
  {
    type: 'ntc-temp',
    name: 'NTC Temperature Sensor',
    shortName: 'NTC Temp',
    category: 'Input & Sensors',
    source: 'Wokwi',
    description: 'Sensor termistor NTC analog yang tegangannya berubah mengikuti suhu.',
    wokwiTag: 'wokwi-ntc-temperature-sensor',
    width: 136,
    height: 72,
    defaultProps: { temperature: 25 },
    pins: [
      { name: 'GND', x: 135, y: 26.2, kind: 'gnd' },
      { name: 'VCC', x: 135, y: 35.8, kind: 'power' },
      { name: 'OUT', x: 135, y: 45.5, kind: 'analog' },
    ],
  },
  {
    type: 'keypad-4x4',
    name: 'Membrane Keypad 4x4',
    shortName: 'Keypad',
    category: 'Input & Sensors',
    source: 'Wokwi',
    description: 'Keypad matriks 16 tombol (0-9, A-D, *, #) untuk input PIN & sistem akses.',
    wokwiTag: 'wokwi-membrane-keypad',
    width: 245,
    height: 342,
    defaultProps: { lastKey: '' },
    pins: [
      { name: 'R1', x: 86, y: 338, kind: 'gpio' },
      { name: 'R2', x: 95.5, y: 338, kind: 'gpio' },
      { name: 'R3', x: 105, y: 338, kind: 'gpio' },
      { name: 'R4', x: 114.5, y: 338, kind: 'gpio' },
      { name: 'C1', x: 124, y: 338, kind: 'gpio' },
      { name: 'C2', x: 133.5, y: 338, kind: 'gpio' },
      { name: 'C3', x: 143, y: 338, kind: 'gpio' },
      { name: 'C4', x: 152.5, y: 338, kind: 'gpio' },
    ],
  },

  // =========================================================================
  // 5. OUTPUT & DISPLAYS
  // =========================================================================
  {
    type: 'led',
    name: 'LED (5mm)',
    shortName: 'LED',
    category: 'Output & Displays',
    source: 'Wokwi',
    description: 'Light Emitting Diode (Anoda A+, Katoda C-). Gunakan resistor seri agar tidak terbakar.',
    wokwiTag: 'wokwi-led',
    width: 40,
    height: 50,
    defaultProps: { color: 'red' },
    pins: [
      { name: 'C', x: 15, y: 42, kind: 'passive', label: 'Cathode (-)' },
      { name: 'A', x: 25, y: 42, kind: 'passive', label: 'Anode (+)' },
    ],
  },
  {
    type: 'rgb-led',
    name: 'RGB LED (Common Cathode)',
    shortName: 'RGB LED',
    category: 'Output & Displays',
    source: 'Wokwi',
    description: 'LED 3-warna Red, Green, Blue untuk pencampuran warna PWM.',
    wokwiTag: 'wokwi-rgb-led',
    width: 44,
    height: 62,
    defaultProps: {},
    pins: [
      { name: 'R', x: 8.5, y: 44, kind: 'pwm' },
      { name: 'COM', x: 18, y: 54, kind: 'gnd' },
      { name: 'G', x: 26.4, y: 44, kind: 'pwm' },
      { name: 'B', x: 35.7, y: 44, kind: 'pwm' },
    ],
  },
  {
    type: 'neopixel-ring',
    name: 'NeoPixel Ring (12 LED)',
    shortName: 'NeoPixel 12',
    category: 'Output & Displays',
    source: 'Wokwi',
    description: 'Cincin 12 LED WS2812B addressable RGB yang dikendalikan 1 pin data DIN.',
    wokwiTag: 'wokwi-neopixel-ring',
    width: 112,
    height: 120,
    defaultProps: { pixels: 12 },
    pins: [
      { name: 'GND', x: 40, y: 114, kind: 'gnd' },
      { name: 'VCC', x: 50, y: 114, kind: 'power' },
      { name: 'DIN', x: 60, y: 114, kind: 'gpio' },
      { name: 'DOUT', x: 70, y: 114, kind: 'gpio' },
    ],
  },
  {
    type: 'buzzer',
    name: 'Piezo Buzzer',
    shortName: 'Buzzer',
    category: 'Output & Displays',
    source: 'Wokwi',
    description: 'Buzzer piezoelektrik penghasil nada suara (mendukung fungsi tone() & suara audio).',
    wokwiTag: 'wokwi-buzzer',
    width: 64,
    height: 86,
    defaultProps: {},
    pins: [
      { name: '1', x: 27, y: 84, kind: 'gnd', label: 'GND (-)' },
      { name: '2', x: 37, y: 84, kind: 'pwm', label: 'Signal (+)' },
    ],
  },
  {
    type: 'servo',
    name: 'Micro Servo (SG90)',
    shortName: 'Servo SG90',
    category: 'Output & Displays',
    source: 'Wokwi',
    description: 'Aktuator servo presisi 0°–180° dikendalikan sinyal PWM (library Servo.h).',
    wokwiTag: 'wokwi-servo',
    width: 170,
    height: 120,
    defaultProps: { angle: 90 },
    pins: [
      { name: 'GND', x: 0, y: 50, kind: 'gnd' },
      { name: 'V+', x: 0, y: 59.5, kind: 'power' },
      { name: 'PWM', x: 0, y: 69, kind: 'pwm' },
    ],
  },
  {
    type: 'lcd1602',
    name: 'LCD 16x2 (I2C)',
    shortName: 'LCD 16x2',
    category: 'Output & Displays',
    source: 'Wokwi',
    description: 'Layar karakter 16 kolom × 2 baris dengan antarmuka I2C (SDA/SCL).',
    wokwiTag: 'wokwi-lcd1602',
    width: 306,
    height: 138,
    defaultProps: { pins: 'i2c', background: 'green' },
    pins: [
      { name: 'GND', x: 4, y: 32, kind: 'gnd' },
      { name: 'VCC', x: 4, y: 41.5, kind: 'power' },
      { name: 'SDA', x: 4, y: 51, kind: 'i2c' },
      { name: 'SCL', x: 4, y: 60.5, kind: 'i2c' },
    ],
  },
  {
    type: '7segment',
    name: '7-Segment Display',
    shortName: '7-Seg',
    category: 'Output & Displays',
    source: 'Wokwi',
    description: 'Penampil angka 7-segmen LED untuk counter, timer, dan indikator digital.',
    wokwiTag: 'wokwi-7segment',
    width: 52,
    height: 82,
    defaultProps: { color: 'red' },
    pins: [
      { name: 'G', x: 6, y: 3, kind: 'passive' },
      { name: 'F', x: 16, y: 3, kind: 'passive' },
      { name: 'COM.1', x: 25, y: 3, kind: 'gnd' },
      { name: 'A', x: 35, y: 3, kind: 'passive' },
      { name: 'B', x: 44, y: 3, kind: 'passive' },
      { name: 'E', x: 6, y: 78, kind: 'passive' },
      { name: 'D', x: 16, y: 78, kind: 'passive' },
      { name: 'COM.2', x: 25, y: 78, kind: 'gnd' },
      { name: 'C', x: 35, y: 78, kind: 'passive' },
      { name: 'DP', x: 44, y: 78, kind: 'passive' },
    ],
  },
  {
    type: 'dc-motor',
    name: 'DC Motor (Brushed)',
    shortName: 'DC Motor',
    category: 'Output & Displays',
    source: 'Tinkercad',
    description: 'Motor listrik DC berputar searah/berlawanan jarum jam tergantung polaritas tegangan.',
    width: 96,
    height: 76,
    defaultProps: {},
    pins: [
      { name: 'T1', x: 10, y: 68, kind: 'passive', label: 'Terminal 1 (-)' },
      { name: 'T2', x: 86, y: 68, kind: 'passive', label: 'Terminal 2 (+)' },
    ],
  },
  {
    type: 'light-bulb',
    name: 'Incandescent Light Bulb',
    shortName: 'Bulb',
    category: 'Output & Displays',
    source: 'Tinkercad',
    description: 'Lampu pijar filamen DC yang berpijar proporsional terhadap tegangan terminal.',
    width: 68,
    height: 88,
    defaultProps: {},
    pins: [
      { name: '1', x: 22, y: 82, kind: 'passive' },
      { name: '2', x: 46, y: 82, kind: 'passive' },
    ],
  },

  // =========================================================================
  // 6. POWER & EVERYDAY (Tinkercad Power Category)
  // =========================================================================
  {
    type: 'battery-9v',
    name: '9V Battery',
    shortName: '9V Batt',
    category: 'Power & Everyday',
    source: 'Tinkercad',
    description: 'Baterai kotak 9V DC standar untuk catu daya rangkaian breadboard & motor.',
    width: 72,
    height: 114,
    defaultProps: { voltage: 9 },
    pins: [
      { name: '+', x: 22, y: 6, kind: 'power', label: 'Positive (+9V)' },
      { name: '-', x: 50, y: 6, kind: 'gnd', label: 'Negative (0V)' },
    ],
  },
  {
    type: 'battery-aa-pack',
    name: '3V / 4.5V AA Battery Pack',
    shortName: 'AA Pack',
    category: 'Power & Everyday',
    source: 'Tinkercad',
    description: 'Paket baterai AA seri (dapat diatur 1.5V, 3V, 4.5V, atau 6V).',
    width: 82,
    height: 106,
    defaultProps: { voltage: 4.5 },
    pins: [
      { name: '+', x: 24, y: 6, kind: 'power' },
      { name: '-', x: 58, y: 6, kind: 'gnd' },
    ],
  },
  {
    type: 'battery-coin-3v',
    name: 'Coin Cell 3V (CR2032)',
    shortName: '3V Coin',
    category: 'Power & Everyday',
    source: 'Tinkercad',
    description: 'Baterai kancing lithium 3V yang aman untuk menyalakan LED langsung.',
    width: 68,
    height: 76,
    defaultProps: { voltage: 3 },
    pins: [
      { name: '+', x: 22, y: 70, kind: 'power' },
      { name: '-', x: 46, y: 70, kind: 'gnd' },
    ],
  },
  {
    type: 'solar-cell',
    name: 'Solar Cell Panel (5V)',
    shortName: 'Solar Cell',
    category: 'Power & Everyday',
    source: 'Tinkercad',
    description: 'Sel surya fotovoltaik; tegangan keluaran mengikuti intensitas cahaya matahari.',
    width: 118,
    height: 78,
    defaultProps: { sunlight: 85 },
    pins: [
      { name: '+', x: 34, y: 74, kind: 'power' },
      { name: '-', x: 84, y: 74, kind: 'gnd' },
    ],
  },
  {
    type: 'potato-battery',
    name: 'Potato / Lemon Battery',
    shortName: 'Bio Cell',
    category: 'Power & Everyday',
    source: 'Tinkercad',
    description: 'Sel elektrokimia Zn-Cu alami (~0.9V per sel) untuk eksperimen energi alternatif.',
    width: 88,
    height: 68,
    defaultProps: { voltage: 0.9 },
    pins: [
      { name: '+', x: 24, y: 12, kind: 'power', label: 'Copper (+)' },
      { name: '-', x: 64, y: 12, kind: 'gnd', label: 'Zinc (-)' },
    ],
  },

  // =========================================================================
  // 7. INSTRUMENTS (Tinkercad + BenchTwin)
  // =========================================================================
  {
    type: 'multimeter',
    name: 'Digital Multimeter',
    shortName: 'Multimeter',
    category: 'Instruments',
    source: 'BenchTwin',
    description: 'Alat ukur digital untuk membaca Tegangan (V), Arus (mA), atau Resistansi (Ω).',
    width: 112,
    height: 158,
    defaultProps: { mode: 'V' },
    pins: [
      { name: 'COM', x: 32, y: 148, kind: 'gnd', label: 'Black Probe (-)' },
      { name: 'V', x: 80, y: 148, kind: 'analog', label: 'Red Probe (+)' },
    ],
  },
  {
    type: 'power-supply',
    name: 'Bench DC Power Supply',
    shortName: 'DC PSU',
    category: 'Instruments',
    source: 'BenchTwin',
    description: 'Catu daya meja variabel 0–24V DC dengan tampilan tegangan & arus beban live.',
    width: 156,
    height: 108,
    defaultProps: { voltage: 5.0, enabled: true },
    pins: [
      { name: '-', x: 46, y: 98, kind: 'gnd', label: 'Negative (-)' },
      { name: '+', x: 110, y: 98, kind: 'power', label: 'Positive (+)' },
    ],
  },
  {
    type: 'oscilloscope',
    name: 'Live Oscilloscope',
    shortName: 'Oscilloscope',
    category: 'Instruments',
    source: 'BenchTwin',
    description: 'Osiloskop real-time untuk mengamati gelombang sinyal PWM, 555 timer, dan sensor.',
    width: 196,
    height: 132,
    defaultProps: { timebaseMs: 50 },
    pins: [
      { name: 'GND', x: 48, y: 124, kind: 'gnd', label: 'Ground Ref' },
      { name: 'CH1', x: 148, y: 124, kind: 'analog', label: 'Channel 1 Probe' },
    ],
  },

  // =========================================================================
  // 8. POWER CONTROL & LOGIC ICs
  // =========================================================================
  {
    type: 'npn-transistor',
    name: 'NPN Transistor (2N2222)',
    shortName: 'NPN BJT',
    category: 'ICs & Logic',
    source: 'Tinkercad',
    description: 'Transistor saklar/penguat (Collector, Base, Emitter). Base HIGH mengalirkan C ke E.',
    width: 56,
    height: 58,
    defaultProps: {},
    pins: [
      { name: 'C', x: 12, y: 52, kind: 'passive', label: 'Collector' },
      { name: 'B', x: 28, y: 52, kind: 'gpio', label: 'Base' },
      { name: 'E', x: 44, y: 52, kind: 'passive', label: 'Emitter' },
    ],
  },
  {
    type: 'relay-spdt',
    name: 'Relay SPDT (5V Coil)',
    shortName: 'Relay 5V',
    category: 'ICs & Logic',
    source: 'Wokwi',
    description: 'Relai elektromagnetik 5V untuk memisahkan rangkaian kendali dan beban daya.',
    wokwiTag: 'wokwi-ks2e-m-dc5',
    width: 82,
    height: 44,
    defaultProps: {},
    pins: [
      { name: 'NO2', x: 9.5, y: 4, kind: 'passive' },
      { name: 'NC2', x: 29.5, y: 4, kind: 'passive' },
      { name: 'P2', x: 49.5, y: 4, kind: 'passive' },
      { name: 'COIL2', x: 70.5, y: 4, kind: 'gnd' },
      { name: 'NO1', x: 9.5, y: 38, kind: 'passive' },
      { name: 'NC1', x: 29.5, y: 38, kind: 'passive' },
      { name: 'P1', x: 49.5, y: 38, kind: 'passive' },
      { name: 'COIL1', x: 70.5, y: 38, kind: 'power' },
    ],
  },
  {
    type: 'ic-555',
    name: '555 Timer IC',
    shortName: 'NE555',
    category: 'ICs & Logic',
    source: 'Tinkercad',
    description: 'IC osilator klasik 555 menghasilkan sinyal kotak (OUT) untuk kedip LED & clock.',
    width: 88,
    height: 60,
    defaultProps: { freqHz: 2.0 },
    pins: [
      { name: 'GND', x: 14, y: 56, kind: 'gnd' },
      { name: 'TRIG', x: 34, y: 56, kind: 'gpio' },
      { name: 'OUT', x: 54, y: 56, kind: 'pwm' },
      { name: 'RST', x: 74, y: 56, kind: 'gpio' },
      { name: 'VCC', x: 14, y: 4, kind: 'power' },
      { name: 'DIS', x: 34, y: 4, kind: 'passive' },
      { name: 'THR', x: 54, y: 4, kind: 'analog' },
      { name: 'CTRL', x: 74, y: 4, kind: 'analog' },
    ],
  },
  {
    type: 'ic-74hc08',
    name: '74HC08 Quad AND Gate',
    shortName: '74HC08 AND',
    category: 'ICs & Logic',
    source: 'Tinkercad',
    description: 'Gerbang logika AND (OUT = A & B). Output HIGH hanya jika kedua input HIGH.',
    width: 96,
    height: 60,
    defaultProps: {},
    pins: [
      { name: '1A', x: 14, y: 56, kind: 'gpio' },
      { name: '1B', x: 34, y: 56, kind: 'gpio' },
      { name: '1Y', x: 54, y: 56, kind: 'gpio', label: 'Output (1A AND 1B)' },
      { name: 'GND', x: 82, y: 56, kind: 'gnd' },
      { name: 'VCC', x: 14, y: 4, kind: 'power' },
      { name: '2A', x: 42, y: 4, kind: 'gpio' },
      { name: '2B', x: 62, y: 4, kind: 'gpio' },
      { name: '2Y', x: 82, y: 4, kind: 'gpio', label: 'Output (2A AND 2B)' },
    ],
  },
  {
    type: 'ic-74hc32',
    name: '74HC32 Quad OR Gate',
    shortName: '74HC32 OR',
    category: 'ICs & Logic',
    source: 'Tinkercad',
    description: 'Gerbang logika OR (OUT = A | B). Output HIGH jika salah satu atau kedua input HIGH.',
    width: 96,
    height: 60,
    defaultProps: {},
    pins: [
      { name: '1A', x: 14, y: 56, kind: 'gpio' },
      { name: '1B', x: 34, y: 56, kind: 'gpio' },
      { name: '1Y', x: 54, y: 56, kind: 'gpio', label: 'Output (1A OR 1B)' },
      { name: 'GND', x: 82, y: 56, kind: 'gnd' },
      { name: 'VCC', x: 14, y: 4, kind: 'power' },
      { name: '2A', x: 42, y: 4, kind: 'gpio' },
      { name: '2B', x: 62, y: 4, kind: 'gpio' },
      { name: '2Y', x: 82, y: 4, kind: 'gpio', label: 'Output (2A OR 2B)' },
    ],
  },
  {
    type: 'ic-74hc04',
    name: '74HC04 Hex Inverter (NOT)',
    shortName: '74HC04 NOT',
    category: 'ICs & Logic',
    source: 'Tinkercad',
    description: 'Gerbang logika NOT (OUT = !IN). Membalik status logika HIGH menjadi LOW.',
    width: 96,
    height: 60,
    defaultProps: {},
    pins: [
      { name: '1A', x: 16, y: 56, kind: 'gpio' },
      { name: '1Y', x: 40, y: 56, kind: 'gpio', label: 'Output (!1A)' },
      { name: 'GND', x: 82, y: 56, kind: 'gnd' },
      { name: 'VCC', x: 16, y: 4, kind: 'power' },
      { name: '2A', x: 48, y: 4, kind: 'gpio' },
      { name: '2Y', x: 82, y: 4, kind: 'gpio', label: 'Output (!2A)' },
    ],
  },
  {
    type: 'ic-74hc00',
    name: '74HC00 Quad NAND Gate',
    shortName: '74HC00 NAND',
    category: 'ICs & Logic',
    source: 'Tinkercad',
    description: 'Gerbang logika universal NAND (OUT = !(A & B)).',
    width: 96,
    height: 60,
    defaultProps: {},
    pins: [
      { name: '1A', x: 14, y: 56, kind: 'gpio' },
      { name: '1B', x: 34, y: 56, kind: 'gpio' },
      { name: '1Y', x: 54, y: 56, kind: 'gpio', label: 'Output (!(1A & 1B))' },
      { name: 'GND', x: 82, y: 56, kind: 'gnd' },
      { name: 'VCC', x: 14, y: 4, kind: 'power' },
      { name: '2A', x: 42, y: 4, kind: 'gpio' },
      { name: '2B', x: 62, y: 4, kind: 'gpio' },
      { name: '2Y', x: 82, y: 4, kind: 'gpio', label: 'Output (!(2A & 2B))' },
    ],
  },
];

export const CATALOG_MAP: Record<string, ComponentCatalogItem> = Object.fromEntries(
  COMPONENT_CATALOG.map((item) => [item.type, item])
);

// =========================================================================
// 6 READY-TO-RUN INTERACTIVE STARTER TEMPLATES
// =========================================================================
export const CIRCUIT_TEMPLATES: CircuitTemplate[] = [
  {
    id: 'esp32-blink-dimmer',
    name: 'ESP32 Smart Blink & PWM Dimmer',
    subtitle: 'ESP32 DevKit V1 + Breadboard + LED + Button + Potentiometer',
    boardBadge: 'ESP32',
    description:
      'Rangkaian starter ESP32: putar Potentiometer untuk mengatur kecepatan & kecerahan PWM LED, atau tekan tombol untuk menyalakan mode turbo + log Serial Monitor.',
    components: [
      { id: 'mcu1', type: 'esp32-devkit-v1', label: 'ESP32 #1', x: 70, y: 120, rotation: 0, props: {} },
      { id: 'bb1', type: 'breadboard-small', label: 'Breadboard', x: 240, y: 120, rotation: 0, props: {} },
      { id: 'r1', type: 'resistor', label: 'R1 (220Ω)', x: 300, y: 180, rotation: 0, props: { value: '220' } },
      { id: 'led1', type: 'led', label: 'LED Status', x: 390, y: 144, rotation: 0, props: { color: 'cyan' } },
      { id: 'led2', type: 'led', label: 'LED PWM', x: 465, y: 144, rotation: 0, props: { color: 'yellow' } },
      { id: 'r2', type: 'resistor', label: 'R2 (220Ω)', x: 472, y: 196, rotation: 0, props: { value: '220' } },
      { id: 'btn1', type: 'pushbutton', label: 'Tombol Boost', x: 545, y: 182, rotation: 0, props: { color: 'green', pressed: false } },
      { id: 'pot1', type: 'potentiometer', label: 'Dimmer Pot', x: 265, y: 365, rotation: 0, props: { value: 65, min: 0, max: 100 } },
      { id: 'dmm1', type: 'multimeter', label: 'Multimeter', x: 675, y: 135, rotation: 0, props: { mode: 'V' } },
    ],
    wires: [
      // Power rails on breadboard from ESP32 3V3 & GND
      { id: 'w1', fromCompId: 'mcu1', fromPin: '3V3', toCompId: 'bb1', toPin: 'bp_1', color: '#ef4444' },
      { id: 'w2', fromCompId: 'mcu1', fromPin: 'GND.1', toCompId: 'bb1', toPin: 'bn_1', color: '#1e293b' },
      // LED1 on D2 -> R1 -> LED1 -> GND rail
      { id: 'w3', fromCompId: 'mcu1', fromPin: 'D2', toCompId: 'r1', toPin: '1', color: '#0ea5e9' },
      { id: 'w4', fromCompId: 'r1', fromPin: '2', toCompId: 'led1', toPin: 'A', color: '#0ea5e9' },
      { id: 'w5', fromCompId: 'led1', fromPin: 'C', toCompId: 'bb1', toPin: 'bn_6', color: '#1e293b' },
      // LED2 PWM on D4 -> LED2 -> R2 -> GND rail
      { id: 'w6', fromCompId: 'mcu1', fromPin: 'D4', toCompId: 'led2', toPin: 'A', color: '#f59e0b' },
      { id: 'w7', fromCompId: 'led2', fromPin: 'C', toCompId: 'r2', toPin: '1', color: '#f59e0b' },
      { id: 'w8', fromCompId: 'r2', fromPin: '2', toCompId: 'bb1', toPin: 'bn_15', color: '#1e293b' },
      // Pushbutton on D15 -> GND (INPUT_PULLUP)
      { id: 'w9', fromCompId: 'mcu1', fromPin: 'D15', toCompId: 'btn1', toPin: '1.l', color: '#10b981' },
      { id: 'w10', fromCompId: 'btn1', fromPin: '2.r', toCompId: 'bb1', toPin: 'bn_22', color: '#1e293b' },
      // Potentiometer to 3V3, GND, and D34 (ADC)
      { id: 'w11', fromCompId: 'pot1', fromPin: 'VCC', toCompId: 'bb1', toPin: 'bp_4', color: '#ef4444' },
      { id: 'w12', fromCompId: 'pot1', fromPin: 'GND', toCompId: 'bb1', toPin: 'bn_4', color: '#1e293b' },
      { id: 'w13', fromCompId: 'pot1', fromPin: 'SIG', toCompId: 'mcu1', toPin: 'D34', color: '#f97316' },
      // Multimeter probing LED2 anode vs GND
      { id: 'w14', fromCompId: 'dmm1', fromPin: 'V', toCompId: 'led2', toPin: 'A', color: '#ef4444' },
      { id: 'w15', fromCompId: 'dmm1', fromPin: 'COM', toCompId: 'bb1', toPin: 'bn_25', color: '#1e293b' },
    ],
    code: `// ESP32 Smart Blink & PWM Dimmer
#define LED_STATUS 2
#define LED_PWM 4
#define BTN_PIN 15
#define POT_PIN 34

int tick = 0;

void setup() {
  Serial.begin(115200);
  pinMode(LED_STATUS, OUTPUT);
  pinMode(LED_PWM, OUTPUT);
  pinMode(BTN_PIN, INPUT_PULLUP);
  Serial.println("ESP32 Tinkering Lab siap!");
}

void loop() {
  int potVal = analogRead(POT_PIN); // 0..4095
  int pwm = map(potVal, 0, 4095, 25, 255);
  bool pressed = (digitalRead(BTN_PIN) == LOW);

  analogWrite(LED_PWM, pressed ? 255 : pwm);
  digitalWrite(LED_STATUS, (tick % 2 == 0) ? HIGH : LOW);

  Serial.print("ADC=");
  Serial.print(potVal);
  Serial.print(" | PWM=");
  Serial.print(pwm);
  Serial.print(" | Button=");
  Serial.println(pressed ? "PRESSED" : "IDLE");

  tick++;
  delay(pressed ? 180 : 450);
}`,
  },

  {
    id: 'esp32-weather-lcd',
    name: 'ESP32 IoT Weather Station (DHT22 + LCD)',
    subtitle: 'ESP32 + Sensor Suhu DHT22 + LCD 16x2 I2C + Alarm Buzzer',
    boardBadge: 'ESP32',
    description:
      'Geser slider Suhu & Kelembapan pada inspektor DHT22: layar LCD 16x2 memperbarui bacaan real-time dan membunyikan alarm jika suhu > 35°C.',
    components: [
      { id: 'mcu1', type: 'esp32-devkit-v1', label: 'ESP32 Weather', x: 75, y: 120, rotation: 0, props: {} },
      { id: 'dht1', type: 'dht22', label: 'DHT22 Sensor', x: 265, y: 105, rotation: 0, props: { temperature: 28.4, humidity: 62 } },
      { id: 'lcd1', type: 'lcd1602', label: 'LCD 16x2 I2C', x: 405, y: 90, rotation: 0, props: { pins: 'i2c', background: 'green' } },
      { id: 'buz1', type: 'buzzer', label: 'Alarm Buzzer', x: 420, y: 270, rotation: 0, props: {} },
      { id: 'led1', type: 'led', label: 'LED Overheat', x: 545, y: 295, rotation: 0, props: { color: 'red' } },
      { id: 'r1', type: 'resistor', label: 'R1 (220Ω)', x: 605, y: 332, rotation: 0, props: { value: '220' } },
    ],
    wires: [
      { id: 'w1', fromCompId: 'mcu1', fromPin: '3V3', toCompId: 'dht1', toPin: 'VCC', color: '#ef4444' },
      { id: 'w2', fromCompId: 'mcu1', fromPin: 'GND.1', toCompId: 'dht1', toPin: 'GND', color: '#1e293b' },
      { id: 'w3', fromCompId: 'mcu1', fromPin: 'D15', toCompId: 'dht1', toPin: 'SDA', color: '#10b981' },
      { id: 'w4', fromCompId: 'mcu1', fromPin: '3V3', toCompId: 'lcd1', toPin: 'VCC', color: '#ef4444' },
      { id: 'w5', fromCompId: 'mcu1', fromPin: 'GND.1', toCompId: 'lcd1', toPin: 'GND', color: '#1e293b' },
      { id: 'w6', fromCompId: 'mcu1', fromPin: 'D21', toCompId: 'lcd1', toPin: 'SDA', color: '#f59e0b' },
      { id: 'w7', fromCompId: 'mcu1', fromPin: 'D22', toCompId: 'lcd1', toPin: 'SCL', color: '#a855f7' },
      { id: 'w8', fromCompId: 'mcu1', fromPin: 'D18', toCompId: 'buz1', toPin: '2', color: '#0ea5e9' },
      { id: 'w9', fromCompId: 'mcu1', fromPin: 'GND.1', toCompId: 'buz1', toPin: '1', color: '#1e293b' },
      { id: 'w10', fromCompId: 'mcu1', fromPin: 'D19', toCompId: 'led1', toPin: 'A', color: '#ef4444' },
      { id: 'w11', fromCompId: 'led1', fromPin: 'C', toCompId: 'r1', toPin: '1', color: '#f97316' },
      { id: 'w12', fromCompId: 'r1', fromPin: '2', toCompId: 'mcu1', toPin: 'GND.1', color: '#1e293b' },
    ],
    code: `// ESP32 Weather Station + LCD 16x2 I2C
#include <LiquidCrystal_I2C.h>
#include <DHT.h>

#define DHTPIN 15
#define BUZZER_PIN 18
#define ALERT_LED 19

DHT dht(DHTPIN, DHT22);
LiquidCrystal_I2C lcd(0x27, 16, 2);

void setup() {
  Serial.begin(115200);
  pinMode(ALERT_LED, OUTPUT);
  lcd.init();
  lcd.backlight();
  Serial.println("ESP32 Weather Station Aktif");
}

void loop() {
  float t = dht.readTemperature();
  float h = dht.readHumidity();

  lcd.setCursor(0, 0);
  lcd.print("Temp: ");
  lcd.print(t);
  lcd.print(" C   ");

  lcd.setCursor(0, 1);
  lcd.print("Hum : ");
  lcd.print(h);
  lcd.print(" %   ");

  if (t > 35.0) {
    digitalWrite(ALERT_LED, HIGH);
    tone(BUZZER_PIN, 1200);
    Serial.println("PERINGATAN: Suhu ruang tinggi!");
  } else {
    digitalWrite(ALERT_LED, LOW);
    noTone(BUZZER_PIN);
    Serial.print("Suhu=");
    Serial.print(t);
    Serial.print("C, RH=");
    Serial.print(h);
    Serial.println("%");
  }
  delay(600);
}`,
  },

  {
    id: 'esp32-radar-servo',
    name: 'ESP32 Ultrasonic Gate + Servo SG90',
    subtitle: 'ESP32 + HC-SR04 Distance Sensor + Servo SG90 + Status LED',
    boardBadge: 'ESP32',
    description:
      'Ubah jarak objek pada HC-SR04 di inspektor: jika objek lebih dekat dari 30 cm, palang Servo otomatis membuka ke 90° dan LED hijau menyala.',
    components: [
      { id: 'mcu1', type: 'esp32-devkit-v1', label: 'ESP32 Gate', x: 75, y: 120, rotation: 0, props: {} },
      { id: 'sonar1', type: 'hc-sr04', label: 'HC-SR04 Radar', x: 265, y: 95, rotation: 0, props: { distanceCm: 22 } },
      { id: 'srv1', type: 'servo', label: 'Palang Servo', x: 500, y: 115, rotation: 0, props: { angle: 0 } },
      { id: 'led1', type: 'led', label: 'LED Terbuka', x: 320, y: 295, rotation: 0, props: { color: 'green' } },
      { id: 'r1', type: 'resistor', label: 'R1 (220Ω)', x: 375, y: 332, rotation: 0, props: { value: '220' } },
      { id: 'osc1', type: 'oscilloscope', label: 'PWM Scope', x: 490, y: 270, rotation: 0, props: { timebaseMs: 50 } },
    ],
    wires: [
      { id: 'w1', fromCompId: 'mcu1', fromPin: 'VIN', toCompId: 'sonar1', toPin: 'VCC', color: '#ef4444' },
      { id: 'w2', fromCompId: 'mcu1', fromPin: 'GND.1', toCompId: 'sonar1', toPin: 'GND', color: '#1e293b' },
      { id: 'w3', fromCompId: 'mcu1', fromPin: 'D5', toCompId: 'sonar1', toPin: 'TRIG', color: '#f59e0b' },
      { id: 'w4', fromCompId: 'mcu1', fromPin: 'D18', toCompId: 'sonar1', toPin: 'ECHO', color: '#0ea5e9' },
      { id: 'w5', fromCompId: 'mcu1', fromPin: 'VIN', toCompId: 'srv1', toPin: 'V+', color: '#ef4444' },
      { id: 'w6', fromCompId: 'mcu1', fromPin: 'GND.1', toCompId: 'srv1', toPin: 'GND', color: '#1e293b' },
      { id: 'w7', fromCompId: 'mcu1', fromPin: 'D13', toCompId: 'srv1', toPin: 'PWM', color: '#a855f7' },
      { id: 'w8', fromCompId: 'mcu1', fromPin: 'D2', toCompId: 'led1', toPin: 'A', color: '#10b981' },
      { id: 'w9', fromCompId: 'led1', fromPin: 'C', toCompId: 'r1', toPin: '1', color: '#10b981' },
      { id: 'w10', fromCompId: 'r1', fromPin: '2', toCompId: 'mcu1', toPin: 'GND.1', color: '#1e293b' },
      { id: 'w11', fromCompId: 'osc1', fromPin: 'CH1', toCompId: 'srv1', toPin: 'PWM', color: '#a855f7' },
      { id: 'w12', fromCompId: 'osc1', fromPin: 'GND', toCompId: 'mcu1', toPin: 'GND.1', color: '#1e293b' },
    ],
    code: `// ESP32 Ultrasonic Smart Gate
#include <Servo.h>

#define TRIG_PIN 5
#define ECHO_PIN 18
#define SERVO_PIN 13
#define LED_OPEN 2

Servo gateServo;

void setup() {
  Serial.begin(115200);
  pinMode(TRIG_PIN, OUTPUT);
  pinMode(ECHO_PIN, INPUT);
  pinMode(LED_OPEN, OUTPUT);
  gateServo.attach(SERVO_PIN);
  Serial.println("Radar Ultrasonik + Servo Siap!");
}

void loop() {
  digitalWrite(TRIG_PIN, LOW);
  digitalWrite(TRIG_PIN, HIGH);
  digitalWrite(TRIG_PIN, LOW);
  long duration = pulseIn(ECHO_PIN, HIGH);
  float distCm = duration * 0.034 / 2.0;

  if (distCm < 30.0) {
    gateServo.write(95);
    digitalWrite(LED_OPEN, HIGH);
    Serial.print("TERBUKA - Jarak: ");
  } else {
    gateServo.write(10);
    digitalWrite(LED_OPEN, LOW);
    Serial.print("TERTUTUP - Jarak: ");
  }
  Serial.print(distCm);
  Serial.println(" cm");
  delay(400);
}`,
  },

  {
    id: 'arduino-neopixel-traffic',
    name: 'Arduino Uno Traffic Light & NeoPixel Ring',
    subtitle: 'Arduino Uno R3 + 3 Traffic LEDs + NeoPixel Ring 12',
    boardBadge: 'Arduino Uno',
    description:
      'Simulasi lampu lalu lintas klasik Arduino Uno 5V dipadukan dengan animasi cincin warna NeoPixel 12-LED.',
    components: [
      { id: 'uno1', type: 'arduino-uno', label: 'Arduino Uno', x: 60, y: 120, rotation: 0, props: {} },
      { id: 'ledR', type: 'led', label: 'Merah', x: 400, y: 100, rotation: 0, props: { color: 'red' } },
      { id: 'ledY', type: 'led', label: 'Kuning', x: 465, y: 100, rotation: 0, props: { color: 'yellow' } },
      { id: 'ledG', type: 'led', label: 'Hijau', x: 530, y: 100, rotation: 0, props: { color: 'green' } },
      { id: 'r1', type: 'resistor', label: 'R1 (220Ω)', x: 402, y: 175, rotation: 0, props: { value: '220' } },
      { id: 'r2', type: 'resistor', label: 'R2 (220Ω)', x: 467, y: 175, rotation: 0, props: { value: '220' } },
      { id: 'r3', type: 'resistor', label: 'R3 (220Ω)', x: 532, y: 175, rotation: 0, props: { value: '220' } },
      { id: 'ring1', type: 'neopixel-ring', label: 'NeoPixel 12', x: 430, y: 235, rotation: 0, props: { pixels: 12 } },
    ],
    wires: [
      { id: 'w1', fromCompId: 'uno1', fromPin: '13', toCompId: 'ledR', toPin: 'A', color: '#ef4444' },
      { id: 'w2', fromCompId: 'ledR', fromPin: 'C', toCompId: 'r1', toPin: '1', color: '#ef4444' },
      { id: 'w3', fromCompId: 'r1', fromPin: '2', toCompId: 'uno1', toPin: 'GND.1', color: '#1e293b' },
      { id: 'w4', fromCompId: 'uno1', fromPin: '12', toCompId: 'ledY', toPin: 'A', color: '#f59e0b' },
      { id: 'w5', fromCompId: 'ledY', fromPin: 'C', toCompId: 'r2', toPin: '1', color: '#f59e0b' },
      { id: 'w6', fromCompId: 'r2', fromPin: '2', toCompId: 'uno1', toPin: 'GND.1', color: '#1e293b' },
      { id: 'w7', fromCompId: 'uno1', fromPin: '11', toCompId: 'ledG', toPin: 'A', color: '#10b981' },
      { id: 'w8', fromCompId: 'ledG', fromPin: 'C', toCompId: 'r3', toPin: '1', color: '#10b981' },
      { id: 'w9', fromCompId: 'r3', fromPin: '2', toCompId: 'uno1', toPin: 'GND.1', color: '#1e293b' },
      { id: 'w10', fromCompId: 'uno1', fromPin: '5V', toCompId: 'ring1', toPin: 'VCC', color: '#ef4444' },
      { id: 'w11', fromCompId: 'uno1', fromPin: 'GND.2', toCompId: 'ring1', toPin: 'GND', color: '#1e293b' },
      { id: 'w12', fromCompId: 'uno1', fromPin: '6', toCompId: 'ring1', toPin: 'DIN', color: '#0ea5e9' },
    ],
    code: `// Arduino Uno Traffic Light + NeoPixel Ring
#include <Adafruit_NeoPixel.h>

#define LED_R 13
#define LED_Y 12
#define LED_G 11
#define NEO_PIN 6

Adafruit_NeoPixel ring(12, NEO_PIN);
int phase = 0;

void setup() {
  Serial.begin(9600);
  pinMode(LED_R, OUTPUT);
  pinMode(LED_Y, OUTPUT);
  pinMode(LED_G, OUTPUT);
  ring.begin();
}

void loop() {
  int p = phase % 3;
  digitalWrite(LED_R, p == 0 ? HIGH : LOW);
  digitalWrite(LED_Y, p == 1 ? HIGH : LOW);
  digitalWrite(LED_G, p == 2 ? HIGH : LOW);

  for (int i = 0; i < 12; i++) {
    if (p == 0) ring.setPixelColor(i, 255, 40, 40);
    if (p == 1) ring.setPixelColor(i, 255, 190, 20);
    if (p == 2) ring.setPixelColor(i, 20, 230, 120);
  }
  ring.show();

  if (p == 0) Serial.println("Lampu: MERAH (Berhenti)");
  if (p == 1) Serial.println("Lampu: KUNING (Siap-siap)");
  if (p == 2) Serial.println("Lampu: HIJAU (Jalan)");

  phase++;
  delay(800);
}`,
  },

  {
    id: 'tinkercad-basic-dc',
    name: 'Tinkercad Basic DC Circuit Lab',
    subtitle: '9V Battery + Slide Switch + LED + DC Motor + Bulb + Multimeter',
    boardBadge: 'DC Analog',
    description:
      'Eksperimen Hukum Ohm murni tanpa kode! Geser saklar untuk menghidupkan LED, motor DC berputar, lampu pijar, serta pantau tegangan di Multimeter.',
    components: [
      { id: 'bat1', type: 'battery-9v', label: 'Baterai 9V', x: 75, y: 165, rotation: 0, props: { voltage: 9 } },
      { id: 'sw1', type: 'slide-switch', label: 'Saklar Utama', x: 195, y: 145, rotation: 0, props: { value: 1 } },
      { id: 'bb1', type: 'breadboard-mini', label: 'Mini Board', x: 265, y: 145, rotation: 0, props: {} },
      { id: 'r1', type: 'resistor', label: 'R1 (330Ω)', x: 295, y: 105, rotation: 0, props: { value: '330' } },
      { id: 'led1', type: 'led', label: 'LED Indikator', x: 385, y: 80, rotation: 0, props: { color: 'green' } },
      { id: 'mot1', type: 'dc-motor', label: 'Motor DC', x: 545, y: 105, rotation: 0, props: {} },
      { id: 'bulb1', type: 'light-bulb', label: 'Lampu Pijar', x: 560, y: 225, rotation: 0, props: {} },
      { id: 'dmm1', type: 'multimeter', label: 'Voltmeter', x: 685, y: 145, rotation: 0, props: { mode: 'V' } },
    ],
    wires: [
      { id: 'w1', fromCompId: 'bat1', fromPin: '+', toCompId: 'sw1', toPin: '2', color: '#ef4444' },
      { id: 'w2', fromCompId: 'sw1', fromPin: '3', toCompId: 'bb1', toPin: 'a1', color: '#ef4444' },
      { id: 'w3', fromCompId: 'bat1', fromPin: '-', toCompId: 'bb1', toPin: 'j1', color: '#1e293b' },
      { id: 'w4', fromCompId: 'bb1', fromPin: 'b1', toCompId: 'r1', toPin: '1', color: '#f59e0b' },
      { id: 'w5', fromCompId: 'r1', fromPin: '2', toCompId: 'led1', toPin: 'A', color: '#10b981' },
      { id: 'w6', fromCompId: 'led1', fromPin: 'C', toCompId: 'bb1', toPin: 'i1', color: '#1e293b' },
      { id: 'w7', fromCompId: 'bb1', fromPin: 'c1', toCompId: 'mot1', toPin: 'T2', color: '#ef4444' },
      { id: 'w8', fromCompId: 'mot1', fromPin: 'T1', toCompId: 'bb1', toPin: 'h1', color: '#1e293b' },
      { id: 'w9', fromCompId: 'bb1', fromPin: 'd1', toCompId: 'bulb1', toPin: '1', color: '#f97316' },
      { id: 'w10', fromCompId: 'bulb1', fromPin: '2', toCompId: 'bb1', toPin: 'g1', color: '#1e293b' },
      { id: 'w11', fromCompId: 'dmm1', fromPin: 'V', toCompId: 'bb1', toPin: 'e1', color: '#ef4444' },
      { id: 'w12', fromCompId: 'dmm1', fromPin: 'COM', toCompId: 'bb1', toPin: 'f1', color: '#1e293b' },
    ],
    code: `// Rangkaian DC Analog murni (tidak memerlukan mikrokontroler).
// Klik "Start Simulation", lalu klik Slide Switch untuk menyalakan/mematikan rangkaian!
// Coba ubah nilai R1 menjadi 10 Ohm untuk melihat peringatan Overcurrent LED.`,
  },

  {
    id: 'logic-555-oscilloscope',
    name: '555 Timer & Logic Gate Oscilloscope Bench',
    subtitle: 'Bench DC PSU 5V + NE555 + 74HC08 AND Gate + Oscilloscope',
    boardBadge: 'Digital IC',
    description:
      'Uji pulsa osilator IC 555 dan gerbang logika 74HC08 AND menggunakan Bench Power Supply 5V serta Osiloskop real-time.',
    components: [
      { id: 'psu1', type: 'power-supply', label: 'Bench PSU 5V', x: 60, y: 120, rotation: 0, props: { voltage: 5.0, enabled: true } },
      { id: 'ic555', type: 'ic-555', label: 'NE555 Clock', x: 265, y: 145, rotation: 0, props: { freqHz: 2.5 } },
      { id: 'icAnd', type: 'ic-74hc08', label: '74HC08 AND', x: 405, y: 145, rotation: 0, props: {} },
      { id: 'swEn', type: 'slide-switch', label: 'Enable Gate', x: 295, y: 265, rotation: 0, props: { value: 1 } },
      { id: 'r1', type: 'resistor', label: 'R1 (220Ω)', x: 535, y: 190, rotation: 0, props: { value: '220' } },
      { id: 'led1', type: 'led', label: 'LED Output', x: 615, y: 148, rotation: 0, props: { color: 'blue' } },
      { id: 'osc1', type: 'oscilloscope', label: 'Osiloskop CH1', x: 490, y: 265, rotation: 0, props: { timebaseMs: 50 } },
    ],
    wires: [
      { id: 'w1', fromCompId: 'psu1', fromPin: '+', toCompId: 'ic555', toPin: 'VCC', color: '#ef4444' },
      { id: 'w2', fromCompId: 'psu1', fromPin: '-', toCompId: 'ic555', toPin: 'GND', color: '#1e293b' },
      { id: 'w3', fromCompId: 'psu1', fromPin: '+', toCompId: 'icAnd', toPin: 'VCC', color: '#ef4444' },
      { id: 'w4', fromCompId: 'psu1', fromPin: '-', toCompId: 'icAnd', toPin: 'GND', color: '#1e293b' },
      { id: 'w5', fromCompId: 'ic555', fromPin: 'OUT', toCompId: 'icAnd', toPin: '1A', color: '#f59e0b' },
      { id: 'w6', fromCompId: 'psu1', fromPin: '+', toCompId: 'swEn', toPin: '2', color: '#ef4444' },
      { id: 'w7', fromCompId: 'swEn', fromPin: '3', toCompId: 'icAnd', toPin: '1B', color: '#10b981' },
      { id: 'w8', fromCompId: 'icAnd', fromPin: '1Y', toCompId: 'r1', toPin: '1', color: '#0ea5e9' },
      { id: 'w9', fromCompId: 'r1', fromPin: '2', toCompId: 'led1', toPin: 'A', color: '#0ea5e9' },
      { id: 'w10', fromCompId: 'led1', fromPin: 'C', toCompId: 'psu1', toPin: '-', color: '#1e293b' },
      { id: 'w11', fromCompId: 'osc1', fromPin: 'CH1', toCompId: 'icAnd', toPin: '1Y', color: '#0ea5e9' },
      { id: 'w12', fromCompId: 'osc1', fromPin: 'GND', toCompId: 'psu1', toPin: '-', color: '#1e293b' },
    ],
    code: `// Meja Uji Digital IC (NE555 + 74HC08 AND Gate + Osiloskop)
// Geser Slide Switch "Enable Gate" untuk memutus/menyambung sinyal clock 555 ke LED dan Osiloskop!`,
  },
];

// =========================================================================
// TINKERCAD-STYLE ORTHOGONAL WIRE ROUTING & ROUNDED FILLET PATH HELPERS
// =========================================================================

export function getPinWorldPosition(
  comp: PlacedComponent,
  pinName: string
): { x: number; y: number } | null {
  const def = CATALOG_MAP[comp.type];
  if (!def) return null;
  const pin = def.pins.find((p) => p.name === pinName);
  if (!pin) return null;

  const cx = def.width / 2;
  const cy = def.height / 2;
  const rad = ((comp.rotation % 360) * Math.PI) / 180;
  const dx = pin.x - cx;
  const dy = pin.y - cy;
  const rx = dx * Math.cos(rad) - dy * Math.sin(rad) + cx;
  const ry = dx * Math.sin(rad) + dy * Math.cos(rad) + cy;
  return { x: comp.x + rx, y: comp.y + ry };
}

/**
 * Remove duplicate or collinear redundant interior points so bend handles stay minimal & clean.
 */
export function simplifyPolylinePoints(points: WireWaypoint[]): WireWaypoint[] {
  if (points.length <= 2) return points;
  const dedup: WireWaypoint[] = [points[0]];
  for (let i = 1; i < points.length; i++) {
    const prev = dedup[dedup.length - 1];
    const cur = points[i];
    if (Math.hypot(cur.x - prev.x, cur.y - prev.y) >= 2) {
      dedup.push(cur);
    }
  }
  if (dedup.length <= 2) return dedup;
  const out: WireWaypoint[] = [dedup[0]];
  for (let i = 1; i < dedup.length - 1; i++) {
    const a = out[out.length - 1];
    const b = dedup[i];
    const c = dedup[i + 1];
    const area2 = Math.abs((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x));
    if (area2 > 1.5) {
      out.push(b);
    }
  }
  out.push(dedup[dedup.length - 1]);
  return out;
}

/**
 * Compute default Tinkercad-style 90-degree orthogonal waypoints for a wire if none are explicitly set.
 */
export function getEffectiveWirePoints(
  p1: WireWaypoint,
  p2: WireWaypoint,
  waypoints?: WireWaypoint[]
): WireWaypoint[] {
  if (waypoints && waypoints.length > 0) {
    return [p1, ...waypoints, p2];
  }
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  if (Math.abs(dx) < 6 || Math.abs(dy) < 6) {
    return [p1, p2];
  }
  const midX = Math.round((p1.x + dx * 0.5) / 6) * 6;
  return [
    p1,
    { x: midX, y: p1.y },
    { x: midX, y: p2.y },
    p2,
  ];
}

/**
 * Build a crisp SVG path with rounded quadratic corner fillets (Tinkercad aesthetic).
 */
export function buildOrthogonalRoundedWirePath(
  points: WireWaypoint[],
  cornerRadius = 10
): string {
  const pts = simplifyPolylinePoints(points);
  if (pts.length === 0) return '';
  if (pts.length === 1) return `M ${pts[0].x} ${pts[0].y}`;
  if (pts.length === 2) {
    return `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)} L ${pts[1].x.toFixed(1)} ${pts[1].y.toFixed(1)}`;
  }

  let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const prev = pts[i - 1];
    const curr = pts[i];
    const next = pts[i + 1];

    const v1x = curr.x - prev.x;
    const v1y = curr.y - prev.y;
    const len1 = Math.hypot(v1x, v1y);

    const v2x = next.x - curr.x;
    const v2y = next.y - curr.y;
    const len2 = Math.hypot(v2x, v2y);

    if (len1 < 1 || len2 < 1) {
      d += ` L ${curr.x.toFixed(1)} ${curr.y.toFixed(1)}`;
      continue;
    }

    const r = Math.min(cornerRadius, len1 * 0.45, len2 * 0.45);
    const beforeX = curr.x - (v1x / len1) * r;
    const beforeY = curr.y - (v1y / len1) * r;
    const afterX = curr.x + (v2x / len2) * r;
    const afterY = curr.y + (v2y / len2) * r;

    d += ` L ${beforeX.toFixed(1)} ${beforeY.toFixed(1)} Q ${curr.x.toFixed(1)} ${curr.y.toFixed(1)} ${afterX.toFixed(1)} ${afterY.toFixed(1)}`;
  }

  const last = pts[pts.length - 1];
  d += ` L ${last.x.toFixed(1)} ${last.y.toFixed(1)}`;
  return d;
}

/**
 * Determine outward pin exit direction (dx, dy) relative to component body so wires exit cleanly without cutting across boards.
 */
function getPinExitVector(comp: PlacedComponent, pinName: string): { dx: number; dy: number } {
  const def = CATALOG_MAP[comp.type];
  if (!def) return { dx: 0, dy: -1 };
  const pin = def.pins.find((p) => p.name === pinName);
  if (!pin) return { dx: 0, dy: -1 };

  const distLeft = pin.x;
  const distRight = def.width - pin.x;
  const distTop = pin.y;
  const distBottom = def.height - pin.y;
  const minDist = Math.min(distLeft, distRight, distTop, distBottom);

  let vx = 0;
  let vy = 0;
  if (minDist === distLeft) vx = -1;
  else if (minDist === distRight) vx = 1;
  else if (minDist === distTop) vy = -1;
  else vy = 1;

  const rad = ((comp.rotation % 360) * Math.PI) / 180;
  return {
    dx: Math.round(vx * Math.cos(rad) - vy * Math.sin(rad)),
    dy: Math.round(vx * Math.sin(rad) + vy * Math.cos(rad)),
  };
}

/**
 * Auto-route all wires into clean, non-overlapping Tinkercad-style 90-degree orthogonal lanes.
 * Separates power/GND buses from signal wires and staggers parallel corridor channels so wires stay readable.
 */
export function autoRouteCircuitWires(
  components: PlacedComponent[],
  wires: CircuitWire[]
): CircuitWire[] {
  const compMap = new Map(components.map((c) => [c.id, c]));
  const usedVerticalLanes = new Map<number, number>();
  const usedHorizontalLanes = new Map<number, number>();

  const claimLane = (map: Map<number, number>, rawCoord: number, step = 12): number => {
    const base = Math.round(rawCoord / step) * step;
    const count = map.get(base) ?? 0;
    map.set(base, count + 1);
    if (count === 0) return base;
    const dir = count % 2 === 1 ? 1 : -1;
    const offset = Math.ceil(count / 2) * step * dir;
    return base + offset;
  };

  return wires.map((w, idx) => {
    const c1 = compMap.get(w.fromCompId);
    const c2 = compMap.get(w.toCompId);
    if (!c1 || !c2) return w;
    const p1 = getPinWorldPosition(c1, w.fromPin);
    const p2 = getPinWorldPosition(c2, w.toPin);
    if (!p1 || !p2) return w;

    const dx = p2.x - p1.x;
    const dy = p2.y - p1.y;

    // Short straight connection if already aligned horizontally or vertically
    if (Math.abs(dx) < 6 || Math.abs(dy) < 6) {
      return { ...w, waypoints: [] };
    }

    const exit1 = getPinExitVector(c1, w.fromPin);
    const exit2 = getPinExitVector(c2, w.toPin);

    const isPowerBus =
      w.color === '#ef4444' ||
      w.color === '#1e293b' ||
      /^(gnd|3v3|5v|vin|vcc|\+|-)/i.test(w.fromPin) ||
      /^(gnd|3v3|5v|vin|vcc|\+|-)/i.test(w.toPin);

    const stubLen = 16 + (idx % 3) * 6;
    const s1 = {
      x: Math.round((p1.x + exit1.dx * stubLen) / 6) * 6,
      y: Math.round((p1.y + exit1.dy * stubLen) / 6) * 6,
    };
    const s2 = {
      x: Math.round((p2.x + exit2.dx * stubLen) / 6) * 6,
      y: Math.round((p2.y + exit2.dy * stubLen) / 6) * 6,
    };

    let rawWaypoints: WireWaypoint[];

    if (Math.abs(dx) >= Math.abs(dy) * 0.7) {
      // Horizontal-primary dogleg with dedicated staggered vertical channel
      const rawMidX = isPowerBus
        ? p1.x + dx * 0.35
        : (s1.x + s2.x) * 0.5;
      const laneX = claimLane(usedVerticalLanes, rawMidX, 12);

      if (exit1.dy !== 0 && exit2.dy !== 0) {
        // Both exit vertically (e.g. top/bottom breadboard or Arduino pins): route via horizontal bus lane
        const rawMidY = (s1.y + s2.y) * 0.5;
        const laneY = claimLane(usedHorizontalLanes, rawMidY, 12);
        rawWaypoints = [
          { x: p1.x, y: laneY },
          { x: p2.x, y: laneY },
        ];
      } else {
        rawWaypoints = [
          { x: laneX, y: p1.y },
          { x: laneX, y: p2.y },
        ];
      }
    } else {
      // Vertical-primary dogleg with dedicated staggered horizontal channel
      const rawMidY = (s1.y + s2.y) * 0.5;
      const laneY = claimLane(usedHorizontalLanes, rawMidY, 12);
      if (exit1.dx !== 0 && exit2.dx !== 0) {
        const laneX = claimLane(usedVerticalLanes, (s1.x + s2.x) * 0.5, 12);
        rawWaypoints = [
          { x: laneX, y: p1.y },
          { x: laneX, y: p2.y },
        ];
      } else {
        rawWaypoints = [
          { x: p1.x, y: laneY },
          { x: p2.x, y: laneY },
        ];
      }
    }

    const simplified = simplifyPolylinePoints([p1, ...rawWaypoints, p2]).slice(1, -1);
    return {
      ...w,
      waypoints: simplified,
    };
  });
}

