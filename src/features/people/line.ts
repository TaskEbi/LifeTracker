import { socialDays, upcomingBirthdays } from '../../domain/people/model';
import type { PeopleState } from './store';

export const when = (days: number) => (days === 0 ? 'today' : days === 1 ? 'tomorrow' : `in ${days} days`);

/** One line for Home: the next birthday, or who's been a while. */
export function peopleLine(s: PeopleState, today: string): string {
  const b = upcomingBirthdays(s.people, today, 14)[0];
  if (b) return `${b.person.name}’s birthday ${when(b.days)}`;
  if (!s.people.length) return 'Birthdays, gifts and time together';
  const n = socialDays(s.times, today, 7);
  return `${s.people.length} people · with someone ${n} of the last 7 days`;
}
