import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const root = fileURLToPath(new URL("../src/vendor/odysseus/", import.meta.url));
const manifest = JSON.parse(readFileSync(join(root, "VENDOR.json"), "utf8")) as {
  schema: string;
  commit: string;
  files: Record<string, string>;
};

function list(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    return entry.isDirectory() ? list(path) : [relative(root, path)];
  });
}

describe("vendored Theme Forge Odysseus", () => {
  it("records a full source commit", () => {
    expect(manifest.schema).toBe("tfos.vendor-v1");
    expect(manifest.commit).toMatch(/^[0-9a-f]{40}$/);
  });

  it("holds exactly the recorded files with the recorded digests", () => {
    const files = list(root).filter((path) => path !== "VENDOR.json").sort();
    expect(files).toEqual(Object.keys(manifest.files).sort());
    for (const path of files) {
      const digest = createHash("sha256").update(readFileSync(join(root, path))).digest("hex");
      expect(digest, path).toBe(manifest.files[path]);
    }
  });
});
