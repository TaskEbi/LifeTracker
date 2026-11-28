import { describe, expect, it } from 'vitest';
import type { LtRecord } from '../../data/types';
import { exportJson, extractJson, planImport, slug } from './importer';
import { byDateDesc, cvText, dateLabel, entryOf, fuzzyDate, honourOf, honoursByYear, honourStats, sortEntries, spanLabel, type Entry, type Honour } from './model';

const rec = (kind: string, data: Record<string, unknown>, id = 'r', deleted = false): LtRecord => ({ id, section: 'cabinet', kind, data, sort_order: 0, archived_at: null, created_at: '', updated_at: '', deleted_at: deleted ? 'x' : null });
const idFor = (ns: string, key: string) => `${ns}/${key}`;
const h = (p: Partial<Honour>): Honour => ({ id: p.title ?? 'h', key: '', title: 'x', result: '', date: null, field: 'Other', level: null, org: '', note: '', entry: null, link: '', fav: false, ...p });
const e = (p: Partial<Entry>): Entry => ({ id: p.title ?? 'e', key: '', kind: 'activity', title: 'x', org: '', role: '', where: '', start: null, end: null, ongoing: false, hoursPerWeek: null, points: [], note: '', link: '', fav: false, ...p });

describe('cv model', () => {
  it('reads fuzzy dates', () => {
    expect(fuzzyDate('2025')).toBe('2025');
    expect(fuzzyDate(2025)).toBe('2025');
    expect(fuzzyDate('2025-10')).toBe('2025-10');
    expect(fuzzyDate('2024-02-29')).toBe('2024-02-29');
    expect(fuzzyDate('2025-13')).toBeNull();
    expect(fuzzyDate('2025-02-31')).toBeNull();
    expect(fuzzyDate('Oct 2025')).toBeNull();
    expect(dateLabel('2025')).toBe('2025');
    expect(dateLabel('2025-10')).toBe('Oct 2025');
    expect(dateLabel('2025-10-04')).toBe('4 Oct 2025');
  });

  it('reads rows defensively', () => {
    expect(honourOf(rec('cv_honour', { title: 'SMC', result: 'Gold', field: 'maths', level: 'national', date: '2025-10' }))).toMatchObject({ field: 'Maths', level: 'National', date: '2025-10' });
    expect(honourOf(rec('cv_honour', { title: 'X', field: 'Juggling', level: 'Galactic' }))).toMatchObject({ field: 'Other', level: 'School' });
    expect(honourOf(rec('cv_honour', { title: ' ' }))).toBeNull();
    expect(honourOf(rec('cv_entry', { title: 'X' }))).toBeNull();
    const en = entryOf(rec('cv_entry', { title: 'Orchestra', kind: 'Activity', start: '2023-09', ongoing: true, points: ['- Led the seconds', '', '• Tour'], hoursPerWeek: 3.3 }))!;
    expect(en).toMatchObject({ kind: 'activity', ongoing: true, points: ['Led the seconds', 'Tour'], hoursPerWeek: 3.5 });
    expect(entryOf(rec('cv_entry', { title: 'X', end: '2024', ongoing: true }))!.ongoing).toBe(false);
  });

  it('labels spans', () => {
    expect(spanLabel({ start: '2023-09', end: null, ongoing: true })).toBe('Sep 2023 – now');
    expect(spanLabel({ start: '2024', end: '2025', ongoing: false })).toBe('2024 – 2025');
    expect(spanLabel({ start: '2024', end: '2024', ongoing: false })).toBe('2024');
    expect(spanLabel({ start: null, end: null, ongoing: true })).toBe('ongoing');
    expect(spanLabel({ start: null, end: null, ongoing: false })).toBe('');
  });

  it('sorts newest first, a bare year before its months, undated last', () => {
    const list = [h({ title: 'a', date: '2025-03' }), h({ title: 'b', date: null }), h({ title: 'c', date: '2025' }), h({ title: 'd', date: '2026-01-02' })];
    expect(byDateDesc(list, (x) => x.date).map((x) => x.title)).toEqual(['d', 'a', 'c', 'b']);
    expect(honoursByYear(list).map((y) => [y.year, y.list.length])).toEqual([['2026', 1], ['2025', 2], ['', 1]]);
    const es = [e({ title: 'old', start: '2020', end: '2021' }), e({ title: 'now', start: '2019', ongoing: true }), e({ title: 'mid', start: '2022', end: '2024-06' })];
    expect(sortEntries(es).map((x) => x.title)).toEqual(['now', 'mid', 'old']);
  });

  it('counts honours', () => {
    const s = honourStats([h({ level: 'National', field: 'Maths', date: '2024' }), h({ level: 'National', field: 'Music', date: '2022-05' }), h({ field: 'Maths' })]);
    expect(s.total).toBe(3);
    expect(s.byLevel.National).toBe(2);
    expect(s.byField[0]).toEqual({ field: 'Maths', n: 2 });
    expect(s.span).toEqual(['2022', '2024']);
  });

  it('writes the CV as text', () => {
    const text = cvText(
      [e({ title: 'School orchestra', role: 'Leader', org: 'Example School', start: '2023-09', ongoing: true, points: ['Led 40 players'] }), e({ kind: 'skill', title: 'Japanese', role: 'Fluent' })],
      [h({ title: 'Senior Maths Challenge', result: 'Gold', date: '2025-10', org: 'UKMT', level: 'National' })],
      'Sam',
    );
    expect(text).toContain('SAM\n');
    expect(text).toContain('ACTIVITIES\nLeader, School orchestra · Example School (Sep 2023 – now)\n  • Led 40 players');
    expect(text).toContain('SKILLS AND LANGUAGES\nJapanese: Fluent');
    expect(text).toContain('HONOURS AND AWARDS\nOct 2025  Gold · Senior Maths Challenge (UKMT, national level)');
  });
});

