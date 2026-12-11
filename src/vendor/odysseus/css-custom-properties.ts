/**
 * Emits CSS custom-property blocks for the feature themes (math, editor).
 *
 * Inputs are checked so a theme value can never close a declaration or a
 * rule: selectors may not contain braces, property names are lowercase
 * kebab-case custom properties, and values are limited to hex colors, CSS
 * lengths, numbers and `var()`/`calc()` expressions.
 */

const PROPERTY_NAME = /^--[a-z0-9]+(?:-[a-z0-9]+)*$/;
const SAFE_VALUE = /^[#0-9A-Za-z.%(),+*\/ -]+$/;

export type CustomPropertyEntries = ReadonlyArray<readonly [name: string, value: string]>;

export function assertSafeSelector(selector: string): void {
  if (typeof selector !== "string" || selector.trim() === "" || /[{};]/.test(selector) || selector.includes("/*")) {
    throw new TypeError(`Unsafe CSS selector: ${JSON.stringify(selector)}`);
  }
}

export function assertSafeValue(value: string, label: string): void {
  if (typeof value !== "string" || value.trim() === "" || !SAFE_VALUE.test(value) || value.includes("/*")) {
    throw new TypeError(`Unsafe CSS value for ${label}: ${JSON.stringify(value)}`);
  }
}

/** One rule holding the given custom properties, in the order given. */
export function customPropertyBlock(selector: string, entries: CustomPropertyEntries): string {
  assertSafeSelector(selector);
  const seen = new Set<string>();
  const lines = entries.map(([name, value]) => {
    if (!PROPERTY_NAME.test(name)) throw new TypeError(`Invalid custom property name: ${JSON.stringify(name)}`);
    if (seen.has(name)) throw new TypeError(`Duplicate custom property: ${name}`);
    seen.add(name);
    assertSafeValue(value, name);
    return `  ${name}: ${value};`;
  });
  return `${selector} {\n${lines.join("\n")}\n}\n`;
}

/** `activeLineGutter` → `active-line-gutter`. */
export function toKebabCase(name: string): string {
  return name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
}
