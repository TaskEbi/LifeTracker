import type { DataState } from '../../data/store';
import { stageLine, type Show } from '../../domain/stage/model';
import { stageDays } from './store';

/** One line for Home's More page. */
export function stageHomeLine(st: DataState, shows: Show[], today: string): string {
  const next = stageDays(st, today).find((d) => d.date >= today && !d.result);
  return stageLine(shows, next ?? null, today);
}
