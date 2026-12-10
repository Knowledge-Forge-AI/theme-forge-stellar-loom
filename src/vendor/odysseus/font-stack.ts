// Copied verbatim from Solar Sail src/validator.ts (0.3.0).

/** Whether a CSS font-family stack is safe and well-formed. */
export function isValidFontStack(str: unknown): boolean {
  if (typeof str !== "string" || /[\u0000-\u001f\u007f-\u009f]/.test(str)) return false;
  const s = str.trim();
  if (!s || s.length > 500) return false;
  if (/[\r\n\0;\<\>\{\}\\\/\*\@\(\)]/.test(s)) return false;

  const parts = s.split(",");
  if (parts.length === 0) return false;

  for (const part of parts) {
    const p = part.trim();
    if (!p || p.length > 100) return false;
    if (!/^(?:'[^',]+'|"[^",]+"|[a-zA-Z0-9_-]+(?: [a-zA-Z0-9_-]+)*)$/.test(p)) {
      return false;
    }
  }
  return true;
}
