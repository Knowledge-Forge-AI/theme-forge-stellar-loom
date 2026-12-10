/**
 * The syntax palette: semantic syntax categories, code chrome roles and diff
 * colors, shared by Stellar Loom and Solar Sail.
 *
 * Types and validation are copied from Stellar Loom src/syntax (0.5.0). Solar
 * Sail's ProfileSyntaxModel has the same shape, except that Loom's chrome
 * roles add the optional activeTabIndicator. The TextMate and Expressive Code
 * derivations stay in Stellar Loom.
 */

/** A #rrggbb color string. */
export type ColorHex = string;

export interface SyntaxCategoryColors {
  /** Comments and docstrings */
  comment: ColorHex;
  /** String literals */
  string: ColorHex;
  /** Numeric literals */
  number: ColorHex;
  /** Language constants and built-ins */
  constant: ColorHex;
  /** Keywords and control flow statements */
  keyword: ColorHex;
  /** Function names and calls */
  function: ColorHex;
  /** Type names, classes, interfaces */
  type: ColorHex;
  /** Variable names and identifiers */
  variable: ColorHex;
  /** Operators, delimiters, punctuation */
  punctuation: ColorHex;
  /** Markup / JSX tags */
  tag: ColorHex;
  /** Markup / JSX attributes */
  attribute: ColorHex;
}

export interface SyntaxCategoryPalette {
  light: SyntaxCategoryColors;
  dark: SyntaxCategoryColors;
}

export interface CodeChromeRoleColors {
  /** Code background color */
  background: ColorHex;
  /** Default code foreground text color */
  foreground: ColorHex;
  /** Outer code frame border color */
  border: ColorHex;
  /** Focus outline border color */
  focus: ColorHex;
  /** Tab bar background */
  tabBarBackground: ColorHex;
  /** Tab bar border */
  tabBarBorder: ColorHex;
  /** Active editor tab background */
  activeTabBackground: ColorHex;
  /** Active editor tab text color */
  activeTabForeground: ColorHex;
  /** Active editor tab border */
  activeTabBorder: ColorHex;
  /** Active tab indicator line color (top or bottom) */
  activeTabIndicator?: ColorHex | undefined;
  /** Terminal chrome titlebar background */
  terminalTitlebarBackground: ColorHex;
  /** Terminal chrome titlebar foreground */
  terminalTitlebarForeground: ColorHex;
  /** Copy button foreground color */
  copyButtonForeground: ColorHex;
  /** Copy button border color */
  copyButtonBorder: ColorHex;
  /** Success tooltip background */
  tooltipSuccessBackground: ColorHex;
  /** Success tooltip foreground */
  tooltipSuccessForeground: ColorHex;
}

export interface CodeChromePalette {
  light: Partial<CodeChromeRoleColors>;
  dark: Partial<CodeChromeRoleColors>;
}

export interface CodeDiffRoleColors {
  inserted?: ColorHex | undefined;
  deleted?: ColorHex | undefined;
  marked?: ColorHex | undefined;
  insertedBackground?: ColorHex | undefined;
  deletedBackground?: ColorHex | undefined;
  markedBackground?: ColorHex | undefined;
}

export interface CodeDiffPalette {
  light: CodeDiffRoleColors;
  dark: CodeDiffRoleColors;
}

export interface SyntaxPaletteModel {
  /** Semantic syntax categories */
  syntax: SyntaxCategoryPalette;
  /** Optional chrome roles; if omitted, derived from theme surfaces/tokens */
  chrome?: Partial<CodeChromePalette> | undefined;
  /** Optional diff markers; if omitted, standard accessible diff pairs are used */
  diffs?: Partial<CodeDiffPalette> | undefined;
  /** Copy button mode */
  copy?: "standard" | "minimal" | undefined;
  /** Code frame preset */
  frame?: "editor" | "terminal" | "plain" | undefined;
  /** Tab styling indicators */
  tabs?: {
    activeIndicator?: "top" | "bottom" | "border" | "accent" | undefined;
  } | undefined;
}

/**
 * The syntax categories, in the order Stellar Loom validates and emits them.
 * Stellar Loom's CATEGORY_TEXTMATE_SCOPES must keep the same key order.
 */
export const SYNTAX_CATEGORIES: readonly (keyof SyntaxCategoryColors)[] = Object.freeze([
  "keyword", "string", "number", "constant", "function", "type",
  "variable", "comment", "punctuation", "tag", "attribute",
]);

const HEX_COLOR_REGEX = /^#[0-9a-fA-F]{6}$/;

function assertHex(color: unknown, label: string): ColorHex {
  if (typeof color !== "string" || !HEX_COLOR_REGEX.test(color)) {
    throw new Error(`Invalid color for ${label}: expected #rrggbb hex string, received '${String(color)}'`);
  }
  return color.toLowerCase();
}

/**
 * Validates a SyntaxCategoryPalette structure and ensures all required categories exist.
 */
export function validateSyntaxCategoryPalette(raw: unknown): SyntaxCategoryPalette {
  if (!raw || typeof raw !== "object") {
    throw new Error("Syntax category palette must be an object with light and dark properties");
  }
  const obj = raw as Record<string, unknown>;
  if (!obj.light || typeof obj.light !== "object" || !obj.dark || typeof obj.dark !== "object") {
    throw new Error("Syntax category palette must contain both light and dark category objects");
  }

  const validateMode = (modeObj: Record<string, unknown>, modeName: "light" | "dark"): SyntaxCategoryColors => {
    const result: Partial<SyntaxCategoryColors> = {};
    for (const cat of SYNTAX_CATEGORIES) {
      if (!(cat in modeObj)) {
        throw new Error(`Missing required syntax category '${cat}' in ${modeName} palette`);
      }
      result[cat] = assertHex(modeObj[cat], `${modeName}.${cat}`);
    }
    return result as SyntaxCategoryColors;
  };

  return {
    light: validateMode(obj.light as Record<string, unknown>, "light"),
    dark: validateMode(obj.dark as Record<string, unknown>, "dark"),
  };
}
