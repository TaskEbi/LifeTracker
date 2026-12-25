import { openSheet } from '../../app/sheets';
import type { PlanRun, SessionState } from '../../domain/plans/marathon';
import { runMinutes } from './plans';

export const STATUS_LABEL: Record<SessionState['status'], string> = { done: 'Done', missed: 'Missed', today: 'Today', upcoming: 'Planned' };

export function logRun(run: PlanRun, goal: string) {
  openSheet({ type: 'sports', sport: 'running', km: run.km, minutes: runMinutes(run, goal), planned: `${run.title} (week ${run.week})` });
}
