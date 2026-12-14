#!/usr/bin/env node
// Assembles this package's GitHub Release from a clean checkout of its tag and
// the public CI evidence of the staging -> main promotion that produced it.
//
// RS9 authenticates the npm-package-archive.v1alpha1 files (.rs9/releases.toml):
//   knowledge-forge-ai-<product>-<version>.tgz  (CI's packed root package)
//   PROVENANCE.json  (repository, tag, tag commit and tree, every asset's digest)
//   NOTICE           (byte-identical to the tagged and packaged NOTICE)
//   SHA256SUMS       (covers every other release file)
// and the release also carries the CI evidence for that tarball:
//   <product>-<version>-source.tar.gz, pack-manifest.json,
//   root-package.{syft,spdx,cdx}.json, root-package.receipt.json,
//   root-package.artifact-manifest.json, supply-chain.artifact-manifest.json
//
// Usage, from a clean checkout of v<version>:
//   gh run download <promotion run> -n root-package-artifacts -n supply-chain-artifacts -D <ci dir>
//   node tools/release-assets.mjs --ci <ci dir> --out <empty dir>
// Both CI receipts must name a checkout whose tree is the tag's tree.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";

export const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");

export function productOf(name) {
  const match = /^@knowledge-forge-ai\/([a-z0-9-]+)$/.exec(name);
  if (!match) throw new Error(`unexpected package name ${name}`);
  return match[1];
}

export const tarballName = (product, version) => `knowledge-forge-ai-${product}-${version}.tgz`;
export const sourceName = (product, version) => `${product}-${version}-source.tar.gz`;

/** Copies a CI job's files, checking each against that job's artifact manifest and receipt. */
export function verifiedJob(dir, job, tree, wanted) {
  const manifest = JSON.parse(readFileSync(join(dir, "artifact-manifest.json"), "utf8"));
  if (manifest.schema !== "tfsb.ci-job-artifact-manifest" || manifest.status !== "pass" || manifest.job !== job) {
    throw new Error(`${dir}: not a passing ${job} artifact manifest`);
  }
  const files = { "artifact-manifest.json": readFileSync(join(dir, "artifact-manifest.json")) };
  for (const path of ["receipt.json", ...wanted]) {
    const bytes = readFileSync(join(dir, path));
    const entry = manifest.artifacts.find((artifact) => artifact.path === path);
    if (!entry || entry.sha256 !== sha256(bytes) || entry.size !== bytes.length) {
      throw new Error(`${dir}/${path} does not match its artifact manifest`);
    }
    files[path] = bytes;
  }
  const receipt = JSON.parse(files["receipt.json"].toString("utf8"));
  if (receipt.schema !== "tfsb.ci-exact-head-receipt" || receipt.status !== "pass" || receipt.checkout?.tree !== tree) {
    throw new Error(`${dir}/receipt.json does not record a passing checkout of tree ${tree}`);
  }
  return files;
}

/** Reads one regular file member from a gzipped tarball. */
export function tarMember(tgz, wanted) {
  const tar = gunzipSync(tgz);
  for (let offset = 0; offset + 512 <= tar.length;) {
    const header = tar.subarray(offset, offset + 512);
    if (header.every((byte) => byte === 0)) break;
    const field = (start, length) => header.subarray(start, start + length).toString("utf8").replace(/\0.*$/s, "");
    const name = (field(345, 155) ? `${field(345, 155)}/` : "") + field(0, 100);
    const size = Number.parseInt(field(124, 12).trim() || "0", 8);
    if (name === wanted) return tar.subarray(offset + 512, offset + 512 + size);
    offset += 512 + Math.ceil(size / 512) * 512;
  }
  throw new Error(`${wanted} is missing from the package tarball`);
}

export function provenance({ repository, tag, commit, tree, files }) {
  for (const [name, value] of [["commit", commit], ["tree", tree]]) {
    if (!/^[0-9a-f]{40}$/.test(value)) throw new Error(`${name} must be a full SHA-1`);
  }
  const assets = Object.keys(files).sort().map((name) => ({ name, sha256: sha256(files[name]), size: files[name].length }));
  return `${JSON.stringify({ assets, release: { mergedMainTree: tree, repository, tag, tagTarget: commit } }, null, 2)}\n`;
}

export function sha256sums(files) {
  return Object.keys(files).sort().map((name) => `${sha256(files[name])}  ${name}\n`).join("");
}

function git(...args) {
  return execFileSync("git", args, { encoding: "utf8" }).trim();
}

function option(argv, name) {
  const at = argv.indexOf(name);
  return at >= 0 ? argv[at + 1] : undefined;
}

function main(argv) {
  const ci = option(argv, "--ci");
  const out = option(argv, "--out");
  if (!ci || !out || argv.length !== 4) throw new Error("usage: release-assets.mjs --ci <ci dir> --out <empty dir>");
  mkdirSync(out, { recursive: true });
  if (readdirSync(out).length) throw new Error(`${out} is not empty`);

  const pkg = JSON.parse(readFileSync("package.json", "utf8"));
  const product = productOf(pkg.name);
  const tag = `v${pkg.version}`;
  if (git("status", "--porcelain", "--untracked-files=no")) throw new Error("tracked files have local changes");
  const commit = git("rev-parse", "HEAD");
  if (git("rev-parse", `${tag}^{commit}`) !== commit) throw new Error(`HEAD is not ${tag}`);
  const tree = git("rev-parse", "HEAD^{tree}");
  const repository = `Knowledge-Forge-AI/${product}`;

  const root = verifiedJob(join(ci, "root-package-artifacts"), "root-package", tree, ["root-package.tgz", "pack-manifest.json"]);
  const chain = verifiedJob(join(ci, "supply-chain-artifacts"), "supply-chain", tree,
    ["root-package.syft.json", "root-package.spdx.json", "root-package.cdx.json", "root-package.receipt.json"]);

  const tgz = root["root-package.tgz"];
  const packaged = JSON.parse(tarMember(tgz, "package/package.json").toString("utf8"));
  if (packaged.name !== pkg.name || packaged.version !== pkg.version) throw new Error("CI tarball is not this package version");
  const notice = readFileSync("NOTICE");
  if (!tarMember(tgz, "package/NOTICE").equals(notice)) throw new Error("CI tarball NOTICE differs from the tagged NOTICE");

  const source = execFileSync("git", ["-c", "tar.umask=0022", "archive", "--format=tar.gz", `--prefix=${product}-${pkg.version}/`, tag], { maxBuffer: 1 << 30 });
  const files = {
    [tarballName(product, pkg.version)]: tgz,
    [sourceName(product, pkg.version)]: source,
    "pack-manifest.json": root["pack-manifest.json"],
    "root-package.syft.json": chain["root-package.syft.json"],
    "root-package.spdx.json": chain["root-package.spdx.json"],
    "root-package.cdx.json": chain["root-package.cdx.json"],
    "root-package.receipt.json": chain["root-package.receipt.json"],
    "root-package.artifact-manifest.json": root["artifact-manifest.json"],
    "supply-chain.artifact-manifest.json": chain["artifact-manifest.json"],
    NOTICE: notice,
  };
  files["PROVENANCE.json"] = Buffer.from(provenance({ repository, tag, commit, tree, files }));
  for (const [name, bytes] of Object.entries(files)) writeFileSync(join(out, name), bytes);
  writeFileSync(join(out, "SHA256SUMS"), sha256sums(files));
  process.stdout.write(sha256sums(files));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    main(process.argv.slice(2));
  } catch (error) {
    process.stderr.write(`release-assets: ${error.message}\n`);
    process.exit(1);
  }
}