describe('cv import', () => {
  const block = {
    entries: [{ key: 'Maths Club', kind: 'activity', title: 'Maths club', start: 2024, end: 'now', bullets: ['Ran sessions'] }],
    honours: [
      { key: 'smc-2025', name: 'Senior Maths Challenge', award: 'Gold', date: '2025-10', field: 'Maths', level: 'National', entry: 'maths-club' },
      { title: 'Grade 8 violin', result: 'Distinction', date: 'last year' },
      { result: 'no title' },
    ],
  };

  it('finds the JSON in what was pasted', () => {
    expect(extractJson('Here you go:\n```json\n{"a":1}\n```\nthanks')).toEqual({ a: 1 });
    expect(extractJson('sure! {"a":2} done')).toEqual({ a: 2 });
    expect(() => extractJson('nothing here')).toThrow();
    expect(slug('  Maths Club! ')).toBe('maths-club');
  });

  it('plans new rows, links honours to entries and reports problems', () => {
    const p = planImport(JSON.stringify(block), [], idFor);
    expect(p.rows.map((r) => [r.kind, r.id, r.isNew])).toEqual([
      ['cv_entry', 'cv:entry/maths-club', true],
      ['cv_honour', 'cv:honour/smc-2025', true],
      ['cv_honour', 'cv:honour/grade-8-violin-last-year', true],
    ]);
    expect(p.rows[0].data).toMatchObject({ key: 'maths-club', start: '2024', end: null, ongoing: true, points: ['Ran sessions'] });
    expect(p.rows[1].data).toMatchObject({ title: 'Senior Maths Challenge', result: 'Gold', entry: 'cv:entry/maths-club' });
    expect(p.problems).toEqual([expect.stringContaining('the date "last year"'), 'Honour 3: no title.']);
  });

  it('pasting the same block again updates, and missing fields are kept', () => {
    const first = planImport(JSON.stringify(block), [], idFor);
    const saved = first.rows.map((r) => rec(r.kind, r.data, r.id));
    const again = planImport(JSON.stringify(block), saved, idFor);
    expect(again.rows.every((r) => !r.isNew)).toBe(true);
    const fix = planImport(JSON.stringify({ honours: [{ key: 'smc-2025', result: 'Gold, best in school' }] }), saved, idFor);
    expect(fix.rows).toHaveLength(1);
    expect(fix.rows[0].data).toMatchObject({ title: 'Senior Maths Challenge', result: 'Gold, best in school', level: 'National', entry: 'cv:entry/maths-club' });
  });

  it('updates rows made in the app by id, links by id, and removes', () => {
    const existing = [rec('cv_honour', { title: 'Made in app', fav: true }, 'uuid-1'), rec('cv_entry', { title: 'Choir', kind: 'activity' }, 'uuid-2'), rec('cv_entry', { title: 'Gone', key: 'gone' }, 'uuid-3')];
    const p = planImport(JSON.stringify({ honours: [{ id: 'uuid-1', result: '2nd', entry: 'uuid-2' }], remove: ['gone', 'nope'] }), existing, idFor);
    expect(p.rows).toEqual([expect.objectContaining({ id: 'uuid-1', isNew: false, data: expect.objectContaining({ title: 'Made in app', result: '2nd', fav: true, entry: 'uuid-2' }) })]);
    expect(p.removes).toEqual([{ id: 'uuid-3', label: 'Gone' }]);
    expect(p.problems).toEqual(['Remove: nothing called "nope".']);
  });

  it('a deleted row imported again comes back fresh', () => {
    const existing = [rec('cv_honour', { title: 'Old', key: 'x', note: 'stale' }, 'cv:honour/x', true)];
    const p = planImport(JSON.stringify({ honours: [{ key: 'x', title: 'New' }] }), existing, idFor);
    expect(p.rows[0]).toMatchObject({ id: 'cv:honour/x', isNew: true });
    expect(p.rows[0].data.note).toBeUndefined();
  });

  it('rejects what isn’t JSON, takes a bare list as honours', () => {
    expect(planImport('hello', [], idFor).problems[0]).toMatch(/isn’t JSON/);
    expect(planImport('[{"title":"A"}]', [], idFor).rows).toHaveLength(1);
    expect(planImport('{}', [], idFor).problems[0]).toMatch(/Nothing to add/);
  });

  it('exports what imports back unchanged', () => {
    const hs = [h({ id: 'h1', title: 'SMC', result: 'Gold', date: '2025-10', field: 'Maths', fav: true })];
    const es = [e({ id: 'e1', title: 'Orchestra', start: '2023', ongoing: true, points: ['a'] })];
    const out = exportJson(hs, es);
    expect(JSON.parse(out).honours[0]).toEqual({ id: 'h1', title: 'SMC', result: 'Gold', date: '2025-10', field: 'Maths', fav: true });
    const existing = [rec('cv_honour', { title: 'SMC', result: 'Gold', date: '2025-10', field: 'Maths', fav: true }, 'h1'), rec('cv_entry', { title: 'Orchestra', start: '2023', ongoing: true, points: ['a'], kind: 'activity' }, 'e1')];
    const p = planImport(out, existing, idFor);
    expect(p.rows.map((r) => [r.id, r.isNew])).toEqual([['e1', false], ['h1', false]]);
    expect(p.problems).toEqual([]);
  });
});
