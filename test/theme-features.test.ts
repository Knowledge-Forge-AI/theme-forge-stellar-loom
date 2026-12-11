import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { afterAll, describe, expect, it } from "vitest";
import { validateThemeCode } from "../src/code/validator.js";
import { generateThemePackageCode } from "../src/generator/code-emitter.js";
import { generateThemePackageCatalog } from "../src/catalog/generator.js";
import { categoryColorsFromRules } from "../src/features/scopes.js";
import {
  TEMML_LICENSE_SHA256,
  TEMML_LICENSE_TEXT,
  TEMML_LOCAL_CSS,
  TEMML_LOCAL_CSS_SHA256,
  TEMML_VERSION,
  TEMML_WOFF2_BASE64,
  TEMML_WOFF2_SHA256,
} from "../src/vendor/odysseus/temml-assets.js";
import { mathIntegrationSource } from "../src/features/math.js";

const example = (name: string) => JSON.parse(readFileSync(new URL(`../examples/${name}`, import.meta.url), "utf8"));
const sha256 = (bytes: string | Uint8Array) => createHash("sha256").update(bytes).digest("hex");
const metadata = { name: "loom-features-fixture", version: "0.1.0" };
const text = (files: ReadonlyMap<string, string | Uint8Array>, path: string) => files.get(path) as string;

const FEATURE_FILES = [
  "editor/index.d.ts",
  "editor/index.js",
  "editor/theme.css",
  "math/LICENSE-temml.txt",
  "math/Temml.woff2",
  "math/integration.d.ts",
  "math/integration.js",
  "math/temml-local.css",
  "math/theme.css",
];

describe("theme features: validation", () => {
  const base = example("loom-black-code.theme.json");
  it("accepts each feature alone and both together, and keeps them in the canonical theme", () => {
    for (const features of [{ math: true }, { editor: true }, { editor: true, math: true }]) {
      expect(validateThemeCode({ ...base, features }).features).toEqual(features);
    }
  });
  it("has no features key when the theme has none", () => {
    expect(Object.hasOwn(validateThemeCode(base), "features")).toBe(false);
  });
  it("rejects empty, false, unknown and malformed features", () => {
    for (const features of [{}, { math: false }, { math: 1 }, { latex: true }, [], null, "math", { math: true, editor: null }]) {
      expect(() => validateThemeCode({ ...base, features }), JSON.stringify(features)).toThrow(/features/);
    }
  });
});

