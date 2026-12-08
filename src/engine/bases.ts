import type { BaseConversionOutput, EngineResult } from './types';

const DIGITS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';

function digitValue(ch: string): number {
  return DIGITS.indexOf(ch.toUpperCase());
}

function stripBasePrefix(raw: string, base: number): string {
  const lower = raw.toLowerCase();
  if (base === 2 && lower.startsWith('0b')) return raw.slice(2);
  if (base === 8 && lower.startsWith('0o')) return raw.slice(2);
  if (base === 16 && lower.startsWith('0x')) return raw.slice(2);
  return raw;
}

function bigIntToRadix(n: bigint, radix: number): string {
  if (n === 0n) return '0';
  const bigRadix = BigInt(radix);
  let cur = n < 0n ? -n : n;
  let out = '';
  while (cur > 0n) {
    const rem = Number(cur % bigRadix);
    out = DIGITS[rem] + out;
    cur = cur / bigRadix;
  }
  return out;
}

function parseIntPartBigInt(intStr: string, fromBase: number): bigint {
  const bigBase = BigInt(fromBase);
  let acc = 0n;
  for (let i = 0; i < intStr.length; i++) {
    acc = acc * bigBase + BigInt(digitValue(intStr[i]));
  }
  return acc;
}

/**
 * Exact rational fractional radix conversion:
 * Represents fractional string F in base B as rational num / den where den = B^len,
 * then extracts digits in targetBase via repeated multiplication by targetBase using BigInt.
 */
function convertFractionExact(
  fracStr: string,
  fromBase: number,
  toBase: number,
  maxDigits: number
): string {
  if (!fracStr) return '';
  const bFrom = BigInt(fromBase);
  const bTo = BigInt(toBase);

  let num = 0n;
  let den = 1n;
  for (let i = 0; i < fracStr.length; i++) {
    num = num * bFrom + BigInt(digitValue(fracStr[i]));
    den = den * bFrom;
  }
  if (num === 0n) return '';

  let result = '';
  for (let i = 0; i < maxDigits && num > 0n; i++) {
    num *= bTo;
    const digit = Number(num / den);
    num = num % den;
    result += DIGITS[digit];
  }
  return result.replace(/0+$/, '');
}

function toTwosComplement(n: bigint, bits: number): string | undefined {
  const minSigned = -(1n << BigInt(bits - 1));
  const maxUnsigned = (1n << BigInt(bits)) - 1n;
  if (n < minSigned || n > maxUnsigned) return undefined;
  const mask = (1n << BigInt(bits)) - 1n;
  const masked = n & mask;
  const hexWidth = bits / 4;
  return `0x${bigIntToRadix(masked, 16).padStart(hexWidth, '0')}`;
}

export function convertBase(
  inputRaw: string,
  fromBase: number,
  toBase: number,
  fractionalDigits = 12
): EngineResult<BaseConversionOutput> {
  if (!Number.isInteger(fromBase) || fromBase < 2 || fromBase > 36) {
    return {
      ok: false,
      error: {
        code: 'INVALID_RADIX',
        message: `Source base must be an integer between 2 and 36 (received ${fromBase}).`,
        field: 'fromBase',
      },
    };
  }

  if (!Number.isInteger(toBase) || toBase < 2 || toBase > 36) {
    return {
      ok: false,
      error: {
        code: 'INVALID_RADIX',
        message: `Target base must be an integer between 2 and 36 (received ${toBase}).`,
        field: 'toBase',
      },
    };
  }

  const trimmed = inputRaw.trim();
  if (!trimmed) {
    return {
      ok: false,
      error: {
        code: 'INVALID_INPUT',
        message: 'Enter a number to convert.',
        field: 'value',
      },
    };
  }

  const isNegative = trimmed.startsWith('-');
  const unsignedRaw = trimmed.replace(/^[+-]/, '').replace(/[_\s]/g, '');
  const stripped = stripBasePrefix(unsignedRaw, fromBase);

  if (!stripped || stripped === '.') {
    return {
      ok: false,
      error: {
        code: 'INVALID_INPUT',
        message: `"${trimmed}" has no digits after the sign or prefix.`,
        field: 'value',
      },
    };
  }

  const parts = stripped.split('.');
  if (parts.length > 2) {
    return {
      ok: false,
      error: {
        code: 'INVALID_INPUT',
        message: 'Only one radix point (.) is allowed.',
        field: 'value',
      },
    };
  }

  const [intPartRaw, fracPartRaw = ''] = parts;
  const checkStr = intPartRaw + fracPartRaw;
  for (let i = 0; i < checkStr.length; i++) {
    const dv = digitValue(checkStr[i]);
    if (dv === -1 || dv >= fromBase) {
      return {
        ok: false,
        error: {
          code: 'INVALID_INPUT',
          message: `Character "${checkStr[i]}" is not valid in base ${fromBase}. Allowed digits: 0–${DIGITS[fromBase - 1]}.`,
          field: 'value',
        },
      };
    }
  }

  const intBig = intPartRaw ? parseIntPartBigInt(intPartRaw, fromBase) : 0n;
  const maxFrac = Math.max(0, Math.min(32, fractionalDigits));

  const formatForBase = (targetRadix: number): string => {
    const intOut = bigIntToRadix(intBig, targetRadix);
    const fracOut = convertFractionExact(fracPartRaw, fromBase, targetRadix, maxFrac);
    const isZero = intBig === 0n && !fracOut;
    const sign = isNegative && !isZero ? '-' : '';
    return fracOut ? `${sign}${intOut}.${fracOut}` : `${sign}${intOut}`;
  };

  const result = formatForBase(toBase);
  const signedBig = isNegative ? -intBig : intBig;
  const hasFraction = fracPartRaw.replace(/0/g, '').length > 0;

  return {
    ok: true,
    data: {
      input: trimmed,
      fromBase,
      toBase,
      result,
      isNegative: isNegative && !(intBig === 0n && !hasFraction),
      hasFraction,
      representations: {
        binary: formatForBase(2),
        octal: formatForBase(8),
        decimal: formatForBase(10),
        hex: formatForBase(16),
      },
      bitWidths: !hasFraction
        ? {
            bits8: toTwosComplement(signedBig, 8),
            bits16: toTwosComplement(signedBig, 16),
            bits32: toTwosComplement(signedBig, 32),
            bits64: toTwosComplement(signedBig, 64),
          }
        : undefined,
    },
  };
}
