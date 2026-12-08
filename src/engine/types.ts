export type RoundingMode = 'HALF_UP' | 'HALF_EVEN' | 'FLOOR' | 'CEIL';

export type EngineErrorCode =
  | 'INVALID_INPUT'
  | 'UNKNOWN_UNIT'
  | 'INCOMPATIBLE_CATEGORY'
  | 'BOUNDARY_VIOLATION'
  | 'INVALID_RADIX'
  | 'INVALID_COLOR'
  | 'INVALID_TIMEZONE'
  | 'INVALID_DATE'
  | 'FORMULA_SYNTAX_ERROR'
  | 'MATH_DOMAIN_ERROR';

export interface EngineError {
  code: EngineErrorCode;
  message: string;
  field?: string;
}

export type EngineResult<T> =
  | { ok: true; data: T; warnings?: string[] }
  | { ok: false; error: EngineError };

export interface NumericOptions {
  /** Number of decimal places to round to (0..15). Default: 6 */
  precision?: number;
  /** Rounding strategy. Default: 'HALF_UP' */
  roundingMode?: RoundingMode;
  /** Strip insignificant trailing fractional zeros. Default: true */
  trimTrailingZeros?: boolean;
  /** Use scientific notation for |v| >= 10^N or 0 < |v| < 10^-N. Default: 12 */
  scientificThreshold?: number;
}

export type UnitCategory =
  | 'length'
  | 'mass'
  | 'temperature'
  | 'area'
  | 'volume'
  | 'speed'
  | 'time'
  | 'pressure'
  | 'energy'
  | 'data';

export interface UnitDefinition {
  id: string;
  symbol: string;
  name: string;
  category: UnitCategory;
  /** Exact conversion factor to the category base SI unit (Decimal string) */
  toBaseFactor?: string;
  /** Optional standard system label for data sizes */
  system?: 'SI' | 'IEC' | 'Imperial' | 'Metric';
}

export interface UnitConversionOutput {
  input: string;
  from: UnitDefinition;
  to: UnitDefinition;
  exact: string;
  formatted: string;
  formulaNote: string;
  precision: number;
  roundingMode: RoundingMode;
}

export interface DataSizeBreakdownRow {
  unit: string;
  symbol: string;
  system: 'SI' | 'IEC';
  formatted: string;
}

export interface DataSizeConversionOutput extends UnitConversionOutput {
  breakdown: DataSizeBreakdownRow[];
}

export interface BaseConversionOutput {
  input: string;
  fromBase: number;
  toBase: number;
  result: string;
  isNegative: boolean;
  hasFraction: boolean;
  representations: {
    binary: string;
    octal: string;
    decimal: string;
    hex: string;
  };
  bitWidths?: {
    bits8?: string;
    bits16?: string;
    bits32?: string;
    bits64?: string;
  };
}

export interface TimezoneConversionOutput {
  input: string;
  sourceZone: string;
  targetZone: string;
  isoUtc: string;
  targetIso: string;
  targetFormatted: string;
  targetDate: string;
  targetTime: string;
  sourceOffset: string;
  targetOffset: string;
  unixSeconds: number;
  unixMilliseconds: number;
  dayShift: number;
  dayShiftLabel: string;
}

export interface ColorConversionOutput {
  input: string;
  hex: string;
  hexAlpha: string;
  rgb: { r: number; g: number; b: number; a: number; css: string };
  hsl: { h: number; s: number; l: number; a: number; css: string };
  hsv: { h: number; s: number; v: number; css: string };
  cmyk: { c: number; m: number; y: number; k: number; css: string };
  oklch: { l: number; c: number; h: number; a: number; css: string };
  contrast: {
    onWhite: number;
    onDark: number;
    aaOnWhite: boolean;
    aaaOnWhite: boolean;
    aaOnDark: boolean;
    aaaOnDark: boolean;
  };
}

export interface CustomFormula {
  id: string;
  name: string;
  expression: string;
  inputLabel: string;
  outputLabel: string;
  description?: string;
  createdAt: number;
}

export interface FormulaEvaluationOutput {
  expression: string;
  input: string;
  exact: string;
  formatted: string;
  precision: number;
  roundingMode: RoundingMode;
}

export interface BatchRowResult {
  rowIndex: number;
  rawInput: string;
  ok: boolean;
  output?: string;
  error?: string;
  originalRow?: string[];
}

export interface BatchConversionOutput {
  total: number;
  succeeded: number;
  failed: number;
  rows: BatchRowResult[];
}
