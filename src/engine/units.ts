import Decimal from 'decimal.js';
import type {
  DataSizeBreakdownRow,
  DataSizeConversionOutput,
  EngineResult,
  NumericOptions,
  RoundingMode,
  UnitCategory,
  UnitConversionOutput,
  UnitDefinition,
} from './types';

// Configure high internal working precision (40 significant digits) to prevent IEEE-754 float drift
export const PrecisionDecimal = Decimal.clone({ precision: 40 });

const NON_NEGATIVE_CATEGORIES = new Set<UnitCategory>(['mass', 'area', 'volume', 'data']);

export const UNIT_DEFINITIONS: UnitDefinition[] = [
  // Length (base: meter)
  { id: 'm', symbol: 'm', name: 'Meter', category: 'length', toBaseFactor: '1', system: 'SI' },
  { id: 'km', symbol: 'km', name: 'Kilometer', category: 'length', toBaseFactor: '1000', system: 'SI' },
  { id: 'cm', symbol: 'cm', name: 'Centimeter', category: 'length', toBaseFactor: '0.01', system: 'SI' },
  { id: 'mm', symbol: 'mm', name: 'Millimeter', category: 'length', toBaseFactor: '0.001', system: 'SI' },
  { id: 'um', symbol: 'µm', name: 'Micrometer', category: 'length', toBaseFactor: '0.000001', system: 'SI' },
  { id: 'nm', symbol: 'nm', name: 'Nanometer', category: 'length', toBaseFactor: '0.000000001', system: 'SI' },
  { id: 'mi', symbol: 'mi', name: 'Mile', category: 'length', toBaseFactor: '1609.344', system: 'Imperial' },
  { id: 'yd', symbol: 'yd', name: 'Yard', category: 'length', toBaseFactor: '0.9144', system: 'Imperial' },
  { id: 'ft', symbol: 'ft', name: 'Foot', category: 'length', toBaseFactor: '0.3048', system: 'Imperial' },
  { id: 'in', symbol: 'in', name: 'Inch', category: 'length', toBaseFactor: '0.0254', system: 'Imperial' },
  { id: 'nmi', symbol: 'nmi', name: 'Nautical Mile', category: 'length', toBaseFactor: '1852', system: 'SI' },

  // Mass (base: kilogram)
  { id: 'kg', symbol: 'kg', name: 'Kilogram', category: 'mass', toBaseFactor: '1', system: 'SI' },
  { id: 'g', symbol: 'g', name: 'Gram', category: 'mass', toBaseFactor: '0.001', system: 'SI' },
  { id: 'mg', symbol: 'mg', name: 'Milligram', category: 'mass', toBaseFactor: '0.000001', system: 'SI' },
  { id: 'ug', symbol: 'µg', name: 'Microgram', category: 'mass', toBaseFactor: '0.000000001', system: 'SI' },
  { id: 't', symbol: 't', name: 'Metric Tonne', category: 'mass', toBaseFactor: '1000', system: 'SI' },
  { id: 'lb', symbol: 'lb', name: 'Pound', category: 'mass', toBaseFactor: '0.45359237', system: 'Imperial' },
  { id: 'oz', symbol: 'oz', name: 'Ounce', category: 'mass', toBaseFactor: '0.028349523125', system: 'Imperial' },
  { id: 'st', symbol: 'st', name: 'Stone', category: 'mass', toBaseFactor: '6.35029318', system: 'Imperial' },

  // Temperature (affine transformations via Kelvin)
  { id: 'C', symbol: '°C', name: 'Celsius', category: 'temperature', system: 'Metric' },
  { id: 'F', symbol: '°F', name: 'Fahrenheit', category: 'temperature', system: 'Imperial' },
  { id: 'K', symbol: 'K', name: 'Kelvin', category: 'temperature', system: 'SI' },
  { id: 'R', symbol: '°R', name: 'Rankine', category: 'temperature', system: 'Imperial' },

  // Area (base: square meter)
  { id: 'm2', symbol: 'm²', name: 'Square Meter', category: 'area', toBaseFactor: '1', system: 'SI' },
  { id: 'km2', symbol: 'km²', name: 'Square Kilometer', category: 'area', toBaseFactor: '1000000', system: 'SI' },
  { id: 'cm2', symbol: 'cm²', name: 'Square Centimeter', category: 'area', toBaseFactor: '0.0001', system: 'SI' },
  { id: 'mm2', symbol: 'mm²', name: 'Square Millimeter', category: 'area', toBaseFactor: '0.000001', system: 'SI' },
  { id: 'ha', symbol: 'ha', name: 'Hectare', category: 'area', toBaseFactor: '10000', system: 'Metric' },
  { id: 'ac', symbol: 'ac', name: 'Acre', category: 'area', toBaseFactor: '4046.8564224', system: 'Imperial' },
  { id: 'ft2', symbol: 'ft²', name: 'Square Foot', category: 'area', toBaseFactor: '0.09290304', system: 'Imperial' },
  { id: 'in2', symbol: 'in²', name: 'Square Inch', category: 'area', toBaseFactor: '0.00064516', system: 'Imperial' },
  { id: 'mi2', symbol: 'mi²', name: 'Square Mile', category: 'area', toBaseFactor: '2589988.110336', system: 'Imperial' },

  // Volume (base: liter)
  { id: 'L', symbol: 'L', name: 'Liter', category: 'volume', toBaseFactor: '1', system: 'Metric' },
  { id: 'mL', symbol: 'mL', name: 'Milliliter', category: 'volume', toBaseFactor: '0.001', system: 'Metric' },
  { id: 'm3', symbol: 'm³', name: 'Cubic Meter', category: 'volume', toBaseFactor: '1000', system: 'SI' },
  { id: 'gal_us', symbol: 'gal (US)', name: 'US Gallon', category: 'volume', toBaseFactor: '3.785411784', system: 'Imperial' },
  { id: 'qt_us', symbol: 'qt (US)', name: 'US Quart', category: 'volume', toBaseFactor: '0.946352946', system: 'Imperial' },
  { id: 'pt_us', symbol: 'pt (US)', name: 'US Pint', category: 'volume', toBaseFactor: '0.473176473', system: 'Imperial' },
  { id: 'cup_us', symbol: 'cup (US)', name: 'US Cup', category: 'volume', toBaseFactor: '0.2365882365', system: 'Imperial' },
  { id: 'floz_us', symbol: 'fl oz', name: 'US Fluid Ounce', category: 'volume', toBaseFactor: '0.0295735295625', system: 'Imperial' },
  { id: 'gal_uk', symbol: 'gal (UK)', name: 'Imperial Gallon', category: 'volume', toBaseFactor: '4.54609', system: 'Imperial' },

  // Speed (base: m/s)
  { id: 'm/s', symbol: 'm/s', name: 'Meters per Second', category: 'speed', toBaseFactor: '1', system: 'SI' },
  { id: 'km/h', symbol: 'km/h', name: 'Kilometers per Hour', category: 'speed', toBaseFactor: '0.2777777777777777777777777777777777777778', system: 'Metric' },
  { id: 'mph', symbol: 'mph', name: 'Miles per Hour', category: 'speed', toBaseFactor: '0.44704', system: 'Imperial' },
  { id: 'kn', symbol: 'kn', name: 'Knot', category: 'speed', toBaseFactor: '0.5144444444444444444444444444444444444444', system: 'SI' },
  { id: 'ft/s', symbol: 'ft/s', name: 'Feet per Second', category: 'speed', toBaseFactor: '0.3048', system: 'Imperial' },

  // Time (base: second)
  { id: 'ns', symbol: 'ns', name: 'Nanosecond', category: 'time', toBaseFactor: '0.000000001', system: 'SI' },
  { id: 'us', symbol: 'µs', name: 'Microsecond', category: 'time', toBaseFactor: '0.000001', system: 'SI' },
  { id: 'ms', symbol: 'ms', name: 'Millisecond', category: 'time', toBaseFactor: '0.001', system: 'SI' },
  { id: 's', symbol: 's', name: 'Second', category: 'time', toBaseFactor: '1', system: 'SI' },
  { id: 'min', symbol: 'min', name: 'Minute', category: 'time', toBaseFactor: '60', system: 'SI' },
  { id: 'h', symbol: 'h', name: 'Hour', category: 'time', toBaseFactor: '3600', system: 'SI' },
  { id: 'd', symbol: 'd', name: 'Day', category: 'time', toBaseFactor: '86400', system: 'SI' },
  { id: 'wk', symbol: 'wk', name: 'Week', category: 'time', toBaseFactor: '604800', system: 'SI' },

  // Pressure (base: Pascal)
  { id: 'Pa', symbol: 'Pa', name: 'Pascal', category: 'pressure', toBaseFactor: '1', system: 'SI' },
  { id: 'kPa', symbol: 'kPa', name: 'Kilopascal', category: 'pressure', toBaseFactor: '1000', system: 'SI' },
  { id: 'MPa', symbol: 'MPa', name: 'Megapascal', category: 'pressure', toBaseFactor: '1000000', system: 'SI' },
  { id: 'bar', symbol: 'bar', name: 'Bar', category: 'pressure', toBaseFactor: '100000', system: 'Metric' },
  { id: 'atm', symbol: 'atm', name: 'Standard Atmosphere', category: 'pressure', toBaseFactor: '101325', system: 'SI' },
  { id: 'psi', symbol: 'psi', name: 'Pounds per Sq. Inch', category: 'pressure', toBaseFactor: '6894.757293168361', system: 'Imperial' },
  { id: 'mmHg', symbol: 'mmHg', name: 'Millimeters of Mercury', category: 'pressure', toBaseFactor: '133.322387415', system: 'Metric' },

  // Energy (base: Joule)
  { id: 'J', symbol: 'J', name: 'Joule', category: 'energy', toBaseFactor: '1', system: 'SI' },
  { id: 'kJ', symbol: 'kJ', name: 'Kilojoule', category: 'energy', toBaseFactor: '1000', system: 'SI' },
  { id: 'MJ', symbol: 'MJ', name: 'Megajoule', category: 'energy', toBaseFactor: '1000000', system: 'SI' },
  { id: 'Wh', symbol: 'Wh', name: 'Watt-hour', category: 'energy', toBaseFactor: '3600', system: 'SI' },
  { id: 'kWh', symbol: 'kWh', name: 'Kilowatt-hour', category: 'energy', toBaseFactor: '3600000', system: 'SI' },
  { id: 'cal', symbol: 'cal', name: 'Thermochemical Calorie', category: 'energy', toBaseFactor: '4.184', system: 'Metric' },
  { id: 'kcal', symbol: 'kcal', name: 'Kilocalorie (Food Cal)', category: 'energy', toBaseFactor: '4184', system: 'Metric' },
  { id: 'BTU', symbol: 'BTU', name: 'British Thermal Unit', category: 'energy', toBaseFactor: '1055.05585262', system: 'Imperial' },

  // Data Size (base: Byte = 8 bits)
  // Bits
  { id: 'b', symbol: 'b', name: 'Bit', category: 'data', toBaseFactor: '0.125', system: 'SI' },
  { id: 'kb', symbol: 'kb', name: 'Kilobit (10³)', category: 'data', toBaseFactor: '125', system: 'SI' },
  { id: 'Mb', symbol: 'Mb', name: 'Megabit (10⁶)', category: 'data', toBaseFactor: '125000', system: 'SI' },
  { id: 'Gb', symbol: 'Gb', name: 'Gigabit (10⁹)', category: 'data', toBaseFactor: '125000000', system: 'SI' },
  { id: 'Tb', symbol: 'Tb', name: 'Terabit (10¹²)', category: 'data', toBaseFactor: '125000000000', system: 'SI' },
  // SI Decimal Bytes (base 1000)
  { id: 'B', symbol: 'B', name: 'Byte', category: 'data', toBaseFactor: '1', system: 'SI' },
  { id: 'kB', symbol: 'kB', name: 'Kilobyte (10³ B)', category: 'data', toBaseFactor: '1000', system: 'SI' },
  { id: 'MB', symbol: 'MB', name: 'Megabyte (10⁶ B)', category: 'data', toBaseFactor: '1000000', system: 'SI' },
  { id: 'GB', symbol: 'GB', name: 'Gigabyte (10⁹ B)', category: 'data', toBaseFactor: '1000000000', system: 'SI' },
  { id: 'TB', symbol: 'TB', name: 'Terabyte (10¹² B)', category: 'data', toBaseFactor: '1000000000000', system: 'SI' },
  { id: 'PB', symbol: 'PB', name: 'Petabyte (10¹⁵ B)', category: 'data', toBaseFactor: '1000000000000000', system: 'SI' },
  { id: 'EB', symbol: 'EB', name: 'Exabyte (10¹⁸ B)', category: 'data', toBaseFactor: '1000000000000000000', system: 'SI' },
  // IEC Binary Bytes (base 1024)
  { id: 'KiB', symbol: 'KiB', name: 'Kibibyte (2¹⁰ B)', category: 'data', toBaseFactor: '1024', system: 'IEC' },
  { id: 'MiB', symbol: 'MiB', name: 'Mebibyte (2²⁰ B)', category: 'data', toBaseFactor: '1048576', system: 'IEC' },
  { id: 'GiB', symbol: 'GiB', name: 'Gibibyte (2³⁰ B)', category: 'data', toBaseFactor: '1073741824', system: 'IEC' },
  { id: 'TiB', symbol: 'TiB', name: 'Tebibyte (2⁴⁰ B)', category: 'data', toBaseFactor: '1099511627776', system: 'IEC' },
  { id: 'PiB', symbol: 'PiB', name: 'Pebibyte (2⁵⁰ B)', category: 'data', toBaseFactor: '1125899906842624', system: 'IEC' },
  { id: 'EiB', symbol: 'EiB', name: 'Exbibyte (2⁶⁰ B)', category: 'data', toBaseFactor: '1152921504606846976', system: 'IEC' },
];

