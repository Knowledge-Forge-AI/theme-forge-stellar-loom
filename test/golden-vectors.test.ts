/**
 * Golden vectors for Loom's shared-candidate primitives.
 *
 * These lock today's exact behavior of the encodings, color math and member
 * path checks that Theme Forge Odysseus plans to extract. They are
 * characterization tests: the recorded outputs are what the code does now,
 * including surprising behavior (integer-like keys first, partial hex reads,
 * `__proto__` handling), not what it should do. An extraction must
 * reproduce them byte for byte.
 */
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { calculateContrastRatio, calculateRelativeLuminance, parseHexColor } from "../src/compiler/contrast.js";
import { computeSha256 as computeSha256Compiler } from "../src/compiler/canonical.js";
import { sortKeysDeep as sortKeysDeepV2, computeSha256 as computeSha256V2 } from "../src/v2/canonical.js";
import { sortCatalogKeys } from "../src/catalog/canonical.js";
import { sortCodeKeys } from "../src/code/canonical.js";
import { canonicalJson as canonicalJsonV1, sortJson as sortJsonV1 } from "../src/design-exchange/canonical.js";
import { canonicalJson as canonicalJsonV2, compareUtf8 as compareUtf8V2 } from "../src/design-exchange-v2/canonical.js";
import { canonicalJson as canonicalJsonCode, compareUtf8 as compareUtf8Code } from "../src/design-exchange-code/canonical.js";
import { canonical as canonicalExecutable } from "../src/design-exchange-catalog/executable.js";
import { writeThemePackage } from "../src/generator/writer.js";
import { writeV2Files } from "../src/generator/v2-writer.js";

const GOLDEN = "./golden/loom-golden-vectors.json";

/** Keys that separate the comparators and the object-rebuilding sorters. */
const KEYS = ["b", "B", "a", "_", "10", "2", "-1", "01", "é", "！", "\u{1f600}", "Z", ""];

/** JSON-parsed so that `__proto__` is an own data property. */
const OBJECT_INPUTS: Record<string, string> = {
  mixedKeys: JSON.stringify(Object.fromEntries(KEYS.map((k, i) => [k, i]))),
  nested: '{"z":[{"b":1,"a":[2,{"d":null,"c":true}]}],"a":{}}',
  emptyObject: "{}",
  emptyArray: "[]",
  protoKey: '{"b":1,"__proto__":{"x":1},"a":2}',
  unicodeValues: '{"text":"é\\u00e9\\ud83d\\ude00\\u2028","n":-0.0,"f":1.5e-7}',
};

type Attempt<T> = { ok: T | "returned-undefined" } | { error: string };

function attempt<T>(fn: () => T): Attempt<T> {
  try {
    const result = fn();
    return { ok: result === undefined ? "returned-undefined" : result };
  } catch (error) {
    const e = error as { code?: unknown; name?: unknown; message?: unknown };
    return { error: `${String(e.name)}:${String(e.code ?? "")}:${String(e.message)}` };
  }
}

async function attemptAsync<T>(fn: () => Promise<T>): Promise<{ ok: "accepted" } | { error: string }> {
  try {
    await fn();
    return { ok: "accepted" };
  } catch (error) {
    const e = error as { code?: unknown; name?: unknown; message?: unknown };
    return { error: `${String(e.name)}:${String(e.code ?? "")}:${String(e.message)}` };
  }
}

/** The pretty form Loom's compiler and v2 canonicalizers apply after sorting. */
const pretty = (value: unknown) => `${JSON.stringify(value, null, 2)}\n`;

