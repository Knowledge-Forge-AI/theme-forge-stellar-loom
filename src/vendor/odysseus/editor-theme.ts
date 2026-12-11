/**
 * Code editor theme: tokens, CSS custom properties and a CodeMirror 6 theme.
 *
 * The input is target-neutral and already resolved: each engine's adapter
 * fills it from its own model (Stellar Loom from its token set and code
 * syntax theme, Solar Sail from its profile and syntax palette), using the
 * same colors its read-only code blocks use, so a block and an editor
 * showing the same code match.
 *
 * Everything here is data. The CodeMirror theme is a plain style spec whose
 * colors are `var()` references, and highlight tags are named by string and
 * resolved against the caller's own `@lezer/highlight` `tags` object, so the
 * library itself has no runtime dependencies. Light and dark switch with the
 * page's CSS, without rebuilding the editor.
 */
import { contrastRatio } from "./color.js";
import { mixHexColors, normalizeHex } from "./color-mix.js";
import { customPropertyBlock, toKebabCase } from "./css-custom-properties.js";
import { SYNTAX_CATEGORIES, type SyntaxCategoryColors } from "./syntax-palette.js";

export type SyntaxCategory = keyof SyntaxCategoryColors;

/** One color mode of the editor's input, as `#rgb` or `#rrggbb`. */
export interface EditorModeInput {
  /** The code block background. */
  background: string;
  /** Default code text. */
  foreground: string;
  /** Secondary text: line numbers. */
  mutedForeground: string;
  border: string;
  focus: string;
  /** Matching-bracket and search-match highlights are mixed from it. */
  accent: string;
  /** Search panel and tooltip background. */
  panelBackground: string;
  /** Selection background. Mixed from `focus` when absent. */
  selection?: string | undefined;
  /** Category colors. A missing category uses `foreground`. */
  syntax: Partial<Record<SyntaxCategory, string>>;
}

export interface EditorThemeInput {
  light: EditorModeInput;
  dark: EditorModeInput;
}

export interface EditorModeTokens {
  background: string;
  foreground: string;
  gutterBackground: string;
  gutterForeground: string;
  gutterBorder: string;
  activeLine: string;
  activeLineGutterForeground: string;
  cursor: string;
  selection: string;
  matchingBracket: string;
  searchMatch: string;
  panelBackground: string;
  panelForeground: string;
  panelBorder: string;
  focus: string;
  syntax: SyntaxCategoryColors;
}

export interface EditorThemeTokens {
  light: EditorModeTokens;
  dark: EditorModeTokens;
}

/** How much of the mixed-in color each derived background takes. */
export const EDITOR_MIX_WEIGHTS = Object.freeze({
  activeLine: 0.06,
  selection: 0.3,
  matchingBracket: 0.2,
  searchMatch: 0.3,
});

/** Minimum contrast for code text: WCAG 2.2 AA for normal text. */
export const EDITOR_TEXT_CONTRAST = 4.5;
/**
 * Minimum contrast for code text over a highlight (selection, search match,
 * matching bracket), which is transient.
 */
export const EDITOR_HIGHLIGHTED_TEXT_CONTRAST = 3;

export class EditorThemeError extends Error {
  readonly problems: readonly string[];
  constructor(problems: readonly string[]) {
    super(`Editor theme fails its contrast checks:\n- ${problems.join("\n- ")}`);
    this.name = "EditorThemeError";
    this.problems = Object.freeze([...problems]);
  }
}

const MODE_KEYS: ReadonlyArray<keyof Omit<EditorModeTokens, "syntax">> = [
  "background", "foreground", "gutterBackground", "gutterForeground", "gutterBorder",
  "activeLine", "activeLineGutterForeground", "cursor", "selection", "matchingBracket",
  "searchMatch", "panelBackground", "panelForeground", "panelBorder", "focus",
];

const INPUT_KEYS = new Set(["background", "foreground", "mutedForeground", "border", "focus", "accent", "panelBackground", "selection", "syntax"]);

