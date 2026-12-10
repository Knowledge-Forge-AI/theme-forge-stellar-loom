/**
 * Color math shared by Stellar Loom and Solar Sail.
 *
 * Both engines compute WCAG relative luminance and contrast, but they parse
 * colors differently. Each engine's behavior is a named policy, so an engine
 * can switch to this module without changing its output (spec D2).
 */

export type Rgb = [number, number, number];

/**
 * How to parse a hex color.
 *
 * - `strict` (Solar Sail): trims, accepts 3- or 6-digit hex with or without
 *   `#`, and returns `null` for anything else.
 * - `legacy-slices` (Stellar Loom): strips one leading `#` and reads three
 *   two-character slices with `parseInt`. It never fails: partial input
 *   reads partially (`"#1g2h3i"` gives `[1, 2, 3]`) and missing digits give
 *   `NaN` components.
 */
export type HexParsePolicy = "strict" | "legacy-slices";

export function parseHexColor(hex: string, policy: "strict"): Rgb | null;
export function parseHexColor(hex: string, policy: "legacy-slices"): Rgb;
export function parseHexColor(hex: string, policy: HexParsePolicy): Rgb | null {
  if (policy === "legacy-slices") {
    const clean = hex.startsWith("#") ? hex.slice(1) : hex;
    return [
      parseInt(clean.substring(0, 2), 16),
      parseInt(clean.substring(2, 4), 16),
      parseInt(clean.substring(4, 6), 16),
    ];
  }
  const trimmed = hex.trim();
  const match6 = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(trimmed);
  if (match6) {
    return [parseInt(match6[1]!, 16), parseInt(match6[2]!, 16), parseInt(match6[3]!, 16)];
  }
  const match3 = /^#?([a-f\d])([a-f\d])([a-f\d])$/i.exec(trimmed);
  if (match3) {
    return [
      parseInt(match3[1]! + match3[1]!, 16),
      parseInt(match3[2]! + match3[2]!, 16),
      parseInt(match3[3]! + match3[3]!, 16),
    ];
  }
  return null;
}

/**
 * The sRGB linearization threshold. WCAG 2.2 and IEC 61966-2-1 use 0.04045
 * (Stellar Loom); WCAG 2.0 printed 0.03928 (Solar Sail). For 8-bit channel
 * values both give identical results, because no c/255 lies between them.
 * They can differ only for fractional channel values.
 */
export type LinearizationThreshold = 0.04045 | 0.03928;

/** WCAG relative luminance of 0–255 channel values. */
export function relativeLuminance([r, g, b]: Rgb, threshold: LinearizationThreshold = 0.04045): number {
  const linearize = (c: number): number => {
    const s = c / 255;
    return s <= threshold ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * linearize(r) + 0.7152 * linearize(g) + 0.0722 * linearize(b);
}

/**
 * Linear-time equivalent of `/^<name>a?\(.*[/,].*\)$/i` on an already
 * lower-cased string: the parenthesized body must be free of line
 * terminators and contain a comma or slash.
 */
function isSeparatedColorFunction(s: string, name: "rgb" | "hsl"): boolean {
  const open = s.startsWith(`${name}a(`) ? name.length + 2 : s.startsWith(`${name}(`) ? name.length + 1 : -1;
  if (open < 0 || s.length < open + 1 || !s.endsWith(")")) return false;
  const inner = s.slice(open, -1);
  return !/[\n\r\u2028\u2029]/.test(inner) && (inner.includes(",") || inner.includes("/"));
}

/** Whether a CSS color string carries an explicit alpha channel (Solar Sail's rule). */
export function hasAlphaChannel(color: string): boolean {
  const s = color.trim().toLowerCase();
  if (/^#(?:[0-9a-f]{4}|[0-9a-f]{8})$/i.test(s)) return true;
  for (const name of ["rgb", "hsl"] as const) {
    if (isSeparatedColorFunction(s, name)) {
      const inside = s.slice(s.indexOf("(") + 1, -1).trim();
      if (inside.includes(",")) return inside.split(",").length === 4;
      if (inside.includes("/")) return true;
    }
  }
  if (/^oklch\(.*\)$/i.test(s)) {
    const inside = s.slice(s.indexOf("(") + 1, -1).trim();
    if (inside.includes("/")) return true;
  }
  return false;
}

/** WCAG contrast ratio from two relative luminances. */
export function contrastFromLuminance(l1: number, l2: number): number {
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

/**
 * Contrast ratio between two hex colors.
 *
 * - `strict` (Solar Sail): `null` if either color has an alpha channel or
 *   doesn't parse; uses the 0.03928 threshold.
 * - `legacy-slices` (Stellar Loom): never `null`; malformed input yields
 *   whatever the slice parse gives, possibly `NaN`; uses 0.04045.
 */
export function contrastRatio(a: string, b: string, policy: "strict"): number | null;
export function contrastRatio(a: string, b: string, policy: "legacy-slices"): number;
export function contrastRatio(a: string, b: string, policy: HexParsePolicy): number | null {
  if (policy === "legacy-slices") {
    return contrastFromLuminance(
      relativeLuminance(parseHexColor(a, "legacy-slices"), 0.04045),
      relativeLuminance(parseHexColor(b, "legacy-slices"), 0.04045),
    );
  }
  if (hasAlphaChannel(a) || hasAlphaChannel(b)) return null;
  const rgbA = parseHexColor(a, "strict");
  const rgbB = parseHexColor(b, "strict");
  if (!rgbA || !rgbB) return null;
  return contrastFromLuminance(relativeLuminance(rgbA, 0.03928), relativeLuminance(rgbB, 0.03928));
}
