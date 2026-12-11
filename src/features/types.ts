/**
 * Optional theme features: math typesetting and the code editor theme.
 *
 * A code-track theme turns them on with `"features": { "math": true,
 * "editor": true }`. Each key is either `true` or absent, and the object must
 * name at least one, so a theme without features has exactly one canonical
 * form and generates the same package as before the field existed.
 */
export interface ThemeFeatures {
  math?: true | undefined;
  editor?: true | undefined;
}

export const THEME_FEATURE_KEYS = ["editor", "math"] as const;
export type ThemeFeatureKey = (typeof THEME_FEATURE_KEYS)[number];
