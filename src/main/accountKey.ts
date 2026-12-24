/** A subscription as whatever is kept for it is filed: the panel's address and the user, never the password. */
export const accountKey = (host: string, user: string): string => `${host}|${user}`

/** What the key reads while no subscription is saved: before setup, and after "Verilerini sil". */
export const NO_ACCOUNT = accountKey('', '')
