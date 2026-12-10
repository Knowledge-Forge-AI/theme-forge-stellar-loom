import type {
  ContrastCriterion,
  ContrastDiagnostic,
  ContrastElement,
  ContrastRole,
  ThemeSpecification,
} from "../types.js";
import {
  contrastRatio,
  parseHexColor as odysseusParseHexColor,
  relativeLuminance,
} from "../vendor/odysseus/color.js";

export class ContrastError extends Error {
  constructor(
    message: string,
    public readonly diagnostics: ContrastDiagnostic[],
    public readonly code: string = "CONTRAST_THRESHOLD_FAILED"
  ) {
    super(message);
    this.name = "ContrastError";
  }
}

/**
 * Parse a hex color to [r, g, b] by reading fixed two-character slices, as
 * Stellar Loom always has (Theme Forge Odysseus "legacy-slices" policy).
 */
export function parseHexColor(hex: string): [number, number, number] {
  return odysseusParseHexColor(hex, "legacy-slices");
}

/**
 * Calculate WCAG 2.2 sRGB relative luminance with the 0.04045 threshold.
 */
export function calculateRelativeLuminance(r: number, g: number, b: number): number {
  return relativeLuminance([r, g, b], 0.04045);
}

/**
 * Calculate WCAG 2.2 contrast ratio between two hex colors.
 * Ratio = (L_max + 0.05) / (L_min + 0.05)
 */
export function calculateContrastRatio(hex1: string, hex2: string): number {
  return contrastRatio(hex1, hex2, "legacy-slices");
}

interface PairDefinition {
  mode: "dark" | "light";
  role: ContrastRole;
  element: ContrastElement;
  getFg: (spec: ThemeSpecification) => string;
  getBg: (spec: ThemeSpecification) => string;
}

const CONTROLLED_PAIRS: readonly PairDefinition[] = [
  {
    mode: "dark",
    role: "body-text",
    element: "body",
    getFg: (s) => s.colors.dark.neutrals.text,
    getBg: (s) => s.colors.dark.neutrals.bg,
  },
  {
    mode: "dark",
    role: "inline-code-text",
    element: "inline-code",
    getFg: (s) => s.colors.dark.neutrals.text,
    getBg: (s) => s.colors.dark.neutrals.bgInlineCode,
  },
  {
    mode: "dark",
    role: "link-text",
    element: "link",
    getFg: (s) => s.colors.dark.neutrals.textAccent,
    getBg: (s) => s.colors.dark.neutrals.bg,
  },
  {
    mode: "light",
    role: "body-text",
    element: "body",
    getFg: (s) => s.colors.light.neutrals.text,
    getBg: (s) => s.colors.light.neutrals.bg,
  },
  {
    mode: "light",
    role: "inline-code-text",
    element: "inline-code",
    getFg: (s) => s.colors.light.neutrals.text,
    getBg: (s) => s.colors.light.neutrals.bgInlineCode,
  },
  {
    mode: "light",
    role: "link-text",
    element: "link",
    getFg: (s) => s.colors.light.neutrals.textAccent,
    getBg: (s) => s.colors.light.neutrals.bg,
  },
];

const AA_THRESHOLD = 4.5;
const CRITERION: ContrastCriterion = "WCAG 2.2 AA";

/**
 * Perform deterministic contrast analysis for named adjacent text/background pairs
 * controlled by the adapter in both light and dark modes.
 */
export function analyzeThemeContrast(spec: ThemeSpecification): ContrastDiagnostic[] {
  const diagnostics: ContrastDiagnostic[] = [];

  for (const pair of CONTROLLED_PAIRS) {
    const fg = pair.getFg(spec);
    const bg = pair.getBg(spec);
    const ratio = calculateContrastRatio(fg, bg);
    const passed = ratio >= AA_THRESHOLD;
    const displayRatio = `${ratio.toFixed(2)}:1`;

    diagnostics.push({
      severity: passed ? "info" : "warning",
      code: passed ? "CONTRAST_ACCEPTABLE" : "CONTRAST_BELOW_THRESHOLD",
      role: pair.role,
      mode: pair.mode,
      element: pair.element,
      foreground: fg,
      background: bg,
      ratio,
      displayRatio,
      criterion: CRITERION,
      threshold: AA_THRESHOLD,
      disposition: passed ? "pass" : "warn",
      message: passed
        ? `Contrast ratio ${displayRatio} for ${pair.role} in ${pair.mode} mode (${fg} on ${bg}) meets ${CRITERION} threshold (${AA_THRESHOLD}:1)`
        : `Contrast ratio ${displayRatio} for ${pair.role} in ${pair.mode} mode (${fg} on ${bg}) is below ${CRITERION} threshold (${AA_THRESHOLD}:1)`,
    });
  }

  // Deterministic sorting: sort by mode ("dark" then "light"), then by role lexicographically
  return diagnostics.sort((a, b) => {
    if (a.mode !== b.mode) {
      return a.mode.localeCompare(b.mode);
    }
    return a.role.localeCompare(b.role);
  });
}