export const UNIT_BY_ID: Record<string, UnitDefinition> = Object.fromEntries(
  UNIT_DEFINITIONS.map((u) => [u.id, u])
);

export function listUnits(category?: UnitCategory): UnitDefinition[] {
  return category
    ? UNIT_DEFINITIONS.filter((u) => u.category === category)
    : UNIT_DEFINITIONS;
}

export function mapRoundingMode(mode: RoundingMode): Decimal.Rounding {
  switch (mode) {
    case 'HALF_EVEN':
      return Decimal.ROUND_HALF_EVEN;
    case 'FLOOR':
      return Decimal.ROUND_FLOOR;
    case 'CEIL':
      return Decimal.ROUND_CEIL;
    case 'HALF_UP':
    default:
      return Decimal.ROUND_HALF_UP;
  }
}

export function parseStrictDecimal(raw: string | number): EngineResult<Decimal> {
  if (typeof raw === 'number') {
    if (!Number.isFinite(raw)) {
      return {
        ok: false,
        error: {
          code: 'INVALID_INPUT',
          message: 'Input must be a finite number (NaN and Infinity are not allowed).',
          field: 'value',
        },
      };
    }
    return { ok: true, data: new PrecisionDecimal(raw.toString()) };
  }

  const trimmed = raw.trim();
  if (!trimmed) {
    return {
      ok: false,
      error: {
        code: 'INVALID_INPUT',
        message: 'Enter a numeric value to convert.',
        field: 'value',
      },
    };
  }

  // Allow safe thousand-separated numbers like 1,234,567.89 or underscores 1_000_000
  const normalized = trimmed.replace(/[_\s]/g, '');
  const commaGrouped = /^[+-]?\d{1,3}(,\d{3})+(\.\d+)?([eE][+-]?\d+)?$/;
  const cleanStr = commaGrouped.test(normalized)
    ? normalized.replace(/,/g, '')
    : normalized;

  if (!/^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/.test(cleanStr)) {
    return {
      ok: false,
      error: {
        code: 'INVALID_INPUT',
        message: `"${trimmed}" is not a valid decimal number.`,
        field: 'value',
      },
    };
  }

  try {
    const val = new PrecisionDecimal(cleanStr);
    if (!val.isFinite()) {
      return {
        ok: false,
        error: {
          code: 'BOUNDARY_VIOLATION',
          message: 'Number exceeds supported finite bounds.',
          field: 'value',
        },
      };
    }
    return { ok: true, data: val };
  } catch {
    return {
      ok: false,
      error: {
        code: 'INVALID_INPUT',
        message: `"${trimmed}" could not be parsed as a decimal number.`,
        field: 'value',
      },
    };
  }
}

