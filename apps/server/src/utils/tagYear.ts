/**
 * Year of a date tag ("1948", "1948-01-01", "1948-01-01T00:00:00Z"...), or '' when it has none.
 * Read from the text: `new Date(tag).getFullYear()` gives the previous year for "1948-01-01" on
 * servers behind UTC.
 */
export function yearFromTagDate(date: string | null | undefined): string {
  return /(?:^|\D)(\d{4})(?:\D|$)/.exec(date ?? '')?.[1] ?? '';
}
