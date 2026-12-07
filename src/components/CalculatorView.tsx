import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Copy, Check, Delete, RotateCcw, Trash2, ArrowUpLeft, History, X } from 'lucide-react';
import {
  AngleMode,
  ComplexFormat,
  EvalResult,
  SCIENTIFIC_CONSTANTS,
  evaluateExpression,
} from '../lib/mathEngine';

export interface HistoryItem {
  id: string;
  expression: string;
  result: string;
  angleMode: AngleMode;
  isComplex: boolean;
  rawValue?: unknown;
}

interface CalculatorViewProps {
  angleMode: AngleMode;
  onAngleModeChange: (mode: AngleMode) => void;
  onSendToGraph: (expr: string) => void;
}

const SAMPLE_EXAMPLES = [
  { label: 'Complex multiplication', expr: '(3 + 4i) × (1 - 2i)' },
  { label: 'Polar phasor addition', expr: '5∠30 + 3∠60' },
  { label: 'Euler’s identity', expr: 'e^(i × π) + 1' },
  { label: 'Trigonometry', expr: 'sin(30) + cos(60)' },
];

export const CalculatorView: React.FC<CalculatorViewProps> = ({
  angleMode,
  onAngleModeChange,
  onSendToGraph,
}) => {
  const [expression, setExpression] = useState<string>('');
  const [complexFormat, setComplexFormat] = useState<ComplexFormat>('RECT');
  const [isSecond, setIsSecond] = useState<boolean>(false);
  const [ansValue, setAnsValue] = useState<unknown>(0);
  const [lastSubmittedExpr, setLastSubmittedExpr] = useState<string>('');
  const [committedResult, setCommittedResult] = useState<EvalResult | null>(null);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [sideTab, setSideTab] = useState<'history' | 'constants'>('history');
  const [mobilePad, setMobilePad] = useState<'basic' | 'sci'>('basic');
  const [showMobileDrawer, setShowMobileDrawer] = useState<boolean>(false);
  const [copied, setCopied] = useState<boolean>(false);

  const inputRef = useRef<HTMLInputElement>(null);

  const focusInputIfDesktop = () => {
    if (typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches) {
      return;
    }
    inputRef.current?.focus();
  };

  // Live evaluation preview while typing
  const liveEval = useMemo(() => {
    if (!expression.trim()) return null;
    return evaluateExpression(expression, {
      angleMode,
      complexFormat,
      ansValue,
    });
  }, [expression, angleMode, complexFormat, ansValue]);

  // Re-evaluate committed result when angleMode or complexFormat toggles
  useEffect(() => {
    if (lastSubmittedExpr && committedResult) {
      const updated = evaluateExpression(lastSubmittedExpr, {
        angleMode,
        complexFormat,
        ansValue,
      });
      setCommittedResult(updated);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [angleMode, complexFormat]);

  const insertToken = (token: string, moveCursorBack = 0) => {
    const input = inputRef.current;
    if (!input) {
      setExpression((prev) => prev + token);
      return;
    }

    const start = input.selectionStart ?? expression.length;
    const end = input.selectionEnd ?? expression.length;
    const next = expression.slice(0, start) + token + expression.slice(end);
    setExpression(next);

    requestAnimationFrame(() => {
      if (typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches) {
        return;
      }
      input.focus();
      const pos = start + token.length - moveCursorBack;
      input.setSelectionRange(pos, pos);
    });
  };

  const handleOperator = (op: string) => {
    // If expression is empty and we have a previous committed result, start with Ans
    if (!expression.trim() && committedResult?.ok && lastSubmittedExpr) {
      setExpression(`Ans ${op} `);
      requestAnimationFrame(() => focusInputIfDesktop());
      return;
    }
    insertToken(op);
  };

  const handleBackspace = () => {
    const input = inputRef.current;
    if (!input) {
      setExpression((prev) => prev.slice(0, -1));
      return;
    }
    const start = input.selectionStart ?? expression.length;
    const end = input.selectionEnd ?? expression.length;

    if (start !== end) {
      const next = expression.slice(0, start) + expression.slice(end);
      setExpression(next);
      requestAnimationFrame(() => {
        if (typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches) {
          return;
        }
        input.focus();
        input.setSelectionRange(start, start);
      });
    } else if (start > 0) {
      const next = expression.slice(0, start - 1) + expression.slice(start);
      setExpression(next);
      requestAnimationFrame(() => {
        if (typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches) {
          return;
        }
        input.focus();
        input.setSelectionRange(start - 1, start - 1);
      });
    }
  };

  const handleClear = () => {
    setExpression('');
    setCommittedResult(null);
    setLastSubmittedExpr('');
    focusInputIfDesktop();
  };

  const handleEvaluate = (overrideExpr?: string) => {
    const targetExpr = (overrideExpr ?? expression).trim();
    if (!targetExpr) return;

    const res = evaluateExpression(targetExpr, {
      angleMode,
      complexFormat,
      ansValue,
    });

    setCommittedResult(res);
    setLastSubmittedExpr(targetExpr);

    if (res.ok) {
      setAnsValue(res.rawValue);
      setHistory((prev) => [
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          expression: targetExpr,
          result: res.display,
          angleMode,
          isComplex: Boolean(res.complex?.isComplex),
          rawValue: res.rawValue,
        },
        ...prev.slice(0, 49),
      ]);
    }
  };

  const handleNegate = () => {
    const trimmed = expression.trim();
    if (!trimmed) {
      insertToken('-');
      return;
    }
    if (trimmed.startsWith('-(') && trimmed.endsWith(')')) {
      setExpression(trimmed.slice(2, -1));
    } else if (trimmed.startsWith('-')) {
      setExpression(trimmed.slice(1));
    } else {
      setExpression(`-(${trimmed})`);
    }
  };

  const isCommitted = Boolean(
    committedResult && expression.trim() === lastSubmittedExpr && lastSubmittedExpr !== ''
  );

  const showLivePreview = Boolean(
    !isCommitted && expression.trim() && liveEval?.ok
  );

  const handleCopyResult = async () => {
    const textToCopy = isCommitted && committedResult?.ok
      ? committedResult.display
      : liveEval?.ok
        ? liveEval.display
        : committedResult?.ok
          ? committedResult.display
          : '';
    if (!textToCopy) return;
    try {
      await navigator.clipboard.writeText(textToCopy);
      setCopied(true);
      setTimeout(() => setCopied(false), 1400);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === '=') {
      e.preventDefault();
      handleEvaluate();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      handleClear();
    }
  };

  // Global physical keyboard support (MacBook & Windows) even when input isn't focused
  const globalKeyHandlerRef = useRef<(e: KeyboardEvent) => void>(() => {});
  globalKeyHandlerRef.current = (e: KeyboardEvent) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (document.querySelector('[role="dialog"]')) return;

    const target = e.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT' ||
        target.isContentEditable)
    ) {
      return;
    }

    if (e.key === 'Enter' || e.key === '=') {
      e.preventDefault();
      handleEvaluate();
      return;
    }
    if (e.key === 'Escape' || e.key === 'Delete') {
      e.preventDefault();
      handleClear();
      return;
    }
    if (e.key === 'Backspace') {
      e.preventDefault();
      handleBackspace();
      return;
    }
    if (e.key === '*') {
      e.preventDefault();
      handleOperator(' × ');
      return;
    }
    if (e.key === '/') {
      e.preventDefault();
      handleOperator(' ÷ ');
      return;
    }
    if (e.key === '+') {
      e.preventDefault();
      handleOperator(' + ');
      return;
    }
    if (e.key === '-') {
      e.preventDefault();
      handleOperator(' - ');
      return;
    }
    if (/^[0-9.()^%!a-zA-Z]$/.test(e.key)) {
      e.preventDefault();
      insertToken(e.key);
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => globalKeyHandlerRef.current(e);
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    focusInputIfDesktop();
  }, []);

  const isErrorState = Boolean(isCommitted && committedResult && !committedResult.ok);

  const activeComplex = isCommitted
    ? committedResult?.ok && committedResult.complex?.isComplex
      ? committedResult.complex
      : null
    : liveEval?.ok && liveEval.complex?.isComplex
      ? liveEval.complex
      : null;

  const canCopy = Boolean(
    (isCommitted && committedResult?.ok) ||
      (!isCommitted && liveEval?.ok) ||
      committedResult?.ok
  );

  const displayedValue = committedResult?.ok ? committedResult.display : '0';
  const resultFontSizeClass =
    displayedValue.length > 20
      ? 'text-[clamp(1.05rem,3vw,1.5rem)]'
      : displayedValue.length > 13
        ? 'text-[clamp(1.25rem,3.8vw,1.9rem)]'
        : 'text-[clamp(1.5rem,5vw,2.35rem)]';

  return (
    <div className="flex-1 flex flex-col sm:max-w-4xl sm:mx-auto sm:w-full md:grid md:grid-cols-12 [@media(max-height:500px)]:flex [@media(max-height:500px)]:flex-col min-[1025px]:flex-none min-[1025px]:max-w-[1100px] min-[1025px]:my-auto min-[1025px]:grid min-[1025px]:grid-cols-12 gap-4 sm:gap-5 min-[1025px]:gap-6 md:items-stretch">
      {/* Main Calculator Console */}
      <div className="flex-1 sm:flex-none md:col-span-8 [@media(max-height:500px)]:w-full bg-[#0E131D] border border-slate-800/90 sm:shadow-[0_18px_50px_-15px_rgba(0,0,0,0.75)] rounded-2xl p-3 sm:p-5 lg:p-6 flex flex-col justify-between sm:block">
        <div>
          {/* Mode & Utility Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3 pb-2.5 sm:pb-4 border-b border-slate-800/80">
            <div className="flex items-center gap-1.5 sm:gap-2">
              {/* DEG / RAD Segmented Control */}
              <div
                className="inline-flex items-center bg-[#080B10] border border-slate-800 rounded-lg p-0.5"
                role="group"
                aria-label="Angle unit"
              >
                <button
                  type="button"
                  onClick={() => onAngleModeChange('DEG')}
                  className={`calc-touch-btn px-2 sm:px-3 py-1 sm:py-1.5 text-[11px] sm:text-xs font-medium rounded-md transition-all duration-75 active:scale-95 whitespace-nowrap shrink-0 cursor-pointer ${
                    angleMode === 'DEG'
                      ? 'bg-slate-800 text-cyan-400'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  DEG
                </button>
                <button
                  type="button"
                  onClick={() => onAngleModeChange('RAD')}
                  className={`calc-touch-btn px-2 sm:px-3 py-1 sm:py-1.5 text-[11px] sm:text-xs font-medium rounded-md transition-all duration-75 active:scale-95 whitespace-nowrap shrink-0 cursor-pointer ${
                    angleMode === 'RAD'
                      ? 'bg-slate-800 text-cyan-400'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  RAD
                </button>
              </div>

              {/* Complex Output Format Toggle */}
              <div
                className="inline-flex items-center bg-[#080B10] border border-slate-800 rounded-lg p-0.5"
                role="group"
                aria-label="Complex number format"
              >
                <button
                  type="button"
                  onClick={() => setComplexFormat('RECT')}
                  title="Rectangular form (a + bi)"
                  className={`calc-touch-btn px-2 sm:px-3 py-1 sm:py-1.5 text-[11px] sm:text-xs font-medium rounded-md transition-all duration-75 active:scale-95 whitespace-nowrap shrink-0 cursor-pointer ${
                    complexFormat === 'RECT'
                      ? 'bg-slate-800 text-amber-400'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  a + bi
                </button>
                <button
                  type="button"
                  onClick={() => setComplexFormat('POLAR')}
                  title="Polar form (r ∠ θ)"
                  className={`calc-touch-btn px-2 sm:px-3 py-1 sm:py-1.5 text-[11px] sm:text-xs font-medium rounded-md transition-all duration-75 active:scale-95 whitespace-nowrap shrink-0 cursor-pointer ${
                    complexFormat === 'POLAR'
                      ? 'bg-slate-800 text-amber-400'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  r ∠ θ
                </button>
              </div>

              {/* Mobile Basic / Sci Keypad Toggle (< 640px only) */}
              <div
                className="sm:hidden inline-flex items-center bg-[#080B10] border border-slate-800 rounded-lg p-0.5"
                role="group"
                aria-label="Keypad mode"
              >
                <button
                  type="button"
                  onClick={() => setMobilePad('basic')}
                  className={`calc-touch-btn px-2 py-1 text-[11px] font-medium rounded-md transition-all duration-75 active:scale-95 whitespace-nowrap shrink-0 cursor-pointer ${
                    mobilePad === 'basic'
                      ? 'bg-slate-800 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Basic
                </button>
                <button
                  type="button"
                  onClick={() => setMobilePad('sci')}
                  className={`calc-touch-btn px-2 py-1 text-[11px] font-medium rounded-md transition-all duration-75 active:scale-95 whitespace-nowrap shrink-0 cursor-pointer ${
                    mobilePad === 'sci'
                      ? 'bg-slate-800 text-cyan-300'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Sci
                </button>
              </div>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2">
              {expression.trim().includes('x') && (
                <button
                  type="button"
                  onClick={() => onSendToGraph(expression)}
                  className="calc-touch-btn px-2.5 sm:px-3 py-1 sm:py-1.5 text-[11px] sm:text-xs font-medium text-cyan-300 bg-cyan-500/10 border border-cyan-500/30 rounded-lg hover:bg-cyan-500/20 active:scale-95 transition-all duration-75 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Plot
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowMobileDrawer(true)}
                aria-label="Open calculation history"
                className="calc-touch-btn inline-flex md:hidden [@media(max-height:500px)]:inline-flex items-center gap-1.5 px-2 sm:px-3 py-1 sm:py-1.5 text-[11px] sm:text-xs font-medium text-slate-300 bg-[#151C2B] border border-slate-800 rounded-lg hover:bg-slate-800 active:scale-95 transition-all duration-75 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <History className="w-3.5 h-3.5 text-cyan-400" />
                <span className="hidden sm:inline">History</span>
              </button>
              <button
                type="button"
                onClick={handleCopyResult}
                disabled={!canCopy}
                aria-label="Copy result"
                className="calc-touch-btn inline-flex items-center gap-1.5 px-2 sm:px-3 py-1 sm:py-1.5 text-xs font-medium text-slate-300 bg-[#151C2B] border border-slate-800 rounded-lg hover:bg-slate-800 active:scale-95 disabled:opacity-40 disabled:pointer-events-none transition-all duration-75 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    <span className="hidden sm:inline">Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Copy</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Display Screen (fixed row heights to prevent any layout shift) */}
          <div className="mt-2.5 sm:mt-4 bg-[#080B10] border border-slate-800/90 rounded-xl p-3 sm:p-5">
            {/* Expression Input (supports smooth horizontal scrolling for long equations) */}
            <div className="h-7 sm:h-8 flex items-center gap-2 overflow-x-auto">
              <input
                ref={inputRef}
                type="text"
                value={expression}
                onChange={(e) => setExpression(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Type expression, e.g. (3 + 4i) * 2 or sin(45)"
                aria-label="Mathematical expression"
                spellCheck={false}
                autoComplete="off"
                className="w-full min-w-0 bg-transparent text-right text-[clamp(1rem,3.4vw,1.25rem)] font-mono-tabular text-slate-200 placeholder:text-slate-600 focus:outline-none overflow-x-auto"
              />
            </div>

            {/* Real-Time Live Answer Preview (fixed height, silent on incomplete/invalid) */}
            <div
              className="h-5 sm:h-6 mt-0.5 sm:mt-1 flex items-center justify-end overflow-x-auto"
              aria-live="polite"
            >
              {showLivePreview && liveEval ? (
                <span className="text-[clamp(0.75rem,2.4vw,0.95rem)] font-mono-tabular text-slate-400 opacity-60 whitespace-nowrap select-none">
                  = {liveEval.display}
                </span>
              ) : null}
            </div>

            {/* Primary Committed Output Readout (fixed height, clamp() responsive scaling) */}
            <div className="mt-1 sm:mt-2 h-10 sm:h-14 flex items-end justify-end">
              {isErrorState ? (
                <div className="text-right w-full overflow-hidden">
                  <p className="text-[clamp(1.1rem,3.5vw,1.5rem)] font-mono-tabular font-semibold text-rose-400 leading-tight truncate">
                    Syntax Error
                  </p>
                  <p className="text-[11px] sm:text-xs text-rose-400/80 truncate">{committedResult?.error}</p>
                </div>
              ) : (
                <div className="text-right w-full overflow-x-auto scroll-smooth">
                  <div
                    className={`${resultFontSizeClass} font-mono-tabular font-semibold tracking-tight leading-none whitespace-nowrap ${
                      isCommitted ? 'text-white' : 'text-slate-400'
                    }`}
                  >
                    {displayedValue}
                  </div>
                </div>
              )}
            </div>

            {/* Complex Breakdown Bar (fixed height slot to prevent layout shift) */}
            <div
              className={`mt-2 sm:mt-3 pt-2 sm:pt-2.5 h-6 sm:h-7 border-t flex items-center justify-between gap-4 text-[11px] sm:text-xs font-mono-tabular whitespace-nowrap overflow-x-auto ${
                activeComplex ? 'border-slate-800/80 text-slate-400' : 'border-transparent text-transparent select-none'
              }`}
              aria-hidden={!activeComplex}
            >
              {activeComplex ? (
                <>
                  <div className="flex items-center gap-3 sm:gap-4 shrink-0">
                    <span>
                      <span className="text-slate-500">Rect:</span>{' '}
                      <span className="text-slate-200">{activeComplex.rect}</span>
                    </span>
                    <span>
                      <span className="text-slate-500">Polar:</span>{' '}
                      <span className="text-amber-300">
                        {angleMode === 'DEG' ? activeComplex.polarDeg : activeComplex.polarRad}
                      </span>
                    </span>
                  </div>
                  <div className="flex items-center gap-3 sm:gap-4 shrink-0">
                    <span>
                      <span className="text-slate-500">|z|:</span>{' '}
                      <span className="text-slate-200">{activeComplex.magnitude}</span>
                    </span>
                    <span>
                      <span className="text-slate-500">∠:</span>{' '}
                      <span className="text-slate-200">
                        {angleMode === 'DEG'
                          ? `${activeComplex.phaseDeg}°`
                          : `${activeComplex.phaseRad} rad`}
                      </span>
                    </span>
                  </div>
                </>
              ) : (
                <span>&nbsp;</span>
              )}
            </div>
          </div>
        </div>

        {/* Mobile Portrait Keypad (< 640px): Fits cleanly on one screen with 44px-48px+ keys */}
        <div className="sm:hidden mt-3">
          {mobilePad === 'basic' ? (
            <div className="space-y-2">
              {/* Compact 5-column quick scientific & complex row */}
              <div className="grid grid-cols-5 gap-1.5">
                <KeyButton label="(" onClick={() => insertToken('(')} variant="fn" compact />
                <KeyButton label=")" onClick={() => insertToken(')')} variant="fn" compact />
                <KeyButton
                  label="i"
                  onClick={() => insertToken('i')}
                  variant="complex"
                  title="Imaginary unit (√-1)"
                  compact
                />
                <KeyButton label="π" onClick={() => insertToken('π')} variant="fn" compact />
                <KeyButton label="√x" onClick={() => insertToken('√(')} variant="fn" compact />
              </div>

              {/* Main 4-column thumb-friendly numeric & arithmetic pad */}
              <div className="grid grid-cols-4 gap-2">
                <KeyButton label="AC" onClick={handleClear} variant="danger" />
                <KeyButton
                  label="⌫"
                  ariaLabel="Backspace"
                  onClick={handleBackspace}
                  variant="op"
                  icon={<Delete className="w-4 h-4" />}
                />
                <KeyButton label="%" onClick={() => insertToken('%')} variant="op" />
                <KeyButton label="÷" onClick={() => handleOperator(' ÷ ')} variant="op" />

                <KeyButton label="7" onClick={() => insertToken('7')} variant="num" />
                <KeyButton label="8" onClick={() => insertToken('8')} variant="num" />
                <KeyButton label="9" onClick={() => insertToken('9')} variant="num" />
                <KeyButton label="×" onClick={() => handleOperator(' × ')} variant="op" />

                <KeyButton label="4" onClick={() => insertToken('4')} variant="num" />
                <KeyButton label="5" onClick={() => insertToken('5')} variant="num" />
                <KeyButton label="6" onClick={() => insertToken('6')} variant="num" />
                <KeyButton label="−" onClick={() => handleOperator(' - ')} variant="op" />

                <KeyButton label="1" onClick={() => insertToken('1')} variant="num" />
                <KeyButton label="2" onClick={() => insertToken('2')} variant="num" />
                <KeyButton label="3" onClick={() => insertToken('3')} variant="num" />
                <KeyButton label="+" onClick={() => handleOperator(' + ')} variant="op" />

                <KeyButton label="±" onClick={handleNegate} variant="num" />
                <KeyButton label="0" onClick={() => insertToken('0')} variant="num" />
                <KeyButton label="." onClick={() => insertToken('.')} variant="num" />
                <KeyButton label="=" onClick={() => handleEvaluate()} variant="equals" />
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              {/* Scientific & Complex 4-column pad */}
              <div className="grid grid-cols-4 gap-2">
                <KeyButton
                  label="2nd"
                  active={isSecond}
                  onClick={() => setIsSecond((v) => !v)}
                  variant="accentSubtle"
                />
                <KeyButton label="π" onClick={() => insertToken('π')} variant="fn" />
                <KeyButton label="e" onClick={() => insertToken('e')} variant="fn" />
                <KeyButton
                  label="i"
                  onClick={() => insertToken('i')}
                  variant="complex"
                  title="Imaginary unit (√-1)"
                />

                <KeyButton
                  label={isSecond ? 'asin' : 'sin'}
                  onClick={() => insertToken(isSecond ? 'asin(' : 'sin(')}
                  variant="fn"
                />
                <KeyButton
                  label={isSecond ? 'acos' : 'cos'}
                  onClick={() => insertToken(isSecond ? 'acos(' : 'cos(')}
                  variant="fn"
                />
                <KeyButton
                  label={isSecond ? 'atan' : 'tan'}
                  onClick={() => insertToken(isSecond ? 'atan(' : 'tan(')}
                  variant="fn"
                />
                <KeyButton
                  label="∠"
                  onClick={() => insertToken('∠')}
                  variant="complex"
                  title="Polar angle operator (e.g. 5∠45)"
                />

                <KeyButton
                  label={isSecond ? 'eˣ' : 'ln'}
                  onClick={() => insertToken(isSecond ? 'e^(' : 'ln(')}
                  variant="fn"
                />
                <KeyButton
                  label={isSecond ? '10ˣ' : 'log'}
                  onClick={() => insertToken(isSecond ? '10^(' : 'log(')}
                  variant="fn"
                />
                <KeyButton
                  label={isSecond ? '∛x' : '√x'}
                  onClick={() => insertToken(isSecond ? '∛(' : '√(')}
                  variant="fn"
                />
                <KeyButton
                  label="|z|"
                  onClick={() => insertToken('abs(')}
                  variant="complex"
                  title="Absolute value / Complex modulus"
                />

                <KeyButton
                  label={isSecond ? 'x³' : 'x²'}
                  onClick={() => insertToken(isSecond ? '^3' : '^2')}
                  variant="fn"
                />
                <KeyButton label="xʸ" onClick={() => insertToken('^')} variant="fn" />
                <KeyButton
                  label="arg"
                  onClick={() => insertToken('arg(')}
                  variant="complex"
                  title="Complex phase angle"
                />
                <KeyButton
                  label="conj"
                  onClick={() => insertToken('conj(')}
                  variant="complex"
                  title="Complex conjugate"
                />

                <KeyButton label="(" onClick={() => insertToken('(')} variant="fn" />
                <KeyButton label=")" onClick={() => insertToken(')')} variant="fn" />
                <KeyButton
                  label={isSecond ? '1/x' : 'n!'}
                  onClick={() => insertToken(isSecond ? '^(-1)' : '!')}
                  variant="fn"
                />
                <KeyButton
                  label="Ans"
                  onClick={() => insertToken('Ans')}
                  variant="fn"
                  title="Insert previous result"
                />
              </div>

              {/* Bottom Action Row in Sci mode for instant clear, backspace, switch to digits, or evaluate */}
              <div className="grid grid-cols-4 gap-2">
                <KeyButton label="AC" onClick={handleClear} variant="danger" />
                <KeyButton
                  label="⌫"
                  ariaLabel="Backspace"
                  onClick={handleBackspace}
                  variant="op"
                  icon={<Delete className="w-4 h-4" />}
                />
                <KeyButton
                  label="123"
                  ariaLabel="Switch to numeric keypad"
                  onClick={() => setMobilePad('basic')}
                  variant="num"
                />
                <KeyButton label="=" onClick={() => handleEvaluate()} variant="equals" />
              </div>
            </div>
          )}
        </div>

        {/* Desktop & Tablet Keypad Grid (>= 640px) */}
        <div className="hidden sm:grid mt-5 grid-cols-12 gap-4">
          {/* Scientific & Complex Functions (Left 6 columns) */}
          <div className="col-span-6 grid grid-cols-4 gap-2.5 pr-4 border-r border-slate-800/70">
            {/* Row 1 */}
            <KeyButton
              label="2nd"
              active={isSecond}
              onClick={() => setIsSecond((v) => !v)}
              variant="accentSubtle"
            />
            <KeyButton label="π" onClick={() => insertToken('π')} variant="fn" />
            <KeyButton label="e" onClick={() => insertToken('e')} variant="fn" />
            <KeyButton
              label="i"
              onClick={() => insertToken('i')}
              variant="complex"
              title="Imaginary unit (√-1)"
            />

            {/* Row 2 */}
            <KeyButton
              label={isSecond ? 'asin' : 'sin'}
              onClick={() => insertToken(isSecond ? 'asin(' : 'sin(')}
              variant="fn"
            />
            <KeyButton
              label={isSecond ? 'acos' : 'cos'}
              onClick={() => insertToken(isSecond ? 'acos(' : 'cos(')}
              variant="fn"
            />
            <KeyButton
              label={isSecond ? 'atan' : 'tan'}
              onClick={() => insertToken(isSecond ? 'atan(' : 'tan(')}
              variant="fn"
            />
            <KeyButton
              label="∠"
              onClick={() => insertToken('∠')}
              variant="complex"
              title="Polar angle operator (e.g. 5∠45)"
            />

            {/* Row 3 */}
            <KeyButton
              label={isSecond ? 'eˣ' : 'ln'}
              onClick={() => insertToken(isSecond ? 'e^(' : 'ln(')}
              variant="fn"
            />
            <KeyButton
              label={isSecond ? '10ˣ' : 'log'}
              onClick={() => insertToken(isSecond ? '10^(' : 'log(')}
              variant="fn"
            />
            <KeyButton
              label={isSecond ? '∛x' : '√x'}
              onClick={() => insertToken(isSecond ? '∛(' : '√(')}
              variant="fn"
            />
            <KeyButton
              label="|z|"
              onClick={() => insertToken('abs(')}
              variant="complex"
              title="Absolute value / Complex modulus"
            />

            {/* Row 4 */}
            <KeyButton
              label={isSecond ? 'x³' : 'x²'}
              onClick={() => insertToken(isSecond ? '^3' : '^2')}
              variant="fn"
            />
            <KeyButton label="xʸ" onClick={() => insertToken('^')} variant="fn" />
            <KeyButton
              label="arg"
              onClick={() => insertToken('arg(')}
              variant="complex"
              title="Complex phase angle"
            />
            <KeyButton
              label="conj"
              onClick={() => insertToken('conj(')}
              variant="complex"
              title="Complex conjugate"
            />

            {/* Row 5 */}
            <KeyButton label="(" onClick={() => insertToken('(')} variant="fn" />
            <KeyButton label=")" onClick={() => insertToken(')')} variant="fn" />
            <KeyButton
              label={isSecond ? '1/x' : 'n!'}
              onClick={() => insertToken(isSecond ? '^(-1)' : '!')}
              variant="fn"
            />
            <KeyButton
              label="Ans"
              onClick={() => insertToken('Ans')}
              variant="fn"
              title="Insert previous result"
            />
          </div>

          {/* Numeric & Primary Arithmetic Pad (Right 6 columns) */}
          <div className="col-span-6 grid grid-cols-4 gap-2.5">
            {/* Row 1 */}
            <KeyButton label="AC" onClick={handleClear} variant="danger" />
            <KeyButton
              label="⌫"
              ariaLabel="Backspace"
              onClick={handleBackspace}
              variant="op"
              icon={<Delete className="w-4 h-4" />}
            />
            <KeyButton label="%" onClick={() => insertToken('%')} variant="op" />
            <KeyButton label="÷" onClick={() => handleOperator(' ÷ ')} variant="op" />

            {/* Row 2 */}
            <KeyButton label="7" onClick={() => insertToken('7')} variant="num" />
            <KeyButton label="8" onClick={() => insertToken('8')} variant="num" />
            <KeyButton label="9" onClick={() => insertToken('9')} variant="num" />
            <KeyButton label="×" onClick={() => handleOperator(' × ')} variant="op" />

            {/* Row 3 */}
            <KeyButton label="4" onClick={() => insertToken('4')} variant="num" />
            <KeyButton label="5" onClick={() => insertToken('5')} variant="num" />
            <KeyButton label="6" onClick={() => insertToken('6')} variant="num" />
            <KeyButton label="−" onClick={() => handleOperator(' - ')} variant="op" />

            {/* Row 4 */}
            <KeyButton label="1" onClick={() => insertToken('1')} variant="num" />
            <KeyButton label="2" onClick={() => insertToken('2')} variant="num" />
            <KeyButton label="3" onClick={() => insertToken('3')} variant="num" />
            <KeyButton label="+" onClick={() => handleOperator(' + ')} variant="op" />

            {/* Row 5 */}
            <KeyButton label="±" onClick={handleNegate} variant="num" />
            <KeyButton label="0" onClick={() => insertToken('0')} variant="num" />
            <KeyButton label="." onClick={() => insertToken('.')} variant="num" />
            <KeyButton label="=" onClick={() => handleEvaluate()} variant="equals" />
          </div>
        </div>
      </div>

      {/* Tablet & Desktop Side Panel: History & Constants */}
      <div className="hidden md:flex [@media(max-height:500px)]:hidden md:col-span-4 bg-[#0E131D] border border-slate-800/90 sm:shadow-[0_18px_50px_-15px_rgba(0,0,0,0.75)] rounded-2xl p-4 sm:p-5 flex-col max-h-[610px]">
        <HistoryPanelBody
          sideTab={sideTab}
          setSideTab={setSideTab}
          history={history}
          onClearHistory={() => setHistory([])}
          onSelectExample={(expr) => {
            setExpression(expr);
            handleEvaluate(expr);
          }}
          onSelectHistory={(expr) => {
            setExpression(expr);
            focusInputIfDesktop();
          }}
          onInsertConstant={(val) => insertToken(val)}
        />
      </div>

      {/* Mobile Slide-Up History & Constants Drawer (< 768px or short landscape) */}
      {showMobileDrawer && (
        <div
          className="fixed inset-0 z-50 bg-black/70 flex items-end justify-center md:hidden [@media(max-height:500px)]:flex"
          onClick={() => setShowMobileDrawer(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Calculation history and constants"
        >
          <div
            className="w-full max-w-lg bg-[#0E131D] border-t border-x border-slate-800 rounded-t-2xl px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] max-h-[75dvh] flex flex-col shadow-[0_-16px_48px_rgba(0,0,0,0.7)] animate-[slideUp_180ms_cubic-bezier(0.16,1,0.3,1)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1 rounded-full bg-slate-700 mx-auto mb-3 shrink-0" />
            <HistoryPanelBody
              sideTab={sideTab}
              setSideTab={setSideTab}
              history={history}
              onClearHistory={() => setHistory([])}
              onSelectExample={(expr) => {
                setExpression(expr);
                handleEvaluate(expr);
                setShowMobileDrawer(false);
              }}
              onSelectHistory={(expr) => {
                setExpression(expr);
                setShowMobileDrawer(false);
              }}
              onInsertConstant={(val) => {
                insertToken(val);
                setShowMobileDrawer(false);
              }}
              onClose={() => setShowMobileDrawer(false)}
            />
          </div>
        </div>
      )}
    </div>
  );
};

interface HistoryPanelBodyProps {
  sideTab: 'history' | 'constants';
  setSideTab: (tab: 'history' | 'constants') => void;
  history: HistoryItem[];
  onClearHistory: () => void;
  onSelectExample: (expr: string) => void;
  onSelectHistory: (expr: string) => void;
  onInsertConstant: (val: string) => void;
  onClose?: () => void;
}

const HistoryPanelBody: React.FC<HistoryPanelBodyProps> = ({
  sideTab,
  setSideTab,
  history,
  onClearHistory,
  onSelectExample,
  onSelectHistory,
  onInsertConstant,
  onClose,
}) => {
  return (
    <>
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-800/80 shrink-0">
        <div className="inline-flex items-center bg-[#080B10] border border-slate-800 rounded-lg p-0.5">
          <button
            type="button"
            onClick={() => setSideTab('history')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              sideTab === 'history'
                ? 'bg-slate-800 text-slate-100'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            History
          </button>
          <button
            type="button"
            onClick={() => setSideTab('constants')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              sideTab === 'constants'
                ? 'bg-slate-800 text-slate-100'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Constants
          </button>
        </div>

        <div className="flex items-center gap-2">
          {sideTab === 'history' && history.length > 0 && (
            <button
              type="button"
              onClick={onClearHistory}
              className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-rose-400 transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear</span>
            </button>
          )}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close drawer"
              className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {sideTab === 'history' ? (
        <div className="mt-3 flex-1 overflow-y-auto pr-1 space-y-2">
          {history.length === 0 ? (
            <div className="py-3">
              <p className="text-xs text-slate-400 mb-3">
                Your calculations appear here. Try a quick example:
              </p>
              <div className="space-y-2">
                {SAMPLE_EXAMPLES.map((ex) => (
                  <button
                    key={ex.expr}
                    type="button"
                    onClick={() => onSelectExample(ex.expr)}
                    className="w-full text-left px-3 py-2.5 rounded-xl bg-[#080B10] border border-slate-800/80 hover:border-slate-700 hover:bg-[#121826] transition-colors cursor-pointer group"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs text-slate-400">{ex.label}</span>
                      <ArrowUpLeft className="w-3.5 h-3.5 text-slate-600 group-hover:text-cyan-400 transition-colors" />
                    </div>
                    <div className="mt-1 text-sm font-mono-tabular text-slate-200">
                      {ex.expr}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            history.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectHistory(item.expression)}
                className="w-full text-right px-3 py-2.5 rounded-xl bg-[#080B10] border border-slate-800/70 hover:border-slate-700 hover:bg-[#131926] transition-colors cursor-pointer group"
              >
                <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                  <span>{item.angleMode}</span>
                  <span className="truncate font-mono-tabular text-slate-400 group-hover:text-slate-300">
                    {item.expression}
                  </span>
                </div>
                <div
                  className={`mt-1 text-base font-mono-tabular font-semibold ${
                    item.isComplex ? 'text-amber-300' : 'text-slate-100'
                  }`}
                >
                  = {item.result}
                </div>
              </button>
            ))
          )}
        </div>
      ) : (
        <div className="mt-3 flex-1 overflow-y-auto pr-1 space-y-1.5">
          {SCIENTIFIC_CONSTANTS.map((c) => (
            <button
              key={c.symbol + c.name}
              type="button"
              onClick={() => onInsertConstant(c.insert)}
              className="w-full flex items-center justify-between gap-3 px-3 py-2 rounded-xl bg-[#080B10] border border-slate-800/70 hover:border-slate-700 hover:bg-[#131926] transition-colors cursor-pointer text-left"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-7 h-7 rounded-lg bg-[#151C2B] text-cyan-400 font-mono-tabular text-sm font-semibold flex items-center justify-center shrink-0">
                  {c.symbol}
                </span>
                <span className="text-xs text-slate-300 truncate">{c.name}</span>
              </div>
              <span className="text-xs font-mono-tabular text-slate-400 shrink-0">
                {c.value}
              </span>
            </button>
          ))}
        </div>
      )}

      {history.length > 0 && sideTab === 'history' && (
        <div className="mt-3 pt-3 border-t border-slate-800/80 flex items-center justify-between text-xs text-slate-400 shrink-0">
          <span>Last Ans</span>
          <button
            type="button"
            onClick={() => onInsertConstant('Ans')}
            className="inline-flex items-center gap-1 font-mono-tabular text-cyan-400 hover:text-cyan-300 cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Insert Ans</span>
          </button>
        </div>
      )}
    </>
  );
};

interface KeyButtonProps {
  label: string;
  ariaLabel?: string;
  title?: string;
  onClick: () => void;
  variant: 'num' | 'op' | 'fn' | 'complex' | 'equals' | 'danger' | 'accentSubtle';
  active?: boolean;
  compact?: boolean;
  icon?: React.ReactNode;
}

const KeyButton: React.FC<KeyButtonProps> = ({
  label,
  ariaLabel,
  title,
  onClick,
  variant,
  active,
  compact,
  icon,
}) => {
  const styles: Record<KeyButtonProps['variant'], string> = {
    num: 'bg-gradient-to-b from-[#1E2638] to-[#171E2E] hover:from-[#253046] hover:to-[#1D263A] text-slate-50 border-white/[0.08] hover:border-white/[0.14] shadow-[inset_0_1px_0_rgba(255,255,255,0.07),0_1px_2px_rgba(0,0,0,0.45)] text-[17px] font-medium font-mono-tabular',
    op: 'bg-cyan-500/[0.08] hover:bg-cyan-500/[0.15] text-cyan-300 border-cyan-500/20 hover:border-cyan-400/40 shadow-[inset_0_1px_0_rgba(255,255,255,0.04),0_1px_2px_rgba(0,0,0,0.35)] text-lg font-medium font-mono-tabular',
    fn: 'bg-[#111724] hover:bg-[#182032] text-slate-300 hover:text-white border-white/[0.05] hover:border-white/[0.11] shadow-[inset_0_1px_0_rgba(255,255,255,0.04),0_1px_2px_rgba(0,0,0,0.3)] text-xs sm:text-[13px] font-medium tracking-tight',
    complex:
      'bg-amber-500/[0.07] hover:bg-amber-500/[0.14] text-amber-300 border-amber-400/20 hover:border-amber-400/35 shadow-[inset_0_1px_0_rgba(255,255,255,0.04),0_1px_2px_rgba(0,0,0,0.3)] text-xs sm:text-[13px] font-medium font-mono-tabular',
    equals:
      'bg-gradient-to-b from-cyan-400 to-cyan-500 hover:from-cyan-300 hover:to-cyan-400 text-slate-950 border-cyan-300/60 shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_2px_10px_rgba(6,182,212,0.22)] text-xl font-bold font-mono-tabular',
    danger:
      'bg-rose-500/[0.10] hover:bg-rose-500/[0.18] text-rose-300 border-rose-500/25 hover:border-rose-400/40 shadow-[inset_0_1px_0_rgba(255,255,255,0.04),0_1px_2px_rgba(0,0,0,0.3)] text-xs sm:text-[13px] font-semibold tracking-wide',
    accentSubtle: active
      ? 'bg-cyan-500/20 text-cyan-200 border-cyan-400/45 shadow-[inset_0_1px_0_rgba(255,255,255,0.12)] text-xs sm:text-[13px] font-semibold'
      : 'bg-[#111724] hover:bg-[#182032] text-slate-400 hover:text-slate-200 border-white/[0.05] hover:border-white/[0.11] shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] text-xs sm:text-[13px] font-medium',
  };

  return (
    <button
      type="button"
      onClick={onClick}
      onTouchStart={() => {}}
      aria-label={ariaLabel ?? label}
      title={title}
      className={`calc-touch-btn ${
        compact
          ? 'min-h-[44px]'
          : 'min-h-[48px] sm:min-h-[52px] [@media(min-width:640px)_and_(max-height:500px)]:min-h-[42px]'
      } rounded-xl border flex items-center justify-center transition-all duration-75 active:translate-y-[1px] active:scale-[0.96] active:brightness-90 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${styles[variant]}`}
    >
      {icon ?? label}
    </button>
  );
};
