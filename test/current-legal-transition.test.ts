import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  AGPL_3_LICENSE_TEXT,
  COMMERCIAL_LICENSE_TEXT,
  FIRST_PARTY_NOTICE_TEXT,
} from "../src/generator/legal.js";
import { generateThemePackageV2 } from "../src/generator/v2-emitter.js";
import { validateThemeV2 } from "../src/v2/index.js";
import {
  assertHistoricalLegalRecord,
  assertLegalProfileConsistency,
  CURRENT_CONTACT,
  HISTORICAL_CONTACT,
  HISTORICAL_LEGAL_PROFILE,
  historicalLegalModule,
  type LegalProfileRow,
} from "./historical-legal-profile.js";
import {
  qualifiedSourceDigest,
  resolveQualifiedSourceDigest,
} from "./recovery-source-qualification.js";

const sha256 = (value: string | Uint8Array): string =>
  createHash("sha256").update(value).digest("hex");

const manifest = JSON.parse(
  readFileSync(new URL("./fixtures/current-legal-profile-v060/manifest.json", import.meta.url), "utf8")
) as {
  schema: string;
  source: {
    commit: string;
    tree: string;
    packageVersion: string;
    packageMetadataPath: string;
    packageMetadataSha256: string;
    legalSourcePath: string;
    legalSourceSha256: string;
    contact: string;
    previousContact: string;
    commercialProduct: string;
    previousCommercialProduct: string;
  };
  receipt: {
    directory: string;
    resultSha256: string;
    outerResultSha256: string;
    producerStdoutSha256: string;
    producerScriptSha256: string;
    producerSchema: string;
    producerInvoked: string;
    parentAcceptanceSha256: string;
    independentReviewSha256: string;
    parentReviewedCurrentReceipt: boolean;
    sourceAndFixtureWrites: boolean;
    repeatedOutputEqual: boolean;
    fullQualification: boolean;
    publication: boolean;
  };
  legalRows: LegalProfileRow[];
  v2Package: {
    input: {
      example: string;
      exampleSha256: string;
      metadata: { name: string; version: string };
    };
    inputIdentity: string;
    inventoryDigest: string;
    provenanceSha256: string;
  };
  counterfactualReceipt: {
    producerVersion: string;
    inputIdentity: string;
    inventoryDigest: string;
    provenanceSha256: string;
    substitutions: string[];
    legalRows: LegalProfileRow[];
  };
  historicalReference: {
    manifestPath: string;
    manifestSha256: string;
    receiptSha256: string;
    inventoryDigest: string;
    provenanceSha256: string;
    counterfactualInventoryDigest: string;
    counterfactualProvenanceSha256: string;
    changedLegalPaths: string[];
  };
  scope: string;
};

const protocolQualification = JSON.parse(
  readFileSync(new URL("../protocol/catalog-source-qualification.json", import.meta.url), "utf8")
);

