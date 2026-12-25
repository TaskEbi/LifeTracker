/**
 * Route → screen. Each feature module owns its screen; the shell only looks them up here. Screens load
 * on demand (`lib/onDemand`), so opening the app only has to load Home; the light ones are then fetched
 * quietly in the background (`preloadScreens`), so moving around never waits.
 */
import type { ComponentType } from 'react';
import type { RouteName } from './router';
import { onDemand, preloadAll } from '../lib/onDemand';
import { sheetLoaders } from './sheetLoaders';
import '../features/home/QuickSheet';
import '../features/focus/FocusSheet';

const light = {
  album: onDemand(() => import('../features/album/AlbumView').then((m) => m.AlbumView)),
  progress: onDemand(() => import('../features/progress/ProgressView').then((m) => m.ProgressView)),
  base: onDemand(() => import('../features/hq/HqView').then((m) => m.HqView)),
  study: onDemand(() => import('../features/study/StudyChannel').then((m) => m.StudyChannel)),
  violin: onDemand(() => import('../features/violin/ViolinChannel').then((m) => m.ViolinChannel)),
  calendar: onDemand(() => import('../features/calendar/CalendarView').then((m) => m.CalendarView)),
  tasks: onDemand(() => import('../features/tasks/TasksView').then((m) => m.TasksView)),
  coding: onDemand(() => import('../features/coding/CodingChannel').then((m) => m.CodingChannel)),
  sports: onDemand(() => import('../features/sports/SportsChannel').then((m) => m.SportsChannel)),
  gym: onDemand(() => import('../features/gym/GymChannel').then((m) => m.GymChannel)),
  chess: onDemand(() => import('../features/chess/ChessChannel').then((m) => m.ChessChannel)),
  sleep: onDemand(() => import('../features/sleep/SleepChannel').then((m) => m.SleepChannel)),
  screen: onDemand(() => import('../features/screen/ScreenChannel').then((m) => m.ScreenChannel)),
  settings: onDemand(() => import('../features/settings/SettingsView').then((m) => m.SettingsView)),
  log: onDemand(() => import('../features/log/ActivityView').then((m) => m.ActivityView)),
  bucket: onDemand(() => import('../features/bucket/BucketView').then((m) => m.BucketView)),
  future: onDemand(() => import('../features/future/FutureChannel').then((m) => m.FutureChannel)),
  reading: onDemand(() => import('../features/reading/ReadingChannel').then((m) => m.ReadingChannel)),
  maths: onDemand(() => import('../features/maths/MathsChannel').then((m) => m.MathsChannel)),
  hangar: onDemand(() => import('../features/game/GameView').then((m) => m.GameView)),
  mood: onDemand(() => import('../features/mood/MoodPage').then((m) => m.MoodPage)),
  money: onDemand(() => import('../features/money/MoneyPage').then((m) => m.MoneyPage)),
  people: onDemand(() => import('../features/people/PeoplePage').then((m) => m.PeoplePage)),
  media: onDemand(() => import('../features/media/MediaPage').then((m) => m.MediaPage)),
  places: onDemand(() => import('../features/places/PlacesPage').then((m) => m.PlacesPage)),
  stage: onDemand(() => import('../features/stage/StagePage').then((m) => m.StagePage)),
  honours: onDemand(() => import('../features/cv/HonoursPage').then((m) => m.HonoursPage)),
  cv: onDemand(() => import('../features/cv/CvPage').then((m) => m.CvPage)),
};

export const sectionViews: Partial<Record<RouteName, ComponentType>> = {
  ...light,
  // Motion brings three.js, the Atlas its maps and games: only when opened.
  motion: onDemand(() => import('../features/motion/MotionPage').then((m) => m.default), 'MOTION · loading…'),
  atlas: onDemand(() => import('../features/atlas/AtlasPage').then((m) => m.default), 'ATLAS · unrolling the maps…'),
};

/** The windows opened most from Home and the log button; the rest load with their screens or when asked for. */
const DAILY_SHEETS = ['album-view', 'task', 'event', 'sleep', 'violin', 'gym-log', 'reading', 'maths'];

export const preloadScreens = () => preloadAll([...DAILY_SHEETS.map((t) => sheetLoaders[t]), ...Object.values(light).map((v) => v.preload)]);
