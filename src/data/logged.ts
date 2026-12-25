/** What was logged on one day, by section: for Home's checklist and the Album's day story. */
import { sectionInfo } from '../domain/sections';
import { progressInput } from './lt';
import type { DataState } from './store';
import type { SectionId } from './types';

export interface Logged {
  section: SectionId | null;
  name: string;
  minutes: number;
  count: number;
}

/** Everything in the Daily Log on a day, by section (topics no section uses are listed by name). */
export function loggedOn(st: DataState, date: string): Logged[] {
  const input = progressInput(st, date);
  const by = new Map<string, Logged>();
  for (const e of input.entries) {
    if (e.date !== date) continue;
    const section = input.topicSection.get(e.topic_id) ?? null;
    const key = section ?? `topic:${e.topic_id}`;
    const name = section ? sectionInfo(section).name : (st.log_topics.get(e.topic_id)?.name ?? 'Other');
    const cur = by.get(key) ?? { section, name, minutes: 0, count: 0 };
    cur.minutes += e.minutes;
    cur.count += 1;
    by.set(key, cur);
  }
  return [...by.values()].sort((a, b) => b.minutes - a.minutes);
}
