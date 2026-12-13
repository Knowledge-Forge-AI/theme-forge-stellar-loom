/**
 * Paired Profile v2 schema types: the target-neutral design profile shared by
 * Stellar Loom and Solar Sail.
 *
 * Copied from Solar Sail src/paired-v2/types.ts (0.3.0). The mapping-report,
 * adapter-identity, recipe and bound-profile types stay with the projections
 * in Solar Sail. Sail's `ProfileSyntaxModel` is replaced by the identical
 * shared `SyntaxPaletteModel`.
 *
 * Strict neutral ten-group v2 schema:
 * 1. color: light/dark (19 required neutral roles, 4 optional interaction roles)
 * 2. typography: body/heading/ui/code (family, size, lineHeight)
 * 3. radius: control/surface/overlay
 * 4. spacing: base, density ("compact" | "comfortable" | "spacious")
 * 5. elevation: emphasis ("flat" | "raised"), borderWidth, borderStyle ("solid" | "dashed" | "dotted")
 * 6. material: light/dark panelAlpha, borderAlpha, blur, saturation, reducedTransparency
 * 7. focus: color (light/dark), width, offset
 * 8. code: syntax (light/dark 11 categories), frame ("editor" | "terminal" | "plain"), copy ("standard" | "minimal")
 * 9. reading: measure
 * 10. navigation: prominence ("quiet" | "balanced" | "strong"), density ("compact" | "comfortable" | "spacious")
 *
 * targetOverrides: version: "v2", solarSail, loom, syntax.
 * No family-specific universal fields (no background, card, chart1, fontSans, etc. at root).
 */

import type { ColorTokens } from "../application-colors.js";
import type { SyntaxPaletteModel } from "../syntax-palette.js";

export const PAIRED_PROFILE_V2_SCHEMA_VERSION = "tf-paired-profile-v2" as const;

// ============================================================================
// Group 1: Color (Neutral Roles)
// ============================================================================

export interface ColorModeTokensV2 {
  // Exactly 19 required neutral roles:
  canvas: string;
  canvasText: string;
  surface: string;
  surfaceText: string;
  elevatedSurface: string;
  elevatedSurfaceText: string;
  primaryAction: string;
  primaryActionText: string;
  secondaryAction: string;
  secondaryActionText: string;
  mutedSurface: string;
  mutedText: string;
  highlight: string;
  highlightText: string;
  danger: string;
  dangerText: string;
  border: string;
  fieldBorder: string;
  focus: string;

  // Exactly 4 optional interaction roles:
  hover?: string | undefined;
  active?: string | undefined;
  selection?: string | undefined;
  selectionText?: string | undefined;
}

export interface ColorSurfacesInteractionsV2 {
  light: ColorModeTokensV2;
  dark: ColorModeTokensV2;
}

// ============================================================================
// Group 2: Typography (Neutral Roles)
// ============================================================================

export interface TypographyRoleV2 {
  family: string;
  size?: string | undefined;
  lineHeight?: number | undefined;
}

export interface TypographyV2 {
  body?: TypographyRoleV2 | undefined;
  heading?: TypographyRoleV2 | undefined;
  ui?: TypographyRoleV2 | undefined;
  code?: TypographyRoleV2 | undefined;
}

// ============================================================================
// Group 3: Radius
// ============================================================================

export interface RadiusV2 {
  control?: string | undefined;
  surface?: string | undefined;
  overlay?: string | undefined;
}

// ============================================================================
// Group 4: Spacing & Density
// ============================================================================

export type SpacingDensityV2 = "compact" | "comfortable" | "spacious";

export interface SpacingV2 {
  base?: string | undefined;
  density?: SpacingDensityV2 | undefined;
}

// ============================================================================
// Group 5: Elevation & Border
// ============================================================================

export interface ElevationV2 {
  emphasis?: ("flat" | "raised") | undefined;
  borderWidth?: string | undefined;
  borderStyle?: ("solid" | "dashed" | "dotted") | undefined;
}

// ============================================================================
// Group 6: Material & Transparency
// ============================================================================

export type ReducedTransparencyV2 = "preserve" | "reduce";

