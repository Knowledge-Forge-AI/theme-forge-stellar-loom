import { compareUtf16, serializePretty, sha256Hex, sortKeysRebuild } from "../vendor/odysseus/canonical.js";
import { validateThemeV2 } from "./validator.js";
import type { ThemeSpecificationV2 } from "./types.js";

export function sortKeysDeep(val: unknown): unknown {
  return sortKeysRebuild(val, compareUtf16, "assign");
}

export function computeSha256(content: string): string {
  return sha256Hex(content);
}

export function canonicalizeThemeV2(input: unknown): {
  canonicalObject: ThemeSpecificationV2;
  canonicalJson: string;
  inputDigest: string;
} {
  const spec = validateThemeV2(input);
  const canonicalObject = sortKeysDeep(spec) as ThemeSpecificationV2;

  const canonicalJson = serializePretty(canonicalObject);
  const inputDigest = computeSha256(canonicalJson);

  return { canonicalObject, canonicalJson, inputDigest };
}