export function formatDecimal(val: Decimal, options: NumericOptions = {}): {
  formatted: string;
  exact: string;
  precision: number;
  roundingMode: RoundingMode;
} {
  const precision = Math.max(0, Math.min(15, options.precision ?? 6));
  const roundingMode: RoundingMode = options.roundingMode ?? 'HALF_UP';
  const trimTrailingZeros = options.trimTrailingZeros ?? true;
  const sciThreshold = options.scientificThreshold ?? 12;

  const rounded = val.toDecimalPlaces(precision, mapRoundingMode(roundingMode));
  // Normalize -0 to 0
  const normalized = rounded.isZero() ? new PrecisionDecimal(0) : rounded;
  const abs = normalized.abs();

  let formatted: string;
  if (
    !abs.isZero() &&
    (abs.gte(PrecisionDecimal.pow(10, sciThreshold)) ||
      (precision > 0 && abs.lt(PrecisionDecimal.pow(10, -Math.min(precision, 8)))))
  ) {
    formatted = normalized.toExponential(Math.min(precision, 10));
  } else {
    formatted = normalized.toFixed(precision);
    if (trimTrailingZeros && formatted.includes('.')) {
      formatted = formatted.replace(/\.?0+$/, '');
    }
  }

  const exactNormalized = val.isZero() ? new PrecisionDecimal(0) : val;
  return {
    formatted,
    exact: exactNormalized.toString(),
    precision,
    roundingMode,
  };
}

