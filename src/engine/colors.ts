import type { ColorConversionOutput, EngineResult } from './types';

interface Rgba {
  r: number; // 0..255
  g: number; // 0..255
  b: number; // 0..255
  a: number; // 0..1
}

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

function roundTo(v: number, decimals: number): number {
  const f = Math.pow(10, decimals);
  const res = Math.round(v * f) / f;
  return Object.is(res, -0) ? 0 : res;
}

function srgbToLinear(c: number): number {
  const v = c / 255;
  return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
}

function linearToSrgb(v: number): number {
  const clamped = clamp(v, 0, 1);
  const s = clamped <= 0.0031308 ? 12.92 * clamped : 1.055 * Math.pow(clamped, 1 / 2.4) - 0.055;
  return Math.round(clamp(s * 255, 0, 255));
}

function rgbToOklch(r: number, g: number, b: number): { l: number; c: number; h: number } {
  const lr = srgbToLinear(r);
  const lg = srgbToLinear(g);
  const lb = srgbToLinear(b);

  const l_ = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
  const m_ = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
  const s_ = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);

  const L = 0.2104542553 * l_ + 0.793617785 * m_ - 0.0040720468 * s_;
  const a = 1.9779984951 * l_ - 2.428592205 * m_ + 0.4505937099 * s_;
  const bVal = 0.0259040371 * l_ + 0.7827717662 * m_ - 0.808675766 * s_;

  const C = Math.sqrt(a * a + bVal * bVal);
  let H = (Math.atan2(bVal, a) * 180) / Math.PI;
  if (H < 0) H += 360;

  return {
    l: roundTo(clamp(L, 0, 1), 4),
    c: roundTo(C, 4),
    h: C < 0.0001 ? 0 : roundTo(H, 2),
  };
}

function oklchToRgb(L: number, C: number, H: number): { r: number; g: number; b: number } {
  const hRad = (H * Math.PI) / 180;
  const a = C * Math.cos(hRad);
  const bVal = C * Math.sin(hRad);

  const l_ = L + 0.3963377774 * a + 0.2158037573 * bVal;
  const m_ = L - 0.1055613458 * a - 0.0638541728 * bVal;
  const s_ = L - 0.0894841775 * a - 1.291485548 * bVal;

  const l = l_ * l_ * l_;
  const m = m_ * m_ * m_;
  const s = s_ * s_ * s_;

  const lr = +4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s;
  const lg = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s;
  const lb = -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s;

  return {
    r: linearToSrgb(lr),
    g: linearToSrgb(lg),
    b: linearToSrgb(lb),
  };
}

function rgbToHsl(r: number, g: number, b: number): { h: number; s: number; l: number } {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  const l = (max + min) / 2;

  let h = 0;
  let s = 0;
  if (d !== 0) {
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === rn) h = ((gn - bn) / d + (gn < bn ? 6 : 0)) * 60;
    else if (max === gn) h = ((bn - rn) / d + 2) * 60;
    else h = ((rn - gn) / d + 4) * 60;
  }
  return {
    h: roundTo(h, 1),
    s: roundTo(s * 100, 1),
    l: roundTo(l * 100, 1),
  };
}

function hslToRgb(h: number, sPct: number, lPct: number): { r: number; g: number; b: number } {
  const s = sPct / 100;
  const l = lPct / 100;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const hNorm = ((h % 360) + 360) % 360;
  const x = c * (1 - Math.abs(((hNorm / 60) % 2) - 1));
  const m = l - c / 2;
  let r1 = 0, g1 = 0, b1 = 0;
  if (hNorm < 60) [r1, g1, b1] = [c, x, 0];
  else if (hNorm < 120) [r1, g1, b1] = [x, c, 0];
  else if (hNorm < 180) [r1, g1, b1] = [0, c, x];
  else if (hNorm < 240) [r1, g1, b1] = [0, x, c];
  else if (hNorm < 300) [r1, g1, b1] = [x, 0, c];
  else [r1, g1, b1] = [c, 0, x];

  return {
    r: Math.round(clamp((r1 + m) * 255, 0, 255)),
    g: Math.round(clamp((g1 + m) * 255, 0, 255)),
    b: Math.round(clamp((b1 + m) * 255, 0, 255)),
  };
}

