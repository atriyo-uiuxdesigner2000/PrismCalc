import React, { useMemo, useState } from 'react';
import { ArrowLeftRight, Check, Copy } from 'lucide-react';
import { UNIT_CATEGORIES, convertUnit, formatUnitValue } from '../lib/units';

export const UnitConverterView: React.FC = () => {
  const [categoryId, setCategoryId] = useState<string>('length');
  const [fromUnitId, setFromUnitId] = useState<string>('km');
  const [toUnitId, setToUnitId] = useState<string>('mi');
  const [fromInput, setFromInput] = useState<string>('1');
  const [toInput, setToInput] = useState<string>(() => {
    const cat = UNIT_CATEGORIES[0];
    const fromU = cat.units.find((u) => u.id === 'km')!;
    const toU = cat.units.find((u) => u.id === 'mi')!;
    return formatUnitValue(convertUnit(1, fromU, toU));
  });
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const category = useMemo(
    () => UNIT_CATEGORIES.find((c) => c.id === categoryId) ?? UNIT_CATEGORIES[0],
    [categoryId]
  );

  const fromUnit = useMemo(
    () => category.units.find((u) => u.id === fromUnitId) ?? category.units[0],
    [category, fromUnitId]
  );

  const toUnit = useMemo(
    () => category.units.find((u) => u.id === toUnitId) ?? category.units[1] ?? category.units[0],
    [category, toUnitId]
  );

  const handleCategoryChange = (newCatId: string) => {
    const nextCat = UNIT_CATEGORIES.find((c) => c.id === newCatId);
    if (!nextCat) return;
    setCategoryId(newCatId);
    const defaultFrom = nextCat.units[0];
    const defaultTo = nextCat.units[1] ?? nextCat.units[0];
    setFromUnitId(defaultFrom.id);
    setToUnitId(defaultTo.id);

    const parsed = parseFloat(fromInput);
    if (Number.isFinite(parsed)) {
      setToInput(formatUnitValue(convertUnit(parsed, defaultFrom, defaultTo)));
    } else {
      setFromInput('1');
      setToInput(formatUnitValue(convertUnit(1, defaultFrom, defaultTo)));
    }
  };

  const handleFromInputChange = (val: string) => {
    setFromInput(val);
    if (val.trim() === '' || val === '-') {
      setToInput('');
      return;
    }
    const parsed = Number(val);
    if (!Number.isFinite(parsed)) {
      setToInput('');
      return;
    }
    setToInput(formatUnitValue(convertUnit(parsed, fromUnit, toUnit)));
  };

  const handleToInputChange = (val: string) => {
    setToInput(val);
    if (val.trim() === '' || val === '-') {
      setFromInput('');
      return;
    }
    const parsed = Number(val);
    if (!Number.isFinite(parsed)) {
      setFromInput('');
      return;
    }
    setFromInput(formatUnitValue(convertUnit(parsed, toUnit, fromUnit)));
  };

  const handleFromUnitChange = (newFromId: string) => {
    setFromUnitId(newFromId);
    const nextFrom = category.units.find((u) => u.id === newFromId) ?? category.units[0];
    const parsed = Number(fromInput);
    if (fromInput.trim() !== '' && Number.isFinite(parsed)) {
      setToInput(formatUnitValue(convertUnit(parsed, nextFrom, toUnit)));
    }
  };

  const handleToUnitChange = (newToId: string) => {
    setToUnitId(newToId);
    const nextTo = category.units.find((u) => u.id === newToId) ?? category.units[0];
    const parsed = Number(fromInput);
    if (fromInput.trim() !== '' && Number.isFinite(parsed)) {
      setToInput(formatUnitValue(convertUnit(parsed, fromUnit, nextTo)));
    }
  };

  const handleSwap = () => {
    const nextFrom = toUnit;
    const nextTo = fromUnit;
    setFromUnitId(nextFrom.id);
    setToUnitId(nextTo.id);
    const parsed = Number(fromInput);
    if (fromInput.trim() !== '' && Number.isFinite(parsed)) {
      setToInput(formatUnitValue(convertUnit(parsed, nextFrom, nextTo)));
    }
  };

  const handleCopy = async (text: string, id: string) => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1400);
    } catch {
      // ignore
    }
  };

  const unitEquivalence = useMemo(() => {
    const oneToOther = convertUnit(1, fromUnit, toUnit);
    return `1 ${fromUnit.symbol} = ${formatUnitValue(oneToOther)} ${toUnit.symbol}`;
  }, [fromUnit, toUnit]);

  const numericFrom = Number(fromInput);
  const hasValidInput = fromInput.trim() !== '' && Number.isFinite(numericFrom);

  return (
    <div className="max-w-5xl mx-auto w-full space-y-5 sm:space-y-6">
      {/* Category Selector */}
      <div className="bg-[#0E131D] border border-slate-800/90 rounded-2xl p-3">
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Unit categories">
          {UNIT_CATEGORIES.map((cat) => {
            const active = cat.id === category.id;
            return (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => handleCategoryChange(cat.id)}
                className={`px-3.5 py-2 text-xs sm:text-sm font-medium rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/35'
                    : 'text-slate-400 hover:text-slate-100 hover:bg-[#151C2B] border border-transparent'
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Primary Bidirectional Converter */}
      <div className="bg-[#0E131D] border border-slate-800/90 rounded-2xl p-5 sm:p-6">
        <div className="grid grid-cols-1 md:grid-cols-11 gap-4 items-center">
          {/* From Box */}
          <div className="md:col-span-5 bg-[#080B10] border border-slate-800/90 rounded-xl p-4 focus-within:border-cyan-500/60 transition-colors">
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="text-xs font-medium text-slate-400">From</span>
              <select
                value={fromUnit.id}
                onChange={(e) => handleFromUnitChange(e.target.value)}
                aria-label="From unit"
                className="bg-[#131926] border border-slate-700/80 text-slate-200 text-xs sm:text-sm rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-cyan-500 cursor-pointer"
              >
                {category.units.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} ({u.symbol})
                  </option>
                ))}
              </select>
            </div>
            <div className="flex items-baseline gap-2 mt-2">
              <input
                type="number"
                step="any"
                value={fromInput}
                onChange={(e) => handleFromInputChange(e.target.value)}
                placeholder="0"
                aria-label="From value"
                className="w-full bg-transparent text-2xl sm:text-3xl font-mono-tabular font-semibold text-white placeholder:text-slate-600 focus:outline-none"
              />
              <span className="text-sm font-mono-tabular text-slate-400 shrink-0">
                {fromUnit.symbol}
              </span>
            </div>
          </div>

          {/* Swap Button */}
          <div className="md:col-span-1 flex justify-center">
            <button
              type="button"
              onClick={handleSwap}
              aria-label="Swap units"
              title="Swap units"
              className="w-11 h-11 rounded-xl bg-[#151C2B] border border-slate-800 text-slate-300 hover:text-cyan-300 hover:border-cyan-500/40 flex items-center justify-center transition-colors cursor-pointer active:scale-95"
            >
              <ArrowLeftRight className="w-4 h-4" />
            </button>
          </div>

          {/* To Box */}
          <div className="md:col-span-5 bg-[#080B10] border border-slate-800/90 rounded-xl p-4 focus-within:border-cyan-500/60 transition-colors">
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="text-xs font-medium text-slate-400">To</span>
              <select
                value={toUnit.id}
                onChange={(e) => handleToUnitChange(e.target.value)}
                aria-label="To unit"
                className="bg-[#131926] border border-slate-700/80 text-slate-200 text-xs sm:text-sm rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-cyan-500 cursor-pointer"
              >
                {category.units.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} ({u.symbol})
                  </option>
                ))}
              </select>
            </div>
            <div className="flex items-baseline gap-2 mt-2">
              <input
                type="number"
                step="any"
                value={toInput}
                onChange={(e) => handleToInputChange(e.target.value)}
                placeholder="0"
                aria-label="To value"
                className="w-full bg-transparent text-2xl sm:text-3xl font-mono-tabular font-semibold text-cyan-300 placeholder:text-slate-600 focus:outline-none"
              />
              <span className="text-sm font-mono-tabular text-slate-400 shrink-0">
                {toUnit.symbol}
              </span>
            </div>
          </div>
        </div>

        {/* Formula & Copy Strip */}
        <div className="mt-4 pt-4 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs sm:text-sm font-mono-tabular text-slate-400">
            {unitEquivalence}
          </p>
          <button
            type="button"
            onClick={() => handleCopy(toInput, 'main-result')}
            disabled={!toInput}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-300 bg-[#151C2B] border border-slate-800 rounded-lg hover:bg-slate-800 disabled:opacity-40 transition-colors cursor-pointer"
          >
            {copiedId === 'main-result' ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-400" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>Copy Result</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* All Units Reference Grid */}
      <div className="bg-[#0E131D] border border-slate-800/90 rounded-2xl p-5 sm:p-6">
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-800/80">
          <h2 className="text-sm font-semibold text-slate-100">
            All {category.label} Equivalents
          </h2>
          <span className="text-xs text-slate-400">Click any row to set as target unit</span>
        </div>

        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {category.units.map((u) => {
            const converted = hasValidInput
              ? formatUnitValue(convertUnit(numericFrom, fromUnit, u))
              : '—';
            const isTarget = u.id === toUnit.id;
            const isSource = u.id === fromUnit.id;

            return (
              <div
                key={u.id}
                onClick={() => handleToUnitChange(u.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleToUnitChange(u.id);
                  }
                }}
                className={`flex items-center justify-between gap-3 px-3.5 py-3 rounded-xl border transition-colors cursor-pointer ${
                  isTarget
                    ? 'bg-cyan-500/10 border-cyan-500/40'
                    : isSource
                      ? 'bg-[#121826] border-slate-700/80'
                      : 'bg-[#080B10] border-slate-800/80 hover:border-slate-700 hover:bg-[#121826]'
                }`}
              >
                <div className="min-w-0">
                  <div className="text-xs font-medium text-slate-300 truncate">{u.name}</div>
                  <div className="text-[11px] font-mono-tabular text-slate-500">{u.symbol}</div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`text-sm font-mono-tabular font-semibold ${
                      isTarget ? 'text-cyan-300' : 'text-slate-100'
                    }`}
                  >
                    {converted}
                  </span>
                  {hasValidInput && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleCopy(converted, u.id);
                      }}
                      aria-label={`Copy ${u.name} value`}
                      className="p-1 text-slate-500 hover:text-slate-200 transition-colors cursor-pointer"
                    >
                      {copiedId === u.id ? (
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
