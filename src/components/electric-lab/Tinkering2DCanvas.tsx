import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import '@wokwi/elements';
import { Maximize2, Minus, Plus } from 'lucide-react';
import {
  buildOrthogonalRoundedWirePath,
  CATALOG_MAP,
  CircuitWire,
  ComponentCatalogItem,
  ComponentPinDef,
  getEffectiveWirePoints,
  getPinWorldPosition,
  PlacedComponent,
  WireWaypoint,
} from './tinkeringCatalog';
import {
  CircuitSimulationSnapshot,
  getBreadboardGroupId,
  pinKey,
} from './tinkeringCircuitSolver';

export interface Tinkering2DCanvasProps {
  components: PlacedComponent[];
  wires: CircuitWire[];
  snapshot: CircuitSimulationSnapshot;
  mode: 'select' | 'wire';
  wireColor: string;
  selectedCompId: string | null;
  selectedWireId: string | null;
  onSelectComp: (id: string | null) => void;
  onSelectWire: (id: string | null) => void;
  onMoveComp: (id: string, x: number, y: number) => void;
  onUpdateCompProp: (id: string, key: string, value: string | number | boolean) => void;
  onAddWire: (
    fromCompId: string,
    fromPin: string,
    toCompId: string,
    toPin: string,
    waypoints?: WireWaypoint[]
  ) => void;
  onUpdateWireWaypoints: (wireId: string, waypoints: WireWaypoint[]) => void;
}

export const getPinWorldPos = getPinWorldPosition;

// =========================================================================
// SAFE REACT 19 WRAPPER FOR AUTHENTIC @wokwi/elements WEB COMPONENTS
// =========================================================================
interface WokwiElementHostProps {
  comp: PlacedComponent;
  def: ComponentCatalogItem;
  snapshot: CircuitSimulationSnapshot;
  onUpdateProp: (key: string, value: string | number | boolean) => void;
}

