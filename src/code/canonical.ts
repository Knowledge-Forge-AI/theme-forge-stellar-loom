import { compareUtf8Bytes, serializePretty, sortKeysRebuild } from "../vendor/odysseus/canonical.js";
import { computeSha256 } from "../v2/canonical.js";
import { validateThemeCode } from "./validator.js";
import type { ThemeSpecificationCode } from "./types.js";

export function sortCodeKeys(value: unknown): unknown {
  return sortKeysRebuild(value, compareUtf8Bytes, "from-entries");
}

export function canonicalizeThemeCode(input: unknown): {
  canonicalObject: ThemeSpecificationCode;
  canonicalJson: string;
  inputDigest: string;
} {
  const spec = validateThemeCode(input);
  const canonicalObject = sortCodeKeys(spec) as ThemeSpecificationCode;

  const canonicalJson = serializePretty(canonicalObject);
  const inputDigest = computeSha256(canonicalJson);

  return { canonicalObject, canonicalJson, inputDigest };
}
