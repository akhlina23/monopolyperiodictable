import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  ArrowRight,
  Calculator,
  CornerDownLeft,
  Delete,
  GripHorizontal,
  Maximize2,
  Minimize2,
  Minus,
  Redo2,
  Trash2,
  Undo2,
} from 'lucide-react';
import {
  CalcAngleMode,
  evaluateScientificExpression,
} from './calculatorEngine';

interface CalcHistoryRow {
  id: string;
  expr: string;
  resultText: string;
  fractionText: string | null;
  value: number;
  assignedVar?: string;
}

type KeypadTab = 'main' | 'abc' | 'func';

const COMPACT_W = 376;
const EXPANDED_W = 528;

export const UniversalCalculator: React.FC = () => {
  // Window state (starts minimized as dark-glass FAB at bottom-right; preserves all math state!)
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const [isExpanded, setIsExpanded] = useState<boolean>(false);
  const [position, setPosition] = useState<{ x: number; y: number } | null>(null);

  // Persistent Desmos-style calculator session state
  const [keypadTab, setKeypadTab] = useState<KeypadTab>('main');
  const [angleMode, setAngleMode] = useState<CalcAngleMode>('DEG');
  const [shiftUpper, setShiftUpper] = useState<boolean>(false);
  const [showFraction, setShowFraction] = useState<boolean>(false);
  const [inputExpr, setInputExpr] = useState<string>('');
  const [history, setHistory] = useState<CalcHistoryRow[]>([]);
  const [variables, setVariables] = useState<Record<string, number>>({});
  const [lastAns, setLastAns] = useState<number>(0);
  const [undoStack, setUndoStack] = useState<string[]>([]);
  const [redoStack, setRedoStack] = useState<string[]>([]);

  const inputRef = useRef<HTMLInputElement | null>(null);
  const historyEndRef = useRef<HTMLDivElement | null>(null);
  const dragOffset = useRef<{ dx: number; dy: number } | null>(null);
  const [isDraggingWindow, setIsDraggingWindow] = useState(false);

  const windowWidth = isExpanded ? EXPANDED_W : COMPACT_W;

  // Clamp window safely within current viewport bounds
  const clampPosition = useCallback(
    (x: number, y: number, w: number) => {
      if (typeof window === 'undefined') return { x, y };
      const maxW = Math.min(w, window.innerWidth - 16);
      const maxX = Math.max(8, window.innerWidth - maxW - 8);
      const maxY = Math.max(8, window.innerHeight - 160);
      return {
        x: Math.max(8, Math.min(x, maxX)),
        y: Math.max(8, Math.min(y, maxY)),
      };
    },
    []
  );

  // Initialize floating position in bottom-right area on first open
  useEffect(() => {
    if (isOpen && position === null && typeof window !== 'undefined') {
      const w = Math.min(windowWidth, window.innerWidth - 16);
      const estH = 540;
      setPosition(
        clampPosition(
          window.innerWidth - w - 20,
          Math.max(82, window.innerHeight - estH - 20),
          w
        )
      );
    }
  }, [isOpen, position, windowWidth, clampPosition]);

  // Re-clamp on viewport resize or expand/compact toggle
  useEffect(() => {
    if (!position) return;
    const handleResize = () => {
      setPosition((prev) => (prev ? clampPosition(prev.x, prev.y, windowWidth) : prev));
    };
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [windowWidth, clampPosition, position !== null]);

  // Auto-scroll history to latest line
  useEffect(() => {
    historyEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [history.length, isOpen]);

  // Live non-mutating preview evaluation of active input line
  const liveEval = useMemo(
    () => evaluateScientificExpression(inputExpr, angleMode, variables, lastAns),
    [inputExpr, angleMode, variables, lastAns]
  );

  // Input edit with Undo/Redo tracking
  const updateInputWithUndo = useCallback((nextExpr: string) => {
    setInputExpr((prev) => {
      if (prev === nextExpr) return prev;
      setUndoStack((u) => [...u.slice(-40), prev]);
      setRedoStack([]);
      return nextExpr;
    });
  }, []);

  const insertToken = useCallback(
    (token: string, cursorBackOffset = 0) => {
      const el = inputRef.current;
      const start = el?.selectionStart ?? inputExpr.length;
      const end = el?.selectionEnd ?? inputExpr.length;
      const next = inputExpr.slice(0, start) + token + inputExpr.slice(end);
      updateInputWithUndo(next);

      const targetCursor = Math.max(0, start + token.length - cursorBackOffset);
      requestAnimationFrame(() => {
        if (inputRef.current) {
          inputRef.current.focus();
          inputRef.current.setSelectionRange(targetCursor, targetCursor);
        }
      });
    },
    [inputExpr, updateInputWithUndo]
  );

  const handleBackspace = useCallback(() => {
    const el = inputRef.current;
    const start = el?.selectionStart ?? inputExpr.length;
    const end = el?.selectionEnd ?? inputExpr.length;
    if (start !== end) {
      const next = inputExpr.slice(0, start) + inputExpr.slice(end);
      updateInputWithUndo(next);
      requestAnimationFrame(() => {
        inputRef.current?.focus();
        inputRef.current?.setSelectionRange(start, start);
      });
      return;
    }
    if (start === 0) return;
    const next = inputExpr.slice(0, start - 1) + inputExpr.slice(start);
    updateInputWithUndo(next);
    requestAnimationFrame(() => {
      inputRef.current?.focus();
      inputRef.current?.setSelectionRange(start - 1, start - 1);
    });
  }, [inputExpr, updateInputWithUndo]);

  const moveCursor = useCallback((delta: -1 | 1) => {
    const el = inputRef.current;
    if (!el) return;
    el.focus();
    const pos = el.selectionStart ?? inputExpr.length;
    const nextPos = Math.max(0, Math.min(inputExpr.length, pos + delta));
    el.setSelectionRange(nextPos, nextPos);
  }, [inputExpr.length]);

  const handleUndo = useCallback(() => {
    setUndoStack((u) => {
      if (u.length === 0) return u;
      const prevVal = u[u.length - 1];
      setRedoStack((r) => [...r.slice(-40), inputExpr]);
      setInputExpr(prevVal);
      return u.slice(0, -1);
    });
  }, [inputExpr]);

  const handleRedo = useCallback(() => {
    setRedoStack((r) => {
      if (r.length === 0) return r;
      const nextVal = r[r.length - 1];
      setUndoStack((u) => [...u.slice(-40), inputExpr]);
      setInputExpr(nextVal);
      return r.slice(0, -1);
    });
  }, [inputExpr]);

  const handleCommitEnter = useCallback(() => {
    const trimmed = inputExpr.trim();
    if (!trimmed) return;
    const res = evaluateScientificExpression(trimmed, angleMode, variables, lastAns);
    if (!res.ok || res.value === null) return;

    const newRow: CalcHistoryRow = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      expr: trimmed,
      resultText: res.formatted,
      fractionText: res.fractionText,
      value: res.value,
      assignedVar: res.assignedVar,
    };

    setHistory((prev) => [...prev.slice(-40), newRow]);
    setLastAns(res.value);
    if (res.assignedVar) {
      setVariables((prev) => ({ ...prev, [res.assignedVar!]: res.value! }));
    }
    setUndoStack((u) => [...u.slice(-40), trimmed]);
    setRedoStack([]);
    setInputExpr('');
    requestAnimationFrame(() => inputRef.current?.focus());
  }, [inputExpr, angleMode, variables, lastAns]);

  const handleClearAll = useCallback(() => {
    setHistory([]);
    setVariables({});
    setLastAns(0);
    setInputExpr('');
    setUndoStack([]);
    setRedoStack([]);
  }, []);

  // Draggable Title Bar Pointer Handlers
  const handleTitlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    const cur = position ?? { x: 20, y: 100 };
    dragOffset.current = { dx: e.clientX - cur.x, dy: e.clientY - cur.y };
    setIsDraggingWindow(true);
  };

  const handleTitlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragOffset.current) return;
    const nextX = e.clientX - dragOffset.current.dx;
    const nextY = e.clientY - dragOffset.current.dy;
    setPosition(clampPosition(nextX, nextY, windowWidth));
  };

  const handleTitlePointerUp = () => {
    dragOffset.current = null;
    setIsDraggingWindow(false);
  };

  if (typeof document === 'undefined') return null;

  const keyBtnBase =
    'rounded-lg border border-white/10 bg-slate-900/80 hover:bg-slate-800/90 hover:border-white/25 text-[#F4F1EA] font-mono text-xs sm:text-sm font-semibold py-2 px-1 transition-colors cursor-pointer select-none flex items-center justify-center active:scale-[0.98]';
  const numBtnBase =
    'rounded-lg border border-white/12 bg-slate-950/90 hover:bg-slate-800/90 hover:border-sky-400/50 text-[#F4F1EA] font-mono text-sm font-bold py-2 px-1 transition-colors cursor-pointer select-none flex items-center justify-center active:scale-[0.98]';
  const opBtnBase =
    'rounded-lg border border-sky-400/25 bg-sky-500/12 hover:bg-sky-500/25 text-sky-200 font-mono text-sm font-bold py-2 px-1 transition-colors cursor-pointer select-none flex items-center justify-center active:scale-[0.98]';

  const qwertyRow1 = ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'];
  const qwertyRow2 = ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l'];
  const qwertyRow3 = ['z', 'x', 'c', 'v', 'b', 'n', 'm'];

  const portalContent = (
    <div className="fixed inset-0 pointer-events-none z-[9999]">
      {/* Minimized Floating FAB (Bottom-Right) */}
      {!isOpen && (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          aria-label="Buka Kalkulator Ilmiah Universal"
          className="pointer-events-auto fixed bottom-5 right-5 flex items-center gap-2.5 px-4 py-3 rounded-2xl bg-slate-950/90 backdrop-blur-xl border border-sky-400/50 text-[#F4F1EA] shadow-[0_12px_32px_rgba(2,6,23,0.75)] hover:border-sky-300 hover:bg-slate-900/95 transition-all cursor-pointer"
        >
          <Calculator className="w-4 h-4 text-sky-300 shrink-0" />
          <span className="text-xs sm:text-sm font-semibold whitespace-nowrap">
            Kalkulator Ilmiah
          </span>
          {history.length > 0 && (
            <span className="text-[11px] font-mono text-emerald-300 tabular-nums">
              · {history.length}
            </span>
          )}
        </button>
      )}

      {/* Draggable Floating Dark-Glass Desmos-Style Scientific Calculator */}
      {isOpen && position && (
        <div
          style={{
            left: `${position.x}px`,
            top: `${position.y}px`,
            width: `min(${windowWidth}px, calc(100vw - 16px))`,
          }}
          className="pointer-events-auto fixed rounded-2xl bg-[#070B14]/95 backdrop-blur-xl border border-white/15 shadow-[0_24px_64px_rgba(0,0,0,0.78)] flex flex-col overflow-hidden"
        >
          {/* Draggable Window Header Bar */}
          <div
            onPointerDown={handleTitlePointerDown}
            onPointerMove={handleTitlePointerMove}
            onPointerUp={handleTitlePointerUp}
            onPointerCancel={handleTitlePointerUp}
            className={`px-3.5 py-2.5 bg-slate-900/90 border-b border-white/10 flex items-center justify-between gap-2 select-none touch-none ${
              isDraggingWindow ? 'cursor-grabbing' : 'cursor-grab'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <GripHorizontal className="w-4 h-4 text-[#64748B] shrink-0" />
              <Calculator className="w-4 h-4 text-sky-300 shrink-0" />
              <span className="text-xs font-display font-bold text-[#F4F1EA] truncate">
                Kalkulator Ilmiah
              </span>
              <span className="text-[10px] font-mono text-sky-300 whitespace-nowrap">
                · {angleMode}
              </span>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => setIsExpanded((v) => !v)}
                title={isExpanded ? 'Mode Ringkas' : 'Perbesar Kalkulator'}
                aria-label={isExpanded ? 'Mode Ringkas' : 'Perbesar Kalkulator'}
                className="p-1.5 rounded-lg text-[#94A3B8] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                {isExpanded ? (
                  <Minimize2 className="w-3.5 h-3.5" />
                ) : (
                  <Maximize2 className="w-3.5 h-3.5" />
                )}
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                title="Minimize (Simpan Riwayat)"
                aria-label="Minimize Kalkulator"
                className="p-1.5 rounded-lg text-[#94A3B8] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                <Minus className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Scrollable Calculation History + Active Input Bar */}
          <div className="bg-slate-950/90 border-b border-white/10">
            {/* Active Variables Summary Strip (only when user defines variables like a = 5) */}
            {Object.keys(variables).length > 0 && (
              <div className="px-3 py-1.5 bg-slate-900/60 border-b border-white/8 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono text-amber-300 tabular-nums">
                {Object.entries(variables).map(([k, v]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => insertToken(k)}
                    className="hover:underline cursor-pointer"
                  >
                    {k} = {Number(v.toPrecision(6))}
                  </button>
                ))}
              </div>
            )}

            {/* Multi-line History */}
            <div
              className={`overflow-y-auto divide-y divide-white/8 ${
                isExpanded ? 'max-h-[210px]' : 'max-h-[145px]'
              }`}
            >
              {history.length === 0 ? (
                <div className="px-3.5 py-3 text-[11px] text-[#64748B] font-mono">
                  Ketik ekspresi langsung (misal: sin(37), sqrt(3^2+4^2), atau a = 5) lalu tekan Enter.
                </div>
              ) : (
                history.map((row) => {
                  const displayVal =
                    showFraction && row.fractionText ? row.fractionText : row.resultText;
                  return (
                    <div
                      key={row.id}
                      className="px-3.5 py-2 flex items-center justify-between gap-3 hover:bg-slate-900/50 transition-colors font-mono text-xs tabular-nums"
                    >
                      <button
                        type="button"
                        onClick={() => updateInputWithUndo(row.expr)}
                        title="Klik untuk menyalin ekspresi ke baris aktif"
                        className="text-left text-[#CBD5E1] hover:text-white truncate cursor-pointer"
                      >
                        {row.expr}
                      </button>
                      <button
                        type="button"
                        onClick={() => insertToken(String(row.value))}
                        title="Klik untuk menyisipkan hasil ini"
                        className="text-right font-bold text-emerald-300 hover:text-emerald-200 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        = {displayVal}
                      </button>
                    </div>
                  );
                })
              )}
              <div ref={historyEndRef} />
            </div>

            {/* Active Blue-Bordered Input Bar with Live Right-Aligned Result Preview */}
            <div className="p-2.5 bg-slate-950">
              <div className="rounded-xl border-2 border-sky-400/75 bg-slate-900/80 px-3 py-2 flex items-center gap-2 focus-within:border-sky-300">
                <input
                  ref={inputRef}
                  type="text"
                  value={inputExpr}
                  onChange={(e) => updateInputWithUndo(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleCommitEnter();
                    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
                      e.preventDefault();
                      if (e.shiftKey) handleRedo();
                      else handleUndo();
                    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
                      e.preventDefault();
                      handleRedo();
                    }
                  }}
                  placeholder="Ketik hitungan..."
                  aria-label="Ekspresi kalkulator ilmiah"
                  className="flex-1 min-w-0 bg-transparent text-sm sm:text-base font-mono text-[#F4F1EA] placeholder:text-[#64748B] focus:outline-none"
                />
                {inputExpr.trim().length > 0 && (
                  <div className="font-mono text-xs sm:text-sm font-bold tabular-nums whitespace-nowrap shrink-0">
                    {liveEval.ok ? (
                      <span className="text-emerald-300">
                        ={' '}
                        {showFraction && liveEval.fractionText
                          ? liveEval.fractionText
                          : liveEval.formatted}
                      </span>
                    ) : (
                      <span className="text-amber-300/85 text-[11px]" title={liveEval.errorHint}>
                        …
                      </span>
                    )}
                  </div>
                )}
              </div>
              {inputExpr.trim().length > 0 && !liveEval.ok && liveEval.errorHint && (
                <div className="mt-1 px-1 text-[10px] font-mono text-amber-300/90 truncate">
                  {liveEval.errorHint}
                </div>
              )}
            </div>
          </div>

          {/* Desmos-Style Top Utility Bar: main | abc | func | RAD/DEG | Undo | Redo | clear all */}
          <div className="px-2.5 py-2 bg-slate-900/90 border-b border-white/10 flex flex-wrap items-center justify-between gap-1.5">
            <div className="inline-flex rounded-lg bg-slate-950/90 border border-white/10 p-0.5 text-xs font-semibold">
              {(['main', 'abc', 'func'] as KeypadTab[]).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setKeypadTab(tab)}
                  className={`px-2.5 py-1 rounded-md cursor-pointer transition-colors whitespace-nowrap ${
                    keypadTab === tab
                      ? 'bg-sky-500/25 text-sky-200 font-bold'
                      : 'text-[#94A3B8] hover:text-white'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1">
              {/* RAD / DEG Toggle */}
              <div className="inline-flex rounded-lg bg-slate-950/90 border border-white/10 p-0.5 text-[10px] font-mono font-bold">
                <button
                  type="button"
                  onClick={() => setAngleMode('RAD')}
                  className={`px-2 py-1 rounded cursor-pointer ${
                    angleMode === 'RAD'
                      ? 'bg-amber-500/25 text-amber-200'
                      : 'text-[#64748B] hover:text-[#CBD5E1]'
                  }`}
                >
                  RAD
                </button>
                <button
                  type="button"
                  onClick={() => setAngleMode('DEG')}
                  className={`px-2 py-1 rounded cursor-pointer ${
                    angleMode === 'DEG'
                      ? 'bg-sky-500/25 text-sky-200'
                      : 'text-[#64748B] hover:text-[#CBD5E1]'
                  }`}
                >
                  DEG
                </button>
              </div>

              <button
                type="button"
                onClick={handleUndo}
                disabled={undoStack.length === 0}
                title="Undo"
                aria-label="Undo"
                className="p-1.5 rounded-lg bg-slate-950/80 border border-white/10 text-[#CBD5E1] hover:text-white disabled:opacity-35 cursor-pointer"
              >
                <Undo2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={handleRedo}
                disabled={redoStack.length === 0}
                title="Redo"
                aria-label="Redo"
                className="p-1.5 rounded-lg bg-slate-950/80 border border-white/10 text-[#CBD5E1] hover:text-white disabled:opacity-35 cursor-pointer"
              >
                <Redo2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={handleClearAll}
                title="Clear All"
                className="px-2 py-1.5 rounded-lg bg-slate-950/80 border border-white/10 text-[11px] font-semibold text-rose-300 hover:bg-rose-500/15 hover:border-rose-400/50 flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                <Trash2 className="w-3 h-3" />
                <span>clear all</span>
              </button>
            </div>
          </div>

          {/* Keypad Body */}
          <div className="p-2.5 bg-[#090E1A]">
            {/* TAB 1: MAIN KEYPAD (Exact Desmos Scientific Layout) */}
            {keypadTab === 'main' && (
              <div className="grid grid-cols-7 gap-1.5">
                {/* Row 1 */}
                <button type="button" onClick={() => insertToken('^2')} className={keyBtnBase}>
                  a²
                </button>
                <button type="button" onClick={() => insertToken('^')} className={keyBtnBase}>
                  aᵇ
                </button>
                <button type="button" onClick={() => insertToken('| |', 1)} className={keyBtnBase}>
                  |a|
                </button>
                <button type="button" onClick={() => insertToken('7')} className={numBtnBase}>
                  7
                </button>
                <button type="button" onClick={() => insertToken('8')} className={numBtnBase}>
                  8
                </button>
                <button type="button" onClick={() => insertToken('9')} className={numBtnBase}>
                  9
                </button>
                <button type="button" onClick={() => insertToken('÷')} className={opBtnBase}>
                  ÷
                </button>

                {/* Row 2 */}
                <button type="button" onClick={() => insertToken('sqrt()', 1)} className={keyBtnBase}>
                  √
                </button>
                <button type="button" onClick={() => insertToken('nthroot(,)', 2)} className={keyBtnBase}>
                  ⁿ√
                </button>
                <button type="button" onClick={() => insertToken('π')} className={keyBtnBase}>
                  π
                </button>
                <button type="button" onClick={() => insertToken('4')} className={numBtnBase}>
                  4
                </button>
                <button type="button" onClick={() => insertToken('5')} className={numBtnBase}>
                  5
                </button>
                <button type="button" onClick={() => insertToken('6')} className={numBtnBase}>
                  6
                </button>
                <button type="button" onClick={() => insertToken('×')} className={opBtnBase}>
                  ×
                </button>

                {/* Row 3 */}
                <button type="button" onClick={() => insertToken('sin()', 1)} className={keyBtnBase}>
                  sin
                </button>
                <button type="button" onClick={() => insertToken('cos()', 1)} className={keyBtnBase}>
                  cos
                </button>
                <button type="button" onClick={() => insertToken('tan()', 1)} className={keyBtnBase}>
                  tan
                </button>
                <button type="button" onClick={() => insertToken('1')} className={numBtnBase}>
                  1
                </button>
                <button type="button" onClick={() => insertToken('2')} className={numBtnBase}>
                  2
                </button>
                <button type="button" onClick={() => insertToken('3')} className={numBtnBase}>
                  3
                </button>
                <button type="button" onClick={() => insertToken('−')} className={opBtnBase}>
                  −
                </button>

                {/* Row 4 */}
                <button type="button" onClick={() => insertToken('(')} className={keyBtnBase}>
                  (
                </button>
                <button type="button" onClick={() => insertToken(')')} className={keyBtnBase}>
                  )
                </button>
                <button type="button" onClick={() => insertToken(',')} className={keyBtnBase}>
                  ,
                </button>
                <button type="button" onClick={() => insertToken('0')} className={numBtnBase}>
                  0
                </button>
                <button type="button" onClick={() => insertToken('.')} className={numBtnBase}>
                  .
                </button>
                <button type="button" onClick={() => insertToken('ans')} className={keyBtnBase}>
                  ans
                </button>
                <button type="button" onClick={() => insertToken('+')} className={opBtnBase}>
                  +
                </button>

                {/* Row 5: %, a/b fraction toggle, ←, →, Backspace, Blue Enter */}
                <button type="button" onClick={() => insertToken('%')} className={keyBtnBase}>
                  %
                </button>
                <button
                  type="button"
                  onClick={() => setShowFraction((v) => !v)}
                  title="Tampilkan hasil sebagai pecahan a/b jika memungkinkan"
                  className={`rounded-lg border font-mono text-xs font-bold py-2 px-1 transition-colors cursor-pointer flex items-center justify-center ${
                    showFraction
                      ? 'bg-emerald-500/25 border-emerald-400/70 text-emerald-200'
                      : 'border-white/10 bg-slate-900/80 text-[#CBD5E1] hover:bg-slate-800'
                  }`}
                >
                  a/b
                </button>
                <button
                  type="button"
                  onClick={() => moveCursor(-1)}
                  aria-label="Geser kursor kiri"
                  className={keyBtnBase}
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => moveCursor(1)}
                  aria-label="Geser kursor kanan"
                  className={keyBtnBase}
                >
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={handleBackspace}
                  aria-label="Hapus karakter"
                  className="rounded-lg border border-rose-400/25 bg-rose-500/12 hover:bg-rose-500/25 text-rose-200 py-2 px-1 transition-colors cursor-pointer flex items-center justify-center"
                >
                  <Delete className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handleCommitEnter}
                  aria-label="Hitung (Enter)"
                  className="col-span-2 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-bold py-2 px-2 transition-colors cursor-pointer flex items-center justify-center gap-1.5 shadow-[0_4px_14px_rgba(37,99,235,0.45)]"
                >
                  <CornerDownLeft className="w-4 h-4" />
                  <span className="text-xs">Enter</span>
                </button>
              </div>
            )}

            {/* TAB 2: ABC QWERTY VARIABLE KEYPAD */}
            {keypadTab === 'abc' && (
              <div className="space-y-1.5">
                <div className="grid grid-cols-10 gap-1">
                  {qwertyRow1.map((ch) => {
                    const out = shiftUpper ? ch.toUpperCase() : ch;
                    return (
                      <button
                        key={ch}
                        type="button"
                        onClick={() => insertToken(out)}
                        className={numBtnBase}
                      >
                        {out}
                      </button>
                    );
                  })}
                </div>
                <div className="grid grid-cols-9 gap-1 px-2">
                  {qwertyRow2.map((ch) => {
                    const out = shiftUpper ? ch.toUpperCase() : ch;
                    return (
                      <button
                        key={ch}
                        type="button"
                        onClick={() => insertToken(out)}
                        className={numBtnBase}
                      >
                        {out}
                      </button>
                    );
                  })}
                </div>
                <div className="grid grid-cols-10 gap-1">
                  <button
                    type="button"
                    onClick={() => setShiftUpper((v) => !v)}
                    className={`col-span-2 rounded-lg border font-mono text-[11px] font-bold py-2 transition-colors cursor-pointer ${
                      shiftUpper
                        ? 'bg-sky-500/25 border-sky-400/70 text-sky-200'
                        : 'border-white/10 bg-slate-900/80 text-[#CBD5E1]'
                    }`}
                  >
                    ⇧ Shift
                  </button>
                  {qwertyRow3.map((ch) => {
                    const out = shiftUpper ? ch.toUpperCase() : ch;
                    return (
                      <button
                        key={ch}
                        type="button"
                        onClick={() => insertToken(out)}
                        className={numBtnBase}
                      >
                        {out}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={handleBackspace}
                    aria-label="Hapus karakter"
                    className="rounded-lg border border-rose-400/25 bg-rose-500/12 hover:bg-rose-500/25 text-rose-200 py-2 transition-colors cursor-pointer flex items-center justify-center"
                  >
                    <Delete className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="grid grid-cols-9 gap-1">
                  <button type="button" onClick={() => insertToken(' = ')} className={opBtnBase}>
                    =
                  </button>
                  <button type="button" onClick={() => insertToken('(')} className={keyBtnBase}>
                    (
                  </button>
                  <button type="button" onClick={() => insertToken(')')} className={keyBtnBase}>
                    )
                  </button>
                  <button type="button" onClick={() => insertToken('[')} className={keyBtnBase}>
                    [
                  </button>
                  <button type="button" onClick={() => insertToken(']')} className={keyBtnBase}>
                    ]
                  </button>
                  <button type="button" onClick={() => insertToken('!')} className={keyBtnBase}>
                    !
                  </button>
                  <button type="button" onClick={() => insertToken('π')} className={keyBtnBase}>
                    π
                  </button>
                  <button
                    type="button"
                    onClick={handleCommitEnter}
                    className="col-span-2 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-bold py-2 transition-colors cursor-pointer flex items-center justify-center gap-1"
                  >
                    <CornerDownLeft className="w-3.5 h-3.5" />
                    <span className="text-xs">Enter</span>
                  </button>
                </div>
              </div>
            )}

            {/* TAB 3: FUNC SCIENTIFIC, INVERSE TRIG, STATS & COMBINATORICS KEYPAD */}
            {keypadTab === 'func' && (
              <div className="grid grid-cols-6 gap-1.5">
                {/* Row 1: Trig & Inverse Trig */}
                <button type="button" onClick={() => insertToken('sin()', 1)} className={keyBtnBase}>
                  sin
                </button>
                <button type="button" onClick={() => insertToken('cos()', 1)} className={keyBtnBase}>
                  cos
                </button>
                <button type="button" onClick={() => insertToken('tan()', 1)} className={keyBtnBase}>
                  tan
                </button>
                <button type="button" onClick={() => insertToken('sin⁻¹()', 1)} className={keyBtnBase}>
                  sin⁻¹
                </button>
                <button type="button" onClick={() => insertToken('cos⁻¹()', 1)} className={keyBtnBase}>
                  cos⁻¹
                </button>
                <button type="button" onClick={() => insertToken('tan⁻¹()', 1)} className={keyBtnBase}>
                  tan⁻¹
                </button>

                {/* Row 2: Stats & Combinatorics */}
                <button type="button" onClick={() => insertToken('mean()', 1)} className={keyBtnBase}>
                  mean
                </button>
                <button type="button" onClick={() => insertToken('stdev()', 1)} className={keyBtnBase}>
                  stdev
                </button>
                <button type="button" onClick={() => insertToken('stdevp()', 1)} className={keyBtnBase}>
                  stdevp
                </button>
                <button type="button" onClick={() => insertToken('nPr(,)', 2)} className={keyBtnBase}>
                  nPr
                </button>
                <button type="button" onClick={() => insertToken('nCr(,)', 2)} className={keyBtnBase}>
                  nCr
                </button>
                <button type="button" onClick={() => insertToken('!')} className={keyBtnBase}>
                  !
                </button>

                {/* Row 3: Powers, Roots, Exponentials, Abs, Round */}
                <button type="button" onClick={() => insertToken('^')} className={keyBtnBase}>
                  aᵇ
                </button>
                <button type="button" onClick={() => insertToken('sqrt()', 1)} className={keyBtnBase}>
                  √
                </button>
                <button type="button" onClick={() => insertToken('nthroot(,)', 2)} className={keyBtnBase}>
                  ⁿ√
                </button>
                <button type="button" onClick={() => insertToken('exp()', 1)} className={keyBtnBase}>
                  eˣ
                </button>
                <button type="button" onClick={() => insertToken('abs()', 1)} className={keyBtnBase}>
                  abs
                </button>
                <button type="button" onClick={() => insertToken('round()', 1)} className={keyBtnBase}>
                  round
                </button>

                {/* Row 4: Logs, Constants, Backspace, Enter */}
                <button type="button" onClick={() => insertToken('ln()', 1)} className={keyBtnBase}>
                  ln
                </button>
                <button type="button" onClick={() => insertToken('log()', 1)} className={keyBtnBase}>
                  log
                </button>
                <button type="button" onClick={() => insertToken('e')} className={keyBtnBase}>
                  e
                </button>
                <button type="button" onClick={() => insertToken('π')} className={keyBtnBase}>
                  π
                </button>
                <button
                  type="button"
                  onClick={handleBackspace}
                  aria-label="Hapus karakter"
                  className="rounded-lg border border-rose-400/25 bg-rose-500/12 hover:bg-rose-500/25 text-rose-200 py-2 transition-colors cursor-pointer flex items-center justify-center"
                >
                  <Delete className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handleCommitEnter}
                  aria-label="Hitung (Enter)"
                  className="rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-bold py-2 transition-colors cursor-pointer flex items-center justify-center"
                >
                  <CornerDownLeft className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );

  return createPortal(portalContent, document.body);
};
