import { formatMinutes } from '../../domain/log/duration';
import { countriesBeen, outsideByWeek } from '../../domain/places/model';
import type { PlacesState } from './store';

/** One line for Home. */
export function placesLine(s: PlacesState, today: string): string {
  const week = outsideByWeek(s.outings, today, 1)[0].minutes;
  const c = countriesBeen(s.places).length;
  if (!s.places.length && !s.outings.length) return 'Where you’ve been, time outside, where next';
  return `${formatMinutes(week)} outside this week${c ? ` · ${c} ${c === 1 ? 'country' : 'countries'}` : ''}`;
}
