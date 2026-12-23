/** The country names in the interface's language, where the runtime has them. */
export function regionNames(locale: string, style: 'long' | 'short' = 'long'): Intl.DisplayNames | null {
  try {
    return new Intl.DisplayNames([locale], { type: 'region', style })
  } catch {
    return null
  }
}

/** A two-letter country code as its name; "uk"/"en" are Britain's, anything else unknown is left out. */
export function regionName(names: Intl.DisplayNames | null, code: string): string | null {
  const region = code === 'uk' || code === 'en' ? 'GB' : code.toUpperCase()
  if (!names || !/^[A-Z]{2}$/.test(region)) return null
  try {
    const name = names.of(region)
    return name && name !== region ? name : null
  } catch {
    return null
  }
}