function encodings() {
  const out: Record<string, unknown> = {};
  for (const [name, text] of Object.entries(OBJECT_INPUTS)) {
    const value = () => JSON.parse(text) as unknown;
    out[name] = {
      v2SortKeysDeepPretty: attempt(() => pretty(sortKeysDeepV2(value()))),
      catalogSortPretty: attempt(() => pretty(sortCatalogKeys(value()))),
      codeSortPretty: attempt(() => pretty(sortCodeKeys(value()))),
      exchangeV1SortJsonPretty: attempt(() => pretty(sortJsonV1(value()))),
      exchangeV1CanonicalJson: attempt(() => canonicalJsonV1(value())),
      exchangeV2CanonicalJson: attempt(() => canonicalJsonV2(value())),
      exchangeCodeCanonicalJson: attempt(() => canonicalJsonCode(value())),
      catalogExecutableCanonical: attempt(() => canonicalExecutable(value())),
    };
  }
  return out;
}

function digests() {
  const samples = ["", "a", "é", "{\n}\n", "\u{1f600}"];
  return Object.fromEntries(
    samples.map((s) => [s, { compiler: computeSha256Compiler(s), v2: computeSha256V2(s) }]),
  );
}

function keyOrders() {
  return {
    exchangeV2CompareUtf8: [...KEYS].sort(compareUtf8V2),
    exchangeCodeCompareUtf8: [...KEYS].sort(compareUtf8Code),
    utf16Default: [...KEYS].sort(),
  };
}

const HEX_INPUTS = [
  "#000000", "#ffffff", "#FFFFFF", "000000", "#abc", "abc", " #abc ", "#1g2h3i",
  "#12345", "#1234567", "#abcd", "#aabbccdd", "", "#", "red", "#0a0a0a", "#0b0b0b",
];

const CONTRAST_PAIRS: Array<[string, string]> = [
  ["#000000", "#ffffff"], ["#ffffff", "#000000"], ["#777777", "#ffffff"],
  ["#0a0a0a", "#0b0b0b"], ["#abc", "#000"], ["#aabbccdd", "#000000"],
  ["#00000080", "#ffffff"], ["red", "#ffffff"], ["#1g2h3i", "#000000"],
];

/** NaN is not representable in JSON; record it explicitly. */
const num = (n: number) => (Number.isNaN(n) ? "NaN" : n);

function color() {
  const luminance: Record<string, number> = {};
  for (let c = 0; c < 256; c += 1) luminance[String(c)] = calculateRelativeLuminance(c, c, c);
  return {
    parseHexColor: Object.fromEntries(HEX_INPUTS.map((h) => [h, parseHexColor(h).map(num)])),
    grayLuminance: luminance,
    contrast: CONTRAST_PAIRS.map(([a, b]) => ({ a, b, ratio: num(calculateContrastRatio(a, b)) })),
  };
}

const MEMBER_PATHS = [
  "index.css", "styles/theme.css", "a/b/c.txt", ".hidden", "dir/.hidden", "with space.txt",
  "trailing.", "trailing ", "CON", "con.txt", "nul", "lpt1.css", "", "/abs", "../up",
  "a/../b", "a//b", "./a", "a\\b", "c:x", "tab\there", "é.css", "\u{1f600}.css", "-dash.css",
];

async function paths() {
  const root = await mkdtemp(join(tmpdir(), "loom-golden-paths-"));
  try {
    const v1: Record<string, unknown> = {};
    const v2: Record<string, unknown> = {};
    let i = 0;
    for (const p of MEMBER_PATHS) {
      i += 1;
      const files = new Map([[p, "x"]]);
      v1[p] = await attemptAsync(() =>
        writeThemePackage({ files } as unknown as Parameters<typeof writeThemePackage>[0], join(root, `v1-${i}`)),
      );
      v2[p] = await attemptAsync(() => writeV2Files(files, join(root, `v2-${i}`)));
    }
    return { writeThemePackage: v1, writeV2Files: v2 };
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}

describe("Odysseus extraction golden vectors (Stellar Loom)", () => {
  it("records today's encodings, color math and path checks exactly", async () => {
    const vectors = {
      schema: "tfsl.odysseus-golden-vectors-v1",
      encodings: encodings(),
      digests: digests(),
      keyOrders: keyOrders(),
      color: color(),
      paths: await paths(),
    };
    await expect(`${JSON.stringify(vectors, null, 2)}\n`).toMatchFileSnapshot(GOLDEN);
  });
});