function rgbToHsv(r: number, g: number, b: number): { h: number; s: number; v: number } {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;

  let h = 0;
  if (d !== 0) {
    if (max === rn) h = ((gn - bn) / d + (gn < bn ? 6 : 0)) * 60;
    else if (max === gn) h = ((bn - rn) / d + 2) * 60;
    else h = ((rn - gn) / d + 4) * 60;
  }
  const s = max === 0 ? 0 : d / max;
  return {
    h: roundTo(h, 1),
    s: roundTo(s * 100, 1),
    v: roundTo(max * 100, 1),
  };
}

function hsvToRgb(h: number, sPct: number, vPct: number): { r: number; g: number; b: number } {
  const s = sPct / 100;
  const v = vPct / 100;
  const c = v * s;
  const hNorm = ((h % 360) + 360) % 360;
  const x = c * (1 - Math.abs(((hNorm / 60) % 2) - 1));
  const m = v - c;
  let r1 = 0, g1 = 0, b1 = 0;
  if (hNorm < 60) [r1, g1, b1] = [c, x, 0];
  else if (hNorm < 120) [r1, g1, b1] = [x, c, 0];
  else if (hNorm < 180) [r1, g1, b1] = [0, c, x];
  else if (hNorm < 240) [r1, g1, b1] = [0, x, c];
  else if (hNorm < 300) [r1, g1, b1] = [x, 0, c];
  else [r1, g1, b1] = [c, 0, x];

  return {
    r: Math.round(clamp((r1 + m) * 255, 0, 255)),
    g: Math.round(clamp((g1 + m) * 255, 0, 255)),
    b: Math.round(clamp((b1 + m) * 255, 0, 255)),
  };
}

function rgbToCmyk(r: number, g: number, b: number): { c: number; m: number; y: number; k: number } {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const k = 1 - Math.max(rn, gn, bn);
  if (k >= 1) return { c: 0, m: 0, y: 0, k: 100 };
  const c = (1 - rn - k) / (1 - k);
  const m = (1 - gn - k) / (1 - k);
  const y = (1 - bn - k) / (1 - k);
  return {
    c: roundTo(c * 100, 1),
    m: roundTo(m * 100, 1),
    y: roundTo(y * 100, 1),
    k: roundTo(k * 100, 1),
  };
}

function relativeLuminance(r: number, g: number, b: number): number {
  return 0.2126 * srgbToLinear(r) + 0.7152 * srgbToLinear(g) + 0.0722 * srgbToLinear(b);
}

function contrastRatio(lum1: number, lum2: number): number {
  const light = Math.max(lum1, lum2);
  const dark = Math.min(lum1, lum2);
  return roundTo((light + 0.05) / (dark + 0.05), 2);
}

