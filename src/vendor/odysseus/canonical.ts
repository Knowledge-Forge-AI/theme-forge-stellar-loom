/**
 * Building blocks for canonical JSON and digests.
 *
 * Odysseus does not define digest formats. Each engine keeps its published
 * encodings as named functions built from these parts, so every published
 * digest stays owned by the engine that publishes it (spec D3).
 *
 * Two facts decide the bytes, and both are explicit here:
 * - the key comparator; and
 * - how the sorted object is built. Rebuilding a JavaScript object puts
 *   integer-like keys first in numeric order, whatever the comparator says.
 *   Only `encodeSortedCompact` emits keys in true comparator order.
 */
import { createHash } from "node:crypto";

export type KeyComparator = (a: string, b: string) => number;

/** UTF-16 code-unit order: what `Array.prototype.sort()` does with no comparator. */
export const compareUtf16: KeyComparator = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

/** Unsigned UTF-8 byte order. */
export const compareUtf8Bytes: KeyComparator = (a, b) => {
  if (a === b) return 0;
  return Buffer.compare(Buffer.from(a, "utf8"), Buffer.from(b, "utf8"));
};

/** English locale collation, as Solar Sail's v1 encodings use. */
export const compareLocaleEn: KeyComparator = (a, b) => a.localeCompare(b, "en");

/**
 * How a sorted object is rebuilt, which decides what happens to an own
 * `__proto__` key:
 * - `assign` builds with `target[key] = value`. An own `__proto__` key then
 *   sets the prototype instead of a property, so it vanishes from the JSON.
 * - `from-entries` builds with `Object.fromEntries`, which keeps `__proto__`
 *   as an ordinary own property.
 */
export type RebuildMode = "assign" | "from-entries";

/**
 * Recursively rebuild objects with keys inserted in comparator order. Arrays
 * keep their order. The result's key order still puts integer-like keys
 * first, because JavaScript objects always enumerate them that way.
 */
export function sortKeysRebuild(value: unknown, compare: KeyComparator, mode: RebuildMode): unknown {
  if (Array.isArray(value)) return value.map((item) => sortKeysRebuild(item, compare, mode));
  if (value === null || typeof value !== "object") return value;
  const source = value as Record<string, unknown>;
  const keys = Object.keys(source).sort(compare);
  if (mode === "from-entries") {
    return Object.fromEntries(keys.map((key) => [key, sortKeysRebuild(source[key], compare, mode)]));
  }
  const sorted: Record<string, unknown> = {};
  for (const key of keys) sorted[key] = sortKeysRebuild(source[key], compare, mode);
  return sorted;
}

/** `JSON.stringify` with 2-space indent and one trailing newline. */
export function serializePretty(value: unknown): string {
  return `${JSON.stringify(value, null, 2)}\n`;
}

/** `JSON.stringify` with no whitespace and no trailing newline. */
export function serializeCompact(value: unknown): string {
  return JSON.stringify(value);
}

/**
 * Compact JSON built as a string, with object keys in true comparator order
 * (integer-like keys are not moved first). Matches Solar Sail's paired-v2
 * encoder, without its size limit and safety checks, which stay with the
 * caller.
 */
export function encodeSortedCompact(value: unknown, compare: KeyComparator): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map((item) => encodeSortedCompact(item, compare)).join(",")}]`;
  const source = value as Record<string, unknown>;
  return `{${Object.keys(source)
    .sort(compare)
    .map((key) => `${JSON.stringify(key)}:${encodeSortedCompact(source[key], compare)}`)
    .join(",")}}`;
}

/** Lowercase hex SHA-256. Strings are hashed as UTF-8. */
export function sha256Hex(content: string | Uint8Array): string {
  return createHash("sha256").update(content).digest("hex");
}

/** SHA-256 of a domain prefix followed by the content, both as UTF-8. */
export function domainSha256(domain: string, content: string): string {
  return createHash("sha256").update(domain + content, "utf8").digest("hex");
}