describe("current legal contact transition and fail-closed qualification gates", () => {
  it("binds current legal.ts source, current contact, unchanged AGPL, and exact current legal rows", () => {
    expect(manifest.schema).toBe("loom.current-legal-profile.v3");
    // Root acceptance boolean records producer receipt read/review only, not full QA or release qualification.
    expect(manifest.receipt.parentReviewedCurrentReceipt).toBe(true);
    expect(manifest.receipt.producerInvoked).toBe("generateThemePackageV2");
    expect(manifest.receipt.sourceAndFixtureWrites).toBe(false);
    expect(manifest.receipt.repeatedOutputEqual).toBe(true);
    expect(manifest.receipt.fullQualification).toBe(false);
    expect(manifest.receipt.publication).toBe(false);
    expect(manifest.source.commit).toBe("0cf6abae6463d6d5413c8caadba0128605e24ee2");
    expect(manifest.source.tree).toBe("106a3ba6ffdb7eaef562cfd1ada3aa2584ab0cf7");
    expect(manifest.source.packageVersion).toBe("0.6.0");
    expect(manifest.source.packageMetadataPath).toBe("package.json");
    expect(manifest.source.packageMetadataSha256).toBe(
      "fcfce7733997719e27f75df4cacc98e90d2383cdddd2a47753a9ab3a86cd1f65"
    );
    expect(manifest.source.legalSourcePath).toBe("src/generator/legal.ts");
    expect(manifest.source.commercialProduct).toBe("Theme Forge Stellar Loom");
    expect(manifest.source.previousCommercialProduct).toBe("Theme Forge Stellar Burst");

    // The receipt files are kept beside the manifest and bound by digest.
    const receiptDigest = (name: string) =>
      sha256(readFileSync(new URL(`./fixtures/current-legal-profile-v060/${manifest.receipt.directory}/${name}`, import.meta.url)));
    expect(manifest.receipt.directory).toBe("receipt");
    expect(receiptDigest("producer-result.json")).toBe(manifest.receipt.resultSha256);
    expect(receiptDigest("producer-stdout.txt")).toBe(manifest.receipt.producerStdoutSha256);
    expect(receiptDigest("run.json")).toBe(manifest.receipt.outerResultSha256);
    expect(receiptDigest("producer.mjs")).toBe(manifest.receipt.producerScriptSha256);
    expect(receiptDigest("parent-acceptance.md")).toBe(manifest.receipt.parentAcceptanceSha256);
    expect(receiptDigest("independent-review.md")).toBe(manifest.receipt.independentReviewSha256);
    const producerResult = JSON.parse(
      readFileSync(new URL(`./fixtures/current-legal-profile-v060/receipt/producer-result.json`, import.meta.url), "utf8")
    );
    expect(producerResult.schema).toBe(manifest.receipt.producerSchema);
    expect(producerResult.source).toEqual({
      commit: manifest.source.commit,
      tree: manifest.source.tree,
      packageVersion: manifest.source.packageVersion,
      packageMetadataSha256: manifest.source.packageMetadataSha256,
      legalSourceSha256: manifest.source.legalSourceSha256,
    });
    expect(producerResult.legalRows).toEqual(manifest.legalRows);
    expect(producerResult.repeatedOutputEqual).toBe(true);
    expect(producerResult.inventoryDigest).toBe(manifest.v2Package.inventoryDigest);
    expect(producerResult.provenanceSha256).toBe(manifest.v2Package.provenanceSha256);
    expect(producerResult.counterfactual.inventoryDigest).toBe(manifest.counterfactualReceipt.inventoryDigest);
    expect(producerResult.counterfactual.provenanceSha256).toBe(manifest.counterfactualReceipt.provenanceSha256);
    const run = JSON.parse(
      readFileSync(new URL(`./fixtures/current-legal-profile-v060/receipt/run.json`, import.meta.url), "utf8")
    );
    expect(run.sourceCommit).toBe(manifest.source.commit);
    expect(run.resultSha256).toBe(manifest.receipt.resultSha256);
    expect(run.stdoutSha256).toBe(manifest.receipt.producerStdoutSha256);
    expect(run.producerScriptSha256).toBe(manifest.receipt.producerScriptSha256);
    expect(run.exitCode).toBe(0);
    const packageJson = JSON.parse(
      readFileSync(new URL("../package.json", import.meta.url), "utf8")
    ) as { version: string };
    expect(packageJson.version).toBe(manifest.source.packageVersion);
    expect(manifest.source.contact).toBe(CURRENT_CONTACT);
    expect(manifest.source.previousContact).toBe(HISTORICAL_CONTACT);

    // The 0.6.0 profile succeeds the 0.5.0 profile, which succeeds the first contact profile.
    const v050Bytes = readFileSync(new URL("./fixtures/current-legal-profile-v050/manifest.json", import.meta.url));
    expect(manifest.historicalReference).toEqual({
      manifestPath: "test/fixtures/current-legal-profile-v050/manifest.json",
      manifestSha256: "411ce1d6e09f5b7a6c89e21796e3245e7c183eae7302a65984f40d27f2a5b5cf",
      receiptSha256: "6e99b2a36dc1a07bf72a34f09b56ebb158574f7aee88633f8146de2d53a910c1",
      inventoryDigest: "66adb4696e80bd8112ff8ca31bbb7208705384d488d1a8949febc1ad084029bc",
      provenanceSha256: "818962d83527bc6d9b24abd620dcda1acebc82f39c9dec37b1a1119dafcf233f",
      counterfactualInventoryDigest: "f1488f2f37ef18bba12c35c7d763082d868ac1ea9bd45cceb420312ecf9dce1a",
      counterfactualProvenanceSha256: "1186a933c2a6c2236c711a2cfcb82545e8d2977f223f9018b8775df2c0eb475f",
      changedLegalPaths: ["COMMERCIAL-LICENSE.md"],
    });
    expect(sha256(v050Bytes)).toBe(manifest.historicalReference.manifestSha256);
    const v050 = JSON.parse(v050Bytes.toString("utf8"));
    expect(v050.schema).toBe("loom.current-legal-profile.v2");
    expect(v050.source.packageVersion).toBe("0.5.0");
    expect(v050.receipt.resultSha256).toBe(manifest.historicalReference.receiptSha256);
    expect(v050.v2Package.inventoryDigest).toBe(manifest.historicalReference.inventoryDigest);
    expect(v050.v2Package.provenanceSha256).toBe(manifest.historicalReference.provenanceSha256);
    expect(v050.counterfactualReceipt.inventoryDigest).toBe(manifest.historicalReference.counterfactualInventoryDigest);
    expect(v050.counterfactualReceipt.provenanceSha256).toBe(manifest.historicalReference.counterfactualProvenanceSha256);
    expect(v050.v2Package.input).toEqual(manifest.v2Package.input);
    expect(v050.v2Package.inputIdentity).toBe(manifest.v2Package.inputIdentity);
    expect(v050.counterfactualReceipt.legalRows).toEqual(manifest.counterfactualReceipt.legalRows);
    // Only COMMERCIAL-LICENSE.md changed, and only by the commercial product name.
    const changed = manifest.legalRows
      .filter((row, i) => JSON.stringify(row) !== JSON.stringify(v050.legalRows[i]))
      .map((row) => row.path);
    expect(changed).toEqual(manifest.historicalReference.changedLegalPaths);
    const productProjected = COMMERCIAL_LICENSE_TEXT.split(
      `${manifest.source.commercialProduct} releases are available`
    ).join(`${manifest.source.previousCommercialProduct} releases are available`);
    expect(COMMERCIAL_LICENSE_TEXT.split(manifest.source.commercialProduct).length - 1).toBe(1);
    expect(COMMERCIAL_LICENSE_TEXT).not.toContain(manifest.source.previousCommercialProduct);
    expect({
      path: "COMMERCIAL-LICENSE.md",
      bytes: Buffer.byteLength(productProjected, "utf8"),
      sha256: sha256(productProjected),
    }).toEqual(v050.legalRows[0]);
    // The 0.5.0 profile's own predecessor link still holds.
    const v1Bytes = readFileSync(new URL("./fixtures/current-legal-profile/manifest.json", import.meta.url));
    expect(sha256(v1Bytes)).toBe(v050.historicalReference.manifestSha256);
    expect(JSON.parse(v1Bytes.toString("utf8")).schema).toBe("loom.current-legal-profile.v1");

    const legalSourceBytes = readFileSync(new URL("../src/generator/legal.ts", import.meta.url));
    const legalSourceHash = sha256(legalSourceBytes);
    expect(legalSourceHash).toBe(manifest.source.legalSourceSha256);
    expect(legalSourceHash).toBe(
      protocolQualification.sources.find((r: { path: string }) => r.path === "src/generator/legal.ts")?.sha256
    );
    expect(legalSourceHash).toBe(
      protocolQualification.legalProfileSourceAmendment.sources["src/generator/legal.ts"].qualifiedSha256
    );
    expect(
      protocolQualification.legalProfileSourceAmendment.sources["src/generator/legal.ts"].previousQualifiedSha256
    ).toBe(protocolQualification.contactSourceAmendment.sources["src/generator/legal.ts"].qualifiedSha256);

    const actualRows: LegalProfileRow[] = [
      {
        path: "COMMERCIAL-LICENSE.md",
        bytes: Buffer.byteLength(COMMERCIAL_LICENSE_TEXT, "utf8"),
        sha256: sha256(COMMERCIAL_LICENSE_TEXT),
      },
      {
        path: "LICENSE",
        bytes: Buffer.byteLength(AGPL_3_LICENSE_TEXT, "utf8"),
        sha256: sha256(AGPL_3_LICENSE_TEXT),
      },
      {
        path: "NOTICE",
        bytes: Buffer.byteLength(FIRST_PARTY_NOTICE_TEXT, "utf8"),
        sha256: sha256(FIRST_PARTY_NOTICE_TEXT),
      },
    ];
    expect(actualRows).toEqual(manifest.legalRows);

    // AGPL-3.0-or-later license text is byte-identical between historical and current profiles.
    expect(actualRows[1]).toEqual(HISTORICAL_LEGAL_PROFILE.LICENSE);

    // Maintained business contact migrated in NOTICE and COMMERCIAL-LICENSE.md only.
    expect(FIRST_PARTY_NOTICE_TEXT).toContain(CURRENT_CONTACT);
    expect(FIRST_PARTY_NOTICE_TEXT).not.toContain(HISTORICAL_CONTACT);
    expect(COMMERCIAL_LICENSE_TEXT).toContain(CURRENT_CONTACT);
    expect(COMMERCIAL_LICENSE_TEXT).not.toContain(HISTORICAL_CONTACT);
  });

  it("derives v2 package provenance rows from current legal bytes and reproduces the same-producer contact-only counterfactual", () => {
    const exampleBytes = readFileSync(new URL("../examples/loom-black-core.theme.json", import.meta.url));
    const inputRecord = {
      example: "packages/stellar-loom/examples/loom-black-core.theme.json",
      exampleSha256: sha256(exampleBytes),
      metadata: manifest.v2Package.input.metadata,
    };
    expect(inputRecord).toEqual(manifest.v2Package.input);
    expect(sha256(JSON.stringify(inputRecord))).toBe(manifest.v2Package.inputIdentity);

    const theme = validateThemeV2(JSON.parse(exampleBytes.toString("utf8")));
    const result = generateThemePackageV2({
      themeSpec: theme,
      metadata: manifest.v2Package.input.metadata,
    });

    assertLegalProfileConsistency(result.files, result.provenance.files, manifest.legalRows, CURRENT_CONTACT);

    for (const expectedRow of manifest.legalRows) {
      const emitted = result.files.get(expectedRow.path);
      expect(emitted).toBeDefined();
      const emittedBytes = Buffer.byteLength(emitted!);
      const emittedSha = sha256(emitted!);
      expect(emittedBytes).toBe(expectedRow.bytes);
      expect(emittedSha).toBe(expectedRow.sha256);

      const provRow = result.provenance.files.find((f) => f.path === expectedRow.path);
      expect(provRow).toEqual({
        path: expectedRow.path,
        size: emittedBytes,
        sha256: emittedSha,
      });
    }

    expect(result.provenance.producer.version).toBe("0.6.0");
    expect(result.provenance.producer.version).toBe(manifest.source.packageVersion);
    expect(manifest.v2Package.inventoryDigest).toBe(
      "263792bacddae086c2a8d7f484e44c672eac7109ad7f6a4cab9ba03f47f2445f"
    );
    expect(manifest.v2Package.provenanceSha256).toBe(
      "54bb5888365eea63a6dbe872989fec37d271123bb94321b9d86cf99d425808da"
    );
    expect(result.provenance.inventoryDigest).toBe(manifest.v2Package.inventoryDigest);
    expect(sha256(result.files.get("provenance.json")!)).toBe(manifest.v2Package.provenanceSha256);

    // Non-emitting same-producer counterfactual: replacing only NOTICE and COMMERCIAL-LICENSE.md in the 0.6.0 producer output with the historical legal rows (not a historical prior release).
    expect(manifest.counterfactualReceipt).toEqual({
      producerVersion: "0.6.0",
      inputIdentity: manifest.v2Package.inputIdentity,
      inventoryDigest: "47d27406c2793b034a1c0112255c1f1ff50670936b30ffdbfa024a448abc6852",
      provenanceSha256: "72850695840d3fe1ad3db038f9018d3f0cbad191678f74b0a5f00e1b91775a62",
      substitutions: ["NOTICE", "COMMERCIAL-LICENSE.md"],
      legalRows: [
        HISTORICAL_LEGAL_PROFILE["COMMERCIAL-LICENSE.md"],
        HISTORICAL_LEGAL_PROFILE.LICENSE,
        HISTORICAL_LEGAL_PROFILE.NOTICE,
      ],
    });
    expect(manifest.counterfactualReceipt.producerVersion).toBe(result.provenance.producer.version);

    const counterfactualRows = result.provenance.files.map((row) => {
      if (row.path === "NOTICE") {
        return {
          path: row.path,
          size: HISTORICAL_LEGAL_PROFILE.NOTICE.bytes,
          sha256: HISTORICAL_LEGAL_PROFILE.NOTICE.sha256,
        };
      }
      if (row.path === "COMMERCIAL-LICENSE.md") {
        return {
          path: row.path,
          size: HISTORICAL_LEGAL_PROFILE["COMMERCIAL-LICENSE.md"].bytes,
          sha256: HISTORICAL_LEGAL_PROFILE["COMMERCIAL-LICENSE.md"].sha256,
        };
      }
      return row;
    });
    const changedPaths = result.provenance.files
      .filter((row, index) => {
        const candidate = counterfactualRows[index]!;
        return row.size !== candidate.size || row.sha256 !== candidate.sha256;
      })
      .map((row) => row.path);
    expect(changedPaths).toEqual(["COMMERCIAL-LICENSE.md", "NOTICE"]);
    expect(changedPaths).toEqual([...manifest.counterfactualReceipt.substitutions].sort());

    const counterfactualInventoryDigest = sha256(
      "tfsl.package-inventory-v2\n" + JSON.stringify(counterfactualRows)
    );
    const counterfactualProvenance = {
      ...result.provenance,
      inventoryDigest: counterfactualInventoryDigest,
      files: counterfactualRows,
    };
    const counterfactualProvenanceSha256 = sha256(
      JSON.stringify(counterfactualProvenance, null, 2) + "\n"
    );
    expect(counterfactualInventoryDigest).toBe(manifest.counterfactualReceipt.inventoryDigest);
    expect(counterfactualProvenanceSha256).toBe(manifest.counterfactualReceipt.provenanceSha256);
  });

  it("rejects mixed legal/provenance profiles and tampered legal module exports in the shared helper", () => {
    const currentFiles = new Map<string, string>([
      ["COMMERCIAL-LICENSE.md", COMMERCIAL_LICENSE_TEXT],
      ["LICENSE", AGPL_3_LICENSE_TEXT],
      ["NOTICE", FIRST_PARTY_NOTICE_TEXT],
    ]);
    const currentProvenanceRows = manifest.legalRows.map((r) => ({
      path: r.path,
      size: r.bytes,
      sha256: r.sha256,
    }));

    const historicalMod = historicalLegalModule({
      AGPL_3_LICENSE_TEXT,
      FIRST_PARTY_NOTICE_TEXT,
      COMMERCIAL_LICENSE_TEXT,
    });
    const historicalFiles = new Map<string, string>([
      ["COMMERCIAL-LICENSE.md", historicalMod.COMMERCIAL_LICENSE_TEXT],
      ["LICENSE", historicalMod.AGPL_3_LICENSE_TEXT],
      ["NOTICE", historicalMod.FIRST_PARTY_NOTICE_TEXT],
    ]);
    const historicalProvenanceRows = Object.values(HISTORICAL_LEGAL_PROFILE).map((r) => ({
      path: r.path,
      size: r.bytes,
      sha256: r.sha256,
    }));

    // Positive controls for both profiles
    expect(() =>
      assertLegalProfileConsistency(currentFiles, currentProvenanceRows, manifest.legalRows, CURRENT_CONTACT)
    ).not.toThrow();
    expect(() =>
      assertLegalProfileConsistency(
        historicalFiles,
        historicalProvenanceRows,
        HISTORICAL_LEGAL_PROFILE,
        HISTORICAL_CONTACT
      )
    ).not.toThrow();

    // Historical files with current provenance rows must fail closed
    expect(() =>
      assertLegalProfileConsistency(historicalFiles, currentProvenanceRows, manifest.legalRows, CURRENT_CONTACT)
    ).toThrow(/mismatch/);
    expect(() =>
      assertLegalProfileConsistency(
        historicalFiles,
        currentProvenanceRows,
        HISTORICAL_LEGAL_PROFILE,
        HISTORICAL_CONTACT
      )
    ).toThrow(/disagrees/);

    // Current files with historical provenance rows must fail closed
    expect(() =>
      assertLegalProfileConsistency(currentFiles, historicalProvenanceRows, manifest.legalRows, CURRENT_CONTACT)
    ).toThrow(/disagrees/);
    expect(() =>
      assertLegalProfileConsistency(
        currentFiles,
        historicalProvenanceRows,
        HISTORICAL_LEGAL_PROFILE,
        HISTORICAL_CONTACT
      )
    ).toThrow(/mismatch/);

    // Mixed legal files (current NOTICE with historical COMMERCIAL-LICENSE.md) must fail closed
    const mixedFiles = new Map<string, string>([
      ["COMMERCIAL-LICENSE.md", historicalMod.COMMERCIAL_LICENSE_TEXT],
      ["LICENSE", AGPL_3_LICENSE_TEXT],
      ["NOTICE", FIRST_PARTY_NOTICE_TEXT],
    ]);
    const mixedProvenanceRows = [
      {
        path: "COMMERCIAL-LICENSE.md",
        size: HISTORICAL_LEGAL_PROFILE["COMMERCIAL-LICENSE.md"].bytes,
        sha256: HISTORICAL_LEGAL_PROFILE["COMMERCIAL-LICENSE.md"].sha256,
      },
      {
        path: "LICENSE",
        size: HISTORICAL_LEGAL_PROFILE.LICENSE.bytes,
        sha256: HISTORICAL_LEGAL_PROFILE.LICENSE.sha256,
      },
      {
        path: "NOTICE",
        size: Buffer.byteLength(FIRST_PARTY_NOTICE_TEXT, "utf8"),
        sha256: sha256(FIRST_PARTY_NOTICE_TEXT),
      },
    ];
    expect(() =>
      assertLegalProfileConsistency(mixedFiles, mixedProvenanceRows, manifest.legalRows, CURRENT_CONTACT)
    ).toThrow(/mismatch/);
    expect(() =>
      assertLegalProfileConsistency(mixedFiles, mixedProvenanceRows, HISTORICAL_LEGAL_PROFILE, HISTORICAL_CONTACT)
    ).toThrow(/mismatch/);

    // Current legal rows passed into historical record validator must fail closed
    expect(() => assertHistoricalLegalRecord(manifest.legalRows, "current-as-historical")).toThrow(/mismatch/);

    // Tampered original module exports passed into historicalLegalModule must fail closed
    expect(() =>
      historicalLegalModule({
        AGPL_3_LICENSE_TEXT: AGPL_3_LICENSE_TEXT + "\n",
        FIRST_PARTY_NOTICE_TEXT,
        COMMERCIAL_LICENSE_TEXT,
      })
    ).toThrow(/AGPL_3_LICENSE_TEXT/);
    expect(() =>
      historicalLegalModule({
        AGPL_3_LICENSE_TEXT,
        FIRST_PARTY_NOTICE_TEXT: historicalMod.FIRST_PARTY_NOTICE_TEXT,
        COMMERCIAL_LICENSE_TEXT,
      })
    ).toThrow(/current maintained contact/);
    expect(() =>
      historicalLegalModule({
        AGPL_3_LICENSE_TEXT,
        FIRST_PARTY_NOTICE_TEXT,
      })
    ).toThrow(/Unexpected export keys/);
  });

  it("qualifies generator/legal.ts through contactSourceAmendment and legalProfileSourceAmendment and fails closed on wrong prior hash, arbitrary path, malformed amendment, and cross-amendment reuse", () => {
    const priorLegalHash = "1f389ed0d1286e9603890f7fd9ed5f2a4fd91c2981901dfea4ae4cb3b9a9b918";
    const qualifiedLegalHash = "e71b5c1b0a98089b0d4f5ff31dac7d3280a0e47a3cd3b9b5f5d150852048db5b";
    const profileLegalHash = "631c3cebf70db68c931edeca84a6eaedb30f2740fd2ace8b55cfb10a98855f32";

    // Positive controls: historical pin -> contact amendment -> 0.6.0 legal profile amendment.
    expect(qualifiedSourceDigest("generator/legal.ts", priorLegalHash)).toBe(profileLegalHash);
    expect(
      qualifiedSourceDigest(
        "cli-v2.ts",
        "b443b093c334e7e8106531846057d90f147d59cae052610a3d71b21444b8bf52"
      )
    ).toBe("ea5d2196659b5edeed4b9aea3503dfe9b3b6dac3a419bc95c52fe18c94174919");
    expect(
      qualifiedSourceDigest(
        "v2/compiler.ts",
        "30d556dab3eab9750070a56dbd84d73dff4e8a456e525984fbdf35a986450982"
      )
    ).toBe("30d556dab3eab9750070a56dbd84d73dff4e8a456e525984fbdf35a986450982");

    // 1. Wrong contact-amendment prior hash passed by caller
    expect(() =>
      resolveQualifiedSourceDigest(protocolQualification, "generator/legal.ts", "0".repeat(64))
    ).toThrow();

    // 2. Wrong previousQualifiedSha256 in contactSourceAmendment row
    const wrongPriorAmendment = structuredClone(protocolQualification);
    wrongPriorAmendment.contactSourceAmendment.sources["src/generator/legal.ts"].previousQualifiedSha256 =
      "f".repeat(64);
    expect(() =>
      resolveQualifiedSourceDigest(wrongPriorAmendment, "generator/legal.ts", "f".repeat(64))
    ).toThrow();

    // 3. Arbitrary path passed to helper or inserted into contactSourceAmendment
    expect(() =>
      resolveQualifiedSourceDigest(protocolQualification, "generator/unknown.ts", priorLegalHash)
    ).toThrow();
    expect(() =>
      resolveQualifiedSourceDigest(protocolQualification, "src/generator/legal.ts", priorLegalHash)
    ).toThrow();
    expect(() =>
      resolveQualifiedSourceDigest(protocolQualification, "generator/emitter.ts", priorLegalHash)
    ).toThrow();

    const replacedContactKey = structuredClone(protocolQualification);
    replacedContactKey.contactSourceAmendment.sources = {
      "src/generator/emitter.ts": {
        previousQualifiedSha256: priorLegalHash,
        qualifiedSha256: qualifiedLegalHash,
      },
    };
    expect(() =>
      resolveQualifiedSourceDigest(replacedContactKey, "generator/emitter.ts", priorLegalHash)
    ).toThrow();

    const extraContactKey = structuredClone(protocolQualification);
    extraContactKey.contactSourceAmendment.sources["src/generator/emitter.ts"] = {
      previousQualifiedSha256: priorLegalHash,
      qualifiedSha256: qualifiedLegalHash,
    };
    expect(() =>
      resolveQualifiedSourceDigest(extraContactKey, "generator/legal.ts", priorLegalHash)
    ).toThrow();

    // 4. Malformed amendment rows and protocol-row mismatch
    const missingContactSection = structuredClone(protocolQualification);
    delete missingContactSection.contactSourceAmendment;
    expect(() =>
      resolveQualifiedSourceDigest(missingContactSection, "generator/legal.ts", priorLegalHash)
    ).toThrow();

    const nonObjectSources = structuredClone(protocolQualification);
    nonObjectSources.contactSourceAmendment.sources = [];
    expect(() =>
      resolveQualifiedSourceDigest(nonObjectSources, "generator/legal.ts", priorLegalHash)
    ).toThrow();

    const missingPriorField = structuredClone(protocolQualification);
    delete missingPriorField.contactSourceAmendment.sources["src/generator/legal.ts"].previousQualifiedSha256;
    expect(() =>
      resolveQualifiedSourceDigest(missingPriorField, "generator/legal.ts", priorLegalHash)
    ).toThrow();

    const extraFieldRow = structuredClone(protocolQualification);
    extraFieldRow.contactSourceAmendment.sources["src/generator/legal.ts"].extra = "forbidden";
    expect(() =>
      resolveQualifiedSourceDigest(extraFieldRow, "generator/legal.ts", priorLegalHash)
    ).toThrow();

    const protocolRowMismatch = structuredClone(protocolQualification);
    const legalSourceEntry = protocolRowMismatch.sources.find(
      (r: { path: string }) => r.path === "src/generator/legal.ts"
    );
    legalSourceEntry.sha256 = "a".repeat(64);
    expect(() =>
      resolveQualifiedSourceDigest(protocolRowMismatch, "generator/legal.ts", priorLegalHash)
    ).toThrow();

    // 4b. Tampered or misplaced legal-profile amendment
    const wrongProfilePrior = structuredClone(protocolQualification);
    wrongProfilePrior.legalProfileSourceAmendment.sources["src/generator/legal.ts"].previousQualifiedSha256 =
      priorLegalHash;
    expect(() =>
      resolveQualifiedSourceDigest(wrongProfilePrior, "generator/legal.ts", priorLegalHash)
    ).toThrow();
    const missingProfileSection = structuredClone(protocolQualification);
    delete missingProfileSection.legalProfileSourceAmendment;
    expect(() =>
      resolveQualifiedSourceDigest(missingProfileSection, "generator/legal.ts", priorLegalHash)
    ).toThrow();
    const extraProfileKey = structuredClone(protocolQualification);
    extraProfileKey.legalProfileSourceAmendment.sources["src/cli-v2.ts"] = {
      previousQualifiedSha256: qualifiedLegalHash,
      qualifiedSha256: profileLegalHash,
    };
    expect(() =>
      resolveQualifiedSourceDigest(extraProfileKey, "generator/legal.ts", priorLegalHash)
    ).toThrow();
    const contactOnlyRow = structuredClone(protocolQualification);
    contactOnlyRow.sources.find((r: { path: string }) => r.path === "src/generator/legal.ts").sha256 =
      qualifiedLegalHash;
    expect(() =>
      resolveQualifiedSourceDigest(contactOnlyRow, "generator/legal.ts", priorLegalHash)
    ).toThrow();

    // 5. Cross-amendment reuse between recoverySourceAmendment and contactSourceAmendment
    const legalInRecovery = structuredClone(protocolQualification);
    legalInRecovery.recoverySourceAmendment.sources["generator/legal.ts"] = {
      historicalSha256: priorLegalHash,
      qualifiedSha256: qualifiedLegalHash,
    };
    expect(() =>
      resolveQualifiedSourceDigest(legalInRecovery, "generator/legal.ts", priorLegalHash)
    ).toThrow();

    const cliInContact = structuredClone(protocolQualification);
    cliInContact.contactSourceAmendment.sources["src/cli-v2.ts"] = {
      previousQualifiedSha256: "b443b093c334e7e8106531846057d90f147d59cae052610a3d71b21444b8bf52",
      qualifiedSha256: "ea5d2196659b5edeed4b9aea3503dfe9b3b6dac3a419bc95c52fe18c94174919",
    };
    expect(() =>
      resolveQualifiedSourceDigest(cliInContact, "generator/legal.ts", priorLegalHash)
    ).toThrow();
  });
});
