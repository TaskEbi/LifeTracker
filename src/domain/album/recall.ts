/**
 * Looking back through the Album: flashbacks (a week, a month, 100 days, years ago), finding a photo by
 * its words or its date, a memory picked at random, and the months that are finished and have a reel.
 * Pure logic; the screens are in src/features/album and the Home card reads `flashbacks`.
 */
import { addDays, isDate, longDay, monthEnd } from '../log/dates';
import { coverOf, MONTH_NAMES, onThisDay, type AlbumDay, type Shot } from './album';

export interface Flashback {
  /** "A year ago", "100 days ago"… */
  label: string;
  date: string;
  day: AlbumDay;
}

const filled = (d: AlbumDay | undefined): d is AlbumDay => !!d && !!(d.face || d.memories.length);

/** The same day `n` months back, or that month's last day when it is shorter. */
export function monthsBack(date: string, n: number): string {
  const m = Number(date.slice(0, 4)) * 12 + Number(date.slice(5, 7)) - 1 - n;
  const month = `${Math.floor(m / 12)}-${String((m % 12) + 1).padStart(2, '0')}`;
  const same = `${month}-${date.slice(8)}`;
  return isDate(same) ? same : monthEnd(`${month}-01`);
}

/** Days worth looking back at from today, the furthest first. */
export function flashbacks(days: Map<string, AlbumDay>, today: string): Flashback[] {
  const out: Flashback[] = onThisDay(days, today)
    .map(({ years, day }) => ({ label: years === 1 ? 'A year ago' : `${years} years ago`, date: day.date, day }))
    .reverse();
  const near: [string, string][] = [
    ['Six months ago', monthsBack(today, 6)],
    ['100 days ago', addDays(today, -100)],
    ['A month ago', monthsBack(today, 1)],
    ['A week ago', addDays(today, -7)],
  ];
  for (const [label, date] of near) {
    const day = days.get(date);
    if (filled(day)) out.push({ label, date, day });
  }
  return out;
}

export type FindKind = 'all' | 'fav' | 'words' | 'video' | 'face';

/** Everything a photo can be found by, in lower case: its words, its date in full, the month and the year. */
const haystack = (s: Shot) => `${s.caption} ${longDay(s.date)} ${MONTH_NAMES[Number(s.date.slice(5, 7)) - 1]} ${s.date} ${s.role === 'face' ? 'face' : s.video ? 'video' : 'memory'}`.toLowerCase();

/** Photos that match every word typed (start of a word is enough), newest first. */
export function findShots(shots: Shot[], query: string, kind: FindKind = 'all'): Shot[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return shots
    .filter((s) => (kind === 'fav' ? s.fav : kind === 'words' ? !!s.caption : kind === 'video' ? s.video : kind === 'face' ? s.role === 'face' : true))
    .filter((s) => {
      if (!words.length) return true;
      const hay = haystack(s);
      return words.every((w) => hay.startsWith(w) || hay.includes(` ${w}`) || (w.length > 2 && s.caption.toLowerCase().includes(w)));
    })
    .sort((a, b) => b.date.localeCompare(a.date) || b.at.localeCompare(a.at) || b.seq - a.seq);
}

/** A memory from before today, picked by `roll` (0 to 1); never the one just shown if there's another. */
export function pickMemory(shots: Shot[], today: string, roll: number, not?: string): Shot | null {
  const pool = shots.filter((s) => s.role === 'memory' && s.date < today).sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
  const rest = pool.length > 1 ? pool.filter((s) => s.id !== not) : pool;
  return rest.length ? rest[Math.min(rest.length - 1, Math.floor(roll * rest.length))] : null;
}

/** All of one day's photos in the order they're looked at: the face, then the memories. */
export const dayShots = (day: AlbumDay | undefined): Shot[] => (day ? [...(day.face ? [day.face] : []), ...day.memories] : []);

// ─── month reels ────────────────────────────────────────────────────────────

/** Fewer days than this on film and a month has no reel of its own. */
export const MONTH_REEL_MIN = 3;

export interface MonthOnFilm {
  /** YYYY-MM */
  id: string;
  name: string;
  year: number;
  days: number;
  photos: number;
  cover: Shot | null;
  /** The month is over and has enough in it. */
  open: boolean;
}

/** The part of the album inside one month ("2026-11"). */
export const daysOfMonth = (days: Map<string, AlbumDay>, month: string): Map<string, AlbumDay> => new Map([...days].filter(([d]) => d.startsWith(`${month}-`)));

/** Every month with anything in it, newest first. */
export function monthsOnFilm(days: Map<string, AlbumDay>, today: string): MonthOnFilm[] {
  const by = new Map<string, AlbumDay[]>();
  for (const d of days.values()) if (filled(d) && d.date <= today) by.set(d.date.slice(0, 7), [...(by.get(d.date.slice(0, 7)) ?? []), d]);
  return [...by.entries()]
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([id, list]) => {
      const sorted = [...list].sort((a, b) => a.date.localeCompare(b.date));
      const covers = sorted.map((d) => coverOf(d)).filter((s): s is Shot => !!s);
      return {
        id,
        name: MONTH_NAMES[Number(id.slice(5)) - 1],
        year: Number(id.slice(0, 4)),
        days: list.length,
        photos: list.reduce((n, d) => n + dayShots(d).length, 0),
        cover: covers.find((s) => s.fav) ?? covers.find((s) => s.star) ?? covers[0] ?? sorted.at(-1)?.face ?? null,
        open: list.length >= MONTH_REEL_MIN && today > monthEnd(`${id}-01`),
      };
    });
}

/** One picture a day for a month's poster: the cover memory, else the face. At most `max`, spread over the month. */
export function posterPicks(days: Map<string, AlbumDay>, month: string, max = 12): Shot[] {
  const all = [...daysOfMonth(days, month).values()].sort((a, b) => a.date.localeCompare(b.date));
  const tiles = all.map((d) => coverOf(d) ?? d.face).filter((s): s is Shot => !!s);
  if (tiles.length <= max) return tiles;
  const loved = tiles.filter((s) => s.fav || s.star).slice(0, max);
  const rest = tiles.filter((s) => !loved.includes(s));
  const need = max - loved.length;
  const spread = Array.from({ length: need }, (_, i) => rest[Math.floor((i * rest.length) / need)]);
  return [...loved, ...spread].sort((a, b) => a.date.localeCompare(b.date));
}

/** Columns and rows that fill a tall poster with `n` pictures and leave no hole (the last row stretches). */
export function posterRows(n: number): number[] {
  if (n <= 0) return [];
  if (n <= 2) return Array<number>(n).fill(1);
  const cols = n <= 8 ? 2 : 3;
  const rows: number[] = [];
  let left = n;
  // a big picture leads when the grid would otherwise end on a single one
  if (left % cols === 1) {
    rows.push(1);
    left--;
  }
  while (left > 0) {
    rows.push(Math.min(cols, left));
    left -= cols;
  }
  return rows;
}
