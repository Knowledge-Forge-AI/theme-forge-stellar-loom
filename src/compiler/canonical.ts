import { compareUtf16, serializePretty, sha256Hex, sortKeysRebuild } from "../vendor/odysseus/canonical.js";
import { validateThemeSpecification } from "../schema/validator.js";
import type { ThemeSpecification } from "../types.js";

function sortKeysDeep(val: unknown): unknown {
  return sortKeysRebuild(val, compareUtf16, "assign");
}

export function canonicalizeSpecification(input: unknown): {

  canonicalObject: ThemeSpecification;
  canonicalJson: string;
  inputDigest: string;
} {
  const spec = validateThemeSpecification(input);
  const canonicalObject = sortKeysDeep(spec) as ThemeSpecification;

  // For semantic hashing, exclude non-executing tooling metadata ($schema)
  // so editor metadata references do not mutate the theme's cryptographic digest.
  const semanticPayload: Record<string, unknown> = { ...canonicalObject };
  delete semanticPayload.$schema;
  const sortedSemantic = sortKeysDeep(semanticPayload);
  const canonicalJson = serializePretty(sortedSemantic);
  const inputDigest = sha256Hex(canonicalJson);

  return { canonicalObject, canonicalJson, inputDigest };
}


export function computeSha256(content: string): string {
  return sha256Hex(content);
}
