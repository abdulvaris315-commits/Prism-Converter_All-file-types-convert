import type { EngineResult, TimezoneConversionOutput } from './types';

export interface TimezoneOption {
  id: string;
  label: string;
  region: string;
}

export const COMMON_TIMEZONES: TimezoneOption[] = [
  { id: 'UTC', label: 'UTC (Coordinated Universal Time)', region: 'Global' },
  { id: 'America/New_York', label: 'New York (EST / EDT)', region: 'Americas' },
  { id: 'America/Chicago', label: 'Chicago (CST / CDT)', region: 'Americas' },
  { id: 'America/Denver', label: 'Denver (MST / MDT)', region: 'Americas' },
  { id: 'America/Los_Angeles', label: 'Los Angeles (PST / PDT)', region: 'Americas' },
  { id: 'America/Toronto', label: 'Toronto (EST / EDT)', region: 'Americas' },
  { id: 'America/Sao_Paulo', label: 'São Paulo (BRT)', region: 'Americas' },
  { id: 'Europe/London', label: 'London (GMT / BST)', region: 'Europe' },
  { id: 'Europe/Paris', label: 'Paris (CET / CEST)', region: 'Europe' },
  { id: 'Europe/Berlin', label: 'Berlin (CET / CEST)', region: 'Europe' },
  { id: 'Europe/Zurich', label: 'Zurich (CET / CEST)', region: 'Europe' },
  { id: 'Europe/Istanbul', label: 'Istanbul (TRT)', region: 'Europe' },
  { id: 'Asia/Dubai', label: 'Dubai (GST)', region: 'Asia' },
  { id: 'Asia/Kolkata', label: 'Mumbai / Delhi (IST)', region: 'Asia' },
  { id: 'Asia/Singapore', label: 'Singapore (SGT)', region: 'Asia' },
  { id: 'Asia/Shanghai', label: 'Shanghai (CST)', region: 'Asia' },
  { id: 'Asia/Tokyo', label: 'Tokyo (JST)', region: 'Asia' },
  { id: 'Asia/Seoul', label: 'Seoul (KST)', region: 'Asia' },
  { id: 'Australia/Sydney', label: 'Sydney (AEST / AEDT)', region: 'Pacific' },
  { id: 'Pacific/Auckland', label: 'Auckland (NZST / NZDT)', region: 'Pacific' },
];

export function isValidTimezone(zone: string): boolean {
  try {
    Intl.DateTimeFormat('en-US', { timeZone: zone });
    return true;
  } catch {
    return false;
  }
}

interface WallClockParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

function getZoneParts(date: Date, timeZone: string): WallClockParts {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });
  const parts = formatter.formatToParts(date);
  const pick = (type: string) => Number(parts.find((p) => p.type === type)?.value || '0');
  const rawHour = pick('hour');
  return {
    year: pick('year'),
    month: pick('month'),
    day: pick('day'),
    hour: rawHour === 24 ? 0 : rawHour,
    minute: pick('minute'),
    second: pick('second'),
  };
}

/**
 * Returns timezone offset in minutes relative to UTC (e.g., +330 for IST, -240 for EDT).
 */
export function getOffsetMinutes(date: Date, timeZone: string): number {
  const zp = getZoneParts(date, timeZone);
  const asUtcMs = Date.UTC(zp.year, zp.month - 1, zp.day, zp.hour, zp.minute, zp.second);
  const cleanUtcMs = Math.floor(date.getTime() / 1000) * 1000;
  return Math.round((asUtcMs - cleanUtcMs) / 60000);
}

export function formatOffset(offsetMinutes: number): string {
  if (offsetMinutes === 0) return 'UTC+00:00';
  const sign = offsetMinutes > 0 ? '+' : '-';
  const abs = Math.abs(offsetMinutes);
  const hrs = String(Math.floor(abs / 60)).padStart(2, '0');
  const mins = String(abs % 60).padStart(2, '0');
  return `UTC${sign}${hrs}:${mins}`;
}

function formatIsoOffset(offsetMinutes: number): string {
  if (offsetMinutes === 0) return 'Z';
  const sign = offsetMinutes > 0 ? '+' : '-';
  const abs = Math.abs(offsetMinutes);
  const hrs = String(Math.floor(abs / 60)).padStart(2, '0');
  const mins = String(abs % 60).padStart(2, '0');
  return `${sign}${hrs}:${mins}`;
}

function isValidCalendarDate(year: number, month: number, day: number): boolean {
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const check = new Date(Date.UTC(year, month - 1, day));
  return (
    check.getUTCFullYear() === year &&
    check.getUTCMonth() === month - 1 &&
    check.getUTCDate() === day
  );
}

/**
 * Resolves a wall-clock date/time in a specific source IANA timezone to the exact UTC Date,
 * iteratively converging to accurately handle Daylight Saving Time offsets.
 */
function resolveWallClockToUtc(parts: WallClockParts, sourceZone: string): Date {
  const naiveUtcMs = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second
  );
  // Two-pass fixed-point iteration resolves DST transitions cleanly
  let candidate = new Date(naiveUtcMs);
  for (let i = 0; i < 3; i++) {
    const offsetMin = getOffsetMinutes(candidate, sourceZone);
    candidate = new Date(naiveUtcMs - offsetMin * 60000);
  }
  return candidate;
}