function parseColorString(raw: string): EngineResult<Rgba> {
  const s = raw.trim();
  if (!s) {
    return { ok: false, error: { code: 'INVALID_COLOR', message: 'Enter a color value (HEX, RGB, HSL, HSV, CMYK, or OKLCH).' } };
  }

  // HEX: #RGB, #RGBA, #RRGGBB, #RRGGBBAA
  const hexMatch = s.match(/^#?([0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i);
  if (hexMatch) {
    const h = hexMatch[1];
    if (h.length === 3 || h.length === 4) {
      const r = parseInt(h[0] + h[0], 16);
      const g = parseInt(h[1] + h[1], 16);
      const b = parseInt(h[2] + h[2], 16);
      const a = h.length === 4 ? roundTo(parseInt(h[3] + h[3], 16) / 255, 3) : 1;
      return { ok: true, data: { r, g, b, a } };
    }
    const r = parseInt(h.slice(0, 2), 16);
    const g = parseInt(h.slice(2, 4), 16);
    const b = parseInt(h.slice(4, 6), 16);
    const a = h.length === 8 ? roundTo(parseInt(h.slice(6, 8), 16) / 255, 3) : 1;
    return { ok: true, data: { r, g, b, a } };
  }

  // RGB / RGBA
  const rgbMatch = s.match(
    /^rgba?\(\s*([+-]?\d+(?:\.\d+)?)\s*[,\s]\s*([+-]?\d+(?:\.\d+)?)\s*[,\s]\s*([+-]?\d+(?:\.\d+)?)(?:\s*[,/]\s*([+-]?\d*\.?\d+%?))?\s*\)$/i
  );
  if (rgbMatch) {
    const r = Number(rgbMatch[1]);
    const g = Number(rgbMatch[2]);
    const b = Number(rgbMatch[3]);
    let a = 1;
    if (rgbMatch[4] !== undefined) {
      a = rgbMatch[4].endsWith('%') ? Number(rgbMatch[4].slice(0, -1)) / 100 : Number(rgbMatch[4]);
    }
    if (r < 0 || r > 255 || g < 0 || g > 255 || b < 0 || b > 255 || a < 0 || a > 1) {
      return {
        ok: false,
        error: {
          code: 'BOUNDARY_VIOLATION',
          message: 'RGB channels must be within 0–255 and alpha within 0–1.',
        },
      };
    }
    return { ok: true, data: { r: Math.round(r), g: Math.round(g), b: Math.round(b), a: roundTo(a, 3) } };
  }

  // HSL / HSLA
  const hslMatch = s.match(
    /^hsla?\(\s*([+-]?\d+(?:\.\d+)?)(?:deg)?\s*[,\s]\s*([+-]?\d+(?:\.\d+)?)%\s*[,\s]\s*([+-]?\d+(?:\.\d+)?)%(?:\s*[,/]\s*([+-]?\d*\.?\d+%?))?\s*\)$/i
  );
  if (hslMatch) {
    const h = Number(hslMatch[1]);
    const sat = Number(hslMatch[2]);
    const lig = Number(hslMatch[3]);
    const a = hslMatch[4]
      ? hslMatch[4].endsWith('%')
        ? Number(hslMatch[4].slice(0, -1)) / 100
        : Number(hslMatch[4])
      : 1;
    if (sat < 0 || sat > 100 || lig < 0 || lig > 100 || a < 0 || a > 1) {
      return {
        ok: false,
        error: { code: 'BOUNDARY_VIOLATION', message: 'HSL saturation and lightness must be 0%–100% and alpha 0–1.' },
      };
    }
    const rgb = hslToRgb(h, sat, lig);
    return { ok: true, data: { ...rgb, a: roundTo(a, 3) } };
  }

  // HSV / HSB
  const hsvMatch = s.match(
    /^hs[vb]\(\s*([+-]?\d+(?:\.\d+)?)(?:deg)?\s*[,\s]\s*([+-]?\d+(?:\.\d+)?)%\s*[,\s]\s*([+-]?\d+(?:\.\d+)?)%\s*\)$/i
  );
  if (hsvMatch) {
    const h = Number(hsvMatch[1]);
    const sat = Number(hsvMatch[2]);
    const val = Number(hsvMatch[3]);
    if (sat < 0 || sat > 100 || val < 0 || val > 100) {
      return {
        ok: false,
        error: { code: 'BOUNDARY_VIOLATION', message: 'HSV saturation and value must be 0%–100%.' },
      };
    }
    const rgb = hsvToRgb(h, sat, val);
    return { ok: true, data: { ...rgb, a: 1 } };
  }

  // CMYK
  const cmykMatch = s.match(
    /^cmyk\(\s*([+-]?\d+(?:\.\d+)?)%?\s*[,\s]\s*([+-]?\d+(?:\.\d+)?)%?\s*[,\s]\s*([+-]?\d+(?:\.\d+)?)%?\s*[,\s]\s*([+-]?\d+(?:\.\d+)?)%?\s*\)$/i
  );
  if (cmykMatch) {
    const [c, m, y, k] = [1, 2, 3, 4].map((i) => Number(cmykMatch[i]));
    if ([c, m, y, k].some((v) => v < 0 || v > 100)) {
      return {
        ok: false,
        error: { code: 'BOUNDARY_VIOLATION', message: 'CMYK channels must be between 0% and 100%.' },
      };
    }
    const r = Math.round(255 * (1 - c / 100) * (1 - k / 100));
    const g = Math.round(255 * (1 - m / 100) * (1 - k / 100));
    const b = Math.round(255 * (1 - y / 100) * (1 - k / 100));
    return { ok: true, data: { r, g, b, a: 1 } };
  }

  // OKLCH
  const oklchMatch = s.match(
    /^oklch\(\s*([+-]?\d*\.?\d+%?)\s+([+-]?\d*\.?\d+)\s+([+-]?\d*\.?\d+)(?:deg)?(?:\s*\/\s*([+-]?\d*\.?\d+%?))?\s*\)$/i
  );
  if (oklchMatch) {
    const rawL = oklchMatch[1];
    const L = rawL.endsWith('%') ? Number(rawL.slice(0, -1)) / 100 : Number(rawL);
    const C = Number(oklchMatch[2]);
    const H = Number(oklchMatch[3]);
    const a = oklchMatch[4]
      ? oklchMatch[4].endsWith('%')
        ? Number(oklchMatch[4].slice(0, -1)) / 100
        : Number(oklchMatch[4])
      : 1;
    if (L < 0 || L > 1 || C < 0 || C > 0.5 || a < 0 || a > 1) {
      return {
        ok: false,
        error: { code: 'BOUNDARY_VIOLATION', message: 'OKLCH lightness must be 0–1 (or 0–100%), chroma 0–0.5, and alpha 0–1.' },
      };
    }
    const rgb = oklchToRgb(L, C, H);
    return { ok: true, data: { ...rgb, a: roundTo(a, 3) } };
  }

  return {
    ok: false,
    error: {
      code: 'INVALID_COLOR',
      message: `Unrecognized color format "${s}". Try #2563EB, rgb(37, 99, 235), hsl(221, 83%, 53%), cmyk(84%, 58%, 0%, 8%), or oklch(0.55 0.21 262).`,
    },
  };
}

export function convertColor(input: string): EngineResult<ColorConversionOutput> {
  const parsed = parseColorString(input);
  if (!parsed.ok) return parsed;

  const { r, g, b, a } = parsed.data;
  const toHex2 = (n: number) => clamp(Math.round(n), 0, 255).toString(16).padStart(2, '0').toUpperCase();
  const hex = `#${toHex2(r)}${toHex2(g)}${toHex2(b)}`;
  const hexAlpha = `${hex}${toHex2(a * 255)}`;

  const hsl = rgbToHsl(r, g, b);
  const hsv = rgbToHsv(r, g, b);
  const cmyk = rgbToCmyk(r, g, b);
  const oklch = rgbToOklch(r, g, b);

  // Composite over white and dark slate (#0F172A) for accurate contrast ratios
  const blend = (bgR: number, bgG: number, bgB: number) => ({
    r: r * a + bgR * (1 - a),
    g: g * a + bgG * (1 - a),
    b: b * a + bgB * (1 - a),
  });
  const onW = blend(255, 255, 255);
  const onD = blend(15, 23, 42);
  const lumWhite = relativeLuminance(255, 255, 255);
  const lumDark = relativeLuminance(15, 23, 42);

  const ratioWhite = contrastRatio(relativeLuminance(onW.r, onW.g, onW.b), lumWhite);
  const ratioDark = contrastRatio(relativeLuminance(onD.r, onD.g, onD.b), lumDark);

  return {
    ok: true,
    data: {
      input: input.trim(),
      hex,
      hexAlpha,
      rgb: {
        r,
        g,
        b,
        a,
        css: a < 1 ? `rgba(${r}, ${g}, ${b}, ${a})` : `rgb(${r}, ${g}, ${b})`,
      },
      hsl: {
        ...hsl,
        a,
        css: a < 1 ? `hsla(${hsl.h}, ${hsl.s}%, ${hsl.l}%, ${a})` : `hsl(${hsl.h}, ${hsl.s}%, ${hsl.l}%)`,
      },
      hsv: {
        ...hsv,
        css: `hsv(${hsv.h}, ${hsv.s}%, ${hsv.v}%)`,
      },
      cmyk: {
        ...cmyk,
        css: `cmyk(${cmyk.c}%, ${cmyk.m}%, ${cmyk.y}%, ${cmyk.k}%)`,
      },
      oklch: {
        ...oklch,
        a,
        css:
          a < 1
            ? `oklch(${oklch.l} ${oklch.c} ${oklch.h} / ${a})`
            : `oklch(${oklch.l} ${oklch.c} ${oklch.h})`,
      },
      contrast: {
        onWhite: ratioWhite,
        onDark: ratioDark,
        aaOnWhite: ratioWhite >= 4.5,
        aaaOnWhite: ratioWhite >= 7,
        aaOnDark: ratioDark >= 4.5,
        aaaOnDark: ratioDark >= 7,
      },
    },
  };
}
