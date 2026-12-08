import { STARTER_FORMULAS, type CustomFormula, type RoundingMode, type UnitCategory } from '../engine';

export type ConversionToolKind =
  | 'units'
  | 'data'
  | 'bases'
  | 'timezones'
  | 'colors'
  | 'formulas'
  | 'batch';

export interface HistoryEntry {
  id: string;
  timestamp: number;
  kind: ConversionToolKind;
  summary: string;
  inputDisplay: string;
  outputDisplay: string;
  meta?: string;
}

export interface FavouritePreset {
  id: string;
  label: string;
  kind: Exclude<ConversionToolKind, 'batch'>;
  createdAt: number;
  config: {
    unitCategory?: UnitCategory;
    from?: string;
    to?: string;
    fromBase?: number;
    toBase?: number;
    sourceZone?: string;
    targetZone?: string;
    sampleInput?: string;
    formulaId?: string;
    precision?: number;
    roundingMode?: RoundingMode;
  };
}

const KEYS = {
  history: 'prismconvert.history.v1',
  favourites: 'prismconvert.favourites.v1',
  formulas: 'prismconvert.formulas.v1',
};

const DEFAULT_FAVOURITES: FavouritePreset[] = [
  {
    id: 'fav-km-mi',
    label: 'Kilometers → Miles',
    kind: 'units',
    createdAt: 1700000000000,
    config: { unitCategory: 'length', from: 'km', to: 'mi', sampleInput: '10' },
  },
  {
    id: 'fav-gib-gb',
    label: 'GiB (Binary) → GB (SI)',
    kind: 'data',
    createdAt: 1700000000001,
    config: { from: 'GiB', to: 'GB', sampleInput: '1' },
  },
  {
    id: 'fav-hex-dec',
    label: 'Hex (16) → Decimal (10)',
    kind: 'bases',
    createdAt: 1700000000002,
    config: { fromBase: 16, toBase: 10, sampleInput: '0xFF' },
  },
  {
    id: 'fav-utc-ist',
    label: 'UTC → Mumbai (IST)',
    kind: 'timezones',
    createdAt: 1700000000003,
    config: { sourceZone: 'UTC', targetZone: 'Asia/Kolkata' },
  },
];

function safeRead<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWrite(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors in restricted environments
  }
}

export function loadHistory(): HistoryEntry[] {
  return safeRead<HistoryEntry[]>(KEYS.history, []);
}

export function saveHistory(entries: HistoryEntry[]): void {
  safeWrite(KEYS.history, entries.slice(0, 100));
}

export function loadFavourites(): FavouritePreset[] {
  return safeRead<FavouritePreset[]>(KEYS.favourites, DEFAULT_FAVOURITES);
}

export function saveFavourites(favs: FavouritePreset[]): void {
  safeWrite(KEYS.favourites, favs);
}

export function loadCustomFormulas(): CustomFormula[] {
  return safeRead<CustomFormula[]>(KEYS.formulas, STARTER_FORMULAS);
}

export function saveCustomFormulas(formulas: CustomFormula[]): void {
  safeWrite(KEYS.formulas, formulas);
}
