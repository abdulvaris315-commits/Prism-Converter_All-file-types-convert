import React, { useState } from 'react';
import { Play, CheckCircle2, XCircle, Copy, Check } from 'lucide-react';
import { PrismEngine } from '../engine';
import { VERIFICATION_CASES } from '../engine/verification';
import { LiveActionButton } from './LiveActionButton';

interface ApiEndpointDoc {
  id: string;
  name: string;
  signature: string;
  summary: string;
  exampleCode: string;
  runLive: () => unknown;
}

const API_DOCS: ApiEndpointDoc[] = [
  {
    id: 'convertUnit',
    name: 'PrismEngine.convertUnit()',
    signature: '(value: string | number, from: string, to: string, options?: NumericOptions) => EngineResult<UnitConversionOutput>',
    summary:
      'Arbitrary-precision physical unit conversion powered by Decimal.js. Validates physical domain limits (such as absolute zero for temperature and non-negative mass/area/volume) and supports HALF_UP, HALF_EVEN, FLOOR, and CEIL rounding.',
    exampleCode: `import { PrismEngine } from './engine';

const res = PrismEngine.convertUnit('212', 'F', 'C', {
  precision: 4,
  roundingMode: 'HALF_EVEN',
});`,
    runLive: () =>
      PrismEngine.convertUnit('212', 'F', 'C', {
        precision: 4,
        roundingMode: 'HALF_EVEN',
      }),
  },
  {
    id: 'convertDataSize',
    name: 'PrismEngine.convertDataSize()',
    signature: '(value: string | number, from: string, to: string, options?: NumericOptions) => EngineResult<DataSizeConversionOutput>',
    summary:
      'Exact SI (base-1000) vs IEC (base-1024) data-size and bit conversion with a full breakdown table across Bytes, kB/KiB, MB/MiB, GB/GiB, and TB/TiB.',
    exampleCode: `import { PrismEngine } from './engine';

const res = PrismEngine.convertDataSize('1', 'GiB', 'GB', {
  precision: 9,
});`,
    runLive: () => PrismEngine.convertDataSize('1', 'GiB', 'GB', { precision: 9 }),
  },
  {
    id: 'convertBase',
    name: 'PrismEngine.convertBase()',
    signature: '(input: string, fromBase: number, toBase: number, fractionalDigits?: number) => EngineResult<BaseConversionOutput>',
    summary:
      'BigInt integer and exact rational fractional radix conversion for bases 2–36. Handles negative numbers, 0b/0o/0x prefixes, and returns 8/16/32/64-bit two’s complement hex views.',
    exampleCode: `import { PrismEngine } from './engine';

const res = PrismEngine.convertBase('0xFFFFFFFFFFFFFFFF', 16, 10);`,
    runLive: () => PrismEngine.convertBase('0xFFFFFFFFFFFFFFFF', 16, 10),
  },
  {
    id: 'convertTimezone',
    name: 'PrismEngine.convertTimezone()',
    signature: '(dateTime: string, sourceZone: string, targetZone: string) => EngineResult<TimezoneConversionOutput>',
    summary:
      'DST-aware IANA time zone conversion resolving wall-clock timestamps or Unix epochs with exact UTC offsets, day-shift indicators, and strict calendar date validation.',
    exampleCode: `import { PrismEngine } from './engine';

const res = PrismEngine.convertTimezone(
  '2026-07-15 14:30',
  'America/New_York',
  'Asia/Tokyo'
);`,
    runLive: () =>
      PrismEngine.convertTimezone('2026-07-15 14:30', 'America/New_York', 'Asia/Tokyo'),
  },
  {
    id: 'convertColor',
    name: 'PrismEngine.convertColor()',
    signature: '(input: string) => EngineResult<ColorConversionOutput>',
    summary:
      'Bidirectional color space converter across HEX, RGB, HSL, HSV, CMYK, and OKLCH, plus WCAG 2.1 relative luminance and contrast pass/fail checks.',
    exampleCode: `import { PrismEngine } from './engine';

const res = PrismEngine.convertColor('#2563EB');`,
    runLive: () => PrismEngine.convertColor('#2563EB'),
  },
  {
    id: 'evaluateFormula',
    name: 'PrismEngine.evaluateFormula()',
    signature: '(expression: string, inputValue: string | number, options?: NumericOptions) => EngineResult<FormulaEvaluationOutput>',
    summary:
      'Zero-eval recursive-descent mathematical parser using Decimal.js. Safely evaluates custom conversion formulas with strict domain guards (division by zero, negative sqrt, disallowed identifiers).',
    exampleCode: `import { PrismEngine } from './engine';

const res = PrismEngine.evaluateFormula('235.214583 / x', '32', {
  precision: 4,
});`,
    runLive: () => PrismEngine.evaluateFormula('235.214583 / x', '32', { precision: 4 }),
  },
  {
    id: 'convertCsv',
    name: 'PrismEngine.convertCsv()',
    signature: '(csvText: string, options: CsvOptions) => CsvBatchResult',
    summary:
      'RFC-4180 CSV parser and isolated batch runner. Converts a chosen column row-by-row while isolating boundary or format errors per row without aborting valid entries.',
    exampleCode: `import { PrismEngine } from './engine';

const out = PrismEngine.convertCsv('item,c\\nIce,0\\nBad,-300\\nBoil,100', {
  columnIndex: 1,
  hasHeader: true,
  outputColumnName: 'fahrenheit',
  runner: (raw) => {
    const r = PrismEngine.convertUnit(raw, 'C', 'F');
    return r.ok ? { ok: true, data: r.data.formatted } : r;
  },
});`,
    runLive: () =>
      PrismEngine.convertCsv('item,c\nIce,0\nBad,-300\nBoil,100', {
        columnIndex: 1,
        hasHeader: true,
        outputColumnName: 'fahrenheit',
        runner: (raw) => {
          const r = PrismEngine.convertUnit(raw, 'C', 'F');
          return r.ok ? { ok: true, data: r.data.formatted } : r;
        },
      }),
  },
];

