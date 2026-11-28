/**
 * Honours and the CV. Two lt_records kinds under the cabinet section: `cv_honour` (an award, prize,
 * result or certificate) and `cv_entry` (a line of the CV: school, an activity, a role, work,
 * volunteering, a project, a course or a skill). An honour can point at the entry it came from.
 * Dates may be a year, a month or a day, since old things are rarely known to the day.
 * Pure functions only; tested in cv.test.ts.
 */
import type { LtRecord } from '../../data/types';

export const HONOUR_KIND = 'cv_honour';
export const ENTRY_KIND = 'cv_entry';

export const FIELDS = ['Academic', 'Maths', 'Science', 'Coding', 'Music', 'Sport', 'Chess', 'Languages', 'Arts', 'Writing', 'Leadership', 'Service', 'Other'] as const;
export type Field = (typeof FIELDS)[number];
export const FIELD_ICON: Record<Field, string> = { Academic: '学', Maths: '数', Science: '理', Coding: '码', Music: '楽', Sport: '走', Chess: '棋', Languages: '語', Arts: '芸', Writing: '筆', Leadership: '導', Service: '援', Other: '他' };

export const LEVELS = ['School', 'Regional', 'National', 'International'] as const;
export type Level = (typeof LEVELS)[number];

export const ENTRY_KINDS = ['education', 'activity', 'leadership', 'work', 'volunteering', 'project', 'programme', 'skill'] as const;
export type EntryKind = (typeof ENTRY_KINDS)[number];
/** The CV's heading for each kind, and what one of them is called. */
export const KIND_LABEL: Record<EntryKind, { many: string; one: string; k: string }> = {
  education: { many: 'Education', one: 'School or qualification', k: '校' },
  activity: { many: 'Activities', one: 'Activity', k: '活' },
  leadership: { many: 'Leadership', one: 'Role', k: '導' },
  work: { many: 'Work experience', one: 'Work', k: '職' },
  volunteering: { many: 'Volunteering', one: 'Volunteering', k: '援' },
  project: { many: 'Projects', one: 'Project', k: '作' },
  programme: { many: 'Courses and programmes', one: 'Course or programme', k: '講' },
  skill: { many: 'Skills and languages', one: 'Skill or language', k: '技' },
};

export const LIMITS = { title: 160, org: 120, role: 80, result: 80, where: 80, note: 2000, link: 400, point: 240, points: 12, key: 80 } as const;

export interface Honour {
  id: string;
  /** The name Claude (or an import) gave it, so the same thing imported again updates it. */
  key: string;
  title: string;
  /** What you got: Gold, 1st, Distinction, Top 5%, Finalist. */
  result: string;
  /** YYYY, YYYY-MM or YYYY-MM-DD. */
  date: string | null;
  field: Field;
  level: Level | null;
  /** Who gave it: UKMT, ABRSM, the school. */
  org: string;
  note: string;
  /** The CV entry it belongs to (its record id), if any. */
  entry: string | null;
  link: string;
  /** One of the best: shown first. */
  fav: boolean;
}

export interface Entry {
  id: string;
  key: string;
  kind: EntryKind;
  title: string;
  org: string;
  /** Your position (Captain, First violin), or for a skill how good (Fluent, Grade 8). */
  role: string;
  where: string;
  start: string | null;
  end: string | null;
  /** Still going: no end date. */
  ongoing: boolean;
  hoursPerWeek: number | null;
  /** The CV's bullet points. */
  points: string[];
  note: string;
  link: string;
  fav: boolean;
}

// ─── reading rows ───────────────────────────────────────────────────────────

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max).trim() : '');
const pick = <T extends string>(v: unknown, list: readonly T[], fallback: T): T => {
  if (typeof v !== 'string') return fallback;
  const hit = list.find((x) => x.toLowerCase() === v.trim().toLowerCase());
  return hit ?? fallback;
};
const DIM = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

