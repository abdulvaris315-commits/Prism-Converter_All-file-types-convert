import { PrismEngine } from './index';

export interface VerificationCase {
  id: string;
  suite: 'Units & Precision' | 'Rounding & Boundaries' | 'Data Sizes' | 'Number Bases' | 'Time Zones' | 'Colors' | 'Custom Formulas' | 'Batch & CSV';
  name: string;
  expected: string;
  run: () => { passed: boolean; actual: string };
}

export const VERIFICATION_CASES: VerificationCase[] = [
  // 1. Units & Precision
  {
    id: 'unit-inch-exact',
    suite: 'Units & Precision',
    name: 'Exact NIST inch to millimeter (1 in = 25.4 mm)',
    expected: '25.4',
    run: () => {
      const r = PrismEngine.convertUnit('1', 'in', 'mm', { precision: 6 });
      const actual = r.ok ? r.data.formatted : r.error.code;
      return { passed: actual === '25.4', actual };
    },
  },
  {
    id: 'unit-float-drift',
    suite: 'Units & Precision',
    name: 'No IEEE-754 drift on 0.3 km to meters',
    expected: '300',
    run: () => {
      const r = PrismEngine.convertUnit('0.3', 'km', 'm', { precision: 10 });
      const actual = r.ok ? r.data.formatted : r.error.code;
      return { passed: actual === '300', actual };
    },
  },
  {
    id: 'unit-temp-freezing',
    suite: 'Units & Precision',
    name: 'Water freezing point: 0 °C → 32 °F',
    expected: '32',
    run: () => {
      const r = PrismEngine.convertUnit('0', 'C', 'F', { precision: 6 });
      const actual = r.ok ? r.data.formatted : r.error.code;
      return { passed: actual === '32', actual };
    },
  },
  {
    id: 'unit-temp-boiling',
    suite: 'Units & Precision',
    name: 'Water boiling point: 212 °F → 100 °C',
    expected: '100',
    run: () => {
      const r = PrismEngine.convertUnit('212', 'F', 'C', { precision: 6 });
      const actual = r.ok ? r.data.formatted : r.error.code;
      return { passed: actual === '100', actual };
    },
  },
  {
    id: 'unit-temp-abs-zero',
    suite: 'Units & Precision',
    name: 'Absolute zero boundary exact: -273.15 °C → 0 K',
    expected: '0',
    run: () => {
      const r = PrismEngine.convertUnit('-273.15', 'C', 'K', { precision: 6 });
      const actual = r.ok ? r.data.formatted : r.error.code;
      return { passed: actual === '0', actual };
    },
  },

  // 2. Rounding & Boundaries
  {
    id: 'round-half-even',
    suite: 'Rounding & Boundaries',
    name: 'Banker rounding (HALF_EVEN) on 2.5 m → 2 (0 decimals)',
    expected: '2',
    run: () => {
      const r = PrismEngine.convertUnit('2.5', 'm', 'm', { precision: 0, roundingMode: 'HALF_EVEN' });
      const actual = r.ok ? r.data.formatted : r.error.code;
      return { passed: actual === '2', actual };
    },
  },
  {
    id: 'round-half-up',
    suite: 'Rounding & Boundaries',
    name: 'Standard rounding (HALF_UP) on 2.5 m → 3 (0 decimals)',
    expected: '3',
    run: () => {
      const r = PrismEngine.convertUnit('2.5', 'm', 'm', { precision: 0, roundingMode: 'HALF_UP' });
      const actual = r.ok ? r.data.formatted : r.error.code;
      return { passed: actual === '3', actual };
    },
  },
  {
    id: 'bound-sub-abs-zero',
    suite: 'Rounding & Boundaries',
    name: 'Reject temperature below absolute zero (-273.16 °C)',
    expected: 'BOUNDARY_VIOLATION',
    run: () => {
      const r = PrismEngine.convertUnit('-273.16', 'C', 'K');
      const actual = r.ok ? r.data.formatted : r.error.code;
      return { passed: !r.ok && actual === 'BOUNDARY_VIOLATION', actual };
    },
  },
  {
    id: 'bound-neg-mass',
    suite: 'Rounding & Boundaries',
    name: 'Reject negative mass (-5 kg)',
    expected: 'BOUNDARY_VIOLATION',
    run: () => {
      const r = PrismEngine.convertUnit('-5', 'kg', 'lb');
      const actual = r.ok ? r.data.formatted : r.error.code;
      return { passed: !r.ok && actual === 'BOUNDARY_VIOLATION', actual };
    },
  },
  {
    id: 'bound-invalid-str',
    suite: 'Rounding & Boundaries',
    name: 'Reject malformed numeric string ("12.3.4")',
    expected: 'INVALID_INPUT',
    run: () => {
      const r = PrismEngine.convertUnit('12.3.4', 'm', 'km');
      const actual = r.ok ? r.data.formatted : r.error.code;
      return { passed: !r.ok && actual === 'INVALID_INPUT', actual };
    },
  },

  // 3. Data Sizes (SI vs IEC)
  {
    id: 'data-gib-to-gb',
    suite: 'Data Sizes',
    name: 'Exact IEC to SI: 1 GiB → 1.073741824 GB',
    expected: '1.073741824',
    run: () => {
      const r = PrismEngine.convertDataSize('1', 'GiB', 'GB', { precision: 9 });
      const actual = r.ok ? r.data.formatted : r.error.code;
      return { passed: actual === '1.073741824', actual };
    },
  },
  {
    id: 'data-kib-to-mib',
    suite: 'Data Sizes',
    name: 'Binary exactness: 1024 KiB → 1 MiB',
    expected: '1',
    run: () => {
      const r = PrismEngine.convertDataSize('1024', 'KiB', 'MiB', { precision: 6 });
      const actual = r.ok ? r.data.formatted : r.error.code;
      return { passed: actual === '1', actual };
    },
  },
  {
    id: 'data-bytes-to-bits',
    suite: 'Data Sizes',
    name: 'Byte to Bit exactness: 1 kB → 8000 b',
    expected: '8000',
    run: () => {
      const r = PrismEngine.convertDataSize('1', 'kB', 'b', { precision: 6 });
      const actual = r.ok ? r.data.formatted : r.error.code;
      return { passed: actual === '8000', actual };
    },
  },

  // 4. Number Bases
  {
    id: 'base-bigint-64bit',
    suite: 'Number Bases',
    name: '64-bit unsigned max without overflow (0xFFFFFFFFFFFFFFFF → base 10)',
    expected: '18446744073709551615',
    run: () => {
      const r = PrismEngine.convertBase('0xFFFFFFFFFFFFFFFF', 16, 10);
      const actual = r.ok ? r.data.result : r.error.code;
      return { passed: actual === '18446744073709551615', actual };
    },
  },
  {
    id: 'base-fraction-bin',
    suite: 'Number Bases',
    name: 'Exact fractional base conversion (10.625₁₀ → 1010.101₂)',
    expected: '1010.101',
    run: () => {
      const r = PrismEngine.convertBase('10.625', 10, 2);
      const actual = r.ok ? r.data.result : r.error.code;
      return { passed: actual === '1010.101', actual };
    },
  },
  {
    id: 'base-invalid-digit',
    suite: 'Number Bases',
    name: 'Reject invalid digit in binary ("1021")',
    expected: 'INVALID_INPUT',
    run: () => {
      const r = PrismEngine.convertBase('1021', 2, 10);
      const actual = r.ok ? r.data.result : r.error.code;
      return { passed: !r.ok && actual === 'INVALID_INPUT', actual };
    },
  },

  // 5. Time Zones
  {
    id: 'tz-utc-ist',
    suite: 'Time Zones',
    name: 'Half-hour offset: 2026-06-15 12:00 UTC → Asia/Kolkata (+05:30)',
    expected: '2026-06-15 17:30:00',
    run: () => {
      const r = PrismEngine.convertTimezone('2026-06-15 12:00', 'UTC', 'Asia/Kolkata');
      const actual = r.ok ? `${r.data.targetDate} ${r.data.targetTime}` : r.error.code;
      return { passed: actual === '2026-06-15 17:30:00', actual };
    },
  },
  {
    id: 'tz-dst-summer',
    suite: 'Time Zones',
    name: 'Summer DST awareness: New York EDT offset is UTC-04:00 in July',
    expected: 'UTC-04:00',
    run: () => {
      const r = PrismEngine.convertTimezone('2026-07-15 10:00', 'America/New_York', 'UTC');
      const actual = r.ok ? r.data.sourceOffset : r.error.code;
      return { passed: actual === 'UTC-04:00', actual };
    },
  },
  {
    id: 'tz-invalid-date',
    suite: 'Time Zones',
    name: 'Reject non-existent calendar date (2026-02-30)',
    expected: 'INVALID_DATE',
    run: () => {
      const r = PrismEngine.convertTimezone('2026-02-30 10:00', 'UTC', 'Asia/Tokyo');
      const actual = r.ok ? r.data.targetIso : r.error.code;
      return { passed: !r.ok && actual === 'INVALID_DATE', actual };
    },
  },

  // 6. Colors
  {
    id: 'color-hex-rgb',
    suite: 'Colors',
    name: 'HEX #2563EB → rgb(37, 99, 235)',
    expected: 'rgb(37, 99, 235)',
    run: () => {
      const r = PrismEngine.convertColor('#2563EB');
      const actual = r.ok ? r.data.rgb.css : r.error.code;
      return { passed: actual === 'rgb(37, 99, 235)', actual };
    },
  },
  {
    id: 'color-wcag-black',
    suite: 'Colors',
    name: 'WCAG 2.1 contrast ratio of #000000 on white equals 21:1',
    expected: '21',
    run: () => {
      const r = PrismEngine.convertColor('#000000');
      const actual = r.ok ? String(r.data.contrast.onWhite) : r.error.code;
      return { passed: actual === '21', actual };
    },
  },
  {
    id: 'color-invalid-rgb',
    suite: 'Colors',
    name: 'Reject out-of-range channel rgb(300, 0, 0)',
    expected: 'BOUNDARY_VIOLATION',
    run: () => {
      const r = PrismEngine.convertColor('rgb(300, 0, 0)');
      const actual = r.ok ? r.data.hex : r.error.code;
      return { passed: !r.ok && actual === 'BOUNDARY_VIOLATION', actual };
    },
  },

  // 7. Custom Formulas
  {
    id: 'formula-precedence',
    suite: 'Custom Formulas',
    name: 'Operator precedence & right-assoc power: 2 + 3 * x^2 for x=4',
    expected: '50',
    run: () => {
      const r = PrismEngine.evaluateFormula('2 + 3 * x^2', '4', { precision: 6 });
      const actual = r.ok ? r.data.formatted : r.error.code;
      return { passed: actual === '50', actual };
    },
  },
  {
    id: 'formula-div-zero',
    suite: 'Custom Formulas',
    name: 'Reject division by zero (100 / x with x=0)',
    expected: 'MATH_DOMAIN_ERROR',
    run: () => {
      const r = PrismEngine.evaluateFormula('100 / x', '0');
      const actual = r.ok ? r.data.formatted : r.error.code;
      return { passed: !r.ok && actual === 'MATH_DOMAIN_ERROR', actual };
    },
  },
  {
    id: 'formula-no-injection',
    suite: 'Custom Formulas',
    name: 'Block unsafe script identifiers ("window.alert(1)")',
    expected: 'FORMULA_SYNTAX_ERROR',
    run: () => {
      const r = PrismEngine.evaluateFormula('window.alert(1)', '5');
      const actual = r.ok ? r.data.formatted : r.error.code;
      return { passed: !r.ok && actual === 'FORMULA_SYNTAX_ERROR', actual };
    },
  },

  // 8. Batch & CSV
  {
    id: 'csv-isolated-errors',
    suite: 'Batch & CSV',
    name: 'CSV batch isolates invalid rows without aborting valid rows',
    expected: '2 succeeded / 1 failed',
    run: () => {
      const csv = 'item,celsius\nIce,0\nBroken,-300\nBoil,100';
      const out = PrismEngine.convertCsv(csv, {
        columnIndex: 1,
        hasHeader: true,
        outputColumnName: 'fahrenheit',
        runner: (raw) => {
          const r = PrismEngine.convertUnit(raw, 'C', 'F', { precision: 2 });
          return r.ok ? { ok: true, data: r.data.formatted } : r;
        },
      });
      const actual = `${out.batch.succeeded} succeeded / ${out.batch.failed} failed`;
      return {
        passed:
          out.batch.succeeded === 2 &&
          out.batch.failed === 1 &&
          out.batch.rows[0].output === '32' &&
          out.batch.rows[2].output === '212',
        actual,
      };
    },
  },
];
