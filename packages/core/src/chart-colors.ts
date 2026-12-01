/** Normalize 3- or 6-digit hex to #rrggbb; reject invalid input (XSS-safe). */
export function sanitizeHexColor(
  raw: string | null | undefined,
): string | undefined {
  if (raw == null) return undefined;
  const s = raw.trim();
  if (!s) return undefined;
  const m3 = /^#?([0-9a-fA-F]{3})$/.exec(s);
  if (m3) {
    const [a, b, c] = m3[1]!.split("");
    return `#${a}${a}${b}${b}${c}${c}`.toLowerCase();
  }
  const m6 = /^#?([0-9a-fA-F]{6})$/.exec(s);
  if (m6) return `#${m6[1]!.toLowerCase()}`;
  return undefined;
}

export function colorFillTint(hex: string, alphaHex = "26"): string {
  return `${hex}${alphaHex}`;
}