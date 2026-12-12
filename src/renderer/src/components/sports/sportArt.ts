import all from '@/assets/sports/all.webp'
import americanFootball from '@/assets/sports/american-football.webp'
import baseball from '@/assets/sports/baseball.webp'
import basketball from '@/assets/sports/basketball.webp'
import football from '@/assets/sports/football.webp'
import handball from '@/assets/sports/handball.webp'
import hockey from '@/assets/sports/hockey.webp'
import motorsport from '@/assets/sports/motorsport.webp'
import tennis from '@/assets/sports/tennis.webp'
import volleyball from '@/assets/sports/volleyball.webp'
import type { Sport } from '@shared/types'

/**
 * Each sport's picture for its card, and every sport's together for "All": the phone's set
 * (elembi-mobile tools/sport-art), drawn from one recipe so they read as one. The guide's own
 * "combat" and "other" have none and fall back to their mark.
 */
export const SPORT_ART: Partial<Record<Sport | 'all', string>> = {
  all,
  football,
  basketball,
  volleyball,
  tennis,
  handball,
  motorsport,
  americanFootball,
  hockey,
  baseball
}
