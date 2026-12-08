import React, { useState, useRef, useMemo } from 'react';
import { Upload, CheckCircle2, AlertTriangle, Table2 } from 'lucide-react';
import {
  PrismEngine,
  UNIT_DEFINITIONS,
  COMMON_TIMEZONES,
  type CustomFormula,
  type RoundingMode,
  type CsvBatchResult,
  type EngineResult,
} from '../engine';
import { triggerDownload } from '../lib/fileConverters';
import { LiveActionButton, LiveDownloadButton } from './LiveActionButton';

type BatchMode = 'unit' | 'data' | 'base' | 'timezone' | 'color' | 'formula';

interface BatchCsvPanelProps {
  formulas: CustomFormula[];
  precision: number;
  roundingMode: RoundingMode;
  onLogHistory: (summary: string, inputDisplay: string, outputDisplay: string) => void;
}

const DEFAULT_CSV = `label,value
Boiling Point,100
Room Temp,22.5
Freezing Point,0
Invalid Sample,-300
Body Temp,37`;

export const BatchCsvPanel: React.FC<BatchCsvPanelProps> = ({
  formulas,
  precision,
  roundingMode,
  onLogHistory,
}) => {
  const [mode, setMode] = useState<BatchMode>('unit');
  const [csvText, setCsvText] = useState(DEFAULT_CSV);
  const [hasHeader, setHasHeader] = useState(true);
  const [columnIndex, setColumnIndex] = useState(1);
  const [fileName, setFileName] = useState('batch-data.csv');

  // Mode-specific target config
  const [fromUnit, setFromUnit] = useState('C');
  const [toUnit, setToUnit] = useState('F');
  const [fromData, setFromData] = useState('GiB');
  const [toData, setToData] = useState('GB');
  const [fromBase, setFromBase] = useState(10);
  const [toBase, setToBase] = useState(16);
  const [sourceZone, setSourceZone] = useState('UTC');
  const [targetZone, setTargetZone] = useState('America/New_York');
  const [colorFormat, setColorFormat] = useState<'hex' | 'rgb' | 'hsl' | 'oklch'>('oklch');
  const [formulaId, setFormulaId] = useState(formulas[0]?.id || '');

  const [isRunning, setIsRunning] = useState(false);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<CsvBatchResult | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const previewRows = useMemo(() => PrismEngine.parseCsv(csvText), [csvText]);
  const detectedHeaders = useMemo(() => {
    if (previewRows.length === 0) return [];
    return hasHeader
      ? previewRows[0]
      : previewRows[0].map((_, idx) => `Column ${idx + 1}`);
  }, [previewRows, hasHeader]);

  const safeColIdx = Math.min(columnIndex, Math.max(0, detectedHeaders.length - 1));

  const nonDataUnits = useMemo(
    () => UNIT_DEFINITIONS.filter((u) => u.category !== 'data'),
    []
  );
  const dataUnits = useMemo(
    () => UNIT_DEFINITIONS.filter((u) => u.category === 'data'),
    []
  );

  const compatibleToUnits = useMemo(() => {
    const src = nonDataUnits.find((u) => u.id === fromUnit);
    return src ? nonDataUnits.filter((u) => u.category === src.category) : nonDataUnits;
  }, [fromUnit, nonDataUnits]);

  const handleCsvUpload = async (file: File) => {
    const text = await file.text();
    setCsvText(text);
    setFileName(file.name);
    setColumnIndex(0);
    setResult(null);
  };

  const handleRunBatch = async () => {
    setIsRunning(true);
    setProgress(25);
    await new Promise((r) => setTimeout(r, 150));
    setProgress(70);

    let outputColName = 'converted';
    let runner: (raw: string) => EngineResult<string>;

    if (mode === 'unit') {
      outputColName = `value_${toUnit}`;
      runner = (raw) => {
        const res = PrismEngine.convertUnit(raw, fromUnit, toUnit, { precision, roundingMode });
        return res.ok ? { ok: true, data: res.data.formatted } : res;
      };
    } else if (mode === 'data') {
      outputColName = `size_${toData}`;
      runner = (raw) => {
        const res = PrismEngine.convertDataSize(raw, fromData, toData, { precision, roundingMode });
        return res.ok ? { ok: true, data: res.data.formatted } : res;
      };
    } else if (mode === 'base') {
      outputColName = `base_${toBase}`;
      runner = (raw) => {
        const res = PrismEngine.convertBase(raw, fromBase, toBase);
        return res.ok ? { ok: true, data: res.data.result } : res;
      };
    } else if (mode === 'timezone') {
      outputColName = targetZone.replace(/\//g, '_');
      runner = (raw) => {
        const res = PrismEngine.convertTimezone(raw, sourceZone, targetZone);
        return res.ok ? { ok: true, data: res.data.targetIso } : res;
      };
    } else if (mode === 'color') {
      outputColName = `color_${colorFormat}`;
      runner = (raw) => {
        const res = PrismEngine.convertColor(raw);
        if (!res.ok) return res;
        const val =
          colorFormat === 'hex'
            ? res.data.hex
            : colorFormat === 'rgb'
              ? res.data.rgb.css
              : colorFormat === 'hsl'
                ? res.data.hsl.css
                : res.data.oklch.css;
        return { ok: true, data: val };
      };
    } else {
      const selectedFormula = formulas.find((f) => f.id === formulaId) || formulas[0];
      outputColName = selectedFormula?.outputLabel.replace(/\s+/g, '_') || 'formula_output';
      runner = (raw) => {
        if (!selectedFormula) {
          return {
            ok: false,
            error: { code: 'FORMULA_SYNTAX_ERROR', message: 'No custom formula selected.' },
          };
        }
        const res = PrismEngine.evaluateFormula(selectedFormula.expression, raw, {
          precision,
          roundingMode,
        });
        return res.ok ? { ok: true, data: res.data.formatted } : res;
      };
    }

    const out = PrismEngine.convertCsv(csvText, {
      columnIndex: safeColIdx,
      hasHeader,
      outputColumnName: outputColName,
      runner,
    });

    setProgress(100);
    await new Promise((r) => setTimeout(r, 140));
    setResult(out);
    setIsRunning(false);
    setProgress(0);

    onLogHistory(
      `CSV Batch (${mode})`,
      `${out.batch.total} rows (${fileName})`,
      `${out.batch.succeeded} ok · ${out.batch.failed} errors`
    );
  };

  return (
    <div className="space-y-6">
      {/* Step 1: CSV Input */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">1. Import CSV or Paste Rows</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Invalid rows are flagged cleanly without stopping the rest of your batch.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium bg-white/85 border border-slate-200 text-slate-700 hover:bg-white hover:text-slate-900 transition-colors"
            >
              <Upload className="w-3.5 h-3.5" />
              Import .CSV File
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,.txt"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleCsvUpload(f);
                e.target.value = '';
              }}
            />
          </div>
        </div>

        <textarea
          aria-label="CSV input data"
          rows={5}
          value={csvText}
          onChange={(e) => {
            setCsvText(e.target.value);
            setResult(null);
          }}
          className="w-full rounded-2xl bg-white/80 border border-slate-200 p-3.5 text-xs text-slate-800 focus:outline-none focus:border-blue-500 tabular-nums"
        />

        <div className="flex flex-wrap items-center gap-5 text-xs text-slate-700">
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={hasHeader}
              onChange={(e) => setHasHeader(e.target.checked)}
              className="rounded border-slate-300 accent-blue-600"
            />
            <span>First row has column headers</span>
          </label>

          {detectedHeaders.length > 0 && (
            <div className="flex items-center gap-2">
              <label htmlFor="csv-col" className="text-slate-500">
                Convert column:
              </label>
              <select
                id="csv-col"
                value={safeColIdx}
                onChange={(e) => setColumnIndex(Number(e.target.value))}
                className="bg-white/90 border border-slate-200 rounded-lg px-2.5 py-1 text-xs text-slate-900 focus:outline-none focus:border-blue-500"
              >
                {detectedHeaders.map((h, idx) => (
                  <option key={`${h}-${idx}`} value={idx}>
                    {h} (Column {idx + 1})
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      </div>

      {/* Step 2: Conversion Rule */}
      <div className="border-t border-slate-200/75 pt-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-sm font-semibold text-slate-900">2. Choose Batch Conversion</h3>
          <div className="flex flex-wrap gap-1 p-1 rounded-xl bg-white/70 border border-slate-200/80">
            {(
              [
                ['unit', 'Units'],
                ['data', 'Data Size'],
                ['base', 'Base'],
                ['timezone', 'Time Zone'],
                ['color', 'Color'],
                ['formula', 'Formula'],
              ] as const
            ).map(([m, label]) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  setMode(m);
                  setResult(null);
                }}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  mode === m ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {mode === 'unit' && (
            <>
              <select
                aria-label="Source unit"
                value={fromUnit}
                onChange={(e) => {
                  const nextFrom = e.target.value;
                  setFromUnit(nextFrom);
                  const src = nonDataUnits.find((u) => u.id === nextFrom);
                  const matching = nonDataUnits.filter((u) => u.category === src?.category);
                  if (!matching.some((u) => u.id === toUnit) && matching[1]) {
                    setToUnit(matching[1].id);
                  }
                }}
                className="bg-white/90 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-blue-500"
              >
                {nonDataUnits.map((u) => (
                  <option key={u.id} value={u.id}>
                    From: {u.name} ({u.symbol})
                  </option>
                ))}
              </select>
              <select
                aria-label="Target unit"
                value={toUnit}
                onChange={(e) => setToUnit(e.target.value)}
                className="bg-white/90 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-blue-500"
              >
                {compatibleToUnits.map((u) => (
                  <option key={u.id} value={u.id}>
                    To: {u.name} ({u.symbol})
                  </option>
                ))}
              </select>
            </>
          )}

          {mode === 'data' && (
            <>
              <select
                aria-label="Source data unit"
                value={fromData}
                onChange={(e) => setFromData(e.target.value)}
                className="bg-white/90 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900"
              >
                {dataUnits.map((u) => (
                  <option key={u.id} value={u.id}>
                    From: {u.name} ({u.symbol})
                  </option>
                ))}
              </select>
              <select
                aria-label="Target data unit"
                value={toData}
                onChange={(e) => setToData(e.target.value)}
                className="bg-white/90 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900"
              >
                {dataUnits.map((u) => (
                  <option key={u.id} value={u.id}>
                    To: {u.name} ({u.symbol})
                  </option>
                ))}
              </select>
            </>
          )}

          {mode === 'base' && (
            <>
              <input
                type="number"
                min={2}
                max={36}
                value={fromBase}
                onChange={(e) => setFromBase(Number(e.target.value))}
                placeholder="From base (2-36)"
                className="bg-white/90 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900"
              />
              <input
                type="number"
                min={2}
                max={36}
                value={toBase}
                onChange={(e) => setToBase(Number(e.target.value))}
                placeholder="To base (2-36)"
                className="bg-white/90 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900"
              />
            </>
          )}

          {mode === 'timezone' && (
            <>
              <select
                aria-label="Source timezone"
                value={sourceZone}
                onChange={(e) => setSourceZone(e.target.value)}
                className="bg-white/90 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900"
              >
                {COMMON_TIMEZONES.map((z) => (
                  <option key={z.id} value={z.id}>
                    From: {z.label}
                  </option>
                ))}
              </select>
              <select
                aria-label="Target timezone"
                value={targetZone}
                onChange={(e) => setTargetZone(e.target.value)}
                className="bg-white/90 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900"
              >
                {COMMON_TIMEZONES.map((z) => (
                  <option key={z.id} value={z.id}>
                    To: {z.label}
                  </option>
                ))}
              </select>
            </>
          )}

          {mode === 'color' && (
            <select
              aria-label="Target color space"
              value={colorFormat}
              onChange={(e) => setColorFormat(e.target.value as 'hex' | 'rgb' | 'hsl' | 'oklch')}
              className="sm:col-span-2 bg-white/90 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900"
            >
              <option value="hex">Output HEX (#RRGGBB)</option>
              <option value="rgb">Output RGB (rgb(r, g, b))</option>
              <option value="hsl">Output HSL (hsl(h, s%, l%))</option>
              <option value="oklch">Output OKLCH (oklch(l c h))</option>
            </select>
          )}

          {mode === 'formula' && (
            <select
              aria-label="Select custom formula"
              value={formulaId}
              onChange={(e) => setFormulaId(e.target.value)}
              className="sm:col-span-2 bg-white/90 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900"
            >
              {formulas.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name} ({f.expression})
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs text-slate-500 tabular-nums">
            {Math.max(0, previewRows.length - (hasHeader ? 1 : 0))} data rows ready
          </span>
          <div className="flex items-center gap-2.5">
            {result && result.batch.total > 0 && (
              <LiveDownloadButton
                onDownload={() => {
                  const blob = new Blob([result.outputCsv], { type: 'text/csv;charset=utf-8' });
                  const outName = fileName.replace(/\.csv$/i, '') + '-converted.csv';
                  triggerDownload(blob, outName);
                }}
                label="Export CSV"
                size="sm"
              />
            )}
            <LiveActionButton
              onClick={handleRunBatch}
              disabled={previewRows.length === 0}
              isLoading={isRunning}
              progress={progress}
              label="Run Batch"
              loadingLabel="Converting"
              size="sm"
              icon={<Table2 className="w-3.5 h-3.5" />}
            />
          </div>
        </div>
      </div>

      {/* Results Table */}
      {result && (
        <div className="border-t border-slate-200/75 pt-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums">
            <span className="font-semibold text-slate-900">
              Batch Results
            </span>
            <span className="text-slate-600">
              {result.batch.succeeded} succeeded ·{' '}
              <span className={result.batch.failed > 0 ? 'text-rose-700 font-medium' : ''}>
                {result.batch.failed} failed
              </span>
            </span>
          </div>

          <div className="overflow-x-auto max-h-[260px] overflow-y-auto rounded-2xl border border-slate-200/80 bg-white/75">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200/80 text-slate-500 bg-slate-50/70">
                  <th className="py-2 px-3">#</th>
                  <th className="py-2 px-3">Input</th>
                  <th className="py-2 px-3">Converted Output</th>
                  <th className="py-2 px-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/60 tabular-nums">
                {result.batch.rows.map((r) => (
                  <tr key={r.rowIndex} className="hover:bg-white">
                    <td className="py-2 px-3 text-slate-400">{r.rowIndex}</td>
                    <td className="py-2 px-3 text-slate-800">{r.rawInput || '—'}</td>
                    <td className="py-2 px-3 font-medium text-slate-900">
                      {r.ok ? r.output : '—'}
                    </td>
                    <td className="py-2 px-3">
                      {r.ok ? (
                        <span className="inline-flex items-center gap-1 text-emerald-700">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          OK
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-rose-700">
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                          {r.error}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
