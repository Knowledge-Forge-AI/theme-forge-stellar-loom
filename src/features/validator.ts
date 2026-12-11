import { ValidationErrorV2 } from "../v2/validator.js";
import { THEME_FEATURE_KEYS, type ThemeFeatures } from "./types.js";

/** Validates the closed `features` object. Every present key must be `true`. */
export function validateThemeFeatures(raw: unknown, path: string): ThemeFeatures {
  if (raw === null || typeof raw !== "object" || Array.isArray(raw) || Object.getPrototypeOf(raw) !== Object.prototype) {
    throw new ValidationErrorV2("Expected a plain object", path, "INVALID_TYPE");
  }
  const obj = raw as Record<string, unknown>;
  const keys = Object.keys(obj);
  if (keys.length === 0) {
    throw new ValidationErrorV2("features must turn on at least one feature; omit it to turn them all off", path, "EMPTY_FEATURES");
  }
  const features: ThemeFeatures = {};
  for (const key of keys) {
    if (!(THEME_FEATURE_KEYS as readonly string[]).includes(key)) {
      throw new ValidationErrorV2(`Unknown feature '${key}'`, `${path}.${key}`, "UNKNOWN_FIELD");
    }
    if (obj[key] !== true) {
      throw new ValidationErrorV2("A feature must be true; omit it to turn it off", `${path}.${key}`, "INVALID_VALUE");
    }
    features[key as keyof ThemeFeatures] = true;
  }
  return features;
}
