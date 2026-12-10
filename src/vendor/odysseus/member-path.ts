/**
 * Checks for the relative member paths of a generated theme package.
 *
 * The engines' path policies differ in both directions, so each engine's
 * current policy is a named preset with its exact error messages (spec D1,
 * C6). The package writers themselves stay in the engines.
 */
import { isAbsolute, normalize } from "node:path";

export class FilesystemSafetyError extends Error {
  constructor(message: string, readonly code: string = "FILESYSTEM_SAFETY_ERROR") {
    super(message);
    this.name = "FilesystemSafetyError";
  }
}

const fail = (message: string, code: string): never => {
  throw new FilesystemSafetyError(message, code);
};

/**
 * - `solar-sail`: rejects absolute paths, backslashes, colons, control
 *   characters, empty, `.` and `..` segments, segments ending in a dot or
 *   space, Windows reserved device names, and the given lock file name.
 * - `stellar-loom-v1`: rejects empty and absolute paths, traversal, and
 *   empty, `.` and `..` segments split on `/` or `\`. Nothing else.
 * - `stellar-loom-v2`: the whole path must match
 *   `^[a-zA-Z0-9][a-zA-Z0-9._/-]*$`, with no empty, `.` or `..` segments.
 *   Only the first character of the whole path is checked as a start.
 */
export type MemberPathPolicy =
  | { preset: "solar-sail"; lockFileName: string }
  | { preset: "stellar-loom-v1" }
  | { preset: "stellar-loom-v2" };

export function validateMemberPath(path: string, policy: MemberPathPolicy): void {
  switch (policy.preset) {
    case "solar-sail":
      if (typeof path !== "string" || !path || isAbsolute(path) || /[\\:\x00-\x1f\x7f]/.test(path)) {
        fail("Invalid package member path", "INVALID_MEMBER_PATH");
      }
      for (const part of path.split("/")) {
        if (
          !part ||
          part === "." ||
          part === ".." ||
          /[. ]$/.test(part) ||
          /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(part) ||
          part === policy.lockFileName
        ) {
          fail("Unsafe package member component", "INVALID_MEMBER_PATH");
        }
      }
      return;
    case "stellar-loom-v1": {
      if (typeof path !== "string" || path.length === 0) {
        fail("Invalid member path: path cannot be empty", "INVALID_MEMBER_PATH");
      }
      if (isAbsolute(path)) {
        fail(`Invalid member path '${path}': absolute paths are forbidden`, "INVALID_MEMBER_PATH");
      }
      const normalized = normalize(path).replace(/\\/g, "/");
      if (normalized.startsWith("../") || normalized === ".." || normalized.startsWith("/")) {
        fail(`Invalid member path '${path}': path traversal is forbidden`, "INVALID_MEMBER_PATH");
      }
      for (const seg of path.split(/[/\\]/)) {
        if (!seg || seg === "." || seg === "..") {
          fail(`Invalid member path '${path}': unnormalized or traversal segment '${seg}'`, "INVALID_MEMBER_PATH");
        }
      }
      return;
    }
    case "stellar-loom-v2":
      if (!/^[a-zA-Z0-9][a-zA-Z0-9._/-]*$/.test(path) || path.split("/").some((p) => !p || p === "." || p === "..")) {
        fail("Invalid generated member", "INVALID_MEMBER_PATH");
      }
      return;
  }
}

/**
 * Solar Sail's whole-package preflight: a nonempty Map of string or byte
 * contents, every path valid under the policy, no two paths equal after NFC
 * normalization and lowercasing, and no file that is also a directory prefix.
 */
export function preflightMemberPaths(
  files: ReadonlyMap<string, string | Uint8Array>,
  policy: MemberPathPolicy,
): void {
  if (!(files instanceof Map) || files.size === 0) fail("Expected a nonempty file Map", "INVALID_FILE_MAP");
  const seen = new Map<string, string>();
  for (const [path, content] of files) {
    validateMemberPath(path, policy);
    if (typeof content !== "string" && !(content instanceof Uint8Array)) fail("Invalid file content", "INVALID_FILE_MAP");
    const key = path.normalize("NFC").toLowerCase();
    if (seen.has(key)) {
      fail(
        "Case or Unicode path collision",
        path.normalize("NFC") === seen.get(key)?.normalize("NFC") ? "NORMALIZATION_COLLISION" : "CASE_COLLISION",
      );
    }
    seen.set(key, path);
  }
  for (const key of seen.keys()) {
    const parts = key.split("/");
    parts.pop();
    while (parts.length) {
      if (seen.has(parts.join("/"))) fail("File/directory prefix conflict", "PREFIX_CONFLICT");
      parts.pop();
    }
  }
}
