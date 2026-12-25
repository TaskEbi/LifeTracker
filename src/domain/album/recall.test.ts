import { describe, expect, it } from 'vitest';
import { byDay, shotOf, type Shot } from './album';
import { daysOfMonth, dayShots, findShots, flashbacks, monthsOnFilm, pickMemory, posterPicks, posterRows } from './recall';

let n = 0;
const shot = (date: string, role: Shot['role'] = 'memory', extra: Partial<Shot> = {}): Shot => ({
  id: `s${String(++n).padStart(4, '0')}`, date, role, path: `local:${n}`, thumb: null, caption: '', star: false, fav: false, at: `${date}T12:00:00.000Z`, seq: n, video: false, dur: 0, ...extra,
});

describe('flashbacks', () => {
  it('looks a week, a month, 100 days, six months and years back, furthest first, and skips empty days', () => {
    const days = byDay([shot('2025-12-25'), shot('2023-12-25', 'face'), shot('2026-12-18'), shot('2026-09-16'), shot('2026-06-25'), shot('2026-11-24')]);
    expect(flashbacks(days, '2026-12-25').map((f) => [f.label, f.date])).toEqual([
      ['3 years ago', '2023-12-25'],
      ['A year ago', '2025-12-25'],
      ['Six months ago', '2026-06-25'],
      ['100 days ago', '2026-09-16'],
      ['A week ago', '2026-12-18'],
    ]);
    expect(flashbacks(new Map(), '2026-12-25')).toEqual([]);
  });
  it('keeps to the last day of a shorter month', () => {
    const days = byDay([shot('2026-02-28')]);
    expect(flashbacks(days, '2026-03-31').map((f) => f.date)).toEqual(['2026-02-28']);
  });
});

describe('finding a photo', () => {
  const a = shot('2026-10-14', 'memory', { caption: 'Sunset from the bridge', fav: true });
  const b = shot('2026-11-04', 'memory', { caption: 'Noodles after practice', video: true });
  const c = shot('2026-11-05', 'face');
  const d = shot('2025-10-01', 'memory', { star: true });
  const all = [a, b, c, d];
  it('by its words, its date, or both, newest first', () => {
    expect(findShots(all, 'sunset')).toEqual([a]);
    expect(findShots(all, 'BRIDGE sun')).toEqual([a]);
    expect(findShots(all, 'october')).toEqual([a, d]);
    expect(findShots(all, 'october 2026')).toEqual([a]);
    expect(findShots(all, '2026-11')).toEqual([c, b]);
    expect(findShots(all, 'nothing like it')).toEqual([]);
    expect(findShots(all, '  ')).toEqual([c, b, a, d]);
  });
  it('narrows to favourites, words, videos or faces', () => {
    expect(findShots(all, '', 'fav')).toEqual([a]);
    expect(findShots(all, '', 'words')).toEqual([b, a]);
    expect(findShots(all, '', 'video')).toEqual([b]);
    expect(findShots(all, '', 'face')).toEqual([c]);
  });
  it('picks a memory from before today, never the same one twice running', () => {
    expect(pickMemory([a, b, c], '2026-11-04', 0.99)).toBe(a);
    expect(pickMemory([a, b, d], '2026-12-01', 0, d.id)).toBe(a);
    expect(pickMemory([a, b, d], '2026-12-01', 1)).toBe(b);
    expect(pickMemory([a], '2026-12-01', 0.5, a.id)).toBe(a);
    expect(pickMemory([c], '2026-12-01', 0.5)).toBeNull();
  });
});

describe('months on film', () => {
  it('a month has a reel once it is over and has enough days', () => {
    const days = byDay([shot('2026-11-01'), shot('2026-11-02', 'face'), shot('2026-11-30', 'memory', { fav: true }), shot('2026-10-05'), shot('2026-12-01'), shot('2026-12-02'), shot('2026-12-03')]);
    const m = monthsOnFilm(days, '2026-12-25');
    expect(m.map((x) => [x.id, x.name, x.days, x.photos, x.open])).toEqual([
      ['2026-12', 'December', 3, 3, false],
      ['2026-11', 'November', 3, 3, true],
      ['2026-10', 'October', 1, 1, false],
    ]);
    expect(m[1].cover?.fav).toBe(true);
    expect(monthsOnFilm(days, '2026-11-30').find((x) => x.id === '2026-11')?.open).toBe(false);
    expect([...daysOfMonth(days, '2026-11').keys()].sort()).toEqual(['2026-11-01', '2026-11-02', '2026-11-30']);
  });
  it('a poster takes one picture a day, keeps the loved ones and fills its rows', () => {
    const shots = Array.from({ length: 28 }, (_, i) => shot(`2026-11-${String(i + 1).padStart(2, '0')}`, 'memory', { fav: i === 6 }));
    const picks = posterPicks(byDay(shots), '2026-11');
    expect(picks).toHaveLength(12);
    expect(new Set(picks.map((p) => p.id)).size).toBe(12);
    expect(picks.some((p) => p.fav)).toBe(true);
    expect(picks.map((p) => p.date)).toEqual([...picks.map((p) => p.date)].sort());
    for (let k = 0; k <= 12; k++) expect(posterRows(k).reduce((x, y) => x + y, 0)).toBe(k);
    expect(posterRows(7)).toEqual([1, 2, 2, 2]);
    expect(posterRows(10)).toEqual([1, 3, 3, 3]);
  });
  it('a day is looked at face first', () => {
    const m = shot('2026-11-04');
    const f = shot('2026-11-04', 'face');
    expect(dayShots(byDay([m, f]).get('2026-11-04'))).toEqual([f, m]);
    expect(dayShots(undefined)).toEqual([]);
  });
});

it('a row from before favourites reads as not one', () => {
  expect(shotOf({ id: 'x', data: { date: '2026-11-04', role: 'memory', path: 'p' }, created_at: '2026-11-04T00:00:00Z' })!.fav).toBe(false);
});
