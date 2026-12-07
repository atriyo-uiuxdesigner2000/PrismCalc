import { useState } from 'react';
import { Keyboard, X } from 'lucide-react';
import { CalculatorView } from './components/CalculatorView';
import { GraphEquation, GraphingView } from './components/GraphingView';
import { UnitConverterView } from './components/UnitConverterView';
import { AngleMode } from './lib/mathEngine';

type WorkspaceTab = 'calculator' | 'graphing' | 'units';

export default function App() {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('calculator');
  const [calcAngleMode, setCalcAngleMode] = useState<AngleMode>('DEG');
  const [graphAngleMode, setGraphAngleMode] = useState<AngleMode>('RAD');
  const [showShortcuts, setShowShortcuts] = useState<boolean>(false);

  const [equations, setEquations] = useState<GraphEquation[]>([
    { id: 'eq-1', expr: 'sin(x)', color: '#06B6D4', visible: true },
    { id: 'eq-2', expr: '0.2 * x^2 - 2', color: '#F59E0B', visible: true },
  ]);

  const handleSendToGraph = (expr: string) => {
    const clean = expr.trim();
    if (!clean) return;
    setEquations((prev) => {
      const exists = prev.some((e) => e.expr.trim() === clean);
      if (exists) return prev;
      return [
        {
          id: `eq-${Date.now()}`,
          expr: clean,
          color: '#10B981',
          visible: true,
        },
        ...prev,
      ];
    });
    setActiveTab('graphing');
  };

  return (
    <div className="app-shell-dvh bg-[#080B10] text-slate-100 flex flex-col">
      {/* Top Navigation Bar (3-zone contract) */}
      <header className="border-b border-slate-800/80 bg-[#0B0F17]/95 sticky top-0 z-30 safe-header-insets">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 h-11 sm:h-14 flex items-center justify-between gap-3 sm:gap-8">
          {/* Zone 1: Brand Wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('calculator')}
            className="text-base sm:text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 rounded"
          >
            PrismCalc
          </button>

          {/* Zone 2: Primary Navigation Links */}
          <nav className="flex items-center gap-4 sm:gap-8 h-full" aria-label="Workspace modes">
            {(
              [
                { id: 'calculator', label: 'Calculator', mobileLabel: 'Calc' },
                { id: 'graphing', label: 'Graphing', mobileLabel: 'Graph' },
                { id: 'units', label: 'Unit Converter', mobileLabel: 'Units' },
              ] as const
            ).map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`relative h-full flex items-center text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:text-cyan-300 ${
                    isActive ? 'text-white' : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <span className="sm:hidden">{tab.mobileLabel}</span>
                  <span className="hidden sm:inline">{tab.label}</span>
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute bottom-0 left-0 right-0 h-0.5 bg-cyan-400"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single Primary Action */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={() => setShowShortcuts(true)}
              aria-label="Keyboard shortcuts"
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 text-xs font-medium text-slate-200 bg-[#151C2B] border border-slate-800 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
            >
              <Keyboard className="w-3.5 h-3.5 text-cyan-400" />
              <span className="hidden sm:inline">Shortcuts</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Workspace */}
      <main className="flex-1 flex flex-col max-w-7xl w-full mx-auto safe-main-insets pt-2 sm:pt-6">
        {activeTab === 'calculator' && (
          <CalculatorView
            angleMode={calcAngleMode}
            onAngleModeChange={setCalcAngleMode}
            onSendToGraph={handleSendToGraph}
          />
        )}

        {activeTab === 'graphing' && (
          <GraphingView
            angleMode={graphAngleMode}
            onAngleModeChange={setGraphAngleMode}
            equations={equations}
            onEquationsChange={setEquations}
          />
        )}

        {activeTab === 'units' && <UnitConverterView />}
      </main>

      {/* Keyboard & Syntax Quick Reference Modal */}
      {showShortcuts && (
        <div
          className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
          onClick={() => setShowShortcuts(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="shortcuts-title"
        >
          <div
            className="w-full max-w-lg bg-[#0E131D] border border-slate-800 rounded-2xl p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <h2 id="shortcuts-title" className="text-base font-semibold text-white">
                Keyboard & Expression Reference
              </h2>
              <button
                type="button"
                onClick={() => setShowShortcuts(false)}
                aria-label="Close"
                className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="mt-4 space-y-4 text-sm">
              <div>
                <h3 className="text-xs font-semibold text-slate-400 mb-2">
                  Scientific & Keyboard Controls
                </h3>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="flex justify-between bg-[#080B10] border border-slate-800/80 rounded-lg px-3 py-2">
                    <span className="text-slate-400">Evaluate</span>
                    <kbd className="font-mono-tabular text-cyan-300">Enter</kbd>
                  </div>
                  <div className="flex justify-between bg-[#080B10] border border-slate-800/80 rounded-lg px-3 py-2">
                    <span className="text-slate-400">Clear</span>
                    <kbd className="font-mono-tabular text-cyan-300">Esc</kbd>
                  </div>
                  <div className="flex justify-between bg-[#080B10] border border-slate-800/80 rounded-lg px-3 py-2">
                    <span className="text-slate-400">Power</span>
                    <kbd className="font-mono-tabular text-slate-200">x^y</kbd>
                  </div>
                  <div className="flex justify-between bg-[#080B10] border border-slate-800/80 rounded-lg px-3 py-2">
                    <span className="text-slate-400">Factorial</span>
                    <kbd className="font-mono-tabular text-slate-200">n!</kbd>
                  </div>
                </div>
              </div>

              <div>
                <h3 className="text-xs font-semibold text-slate-400 mb-2">
                  Complex Numbers
                </h3>
                <div className="space-y-1.5 text-xs font-mono-tabular bg-[#080B10] border border-slate-800/80 rounded-xl p-3 text-slate-300">
                  <div className="flex justify-between">
                    <span className="text-slate-400">Rectangular</span>
                    <span>(3 + 4i) * (1 - 2i)</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Polar phasor</span>
                    <span>5∠45 + 3∠30</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Modulus / Phase / Conj</span>
                    <span>abs(z), arg(z), conj(z)</span>
                  </div>
                </div>
              </div>

              <div>
                <h3 className="text-xs font-semibold text-slate-400 mb-2">
                  Graphing Canvas
                </h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Drag anywhere to pan, scroll to zoom around the cursor, hover curves to snap
                  and inspect coordinates, or click to pin an x-value across all visible functions.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
