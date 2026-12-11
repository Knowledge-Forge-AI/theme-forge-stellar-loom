import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { STARLIGHT_CODE_CATALOG_V1 } from "../src/code/catalog.js";
import { qualifiedSourceDigest, resolveQualifiedSourceDigest } from "./recovery-source-qualification.js";

const protocolQualification = JSON.parse(
  readFileSync(new URL("../protocol/catalog-source-qualification.json", import.meta.url), "utf8"),
);
const current = (path: string) => createHash("sha256").update(readFileSync(new URL(`../src/${path}`, import.meta.url))).digest("hex");
const pins = STARLIGHT_CODE_CATALOG_V1.sourceSha256 as Record<string, string>;
const AMENDED = ["code/compiler.ts", "code/validator.ts", "generator/code-emitter.ts"];
// Amended by Odysseus first, then by this amendment.
const AFTER_ODYSSEUS = "design-exchange-code/canonical.ts";

describe("features source amendment", () => {
  it("chains each code-track file from its catalog pin to its current bytes", () => {
    expect(Object.keys(protocolQualification.featuresSourceAmendment.sources).sort()).toEqual([...AMENDED, AFTER_ODYSSEUS].map((p) => `src/${p}`).sort());
    for (const path of AMENDED) {
      const row = protocolQualification.featuresSourceAmendment.sources[`src/${path}`];
      expect(row.previousQualifiedSha256, path).toBe(pins[path]);
      expect(row.qualifiedSha256, path).toBe(current(path));
      expect(qualifiedSourceDigest(path, pins[path]!), path).toBe(current(path));
    }
  });

  it("chains the code packet canonical form after its Odysseus amendment", () => {
    const odysseus = protocolQualification.odysseusSourceAmendment.sources[`src/${AFTER_ODYSSEUS}`];
    const row = protocolQualification.featuresSourceAmendment.sources[`src/${AFTER_ODYSSEUS}`];
    expect(row.previousQualifiedSha256).toBe(odysseus.qualifiedSha256);
    expect(row.qualifiedSha256).toBe(current(AFTER_ODYSSEUS));
    expect(qualifiedSourceDigest(AFTER_ODYSSEUS, pins[AFTER_ODYSSEUS]!)).toBe(current(AFTER_ODYSSEUS));
    const broken = structuredClone(protocolQualification);
    broken.featuresSourceAmendment.sources[`src/${AFTER_ODYSSEUS}`].previousQualifiedSha256 = pins[AFTER_ODYSSEUS];
    expect(() => resolveQualifiedSourceDigest(broken, AFTER_ODYSSEUS, pins[AFTER_ODYSSEUS]!)).toThrow();
  });

  it("leaves the catalog's semantic pins and the Odysseus-amended files alone", () => {
    expect(pins["code/compiler.ts"]).toBe("c469a9f37493195be9211be159c66d7776be90e80c3aca0505679541f482f82f");
    expect(protocolQualification.featuresSourceAmendment.sources["src/code/canonical.ts"]).toBeUndefined();
    expect(qualifiedSourceDigest("code/canonical.ts", pins["code/canonical.ts"]!)).toBe(current("code/canonical.ts"));
  });

  it("fails closed on tampered or misplaced amendment data", () => {
    const path = "code/compiler.ts";
    const key = `src/${path}`;
    const pin = pins[path]!;
    const mutate = (fn: (q: any) => void) => {
      const q = structuredClone(protocolQualification);
      fn(q);
      return () => resolveQualifiedSourceDigest(q, path, pin);
    };
    expect(() => resolveQualifiedSourceDigest(protocolQualification, path, "0".repeat(64))).toThrow();
    expect(mutate((q) => { q.featuresSourceAmendment.sources[key].previousQualifiedSha256 = "f".repeat(64); })).toThrow();
    expect(mutate((q) => { q.featuresSourceAmendment.sources[key].qualifiedSha256 = q.featuresSourceAmendment.sources[key].previousQualifiedSha256; })).toThrow();
    expect(mutate((q) => { q.featuresSourceAmendment.sources[key].extra = "forbidden"; })).toThrow();
    expect(mutate((q) => { delete q.featuresSourceAmendment.sources[key]; })).toThrow();
    expect(mutate((q) => { q.featuresSourceAmendment.sources["src/code/config.ts"] = { previousQualifiedSha256: pins["code/config.ts"], qualifiedSha256: "a".repeat(64) }; })).toThrow();
    expect(mutate((q) => { q.featuresSourceAmendment.sources["src/code/canonical.ts"] = { previousQualifiedSha256: "b".repeat(64), qualifiedSha256: "a".repeat(64) }; })).toThrow();
    expect(mutate((q) => { q.featuresSourceAmendment.sources["src/generator/legal.ts"] = { previousQualifiedSha256: "b".repeat(64), qualifiedSha256: "a".repeat(64) }; })).toThrow();
    expect(mutate((q) => { delete q.featuresSourceAmendment; })).toThrow();
    expect(mutate((q) => { q.sources.find((row: { path: string }) => row.path === key).sha256 = "a".repeat(64); })).toThrow();
  });
});
