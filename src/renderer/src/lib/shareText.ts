/** What sharing a title copies: its name and year, and its plot under them. */
export function shareText(title: string, year: string | number | null | undefined, plot: string | null | undefined): string {
  const heading = year ? `${title} (${year})` : title
  return [heading, plot?.trim()].filter(Boolean).join('\n\n')
}
