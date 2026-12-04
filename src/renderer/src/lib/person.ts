/** A date as TMDB writes it, "1959-06-05", split into its numbers; null when it is not one. */
export function personDate(date: string | null): { year: number; month: number; day: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date ?? '')
  if (!match) return null
  return { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) }
}

/**
 * Someone's age in whole years: today while alive, at their death otherwise.
 * Null when the birthday is unknown or after the other date, as TMDB
 * sometimes has a wrong one.
 */
export function personAge(birthday: string | null, deathday: string | null, today: Date = new Date()): number | null {
  const born = personDate(birthday)
  const until = personDate(deathday) ?? { year: today.getFullYear(), month: today.getMonth() + 1, day: today.getDate() }
  if (!born) return null
  const birthdayPassed = until.month > born.month || (until.month === born.month && until.day >= born.day)
  const age = until.year - born.year - (birthdayPassed ? 0 : 1)
  return age >= 0 ? age : null
}

/** "5 Haziran 1959" or "5 June 1959"; read as a calendar day, so no time zone can move it. */
export function formatPersonDate(date: string | null, locale: string): string | null {
  const parts = personDate(date)
  if (!parts) return null
  return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(Date.UTC(parts.year, parts.month - 1, parts.day))
  )
}
