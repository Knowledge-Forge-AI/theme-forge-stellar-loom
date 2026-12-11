/**
 * The code editor feature: a CodeMirror 6 theme that matches the theme's
 * read-only code blocks.
 *
 * The editor's input uses the same colors Loom gives Expressive Code: `code`
 * background, `body` text, `secondary` for line numbers and panel text (as in
 * code frame titles), `raised` panels (the tab bar), `border`, plus the syntax
 * theme's rules mapped onto categories. The selection is left to Odysseus,
 * which tints the background with the focus color: Loom's
 * `selection-background` pairs with `selection-text`, but an editor keeps its
 * syntax colors over the selection. Generation fails if the editor would be
 * unreadable (Odysseus's contrast checks).
 *
 * The generated `editor/index.js` imports nothing: the site passes in its own
 * CodeMirror modules, so the package adds no dependencies and works with the
 * site's CodeMirror version.
 */
import {
  deriveEditorTheme,
  editorThemeCss,
  type EditorModeInput,
} from "../vendor/odysseus/editor-theme.js";
import { EDITOR_MODULE_TYPES, editorModuleSource } from "../vendor/odysseus/editor-module.js";
import type { ThemeSpecificationCode } from "../code/types.js";
import type { ResolvedRoles } from "./colors.js";
import { inOverridesLayer, STARLIGHT_MODE_SELECTORS } from "./math.js";
import { categoryColorsFromRules } from "./scopes.js";

export const EDITOR_CSS_FILES = ["editor/theme.css"] as const;

/**
 * Starlight's Markdown flow spacing would give each CodeMirror line and gutter
 * number a top margin when an editor sits in page content; the editor's own
 * box keeps its spacing from the content before it.
 */
export const STARLIGHT_EDITOR_FLOW_RESET = `.sl-markdown-content .cm-editor * {
  margin-top: 0;
}
`;

function modeInput(roles: ResolvedRoles["light"], mode: ThemeSpecificationCode["codePresentation"]["syntaxTheme"]["light"]): EditorModeInput {
  return {
    background: roles.code,
    foreground: roles.body,
    mutedForeground: roles.secondary,
    border: roles.border,
    focus: roles.focus,
    accent: roles["accent-base"],
    panelBackground: roles.raised,
    syntax: categoryColorsFromRules(mode),
  };
}

/** The files the editor feature adds to a generated package. */
export function editorFeatureFiles(spec: ThemeSpecificationCode, roles: ResolvedRoles): Map<string, string> {
  const tokens = deriveEditorTheme({
    light: modeInput(roles.light, spec.codePresentation.syntaxTheme.light),
    dark: modeInput(roles.dark, spec.codePresentation.syntaxTheme.dark),
  });
  return new Map([
    ["editor/index.d.ts", EDITOR_MODULE_TYPES],
    ["editor/index.js", editorModuleSource({ producer: "Theme Forge Stellar Loom", stylesheet: "editor/theme.css" })],
    ["editor/theme.css", inOverridesLayer(editorThemeCss(tokens, STARLIGHT_MODE_SELECTORS) + STARLIGHT_EDITOR_FLOW_RESET)],
  ]);
}