/** A year, a month or a day (YYYY, YYYY-MM, YYYY-MM-DD), or null. */
export function fuzzyDate(v: unknown): string | null {
  if (typeof v === 'number' && Number.isInteger(v)) v = String(v);
  if (typeof v !== 'string') return null;
  const m = /^(\d{4})(?:-(\d{2})(?:-(\d{2}))?)?$/.exec(v.trim());
  if (!m) return null;
  const y = Number(m[1]);
  if (y < 1900 || y > 2200) return null;
  if (m[2] == null) return m[1];
  const mo = Number(m[2]);
  if (mo < 1 || mo > 12) return null;
  if (m[3] == null) return `${m[1]}-${m[2]}`;
  const d = Number(m[3]);
  if (d < 1 || d > DIM[mo - 1]) return null;
  return `${m[1]}-${m[2]}-${m[3]}`;
}

const hours = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v > 0 && v <= 100 ? Math.round(v * 2) / 2 : null);
const points = (v: unknown) =>
  (Array.isArray(v) ? v : typeof v === 'string' ? v.split('\n') : [])
    .map((p) => str(typeof p === 'string' ? p.replace(/^\s*[-•*]\s*/, '') : '', LIMITS.point))
    .filter(Boolean)
    .slice(0, LIMITS.points);

export function honourOf(r: LtRecord): Honour | null {
  const d = (r.data ?? {}) as Record<string, unknown>;
  const title = str(d.title, LIMITS.title);
  if (r.kind !== HONOUR_KIND || !title) return null;
  return {
    id: r.id,
    key: str(d.key, LIMITS.key),
    title,
    result: str(d.result, LIMITS.result),
    date: fuzzyDate(d.date),
    field: pick(d.field, FIELDS, 'Other'),
    level: typeof d.level === 'string' && d.level ? pick(d.level, LEVELS, 'School') : null,
    org: str(d.org, LIMITS.org),
    note: str(d.note, LIMITS.note),
    entry: typeof d.entry === 'string' && d.entry ? d.entry : null,
    link: str(d.link, LIMITS.link),
    fav: !!d.fav,
  };
}

export function entryOf(r: LtRecord): Entry | null {
  const d = (r.data ?? {}) as Record<string, unknown>;
  const title = str(d.title, LIMITS.title);
  if (r.kind !== ENTRY_KIND || !title) return null;
  const end = fuzzyDate(d.end);
  return {
    id: r.id,
    key: str(d.key, LIMITS.key),
    kind: pick(d.kind, ENTRY_KINDS, 'activity'),
    title,
    org: str(d.org, LIMITS.org),
    role: str(d.role, LIMITS.role),
    where: str(d.where, LIMITS.where),
    start: fuzzyDate(d.start),
    end,
    ongoing: !end && !!d.ongoing,
    hoursPerWeek: hours(d.hoursPerWeek),
    points: points(d.points),
    note: str(d.note, LIMITS.note),
    link: str(d.link, LIMITS.link),
    fav: !!d.fav,
  };
}

/** What a row stores: everything but the id. */
export const honourData = ({ id: _id, ...h }: Honour) => h;
export const entryData = ({ id: _id, ...e }: Entry) => e;

// ─── dates ──────────────────────────────────────────────────────────────────

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "2026", "Nov 2026" or "14 Nov 2026". */
export function dateLabel(d: string | null): string {
  if (!d) return '';
  const [y, m, day] = d.split('-');
  if (!m) return y;
  const mon = MONTHS[Number(m) - 1];
  return day ? `${Number(day)} ${mon} ${y}` : `${mon} ${y}`;
}

/** "Sep 2023 – now", "2024 – 2025", "2024", or "". */
export function spanLabel(e: Pick<Entry, 'start' | 'end' | 'ongoing'>): string {
  const a = dateLabel(e.start);
  const b = e.ongoing ? 'now' : dateLabel(e.end);
  if (!a) return b && b !== 'now' ? b : e.ongoing ? 'ongoing' : '';
  if (!b || b === a) return a;
  return `${a} – ${b}`;
}

/** Sortable: a year alone sorts before the months of that year. */
export const dateKey = (d: string | null) => (d ? d.padEnd(10, '-0') : '');