function deriveMode(input: EditorModeInput, mode: "light" | "dark", problems: string[]): EditorModeTokens {
  if (!input || typeof input !== "object") throw new TypeError(`Editor input for ${mode} must be an object`);
  for (const key of Object.keys(input)) if (!INPUT_KEYS.has(key)) throw new TypeError(`Unknown editor input ${mode}.${key}`);
  if (!input.syntax || typeof input.syntax !== "object") throw new TypeError(`Editor input ${mode}.syntax must be an object`);
  for (const key of Object.keys(input.syntax)) {
    if (!(SYNTAX_CATEGORIES as readonly string[]).includes(key)) throw new TypeError(`Unknown syntax category ${mode}.syntax.${key}`);
  }
  const c = (value: string, key: string) => normalizeHex(value, `${mode}.${key}`);
  const background = c(input.background, "background");
  const foreground = c(input.foreground, "foreground");
  const muted = c(input.mutedForeground, "mutedForeground");
  const border = c(input.border, "border");
  const focus = c(input.focus, "focus");
  const accent = c(input.accent, "accent");
  const panelBackground = c(input.panelBackground, "panelBackground");
  const selection = input.selection === undefined
    ? mixHexColors(focus, background, EDITOR_MIX_WEIGHTS.selection)
    : c(input.selection, "selection");
  const activeLine = mixHexColors(foreground, background, EDITOR_MIX_WEIGHTS.activeLine);
  const matchingBracket = mixHexColors(accent, background, EDITOR_MIX_WEIGHTS.matchingBracket);
  const searchMatch = mixHexColors(accent, background, EDITOR_MIX_WEIGHTS.searchMatch);

  const syntax = {} as SyntaxCategoryColors;
  for (const category of SYNTAX_CATEGORIES) {
    const value = input.syntax[category];
    syntax[category] = value === undefined ? foreground : c(value, `syntax.${category}`);
  }

  const check = (label: string, color: string, against: string, againstLabel: string, minimum: number) => {
    const ratio = contrastRatio(color, against, "strict");
    if (ratio === null || ratio < minimum) {
      problems.push(`${mode}: ${label} ${color} on ${againstLabel} ${against} is ${ratio?.toFixed(2)}:1, below ${minimum}:1`);
    }
  };
  const texts: Array<[string, string]> = [["foreground", foreground], ...SYNTAX_CATEGORIES.map((k): [string, string] => [`syntax.${k}`, syntax[k]])];
  for (const [label, color] of texts) {
    check(label, color, background, "background", EDITOR_TEXT_CONTRAST);
    check(label, color, activeLine, "active line", EDITOR_TEXT_CONTRAST);
    check(label, color, selection, "selection", EDITOR_HIGHLIGHTED_TEXT_CONTRAST);
    check(label, color, searchMatch, "search match", EDITOR_HIGHLIGHTED_TEXT_CONTRAST);
    check(label, color, matchingBracket, "matching bracket", EDITOR_HIGHLIGHTED_TEXT_CONTRAST);
  }
  check("line numbers", muted, background, "background", EDITOR_TEXT_CONTRAST);
  check("panel text", foreground, panelBackground, "panel", EDITOR_TEXT_CONTRAST);

  return {
    background,
    foreground,
    gutterBackground: background,
    gutterForeground: muted,
    gutterBorder: border,
    activeLine,
    activeLineGutterForeground: foreground,
    cursor: foreground,
    selection,
    matchingBracket,
    searchMatch,
    panelBackground,
    panelForeground: foreground,
    panelBorder: border,
    focus,
    syntax,
  };
}

/**
 * Derives both modes' editor tokens. Throws `EditorThemeError` listing every
 * contrast failure, so a theme can't ship an unreadable editor.
 */
export function deriveEditorTheme(input: EditorThemeInput): EditorThemeTokens {
  if (!input || typeof input !== "object") throw new TypeError("Editor theme input must be an object");
  for (const key of Object.keys(input)) if (key !== "light" && key !== "dark") throw new TypeError(`Unknown editor input mode ${key}`);
  const problems: string[] = [];
  const light = deriveMode(input.light, "light", problems);
  const dark = deriveMode(input.dark, "dark", problems);
  if (problems.length > 0) throw new EditorThemeError(problems);
  return { light, dark };
}

export const EDITOR_CSS_PREFIX = "--tfos-editor-";

function editorVar(key: string): string {
  return `${EDITOR_CSS_PREFIX}${toKebabCase(key)}`;
}

/** The custom property holding a syntax category's color. */
export function editorSyntaxVariable(category: SyntaxCategory): string {
  return `${EDITOR_CSS_PREFIX}syntax-${toKebabCase(category)}`;
}

function modeEntries(tokens: EditorModeTokens): Array<[string, string]> {
  return [
    ...MODE_KEYS.map((key): [string, string] => [editorVar(key), tokens[key]]),
    ...SYNTAX_CATEGORIES.map((category): [string, string] => [editorSyntaxVariable(category), tokens.syntax[category]]),
  ];
}

/**
 * The editor's custom properties for both modes. The selectors are the
 * target's own light and dark scopes, for example Starlight's
 * `:root[data-theme='light']` and `:root`, or shadcn's `:root` and `.dark`.
 */
export function editorThemeCss(tokens: EditorThemeTokens, selectors: { light: string; dark: string }): string {
  return customPropertyBlock(selectors.light, modeEntries(tokens.light))
    + "\n"
    + customPropertyBlock(selectors.dark, modeEntries(tokens.dark));
}

