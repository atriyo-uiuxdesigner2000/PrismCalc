import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Eye,
  EyeOff,
  Plus,
  RotateCcw,
  Trash2,
  ZoomIn,
  ZoomOut,
  Grid,
  Pin,
} from 'lucide-react';
import { AngleMode, compileGraphFunction, formatNumber } from '../lib/mathEngine';

export interface GraphEquation {
  id: string;
  expr: string;
  color: string;
  visible: boolean;
}

interface GraphingViewProps {
  angleMode: AngleMode;
  onAngleModeChange: (mode: AngleMode) => void;
  equations: GraphEquation[];
  onEquationsChange: React.Dispatch<React.SetStateAction<GraphEquation[]>>;
}

const CURVE_PALETTE = ['#06B6D4', '#F59E0B', '#10B981', '#A78BFA', '#F43F5E', '#38BDF8'];

const PRESET_EQUATIONS = [
  { label: 'sin(x)', expr: 'sin(x)' },
  { label: 'x² - 4', expr: 'x^2 - 4' },
  { label: 'Damped wave', expr: 'exp(-0.15*x^2) * cos(3*x)' },
  { label: '1 / x', expr: '1 / x' },
  { label: 'ln(x)', expr: 'ln(x)' },
];

interface ViewportBounds {
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
}

const DEFAULT_BOUNDS: ViewportBounds = {
  xMin: -10,
  xMax: 10,
  yMin: -6.5,
  yMax: 6.5,
};

function niceStep(range: number, targetTicks = 8): number {
  const raw = range / targetTicks;
  const pow = Math.pow(10, Math.floor(Math.log10(raw)));
  const norm = raw / pow;
  if (norm < 1.5) return 1 * pow;
  if (norm < 3) return 2 * pow;
  if (norm < 7) return 5 * pow;
  return 10 * pow;
}

function formatAxisTick(n: number): string {
  if (Math.abs(n) < 1e-10) return '0';
  const abs = Math.abs(n);
  if (abs >= 1e5 || abs < 1e-3) return n.toExponential(1);
  return Number(n.toPrecision(6)).toString();
}