function convertTemperature(val: Decimal, fromId: string, toId: string): EngineResult<{ result: Decimal; note: string }> {
  const k273 = new PrecisionDecimal('273.15');
  const f459 = new PrecisionDecimal('459.67');
  const five = new PrecisionDecimal(5);
  const nine = new PrecisionDecimal(9);

  // Convert input to Kelvin first for exact absolute-zero boundary check
  let kelvin: Decimal;
  if (fromId === 'K') {
    kelvin = val;
  } else if (fromId === 'C') {
    kelvin = val.plus(k273);
  } else if (fromId === 'F') {
    kelvin = val.plus(f459).times(five).div(nine);
  } else if (fromId === 'R') {
    kelvin = val.times(five).div(nine);
  } else {
    return {
      ok: false,
      error: { code: 'UNKNOWN_UNIT', message: `Unknown temperature unit "${fromId}".` },
    };
  }

  // Allow tiny tolerance only? No—with Decimal.js exact math, -273.15°C === 0 K and -459.67°F === 0 K exactly!
  if (kelvin.lt(0)) {
    const absLimit =
      fromId === 'C'
        ? '-273.15 °C'
        : fromId === 'F'
          ? '-459.67 °F'
          : fromId === 'R'
            ? '0 °R'
            : '0 K';
    return {
      ok: false,
      error: {
        code: 'BOUNDARY_VIOLATION',
        message: `Temperature cannot be below absolute zero (${absLimit}).`,
        field: 'value',
      },
    };
  }

  if (fromId === toId) {
    return { ok: true, data: { result: val, note: 'Identity conversion (1:1)' } };
  }

  let out: Decimal;
  let note: string;
  if (toId === 'K') {
    out = kelvin;
    note = fromId === 'C' ? 'K = °C + 273.15' : fromId === 'F' ? 'K = (°F + 459.67) × 5/9' : 'K = °R × 5/9';
  } else if (toId === 'C') {
    out = fromId === 'F' ? val.minus(32).times(five).div(nine) : kelvin.minus(k273);
    note = fromId === 'F' ? '°C = (°F − 32) × 5/9' : '°C = K − 273.15';
  } else if (toId === 'F') {
    out = fromId === 'C' ? val.times(nine).div(five).plus(32) : kelvin.times(nine).div(five).minus(f459);
    note = fromId === 'C' ? '°F = °C × 9/5 + 32' : '°F = K × 9/5 − 459.67';
  } else if (toId === 'R') {
    out = fromId === 'F' ? val.plus(f459) : kelvin.times(nine).div(five);
    note = fromId === 'F' ? '°R = °F + 459.67' : '°R = K × 9/5';
  } else {
    return {
      ok: false,
      error: { code: 'UNKNOWN_UNIT', message: `Unknown temperature unit "${toId}".` },
    };
  }

  return { ok: true, data: { result: out, note } };
}

