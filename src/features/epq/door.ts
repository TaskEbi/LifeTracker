/** What the ways in (Study, Home) need without loading the EPQ page. */
import { useMemo } from 'react';
import { data } from '../../data/store';
import { paceOf } from '../../domain/epq/model';
import { useStore } from '../../lib/createStore';
import { epqIn, type EpqState } from './actions';

export const EPQ_KANJI = '探';

export function useEpq(): EpqState {
  const st = useStore(data, (s) => s);
  return useMemo(() => epqIn(st), [st]);
}

/** One line for the ways in (Study, Home): hours, words and the countdown. */
export function epqLine(s: EpqState, today: string): string {
  const p = s.project;
  if (!p) return 'Set up your Extended Project: log, milestones, sources';
  const minutes = s.sessions.reduce((a, x) => a + x.minutes, 0);
  const days = p.deadline ? paceOf(0, 1, today, p.deadline, null).days : null;
  return `${Math.round(minutes / 6) / 10}h of ${p.hoursTarget}h · ${(s.words.at(-1)?.words ?? 0).toLocaleString('en-GB')} of ${p.wordTarget.toLocaleString('en-GB')} words${days != null ? ` · D-${days}` : ''}`;
}
