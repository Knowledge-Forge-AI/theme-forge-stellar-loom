// Producer for Stellar Loom's recorded 0.6.0 legal profile.
// Usage: node loom-legal-producer.mjs <clean loom checkout, built> <out dir>
// Runs generateThemePackageV2 twice on the profile input and writes
// producer-result.json (stdout is the same JSON) into <out dir>.
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const [root, outDir] = process.argv.slice(2).map((p) => resolve(p));
const sha256 = (v) => createHash("sha256").update(v).digest("hex");
const git = (...args) => execFileSync("git", ["-C", root, ...args], { encoding: "utf8" }).trim();
const status = git("status", "--porcelain", "--untracked-files=no");
if (status) throw new Error(`Checkout has tracked changes:\n${status}`);

const { generateThemePackageV2 } = await import(pathToFileURL(join(root, "dist/generator/v2-emitter.js")).href);
const { validateThemeV2 } = await import(pathToFileURL(join(root, "dist/v2/index.js")).href);

// Same input record as the 0.5.0 and earlier profiles, so inputIdentity is continuous.
const exampleBytes = readFileSync(join(root, "examples/loom-black-core.theme.json"));
const input = {
  example: "packages/stellar-loom/examples/loom-black-core.theme.json",
  exampleSha256: sha256(exampleBytes),
  metadata: { name: "loom-core-test", version: "0.1.0" },
};
const run = () => generateThemePackageV2({ themeSpec: validateThemeV2(JSON.parse(exampleBytes.toString("utf8"))), metadata: input.metadata });
const first = run();
const second = run();
const serialize = (r) => JSON.stringify([...r.files].sort(([a], [b]) => (a < b ? -1 : 1)).map(([p, c]) => [p, sha256(c)]));
const repeatedOutputEqual = serialize(first) === serialize(second) && first.files.get("provenance.json") === second.files.get("provenance.json");

const legalRows = ["COMMERCIAL-LICENSE.md", "LICENSE", "NOTICE"].map((path) => {
  const c = first.files.get(path);
  return { path, bytes: Buffer.byteLength(c, "utf8"), sha256: sha256(c) };
});

// Same-producer counterfactual: the historical legal rows substituted for NOTICE and COMMERCIAL-LICENSE.md.
const { HISTORICAL_LEGAL_ROWS } = await import(pathToFileURL(join(root, "tools/freeze-v1-baseline.mjs")).href);
const counterfactualRows = first.provenance.files.map((row) =>
  row.path === "NOTICE" || row.path === "COMMERCIAL-LICENSE.md"
    ? { path: row.path, size: HISTORICAL_LEGAL_ROWS[row.path].bytes, sha256: HISTORICAL_LEGAL_ROWS[row.path].sha256 }
    : row,
);
const counterfactualInventoryDigest = sha256("tfsl.package-inventory-v2\n" + JSON.stringify(counterfactualRows));
const counterfactualProvenance = { ...first.provenance, inventoryDigest: counterfactualInventoryDigest, files: counterfactualRows };

const result = {
  schema: "loom.current-legal-profile-producer-receipt.v3",
  producerInvoked: "generateThemePackageV2",
  source: {
    commit: git("rev-parse", "HEAD"),
    tree: git("rev-parse", "HEAD^{tree}"),
    packageVersion: JSON.parse(readFileSync(join(root, "package.json"), "utf8")).version,
    packageMetadataSha256: sha256(readFileSync(join(root, "package.json"))),
    legalSourceSha256: sha256(readFileSync(join(root, "src/generator/legal.ts"))),
  },
  node: process.version,
  input,
  inputIdentity: sha256(JSON.stringify(input)),
  producerVersion: first.provenance.producer.version,
  legalRows,
  inventoryDigest: first.provenance.inventoryDigest,
  provenanceSha256: sha256(first.files.get("provenance.json")),
  repeatedOutputEqual,
  counterfactual: {
    substitutions: ["NOTICE", "COMMERCIAL-LICENSE.md"],
    inventoryDigest: counterfactualInventoryDigest,
    provenanceSha256: sha256(JSON.stringify(counterfactualProvenance, null, 2) + "\n"),
  },
};
const text = JSON.stringify(result, null, 2) + "\n";
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, "producer-result.json"), text);
process.stdout.write(text);
