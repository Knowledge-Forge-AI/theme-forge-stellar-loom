/**
 * What a code-track theme's `features` add to its generated package.
 *
 * A theme without `features` gets nothing from here, so its package is
 * unchanged. Both the code emitter and the catalog generator (which rebuilds
 * the plugin, exports and README after the code emitter runs) fold the same
 * additions in: the files, extra customCss entries, the math integration,
 * package.json exports, files and dependencies, and a README paragraph.
 */
import type { ThemeSpecificationCode } from "../code/types.js";
import { resolveAccentRoles } from "./colors.js";
import { EDITOR_CSS_FILES, editorFeatureFiles } from "./editor.js";
import { MATH_CSS_FILES, MATH_DEPENDENCIES, mathFeatureFiles } from "./math.js";
import type { ThemeFeatures } from "./types.js";

export { validateThemeFeatures } from "./validator.js";
export type { ThemeFeatures } from "./types.js";

/** The validated features of a theme specification, or undefined when it has none. */
export function themeFeaturesOf(spec: unknown): ThemeFeatures | undefined {
  if (spec === null || typeof spec !== "object" || !Object.hasOwn(spec, "features")) return undefined;
  return (spec as { features?: ThemeFeatures }).features;
}

/** The files the features add, generated from the theme's colors for one accent. */
export function featureFiles(spec: ThemeSpecificationCode, accent: string | undefined, packageName: string): Map<string, string | Uint8Array> {
  const features = themeFeaturesOf(spec);
  const files = new Map<string, string | Uint8Array>();
  if (features === undefined) return files;
  const roles = resolveAccentRoles(spec, accent);
  if (features.math) for (const [path, content] of mathFeatureFiles(roles, packageName)) files.set(path, content);
  if (features.editor) for (const [path, content] of editorFeatureFiles(spec, roles)) files.set(path, content);
  return files;
}

/** Package-relative stylesheets the features load after the theme's own. */
export function featureCssFiles(features: ThemeFeatures | undefined): string[] {
  return [...(features?.math ? MATH_CSS_FILES : []), ...(features?.editor ? EDITOR_CSS_FILES : [])];
}

/**
 * The plugin source additions for the math integration: an import line, an
 * extra `config:setup` parameter, and the statement that adds the integration.
 * All three are empty without math.
 */
export function featurePluginParts(features: ThemeFeatures | undefined, integrationSpecifier: string): { importLine: string; hookParam: string; statement: string } {
  if (!features?.math) return { importLine: "", hookParam: "", statement: "" };
  return {
    importLine: `import tfslMath from ${JSON.stringify(integrationSpecifier)};\n`,
    hookParam: ", addIntegration",
    statement: "addIntegration(tfslMath());",
  };
}

/** Adds the features' exports and files entries to a parsed package.json. */
export function addFeatureExports(pkg: Record<string, any>, features: ThemeFeatures | undefined): void {
  if (features?.math) {
    pkg.exports = { ...pkg.exports, "./math/*": "./math/*" };
    pkg.files = [...pkg.files, "math"];
  }
  if (features?.editor) {
    pkg.exports = { ...pkg.exports, "./editor": { types: "./editor/index.d.ts", import: "./editor/index.js" }, "./editor/*": "./editor/*" };
    pkg.files = [...pkg.files, "editor"];
  }
}

/** package.json with the features' exports, files and dependencies added. */
export function featurePackageJson(packageJson: string, features: ThemeFeatures | undefined): string {
  if (features === undefined) return packageJson;
  const pkg = JSON.parse(packageJson) as Record<string, any>;
  addFeatureExports(pkg, features);
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(pkg)) {
    if (key === "peerDependencies" && features.math) {
      out.dependencies = { ...MATH_DEPENDENCIES };
      out.peerDependencies = { ...value, "remark-math": "^6.0.0" };
      out.peerDependenciesMeta = { "remark-math": { optional: true } };
    } else out[key] = value;
  }
  return JSON.stringify(out, null, 2) + "\n";
}

export function featureReadme(features: ThemeFeatures | undefined, packageName: string): string {
  const parts: string[] = [];
  if (features?.math) {
    parts.push(`Math: TeX between \`$…$\` (inline) and \`$$…$$\` (display) in Markdown and MDX renders to MathML with Temml when the site builds. The theme adds this itself; invalid TeX fails the build. Sites that use Astro's \`unified()\` Markdown processor also need \`remark-math\`. Temml's stylesheet and font are included under its MIT license (\`math/LICENSE-temml.txt\`).`);
  }
  if (features?.editor) {
    parts.push(`Code editor: \`import { editorTheme } from "${packageName}/editor"\` and add \`editorTheme({ EditorView, HighlightStyle, syntaxHighlighting, tags })\` to a CodeMirror 6 editor's extensions, passing your own \`@codemirror/view\`, \`@codemirror/language\` and \`@lezer/highlight\`. Its colors match the theme's code blocks and follow light and dark mode.`);
  }
  return parts.map((p) => `\n${p}\n`).join("");
}
