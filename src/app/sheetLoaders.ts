/**
 * Where each sheet lives, so any screen can open any sheet before its own screen has loaded. Every
 * `registerSheet('x', …)` outside the two always-loaded ones (Quick, Focus) needs its line here;
 * `sheetLoaders.test.ts` checks that none is missing.
 */
import { sheetRegistry } from './sheetRegistry';

export const sheetLoaders: Record<string, () => Promise<unknown>> = {};

const from = (load: () => Promise<unknown>, ...types: string[]) => types.forEach((t) => (sheetLoaders[t] = load));

from(() => import('../features/album/CardSheet'), 'album-card');
from(() => import('../features/album/Import'), 'album-import');
from(() => import('../features/album/ShotSheet'), 'album-shot');
from(() => import('../features/album/Viewer'), 'album-view');
from(() => import('../features/bucket/BucketSheet'), 'bucket');
from(() => import('../features/calendar/EventSheet'), 'event', 'copyweek');
from(() => import('../features/chess/ChessChannel'), 'chess', 'chess-user');
from(() => import('../features/coding/CodingChannel'), 'coding');
from(() => import('../features/coding/TechTree'), 'tech-topic');
from(() => import('../features/coding/road/sheets'), 'road-stage', 'road-event', 'road-setup');
from(() => import('../features/cv/sheets'), 'cv-honour', 'cv-entry', 'cv-import');
from(() => import('../features/epq/sheets'), 'epq-project', 'epq-log', 'epq-milestone', 'epq-source', 'epq-words');
from(() => import('../features/future/sheets'), 'future', 'future-uni', 'future-test', 'future-grade', 'future-activity', 'future-essay', 'future-story', 'future-program', 'future-career', 'future-age', 'future-contact', 'future-setup');
from(() => import('../features/gym/sheets'), 'gym-log');
from(() => import('../features/hq/rooms/Armoury'), 'hq-gear');
from(() => import('../features/hq/rooms/Dojo'), 'hq-card', 'hq-cut');
from(() => import('../features/hq/rooms/Infirmary'), 'hq-niggle');
from(() => import('../features/hq/rooms/Lab'), 'hq-experiment');
from(() => import('../features/hq/rooms/Lighthouse'), 'lh-note', 'lh-quote');
from(() => import('../features/hq/rooms/Oath'), 'hq-oath');
from(() => import('../features/hq/rooms/Oracle'), 'hq-prediction');
from(() => import('../features/hq/rooms/Rituals'), 'hq-ritual');
from(() => import('../features/hq/rooms/Vault'), 'hq-capsule', 'hq-capsule-open');
from(() => import('../features/log/ActivityView'), 'log-entry');
from(() => import('../features/maths/sheets'), 'maths', 'maths-sitting', 'maths-problem', 'maths-brief');
from(() => import('../features/media/sheets'), 'md-item');
from(() => import('../features/money/sheets'), 'mn-tx', 'mn-goal', 'mn-save', 'mn-settings');
from(() => import('../features/papers/sheets'), 'paper', 'paper-mistake');
from(() => import('../features/people/sheets'), 'pp-person', 'pp-time', 'pp-gift');
from(() => import('../features/places/sheets'), 'pl-place', 'pl-trip', 'pl-out');
from(() => import('../features/plans/MarathonPanel'), 'plan-week');
from(() => import('../features/reading/sheets'), 'reading', 'reading-book', 'reading-line', 'reading-import');
from(() => import('../features/screen/ScreenChannel'), 'screen');
from(() => import('../features/sleep/SleepSheet'), 'sleep');
from(() => import('../features/sports/RunWindow'), 'run-place');
from(() => import('../features/sports/SportsChannel'), 'sports');
from(() => import('../features/stage/sheets'), 'stage-pick', 'stage-log', 'stage-plan', 'stage-prep');
from(() => import('../features/study/StudyChannel'), 'study', 'study-mark', 'study-topic', 'study-subjects');
from(() => import('../features/tasks/TaskSheet'), 'task');
from(() => import('../features/violin/LogSheet'), 'violin');
from(() => import('../features/violin/PieceSheet'), 'violin-piece', 'violin-pieces');
from(() => import('../features/violin/PracticeRoom'), 'violin-ladder');

/** Whether a sheet of this type can be shown, loaded yet or not. */
export const canOpen = (type: string) => sheetRegistry.has(type) || type in sheetLoaders;