export function convertTimezone(
  dateTimeInput: string,
  sourceZone: string,
  targetZone: string
): EngineResult<TimezoneConversionOutput> {
  if (!isValidTimezone(sourceZone)) {
    return {
      ok: false,
      error: {
        code: 'INVALID_TIMEZONE',
        message: `"${sourceZone}" is not a valid IANA time zone.`,
        field: 'sourceZone',
      },
    };
  }
  if (!isValidTimezone(targetZone)) {
    return {
      ok: false,
      error: {
        code: 'INVALID_TIMEZONE',
        message: `"${targetZone}" is not a valid IANA time zone.`,
        field: 'targetZone',
      },
    };
  }

  const trimmed = dateTimeInput.trim();
  if (!trimmed) {
    return {
      ok: false,
      error: {
        code: 'INVALID_DATE',
        message: 'Enter a date/time (YYYY-MM-DD HH:mm) or Unix epoch timestamp.',
        field: 'dateTime',
      },
    };
  }

  let utcDate: Date;

  // Support Unix epoch (seconds: 10 digits, ms: 13 digits)
  if (/^-?\d{9,14}$/.test(trimmed)) {
    const num = Number(trimmed);
    const ms = Math.abs(num) >= 1e11 ? num : num * 1000;
    utcDate = new Date(ms);
  } else {
    // Match YYYY-MM-DD[T| ]HH:mm[:ss]
    const wallMatch = trimmed.match(
      /^(\d{4})-(\d{2})-(\d{2})(?:[T\s](\d{2}):(\d{2})(?::(\d{2}))?)?(Z|[+-]\d{2}:?\d{2})?$/i
    );

    if (!wallMatch) {
      return {
        ok: false,
        error: {
          code: 'INVALID_DATE',
          message: `Invalid date format "${trimmed}". Use YYYY-MM-DD HH:mm (e.g. 2026-07-15 14:30) or Unix timestamp.`,
          field: 'dateTime',
        },
      };
    }

    const year = Number(wallMatch[1]);
    const month = Number(wallMatch[2]);
    const day = Number(wallMatch[3]);
    const hour = wallMatch[4] !== undefined ? Number(wallMatch[4]) : 0;
    const minute = wallMatch[5] !== undefined ? Number(wallMatch[5]) : 0;
    const second = wallMatch[6] !== undefined ? Number(wallMatch[6]) : 0;
    const explicitOffset = wallMatch[7];

    if (!isValidCalendarDate(year, month, day)) {
      return {
        ok: false,
        error: {
          code: 'INVALID_DATE',
          message: `Calendar date ${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')} does not exist.`,
          field: 'dateTime',
        },
      };
    }

    if (hour > 23 || minute > 59 || second > 59) {
      return {
        ok: false,
        error: {
          code: 'BOUNDARY_VIOLATION',
          message: 'Time must be between 00:00:00 and 23:59:59.',
          field: 'dateTime',
        },
      };
    }

    if (explicitOffset) {
      utcDate = new Date(trimmed);
    } else {
      utcDate = resolveWallClockToUtc({ year, month, day, hour, minute, second }, sourceZone);
    }
  }

  if (Number.isNaN(utcDate.getTime())) {
    return {
      ok: false,
      error: {
        code: 'INVALID_DATE',
        message: 'Date could not be resolved to a valid instant.',
        field: 'dateTime',
      },
    };
  }

  const srcParts = getZoneParts(utcDate, sourceZone);
  const tgtParts = getZoneParts(utcDate, targetZone);
  const srcOffsetMin = getOffsetMinutes(utcDate, sourceZone);
  const tgtOffsetMin = getOffsetMinutes(utcDate, targetZone);

  const srcDayEpoch = Date.UTC(srcParts.year, srcParts.month - 1, srcParts.day);
  const tgtDayEpoch = Date.UTC(tgtParts.year, tgtParts.month - 1, tgtParts.day);
  const dayShift = Math.round((tgtDayEpoch - srcDayEpoch) / 86400000);
  const dayShiftLabel =
    dayShift === 0 ? 'Same day' : dayShift > 0 ? `+${dayShift} day` : `${dayShift} day`;

  const pad = (n: number) => String(n).padStart(2, '0');
  const targetDate = `${tgtParts.year}-${pad(tgtParts.month)}-${pad(tgtParts.day)}`;
  const targetTime = `${pad(tgtParts.hour)}:${pad(tgtParts.minute)}:${pad(tgtParts.second)}`;
  const targetIso = `${targetDate}T${targetTime}${formatIsoOffset(tgtOffsetMin)}`;

  const targetFormatted = new Intl.DateTimeFormat('en-US', {
    timeZone: targetZone,
    weekday: 'short',
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
    timeZoneName: 'short',
  }).format(utcDate);

  return {
    ok: true,
    data: {
      input: trimmed,
      sourceZone,
      targetZone,
      isoUtc: utcDate.toISOString(),
      targetIso,
      targetFormatted,
      targetDate,
      targetTime,
      sourceOffset: formatOffset(srcOffsetMin),
      targetOffset: formatOffset(tgtOffsetMin),
      unixSeconds: Math.floor(utcDate.getTime() / 1000),
      unixMilliseconds: utcDate.getTime(),
      dayShift,
      dayShiftLabel,
    },
  };
}
