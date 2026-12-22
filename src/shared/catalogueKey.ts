import type { VodItem } from './types'

/** Tells a film from a series with the same number: "vod-12", "series-12". */
export const catalogueKey = ({ kind, id }: Pick<VodItem, 'kind' | 'id'>): string => `${kind}-${id}`
