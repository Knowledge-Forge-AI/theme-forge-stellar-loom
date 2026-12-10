/**
 * @fileoverview Types for Stellar Loom Syntax Palette Model (Outcome A & E).
 *
 * Defines explicit semantic syntax categories and code chrome roles that
 * deterministically compile into Expressive Code syntax themes and style overrides.
 */

import type {
  CodePresentationConfig,
  ColorHex,
  SyntaxTheme,
} from "../code/types.js";
export type { ColorHex, CodePresentationConfig, SyntaxTheme };

// The syntax palette model is shared with Solar Sail through the vendored
// Theme Forge Odysseus library.
export type {
  SyntaxCategoryColors,
  SyntaxCategoryPalette,
  CodeChromeRoleColors,
  CodeChromePalette,
  CodeDiffRoleColors,
  CodeDiffPalette,
  SyntaxPaletteModel,
} from "../vendor/odysseus/syntax-palette.js";