export const GraphingView: React.FC<GraphingViewProps> = ({
  angleMode,
  onAngleModeChange,
  equations,
  onEquationsChange,
}) => {
  const [bounds, setBounds] = useState<ViewportBounds>(DEFAULT_BOUNDS);
  const [showGrid, setShowGrid] = useState<boolean>(true);
  const [hoverPoint, setHoverPoint] = useState<{
    x: number;
    y: number;
    snappedCurveId?: string;
    snappedY?: number;
  } | null>(null);
  const [pinnedX, setPinnedX] = useState<number | null>(null);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const dragStateRef = useRef<{
    isDragging: boolean;
    moved: boolean;
    startX: number;
    startY: number;
    startBounds: ViewportBounds;
  } | null>(null);

  const compiledEquations = useMemo(() => {
    return equations.map((eq) => ({
      ...eq,
      compiled: compileGraphFunction(eq.expr, angleMode),
    }));
  }, [equations, angleMode]);

  const addEquation = (initialExpr = '') => {
    const nextColor = CURVE_PALETTE[equations.length % CURVE_PALETTE.length];
    onEquationsChange((prev) => [
      ...prev,
      {
        id: `eq-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        expr: initialExpr,
        color: nextColor,
        visible: true,
      },
    ]);
  };

  const updateEquationExpr = (id: string, expr: string) => {
    onEquationsChange((prev) => prev.map((e) => (e.id === id ? { ...e, expr } : e)));
  };

  const toggleEquationVisibility = (id: string) => {
    onEquationsChange((prev) =>
      prev.map((e) => (e.id === id ? { ...e, visible: !e.visible } : e))
    );
  };

  const removeEquation = (id: string) => {
    onEquationsChange((prev) => prev.filter((e) => e.id !== id));
  };

  const applyPreset = (expr: string) => {
    // If there is an empty slot, fill it; otherwise append if < 6, or replace first
    const emptySlot = equations.find((e) => !e.expr.trim());
    if (emptySlot) {
      updateEquationExpr(emptySlot.id, expr);
      return;
    }
    const alreadyExists = equations.some((e) => e.expr.trim() === expr);
    if (alreadyExists) return;
    if (equations.length < 5) {
      addEquation(expr);
    } else {
      updateEquationExpr(equations[0].id, expr);
    }
  };

  const zoomBy = useCallback((factor: number, centerX?: number, centerY?: number) => {
    setBounds((b) => {
      const cx = centerX ?? (b.xMin + b.xMax) / 2;
      const cy = centerY ?? (b.yMin + b.yMax) / 2;
      const newWidth = Math.min(Math.max((b.xMax - b.xMin) * factor, 1e-4), 1e6);
      const newHeight = Math.min(Math.max((b.yMax - b.yMin) * factor, 1e-4), 1e6);
      const rx = (cx - b.xMin) / (b.xMax - b.xMin);
      const ry = (cy - b.yMin) / (b.yMax - b.yMin);
      return {
        xMin: cx - rx * newWidth,
        xMax: cx + (1 - rx) * newWidth,
        yMin: cy - ry * newHeight,
        yMax: cy + (1 - ry) * newHeight,
      };
    });
  }, []);

  const resetView = () => {
    // Adjust y aspect ratio neatly based on canvas size if available
    const canvas = canvasRef.current;
    if (canvas && canvas.clientWidth > 0 && canvas.clientHeight > 0) {
      const aspect = canvas.clientHeight / canvas.clientWidth;
      const xHalf = 10;
      const yHalf = xHalf * aspect;
      setBounds({
        xMin: -xHalf,
        xMax: xHalf,
        yMin: -yHalf,
        yMax: yHalf,
      });
    } else {
      setBounds(DEFAULT_BOUNDS);
    }
    setPinnedX(null);
  };

  // Draw canvas
  const drawGraph = useCallback(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const width = container.clientWidth;
    const height = container.clientHeight;
    if (width === 0 || height === 0) return;

    const dpr = window.devicePixelRatio || 1;
    if (canvas.width !== Math.floor(width * dpr) || canvas.height !== Math.floor(height * dpr)) {
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.scale(dpr, dpr);

    // Background
    ctx.fillStyle = '#080B10';
    ctx.fillRect(0, 0, width, height);

    const xSpan = bounds.xMax - bounds.xMin;
    const ySpan = bounds.yMax - bounds.yMin;

    const toPxX = (x: number) => ((x - bounds.xMin) / xSpan) * width;
    const toPxY = (y: number) => height - ((y - bounds.yMin) / ySpan) * height;

    // Grid & ticks
    const stepX = niceStep(xSpan, Math.max(5, Math.floor(width / 110)));
    const stepY = niceStep(ySpan, Math.max(4, Math.floor(height / 85)));

    if (showGrid) {
      // Minor gridlines
      ctx.strokeStyle = '#111827';
      ctx.lineWidth = 1;
      const minorX = stepX / 4;
      const minorY = stepY / 4;

      const startMinorX = Math.ceil(bounds.xMin / minorX) * minorX;
      ctx.beginPath();
      for (let x = startMinorX; x <= bounds.xMax; x += minorX) {
        const px = Math.round(toPxX(x)) + 0.5;
        ctx.moveTo(px, 0);
        ctx.lineTo(px, height);
      }
      const startMinorY = Math.ceil(bounds.yMin / minorY) * minorY;
      for (let y = startMinorY; y <= bounds.yMax; y += minorY) {
        const py = Math.round(toPxY(y)) + 0.5;
        ctx.moveTo(0, py);
        ctx.lineTo(width, py);
      }
      ctx.stroke();

      // Major gridlines
      ctx.strokeStyle = '#1B2434';
      ctx.lineWidth = 1;
      const startMajorX = Math.ceil(bounds.xMin / stepX) * stepX;
      ctx.beginPath();
      for (let x = startMajorX; x <= bounds.xMax; x += stepX) {
        const px = Math.round(toPxX(x)) + 0.5;
        ctx.moveTo(px, 0);
        ctx.lineTo(px, height);
      }
      const startMajorY = Math.ceil(bounds.yMin / stepY) * stepY;
      for (let y = startMajorY; y <= bounds.yMax; y += stepY) {
        const py = Math.round(toPxY(y)) + 0.5;
        ctx.moveTo(0, py);
        ctx.lineTo(width, py);
      }
      ctx.stroke();
    }

    // Main Axes
    const zeroX = toPxX(0);
    const zeroY = toPxY(0);

    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    if (zeroX >= 0 && zeroX <= width) {
      ctx.moveTo(Math.round(zeroX) + 0.5, 0);
      ctx.lineTo(Math.round(zeroX) + 0.5, height);
    }
    if (zeroY >= 0 && zeroY <= height) {
      ctx.moveTo(0, Math.round(zeroY) + 0.5);
      ctx.lineTo(width, Math.round(zeroY) + 0.5);
    }
    ctx.stroke();

    // Axis Tick Labels
    ctx.font = '11px "JetBrains Mono", monospace';
    ctx.fillStyle = '#64748B';

    const labelYPos =
      zeroY >= 18 && zeroY <= height - 22 ? zeroY + 14 : zeroY < 18 ? 16 : height - 8;
    const startTickX = Math.ceil(bounds.xMin / stepX) * stepX;
    ctx.textAlign = 'center';
    for (let x = startTickX; x <= bounds.xMax; x += stepX) {
      if (Math.abs(x) < stepX * 1e-4) continue;
      const px = toPxX(x);
      if (px < 24 || px > width - 24) continue;
      ctx.fillText(formatAxisTick(x), px, labelYPos);
    }

    const labelXPos =
      zeroX >= 42 && zeroX <= width - 16 ? zeroX - 6 : zeroX < 42 ? 36 : width - 8;
    ctx.textAlign = zeroX < 42 ? 'left' : 'right';
    const startTickY = Math.ceil(bounds.yMin / stepY) * stepY;
    for (let y = startTickY; y <= bounds.yMax; y += stepY) {
      if (Math.abs(y) < stepY * 1e-4) continue;
      const py = toPxY(y);
      if (py < 14 || py > height - 14) continue;
      ctx.fillText(formatAxisTick(y), zeroX < 42 ? 8 : labelXPos, py + 4);
    }

    // Plot Functions
    const sampleStepPx = 1.25;
    const numSamples = Math.ceil(width / sampleStepPx);

    for (const eq of compiledEquations) {
      if (!eq.visible || !eq.compiled.fn) continue;
      const fn = eq.compiled.fn;

      ctx.strokeStyle = eq.color;
      ctx.lineWidth = 2.25;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.beginPath();

      let penDown = false;
      let prevPy = 0;
      let prevY = 0;

      for (let i = 0; i <= numSamples; i++) {
        const px = i * sampleStepPx;
        const x = bounds.xMin + (px / width) * xSpan;
        const y = fn(x);

        if (y === null || !Number.isFinite(y)) {
          penDown = false;
          continue;
        }

        const py = toPxY(y);

        // Asymptote / jump discontinuity detection
        if (penDown) {
          const dyPx = Math.abs(py - prevPy);
          const signFlipped = (y > 0 && prevY < 0) || (y < 0 && prevY > 0);
          if (dyPx > height * 0.85 && signFlipped) {
            penDown = false;
          } else if (dyPx > height * 2.5) {
            penDown = false;
          }
        }

        if (!penDown) {
          ctx.moveTo(px, py);
          penDown = true;
        } else {
          ctx.lineTo(px, py);
        }

        prevPy = py;
        prevY = y;
      }
      ctx.stroke();
    }

    // Pinned trace vertical line & points
    const activeTraceX = pinnedX ?? hoverPoint?.x ?? null;
    if (activeTraceX !== null && activeTraceX >= bounds.xMin && activeTraceX <= bounds.xMax) {
      const tracePxX = toPxX(activeTraceX);
      ctx.save();
      ctx.strokeStyle = pinnedX !== null ? 'rgba(6, 182, 212, 0.45)' : 'rgba(148, 163, 184, 0.25)';
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(tracePxX, 0);
      ctx.lineTo(tracePxX, height);
      ctx.stroke();
      ctx.restore();

      // Draw marker dots on all visible curves at traceX
      for (const eq of compiledEquations) {
        if (!eq.visible || !eq.compiled.fn) continue;
        const y = eq.compiled.fn(activeTraceX);
        if (y === null || !Number.isFinite(y)) continue;
        const py = toPxY(y);
        if (py < -20 || py > height + 20) continue;

        ctx.beginPath();
        ctx.arc(tracePxX, py, 4.5, 0, Math.PI * 2);
        ctx.fillStyle = eq.color;
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#080B10';
        ctx.stroke();
      }
    }

    // Hover horizontal hairline
    if (hoverPoint) {
      const hoverPy = toPxY(
        hoverPoint.snappedY !== undefined ? hoverPoint.snappedY : hoverPoint.y
      );
      if (hoverPy >= 0 && hoverPy <= height) {
        ctx.save();
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.2)';
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(0, hoverPy);
        ctx.lineTo(width, hoverPy);
        ctx.stroke();
        ctx.restore();
      }
    }

    ctx.restore();
  }, [bounds, compiledEquations, hoverPoint, pinnedX, showGrid]);

  useEffect(() => {
    drawGraph();
  }, [drawGraph]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const ro = new ResizeObserver(() => drawGraph());
    ro.observe(container);
    return () => ro.disconnect();
  }, [drawGraph]);

  // Pointer & Wheel Handlers
  const getGraphCoords = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const px = clientX - rect.left;
    const py = clientY - rect.top;
    const x = bounds.xMin + (px / rect.width) * (bounds.xMax - bounds.xMin);
    const y = bounds.yMax - (py / rect.height) * (bounds.yMax - bounds.yMin);
    return { x, y, px, py, rect };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStateRef.current = {
      isDragging: true,
      moved: false,
      startX: e.clientX,
      startY: e.clientY,
      startBounds: { ...bounds },
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const drag = dragStateRef.current;
    const canvas = canvasRef.current;
    if (!canvas) return;

    if (drag?.isDragging) {
      const dx = e.clientX - drag.startX;
      const dy = e.clientY - drag.startY;
      if (Math.hypot(dx, dy) > 3) {
        drag.moved = true;
      }
      const xSpan = drag.startBounds.xMax - drag.startBounds.xMin;
      const ySpan = drag.startBounds.yMax - drag.startBounds.yMin;
      const shiftX = (dx / canvas.clientWidth) * xSpan;
      const shiftY = (dy / canvas.clientHeight) * ySpan;

      setBounds({
        xMin: drag.startBounds.xMin - shiftX,
        xMax: drag.startBounds.xMax - shiftX,
        yMin: drag.startBounds.yMin + shiftY,
        yMax: drag.startBounds.yMax + shiftY,
      });
      return;
    }

    const coords = getGraphCoords(e.clientX, e.clientY);
    if (!coords) return;

    // Snap to closest visible curve within 24px vertically
    let bestCurveId: string | undefined;
    let bestY: number | undefined;
    let bestDistPx = 24;

    for (const eq of compiledEquations) {
      if (!eq.visible || !eq.compiled.fn) continue;
      const valY = eq.compiled.fn(coords.x);
      if (valY === null || !Number.isFinite(valY)) continue;
      const curvePy =
        coords.rect.height -
        ((valY - bounds.yMin) / (bounds.yMax - bounds.yMin)) * coords.rect.height;
      const dist = Math.abs(curvePy - coords.py);
      if (dist < bestDistPx) {
        bestDistPx = dist;
        bestCurveId = eq.id;
        bestY = valY;
      }
    }

    setHoverPoint({
      x: coords.x,
      y: coords.y,
      snappedCurveId: bestCurveId,
      snappedY: bestY,
    });
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const drag = dragStateRef.current;
    if (drag && !drag.moved) {
      const coords = getGraphCoords(e.clientX, e.clientY);
      if (coords) {
        setPinnedX((prev) =>
          prev !== null && Math.abs(prev - coords.x) < (bounds.xMax - bounds.xMin) * 0.015
            ? null
            : Number(coords.x.toPrecision(6))
        );
      }
    }
    dragStateRef.current = null;
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const coords = getGraphCoords(e.clientX, e.clientY);
    const factor = e.deltaY > 0 ? 1.14 : 0.88;
    zoomBy(factor, coords?.x, coords?.y);
  };

  const activeTraceX = pinnedX ?? hoverPoint?.x ?? null;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
      {/* Left Control Column */}
      <div className="lg:col-span-4 bg-[#0E131D] border border-slate-800/90 rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-4">
        <div className="space-y-4">
          {/* Header Row inside control panel */}
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-800/80">
            <h2 className="text-sm font-semibold text-slate-100">Functions</h2>
            <div className="flex items-center gap-2">
              <div className="inline-flex items-center bg-[#080B10] border border-slate-800 rounded-lg p-0.5">
                <button
                  type="button"
                  onClick={() => onAngleModeChange('RAD')}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    angleMode === 'RAD'
                      ? 'bg-slate-800 text-cyan-400'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  RAD
                </button>
                <button
                  type="button"
                  onClick={() => onAngleModeChange('DEG')}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    angleMode === 'DEG'
                      ? 'bg-slate-800 text-cyan-400'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  DEG
                </button>
              </div>
              <button
                type="button"
                onClick={() => addEquation('')}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 rounded-lg hover:bg-cyan-500/25 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add</span>
              </button>
            </div>
          </div>

          {/* Equation List */}
          <div className="space-y-2.5 max-h-[260px] overflow-y-auto pr-1">
            {compiledEquations.map((eq, idx) => {
              const hasError = eq.expr.trim().length > 0 && !eq.compiled.fn;
              const tracedVal =
                activeTraceX !== null && eq.visible && eq.compiled.fn
                  ? eq.compiled.fn(activeTraceX)
                  : null;

              return (
                <div
                  key={eq.id}
                  className="bg-[#080B10] border border-slate-800/90 rounded-xl p-2.5"
                >
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => toggleEquationVisibility(eq.id)}
                      aria-label={eq.visible ? 'Hide curve' : 'Show curve'}
                      className="w-7 h-7 rounded-lg bg-[#121826] flex items-center justify-center shrink-0 cursor-pointer hover:bg-slate-800 transition-colors"
                      style={{ color: eq.visible ? eq.color : '#475569' }}
                    >
                      {eq.visible ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                    </button>

                    <span className="text-xs font-mono-tabular text-slate-500 shrink-0">
                      f{idx + 1}(x)=
                    </span>

                    <input
                      type="text"
                      value={eq.expr}
                      onChange={(e) => updateEquationExpr(eq.id, e.target.value)}
                      placeholder="e.g. sin(x) or x^2 - 4"
                      spellCheck={false}
                      autoComplete="off"
                      aria-label={`Function ${idx + 1}`}
                      className="flex-1 min-w-0 bg-transparent text-sm font-mono-tabular text-slate-100 placeholder:text-slate-600 focus:outline-none"
                    />

                    {equations.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeEquation(eq.id)}
                        aria-label="Remove function"
                        className="p-1 text-slate-500 hover:text-rose-400 transition-colors shrink-0 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {hasError && (
                    <p className="mt-1.5 pl-9 text-[11px] text-rose-400 truncate">
                      {eq.compiled.error}
                    </p>
                  )}

                  {!hasError && tracedVal !== null && Number.isFinite(tracedVal) && (
                    <div className="mt-1.5 pl-9 flex items-center justify-between text-[11px] font-mono-tabular text-slate-400">
                      <span>y({formatNumber(activeTraceX!)})</span>
                      <span className="text-slate-200">{formatNumber(tracedVal)}</span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Quick Presets */}
          <div>
            <p className="text-xs text-slate-400 mb-2">Quick examples</p>
            <div className="flex flex-wrap gap-1.5">
              {PRESET_EQUATIONS.map((preset) => (
                <button
                  key={preset.expr}
                  type="button"
                  onClick={() => applyPreset(preset.expr)}
                  className="px-2.5 py-1.5 text-xs font-mono-tabular text-slate-300 bg-[#080B10] border border-slate-800 rounded-lg hover:border-slate-700 hover:text-cyan-300 transition-colors whitespace-nowrap cursor-pointer"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          {/* Pinned X Inspector */}
          <div className="pt-3 border-t border-slate-800/80">
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="text-xs text-slate-400 flex items-center gap-1.5">
                <Pin className="w-3.5 h-3.5 text-cyan-400" />
                <span>Evaluate at x</span>
              </span>
              {pinnedX !== null && (
                <button
                  type="button"
                  onClick={() => setPinnedX(null)}
                  className="text-xs text-slate-400 hover:text-slate-200 cursor-pointer"
                >
                  Unpin
                </button>
              )}
            </div>
            <input
              type="number"
              step="any"
              value={pinnedX ?? ''}
              onChange={(e) => {
                const v = e.target.value;
                setPinnedX(v === '' ? null : Number(v));
              }}
              placeholder="Click graph or type x..."
              className="w-full px-3 py-2 text-sm font-mono-tabular bg-[#080B10] border border-slate-800 rounded-lg text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-cyan-500/60"
            />
          </div>
        </div>

        {/* Viewport Bounds Controls */}
        <div className="pt-3 border-t border-slate-800/80 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-300">Viewport Range</span>
            <button
              type="button"
              onClick={resetView}
              className="inline-flex items-center gap-1 text-xs text-cyan-400 hover:text-cyan-300 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset</span>
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs font-mono-tabular">
            <label className="flex items-center gap-2 bg-[#080B10] border border-slate-800 rounded-lg px-2.5 py-1.5">
              <span className="text-slate-500">Xmin</span>
              <input
                type="number"
                step="any"
                value={Number(bounds.xMin.toFixed(3))}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  if (Number.isFinite(v) && v < bounds.xMax) {
                    setBounds((b) => ({ ...b, xMin: v }));
                  }
                }}
                className="w-full bg-transparent text-right text-slate-200 focus:outline-none"
              />
            </label>
            <label className="flex items-center gap-2 bg-[#080B10] border border-slate-800 rounded-lg px-2.5 py-1.5">
              <span className="text-slate-500">Xmax</span>
              <input
                type="number"
                step="any"
                value={Number(bounds.xMax.toFixed(3))}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  if (Number.isFinite(v) && v > bounds.xMin) {
                    setBounds((b) => ({ ...b, xMax: v }));
                  }
                }}
                className="w-full bg-transparent text-right text-slate-200 focus:outline-none"
              />
            </label>
            <label className="flex items-center gap-2 bg-[#080B10] border border-slate-800 rounded-lg px-2.5 py-1.5">
              <span className="text-slate-500">Ymin</span>
              <input
                type="number"
                step="any"
                value={Number(bounds.yMin.toFixed(3))}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  if (Number.isFinite(v) && v < bounds.yMax) {
                    setBounds((b) => ({ ...b, yMin: v }));
                  }
                }}
                className="w-full bg-transparent text-right text-slate-200 focus:outline-none"
              />
            </label>
            <label className="flex items-center gap-2 bg-[#080B10] border border-slate-800 rounded-lg px-2.5 py-1.5">
              <span className="text-slate-500">Ymax</span>
              <input
                type="number"
                step="any"
                value={Number(bounds.yMax.toFixed(3))}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  if (Number.isFinite(v) && v > bounds.yMin) {
                    setBounds((b) => ({ ...b, yMax: v }));
                  }
                }}
                className="w-full bg-transparent text-right text-slate-200 focus:outline-none"
              />
            </label>
          </div>
        </div>
      </div>

      {/* Main Canvas Stage */}
      <div className="lg:col-span-8 bg-[#0E131D] border border-slate-800/90 rounded-2xl p-3 flex flex-col">
        <div
          ref={containerRef}
          className="relative flex-1 min-h-[340px] sm:min-h-[440px] lg:min-h-[580px] rounded-xl overflow-hidden border border-slate-800/80 bg-[#080B10]"
        >
          <canvas
            ref={canvasRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerLeave={() => {
              dragStateRef.current = null;
              setHoverPoint(null);
            }}
            onWheel={handleWheel}
            className="w-full h-full block cursor-crosshair touch-none"
          />

          {/* Top-Left Live Coordinate Probe HUD */}
          <div className="pointer-events-none absolute top-3 left-3 bg-[#0E131D]/90 border border-slate-800 rounded-lg px-3 py-1.5 text-xs font-mono-tabular text-slate-300">
            {hoverPoint ? (
              <div className="flex items-center gap-3">
                <span>
                  <span className="text-slate-500">x:</span>{' '}
                  {formatNumber(hoverPoint.x)}
                </span>
                <span>
                  <span className="text-slate-500">y:</span>{' '}
                  <span className={hoverPoint.snappedY !== undefined ? 'text-cyan-300 font-semibold' : ''}>
                    {formatNumber(hoverPoint.snappedY ?? hoverPoint.y)}
                  </span>
                </span>
              </div>
            ) : (
              <span className="text-slate-400">Drag to pan · Scroll to zoom · Click to pin</span>
            )}
          </div>

          {/* Top-Right Canvas Controls */}
          <div className="absolute top-3 right-3 flex items-center gap-1 bg-[#0E131D]/90 border border-slate-800 rounded-lg p-1">
            <button
              type="button"
              onClick={() => zoomBy(0.75)}
              title="Zoom in"
              aria-label="Zoom in"
              className="p-1.5 text-slate-300 hover:text-white hover:bg-slate-800 rounded-md transition-colors cursor-pointer"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => zoomBy(1.33)}
              title="Zoom out"
              aria-label="Zoom out"
              className="p-1.5 text-slate-300 hover:text-white hover:bg-slate-800 rounded-md transition-colors cursor-pointer"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setShowGrid((g) => !g)}
              title="Toggle grid"
              aria-label="Toggle grid"
              className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                showGrid
                  ? 'text-cyan-400 bg-slate-800/80'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800'
              }`}
            >
              <Grid className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={resetView}
              title="Reset viewport"
              aria-label="Reset viewport"
              className="p-1.5 text-slate-300 hover:text-white hover:bg-slate-800 rounded-md transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
