import React, { useState, useMemo, useEffect } from 'react';
import {
  ArrowLeftRight,
  Star,
  Copy,
  Check,
  Plus,
  Trash2,
  Clock,
  AlertTriangle,
  History,
  Bookmark,
} from 'lucide-react';
import {
  PrismEngine,
  COMMON_TIMEZONES,
  type CustomFormula,
  type RoundingMode,
  type UnitCategory,
} from '../engine';
import {
  loadCustomFormulas,
  saveCustomFormulas,
  loadFavourites,
  saveFavourites,
  loadHistory,
  saveHistory,
  type ConversionToolKind,
  type FavouritePreset,
  type HistoryEntry,
} from '../lib/workspaceStorage';
import { triggerDownload } from '../lib/fileConverters';
import { BatchCsvPanel } from './BatchCsvPanel';
import { LiveDownloadButton } from './LiveActionButton';

const UNIT_CATEGORIES: { id: Exclude<UnitCategory, 'data'>; label: string }[] = [
  { id: 'length', label: 'Length' },
  { id: 'mass', label: 'Mass' },
  { id: 'temperature', label: 'Temperature' },
  { id: 'area', label: 'Area' },
  { id: 'volume', label: 'Volume' },
  { id: 'speed', label: 'Speed' },
  { id: 'time', label: 'Time' },
  { id: 'pressure', label: 'Pressure' },
  { id: 'energy', label: 'Energy' },
];

const TOOL_TABS: { id: ConversionToolKind; label: string }[] = [
  { id: 'units', label: 'Units' },
  { id: 'data', label: 'Data Size' },
  { id: 'bases', label: 'Number Base' },
  { id: 'timezones', label: 'Time Zones' },
  { id: 'colors', label: 'Colors' },
  { id: 'formulas', label: 'Formulas' },
  { id: 'batch', label: 'Batch & CSV' },
];