/** Newest first; undated last. */
export function byDateDesc<T>(list: T[], at: (x: T) => string | null): T[] {
  return [...list].sort((a, b) => {
    const x = dateKey(at(a));
    const y = dateKey(at(b));
    if (!x !== !y) return x ? -1 : 1;
    return y.localeCompare(x);
  });
}

/** Entries newest first: ongoing ones, then by when they ended, then started. */
export function sortEntries(list: Entry[]): Entry[] {
  return [...list].sort((a, b) => {
    if (a.ongoing !== b.ongoing) return a.ongoing ? -1 : 1;
    const x = dateKey(a.end ?? a.start);
    const y = dateKey(b.end ?? b.start);
    if (!x !== !y) return x ? -1 : 1;
    return y.localeCompare(x) || dateKey(b.start).localeCompare(dateKey(a.start)) || a.title.localeCompare(b.title);
  });
}

// ─── the wall ───────────────────────────────────────────────────────────────

export interface HonourYear {
  /** The year, or '' for undated. */
  year: string;
  list: Honour[];
}
export function honoursByYear(list: Honour[]): HonourYear[] {
  const out: HonourYear[] = [];
  for (const h of byDateDesc(list, (x) => x.date)) {
    const year = h.date?.slice(0, 4) ?? '';
    const last = out[out.length - 1];
    if (last && last.year === year) last.list.push(h);
    else out.push({ year, list: [h] });
  }
  return out;
}

export interface HonourStats {
  total: number;
  byLevel: Record<Level, number>;
  byField: { field: Field; n: number }[];
  /** First and last year, if any are dated. */
  span: [string, string] | null;
}
export function honourStats(list: Honour[]): HonourStats {
  const byLevel = Object.fromEntries(LEVELS.map((l) => [l, 0])) as Record<Level, number>;
  const fields = new Map<Field, number>();
  const years: string[] = [];
  for (const h of list) {
    if (h.level) byLevel[h.level]++;
    fields.set(h.field, (fields.get(h.field) ?? 0) + 1);
    if (h.date) years.push(h.date.slice(0, 4));
  }
  years.sort();
  return {
    total: list.length,
    byLevel,
    byField: [...fields].map(([field, n]) => ({ field, n })).sort((a, b) => b.n - a.n || FIELDS.indexOf(a.field) - FIELDS.indexOf(b.field)),
    span: years.length ? [years[0], years[years.length - 1]] : null,
  };
}

/** "Gold · Senior Maths Challenge" style one-liner. */
export const honourLine = (h: Honour) => [h.result, h.title].filter(Boolean).join(' · ');

// ─── the CV as text ─────────────────────────────────────────────────────────

/** The whole CV as plain text, to paste into a form or a document. */
export function cvText(entries: Entry[], honours: Honour[], name = ''): string {
  const out: string[] = [];
  if (name.trim()) out.push(name.trim().toUpperCase(), '');
  for (const kind of ENTRY_KINDS) {
    const list = sortEntries(entries.filter((e) => e.kind === kind));
    if (!list.length) continue;
    out.push(KIND_LABEL[kind].many.toUpperCase());
    for (const e of list) {
      const head = kind === 'skill' ? [e.title, e.role].filter(Boolean).join(': ') : [e.role, e.title].filter(Boolean).join(', ');
      const org = kind === 'skill' ? '' : [e.org, e.where].filter(Boolean).join(', ');
      const span = spanLabel(e);
      out.push([head, org].filter(Boolean).join(' · ') + (span ? ` (${span})` : ''));
      if (e.hoursPerWeek) out.push(`  ${e.hoursPerWeek} h a week`);
      for (const p of e.points) out.push(`  • ${p}`);
    }
    out.push('');
  }
  const hs = byDateDesc(honours, (h) => h.date);
  if (hs.length) {
    out.push('HONOURS AND AWARDS');
    for (const h of hs) {
      const tail = [h.org, h.level ? `${h.level.toLowerCase()} level` : ''].filter(Boolean).join(', ');
      out.push(`${h.date ? `${dateLabel(h.date)}  ` : ''}${honourLine(h)}${tail ? ` (${tail})` : ''}`);
    }
    out.push('');
  }
  return out.join('\n').trim() + '\n';
}