const v = (key: string) => `var(${editorVar(key)})`;

/**
 * A CodeMirror 6 theme spec, for `EditorView.theme(codeMirrorThemeSpec())`.
 * Every color is a `var()` reference to the properties `editorThemeCss`
 * emits, so one theme serves both modes.
 */
export function codeMirrorThemeSpec(): Record<string, Record<string, string>> {
  return {
    "&": { color: v("foreground"), backgroundColor: v("background") },
    "&.cm-focused": { outline: `2px solid ${v("focus")}` },
    ".cm-content": { caretColor: v("cursor") },
    ".cm-cursor, .cm-dropCursor": { borderLeftColor: v("cursor") },
    "&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground, .cm-selectionBackground, .cm-content ::selection": {
      backgroundColor: v("selection"),
    },
    ".cm-activeLine": { backgroundColor: v("activeLine") },
    ".cm-gutters": { backgroundColor: v("gutterBackground"), color: v("gutterForeground"), borderRightColor: v("gutterBorder") },
    ".cm-activeLineGutter": { backgroundColor: v("activeLine"), color: v("activeLineGutterForeground") },
    "&.cm-focused .cm-matchingBracket": { backgroundColor: v("matchingBracket") },
    ".cm-searchMatch": { backgroundColor: v("searchMatch") },
    ".cm-panels": { backgroundColor: v("panelBackground"), color: v("panelForeground") },
    ".cm-panels.cm-panels-top": { borderBottomColor: v("panelBorder") },
    ".cm-panels.cm-panels-bottom": { borderTopColor: v("panelBorder") },
    ".cm-tooltip": { backgroundColor: v("panelBackground"), color: v("panelForeground"), borderColor: v("panelBorder") },
  };
}

/**
 * Which `@lezer/highlight` tags each syntax category colors, by name.
 * `function(variableName)` means `tags.function(tags.variableName)`. Later
 * entries take precedence in CodeMirror, so modified tags come after the
 * plain ones they refine.
 */
type HighlightTagEntry = { readonly category: SyntaxCategory; readonly tags: readonly string[] };

export const EDITOR_HIGHLIGHT_TAGS: ReadonlyArray<HighlightTagEntry> = Object.freeze(([
  { category: "variable", tags: ["variableName", "definition(variableName)", "propertyName", "labelName"] },
  { category: "punctuation", tags: ["punctuation", "separator", "bracket", "angleBracket", "squareBracket", "paren", "brace", "operator"] },
  { category: "comment", tags: ["comment", "lineComment", "blockComment", "docComment"] },
  { category: "string", tags: ["string", "docString", "character", "attributeValue", "regexp", "special(string)"] },
  { category: "number", tags: ["number", "integer", "float"] },
  { category: "constant", tags: ["bool", "null", "atom", "constant(variableName)", "standard(variableName)"] },
  { category: "keyword", tags: ["keyword", "controlKeyword", "definitionKeyword", "moduleKeyword", "operatorKeyword", "modifier", "self"] },
  { category: "type", tags: ["typeName", "className", "namespace"] },
  { category: "function", tags: ["function(variableName)", "function(propertyName)", "function(definition(variableName))", "macroName"] },
  { category: "tag", tags: ["tagName"] },
  { category: "attribute", tags: ["attributeName"] },
] as HighlightTagEntry[]).map((entry) => Object.freeze({ ...entry, tags: Object.freeze([...entry.tags]) })));

const TAG_EXPRESSION = /^([A-Za-z]+)(?:\((.+)\))?$/;

function resolveTag(expression: string, tags: Record<string, unknown>): unknown {
  const match = TAG_EXPRESSION.exec(expression);
  if (!match) throw new TypeError(`Invalid highlight tag expression: ${expression}`);
  const [, name, inner] = match;
  const value = tags[name!];
  if (inner === undefined) {
    if (value === undefined || typeof value === "function") throw new TypeError(`Unknown highlight tag: ${name}`);
    return value;
  }
  if (typeof value !== "function") throw new TypeError(`Unknown highlight tag modifier: ${name}`);
  return (value as (tag: unknown) => unknown)(resolveTag(inner, tags));
}

/**
 * Tag styles for `HighlightStyle.define(codeMirrorHighlightSpecs(tags))`,
 * where `tags` is `@lezer/highlight`'s export. Throws if a named tag is
 * missing, so a renamed tag can't silently lose its color.
 */
export function codeMirrorHighlightSpecs(tags: Record<string, unknown>): Array<{ tag: unknown[]; color: string }> {
  return EDITOR_HIGHLIGHT_TAGS.map(({ category, tags: names }) => ({
    tag: names.map((name) => resolveTag(name, tags)),
    color: `var(${editorSyntaxVariable(category)})`,
  }));
}