const WokwiElementHost: React.FC<WokwiElementHostProps> = React.memo(
  ({ comp, def, snapshot, onUpdateProp }) => {
    const containerRef = useRef<HTMLDivElement>(null);
    const elRef = useRef<HTMLElement | null>(null);

    // Mount native custom element once per component type
    useEffect(() => {
      const container = containerRef.current;
      if (!container || !def.wokwiTag) return;
      container.innerHTML = '';
      const el = document.createElement(def.wokwiTag);
      el.style.display = 'block';
      container.appendChild(el);
      elRef.current = el;

      const handleBtnDown = () => onUpdateProp('pressed', true);
      const handleBtnUp = () => onUpdateProp('pressed', false);
      const handleInput = (ev: Event) => {
        const target = ev.target as HTMLElement & { value?: number | string };
        if (comp.type === 'potentiometer' && target.value !== undefined) {
          onUpdateProp('value', Number(target.value));
        } else if (comp.type === 'slide-switch' && target.value !== undefined) {
          onUpdateProp('value', Number(target.value));
        }
      };
      const handleChange = (ev: Event) => {
        const target = ev.target as HTMLElement & { value?: number | string; values?: number[] };
        if (comp.type === 'slide-switch' && target.value !== undefined) {
          onUpdateProp('value', Number(target.value));
        } else if (comp.type === 'dip-switch-8' && Array.isArray(target.values)) {
          let mask = 0;
          target.values.forEach((v, idx) => {
            if (v) mask |= 1 << idx;
          });
          onUpdateProp('mask', mask);
        }
      };
      const handleKeyPress = (ev: Event) => {
        const customEv = ev as CustomEvent<{ key?: string }>;
        if (customEv.detail?.key) {
          onUpdateProp('lastKey', customEv.detail.key);
        }
      };

      el.addEventListener('button-press', handleBtnDown);
      el.addEventListener('button-release', handleBtnUp);
      el.addEventListener('input', handleInput);
      el.addEventListener('change', handleChange);
      el.addEventListener('key-press', handleKeyPress);

      return () => {
        el.removeEventListener('button-press', handleBtnDown);
        el.removeEventListener('button-release', handleBtnUp);
        el.removeEventListener('input', handleInput);
        el.removeEventListener('change', handleChange);
        el.removeEventListener('key-press', handleKeyPress);
        container.innerHTML = '';
        elRef.current = null;
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [def.wokwiTag]);

    // Sync live simulation & component props to the Wokwi custom element
    useEffect(() => {
      const el = elRef.current as unknown as Record<string, unknown> | null;
      if (!el) return;

      if (comp.type === 'led') {
        const st = snapshot.ledStates[comp.id];
        el.color = String(comp.props.color ?? 'red');
        el.value = Boolean(st?.on);
        el.brightness = st?.brightness ?? 0;
      } else if (comp.type === 'rgb-led') {
        const st = snapshot.rgbStates[comp.id];
        el.ledRed = st?.r ?? 0;
        el.ledGreen = st?.g ?? 0;
        el.ledBlue = st?.b ?? 0;
      } else if (comp.type === 'resistor') {
        el.value = String(comp.props.value ?? '220');
      } else if (comp.type === 'pushbutton') {
        el.color = String(comp.props.color ?? 'green');
      } else if (comp.type === 'slide-switch') {
        el.value = Number(comp.props.value ?? 1);
      } else if (comp.type === 'potentiometer') {
        el.min = Number(comp.props.min ?? 0);
        el.max = Number(comp.props.max ?? 100);
        el.value = Number(comp.props.value ?? 50);
      } else if (comp.type === 'servo') {
        el.angle = snapshot.servoAngle[comp.id] ?? Number(comp.props.angle ?? 90);
      } else if (comp.type === 'buzzer') {
        el.hasSignal = (snapshot.buzzerFreq[comp.id] ?? 0) > 0;
      } else if (comp.type === 'lcd1602') {
        el.pins = 'i2c';
        el.background = String(comp.props.background ?? 'green');
        const lcd = snapshot.lcdText[comp.id];
        el.backlight = lcd ? lcd.backlight : false;
        el.text = lcd && lcd.powered ? `${lcd.line1.padEnd(16, ' ')}${lcd.line2.padEnd(16, ' ')}` : '';
      } else if (comp.type === '7segment') {
        el.color = String(comp.props.color ?? 'red');
        el.values = snapshot.sevenSegValues[comp.id] ?? [0, 0, 0, 0, 0, 0, 0, 0];
      } else if (comp.type === 'neopixel-ring') {
        el.pixels = Number(comp.props.pixels ?? 12);
        const colors = snapshot.neopixelColors[comp.id];
        if (colors && typeof (el as { setPixel?: (i: number, c: string) => void }).setPixel === 'function') {
          colors.forEach((c, idx) => (el as { setPixel: (i: number, c: string) => void }).setPixel(idx, c));
        } else if (colors) {
          // Some versions expose `values` or shadow DOM leds
          el.values = colors;
        }
      } else if (comp.type === 'esp32-devkit-v1' || comp.type === 'arduino-uno' || comp.type === 'arduino-nano') {
        el.ledPower = Boolean(snapshot.mcuPowered[comp.id]);
      } else if (comp.type === 'dip-switch-8') {
        const mask = Number(comp.props.mask ?? 0);
        el.values = Array.from({ length: 8 }, (_, i) => ((mask & (1 << i)) !== 0 ? 1 : 0));
      }
    }, [comp.id, comp.type, comp.props, snapshot]);

    // NeoPixel Ring live colored SVG overlay so RGB colors always glow vibrantly regardless of Wokwi element API version
    const neoColors = comp.type === 'neopixel-ring' ? snapshot.neopixelColors[comp.id] : undefined;
    const ledState = comp.type === 'led' ? snapshot.ledStates[comp.id] : undefined;
    const buzFreq = comp.type === 'buzzer' ? snapshot.buzzerFreq[comp.id] ?? 0 : 0;

    return (
      <div className="relative select-none" style={{ width: def.width, height: def.height }}>
        <div ref={containerRef} />

        {/* NeoPixel Ring live RGB LED glow overlay */}
        {comp.type === 'neopixel-ring' && neoColors && snapshot.running && (
          <svg
            width={def.width}
            height={def.height}
            className="absolute inset-0 pointer-events-none"
          >
            {neoColors.map((col, idx) => {
              const angle = (idx / neoColors.length) * Math.PI * 2 - Math.PI / 2;
              const cx = def.width / 2 + Math.cos(angle) * 39;
              const cy = 53 + Math.sin(angle) * 39;
              const lit = col !== '#1e293b';
              return (
                <circle
                  key={idx}
                  cx={cx}
                  cy={cy}
                  r={lit ? 5.5 : 3.5}
                  fill={col}
                  opacity={lit ? 0.92 : 0.2}
                />
              );
            })}
          </svg>
        )}

        {/* LED Overcurrent Spark & Warning Badge */}
        {ledState?.overcurrent && (
          <div className="absolute -top-6 left-1/2 -translate-x-1/2 px-1.5 py-0.5 rounded bg-rose-600 text-white font-mono text-[9px] font-bold whitespace-nowrap pointer-events-none shadow">
            ! {ledState.currentMa.toFixed(0)}mA
          </div>
        )}

        {/* Piezo Buzzer Acoustic Wave Rings */}
        {buzFreq > 0 && (
          <div className="absolute -top-5 left-1/2 -translate-x-1/2 px-1.5 py-0.5 rounded bg-cyan-600/90 text-white font-mono text-[9px] font-bold whitespace-nowrap pointer-events-none">
            ♪ {buzFreq} Hz
          </div>
        )}
      </div>
    );
  }
);
WokwiElementHost.displayName = 'WokwiElementHost';

// =========================================================================
// CUSTOM PRECISION SVG RENDERERS (Breadboards, Batteries, Motors, ICs, Instruments)
// =========================================================================
interface CustomSvgPartProps {
  comp: PlacedComponent;
  def: ComponentCatalogItem;
  snapshot: CircuitSimulationSnapshot;
  hoveredBbGroup: string | null;
  onUpdateProp: (key: string, value: string | number | boolean) => void;
}

const CustomSvgPart: React.FC<CustomSvgPartProps> = ({
  comp,
  def,
  snapshot,
  hoveredBbGroup,
  onUpdateProp,
}) => {
  const { width: w, height: h } = def;

  if (comp.type === 'breadboard-small' || comp.type === 'breadboard-mini') {
    const isSmall = comp.type === 'breadboard-small';
    const cols = isSmall ? 30 : 17;
    const startX = isSmall ? 24 : 18;
    const topY = isSmall ? 48 : 18;
    const botY = isSmall ? 120 : 90;
    const pitch = 12;

    return (
      <svg width={w} height={h} className="select-none block drop-shadow-md">
        <rect x={1} y={1} width={w - 2} height={h - 2} rx={7} fill="#f1efe9" stroke="#cbd5e1" strokeWidth={1.5} />
        {/* Center DIP Channel */}
        <rect x={6} y={isSmall ? 102 : 72} width={w - 12} height={11} rx={2} fill="#e2dfd7" stroke="#d5d1c7" strokeWidth={0.8} />

        {/* Power rail colored lines on Small Breadboard */}
        {isSmall && (
          <>
            <line x1={26} y1={7} x2={w - 20} y2={7} stroke="#ef4444" strokeWidth={1.5} />
            <line x1={26} y1={33} x2={w - 20} y2={33} stroke="#2563eb" strokeWidth={1.5} />
            <line x1={26} y1={179} x2={w - 20} y2={179} stroke="#ef4444" strokeWidth={1.5} />
            <line x1={26} y1={205} x2={w - 20} y2={205} stroke="#2563eb" strokeWidth={1.5} />
            <text x={11} y={18} fontSize={10} fontWeight={700} fill="#dc2626">+</text>
            <text x={12} y={30} fontSize={11} fontWeight={700} fill="#2563eb">−</text>
            <text x={11} y={190} fontSize={10} fontWeight={700} fill="#dc2626">+</text>
            <text x={12} y={202} fontSize={11} fontWeight={700} fill="#2563eb">−</text>
          </>
        )}

        {/* Row labels */}
        {['a', 'b', 'c', 'd', 'e'].map((r, i) => (
          <text key={r} x={7} y={topY + i * pitch + 3} fontSize={7.5} fontFamily="monospace" fill="#64748b">
            {r}
          </text>
        ))}
        {['f', 'g', 'h', 'i', 'j'].map((r, i) => (
          <text key={r} x={7} y={botY + i * pitch + 3} fontSize={7.5} fontFamily="monospace" fill="#64748b">
            {r}
          </text>
        ))}

        {/* Column numbers every 5 */}
        {Array.from({ length: cols }, (_, idx) => idx + 1).map((c) =>
          c === 1 || c % 5 === 0 ? (
            <text
              key={c}
              x={startX + (c - 1) * pitch}
              y={isSmall ? 41 : 11}
              textAnchor="middle"
              fontSize={7}
              fontFamily="monospace"
              fill="#64748b"
            >
              {c}
            </text>
          ) : null
        )}

        {/* Breadboard holes with Tinkercad-style live strip continuity highlight */}
        {def.pins.map((p) => {
          const gid = getBreadboardGroupId(p.name);
          const highlighted = hoveredBbGroup !== null && hoveredBbGroup === `${comp.id}:${gid}`;
          return (
            <g key={p.name}>
              {highlighted && (
                <circle cx={p.x} cy={p.y} r={5.2} fill="#10b981" opacity={0.35} />
              )}
              <rect
                x={p.x - 2.3}
                y={p.y - 2.3}
                width={4.6}
                height={4.6}
                rx={0.9}
                fill={highlighted ? '#059669' : '#334155'}
              />
            </g>
          );
        })}
      </svg>
    );
  }

  if (comp.type === 'battery-9v') {
    return (
      <svg width={w} height={h} className="select-none block">
        <rect x={16} y={4} width={12} height={8} rx={2} fill="#cbd5e1" stroke="#475569" />
        <rect x={44} y={4} width={12} height={8} rx={2} fill="#94a3b8" stroke="#475569" />
        <rect x={6} y={12} width={w - 12} height={h - 16} rx={8} fill="#1e293b" stroke="#475569" strokeWidth={1.5} />
        <rect x={6} y={12} width={w - 12} height={32} rx={8} fill="#d97706" />
        <rect x={6} y={32} width={w - 12} height={14} fill="#d97706" />
        <text x={22} y={31} textAnchor="middle" fontSize={12} fontWeight={800} fill="#1e293b">+</text>
        <text x={50} y={31} textAnchor="middle" fontSize={13} fontWeight={800} fill="#1e293b">−</text>
        <text x={w / 2} y={72} textAnchor="middle" fontSize={18} fontWeight={800} fontFamily="monospace" fill="#f8fafc">
          {Number(comp.props.voltage ?? 9)}V
        </text>
        <text x={w / 2} y={90} textAnchor="middle" fontSize={8.5} fontFamily="monospace" fill="#94a3b8">
          ALKALINE
        </text>
      </svg>
    );
  }

  if (comp.type === 'battery-aa-pack') {
    return (
      <svg width={w} height={h} className="select-none block">
        <rect x={4} y={12} width={w - 8} height={h - 16} rx={6} fill="#0f172a" stroke="#475569" strokeWidth={1.5} />
        {[12, 33, 54].map((bx, i) => (
          <g key={i}>
            <rect x={bx} y={20} width={16} height={74} rx={3} fill="#0284c7" stroke="#38bdf8" strokeWidth={0.8} />
            <rect x={bx} y={20} width={16} height={18} rx={2} fill="#f59e0b" />
          </g>
        ))}
        <text x={w / 2} y={66} textAnchor="middle" fontSize={12} fontWeight={800} fontFamily="monospace" fill="#ffffff">
          {Number(comp.props.voltage ?? 4.5)}V
        </text>
        <circle cx={24} cy={6} r={4} fill="#ef4444" />
        <circle cx={58} cy={6} r={4} fill="#334155" />
      </svg>
    );
  }

  if (comp.type === 'battery-coin-3v') {
    return (
      <svg width={w} height={h} className="select-none block">
        <line x1={22} y1={52} x2={22} y2={70} stroke="#ef4444" strokeWidth={2.5} />
        <line x1={46} y1={52} x2={46} y2={70} stroke="#64748b" strokeWidth={2.5} />
        <circle cx={34} cy={34} r={28} fill="#cbd5e1" stroke="#64748b" strokeWidth={2} />
        <circle cx={34} cy={34} r={22} fill="#e2e8f0" stroke="#94a3b8" strokeWidth={1} />
        <text x={34} y={31} textAnchor="middle" fontSize={10} fontWeight={800} fontFamily="monospace" fill="#1e293b">CR2032</text>
        <text x={34} y={44} textAnchor="middle" fontSize={11} fontWeight={800} fill="#0f172a">+ 3V</text>
      </svg>
    );
  }

  if (comp.type === 'solar-cell') {
    const sun = Number(comp.props.sunlight ?? 85);
    return (
      <svg width={w} height={h} className="select-none block">
        <rect x={4} y={4} width={w - 8} height={h - 14} rx={4} fill="#1e3a8a" stroke="#60a5fa" strokeWidth={1.5} />
        {[24, 48, 72, 96].map((x) => (
          <line key={x} x1={x} y1={5} x2={x} y2={h - 11} stroke="#93c5fd" strokeWidth={0.7} opacity={0.5} />
        ))}
        {[24, 44].map((y) => (
          <line key={y} x1={5} y1={y} x2={w - 5} y2={y} stroke="#93c5fd" strokeWidth={0.7} opacity={0.5} />
        ))}
        <text x={w / 2} y={39} textAnchor="middle" fontSize={11} fontWeight={700} fontFamily="monospace" fill="#fef08a">
          ☀ {sun}% ({((sun / 100) * 5.2).toFixed(1)}V)
        </text>
        <line x1={34} y1={h - 10} x2={34} y2={h - 2} stroke="#ef4444" strokeWidth={2.5} />
        <line x1={84} y1={h - 10} x2={84} y2={h - 2} stroke="#334155" strokeWidth={2.5} />
      </svg>
    );
  }

  if (comp.type === 'potato-battery') {
    return (
      <svg width={w} height={h} className="select-none block">
        <rect x={21} y={8} width={6} height={22} rx={1} fill="#b45309" />
        <rect x={61} y={8} width={6} height={22} rx={1} fill="#94a3b8" />
        <ellipse cx={44} cy={43} rx={36} ry={21} fill="#d6a76c" stroke="#92623a" strokeWidth={1.5} />
        <text x={44} y={46} textAnchor="middle" fontSize={10} fontWeight={700} fontFamily="monospace" fill="#451a03">
          BIO 0.9V
        </text>
      </svg>
    );
  }

  if (comp.type === 'capacitor' || comp.type === 'polarized-capacitor') {
    const isPol = comp.type === 'polarized-capacitor';
    return (
      <svg width={w} height={h} className="select-none block">
        <line x1={12} y1={28} x2={12} y2={h - 2} stroke="#94a3b8" strokeWidth={2.2} />
        <line x1={w - 12} y1={28} x2={w - 12} y2={h - 2} stroke="#94a3b8" strokeWidth={2.2} />
        {isPol ? (
          <>
            <rect x={6} y={6} width={w - 12} height={30} rx={5} fill="#1e293b" stroke="#64748b" strokeWidth={1.2} />
            <rect x={6} y={6} width={7} height={30} rx={2} fill="#94a3b8" />
            <text x={9.5} y={24} textAnchor="middle" fontSize={10} fontWeight={800} fill="#0f172a">−</text>
            <text x={24} y={24} textAnchor="middle" fontSize={8} fontFamily="monospace" fill="#e2e8f0">
              {Number(comp.props.capacitanceUf ?? 100)}µ
            </text>
          </>
        ) : (
          <>
            <ellipse cx={w / 2} cy={18} rx={14} ry={13} fill="#1d4ed8" stroke="#60a5fa" strokeWidth={1.2} />
            <text x={w / 2} y={21} textAnchor="middle" fontSize={8} fontFamily="monospace" fill="#fff">
              {Number(comp.props.capacitanceUf ?? 0.1)}µ
            </text>
          </>
        )}
      </svg>
    );
  }

  if (comp.type === 'diode') {
    return (
      <svg width={w} height={h} className="select-none block">
        <line x1={2} y1={11} x2={w - 2} y2={11} stroke="#cbd5e1" strokeWidth={2.5} />
        <rect x={14} y={4} width={32} height={14} rx={2} fill="#1e293b" stroke="#64748b" />
        <rect x={39} y={4} width={4.5} height={14} fill="#e2e8f0" />
      </svg>
    );
  }

  if (comp.type === 'inductor') {
    return (
      <svg width={w} height={h} className="select-none block">
        <line x1={2} y1={12} x2={w - 2} y2={12} stroke="#94a3b8" strokeWidth={2} />
        {[14, 21, 28, 35, 42, 49].map((cx) => (
          <ellipse key={cx} cx={cx} cy={12} rx={3.8} ry={8} fill="none" stroke="#d97706" strokeWidth={2.2} />
        ))}
      </svg>
    );
  }

  if (comp.type === 'dc-motor') {
    const rpm = snapshot.motorRpm[comp.id] ?? 0;
    const spinDeg = (snapshot.simTimeMs * rpm * 0.006) % 360;
    return (
      <svg width={w} height={h} className="select-none block">
        <line x1={10} y1={52} x2={10} y2={68} stroke="#64748b" strokeWidth={3} />
        <line x1={86} y1={52} x2={86} y2={68} stroke="#ef4444" strokeWidth={3} />
        <rect x={14} y={10} width={68} height={46} rx={10} fill="#94a3b8" stroke="#475569" strokeWidth={1.6} />
        <circle cx={48} cy={33} r={16} fill="#1e293b" stroke="#cbd5e1" strokeWidth={1.5} />
        <g transform={`translate(48, 33) rotate(${spinDeg})`}>
          <line x1={-12} y1={0} x2={12} y2={0} stroke="#38bdf8" strokeWidth={3.5} strokeLinecap="round" />
          <line x1={0} y1={-12} x2={0} y2={12} stroke="#f59e0b" strokeWidth={2.5} strokeLinecap="round" />
          <circle cx={0} cy={0} r={3.5} fill="#f8fafc" />
        </g>
        <text x={48} y={71} textAnchor="middle" fontSize={8.5} fontWeight={700} fontFamily="monospace" fill={rpm !== 0 ? '#38bdf8' : '#94a3b8'}>
          {rpm !== 0 ? `${rpm} RPM` : 'DC MOTOR'}
        </text>
      </svg>
    );
  }

  if (comp.type === 'light-bulb') {
    const br = snapshot.bulbBrightness[comp.id] ?? 0;
    return (
      <svg width={w} height={h} className="select-none block">
        {br > 0.05 && (
          <circle cx={34} cy={30} r={28} fill="#fde047" opacity={br * 0.45} />
        )}
        <circle
          cx={34}
          cy={30}
          r={20}
          fill={br > 0.05 ? `rgba(254, 240, 138, ${0.25 + br * 0.75})` : '#1e293b'}
          stroke={br > 0.05 ? '#facc15' : '#64748b'}
          strokeWidth={1.8}
        />
        <path d="M 27 42 L 29 28 Q 34 20 39 28 L 41 42" fill="none" stroke={br > 0.05 ? '#f59e0b' : '#94a3b8'} strokeWidth={2} />
        <rect x={23} y={48} width={22} height={18} rx={3} fill="#94a3b8" stroke="#475569" />
        <line x1={22} y1={66} x2={22} y2={82} stroke="#cbd5e1" strokeWidth={2.5} />
        <line x1={46} y1={66} x2={46} y2={82} stroke="#cbd5e1" strokeWidth={2.5} />
      </svg>
    );
  }

  if (comp.type === 'npn-transistor') {
    return (
      <svg width={w} height={h} className="select-none block">
        <line x1={12} y1={32} x2={12} y2={52} stroke="#cbd5e1" strokeWidth={2} />
        <line x1={28} y1={32} x2={28} y2={52} stroke="#cbd5e1" strokeWidth={2} />
        <line x1={44} y1={32} x2={44} y2={52} stroke="#cbd5e1" strokeWidth={2} />
        <path d="M 10 34 L 10 18 A 18 14 0 0 1 46 18 L 46 34 Z" fill="#0f172a" stroke="#64748b" strokeWidth={1.5} />
        <text x={28} y={24} textAnchor="middle" fontSize={8} fontFamily="monospace" fill="#e2e8f0">2N2222</text>
        <text x={12} y={45} textAnchor="middle" fontSize={7.5} fontFamily="monospace" fill="#94a3b8">C</text>
        <text x={28} y={45} textAnchor="middle" fontSize={7.5} fontFamily="monospace" fill="#f59e0b">B</text>
        <text x={44} y={45} textAnchor="middle" fontSize={7.5} fontFamily="monospace" fill="#94a3b8">E</text>
      </svg>
    );
  }

  if (
    comp.type === 'ic-555' ||
    comp.type === 'ic-74hc08' ||
    comp.type === 'ic-74hc32' ||
    comp.type === 'ic-74hc04' ||
    comp.type === 'ic-74hc00' ||
    comp.type === 'attiny85'
  ) {
    const outPin = comp.type === 'ic-555' ? 'OUT' : comp.type === 'attiny85' ? 'PB0' : '1Y';
    const outV = snapshot.nodeVoltage[pinKey(comp.id, outPin)] ?? 0;
    return (
      <svg width={w} height={h} className="select-none block">
        {def.pins.map((p) => (
          <rect
            key={p.name}
            x={p.x - 2}
            y={p.y < h / 2 ? 2 : h - 10}
            width={4}
            height={8}
            fill="#cbd5e1"
          />
        ))}
        <rect x={4} y={10} width={w - 8} height={h - 20} rx={3} fill="#111827" stroke="#475569" strokeWidth={1.4} />
        <path d={`M 4 ${h / 2 - 5} A 5 5 0 0 1 4 ${h / 2 + 5}`} fill="#334155" />
        <circle cx={14} cy={h - 17} r={2} fill="#64748b" />
        <text x={w / 2} y={h / 2 - 1} textAnchor="middle" fontSize={10} fontWeight={800} fontFamily="monospace" fill="#e2e8f0">
          {def.shortName}
        </text>
        <text x={w / 2} y={h / 2 + 11} textAnchor="middle" fontSize={7.5} fontFamily="monospace" fill={outV > 2 ? '#34d399' : '#64748b'}>
          {snapshot.running ? `OUT ${outV > 2 ? 'HIGH' : 'LOW'}` : 'DIP IC'}
        </text>
      </svg>
    );
  }

  if (comp.type === 'microbit') {
    const p0Hi = (snapshot.nodeVoltage[pinKey(comp.id, 'P0')] ?? 0) > 1.5;
    return (
      <svg width={w} height={h} className="select-none block">
        <rect x={2} y={2} width={w - 4} height={h - 6} rx={10} fill="#0f172a" stroke="#38bdf8" strokeWidth={1.5} />
        {/* 5x5 LED matrix */}
        {Array.from({ length: 25 }, (_, i) => {
          const r = Math.floor(i / 5);
          const c = i % 5;
          const lit = snapshot.running && ((r === 2 && c === 2) || (p0Hi && (r + c) % 2 === 0));
          return (
            <rect
              key={i}
              x={44 + c * 11}
              y={22 + r * 11}
              width={6}
              height={6}
              rx={1}
              fill={lit ? '#ef4444' : '#334155'}
            />
          );
        })}
        <circle cx={22} cy={48} r={9} fill="#1e293b" stroke="#94a3b8" />
        <text x={22} y={51} textAnchor="middle" fontSize={9} fontWeight={700} fill="#f8fafc">A</text>
        <circle cx={w - 22} cy={48} r={9} fill="#1e293b" stroke="#94a3b8" />
        <text x={w - 22} y={51} textAnchor="middle" fontSize={9} fontWeight={700} fill="#f8fafc">B</text>
        {/* Gold edge connector */}
        {[20, 45, 70, 95, 120].map((px, i) => (
          <g key={px}>
            <rect x={px - 8} y={96} width={16} height={15} rx={3} fill="#eab308" />
            <text x={px} y={92} textAnchor="middle" fontSize={7.5} fontFamily="monospace" fill="#cbd5e1">
              {['0', '1', '2', '3V', 'GND'][i]}
            </text>
          </g>
        ))}
      </svg>
    );
  }

  if (comp.type === 'multimeter') {
    const rd = snapshot.multimeterReadings[comp.id] ?? { valueText: '0.00', unit: 'V', numericValue: 0 };
    const mode = String(comp.props.mode ?? 'V');
    return (
      <div className="relative select-none" style={{ width: w, height: h }}>
        <svg width={w} height={h} className="block">
          <rect x={2} y={2} width={w - 4} height={h - 4} rx={10} fill="#ca8a04" stroke="#facc15" strokeWidth={1.6} />
          <rect x={8} y={10} width={w - 16} height={h - 20} rx={7} fill="#1e293b" />
          <rect x={14} y={18} width={w - 28} height={42} rx={4} fill="#a3b18a" stroke="#334155" strokeWidth={1.2} />
          <text x={w - 19} y={46} textAnchor="end" fontSize={18} fontWeight={800} fontFamily="monospace" fill="#0f172a">
            {rd.valueText}
          </text>
          <text x={18} y={30} fontSize={8.5} fontWeight={700} fontFamily="monospace" fill="#1e293b">
            DMM · {rd.unit}
          </text>
          {/* Probe sockets */}
          <circle cx={32} cy={142} r={7} fill="#0f172a" stroke="#94a3b8" strokeWidth={2} />
          <circle cx={80} cy={142} r={7} fill="#991b1b" stroke="#f87171" strokeWidth={2} />
          <text x={32} y={131} textAnchor="middle" fontSize={7.5} fontFamily="monospace" fill="#94a3b8">COM</text>
          <text x={80} y={131} textAnchor="middle" fontSize={7.5} fontFamily="monospace" fill="#f87171">V/Ω</text>
        </svg>
        {/* Interactive V / mA / Ω mode selector */}
        <div
          className="absolute left-3 right-3 top-[68px] grid grid-cols-3 gap-1"
          onPointerDown={(e) => e.stopPropagation()}
        >
          {['V', 'mA', 'Ω'].map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => onUpdateProp('mode', m)}
              className={`py-1 rounded text-[10px] font-mono font-bold cursor-pointer transition-colors ${
                mode === m
                  ? 'bg-amber-400 text-slate-950'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              {m}
            </button>
          ))}
        </div>
      </div>
    );
  }

  if (comp.type === 'power-supply') {
    const enabled = comp.props.enabled !== false;
    const volt = Number(comp.props.voltage ?? 5);
    const curMa = snapshot.powerSupplyCurrentMa[comp.id] ?? 0;
    return (
      <div className="relative select-none" style={{ width: w, height: h }}>
        <svg width={w} height={h} className="block">
          <rect x={2} y={2} width={w - 4} height={h - 4} rx={8} fill="#1e293b" stroke="#475569" strokeWidth={1.6} />
          <text x={12} y={18} fontSize={8.5} fontWeight={700} fontFamily="monospace" fill="#94a3b8">
            BENCH DC SUPPLY
          </text>
          <rect x={10} y={24} width={64} height={34} rx={4} fill="#020617" stroke="#334155" />
          <text x={68} y={47} textAnchor="end" fontSize={15} fontWeight={800} fontFamily="monospace" fill={enabled ? '#38bdf8' : '#475569'}>
            {enabled ? `${volt.toFixed(1)}V` : 'OFF'}
          </text>
          <rect x={82} y={24} width={64} height={34} rx={4} fill="#020617" stroke="#334155" />
          <text x={140} y={47} textAnchor="end" fontSize={13} fontWeight={800} fontFamily="monospace" fill={enabled ? '#fbbf24' : '#475569'}>
            {curMa.toFixed(0)}mA
          </text>
          <circle cx={46} cy={92} r={7} fill="#0f172a" stroke="#94a3b8" strokeWidth={2} />
          <circle cx={110} cy={92} r={7} fill="#991b1b" stroke="#f87171" strokeWidth={2} />
          <text x={46} y={81} textAnchor="middle" fontSize={8} fontFamily="monospace" fill="#94a3b8">GND (−)</text>
          <text x={110} y={81} textAnchor="middle" fontSize={8} fontFamily="monospace" fill="#f87171">VCC (+)</text>
        </svg>
        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={() => onUpdateProp('enabled', !enabled)}
          className={`absolute right-2.5 top-1.5 px-1.5 py-0.5 rounded font-mono text-[9px] font-bold cursor-pointer ${
            enabled ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/50' : 'bg-slate-800 text-slate-400 border border-slate-700'
          }`}
        >
          {enabled ? 'ON' : 'OFF'}
        </button>
      </div>
    );
  }

  if (comp.type === 'oscilloscope') {
    const samples = snapshot.oscilloscopeSamples[comp.id] ?? Array(44).fill(0);
    const maxV = Math.max(5, ...samples.map((s) => Math.abs(s)));
    const pts = samples
      .map((v, i) => {
        const px = 14 + (i / Math.max(1, samples.length - 1)) * (w - 28);
        const py = 82 - (v / maxV) * 50;
        return `${px.toFixed(1)},${Math.max(24, Math.min(88, py)).toFixed(1)}`;
      })
      .join(' ');
    const latest = samples[samples.length - 1] ?? 0;

    return (
      <svg width={w} height={h} className="select-none block">
        <rect x={2} y={2} width={w - 4} height={h - 4} rx={8} fill="#0f172a" stroke="#334155" strokeWidth={1.6} />
        <text x={12} y={16} fontSize={8.5} fontWeight={700} fontFamily="monospace" fill="#38bdf8">
          OSCILLOSCOPE CH1
        </text>
        <text x={w - 12} y={16} textAnchor="end" fontSize={8.5} fontWeight={700} fontFamily="monospace" fill="#34d399">
          {latest.toFixed(2)} V
        </text>
        <rect x={10} y={22} width={w - 20} height={70} rx={4} fill="#020617" stroke="#1e293b" />
        {/* Grid */}
        {[39, 57, 74].map((gy) => (
          <line key={gy} x1={10} y1={gy} x2={w - 10} y2={gy} stroke="#1e293b" strokeWidth={0.8} strokeDasharray="2 2" />
        ))}
        {[46, 82, 118, 154].map((gx) => (
          <line key={gx} x1={gx} y1={22} x2={gx} y2={92} stroke="#1e293b" strokeWidth={0.8} strokeDasharray="2 2" />
        ))}
        <polyline fill="none" stroke="#34d399" strokeWidth={2} points={pts} />
        <circle cx={48} cy={118} r={6} fill="#0f172a" stroke="#94a3b8" strokeWidth={1.8} />
        <circle cx={148} cy={118} r={6} fill="#0f172a" stroke="#34d399" strokeWidth={1.8} />
        <text x={48} y={108} textAnchor="middle" fontSize={7.5} fontFamily="monospace" fill="#94a3b8">GND</text>
        <text x={148} y={108} textAnchor="middle" fontSize={7.5} fontFamily="monospace" fill="#34d399">CH1</text>
      </svg>
    );
  }

  return (
    <div
      className="rounded border border-slate-600 bg-slate-800 flex items-center justify-center text-[10px] font-mono text-slate-200"
      style={{ width: w, height: h }}
    >
      {def.shortName}
    </div>
  );
};

// Snap a point orthogonally to the previous anchor point (like Tinkercad wire bending)
function snapOrthogonalPoint(
  prev: WireWaypoint,
  raw: WireWaypoint,
  freeAngle = false
): WireWaypoint {
  const sx = Math.round(raw.x / 6) * 6;
  const sy = Math.round(raw.y / 6) * 6;
  if (freeAngle) return { x: sx, y: sy };
  const dx = Math.abs(sx - prev.x);
  const dy = Math.abs(sy - prev.y);
  if (dx >= dy) {
    return { x: sx, y: prev.y };
  }
  return { x: prev.x, y: sy };
}

export const Tinkering2DCanvas: React.FC<Tinkering2DCanvasProps> = ({
  components,
  wires,
  snapshot,
  mode,
  wireColor,
  selectedCompId,
  selectedWireId,
  onSelectComp,
  onSelectWire,
  onMoveComp,
  onUpdateCompProp,
  onAddWire,
  onUpdateWireWaypoints,
}) => {
  const viewportRef = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(0.95);
  const [pan, setPan] = useState({ x: 24, y: 18 });
  const [isPanning, setIsPanning] = useState(false);
  const panOriginRef = useRef({ mx: 0, my: 0, px: 0, py: 0 });

  // Component drag state (STRICTLY LOCKED while snapshot.running === true!)
  const [draggingComp, setDraggingComp] = useState<{
    id: string;
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
  } | null>(null);

  // Selected wire bend-handle drag state
  const [draggingWaypoint, setDraggingWaypoint] = useState<{
    wireId: string;
    index: number;
    allWaypoints: WireWaypoint[];
  } | null>(null);

  // Pin-to-pin wire drawing state with manual orthogonal bend points
  const [pendingWire, setPendingWire] = useState<{
    compId: string;
    pinName: string;
    startX: number;
    startY: number;
    waypoints: WireWaypoint[];
    curX: number;
    curY: number;
  } | null>(null);

  // Hover pin tooltip & breadboard strip highlight
  const [hoveredPin, setHoveredPin] = useState<{
    compId: string;
    compLabel: string;
    pin: ComponentPinDef;
    worldX: number;
    worldY: number;
    voltage?: number;
  } | null>(null);

  // Immediately release any active component/wire drag when simulation starts
  useEffect(() => {
    if (snapshot.running) {
      setDraggingComp(null);
      setDraggingWaypoint(null);
      setPendingWire(null);
    }
  }, [snapshot.running]);

  const hoveredBbGroup = useMemo(() => {
    if (!hoveredPin) return null;
    const comp = components.find((c) => c.id === hoveredPin.compId);
    if (!comp || (comp.type !== 'breadboard-small' && comp.type !== 'breadboard-mini')) return null;
    const gid = getBreadboardGroupId(hoveredPin.pin.name);
    return gid ? `${comp.id}:${gid}` : null;
  }, [hoveredPin, components]);

  // Convert client pointer to world coordinates
  const clientToWorld = useCallback(
    (clientX: number, clientY: number) => {
      const rect = viewportRef.current?.getBoundingClientRect();
      if (!rect) return { x: 0, y: 0 };
      return {
        x: (clientX - rect.left - pan.x) / zoom,
        y: (clientY - rect.top - pan.y) / zoom,
      };
    },
    [pan.x, pan.y, zoom]
  );

  // Escape cancels wire drawing; Backspace pops last bend point while drawing
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPendingWire(null);
      } else if (e.key === 'Backspace' && pendingWire && pendingWire.waypoints.length > 0) {
        e.preventDefault();
        setPendingWire((prev) =>
          prev ? { ...prev, waypoints: prev.waypoints.slice(0, -1) } : null
        );
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [pendingWire]);

  const handleViewportPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button === 2) {
      setPendingWire(null);
      return;
    }
    if (e.target === viewportRef.current || (e.target as HTMLElement).dataset.canvasBg === 'true') {
      if (pendingWire) {
        // Tinkercad-style click on empty canvas adds a neat orthogonal bend point!
        const rawPt = clientToWorld(e.clientX, e.clientY);
        const lastAnchor =
          pendingWire.waypoints.length > 0
            ? pendingWire.waypoints[pendingWire.waypoints.length - 1]
            : { x: pendingWire.startX, y: pendingWire.startY };
        const snapped = snapOrthogonalPoint(lastAnchor, rawPt, e.shiftKey);
        if (Math.hypot(snapped.x - lastAnchor.x, snapped.y - lastAnchor.y) >= 8) {
          setPendingWire((prev) =>
            prev ? { ...prev, waypoints: [...prev.waypoints, snapped] } : null
          );
        }
        return;
      }
      onSelectComp(null);
      onSelectWire(null);
      setIsPanning(true);
      panOriginRef.current = { mx: e.clientX, my: e.clientY, px: pan.x, py: pan.y };
    }
  };

  const handleViewportPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isPanning) {
      setPan({
        x: panOriginRef.current.px + (e.clientX - panOriginRef.current.mx),
        y: panOriginRef.current.py + (e.clientY - panOriginRef.current.my),
      });
      return;
    }
    if (draggingWaypoint && !snapshot.running) {
      const pt = clientToWorld(e.clientX, e.clientY);
      const snapped: WireWaypoint = {
        x: Math.round(pt.x / 6) * 6,
        y: Math.round(pt.y / 6) * 6,
      };
      const next = draggingWaypoint.allWaypoints.map((wp, idx) =>
        idx === draggingWaypoint.index ? snapped : wp
      );
      setDraggingWaypoint((prev) => (prev ? { ...prev, allWaypoints: next } : null));
      onUpdateWireWaypoints(draggingWaypoint.wireId, next);
      return;
    }
    if (draggingComp && !snapshot.running) {
      const dx = (e.clientX - draggingComp.startClientX) / zoom;
      const dy = (e.clientY - draggingComp.startClientY) / zoom;
      const snapX = Math.round((draggingComp.origX + dx) / 6) * 6;
      const snapY = Math.round((draggingComp.origY + dy) / 6) * 6;
      onMoveComp(draggingComp.id, snapX, snapY);
      return;
    }
    if (pendingWire) {
      const pt = clientToWorld(e.clientX, e.clientY);
      const lastAnchor =
        pendingWire.waypoints.length > 0
          ? pendingWire.waypoints[pendingWire.waypoints.length - 1]
          : { x: pendingWire.startX, y: pendingWire.startY };
      const snapped = snapOrthogonalPoint(lastAnchor, pt, e.shiftKey);
      setPendingWire((prev) => (prev ? { ...prev, curX: snapped.x, curY: snapped.y } : null));
    }
  };

  const handleViewportPointerUp = () => {
    setIsPanning(false);
    setDraggingComp(null);
    setDraggingWaypoint(null);
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    const delta = e.deltaY > 0 ? -0.08 : 0.08;
    setZoom((z) => Math.max(0.45, Math.min(2.0, Number((z + delta).toFixed(2)))));
  };

  const handlePinClick = (e: React.MouseEvent, comp: PlacedComponent, pin: ComponentPinDef) => {
    e.stopPropagation();
    if (snapshot.running) return;
    const pos = getPinWorldPos(comp, pin.name);
    if (!pos) return;

    if (!pendingWire) {
      setPendingWire({
        compId: comp.id,
        pinName: pin.name,
        startX: pos.x,
        startY: pos.y,
        waypoints: [],
        curX: pos.x,
        curY: pos.y,
      });
    } else {
      if (pendingWire.compId !== comp.id || pendingWire.pinName !== pin.name) {
        // Ensure final segment also snaps orthogonally if user added manual waypoints
        const finalWaypoints = [...pendingWire.waypoints];
        if (finalWaypoints.length > 0) {
          const lastWp = finalWaypoints[finalWaypoints.length - 1];
          if (Math.abs(lastWp.x - pos.x) >= 6 && Math.abs(lastWp.y - pos.y) >= 6) {
            finalWaypoints.push({ x: lastWp.x, y: pos.y });
          }
        }
        onAddWire(
          pendingWire.compId,
          pendingWire.pinName,
          comp.id,
          pin.name,
          finalWaypoints.length > 0 ? finalWaypoints : undefined
        );
      }
      setPendingWire(null);
    }
  };

  const handleFitView = () => {
    setZoom(0.95);
    setPan({ x: 24, y: 18 });
  };

  // Render breadboards behind other components so parts placed near/on top stay clickable
  const sortedComponents = useMemo(() => {
    return [...components].sort((a, b) => {
      const aBb = a.type.startsWith('breadboard') ? 0 : 1;
      const bBb = b.type.startsWith('breadboard') ? 0 : 1;
      return aBb - bBb;
    });
  }, [components]);

  return (
    <div
      ref={viewportRef}
      data-canvas-bg="true"
      onPointerDown={handleViewportPointerDown}
      onPointerMove={handleViewportPointerMove}
      onPointerUp={handleViewportPointerUp}
      onPointerLeave={handleViewportPointerUp}
      onWheel={handleWheel}
      onContextMenu={(e) => {
        if (pendingWire) {
          e.preventDefault();
          setPendingWire(null);
        }
      }}
      className={`relative w-full h-[540px] lg:h-[600px] overflow-hidden rounded-xl border ${
        snapshot.running ? 'border-emerald-500/45' : 'border-slate-800'
      } bg-[#0d1424] ${
        pendingWire || (!snapshot.running && mode === 'wire')
          ? 'cursor-crosshair'
          : isPanning
          ? 'cursor-grabbing'
          : 'cursor-default'
      }`}
      style={{
        backgroundImage:
          'radial-gradient(rgba(148, 163, 184, 0.22) 1px, transparent 1px)',
        backgroundSize: `${20 * zoom}px ${20 * zoom}px`,
        backgroundPosition: `${pan.x}px ${pan.y}px`,
      }}
    >
      {/* Transformed 2D World Stage */}
      <div
        data-canvas-bg="true"
        style={{
          transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
          transformOrigin: '0 0',
          position: 'absolute',
          inset: 0,
        }}
      >
        {/* Components Layer */}
        {sortedComponents.map((comp) => {
          const def = CATALOG_MAP[comp.type];
          if (!def) return null;
          const isSelected = selectedCompId === comp.id;

          return (
            <div
              key={comp.id}
              onPointerDown={(e) => {
                e.stopPropagation();
                onSelectComp(comp.id);
                onSelectWire(null);
                // CRITICAL FIX: Lock all component dragging while simulation is running
                // so clicking buttons, switches, potentiometers, or keypads never drags them!
                if (!snapshot.running && mode === 'select' && !pendingWire) {
                  setDraggingComp({
                    id: comp.id,
                    startClientX: e.clientX,
                    startClientY: e.clientY,
                    origX: comp.x,
                    origY: comp.y,
                  });
                }
              }}
              style={{
                position: 'absolute',
                left: comp.x,
                top: comp.y,
                width: def.width,
                height: def.height,
                transform: `rotate(${comp.rotation}deg)`,
                transformOrigin: 'center center',
              }}
              className={`group transition-shadow ${
                !snapshot.running && mode === 'select' ? 'cursor-grab active:cursor-grabbing' : ''
              } ${
                isSelected
                  ? 'ring-2 ring-cyan-400/90 ring-offset-2 ring-offset-[#0d1424] rounded-md'
                  : ''
              }`}
            >
              {/* Subtle component label tag on hover/select */}
              <div
                className={`absolute -top-5 left-0 px-1.5 py-0.5 rounded bg-slate-950/90 border border-slate-700 font-mono text-[9px] text-slate-200 whitespace-nowrap pointer-events-none transition-opacity ${
                  isSelected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                }`}
              >
                {comp.label}
              </div>

              {def.wokwiTag ? (
                <WokwiElementHost
                  comp={comp}
                  def={def}
                  snapshot={snapshot}
                  onUpdateProp={(k, v) => onUpdateCompProp(comp.id, k, v)}
                />
              ) : (
                <CustomSvgPart
                  comp={comp}
                  def={def}
                  snapshot={snapshot}
                  hoveredBbGroup={hoveredBbGroup}
                  onUpdateProp={(k, v) => onUpdateCompProp(comp.id, k, v)}
                />
              )}

              {/* Clickable Pin Hit-Targets (hidden from intercepting clicks during simulation unless hovered for voltage probe) */}
              {def.pins.map((pin) => {
                const pk = pinKey(comp.id, pin.name);
                const v = snapshot.nodeVoltage[pk];
                const isBb = pin.kind === 'breadboard';
                const isPendingStart =
                  pendingWire?.compId === comp.id && pendingWire?.pinName === pin.name;

                return (
                  <button
                    key={pin.name}
                    type="button"
                    aria-label={`${comp.label} pin ${pin.name}`}
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => handlePinClick(e, comp, pin)}
                    onMouseEnter={() => {
                      const pos = getPinWorldPos(comp, pin.name);
                      if (pos) {
                        setHoveredPin({
                          compId: comp.id,
                          compLabel: comp.label,
                          pin,
                          worldX: pos.x,
                          worldY: pos.y,
                          voltage: v,
                        });
                      }
                    }}
                    onMouseLeave={() => setHoveredPin(null)}
                    style={{
                      left: pin.x - (isBb ? 4.5 : 5.5),
                      top: pin.y - (isBb ? 4.5 : 5.5),
                      width: isBb ? 9 : 11,
                      height: isBb ? 9 : 11,
                    }}
                    className={`absolute rounded-full flex items-center justify-center transition-transform ${
                      snapshot.running
                        ? 'cursor-default bg-transparent hover:bg-emerald-400/40'
                        : isPendingStart
                        ? 'cursor-crosshair bg-cyan-400 ring-2 ring-white z-30'
                        : isBb
                        ? 'cursor-crosshair bg-transparent hover:bg-emerald-400/70 hover:scale-125'
                        : mode === 'wire' || pendingWire
                        ? 'cursor-crosshair bg-cyan-400/60 border border-white/90 hover:bg-emerald-400 hover:scale-125'
                        : 'cursor-crosshair bg-cyan-400/20 hover:bg-cyan-400 border border-transparent hover:border-white hover:scale-125'
                    }`}
                  />
                );
              })}
            </div>
          );
        })}

        {/* Wires SVG Layer (Tinkercad-style 90° orthogonal rounded wires + draggable bend handles) */}
        <svg
          className="absolute inset-0 overflow-visible pointer-events-none"
          width={2400}
          height={1600}
        >
          {wires.map((w) => {
            const c1 = components.find((c) => c.id === w.fromCompId);
            const c2 = components.find((c) => c.id === w.toCompId);
            if (!c1 || !c2) return null;
            const p1 = getPinWorldPos(c1, w.fromPin);
            const p2 = getPinWorldPos(c2, w.toPin);
            if (!p1 || !p2) return null;

            const fullPoints = getEffectiveWirePoints(p1, p2, w.waypoints);
            const interiorWaypoints = fullPoints.slice(1, -1);
            const d = buildOrthogonalRoundedWirePath(fullPoints, 10);
            const isSel = selectedWireId === w.id;

            return (
              <g key={w.id} className="pointer-events-auto cursor-pointer">
                {/* Invisible thick hit-area + double-click to insert a bend point */}
                <path
                  d={d}
                  fill="none"
                  stroke="transparent"
                  strokeWidth={14}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectWire(w.id);
                    onSelectComp(null);
                  }}
                  onDoubleClick={(e) => {
                    e.stopPropagation();
                    if (snapshot.running) return;
                    const clickPt = clientToWorld(e.clientX, e.clientY);
                    const snapped: WireWaypoint = {
                      x: Math.round(clickPt.x / 6) * 6,
                      y: Math.round(clickPt.y / 6) * 6,
                    };
                    // Find closest segment to insert the new bend handle
                    let bestIdx = interiorWaypoints.length;
                    let bestDist = Infinity;
                    for (let seg = 0; seg < fullPoints.length - 1; seg++) {
                      const a = fullPoints[seg];
                      const b = fullPoints[seg + 1];
                      const mx = (a.x + b.x) / 2;
                      const my = (a.y + b.y) / 2;
                      const dist = Math.hypot(snapped.x - mx, snapped.y - my);
                      if (dist < bestDist) {
                        bestDist = dist;
                        bestIdx = seg;
                      }
                    }
                    const nextWps = [...interiorWaypoints];
                    nextWps.splice(bestIdx, 0, snapped);
                    onSelectWire(w.id);
                    onUpdateWireWaypoints(w.id, nextWps);
                  }}
                />
                {/* Selection outer Tinkercad sky halo */}
                {isSel && (
                  <path
                    d={d}
                    fill="none"
                    stroke="rgba(56, 189, 248, 0.45)"
                    strokeWidth={8.5}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="pointer-events-none"
                  />
                )}
                {/* Drop shadow */}
                <path
                  d={d}
                  fill="none"
                  stroke="rgba(2, 6, 23, 0.72)"
                  strokeWidth={isSel ? 5.6 : 4.6}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="pointer-events-none"
                />
                {/* Main colored jumper wire */}
                <path
                  d={d}
                  fill="none"
                  stroke={w.color}
                  strokeWidth={isSel ? 3.8 : 2.8}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="pointer-events-none"
                />
                {/* Solder endpoints */}
                <circle cx={p1.x} cy={p1.y} r={isSel ? 4.4 : 3.4} fill={w.color} stroke={isSel ? '#38bdf8' : '#0f172a'} strokeWidth={isSel ? 1.8 : 1.2} />
                <circle cx={p2.x} cy={p2.y} r={isSel ? 4.4 : 3.4} fill={w.color} stroke={isSel ? '#38bdf8' : '#0f172a'} strokeWidth={isSel ? 1.8 : 1.2} />

                {/* Tinkercad-style draggable circular bend handles when wire is selected */}
                {isSel && !snapshot.running && (
                  <>
                    {/* Midpoint quick-insert handles on long segments */}
                    {fullPoints.slice(0, -1).map((segA, segIdx) => {
                      const segB = fullPoints[segIdx + 1];
                      const len = Math.hypot(segB.x - segA.x, segB.y - segA.y);
                      if (len < 42) return null;
                      const mx = Math.round(((segA.x + segB.x) / 2) / 6) * 6;
                      const my = Math.round(((segA.y + segB.y) / 2) / 6) * 6;
                      return (
                        <circle
                          key={`mid_${segIdx}`}
                          cx={mx}
                          cy={my}
                          r={4}
                          fill="#0f172a"
                          stroke="#38bdf8"
                          strokeWidth={1.4}
                          strokeDasharray="2 1"
                          className="cursor-copy opacity-75 hover:opacity-100"
                          onPointerDown={(e) => {
                            e.stopPropagation();
                            const nextWps = [...interiorWaypoints];
                            nextWps.splice(segIdx, 0, { x: mx, y: my });
                            onUpdateWireWaypoints(w.id, nextWps);
                            setDraggingWaypoint({
                              wireId: w.id,
                              index: segIdx,
                              allWaypoints: nextWps,
                            });
                          }}
                        />
                      );
                    })}

                    {/* Existing bend corner handles (drag to adjust, right-click to delete) */}
                    {interiorWaypoints.map((wp, wpIdx) => (
                      <g key={`wp_${wpIdx}`}>
                        <circle
                          cx={wp.x}
                          cy={wp.y}
                          r={7.5}
                          fill="rgba(56, 189, 248, 0.28)"
                          className="pointer-events-none"
                        />
                        <circle
                          cx={wp.x}
                          cy={wp.y}
                          r={5.2}
                          fill={w.color}
                          stroke="#e0f2fe"
                          strokeWidth={2}
                          className="cursor-move"
                          onPointerDown={(e) => {
                            e.stopPropagation();
                            if (e.button === 2) return;
                            setDraggingWaypoint({
                              wireId: w.id,
                              index: wpIdx,
                              allWaypoints: [...interiorWaypoints],
                            });
                          }}
                          onContextMenu={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            const nextWps = interiorWaypoints.filter((_, idx) => idx !== wpIdx);
                            onUpdateWireWaypoints(w.id, nextWps);
                          }}
                        />
                      </g>
                    ))}
                  </>
                )}
              </g>
            );
          })}

          {/* Pending live orthogonal wire preview with bend markers */}
          {pendingWire && (
            <g className="pointer-events-none">
              <path
                d={buildOrthogonalRoundedWirePath(
                  [
                    { x: pendingWire.startX, y: pendingWire.startY },
                    ...pendingWire.waypoints,
                    { x: pendingWire.curX, y: pendingWire.curY },
                  ],
                  10
                )}
                fill="none"
                stroke={wireColor}
                strokeWidth={3}
                strokeDasharray="6 4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {pendingWire.waypoints.map((wp, idx) => (
                <circle
                  key={idx}
                  cx={wp.x}
                  cy={wp.y}
                  r={4.5}
                  fill={wireColor}
                  stroke="#ffffff"
                  strokeWidth={1.6}
                />
              ))}
            </g>
          )}
        </svg>

        {/* Live Pin Tooltip */}
        {hoveredPin && (
          <div
            style={{
              position: 'absolute',
              left: hoveredPin.worldX + 12,
              top: hoveredPin.worldY - 26,
            }}
            className="pointer-events-none z-40 px-2 py-1 rounded bg-slate-950/95 border border-cyan-500/50 font-mono text-[10px] text-slate-100 whitespace-nowrap shadow-lg"
          >
            <span className="text-cyan-300 font-bold">{hoveredPin.compLabel}</span>
            <span className="text-slate-400"> · </span>
            <span>{hoveredPin.pin.label ?? hoveredPin.pin.name}</span>
            {snapshot.running && hoveredPin.voltage !== undefined && (
              <span className="ml-1.5 text-emerald-400 font-bold tabular-nums">
                {hoveredPin.voltage.toFixed(2)}V
              </span>
            )}
          </div>
        )}
      </div>

      {/* Bottom-left Hint Strip */}
      <div
        className={`absolute bottom-3 left-3 px-2.5 py-1.5 rounded-lg border text-[11px] font-mono pointer-events-none ${
          snapshot.running
            ? 'bg-emerald-950/90 border-emerald-500/50 text-emerald-200'
            : 'bg-slate-950/90 border-slate-800 text-slate-300'
        }`}
      >
        {snapshot.running
          ? 'Simulasi Aktif · Komponen Terkunci (Klik tombol/saklar/potensio langsung)'
          : pendingWire
          ? `Tarik kabel dari ${pendingWire.pinName} — klik kanvas untuk tekuk 90°, klik pin tujuan, Esc batal`
          : selectedWireId
          ? 'Kabel terpilih — geser titik tekuk, klik-ganda tambah tekuk, klik-kanan titik untuk hapus'
          : mode === 'wire'
          ? 'Mode Kabel: klik pin asal, klik kanvas untuk tekuk 90°, lalu klik pin tujuan'
          : 'Drag komponen · Klik pin tarik kabel 90° · Klik kabel untuk atur tekukan'}
      </div>

      {/* Bottom-right Zoom Controls */}
      <div className="absolute bottom-3 right-3 flex items-center gap-1 p-1 rounded-lg bg-slate-950/90 border border-slate-800">
        <button
          type="button"
          onClick={() => setZoom((z) => Math.max(0.45, Number((z - 0.1).toFixed(2))))}
          className="p-1.5 rounded hover:bg-slate-800 text-slate-300 cursor-pointer"
          title="Zoom Out"
        >
          <Minus className="w-3.5 h-3.5" />
        </button>
        <span className="px-1.5 font-mono text-[11px] text-slate-300 tabular-nums">
          {Math.round(zoom * 100)}%
        </span>
        <button
          type="button"
          onClick={() => setZoom((z) => Math.min(2.0, Number((z + 0.1).toFixed(2))))}
          className="p-1.5 rounded hover:bg-slate-800 text-slate-300 cursor-pointer"
          title="Zoom In"
        >
          <Plus className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={handleFitView}
          className="p-1.5 rounded hover:bg-slate-800 text-slate-300 cursor-pointer"
          title="Reset View"
        >
          <Maximize2 className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