export function convertUnit(
  value: string | number,
  fromUnitId: string,
  toUnitId: string,
  options: NumericOptions = {}
): EngineResult<UnitConversionOutput> {
  const from = UNIT_BY_ID[fromUnitId];
  const to = UNIT_BY_ID[toUnitId];

  if (!from) {
    return {
      ok: false,
      error: { code: 'UNKNOWN_UNIT', message: `Unknown source unit "${fromUnitId}".`, field: 'from' },
    };
  }
  if (!to) {
    return {
      ok: false,
      error: { code: 'UNKNOWN_UNIT', message: `Unknown target unit "${toUnitId}".`, field: 'to' },
    };
  }
  if (from.category !== to.category) {
    return {
      ok: false,
      error: {
        code: 'INCOMPATIBLE_CATEGORY',
        message: `Cannot convert ${from.name} (${from.category}) to ${to.name} (${to.category}).`,
      },
    };
  }

  const parsed = parseStrictDecimal(value);
  if (!parsed.ok) return parsed;
  const val = parsed.data;

  if (NON_NEGATIVE_CATEGORIES.has(from.category) && val.lt(0)) {
    return {
      ok: false,
      error: {
        code: 'BOUNDARY_VIOLATION',
        message: `${from.category.charAt(0).toUpperCase() + from.category.slice(1)} values cannot be negative.`,
        field: 'value',
      },
    };
  }

  let resultVal: Decimal;
  let formulaNote: string;

  if (from.category === 'temperature') {
    const tempRes = convertTemperature(val, from.id, to.id);
    if (!tempRes.ok) return tempRes;
    resultVal = tempRes.data.result;
    formulaNote = tempRes.data.note;
  } else {
    const fromFactor = new PrecisionDecimal(from.toBaseFactor!);
    const toFactor = new PrecisionDecimal(to.toBaseFactor!);
    if (from.id === to.id) {
      resultVal = val;
      formulaNote = `1 ${from.symbol} = 1 ${to.symbol}`;
    } else {
      resultVal = val.times(fromFactor).div(toFactor);
      const ratio = fromFactor.div(toFactor);
      const ratioFmt = formatDecimal(ratio, { precision: 8, trimTrailingZeros: true }).formatted;
      formulaNote = `1 ${from.symbol} = ${ratioFmt} ${to.symbol}`;
    }
  }

  const fmt = formatDecimal(resultVal, options);

  return {
    ok: true,
    data: {
      input: val.toString(),
      from,
      to,
      exact: fmt.exact,
      formatted: fmt.formatted,
      formulaNote,
      precision: fmt.precision,
      roundingMode: fmt.roundingMode,
    },
  };
}

