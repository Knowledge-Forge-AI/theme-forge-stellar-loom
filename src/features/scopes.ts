/**
 * Maps a code syntax theme's TextMate scope rules onto the editor's eleven
 * syntax categories.
 *
 * Each category stands for one representative TextMate scope. A rule applies
 * to it the way TextMate selectors apply to a token: a rule scope matches
 * when it equals the representative scope or is a dot-separated prefix of
 * it, so a `constant` rule colors numbers (`constant.numeric`) as it does in
 * Expressive Code. The most specific matching rule wins (most scope
 * segments), and among equally specific rules the later one wins.
 */
import type { SyntaxCategoryColors } from "../vendor/odysseus/syntax-palette.js";
import type { SyntaxThemeMode } from "../code/types.js";

export const CATEGORY_SCOPES: Readonly<Record<keyof SyntaxCategoryColors, string>> = Object.freeze({
  keyword: "keyword",
  string: "string",
  number: "constant.numeric",
  constant: "constant.language",
  function: "entity.name.function",
  type: "entity.name.type",
  variable: "variable",
  comment: "comment",
  punctuation: "punctuation",
  tag: "entity.name.tag",
  attribute: "entity.other.attribute-name",
});

function matches(ruleScope: string, target: string): boolean {
  return target === ruleScope || target.startsWith(`${ruleScope}.`);
}

/** The colors the rules give each category. Categories no rule matches are absent. */
export function categoryColorsFromRules(mode: SyntaxThemeMode): Partial<Record<keyof SyntaxCategoryColors, string>> {
  const colors: Partial<Record<keyof SyntaxCategoryColors, string>> = {};
  for (const [category, target] of Object.entries(CATEGORY_SCOPES) as Array<[keyof SyntaxCategoryColors, string]>) {
    let best: { depth: number; color: string } | undefined;
    for (const rule of mode.rules) {
      for (const scope of rule.scopes) {
        if (!matches(scope, target)) continue;
        const depth = scope.split(".").length;
        if (best === undefined || depth >= best.depth) best = { depth, color: rule.foreground };
      }
    }
    if (best !== undefined) colors[category] = best.color;
  }
  return colors;
}