interface TestRunRecord {
  id: string;
  suite: string;
  name: string;
  expected: string;
  actual: string;
  passed: boolean;
  durationMs: number;
}

export const EngineApiTab: React.FC = () => {
  const [selectedDocId, setSelectedDocId] = useState(API_DOCS[0].id);
  const [liveOutput, setLiveOutput] = useState<string>(() =>
    JSON.stringify(API_DOCS[0].runLive(), null, 2)
  );
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [testResults, setTestResults] = useState<TestRunRecord[]>([]);
  const [isTesting, setIsTesting] = useState(false);
  const [testProgress, setTestProgress] = useState(0);

  const activeDoc = API_DOCS.find((d) => d.id === selectedDocId) || API_DOCS[0];

  const handleSelectDoc = (doc: ApiEndpointDoc) => {
    setSelectedDocId(doc.id);
    setLiveOutput(JSON.stringify(doc.runLive(), null, 2));
  };

  const handleCopy = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(key);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // Clipboard unavailable
    }
  };

  const handleRunVerificationSuite = async () => {
    setIsTesting(true);
    setTestProgress(15);
    await new Promise((r) => setTimeout(r, 140));
    setTestProgress(60);

    const records: TestRunRecord[] = VERIFICATION_CASES.map((tc) => {
      const t0 = performance.now();
      const outcome = tc.run();
      const t1 = performance.now();
      return {
        id: tc.id,
        suite: tc.suite,
        name: tc.name,
        expected: tc.expected,
        actual: outcome.actual,
        passed: outcome.passed,
        durationMs: Math.max(0.01, Number((t1 - t0).toFixed(2))),
      };
    });

    setTestProgress(100);
    await new Promise((r) => setTimeout(r, 140));
    setTestResults(records);
    setIsTesting(false);
    setTestProgress(0);
  };

  const passedCount = testResults.filter((r) => r.passed).length;
  const failedCount = testResults.length - passedCount;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Conversion Engine API & Tests
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Zero-DOM TypeScript conversion engine designed for predictable precision, structured error codes, and automated verification.
          </p>
        </div>
        <span className="text-xs text-slate-500 tabular-nums">
          Engine v{PrismEngine.version} · {VERIFICATION_CASES.length} automated checks
        </span>
      </div>

      {/* Section 1: Interactive Developer API Documentation */}
      <section className="glass-surface rounded-3xl p-6 sm:p-8 space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Method List */}
          <div className="lg:col-span-4 space-y-1.5">
            <h2 className="text-xs font-semibold text-slate-500 mb-2">
              Public Methods
            </h2>
            {API_DOCS.map((doc) => {
              const active = doc.id === activeDoc.id;
              return (
                <button
                  key={doc.id}
                  type="button"
                  onClick={() => handleSelectDoc(doc)}
                  className={`w-full text-left px-3.5 py-2.5 rounded-xl text-xs font-medium transition-colors ${
                    active
                      ? 'bg-slate-900 text-white shadow-xs'
                      : 'bg-white/65 border border-slate-200/80 text-slate-700 hover:bg-white hover:text-slate-900'
                  }`}
                >
                  {doc.name}
                </button>
              );
            })}
          </div>

          {/* Method Spec & Live Output */}
          <div className="lg:col-span-8 space-y-4">
            <div className="space-y-1.5">
              <h3 className="text-lg font-semibold text-slate-900">{activeDoc.name}</h3>
              <p className="text-xs text-slate-600 leading-relaxed">{activeDoc.summary}</p>
            </div>

            <div className="rounded-xl bg-white/80 border border-slate-200/80 p-3 text-xs text-slate-800 overflow-x-auto">
              <code>{activeDoc.signature}</code>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-700">Example Usage</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleCopy(activeDoc.exampleCode, activeDoc.id)}
                    className="inline-flex items-center gap-1 text-slate-500 hover:text-slate-900"
                  >
                    {copiedId === activeDoc.id ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        Copy
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setLiveOutput(JSON.stringify(activeDoc.runLive(), null, 2))}
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-blue-600 text-white font-medium hover:bg-blue-700"
                  >
                    <Play className="w-3 h-3" />
                    Run Live
                  </button>
                </div>
              </div>

              <pre className="rounded-2xl bg-slate-900 text-slate-100 p-4 text-xs overflow-x-auto leading-relaxed">
                <code>{activeDoc.exampleCode}</code>
              </pre>
            </div>

            <div className="space-y-1.5">
              <span className="text-xs font-semibold text-slate-700 block">
                Structured Response (EngineResult&lt;T&gt;)
              </span>
              <pre className="rounded-2xl bg-white/85 border border-slate-200 p-4 text-xs text-slate-800 overflow-x-auto max-h-[240px] overflow-y-auto leading-relaxed tabular-nums">
                <code>{liveOutput}</code>
              </pre>
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: Automated Formula Verification Runner */}
      <section className="glass-surface rounded-3xl p-6 sm:p-8 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Automated Formula Verification Suite
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Verifies precision, rounding modes, physical boundaries, 64-bit radices, DST offsets, color contrast, and CSV error isolation live in your browser (also runnable via <code className="text-slate-800 font-semibold">npm test</code>).
            </p>
          </div>
          <LiveActionButton
            onClick={handleRunVerificationSuite}
            isLoading={isTesting}
            progress={testProgress}
            label={`Run ${VERIFICATION_CASES.length} Tests`}
            loadingLabel="Running Tests"
            size="sm"
            icon={<Play className="w-3.5 h-3.5" />}
          />
        </div>

        {testResults.length > 0 && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-4 text-xs tabular-nums border-y border-slate-200/75 py-2.5">
              <span className="font-semibold text-emerald-700">
                {passedCount} Passed
              </span>
              <span className="text-slate-300">·</span>
              <span className={failedCount > 0 ? 'font-semibold text-rose-700' : 'text-slate-500'}>
                {failedCount} Failed
              </span>
              <span className="text-slate-300">·</span>
              <span className="text-slate-500">
                Total time: {testResults.reduce((acc, r) => acc + r.durationMs, 0).toFixed(2)} ms
              </span>
            </div>

            <div className="overflow-x-auto rounded-2xl border border-slate-200/80 bg-white/75">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200/80 text-slate-500 bg-slate-50/70">
                    <th className="py-2.5 px-3">Suite</th>
                    <th className="py-2.5 px-3">Test Case</th>
                    <th className="py-2.5 px-3">Expected</th>
                    <th className="py-2.5 px-3">Actual</th>
                    <th className="py-2.5 px-3 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/60 tabular-nums">
                  {testResults.map((r) => (
                    <tr key={r.id} className="hover:bg-white">
                      <td className="py-2.5 px-3 font-medium text-slate-600 whitespace-nowrap">
                        {r.suite}
                      </td>
                      <td className="py-2.5 px-3 text-slate-900">{r.name}</td>
                      <td className="py-2.5 px-3 text-slate-600">{r.expected}</td>
                      <td className="py-2.5 px-3 font-medium text-slate-900">{r.actual}</td>
                      <td className="py-2.5 px-3 text-right whitespace-nowrap">
                        {r.passed ? (
                          <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Pass ({r.durationMs}ms)
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-rose-700 font-medium">
                            <XCircle className="w-3.5 h-3.5" />
                            Fail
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
      </section>
    </div>
  );
};
