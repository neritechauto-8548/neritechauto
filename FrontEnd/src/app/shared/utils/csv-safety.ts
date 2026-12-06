/** Escapes a CSV cell and neutralizes spreadsheet formulas in untrusted text. */
export function csvCell(value: unknown): string {
  const text = String(value ?? '');
  const safe = typeof value === 'string' && /^[\s\u0000-\u001f]*[=+\-@]/.test(text)
    ? `'${text}`
    : text;

  return `"${safe.replaceAll('"', '""')}"`;
}