export function convertDataSize(
  value: string | number,
  fromUnitId: string,
  toUnitId: string,
  options: NumericOptions = {}
): EngineResult<DataSizeConversionOutput> {
  const from = UNIT_BY_ID[fromUnitId];
  const to = UNIT_BY_ID[toUnitId];
  if (!from || from.category !== 'data') {
    return {
      ok: false,
      error: { code: 'UNKNOWN_UNIT', message: `Unknown data size unit "${fromUnitId}".`, field: 'from' },
    };
  }
  if (!to || to.category !== 'data') {
    return {
      ok: false,
      error: { code: 'UNKNOWN_UNIT', message: `Unknown data size unit "${toUnitId}".`, field: 'to' },
    };
  }

  const baseRes = convertUnit(value, fromUnitId, toUnitId, options);
  if (!baseRes.ok) return baseRes;

  const breakdownIds = ['B', 'kB', 'KiB', 'MB', 'MiB', 'GB', 'GiB', 'TB', 'TiB'];
  const breakdown: DataSizeBreakdownRow[] = breakdownIds.map((id) => {
    const u = UNIT_BY_ID[id];
    const rowRes = convertUnit(value, fromUnitId, id, {
      precision: Math.min(options.precision ?? 6, 9),
      roundingMode: options.roundingMode,
      trimTrailingZeros: true,
    });
    return {
      unit: u.name,
      symbol: u.symbol,
      system: u.system === 'IEC' ? 'IEC' : 'SI',
      formatted: rowRes.ok ? rowRes.data.formatted : '—',
    };
  });

  return {
    ok: true,
    data: {
      ...baseRes.data,
      breakdown,
    },
  };
}
