/**
 * PrismConvert Engine — Standalone Privacy-First Conversion API
 *
 * Zero DOM dependencies. Runs identically in browsers, Web Workers, and Node.js.
 * Uses arbitrary-precision decimal arithmetic (Decimal.js) and BigInt radices
 * for exact results, explicit rounding modes, and strict physical boundary checks.
 */

export * from './types';
export {
  UNIT_DEFINITIONS,
  UNIT_BY_ID,
  listUnits,
  convertUnit,
  convertDataSize,
  parseStrictDecimal,
  formatDecimal,
} from './units';
export { convertBase } from './bases';
export { COMMON_TIMEZONES, isValidTimezone, convertTimezone } from './timezones';
export { convertColor } from './colors';
export { evaluateFormula, STARTER_FORMULAS } from './formulas';
export { parseCsv, serializeCsv, convertBatch, convertCsv, type CsvBatchResult } from './batch';

import { convertUnit, convertDataSize, listUnits } from './units';
import { convertBase } from './bases';
import { convertTimezone, COMMON_TIMEZONES } from './timezones';
import { convertColor } from './colors';
import { evaluateFormula } from './formulas';
import { parseCsv, serializeCsv, convertBatch, convertCsv } from './batch';

export const PrismEngine = {
  version: '1.0.0',
  convertUnit,
  convertDataSize,
  convertBase,
  convertTimezone,
  convertColor,
  evaluateFormula,
  parseCsv,
  serializeCsv,
  convertBatch,
  convertCsv,
  listUnits,
  listTimezones: () => COMMON_TIMEZONES,
} as const;
