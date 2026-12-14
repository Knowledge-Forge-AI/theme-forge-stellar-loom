import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
// @ts-expect-error -- plain ESM tool without type declarations
import { productOf, provenance, sha256, sha256sums, sourceName, tarMember, tarballName, verifiedJob } from "../tools/release-assets.mjs";

const repoFile = (name: string) => readFileSync(new URL(`../${name}`, import.meta.url), "utf8");
const TREE = "b".repeat(40);

function job(name: string, files: Record<string, string>, tree = TREE) {
  const dir = mkdtempSync(join(tmpdir(), `${name}-`));
  const all: Record<string, string> = {
    "receipt.json": JSON.stringify({ schema: "tfsb.ci-exact-head-receipt", status: "pass", checkout: { tree } }),
    ...files,
  };
  for (const [path, text] of Object.entries(all)) writeFileSync(join(dir, path), text);
  const artifacts = Object.entries(all).map(([path, text]) => ({ path, size: Buffer.byteLength(text), sha256: sha256(Buffer.from(text)) }));
  writeFileSync(join(dir, "artifact-manifest.json"), JSON.stringify({ schema: "tfsb.ci-job-artifact-manifest", status: "pass", job: name, artifacts }));
  return dir;
}

describe("release assets", () => {
  it("names the files the way npm pack, the release layout and .rs9/releases.toml do", () => {
    const pkg = JSON.parse(repoFile("package.json"));
    const product = productOf(pkg.name);
    expect(tarballName(product, "1.2.3")).toBe(`knowledge-forge-ai-${product}-1.2.3.tgz`);
    expect(sourceName(product, "1.2.3")).toBe(`${product}-1.2.3-source.tar.gz`);
    expect(repoFile(".rs9/releases.toml")).toContain(`name = "knowledge-forge-ai-${product}-{version}.tgz"`);
    expect(repoFile(".rs9/project.toml")).toContain(`repository = "Knowledge-Forge-AI/${product}"`);
    expect(() => productOf("left-pad")).toThrow("unexpected package name");
  });

  it("accepts CI files only when they match their manifest and the tag's tree", () => {
    const good = job("root-package", { "pack-manifest.json": "[]" });
    expect(verifiedJob(good, "root-package", TREE, ["pack-manifest.json"])["pack-manifest.json"].toString()).toBe("[]");
    expect(() => verifiedJob(good, "supply-chain", TREE, [])).toThrow("not a passing supply-chain artifact manifest");
    expect(() => verifiedJob(job("root-package", {}, "c".repeat(40)), "root-package", TREE, []))
      .toThrow(`does not record a passing checkout of tree ${TREE}`);
    writeFileSync(join(good, "pack-manifest.json"), "[1]");
    expect(() => verifiedJob(good, "root-package", TREE, ["pack-manifest.json"])).toThrow("does not match its artifact manifest");
  });

  it("reads package members from a gzipped tarball", () => {
    const dir = mkdtempSync(join(tmpdir(), "pkg-"));
    mkdirSync(join(dir, "package"));
    writeFileSync(join(dir, "package", "package.json"), '{"name":"x"}');
    const tgz = execFileSync("tar", ["-czf", "-", "-C", dir, "package"]);
    expect(tarMember(tgz, "package/package.json").toString()).toBe('{"name":"x"}');
    expect(() => tarMember(tgz, "package/NOTICE")).toThrow("package/NOTICE is missing");
  });

  it("binds the tag, commit, tree and every asset in PROVENANCE.json, and lists them in SHA256SUMS", () => {
    const files = { b: Buffer.from("2"), a: Buffer.from("1") };
    const document = JSON.parse(provenance({ repository: "Knowledge-Forge-AI/x", tag: "v1.0.0", commit: "a".repeat(40), tree: TREE, files }));
    expect(document).toEqual({
      assets: [{ name: "a", sha256: sha256(files.a), size: 1 }, { name: "b", sha256: sha256(files.b), size: 1 }],
      release: { mergedMainTree: TREE, repository: "Knowledge-Forge-AI/x", tag: "v1.0.0", tagTarget: "a".repeat(40) },
    });
    expect(() => provenance({ repository: "r", tag: "t", commit: "abc", tree: TREE, files })).toThrow("commit must be a full SHA-1");
    expect(sha256sums(files)).toBe(`${sha256(files.a)}  a\n${sha256(files.b)}  b\n`);
  });
});
