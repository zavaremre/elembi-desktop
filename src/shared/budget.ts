/** Budgets under this many dollars are slips on TMDB ("90", meant in millions), not films made for that. */
const LEAST_BUDGET = 1000

/** What a film cost in dollars; null where TMDB's figure says nothing of it: none, 0 for "nobody gave it", or a slip. */
export const knownBudget = (dollars: number | null | undefined): number | null =>
  dollars && dollars >= LEAST_BUDGET ? dollars : null
