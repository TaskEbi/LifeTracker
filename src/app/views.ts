/** Route → screen. Each feature module owns its screen; the shell only looks them up here. */
import { createElement, lazy, Suspense, type ComponentType } from 'react';
import type { RouteName } from './router';
import '../features/home/QuickSheet';
import '../features/focus/FocusSheet';
import { ViolinChannel } from '../features/violin/ViolinChannel';
import { CalendarView } from '../features/calendar/CalendarView';
import { TasksView } from '../features/tasks/TasksView';
import { SleepChannel } from '../features/sleep/SleepChannel';
import { ScreenChannel } from '../features/screen/ScreenChannel';
import { GymChannel } from '../features/gym/GymChannel';
import { SportsChannel } from '../features/sports/SportsChannel';
import { StudyChannel } from '../features/study/StudyChannel';
import { ChessChannel } from '../features/chess/ChessChannel';
import { CodingChannel } from '../features/coding/CodingChannel';
import { ProgressView } from '../features/progress/ProgressView';
import { SettingsView } from '../features/settings/SettingsView';
import { ActivityView } from '../features/log/ActivityView';
import { BucketView } from '../features/bucket/BucketView';
import { FutureChannel } from '../features/future/FutureChannel';
import { ReadingChannel } from '../features/reading/ReadingChannel';
import { MathsChannel } from '../features/maths/MathsChannel';
import { HqView } from '../features/hq/HqView';
import { GameView } from '../features/game/GameView';
import { AlbumView } from '../features/album/AlbumView';
import { MoodPage } from '../features/mood/MoodPage';
import { MoneyPage } from '../features/money/MoneyPage';
import { PeoplePage } from '../features/people/PeoplePage';
import { MediaPage } from '../features/media/MediaPage';
import { PlacesPage } from '../features/places/PlacesPage';
import { StagePage } from '../features/stage/StagePage';
import { HonoursPage } from '../features/cv/HonoursPage';
import { CvPage } from '../features/cv/CvPage';
import '../features/atlas/theme.css';

/** Motion brings three.js with it, so it loads only when opened. */
const MotionLazy = lazy(() => import('../features/motion/MotionPage'));
const MotionView = () => createElement(Suspense, { fallback: createElement('p', { className: 'i-loading' }, 'MOTION · loading…') }, createElement(MotionLazy));

/** The Atlas brings 195 countries, its maps and its games: its own chunk too. */
const AtlasLazy = lazy(() => import('../features/atlas/AtlasPage'));
const AtlasView = () => createElement(Suspense, { fallback: createElement('p', { className: 'i-loading' }, 'ATLAS · unrolling the maps…') }, createElement(AtlasLazy));

export const sectionViews: Partial<Record<RouteName, ComponentType>> = {
  violin: ViolinChannel,
  calendar: CalendarView,
  tasks: TasksView,
  coding: CodingChannel,
  sports: SportsChannel,
  gym: GymChannel,
  study: StudyChannel,
  chess: ChessChannel,
  sleep: SleepChannel,
  screen: ScreenChannel,
  progress: ProgressView,
  settings: SettingsView,
  log: ActivityView,
  bucket: BucketView,
  future: FutureChannel,
  reading: ReadingChannel,
  maths: MathsChannel,
  base: HqView,
  hangar: GameView,
  album: AlbumView,
  mood: MoodPage,
  money: MoneyPage,
  people: PeoplePage,
  media: MediaPage,
  places: PlacesPage,
  stage: StagePage,
  honours: HonoursPage,
  cv: CvPage,
  motion: MotionView,
  atlas: AtlasView,
};