describe("theme features: code track", () => {
  const theme = example("loom-black-code.theme.json");
  const plain = generateThemePackageCode({ themeSpec: theme, metadata });
  const both = generateThemePackageCode({ themeSpec: { ...theme, features: { math: true, editor: true } }, metadata });

  it("adds nothing without features", () => {
    for (const path of FEATURE_FILES) expect(plain.files.has(path), path).toBe(false);
    expect(text(plain.files, "index.js")).not.toContain("tfslMath");
    expect(JSON.parse(text(plain.files, "package.json")).dependencies).toBeUndefined();
  });

  it("adds only the feature files and changes only the files that describe the package", () => {
    const added = [...both.files.keys()].filter((path) => !plain.files.has(path)).sort();
    expect(added).toEqual(FEATURE_FILES);
    const changed = [...plain.files.keys()].filter((path) => sha256(plain.files.get(path)!) !== sha256(both.files.get(path)!)).sort();
    expect(changed).toEqual(["README.md", "index.d.ts", "index.js", "package.json", "provenance.json", "theme.descriptor.json", "theme.json"]);
  });

  it("loads the feature stylesheets after the theme's own and adds the math integration", () => {
    const index = text(both.files, "index.js");
    expect(index.startsWith('import tfslMath from "./math/integration.js";\n')).toBe(true);
    expect(index).toContain('"config:setup"({ config, updateConfig, addIntegration })');
    expect(index).toContain("addIntegration(tfslMath());");
    expect(index).toContain('"loom-features-fixture/styles/code.css","loom-features-fixture/math/temml-local.css","loom-features-fixture/math/theme.css","loom-features-fixture/editor/theme.css"]');
    expect(text(both.files, "index.d.ts")).toContain("addIntegration(integration: unknown): void");
  });

  it("declares temml, the optional remark-math peer and the feature exports", () => {
    const pkg = JSON.parse(text(both.files, "package.json"));
    expect(pkg.dependencies).toEqual({ temml: TEMML_VERSION });
    expect(pkg.peerDependencies["remark-math"]).toBe("^6.0.0");
    expect(pkg.peerDependenciesMeta).toEqual({ "remark-math": { optional: true } });
    expect(pkg.exports["./editor"]).toEqual({ types: "./editor/index.d.ts", import: "./editor/index.js" });
    expect(pkg.exports["./math/*"]).toBe("./math/*");
    expect(pkg.files).toEqual(expect.arrayContaining(["math", "editor"]));
  });

  it("the editor alone adds no dependencies and no integration", () => {
    const editor = generateThemePackageCode({ themeSpec: { ...theme, features: { editor: true } }, metadata });
    const pkg = JSON.parse(text(editor.files, "package.json"));
    expect(pkg.dependencies).toBeUndefined();
    expect(pkg.peerDependencies["remark-math"]).toBeUndefined();
    expect(text(editor.files, "index.js")).not.toContain("tfslMath");
    expect([...editor.files.keys()].filter((path) => /^(math|editor)\//.test(path)).sort()).toEqual(FEATURE_FILES.filter((p) => p.startsWith("editor/")));
  });

  it("records every feature file in the provenance inventory", () => {
    const provenance = JSON.parse(text(both.files, "provenance.json"));
    for (const path of FEATURE_FILES) {
      const row = provenance.files.find((r: { path: string }) => r.path === path);
      expect(row?.sha256, path).toBe(sha256(both.files.get(path)!));
    }
  });

  it("ships Temml's stylesheet, font and license byte for byte", () => {
    expect(sha256(both.files.get("math/temml-local.css")!)).toBe(TEMML_LOCAL_CSS_SHA256);
    expect(sha256(both.files.get("math/Temml.woff2")!)).toBe(TEMML_WOFF2_SHA256);
    expect(sha256(both.files.get("math/LICENSE-temml.txt")!)).toBe(TEMML_LICENSE_SHA256);
  });

  it("styles math and the editor inside the theme's override layer, per mode", () => {
    for (const path of ["math/theme.css", "editor/theme.css"]) {
      const css = text(both.files, path);
      expect(css.startsWith("@layer tfsl.overrides {\n"), path).toBe(true);
      expect(css).toContain(":root[data-theme='light'] {");
      expect(css).toContain(":root {");
    }
    expect(text(both.files, "math/theme.css")).toContain("--tfos-math-display-margin-block: var(--sl-content-gap-y);");
    // Starlight's flow spacing must not reach inside MathML or CodeMirror.
    expect(text(both.files, "math/theme.css")).toContain(".sl-markdown-content math:not(.tml-display),\n.sl-markdown-content math * {\n  margin-top: 0;\n}\n}\n");
    expect(text(both.files, "editor/theme.css")).toContain(".sl-markdown-content .cm-editor * {\n  margin-top: 0;\n}\n}\n");
  });

  it("fails generation when the editor would be unreadable", () => {
    const unreadable = structuredClone(theme);
    const background = generateThemePackageCode({ themeSpec: theme, metadata });
    const codeBg = JSON.parse(text(background.files, "index.js").match(/const ecDefaults = (\{.*\});/)![1]).themes[0].bg as string;
    unreadable.codePresentation.syntaxTheme.dark.rules[0].foreground = codeBg;
    unreadable.features = { editor: true };
    expect(() => generateThemePackageCode({ themeSpec: unreadable, metadata })).toThrow(/contrast/i);
  });
});

describe("theme features: catalog track", () => {
  const theme = example("loom-black-catalog.json");
  for (const language of ["javascript", "typescript"] as const) {
    it(`keeps the features through the catalog generator (${language})`, () => {
      const out = generateThemePackageCatalog({ themeSpec: { ...theme, features: { math: true, editor: true } }, language, metadata });
      for (const path of FEATURE_FILES) expect(out.files.has(path), path).toBe(true);
      const index = text(out.files, language === "typescript" ? "src/index.ts" : "index.js");
      expect(index).toContain('import tfslMath from "loom-features-fixture/math/integration.js";');
      expect(index).toContain(", addIntegration }");
      expect(index).toContain("addIntegration(tfslMath());");
      expect(index).toContain('"loom-features-fixture/math/theme.css","loom-features-fixture/editor/theme.css"');
      const pkg = JSON.parse(text(out.files, "package.json"));
      expect(pkg.dependencies).toEqual({ temml: TEMML_VERSION });
      expect(pkg.exports["./math/*"]).toBe("./math/*");
      expect(pkg.exports["./editor"]).toBeDefined();
      expect(pkg.files).toEqual(expect.arrayContaining(["math", "editor"]));
      expect(text(out.files, "README.md")).toContain("Code editor:");
    });
  }
  it("adds nothing to a catalog package without features", () => {
    const out = generateThemePackageCatalog({ themeSpec: theme, metadata });
    for (const path of FEATURE_FILES) expect(out.files.has(path), path).toBe(false);
    expect(text(out.files, "index.js")).not.toContain("addIntegration");
  });
});

describe("theme features: syntax rules to editor categories", () => {
  const mode = (rules: Array<[string[], string]>) => ({ rules: rules.map(([scopes, foreground]) => ({ scopes, foreground })) }) as any;
  it("applies a rule to every scope it is a dot-separated prefix of", () => {
    const colors = categoryColorsFromRules(mode([[["constant"], "#111111"], [["entity.name"], "#222222"]]));
    expect(colors).toEqual({ number: "#111111", constant: "#111111", function: "#222222", type: "#222222", tag: "#222222" });
  });
  it("prefers the most specific rule, then the later of equally specific rules", () => {
    const colors = categoryColorsFromRules(mode([[["constant.numeric"], "#333333"], [["constant"], "#111111"], [["keyword"], "#444444"], [["keyword"], "#555555"]]));
    expect(colors.number).toBe("#333333");
    expect(colors.constant).toBe("#111111");
    expect(colors.keyword).toBe("#555555");
  });
  it("does not match on a partial segment", () => {
    expect(categoryColorsFromRules(mode([[["str"], "#111111"], [["comments"], "#222222"]]))).toEqual({});
  });
});

describe("theme features: vendored Temml assets", () => {
  it("match the installed temml package and their recorded digests", () => {
    const temml = new URL("../node_modules/temml/", import.meta.url);
    expect(JSON.parse(readFileSync(new URL("package.json", temml), "utf8")).version).toBe(TEMML_VERSION);
    expect(TEMML_LOCAL_CSS).toBe(readFileSync(new URL("dist/Temml-Local.css", temml), "utf8"));
    expect(TEMML_WOFF2_BASE64).toBe(readFileSync(new URL("dist/Temml.woff2", temml)).toString("base64"));
    expect(TEMML_LICENSE_TEXT).toBe(readFileSync(new URL("LICENSE", temml), "utf8"));
    expect(sha256(TEMML_LOCAL_CSS)).toBe(TEMML_LOCAL_CSS_SHA256);
    expect(sha256(Buffer.from(TEMML_WOFF2_BASE64, "base64"))).toBe(TEMML_WOFF2_SHA256);
    expect(sha256(TEMML_LICENSE_TEXT)).toBe(TEMML_LICENSE_SHA256);
  });
});

describe("theme features: the generated math integration", () => {
  // Written inside the repository so `temml` resolves from its node_modules.
  const dir = mkdtempSync(join(new URL("..", import.meta.url).pathname, ".math-integration-"));
  const file = join(dir, "integration.mjs");
  writeFileSync(file, mathIntegrationSource("loom-features-fixture"));
  afterAll(() => rmSync(dir, { recursive: true, force: true }));
  const load = async () => (await import(pathToFileURL(file).href)).default;

  const satteriSetup = async () => {
    const options: any = { features: { gfm: true }, mdastPlugins: [] };
    await (await load())().hooks["astro:config:setup"]({ config: { markdown: { processor: { name: "satteri", options } } } });
    return options;
  };
  const run = (plugin: any, type: "math" | "inlineMath", value: string) => {
    let replaced: any;
    plugin[type]({ type, value }, { replaceNode: (_old: unknown, node: unknown) => { replaced = node; } });
    return replaced;
  };

  it("turns on Sätteri's math parsing and puts its plugin first, keeping other features", async () => {
    const options = await satteriSetup();
    expect(options.features).toEqual({ gfm: true, math: true });
    expect(options.mdastPlugins).toHaveLength(1);
  });

  it("replaces math with Temml's MathML as html nodes", async () => {
    const options = await satteriSetup();
    const plugin = options.mdastPlugins[0]({ fileURL: pathToFileURL("/site/src/content/docs/a.md") });
    const display = run(plugin, "math", "x^2");
    expect(display.type).toBe("html");
    expect(display.value).toMatch(/^<math [^>]*display="block"/);
    expect(run(plugin, "inlineMath", "\\alpha").value).toContain("α");
  });

  it("fails the build on invalid TeX, naming the file and the expression", async () => {
    const options = await satteriSetup();
    const plugin = options.mdastPlugins[0]({ fileURL: pathToFileURL("/site/src/content/docs/broken.md") });
    expect(() => run(plugin, "inlineMath", "\\frac{1")).toThrow(/loom-features-fixture\/math: invalid TeX inline math in \/site\/src\/content\/docs\/broken\.md: "\\\\frac\{1"/);
  });

  it("fails the build from its build hooks even when Astro swallows the render error", async () => {
    // A separate copy of the module, so its recorded failures stay out of the other tests.
    const fresh = join(dir, "integration-fresh.mjs");
    writeFileSync(fresh, mathIntegrationSource("loom-features-fixture"));
    const integration = (await import(pathToFileURL(fresh).href)).default();
    const options: any = { features: {}, mdastPlugins: [] };
    await integration.hooks["astro:config:setup"]({ config: { markdown: { processor: { name: "satteri", options } } } });
    for (const hook of ["astro:build:setup", "astro:build:generated", "astro:build:done"]) expect(() => integration.hooks[hook]({})).not.toThrow();
    const plugin = options.mdastPlugins[0]({ fileURL: pathToFileURL("/site/src/content/docs/broken.md") });
    expect(run(plugin, "math", "x^2").type).toBe("html");
    // Astro before 7.5 catches this, logs it and keeps building.
    expect(() => run(plugin, "inlineMath", "\\frac{1")).toThrow();
    expect(() => run(plugin, "math", "\\sqrt{")).toThrow();
    for (const hook of ["astro:build:setup", "astro:build:generated", "astro:build:done"]) {
      expect(() => integration.hooks[hook]({})).toThrow(/loom-features-fixture\/math: 2 invalid TeX expressions; the build stops:\n.*broken\.md: "\\\\frac\{1"/);
    }
  });

  it("asks for remark-math with the unified() processor when it is missing", async () => {
    const options: any = { remarkPlugins: [] };
    await expect((await load())().hooks["astro:config:setup"]({ config: { markdown: { processor: { name: "unified", options } } } })).rejects.toThrow(/needs remark-math/);
  });

  it("refuses an unknown Markdown processor", async () => {
    await expect((await load())().hooks["astro:config:setup"]({ config: { markdown: { processor: { name: "other", options: {} } } } })).rejects.toThrow(/unsupported Markdown processor "other"/);
  });
});

describe("theme features: exchange packets", () => {
  const metadata = { name: "loom-features-fixture", version: "0.1.0" };
  it("code packets reproduce and verify every feature member", async () => {
    const x = await import("../src/design-exchange-code/index.js");
    const theme = { ...example("loom-black-code.theme.json"), features: { math: true, editor: true } };
    const generated = generateThemePackageCode({ themeSpec: theme, metadata });
    const packet = x.createThemeCodeCandidate(theme, { metadata });
    expect(packet.outputInventory).toEqual([...generated.files].map(([id, bytes]) => ({ id, digest: `sha256:${sha256(bytes)}` })));
    expect(packet.outputInventory.map((m: { id: string }) => m.id)).toEqual(expect.arrayContaining(FEATURE_FILES));
    expect(x.verifyThemeCodeCandidate(packet).valid).toBe(true);
    const tampered = structuredClone(packet) as any;
    tampered.outputInventory.push({ id: "math/extra.js", digest: tampered.outputInventory[0].digest });
    expect(x.verifyThemeCodeCandidate(tampered).valid).toBe(false);
  });
  it("catalog packets reproduce and verify every feature member (built package)", () => {
    // The catalog exchange only runs from the built executable, as in catalog-executable.test.ts.
    const script = `
      import { readFileSync } from "node:fs";
      import { createThemeCatalogCandidate, verifyThemeCatalogCandidate } from "./dist/design-exchange-catalog/index.js";
      const theme = { ...JSON.parse(readFileSync("examples/loom-black-catalog.json", "utf8")), features: { math: true, editor: true } };
      const packet = createThemeCatalogCandidate(theme, { metadata: ${JSON.stringify(metadata)} });
      process.stdout.write(JSON.stringify({ ids: packet.outputInventory.map((m) => m.id), valid: verifyThemeCatalogCandidate(packet).valid }));
    `;
    const root = new URL("..", import.meta.url).pathname;
    const result = JSON.parse(execFileSync(process.execPath, ["--input-type=module", "-e", script], { cwd: root, encoding: "utf8" }));
    expect(result.ids).toEqual(expect.arrayContaining(FEATURE_FILES));
    expect(result.valid).toBe(true);
  });
});
