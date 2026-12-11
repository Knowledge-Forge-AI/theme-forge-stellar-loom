/**
 * Solid color mixing for derived theme colors.
 *
 * Feature themes derive a few colors (an editor's active line, selection and
 * match highlights) by mixing a foreground color into a background. The
 * result is a solid `#rrggbb` color rather than a translucent one, so its
 * contrast against text can be checked exactly.
 */
import { parseHexColor, type Rgb } from "./color.js";

function parseStrict(color: string, label: string): Rgb {
  const rgb = parseHexColor(color, "strict");
  if (rgb === null) throw new TypeError(`Invalid color for ${label}: expected #rgb or #rrggbb, received ${JSON.stringify(color)}`);
  return rgb;
}

function hex2(n: number): string {
  return n.toString(16).padStart(2, "0");
}

/** Normalizes any color the strict parser accepts to lowercase `#rrggbb`. */
export function normalizeHex(color: string, label = "color"): string {
  const [r, g, b] = parseStrict(color, label);
  return `#${hex2(r)}${hex2(g)}${hex2(b)}`;
}

/**
 * Mixes `foreground` into `background` in sRGB: `weight` 0 gives the
 * background, 1 gives the foreground. Channels are rounded half up.
 */
export function mixHexColors(foreground: string, background: string, weight: number): string {
  if (typeof weight !== "number" || !Number.isFinite(weight) || weight < 0 || weight > 1) {
    throw new RangeError(`Mix weight must be a number from 0 to 1, received ${String(weight)}`);
  }
  const fg = parseStrict(foreground, "mix foreground");
  const bg = parseStrict(background, "mix background");
  const channel = (i: 0 | 1 | 2) => Math.round(fg[i] * weight + bg[i] * (1 - weight));
  return `#${hex2(channel(0))}${hex2(channel(1))}${hex2(channel(2))}`;
}
