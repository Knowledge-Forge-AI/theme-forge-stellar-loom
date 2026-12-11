import { COLOR_ROLES, type ColorRole } from "../v2/types.js";
import { resolveToken, ValidationErrorV2 } from "../v2/validator.js";
import type { ThemeSpecificationCode } from "../code/types.js";

export interface ResolvedRoles {
  light: Record<ColorRole, string>;
  dark: Record<ColorRole, string>;
}

/**
 * Every color role for one accent, in both modes, resolved exactly as the
 * compiler and the Expressive Code defaults resolve them.
 */
export function resolveAccentRoles(spec: ThemeSpecificationCode, accent: string | undefined): ResolvedRoles {
  const activeAccent = accent ?? spec.defaultAccent;
  if (!Object.hasOwn(spec.accentVariants, activeAccent)) {
    throw new ValidationErrorV2(`Unknown accent variant '${activeAccent}'`, "accent", "UNKNOWN_ACCENT");
  }
  const variant = spec.accentVariants[activeAccent]!;
  const light = {} as Record<ColorRole, string>;
  const dark = {} as Record<ColorRole, string>;
  for (const role of COLOR_ROLES) {
    light[role] = resolveToken(spec.tokenSets, variant.tokenSet, variant.light[role]!, activeAccent, role, "light");
    dark[role] = resolveToken(spec.tokenSets, variant.tokenSet, variant.dark[role]!, activeAccent, role, "dark");
  }
  return { light, dark };
}
