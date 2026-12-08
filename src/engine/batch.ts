import type { BatchConversionOutput, BatchRowResult, EngineResult } from './types';

/**
 * RFC-4180 compliant CSV parser supporting quoted fields, embedded commas, and escaped quotes ("").
 */
export function parseCsv(csvText: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < csvText.length; i++) {
    const ch = csvText[i];
    const next = csvText[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        row.push(field.trim());
        field = '';
      } else if (ch === '\r' && next === '\n') {
        row.push(field.trim());
        rows.push(row);
        row = [];
        field = '';
        i++;
      } else if (ch === '\n' || ch === '\r') {
        row.push(field.trim());
        rows.push(row);
        row = [];
        field = '';
      } else {
        field += ch;
      }
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field.trim());
    rows.push(row);
  }

  return rows.filter((r) => r.some((cell) => cell.length > 0));
}

function escapeCsvCell(val: string): string {
  if (/[",\r\n]/.test(val)) {
    return `"${val.replace(/"/g, '""')}"`;
  }
  return val;
}

export function serializeCsv(rows: string[][]): string {
  return rows.map((row) => row.map(escapeCsvCell).join(',')).join('\n') + '\n';
}

export function convertBatch(
  inputs: string[],
  runner: (raw: string) => EngineResult<string>
): BatchConversionOutput {
  const rows: BatchRowResult[] = [];
  let succeeded = 0;
  let failed = 0;

  inputs.forEach((rawInput, idx) => {
    const res = runner(rawInput);
    if (res.ok) {
      succeeded++;
      rows.push({
        rowIndex: idx + 1,
        rawInput,
        ok: true,
        output: res.data,
      });
    } else {
      failed++;
      rows.push({
        rowIndex: idx + 1,
        rawInput,
        ok: false,
        error: res.error.message,
      });
    }
  });

  return {
    total: rows.length,
    succeeded,
    failed,
    rows,
  };
}

export interface CsvBatchResult {
  headers: string[];
  outputCsv: string;
  batch: BatchConversionOutput;
}

export function convertCsv(
  csvText: string,
  options: {
    columnIndex: number;
    hasHeader: boolean;
    outputColumnName: string;
    runner: (raw: string) => EngineResult<string>;
  }
): CsvBatchResult {
  const parsed = parseCsv(csvText);
  if (parsed.length === 0) {
    return {
      headers: [],
      outputCsv: '',
      batch: { total: 0, succeeded: 0, failed: 0, rows: [] },
    };
  }

  const headers = options.hasHeader
    ? parsed[0]
    : parsed[0].map((_, idx) => `Column ${idx + 1}`);
  const dataRows = options.hasHeader ? parsed.slice(1) : parsed;

  const results: BatchRowResult[] = [];
  let succeeded = 0;
  let failed = 0;

  const outRows: string[][] = [
    [...headers, options.outputColumnName, 'conversion_status', 'conversion_error'],
  ];

  dataRows.forEach((row, idx) => {
    const rawVal = row[options.columnIndex] ?? '';
    const res = options.runner(rawVal);
    if (res.ok) {
      succeeded++;
      results.push({
        rowIndex: idx + 1,
        rawInput: rawVal,
        ok: true,
        output: res.data,
        originalRow: row,
      });
      outRows.push([...row, res.data, 'ok', '']);
    } else {
      failed++;
      results.push({
        rowIndex: idx + 1,
        rawInput: rawVal,
        ok: false,
        error: res.error.message,
        originalRow: row,
      });
      outRows.push([...row, '', 'error', res.error.message]);
    }
  });

  return {
    headers,
    outputCsv: serializeCsv(outRows),
    batch: {
      total: results.length,
      succeeded,
      failed,
      rows: results,
    },
  };
}
