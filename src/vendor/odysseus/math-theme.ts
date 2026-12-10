/**
 * Math typesetting theme: tokens and CSS for MathML rendered by Temml.
 *
 * Temml renders TeX to MathML Core at build time, and its stylesheet
 * (`Temml-Local.css`, which uses the reader's installed math fonts) handles
 * layout. Color comes from ordinary CSS, so this theme only sets colors and
 * display spacing; it has no renderer-specific overrides.
 *
 * Each engine's adapter fills the input from its own model: body text,
 * muted text and the accent, the same colors its prose uses.
 */
import { normalizeHex } from "./color-mix.js";
import { assertSafeValue, customPropertyBlock, toKebabCase } from "./css-custom-properties.js";

export interface MathModeInput {
  /** Math color: the body text color. */
  text: string;
  /** Equation numbers. */
  muted: string;
  /** Links inside math (`\href`). */
  accent: string;
}

export interface MathThemeInput {
  light: MathModeInput;
  dark: MathModeInput;
  /** Space above and below display math, as a CSS length. Default `1em`. */
  displayMarginBlock?: string | undefined;
}

export interface MathModeTokens {
  color: string;
  tagColor: string;
  linkColor: string;
}

export interface MathThemeTokens {
  light: MathModeTokens;
  dark: MathModeTokens;
  displayMarginBlock: string;
}

const CSS_LENGTH = /^(?:0|\d+(?:\.\d+)?(?:px|em|rem|ex|ch|lh|rlh|pt|vh|vw)|var\(--[a-z0-9-]+\))$/;
const MODE_INPUT_KEYS = new Set(["text", "muted", "accent"]);

function deriveMode(input: MathModeInput, mode: "light" | "dark"): MathModeTokens {
  if (!input || typeof input !== "object") throw new TypeError(`Math input for ${mode} must be an object`);
  for (const key of Object.keys(input)) if (!MODE_INPUT_KEYS.has(key)) throw new TypeError(`Unknown math input ${mode}.${key}`);
  return {
    color: normalizeHex(input.text, `${mode}.text`),
    tagColor: normalizeHex(input.muted, `${mode}.muted`),
    linkColor: normalizeHex(input.accent, `${mode}.accent`),
  };
}

export function deriveMathTheme(input: MathThemeInput): MathThemeTokens {
  if (!input || typeof input !== "object") throw new TypeError("Math theme input must be an object");
  for (const key of Object.keys(input)) {
    if (key !== "light" && key !== "dark" && key !== "displayMarginBlock") throw new TypeError(`Unknown math input ${key}`);
  }
  const displayMarginBlock = input.displayMarginBlock ?? "1em";
  if (typeof displayMarginBlock !== "string" || !CSS_LENGTH.test(displayMarginBlock)) {
    throw new TypeError(`Math displayMarginBlock must be a CSS length or var(), received ${JSON.stringify(displayMarginBlock)}`);
  }
  assertSafeValue(displayMarginBlock, "displayMarginBlock");
  return { light: deriveMode(input.light, "light"), dark: deriveMode(input.dark, "dark"), displayMarginBlock };
}

export const MATH_CSS_PREFIX = "--tfos-math-";

const mathVar = (key: string) => `${MATH_CSS_PREFIX}${toKebabCase(key)}`;

function modeEntries(tokens: MathModeTokens): Array<[string, string]> {
  return [
    [mathVar("color"), tokens.color],
    [mathVar("tagColor"), tokens.tagColor],
    [mathVar("linkColor"), tokens.linkColor],
  ];
}

/**
 * The math theme for both modes: custom properties under the target's light
 * and dark selectors, then the rules that use them. Load it after Temml's
 * stylesheet.
 */
export function mathThemeCss(tokens: MathThemeTokens, selectors: { light: string; dark: string }): string {
  const rules = [
    `math {\n  color: var(${mathVar("color")});\n}\n`,
    `math.tml-display {\n  margin-block: var(${mathVar("displayMarginBlock")});\n  max-width: 100%;\n  overflow-x: auto;\n  overflow-y: hidden;\n}\n`,
    `.tml-tag,\n.tml-eqn::before {\n  color: var(${mathVar("tagColor")});\n}\n`,
    `math [href] {\n  color: var(${mathVar("linkColor")});\n}\n`,
  ];
  // The margin goes in both blocks: either selector may be the only one that
  // matches (Starlight's dark scope is plain `:root`).
  const margin: [string, string] = [mathVar("displayMarginBlock"), tokens.displayMarginBlock];
  return [
    customPropertyBlock(selectors.light, [...modeEntries(tokens.light), margin]),
    customPropertyBlock(selectors.dark, [...modeEntries(tokens.dark), margin]),
    ...rules,
  ].join("\n");
}