function formatCurrentLocalInput(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}`;
}

export const PrecisionWorkspaceTab: React.FC = () => {
  const [tool, setTool] = useState<ConversionToolKind>('units');
  const [precision, setPrecision] = useState(6);
  const [roundingMode, setRoundingMode] = useState<RoundingMode>('HALF_UP');

  // Units state
  const [unitCategory, setUnitCategory] = useState<Exclude<UnitCategory, 'data'>>('length');
  const [unitInput, setUnitInput] = useState('10');
  const [fromUnit, setFromUnit] = useState('km');
  const [toUnit, setToUnit] = useState('mi');

  // Data size state
  const [dataInput, setDataInput] = useState('1');
  const [fromData, setFromData] = useState('GiB');
  const [toData, setToData] = useState('GB');

  // Number base state
  const [baseInput, setBaseInput] = useState('255');
  const [fromBase, setFromBase] = useState(10);
  const [toBase, setToBase] = useState(16);

  // Timezone state
  const [tzInput, setTzInput] = useState(() => formatCurrentLocalInput());
  const [sourceZone, setSourceZone] = useState('UTC');
  const [targetZone, setTargetZone] = useState('America/New_York');

  // Color state
  const [colorInput, setColorInput] = useState('#2563EB');

  // Custom formulas state
  const [formulas, setFormulas] = useState<CustomFormula[]>(() => loadCustomFormulas());
  const [selectedFormulaId, setSelectedFormulaId] = useState<string>(
    () => loadCustomFormulas()[0]?.id || ''
  );
  const [formulaInput, setFormulaInput] = useState('30');
  const [newFormulaName, setNewFormulaName] = useState('');
  const [newFormulaExpr, setNewFormulaExpr] = useState('');
  const [newFormulaInLabel, setNewFormulaInLabel] = useState('Input');
  const [newFormulaOutLabel, setNewFormulaOutLabel] = useState('Output');
  const [showNewFormulaForm, setShowNewFormulaForm] = useState(false);

  // History & Favourites (on-device localStorage)
  const [history, setHistory] = useState<HistoryEntry[]>(() => loadHistory());
  const [favourites, setFavourites] = useState<FavouritePreset[]>(() => loadFavourites());
  const [sideTab, setSideTab] = useState<'favourites' | 'history'>('favourites');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    saveCustomFormulas(formulas);
  }, [formulas]);

  useEffect(() => {
    saveFavourites(favourites);
  }, [favourites]);

  useEffect(() => {
    saveHistory(history);
  }, [history]);

  const categoryUnits = useMemo(
    () => PrismEngine.listUnits(unitCategory),
    [unitCategory]
  );
  const dataUnits = useMemo(() => PrismEngine.listUnits('data'), []);

  // Ensure unit pair stays valid when category changes
  const handleSelectUnitCategory = (cat: Exclude<UnitCategory, 'data'>) => {
    setUnitCategory(cat);
    const list = PrismEngine.listUnits(cat);
    if (list.length >= 2) {
      setFromUnit(list[0].id);
      setToUnit(list[1].id);
    }
  };

  // Live Engine Results
  const unitResult = useMemo(
    () => PrismEngine.convertUnit(unitInput, fromUnit, toUnit, { precision, roundingMode }),
    [unitInput, fromUnit, toUnit, precision, roundingMode]
  );

  const dataResult = useMemo(
    () => PrismEngine.convertDataSize(dataInput, fromData, toData, { precision, roundingMode }),
    [dataInput, fromData, toData, precision, roundingMode]
  );

  const baseResult = useMemo(
    () => PrismEngine.convertBase(baseInput, fromBase, toBase, Math.min(16, Math.max(4, precision))),
    [baseInput, fromBase, toBase, precision]
  );

  const tzResult = useMemo(
    () => PrismEngine.convertTimezone(tzInput, sourceZone, targetZone),
    [tzInput, sourceZone, targetZone]
  );

  const tzMultiPreview = useMemo(() => {
    const compareZones = ['UTC', 'America/New_York', 'Europe/London', 'Asia/Kolkata', 'Asia/Tokyo'];
    return compareZones.map((zone) => ({
      zone,
      res: PrismEngine.convertTimezone(tzInput, sourceZone, zone),
    }));
  }, [tzInput, sourceZone]);

  const colorResult = useMemo(() => PrismEngine.convertColor(colorInput), [colorInput]);

  const activeFormula = formulas.find((f) => f.id === selectedFormulaId) || formulas[0];
  const formulaResult = useMemo(() => {
    if (!activeFormula) return null;
    return PrismEngine.evaluateFormula(activeFormula.expression, formulaInput, {
      precision,
      roundingMode,
    });
  }, [activeFormula, formulaInput, precision, roundingMode]);

  const addHistoryEntry = (
    kind: ConversionToolKind,
    summary: string,
    inputDisplay: string,
    outputDisplay: string,
    meta?: string
  ) => {
    const entry: HistoryEntry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      timestamp: Date.now(),
      kind,
      summary,
      inputDisplay,
      outputDisplay,
      meta,
    };
    setHistory((prev) => [entry, ...prev].slice(0, 100));
  };

  const copyText = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1500);
    } catch {
      // Clipboard blocked in restricted iframe
    }
  };

  const saveCurrentToHistory = () => {
    if (tool === 'units' && unitResult.ok) {
      addHistoryEntry(
        'units',
        `${unitResult.data.from.symbol} → ${unitResult.data.to.symbol}`,
        `${unitResult.data.input} ${unitResult.data.from.symbol}`,
        `${unitResult.data.formatted} ${unitResult.data.to.symbol}`,
        `${precision}dp · ${roundingMode}`
      );
    } else if (tool === 'data' && dataResult.ok) {
      addHistoryEntry(
        'data',
        `${dataResult.data.from.symbol} → ${dataResult.data.to.symbol}`,
        `${dataResult.data.input} ${dataResult.data.from.symbol}`,
        `${dataResult.data.formatted} ${dataResult.data.to.symbol}`
      );
    } else if (tool === 'bases' && baseResult.ok) {
      addHistoryEntry(
        'bases',
        `Base ${fromBase} → Base ${toBase}`,
        baseResult.data.input,
        baseResult.data.result
      );
    } else if (tool === 'timezones' && tzResult.ok) {
      addHistoryEntry(
        'timezones',
        `${sourceZone} → ${targetZone}`,
        tzInput,
        `${tzResult.data.targetDate} ${tzResult.data.targetTime} (${tzResult.data.targetOffset})`
      );
    } else if (tool === 'colors' && colorResult.ok) {
      addHistoryEntry(
        'colors',
        'Color Space',
        colorResult.data.hex,
        `${colorResult.data.rgb.css} · ${colorResult.data.oklch.css}`
      );
    } else if (tool === 'formulas' && activeFormula && formulaResult?.ok) {
      addHistoryEntry(
        'formulas',
        activeFormula.name,
        `${formulaInput} (${activeFormula.inputLabel})`,
        `${formulaResult.data.formatted} (${activeFormula.outputLabel})`
      );
    }
    setSideTab('history');
  };

  const saveCurrentAsFavourite = () => {
    if (tool === 'batch') return;
    let preset: FavouritePreset | null = null;

    if (tool === 'units') {
      const f = categoryUnits.find((u) => u.id === fromUnit);
      const t = categoryUnits.find((u) => u.id === toUnit);
      preset = {
        id: `fav-u-${fromUnit}-${toUnit}`,
        label: `${f?.name || fromUnit} → ${t?.name || toUnit}`,
        kind: 'units',
        createdAt: Date.now(),
        config: { unitCategory, from: fromUnit, to: toUnit, sampleInput: unitInput, precision, roundingMode },
      };
    } else if (tool === 'data') {
      preset = {
        id: `fav-d-${fromData}-${toData}`,
        label: `${fromData} → ${toData}`,
        kind: 'data',
        createdAt: Date.now(),
        config: { from: fromData, to: toData, sampleInput: dataInput, precision, roundingMode },
      };
    } else if (tool === 'bases') {
      preset = {
        id: `fav-b-${fromBase}-${toBase}`,
        label: `Base ${fromBase} → Base ${toBase}`,
        kind: 'bases',
        createdAt: Date.now(),
        config: { fromBase, toBase, sampleInput: baseInput },
      };
    } else if (tool === 'timezones') {
      preset = {
        id: `fav-tz-${sourceZone}-${targetZone}`,
        label: `${sourceZone.split('/').pop()} → ${targetZone.split('/').pop()}`,
        kind: 'timezones',
        createdAt: Date.now(),
        config: { sourceZone, targetZone },
      };
    } else if (tool === 'colors' && colorResult.ok) {
      preset = {
        id: `fav-c-${colorResult.data.hex}`,
        label: `Swatch ${colorResult.data.hex}`,
        kind: 'colors',
        createdAt: Date.now(),
        config: { sampleInput: colorResult.data.hex },
      };
    } else if (tool === 'formulas' && activeFormula) {
      preset = {
        id: `fav-f-${activeFormula.id}`,
        label: activeFormula.name,
        kind: 'formulas',
        createdAt: Date.now(),
        config: { formulaId: activeFormula.id, sampleInput: formulaInput },
      };
    }

    if (!preset) return;
    setFavourites((prev) => {
      const exists = prev.some((p) => p.id === preset!.id);
      if (exists) return prev;
      return [preset!, ...prev];
    });
    setSideTab('favourites');
  };

  const applyFavourite = (fav: FavouritePreset) => {
    setTool(fav.kind);
    if (fav.config.precision !== undefined) setPrecision(fav.config.precision);
    if (fav.config.roundingMode) setRoundingMode(fav.config.roundingMode);

    if (fav.kind === 'units') {
      if (fav.config.unitCategory && fav.config.unitCategory !== 'data') {
        setUnitCategory(fav.config.unitCategory);
      }
      if (fav.config.from) setFromUnit(fav.config.from);
      if (fav.config.to) setToUnit(fav.config.to);
      if (fav.config.sampleInput) setUnitInput(fav.config.sampleInput);
    } else if (fav.kind === 'data') {
      if (fav.config.from) setFromData(fav.config.from);
      if (fav.config.to) setToData(fav.config.to);
      if (fav.config.sampleInput) setDataInput(fav.config.sampleInput);
    } else if (fav.kind === 'bases') {
      if (fav.config.fromBase) setFromBase(fav.config.fromBase);
      if (fav.config.toBase) setToBase(fav.config.toBase);
      if (fav.config.sampleInput) setBaseInput(fav.config.sampleInput);
    } else if (fav.kind === 'timezones') {
      if (fav.config.sourceZone) setSourceZone(fav.config.sourceZone);
      if (fav.config.targetZone) setTargetZone(fav.config.targetZone);
    } else if (fav.kind === 'colors' && fav.config.sampleInput) {
      setColorInput(fav.config.sampleInput);
    } else if (fav.kind === 'formulas') {
      if (fav.config.formulaId) setSelectedFormulaId(fav.config.formulaId);
      if (fav.config.sampleInput) setFormulaInput(fav.config.sampleInput);
    }
  };

  const handleCreateFormula = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFormulaName.trim() || !newFormulaExpr.trim()) return;
    const created: CustomFormula = {
      id: `custom-${Date.now()}`,
      name: newFormulaName.trim(),
      expression: newFormulaExpr.trim(),
      inputLabel: newFormulaInLabel.trim() || 'Input (x)',
      outputLabel: newFormulaOutLabel.trim() || 'Result',
      createdAt: Date.now(),
    };
    setFormulas((prev) => [created, ...prev]);
    setSelectedFormulaId(created.id);
    setNewFormulaName('');
    setNewFormulaExpr('');
    setShowNewFormulaForm(false);
  };

  const exportHistoryCsv = () => {
    const rows = [
      ['Timestamp', 'Category', 'Conversion', 'Input', 'Output', 'Settings'],
      ...history.map((h) => [
        new Date(h.timestamp).toISOString(),
        h.kind,
        h.summary,
        h.inputDisplay,
        h.outputDisplay,
        h.meta || '',
      ]),
    ];
    const csv = PrismEngine.serializeCsv(rows);
    triggerDownload(new Blob([csv], { type: 'text/csv;charset=utf-8' }), 'prismconvert-history.csv');
  };

  const showPrecisionControls = tool === 'units' || tool === 'data' || tool === 'formulas' || tool === 'batch';

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Main Precision Workspace (8 cols) */}
      <section className="lg:col-span-8 glass-surface rounded-3xl p-6 sm:p-8 space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
              Precision Workspace
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Exact decimal math, strict boundary checks, and instant offline conversion.
            </p>
          </div>
          {tool !== 'batch' && (
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={saveCurrentAsFavourite}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium bg-white/80 border border-slate-200 text-slate-700 hover:bg-white hover:text-slate-900 transition-colors whitespace-nowrap"
              >
                <Star className="w-3.5 h-3.5 text-amber-500" />
                Save Favourite
              </button>
              <button
                type="button"
                onClick={saveCurrentToHistory}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium bg-slate-900 text-white hover:bg-slate-800 transition-colors whitespace-nowrap"
              >
                <History className="w-3.5 h-3.5" />
                Log Result
              </button>
            </div>
          )}
        </div>

        {/* Workspace Mode Switcher */}
        <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-white/70 border border-slate-200/80">
          {TOOL_TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTool(t.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                tool === t.id
                  ? 'bg-slate-900 text-white shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Precision & Rounding Bar (for numeric tools) */}
        {showPrecisionControls && (
          <div className="flex flex-wrap items-center justify-between gap-4 border-y border-slate-200/75 py-3 text-xs text-slate-700">
            <div className="flex items-center gap-3">
              <label htmlFor="ws-precision" className="font-medium text-slate-600 tabular-nums whitespace-nowrap">
                Decimals: {precision}
              </label>
              <input
                id="ws-precision"
                type="range"
                min={0}
                max={12}
                value={precision}
                onChange={(e) => setPrecision(Number(e.target.value))}
                className="w-28 accent-blue-600"
              />
            </div>
            <div className="flex items-center gap-2">
              <label htmlFor="ws-rounding" className="font-medium text-slate-600">
                Rounding:
              </label>
              <select
                id="ws-rounding"
                value={roundingMode}
                onChange={(e) => setRoundingMode(e.target.value as RoundingMode)}
                className="bg-white/90 border border-slate-200 rounded-lg px-2.5 py-1 text-xs text-slate-900 focus:outline-none focus:border-blue-500"
              >
                <option value="HALF_UP">Standard (Half Up)</option>
                <option value="HALF_EVEN">Banker&apos;s (Half Even)</option>
                <option value="FLOOR">Round Down (Floor)</option>
                <option value="CEIL">Round Up (Ceil)</option>
              </select>
            </div>
          </div>
        )}

        {/* 1. UNITS */}
        {tool === 'units' && (
          <div className="space-y-5">
            <div className="flex flex-wrap gap-x-4 gap-y-2 text-xs border-b border-slate-200/70 pb-3">
              {UNIT_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => handleSelectUnitCategory(cat.id)}
                  className={`pb-1 font-medium transition-colors whitespace-nowrap ${
                    unitCategory === cat.id
                      ? 'text-blue-700 border-b-2 border-blue-600'
                      : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] gap-3 items-end">
              <div className="space-y-1.5">
                <label htmlFor="unit-val" className="text-xs font-medium text-slate-600">
                  Value
                </label>
                <input
                  id="unit-val"
                  type="text"
                  value={unitInput}
                  onChange={(e) => setUnitInput(e.target.value)}
                  placeholder="Enter number"
                  className="w-full bg-white/90 border border-slate-200 rounded-xl px-3.5 py-2.5 text-base font-medium text-slate-900 tabular-nums focus:outline-none focus:border-blue-500"
                />
                <select
                  aria-label="Source unit"
                  value={fromUnit}
                  onChange={(e) => setFromUnit(e.target.value)}
                  className="w-full bg-white/90 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-blue-500"
                >
                  {categoryUnits.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name} ({u.symbol})
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                aria-label="Swap units"
                onClick={() => {
                  const prevFrom = fromUnit;
                  setFromUnit(toUnit);
                  setToUnit(prevFrom);
                }}
                className="p-2.5 rounded-xl bg-white/80 border border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-white self-center md:mb-6 transition-colors"
              >
                <ArrowLeftRight className="w-4 h-4" />
              </button>

              <div className="space-y-1.5">
                <span className="text-xs font-medium text-slate-600 block">Result</span>
                <div className="w-full bg-blue-50/65 border border-blue-200/80 rounded-xl px-3.5 py-2.5 text-base font-semibold text-slate-900 tabular-nums flex items-center justify-between gap-2 min-h-[46px]">
                  <span className="truncate">
                    {unitResult.ok ? `${unitResult.data.formatted} ${unitResult.data.to.symbol}` : '—'}
                  </span>
                  {unitResult.ok && (
                    <button
                      type="button"
                      onClick={() => copyText(unitResult.data.formatted, 'unit-res')}
                      className="text-slate-500 hover:text-blue-700 shrink-0"
                      aria-label="Copy result"
                    >
                      {copiedKey === 'unit-res' ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                    </button>
                  )}
                </div>
                <select
                  aria-label="Target unit"
                  value={toUnit}
                  onChange={(e) => setToUnit(e.target.value)}
                  className="w-full bg-white/90 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-blue-500"
                >
                  {categoryUnits.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name} ({u.symbol})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {unitResult.ok ? (
              <div className="text-xs text-slate-600 flex flex-wrap items-center justify-between gap-2 pt-1 tabular-nums">
                <span>Formula: {unitResult.data.formulaNote}</span>
                <span className="text-slate-500 truncate max-w-md">
                  Full precision: {unitResult.data.exact}
                </span>
              </div>
            ) : (
              <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-800 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600" />
                <span>{unitResult.error.message}</span>
              </div>
            )}
          </div>
        )}

        {/* 2. DATA SIZE (SI vs IEC) */}
        {tool === 'data' && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] gap-3 items-end">
              <div className="space-y-1.5">
                <label htmlFor="data-val" className="text-xs font-medium text-slate-600">
                  Data Size
                </label>
                <input
                  id="data-val"
                  type="text"
                  value={dataInput}
                  onChange={(e) => setDataInput(e.target.value)}
                  className="w-full bg-white/90 border border-slate-200 rounded-xl px-3.5 py-2.5 text-base font-medium text-slate-900 tabular-nums focus:outline-none focus:border-blue-500"
                />
                <select
                  aria-label="Source data unit"
                  value={fromData}
                  onChange={(e) => setFromData(e.target.value)}
                  className="w-full bg-white/90 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800"
                >
                  {dataUnits.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name} ({u.symbol}) · {u.system}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                aria-label="Swap data units"
                onClick={() => {
                  const prev = fromData;
                  setFromData(toData);
                  setToData(prev);
                }}
                className="p-2.5 rounded-xl bg-white/80 border border-slate-200 text-slate-600 hover:text-slate-900 self-center md:mb-6"
              >
                <ArrowLeftRight className="w-4 h-4" />
              </button>

              <div className="space-y-1.5">
                <span className="text-xs font-medium text-slate-600 block">Converted Size</span>
                <div className="w-full bg-blue-50/65 border border-blue-200/80 rounded-xl px-3.5 py-2.5 text-base font-semibold text-slate-900 tabular-nums flex items-center justify-between gap-2 min-h-[46px]">
                  <span className="truncate">
                    {dataResult.ok ? `${dataResult.data.formatted} ${dataResult.data.to.symbol}` : '—'}
                  </span>
                  {dataResult.ok && (
                    <button
                      type="button"
                      onClick={() => copyText(dataResult.data.formatted, 'data-res')}
                      className="text-slate-500 hover:text-blue-700 shrink-0"
                    >
                      {copiedKey === 'data-res' ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                    </button>
                  )}
                </div>
                <select
                  aria-label="Target data unit"
                  value={toData}
                  onChange={(e) => setToData(e.target.value)}
                  className="w-full bg-white/90 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800"
                >
                  {dataUnits.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name} ({u.symbol}) · {u.system}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {dataResult.ok ? (
              <div className="rounded-2xl bg-white/70 border border-slate-200/80 overflow-hidden">
                <div className="px-4 py-2.5 border-b border-slate-200/70 text-xs font-semibold text-slate-700 flex items-center justify-between">
                  <span>SI Decimal (1000) vs IEC Binary (1024) Breakdown</span>
                  <span className="font-normal text-slate-500">{dataResult.data.formulaNote}</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-slate-200/60 text-xs tabular-nums">
                  {dataResult.data.breakdown.map((row) => (
                    <div key={row.symbol} className="p-3 flex items-center justify-between gap-2 border-b border-slate-200/50">
                      <div>
                        <div className="font-semibold text-slate-900">{row.symbol}</div>
                        <div className="text-[11px] text-slate-500">{row.system}</div>
                      </div>
                      <div className="font-medium text-slate-800 text-right truncate">{row.formatted}</div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-800 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600" />
                <span>{dataResult.error.message}</span>
              </div>
            )}
          </div>
        )}

        {/* 3. NUMBER BASE (2..36) */}
        {tool === 'bases' && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] gap-3 items-end">
              <div className="space-y-1.5">
                <label htmlFor="base-val" className="text-xs font-medium text-slate-600">
                  Input Number (supports 0b, 0o, 0x, negative & fractions)
                </label>
                <input
                  id="base-val"
                  type="text"
                  value={baseInput}
                  onChange={(e) => setBaseInput(e.target.value)}
                  className="w-full bg-white/90 border border-slate-200 rounded-xl px-3.5 py-2.5 text-base font-medium text-slate-900 tabular-nums focus:outline-none focus:border-blue-500"
                />
                <div className="flex items-center gap-2">
                  <label htmlFor="from-radix" className="text-xs text-slate-500 whitespace-nowrap">
                    From Base (2–36):
                  </label>
                  <input
                    id="from-radix"
                    type="number"
                    min={2}
                    max={36}
                    value={fromBase}
                    onChange={(e) => setFromBase(Number(e.target.value))}
                    className="w-24 bg-white/90 border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs text-slate-900 tabular-nums"
                  />
                </div>
              </div>

              <button
                type="button"
                aria-label="Swap bases"
                onClick={() => {
                  const prev = fromBase;
                  setFromBase(toBase);
                  setToBase(prev);
                }}
                className="p-2.5 rounded-xl bg-white/80 border border-slate-200 text-slate-600 hover:text-slate-900 self-center md:mb-6"
              >
                <ArrowLeftRight className="w-4 h-4" />
              </button>

              <div className="space-y-1.5">
                <span className="text-xs font-medium text-slate-600 block">Converted Output</span>
                <div className="w-full bg-blue-50/65 border border-blue-200/80 rounded-xl px-3.5 py-2.5 text-base font-semibold text-slate-900 tabular-nums flex items-center justify-between gap-2 min-h-[46px]">
                  <span className="truncate">{baseResult.ok ? baseResult.data.result : '—'}</span>
                  {baseResult.ok && (
                    <button
                      type="button"
                      onClick={() => copyText(baseResult.data.result, 'base-res')}
                      className="text-slate-500 hover:text-blue-700 shrink-0"
                    >
                      {copiedKey === 'base-res' ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                    </button>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <label htmlFor="to-radix" className="text-xs text-slate-500 whitespace-nowrap">
                    To Base (2–36):
                  </label>
                  <input
                    id="to-radix"
                    type="number"
                    min={2}
                    max={36}
                    value={toBase}
                    onChange={(e) => setToBase(Number(e.target.value))}
                    className="w-24 bg-white/90 border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs text-slate-900 tabular-nums"
                  />
                </div>
              </div>
            </div>

            {baseResult.ok ? (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs tabular-nums">
                  {(
                    [
                      ['Binary (Base 2)', baseResult.data.representations.binary],
                      ['Octal (Base 8)', baseResult.data.representations.octal],
                      ['Decimal (Base 10)', baseResult.data.representations.decimal],
                      ['Hexadecimal (Base 16)', baseResult.data.representations.hex],
                    ] as const
                  ).map(([label, val]) => (
                    <div key={label} className="rounded-xl bg-white/75 border border-slate-200/80 p-3 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-[11px] text-slate-500">{label}</div>
                        <div className="font-semibold text-slate-900 truncate mt-0.5">{val}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => copyText(val, label)}
                        className="p-1.5 text-slate-400 hover:text-blue-600 shrink-0"
                        aria-label={`Copy ${label}`}
                      >
                        {copiedKey === label ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  ))}
                </div>

                {baseResult.data.bitWidths && (
                  <div className="text-xs text-slate-600 border-t border-slate-200/70 pt-3 flex flex-wrap gap-x-5 gap-y-1.5 tabular-nums">
                    <span className="font-medium text-slate-800">Two&apos;s Complement Hex:</span>
                    <span>8-bit: {baseResult.data.bitWidths.bits8 || 'Overflow'}</span>
                    <span>16-bit: {baseResult.data.bitWidths.bits16 || 'Overflow'}</span>
                    <span>32-bit: {baseResult.data.bitWidths.bits32 || 'Overflow'}</span>
                    <span>64-bit: {baseResult.data.bitWidths.bits64 || 'Overflow'}</span>
                  </div>
                )}
              </div>
            ) : (
              <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-800 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600" />
                <span>{baseResult.error.message}</span>
              </div>
            )}
          </div>
        )}

        {/* 4. TIME ZONES */}
        {tool === 'timezones' && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label htmlFor="tz-input" className="text-xs font-medium text-slate-600">
                    Date & Time (YYYY-MM-DD HH:mm) or Unix Timestamp
                  </label>
                  <button
                    type="button"
                    onClick={() => setTzInput(formatCurrentLocalInput())}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-600 hover:text-blue-800"
                  >
                    <Clock className="w-3 h-3" />
                    Now
                  </button>
                </div>
                <input
                  id="tz-input"
                  type="text"
                  value={tzInput}
                  onChange={(e) => setTzInput(e.target.value)}
                  className="w-full bg-white/90 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm font-medium text-slate-900 tabular-nums focus:outline-none focus:border-blue-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1.5">
                  <label htmlFor="tz-src" className="text-xs font-medium text-slate-600 block">
                    From Zone
                  </label>
                  <select
                    id="tz-src"
                    value={sourceZone}
                    onChange={(e) => setSourceZone(e.target.value)}
                    className="w-full bg-white/90 border border-slate-200 rounded-xl px-2.5 py-2.5 text-xs text-slate-900"
                  >
                    {COMMON_TIMEZONES.map((z) => (
                      <option key={z.id} value={z.id}>
                        {z.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="tz-tgt" className="text-xs font-medium text-slate-600 block">
                    To Zone
                  </label>
                  <select
                    id="tz-tgt"
                    value={targetZone}
                    onChange={(e) => setTargetZone(e.target.value)}
                    className="w-full bg-white/90 border border-slate-200 rounded-xl px-2.5 py-2.5 text-xs text-slate-900"
                  >
                    {COMMON_TIMEZONES.map((z) => (
                      <option key={z.id} value={z.id}>
                        {z.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {tzResult.ok ? (
              <div className="space-y-4">
                <div className="rounded-2xl bg-blue-50/70 border border-blue-200/80 p-4 flex flex-wrap items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="text-lg font-semibold text-slate-900 tabular-nums">
                      {tzResult.data.targetFormatted}
                    </div>
                    <div className="text-xs text-slate-600 tabular-nums">
                      {tzResult.data.sourceOffset} → {tzResult.data.targetOffset} · {tzResult.data.dayShiftLabel} · Unix {tzResult.data.unixSeconds}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => copyText(tzResult.data.targetIso, 'tz-iso')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-medium text-slate-700 hover:text-slate-900"
                  >
                    {copiedKey === 'tz-iso' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    Copy ISO
                  </button>
                </div>

                <div className="divide-y divide-slate-200/60 rounded-2xl bg-white/70 border border-slate-200/80 px-4 text-xs tabular-nums">
                  {tzMultiPreview.map(({ zone, res }) => (
                    <div key={zone} className="py-2.5 flex items-center justify-between gap-3">
                      <span className="font-medium text-slate-800">{zone}</span>
                      {res.ok ? (
                        <span className="text-slate-700">
                          {res.data.targetDate} {res.data.targetTime} · {res.data.targetOffset}
                        </span>
                      ) : (
                        <span className="text-rose-600">—</span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-800 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600" />
                <span>{tzResult.error.message}</span>
              </div>
            )}
          </div>
        )}

        {/* 5. COLORS */}
        {tool === 'colors' && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-3">
              <input
                type="color"
                aria-label="Pick color visually"
                value={colorResult.ok ? colorResult.data.hex : '#2563EB'}
                onChange={(e) => setColorInput(e.target.value.toUpperCase())}
                className="w-12 h-11 rounded-xl border border-slate-200 bg-white p-1 cursor-pointer shrink-0"
              />
              <input
                type="text"
                aria-label="Enter color in HEX, RGB, HSL, HSV, CMYK, or OKLCH"
                value={colorInput}
                onChange={(e) => setColorInput(e.target.value)}
                placeholder="#2563EB, rgb(37, 99, 235), hsl(...), oklch(...)"
                className="flex-1 bg-white/90 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm font-medium text-slate-900 focus:outline-none focus:border-blue-500"
              />
            </div>

            {colorResult.ok ? (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs tabular-nums">
                  {(
                    [
                      ['HEX', colorResult.data.hex],
                      ['RGB', colorResult.data.rgb.css],
                      ['HSL', colorResult.data.hsl.css],
                      ['HSV', colorResult.data.hsv.css],
                      ['CMYK', colorResult.data.cmyk.css],
                      ['OKLCH', colorResult.data.oklch.css],
                    ] as const
                  ).map(([label, val]) => (
                    <div key={label} className="rounded-xl bg-white/75 border border-slate-200/80 p-3 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-[11px] text-slate-500">{label}</div>
                        <div className="font-semibold text-slate-900 truncate mt-0.5">{val}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => copyText(val, `color-${label}`)}
                        className="p-1.5 text-slate-400 hover:text-blue-600 shrink-0"
                        aria-label={`Copy ${label}`}
                      >
                        {copiedKey === `color-${label}` ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  ))}
                </div>

                {/* WCAG Contrast Strip */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs tabular-nums">
                  <div className="rounded-xl bg-white border border-slate-200 p-3.5 flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <span
                        className="w-6 h-6 rounded-lg border border-slate-200 shrink-0"
                        style={{ backgroundColor: colorResult.data.hex }}
                      />
                      <div>
                        <div className="font-semibold text-slate-900">On White Background</div>
                        <div className="text-slate-500">
                          Ratio {colorResult.data.contrast.onWhite}:1 · AA {colorResult.data.contrast.aaOnWhite ? 'Pass' : 'Fail'} · AAA {colorResult.data.contrast.aaaOnWhite ? 'Pass' : 'Fail'}
                        </div>
                      </div>
                    </div>
                  </div>
                  <div className="rounded-xl bg-slate-900 text-white p-3.5 flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <span
                        className="w-6 h-6 rounded-lg border border-white/20 shrink-0"
                        style={{ backgroundColor: colorResult.data.hex }}
                      />
                      <div>
                        <div className="font-semibold">On Dark Background</div>
                        <div className="text-slate-300">
                          Ratio {colorResult.data.contrast.onDark}:1 · AA {colorResult.data.contrast.aaOnDark ? 'Pass' : 'Fail'} · AAA {colorResult.data.contrast.aaaOnDark ? 'Pass' : 'Fail'}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-800 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600" />
                <span>{colorResult.error.message}</span>
              </div>
            )}
          </div>
        )}

        {/* 6. CUSTOM FORMULAS */}
        {tool === 'formulas' && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <select
                aria-label="Choose saved formula"
                value={activeFormula?.id || ''}
                onChange={(e) => setSelectedFormulaId(e.target.value)}
                className="flex-1 min-w-[220px] bg-white/90 border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium text-slate-900"
              >
                {formulas.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name} — {f.expression}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => setShowNewFormulaForm((s) => !s)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium bg-white/85 border border-slate-200 text-slate-700 hover:bg-white transition-colors whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                {showNewFormulaForm ? 'Cancel' : 'New Formula'}
              </button>
            </div>

            {showNewFormulaForm && (
              <form
                onSubmit={handleCreateFormula}
                className="rounded-2xl bg-white/80 border border-slate-200 p-4 space-y-3"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    required
                    value={newFormulaName}
                    onChange={(e) => setNewFormulaName(e.target.value)}
                    placeholder="Formula name (e.g. VAT 20%)"
                    className="bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900"
                  />
                  <input
                    type="text"
                    required
                    value={newFormulaExpr}
                    onChange={(e) => setNewFormulaExpr(e.target.value)}
                    placeholder="Expression using x (e.g. x * 1.20)"
                    className="bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900"
                  />
                  <input
                    type="text"
                    value={newFormulaInLabel}
                    onChange={(e) => setNewFormulaInLabel(e.target.value)}
                    placeholder="Input unit label"
                    className="bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900"
                  />
                  <input
                    type="text"
                    value={newFormulaOutLabel}
                    onChange={(e) => setNewFormulaOutLabel(e.target.value)}
                    placeholder="Output unit label"
                    className="bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900"
                  />
                </div>
                <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                  <span>Supports +, -, *, /, ^, parentheses, pi, e, sqrt(), abs(), round(), log(), ln(), sin(), cos().</span>
                  <button
                    type="submit"
                    className="px-4 py-1.5 rounded-xl bg-blue-600 text-white text-xs font-medium hover:bg-blue-700 shrink-0"
                  >
                    Save Formula
                  </button>
                </div>
              </form>
            )}

            {activeFormula && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
                  <div className="space-y-1.5">
                    <label htmlFor="formula-x" className="text-xs font-medium text-slate-600">
                      {activeFormula.inputLabel} (x)
                    </label>
                    <input
                      id="formula-x"
                      type="text"
                      value={formulaInput}
                      onChange={(e) => setFormulaInput(e.target.value)}
                      className="w-full bg-white/90 border border-slate-200 rounded-xl px-3.5 py-2.5 text-base font-medium text-slate-900 tabular-nums focus:outline-none focus:border-blue-500"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <span className="text-xs font-medium text-slate-600 block">
                      {activeFormula.outputLabel}
                    </span>
                    <div className="w-full bg-blue-50/65 border border-blue-200/80 rounded-xl px-3.5 py-2.5 text-base font-semibold text-slate-900 tabular-nums flex items-center justify-between gap-2 min-h-[46px]">
                      <span className="truncate">
                        {formulaResult?.ok ? formulaResult.data.formatted : '—'}
                      </span>
                      {formulaResult?.ok && (
                        <button
                          type="button"
                          onClick={() => copyText(formulaResult.data.formatted, 'formula-res')}
                          className="text-slate-500 hover:text-blue-700 shrink-0"
                        >
                          {copiedKey === 'formula-res' ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                  <span>Expression: {activeFormula.expression}</span>
                  {!activeFormula.id.startsWith('starter-') && (
                    <button
                      type="button"
                      onClick={() => {
                        const remaining = formulas.filter((f) => f.id !== activeFormula.id);
                        setFormulas(remaining);
                        setSelectedFormulaId(remaining[0]?.id || '');
                      }}
                      className="text-rose-600 hover:text-rose-800 inline-flex items-center gap-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Delete Formula
                    </button>
                  )}
                </div>

                {formulaResult && !formulaResult.ok && (
                  <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-800 flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600" />
                    <span>{formulaResult.error.message}</span>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* 7. BATCH & CSV */}
        {tool === 'batch' && (
          <BatchCsvPanel
            formulas={formulas}
            precision={precision}
            roundingMode={roundingMode}
            onLogHistory={(summary, inputDisplay, outputDisplay) =>
              addHistoryEntry('batch', summary, inputDisplay, outputDisplay)
            }
          />
        )}
      </section>

      {/* Right Sidebar (4 cols): Favourites & History (100% Local Privacy) */}
      <aside className="lg:col-span-4 glass-surface rounded-3xl p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1 p-1 rounded-xl bg-white/75 border border-slate-200/80">
            <button
              type="button"
              onClick={() => setSideTab('favourites')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                sideTab === 'favourites'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Bookmark className="w-3.5 h-3.5" />
              Favourites ({favourites.length})
            </button>
            <button
              type="button"
              onClick={() => setSideTab('history')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                sideTab === 'history'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <History className="w-3.5 h-3.5" />
              History ({history.length})
            </button>
          </div>
        </div>

        {sideTab === 'favourites' ? (
          <div className="space-y-2 max-h-[460px] overflow-y-auto pr-1">
            {favourites.length === 0 ? (
              <p className="text-xs text-slate-500 py-6 text-center">
                Star any conversion setup to recall it in one click.
              </p>
            ) : (
              favourites.map((fav) => (
                <div
                  key={fav.id}
                  className="group rounded-xl bg-white/70 border border-slate-200/80 hover:bg-white p-3 flex items-center justify-between gap-2 transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => applyFavourite(fav)}
                    className="text-left min-w-0 flex-1"
                  >
                    <div className="text-xs font-semibold text-slate-900 truncate group-hover:text-blue-700">
                      {fav.label}
                    </div>
                    <div className="text-[11px] text-slate-500 capitalize mt-0.5">
                      {fav.kind}
                    </div>
                  </button>
                  <button
                    type="button"
                    aria-label={`Remove favourite ${fav.label}`}
                    onClick={() => setFavourites((prev) => prev.filter((p) => p.id !== fav.id))}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {history.length > 0 && (
              <div className="flex items-center justify-between gap-2">
                <LiveDownloadButton onDownload={exportHistoryCsv} label="Export CSV" size="sm" />
                <button
                  type="button"
                  onClick={() => setHistory([])}
                  className="text-xs text-slate-500 hover:text-rose-600"
                >
                  Clear all
                </button>
              </div>
            )}

            <div className="divide-y divide-slate-200/70 max-h-[420px] overflow-y-auto pr-1">
              {history.length === 0 ? (
                <p className="text-xs text-slate-500 py-6 text-center">
                  Logged conversions are stored privately on your device only.
                </p>
              ) : (
                history.map((entry) => (
                  <div key={entry.id} className="py-2.5 space-y-0.5 text-xs tabular-nums">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-900 truncate">{entry.summary}</span>
                      <span className="text-[11px] text-slate-400 shrink-0">
                        {new Date(entry.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                    <div className="text-slate-600 truncate">
                      {entry.inputDisplay} → <span className="font-medium text-slate-900">{entry.outputDisplay}</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        <div className="border-t border-slate-200/70 pt-3 text-[11px] text-slate-500 leading-relaxed">
          Saved locally on this device. Works offline.
        </div>
      </aside>
    </div>
  );
};
