import { compareUtf8Bytes, serializePretty, sortKeysRebuild } from "../vendor/odysseus/canonical.js";
import { computeSha256 } from "../v2/canonical.js";
import { validateThemeCatalog } from "./validator.js";
import type { ThemeSpecificationCatalog } from "./types.js";

/**
 * Deterministically byte-sorts all object keys using UTF-8 code point comparison.
 */
export function sortCatalogKeys(value: unknown): unknown {
  return sortKeysRebuild(value, compareUtf8Bytes, "from-entries");
}

/**
 * Validates, sorts, and produces canonical JSON and SHA-256 digest for catalog specifications.
 */
export function canonicalizeThemeCatalog(input: unknown): {
  canonicalObject: ThemeSpecificationCatalog;
  canonicalJson: string;
  inputDigest: string;
} {
  const validated = validateThemeCatalog(input);
  const canonicalObject = sortCatalogKeys(validated) as ThemeSpecificationCatalog;
  const canonicalJson = serializePretty(canonicalObject);
  const inputDigest = computeSha256(canonicalJson);

  return { canonicalObject, canonicalJson, inputDigest };
}
