import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, PlugZap, RotateCcw, X, Zap } from 'lucide-react';
import {
  WIRE_TERMINALS_15,
  WireTerminalSpec,
  createShuffledRightTerminals,
} from './nuclearPhysics';
import { soundManager } from '../../../utils/sound';

interface GeneratorWireModalProps {
  isOpen: boolean;
  onClose: () => void;
  onRepaired: () => void;
}

const ROW_HEIGHT = 34;
const PANEL_TOP_PAD = 18;
const LEFT_X = 96;
const RIGHT_X = 524;
const SVG_WIDTH = 620;
const SVG_HEIGHT = PANEL_TOP_PAD * 2 + WIRE_TERMINALS_15.length * ROW_HEIGHT;

function getRowCenterY(rowIdx: number): number {
  return PANEL_TOP_PAD + rowIdx * ROW_HEIGHT + ROW_HEIGHT / 2;
}

function buildCurvedWirePath(x1: number, y1: number, x2: number, y2: number): string {
  const dx = Math.max(80, Math.abs(x2 - x1) * 0.45);
  return `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`;
}

export const GeneratorWireModal: React.FC<GeneratorWireModalProps> = ({
  isOpen,
  onClose,
  onRepaired,
}) => {
  const [rightTerminals, setRightTerminals] = useState<WireTerminalSpec[]>(() =>
    createShuffledRightTerminals()
  );
  const [connectedIds, setConnectedIds] = useState<Set<number>>(() => new Set());
  const [selectedLeftId, setSelectedLeftId] = useState<number | null>(null);
  const [dragState, setDragState] = useState<{
    leftId: number;
    pointerX: number;
    pointerY: number;
  } | null>(null);
  const [statusMessage, setStatusMessage] = useState<string>(
    'Seret dari terminal kiri ke pasangan angka & warna yang sama di kanan (atau klik kiri lalu klik kanan).'
  );
  const [isErrorFlash, setIsErrorFlash] = useState<boolean>(false);

  const svgRef = useRef<SVGSVGElement | null>(null);

  const leftIndexById = useMemo(() => {
    const map = new Map<number, number>();
    WIRE_TERMINALS_15.forEach((t, idx) => map.set(t.id, idx));
    return map;
  }, []);

  const rightIndexById = useMemo(() => {
    const map = new Map<number, number>();
    rightTerminals.forEach((t, idx) => map.set(t.id, idx));
    return map;
  }, [rightTerminals]);

  // Reset puzzle when opened
  useEffect(() => {
    if (!isOpen) return;
    setRightTerminals(createShuffledRightTerminals());
    setConnectedIds(new Set());
    setSelectedLeftId(null);
    setDragState(null);
    setIsErrorFlash(false);
    setStatusMessage(
      'Hubungkan semua 15 kabel (01–15) berdasarkan warna & nomor untuk menyalakan ulang generator.'
    );
  }, [isOpen]);

  // Escape closes nested modal only
  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const getSvgCoords = (clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return { x: LEFT_X, y: 100 };
    const rect = svg.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * SVG_WIDTH;
    const y = ((clientY - rect.top) / rect.height) * SVG_HEIGHT;
    return { x, y };
  };

  const attemptConnect = (leftId: number, rightId: number) => {
    if (connectedIds.has(leftId)) return;
    if (leftId === rightId) {
      const next = new Set(connectedIds);
      next.add(leftId);
      setConnectedIds(next);
      setSelectedLeftId(null);
      setIsErrorFlash(false);
      soundManager.play(next.size === 15 ? 'quizSuccess' : 'hop');
      if (next.size === 15) {
        setStatusMessage('15/15 KABEL TERHUBUNG! Generator PLTN kembali online!');
        window.setTimeout(() => onRepaired(), 500);
      } else {
        setStatusMessage(
          `Kabel ${String(leftId).padStart(2, '0')} tersambung! (${next.size}/15 selesai)`
        );
      }
    } else {
      soundManager.play('alert');
      setIsErrorFlash(true);
      setStatusMessage(
        `Tidak cocok! Terminal kiri ${String(leftId).padStart(2, '0')} harus disambungkan ke terminal kanan ${String(
          leftId
        ).padStart(2, '0')}.`
      );
      setSelectedLeftId(null);
    }
  };

  const handleLeftPointerDown = (e: React.PointerEvent, leftId: number) => {
    if (connectedIds.has(leftId)) return;
    e.preventDefault();
    const pt = getSvgCoords(e.clientX, e.clientY);
    setSelectedLeftId(leftId);
    setDragState({ leftId, pointerX: pt.x, pointerY: pt.y });
    setIsErrorFlash(false);
  };

  const handleSvgPointerMove = (e: React.PointerEvent) => {
    if (!dragState) return;
    const pt = getSvgCoords(e.clientX, e.clientY);
    setDragState((prev) => (prev ? { ...prev, pointerX: pt.x, pointerY: pt.y } : null));
  };

  const handleSvgPointerUp = (e: React.PointerEvent) => {
    if (!dragState) return;
    const pt = getSvgCoords(e.clientX, e.clientY);
    // Check if dropped near any right terminal
    if (pt.x >= RIGHT_X - 46) {
      let nearestRight: WireTerminalSpec | null = null;
      let minDist = 24;
      rightTerminals.forEach((rt, idx) => {
        const cy = getRowCenterY(idx);
        const d = Math.abs(pt.y - cy);
        if (d < minDist) {
          minDist = d;
          nearestRight = rt;
        }
      });
      if (nearestRight) {
        attemptConnect(dragState.leftId, (nearestRight as WireTerminalSpec).id);
      }
    }
    setDragState(null);
  };

  const handleRightClick = (rightId: number) => {
    if (selectedLeftId === null) return;
    attemptConnect(selectedLeftId, rightId);
  };

  const handleResetWires = () => {
    setRightTerminals(createShuffledRightTerminals());
    setConnectedIds(new Set());
    setSelectedLeftId(null);
    setDragState(null);
    setIsErrorFlash(false);
  };

  return (
    <div
      className="fixed inset-0 z-[60] bg-black/80 flex items-center justify-center p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Fix Generator 15-Wire Matching Panel"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[92vh] rounded-xl bg-[#10131F] border border-amber-500/40 shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 py-3 bg-[#1A150D] border-b border-amber-500/30 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <PlugZap className="w-4 h-4 text-amber-400 shrink-0" />
            <div className="min-w-0">
              <h3 className="text-sm font-display font-bold text-[#F4F1EA] truncate">
                Fix Generator · Panel 15 Kabel Listrik (01–15)
              </h3>
              <p className="text-[10px] text-amber-200/80 truncate">
                Seret kabel atau klik terminal kiri → kanan sesuai nomor &amp; warna
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="font-mono text-xs font-extrabold px-2.5 py-1 rounded-md bg-[#0A0D16] border border-white/10 text-[#32C48D] tabular-nums">
              {connectedIds.size} / 15
            </span>
            <button
              type="button"
              onClick={handleResetWires}
              title="Acak ulang kabel"
              className="p-1.5 rounded-lg bg-white/5 hover:bg-white/15 text-[#CBD5E1] cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup panel kabel generator"
              className="p-1.5 rounded-lg bg-white/5 hover:bg-white/15 text-[#CBD5E1] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Interactive 15-Wire SVG Electrical Junction Box */}
        <div className="flex-1 overflow-y-auto p-3 bg-[#090B12] flex flex-col items-center">
          <div className="w-full max-w-[650px] rounded-xl bg-[#0D101B] border border-white/12 p-2 shadow-inner">
            <svg
              ref={svgRef}
              viewBox={`0 0 ${SVG_WIDTH} ${SVG_HEIGHT}`}
              className="w-full h-auto select-none touch-none"
              onPointerMove={handleSvgPointerMove}
              onPointerUp={handleSvgPointerUp}
              onPointerLeave={() => setDragState(null)}
            >
              {/* Dark metallic backplate rails */}
              <rect x="6" y="6" width="96" height={SVG_HEIGHT - 12} rx="8" fill="#141928" stroke="rgba(255,255,255,0.08)" />
              <rect x={SVG_WIDTH - 102} y="6" width="96" height={SVG_HEIGHT - 12} rx="8" fill="#141928" stroke="rgba(255,255,255,0.08)" />

              {/* Already Connected Curved Wires */}
              {Array.from(connectedIds).map((id) => {
                const lIdx = leftIndexById.get(id) ?? 0;
                const rIdx = rightIndexById.get(id) ?? 0;
                const spec = WIRE_TERMINALS_15[lIdx];
                const y1 = getRowCenterY(lIdx);
                const y2 = getRowCenterY(rIdx);
                const path = buildCurvedWirePath(LEFT_X, y1, RIGHT_X, y2);
                return (
                  <g key={`wire-conn-${id}`}>
                    <path d={path} fill="none" stroke="rgba(0,0,0,0.55)" strokeWidth="9" strokeLinecap="round" />
                    <path d={path} fill="none" stroke={spec.colorHex} strokeWidth="5.5" strokeLinecap="round" />
                    <path d={path} fill="none" stroke="rgba(255,255,255,0.3)" strokeWidth="1.5" strokeLinecap="round" />
                  </g>
                );
              })}

              {/* Active Dragging Preview Wire */}
              {dragState && (() => {
                const lIdx = leftIndexById.get(dragState.leftId) ?? 0;
                const spec = WIRE_TERMINALS_15[lIdx];
                const y1 = getRowCenterY(lIdx);
                const path = buildCurvedWirePath(LEFT_X, y1, dragState.pointerX, dragState.pointerY);
                return (
                  <g>
                    <path
                      d={path}
                      fill="none"
                      stroke={spec.colorHex}
                      strokeWidth="6"
                      strokeLinecap="round"
                      strokeDasharray="8 4"
                    />
                    <circle cx={dragState.pointerX} cy={dragState.pointerY} r="6.5" fill={spec.colorHex} stroke="#FFFFFF" strokeWidth="2" />
                  </g>
                );
              })()}

              {/* Left 15 Terminals (Ordered 01..15) */}
              {WIRE_TERMINALS_15.map((term, idx) => {
                const cy = getRowCenterY(idx);
                const isDone = connectedIds.has(term.id);
                const isSelected = selectedLeftId === term.id;
                return (
                  <g
                    key={`left-${term.id}`}
                    className={isDone ? 'cursor-default' : 'cursor-grab active:cursor-grabbing'}
                    onPointerDown={(e) => handleLeftPointerDown(e, term.id)}
                  >
                    {/* Terminal Housing */}
                    <rect
                      x="14"
                      y={cy - 12}
                      width="78"
                      height="24"
                      rx="6"
                      fill={isSelected ? '#1E293B' : '#0B0F1A'}
                      stroke={isSelected ? '#FFFFFF' : isDone ? '#32C48D' : term.colorHex}
                      strokeWidth={isSelected ? '2.2' : '1.4'}
                    />
                    {/* Color Swatch Bar */}
                    <rect x="20" y={cy - 7} width="22" height="14" rx="3" fill={term.colorHex} />
                    {/* Number Badge 01..15 */}
                    <text
                      x="64"
                      y={cy + 4}
                      textAnchor="middle"
                      fill="#F4F1EA"
                      fontSize="11.5"
                      fontWeight="800"
                      fontFamily="monospace"
                    >
                      {term.badge}
                    </text>
                    {/* Copper Connector Pin */}
                    <circle
                      cx={LEFT_X}
                      cy={cy}
                      r="6.5"
                      fill={isDone ? term.colorHex : '#334155'}
                      stroke={term.colorHex}
                      strokeWidth="2.5"
                    />
                  </g>
                );
              })}

              {/* Right 15 Terminals (Shuffled) */}
              {rightTerminals.map((term, idx) => {
                const cy = getRowCenterY(idx);
                const isDone = connectedIds.has(term.id);
                const isTargetHighlight = selectedLeftId !== null && !isDone;
                return (
                  <g
                    key={`right-${term.id}`}
                    className={isDone ? 'cursor-default' : 'cursor-pointer'}
                    onClick={() => handleRightClick(term.id)}
                  >
                    {/* Copper Receiver Pin */}
                    <circle
                      cx={RIGHT_X}
                      cy={cy}
                      r="6.5"
                      fill={isDone ? term.colorHex : '#334155'}
                      stroke={term.colorHex}
                      strokeWidth="2.5"
                    />
                    {/* Terminal Housing */}
                    <rect
                      x={RIGHT_X + 4}
                      y={cy - 12}
                      width="78"
                      height="24"
                      rx="6"
                      fill={isTargetHighlight ? '#172034' : '#0B0F1A'}
                      stroke={isDone ? '#32C48D' : term.colorHex}
                      strokeWidth="1.4"
                    />
                    {/* Number Badge 01..15 */}
                    <text
                      x={RIGHT_X + 28}
                      y={cy + 4}
                      textAnchor="middle"
                      fill="#F4F1EA"
                      fontSize="11.5"
                      fontWeight="800"
                      fontFamily="monospace"
                    >
                      {term.badge}
                    </text>
                    {/* Color Swatch Bar */}
                    <rect x={RIGHT_X + 52} y={cy - 7} width="22" height="14" rx="3" fill={term.colorHex} />
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        {/* Footer Status */}
        <div
          className={`px-4 py-2.5 border-t text-xs font-semibold flex items-center justify-between gap-2 shrink-0 ${
            connectedIds.size === 15
              ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-200'
              : isErrorFlash
                ? 'bg-red-500/15 border-red-500/40 text-red-200'
                : 'bg-[#0C0F18] border-white/10 text-[#CBD5E1]'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            {connectedIds.size === 15 ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
            ) : (
              <Zap className="w-4 h-4 shrink-0 text-amber-400" />
            )}
            <span className="truncate">{statusMessage}</span>
          </div>
          {selectedLeftId !== null && (
            <span className="font-mono text-[11px] text-amber-300 shrink-0">
              Terpilih: #{String(selectedLeftId).padStart(2, '0')}
            </span>
          )}
        </div>
      </div>
    </div>
  );
};
