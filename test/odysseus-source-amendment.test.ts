import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CATALOG_SOURCE_PINS } from "../src/catalog/qualification.js";
import { STARLIGHT_CODE_CATALOG_V1 } from "../src/code/catalog.js";
import { STARLIGHT_CORE_CATALOG_V1 } from "../src/v2/catalog.js";
import { qualifiedSourceDigest, resolveQualifiedSourceDigest } from "./recovery-source-qualification.js";

const protocolQualification = JSON.parse(
  readFileSync(new URL("../protocol/catalog-source-qualification.json", import.meta.url), "utf8"),
);
const sha256 = (bytes: Uint8Array) => createHash("sha256").update(bytes).digest("hex");
const current = (path: string) => sha256(readFileSync(new URL(`../src/${path}`, import.meta.url)));
const historicalCatalogPin = (path: string) => CATALOG_SOURCE_PINS.find((pin) => pin.path === `src/${path}`)!.sha256;

/** Each amended file with the pin its chain starts from. */
const CHAINS: Record<string, string> = {
  "v2/canonical.ts": STARLIGHT_CORE_CATALOG_V1.sourceSha256["v2/canonical.ts"]!,
  "design-exchange-v2/canonical.ts": STARLIGHT_CORE_CATALOG_V1.sourceSha256["design-exchange-v2/canonical.ts"]!,
  "generator/v2-writer.ts": STARLIGHT_CORE_CATALOG_V1.sourceSha256["generator/v2-writer.ts"]!,
  "code/canonical.ts": (STARLIGHT_CODE_CATALOG_V1.sourceSha256 as Record<string, string>)["code/canonical.ts"]!,
  "design-exchange-code/canonical.ts": (STARLIGHT_CODE_CATALOG_V1.sourceSha256 as Record<string, string>)[
    "design-exchange-code/canonical.ts"
  ]!,
  // Historical pin, then the recovery amendment, then this amendment.
  "design-exchange-catalog/executable.ts": historicalCatalogPin("design-exchange-catalog/executable.ts"),
};

describe("Odysseus source amendment", () => {
  it("chains every amended file from its pin to its current bytes", () => {
    expect(Object.keys(protocolQualification.odysseusSourceAmendment.sources).sort()).toEqual(
      Object.keys(CHAINS).map((path) => `src/${path}`).sort(),
    );
    for (const [path, pin] of Object.entries(CHAINS)) {
      const row = protocolQualification.odysseusSourceAmendment.sources[`src/${path}`];
      // A later amendment (featuresSourceAmendment) may continue the chain.
      const later = protocolQualification.featuresSourceAmendment.sources[`src/${path}`];
      expect(later?.previousQualifiedSha256 ?? row.qualifiedSha256, path).toBe(row.qualifiedSha256);
      expect(later?.qualifiedSha256 ?? row.qualifiedSha256, path).toBe(current(path));
      expect(qualifiedSourceDigest(path, pin), path).toBe(current(path));
    }
    const recovery = protocolQualification.recoverySourceAmendment.sources["design-exchange-catalog/executable.ts"];
    expect(protocolQualification.odysseusSourceAmendment.sources["src/design-exchange-catalog/executable.ts"].previousQualifiedSha256).toBe(
      recovery.qualifiedSha256,
    );
  });

  it("leaves unamended files and the contact-amended legal module on their own rules", () => {
    expect(qualifiedSourceDigest("v2/compiler.ts", STARLIGHT_CORE_CATALOG_V1.sourceSha256["v2/compiler.ts"]!)).toBe(current("v2/compiler.ts"));
    expect(protocolQualification.odysseusSourceAmendment.sources["src/generator/legal.ts"]).toBeUndefined();
  });

  it("fails closed on tampered or misplaced amendment data", () => {
    const path = "v2/canonical.ts";
    const key = `src/${path}`;
    const pin = CHAINS[path]!;
    const mutate = (fn: (q: any) => void) => {
      const q = structuredClone(protocolQualification);
      fn(q);
      return () => resolveQualifiedSourceDigest(q, path, pin);
    };

    expect(() => resolveQualifiedSourceDigest(protocolQualification, path, "0".repeat(64))).toThrow();
    expect(mutate((q) => { q.odysseusSourceAmendment.sources[key].previousQualifiedSha256 = "f".repeat(64); })).toThrow();
    expect(mutate((q) => { q.odysseusSourceAmendment.sources[key].qualifiedSha256 = q.odysseusSourceAmendment.sources[key].previousQualifiedSha256; })).toThrow();
    expect(mutate((q) => { q.odysseusSourceAmendment.sources[key].extra = "forbidden"; })).toThrow();
    expect(mutate((q) => { delete q.odysseusSourceAmendment.sources[key]; })).toThrow();
    expect(mutate((q) => { q.odysseusSourceAmendment.sources["src/v2/compiler.ts"] = { previousQualifiedSha256: pin, qualifiedSha256: "a".repeat(64) }; })).toThrow();
    expect(mutate((q) => { q.odysseusSourceAmendment.sources["src/generator/legal.ts"] = { previousQualifiedSha256: pin, qualifiedSha256: "a".repeat(64) }; })).toThrow();
    expect(mutate((q) => { q.odysseusSourceAmendment.sources = []; })).toThrow();
    expect(mutate((q) => { delete q.odysseusSourceAmendment; })).toThrow();
    expect(mutate((q) => { q.sources.find((row: { path: string }) => row.path === key).sha256 = "a".repeat(64); })).toThrow();
    // The recovery chain must still start from the historical pin.
    expect(() =>
      resolveQualifiedSourceDigest(protocolQualification, "design-exchange-catalog/executable.ts", "0".repeat(64)),
    ).toThrow();
  });
});