export interface MaterialModeV2 {
  panelAlpha?: number | undefined;
  borderAlpha?: number | undefined;
  blur?: string | undefined;
  saturation?: number | undefined;
  reducedTransparency?: ReducedTransparencyV2 | undefined;
}

export interface MaterialV2 {
  light?: MaterialModeV2 | undefined;
  dark?: MaterialModeV2 | undefined;
}

// ============================================================================
// Group 7: Focus
// ============================================================================

export interface FocusV2 {
  color?: {
    light?: string | undefined;
    dark?: string | undefined;
  } | undefined;
  width?: string | undefined;
  offset?: string | undefined;
}

// ============================================================================
// Group 8: Code Semantic Syntax & Presentation
// ============================================================================

export type SyntaxCategoryName =
  | "comment"
  | "string"
  | "number"
  | "constant"
  | "keyword"
  | "function"
  | "type"
  | "variable"
  | "punctuation"
  | "tag"
  | "attribute";

export type PartialSyntaxCategories = Partial<Record<SyntaxCategoryName, string>>;

export interface CodeV2 {
  syntax?: {
    light?: PartialSyntaxCategories | undefined;
    dark?: PartialSyntaxCategories | undefined;
  } | undefined;
  frame?: ("editor" | "terminal" | "plain") | undefined;
  copy?: ("standard" | "minimal") | undefined;
}

// ============================================================================
// Group 9: Reading Measure
// ============================================================================

export interface ReadingV2 {
  measure?: string | undefined;
}

// ============================================================================
// Group 10: Navigation & Chrome
// ============================================================================

export interface NavigationV2 {
  prominence?: ("quiet" | "balanced" | "strong") | undefined;
  density?: ("compact" | "comfortable" | "spacious") | undefined;
}

// ============================================================================
// Target Overrides (Closed & Versioned)
// ============================================================================

export interface SolarSailTargetOverrideV2 {
  palette?: {
    light?: Partial<ColorTokens> | undefined;
    dark?: Partial<ColorTokens> | undefined;
  } | undefined;
  surfaces?: {
    radius?: string | undefined;
    borderWidth?: string | undefined;
  } | undefined;
}

export interface StellarLoomTargetOverrideV2 {
  content?: number | undefined;
  radii?: number | undefined;
  border?: number | undefined;
  primaryFamily?: string | undefined;
  secondaryFamily?: string | undefined;
  defaultAccent?: string | undefined;
  tokenSetKey?: string | undefined;
}

type PartialSyntaxOverride<T> = T extends object ? { [K in keyof T]?: PartialSyntaxOverride<T[K]> } : T;

export interface TargetOverridesV2 {
  version: "v2";
  solarSail?: SolarSailTargetOverrideV2 | undefined;
  loom?: StellarLoomTargetOverrideV2 | undefined;
  syntax?: PartialSyntaxOverride<SyntaxPaletteModel> | undefined;
}

// ============================================================================
// Paired Profile v2 Root
// ============================================================================

export interface PairedProfileV2 {
  schemaVersion: "tf-paired-profile-v2";
  name: string;
  version: string;
  description?: string | undefined;

  // Group 1 (required):
  color: ColorSurfacesInteractionsV2;

  // Groups 2-10 (optional):
  typography?: TypographyV2 | undefined;
  radius?: RadiusV2 | undefined;
  spacing?: SpacingV2 | undefined;
  elevation?: ElevationV2 | undefined;
  material?: MaterialV2 | undefined;
  focus?: FocusV2 | undefined;
  code?: CodeV2 | undefined;
  reading?: ReadingV2 | undefined;
  navigation?: NavigationV2 | undefined;

  // Closed versioned overrides:
  targetOverrides?: TargetOverridesV2 | undefined;
}


// ============================================================================
// Migration Types
// ============================================================================

export type MigrationLossType =
  | "unsupported_role"
  | "unsupported_group"
  | "precision_loss"
  | "unit_incompatible"
  | "dropped_override"
  | "structural_loss";

export interface MigrationLoss {
  path: string;
  lossType: MigrationLossType;
  message: string;
  sourceValue?: unknown;
}
