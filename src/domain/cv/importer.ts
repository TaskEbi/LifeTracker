/**
 * Adding honours and CV entries in bulk: Claude (or anyone) writes a block of JSON, it is pasted
 * into the app, checked and previewed, then saved. The format is in docs/cv-import.md. Nothing
 * goes through the repository, which is public.
 *
 *   { "honours": [ { "key": "ukmt-smc-2025", "title": "Senior Maths Challenge", "result": "Gold", "date": "2025-10", … } ],
 *     "entries": [ { "key": "school-orchestra", "kind": "activity", "title": "School orchestra", "start": "2023-09", "ongoing": true, … } ],
 *     "remove":  [ "old-key-or-id" ] }
 *
 * Each item is found by `id` (from an export), else by `key`, else by its title and date, so
 * pasting the same block twice changes nothing. Fields left out of an item keep what the saved
 * row has, so a block can correct one field. An honour's `entry` may name an entry's key or id.
 * Pure: the caller passes how ids are made (pairId).
 */
import { ENTRY_KIND, entryOf, HONOUR_KIND, honourOf, LIMITS, type Entry, type Honour } from './model';
import type { LtRecord } from '../../data/types';

export type IdFor = (ns: string, key: string) => string;
export const HONOUR_NS = 'cv:honour';
export const ENTRY_NS = 'cv:entry';

export interface PlannedRow {
  id: string;
  kind: typeof HONOUR_KIND | typeof ENTRY_KIND;
  data: Record<string, unknown>;
  isNew: boolean;
  /** For the preview. */
  label: string;
}
export interface ImportPlan {
  rows: PlannedRow[];
  removes: { id: string; label: string }[];
  /** Items skipped, and why. */
  problems: string[];
}

const HONOUR_FIELDS = ['key', 'title', 'result', 'date', 'field', 'level', 'org', 'note', 'entry', 'link', 'fav'] as const;
const ENTRY_FIELDS = ['key', 'kind', 'title', 'org', 'role', 'where', 'start', 'end', 'ongoing', 'hoursPerWeek', 'points', 'note', 'link', 'fav'] as const;
/** Other names an item's fields may come under. */
const ALIASES: Record<string, string> = { name: 'title', award: 'result', place: 'result', placement: 'result', when: 'date', category: 'field', issuer: 'org', organisation: 'org', organization: 'org', description: 'note', desc: 'note', url: 'link', highlight: 'fav', star: 'fav', type: 'kind', position: 'role', from: 'start', to: 'end', until: 'end', hours: 'hoursPerWeek', bullets: 'points', activity: 'entry', location: 'where' };

export const slug = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, LIMITS.key);

/** The JSON inside whatever was pasted: a ```json fence, or text around the object. */
export function extractJson(text: string): unknown {
  const fence = /```(?:json)?\s*([\s\S]*?)```/i.exec(text);
  const body = (fence ? fence[1] : text).trim();
  try {
    return JSON.parse(body);
  } catch {
    const a = body.indexOf('{');
    const b = body.lastIndexOf('}');
    if (a >= 0 && b > a) return JSON.parse(body.slice(a, b + 1));
    throw new Error('not JSON');
  }
}

function normalise(item: Record<string, unknown>, allowed: readonly string[]): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k0, v] of Object.entries(item)) {
    const k = allowed.includes(k0) ? k0 : ALIASES[k0];
    if (k && allowed.includes(k) && !(k in out && !allowed.includes(k0))) out[k] = v;
  }
  if (typeof out.date === 'number') out.date = String(out.date);
  if (typeof out.start === 'number') out.start = String(out.start);
  if (typeof out.end === 'number') out.end = String(out.end);
  if (out.end === 'now' || out.end === 'present') {
    out.end = null;
    out.ongoing = true;
  }
  return out;
}

const fakeRow = (id: string, kind: string, data: Record<string, unknown>): LtRecord => ({ id, section: 'cabinet', kind, data, sort_order: 0, archived_at: null, created_at: '', updated_at: '', deleted_at: null });

export function planImport(text: string, existing: LtRecord[], idFor: IdFor): ImportPlan {
  let raw: unknown;
  try {
    raw = extractJson(text);
  } catch {
    return { rows: [], removes: [], problems: ['That isn’t JSON. Paste the whole block, from the first { to the last }.'] };
  }
  if (Array.isArray(raw)) raw = { honours: raw };
  if (!raw || typeof raw !== 'object') return { rows: [], removes: [], problems: ['Expected an object with "honours" and/or "entries".'] };
  const o = raw as Record<string, unknown>;
  const list = (v: unknown) => (Array.isArray(v) ? v : []);
  const honours = [...list(o.honours), ...list(o.honors), ...list(o.achievements), ...list(o.awards)];
  const entries = [...list(o.entries), ...list(o.cv), ...list(o.activities), ...list(o.resume)];
  const problems: string[] = [];
  if (!honours.length && !entries.length && !list(o.remove).length) problems.push('Nothing to add: the block has no "honours", "entries" or "remove".');

  const live = existing.filter((r) => !r.deleted_at);
  const byId = new Map(existing.map((r) => [r.id, r]));
  const rows: PlannedRow[] = [];
  const planned = new Map<string, PlannedRow>();

  // Entries first, so honours can point at entries in the same block.
  const entryIds = new Map<string, string>();
  for (const r of live) if (r.kind === ENTRY_KIND && typeof r.data.key === 'string' && r.data.key) entryIds.set(String(r.data.key), r.id);

  const place = (kind: PlannedRow['kind'], ns: string, item: Record<string, unknown>, n: number, what: string) => {
    const id0 = typeof item.id === 'string' ? item.id : '';
    const key0 = typeof item.key === 'string' ? slug(item.key) : '';
    const title = typeof item.title === 'string' ? item.title.trim() : '';
    const sameKey = key0 ? live.find((r) => r.kind === kind && r.data.key === key0) : undefined;
    const prevRow = (id0 && byId.get(id0)?.kind === kind ? byId.get(id0) : undefined) ?? sameKey;
    if (!prevRow && !title) {
      problems.push(`${what} ${n}: no title.`);
      return null;
    }
    const key = key0 || (prevRow?.data.key as string) || slug(`${title} ${String(item.date ?? item.start ?? '')}`);
    const id = prevRow?.id ?? idFor(ns, key);
    const there = byId.get(id);
    const saved = there && !there.deleted_at ? there.data : {};
    const { id: _drop, ...rest } = item;
    const data: Record<string, unknown> = { ...(planned.get(id)?.data ?? saved), ...rest, key };
    return { id, key, data, isNew: !(there && !there.deleted_at) };
  };
  const badDates = (item: Record<string, unknown>, fields: string[], read: Record<string, string | null>) =>
    fields.filter((f) => typeof item[f] === 'string' && item[f] && !read[f]).map((f) => `the ${f} "${String(item[f])}"`);

  list(entries).forEach((x, i) => {
    if (!x || typeof x !== 'object') return problems.push(`Entry ${i + 1}: not an object.`);
    const item = normalise(x as Record<string, unknown>, [...ENTRY_FIELDS, 'id']);
    const p = place(ENTRY_KIND, ENTRY_NS, item, i + 1, 'Entry');
    if (!p) return;
    if (typeof item.end === 'string' && item.end && !('ongoing' in item)) p.data.ongoing = false;
    const e = entryOf(fakeRow(p.id, ENTRY_KIND, p.data));
    if (!e) return problems.push(`Entry ${i + 1}: no title.`);
    const bad = badDates(item, ['start', 'end'], { start: e.start, end: e.end });
    if (bad.length) problems.push(`Entry ${i + 1} (${e.title}): ${bad.join(' and ')} isn’t YYYY, YYYY-MM or YYYY-MM-DD, so it was left out.`);
    entryIds.set(p.key, p.id);
    const row: PlannedRow = { id: p.id, kind: ENTRY_KIND, data: p.data, isNew: p.isNew, label: [e.role, e.title].filter(Boolean).join(', ') };
    if (!planned.has(p.id)) rows.push(row);
    else rows[rows.findIndex((r) => r.id === p.id)] = row;
    planned.set(p.id, row);
  });

  list(honours).forEach((x, i) => {
    if (!x || typeof x !== 'object') return problems.push(`Honour ${i + 1}: not an object.`);
    const item = normalise(x as Record<string, unknown>, [...HONOUR_FIELDS, 'id']);
    if (typeof item.entry === 'string' && item.entry) {
      const ref = item.entry;
      const hit = byId.get(ref)?.kind === ENTRY_KIND ? ref : entryIds.get(slug(ref));
      if (hit) item.entry = hit;
      else {
        problems.push(`Honour ${i + 1}: no CV entry called "${ref}", so it isn’t linked.`);
        item.entry = null;
      }
    }
    const p = place(HONOUR_KIND, HONOUR_NS, item, i + 1, 'Honour');
    if (!p) return;
    const h = honourOf(fakeRow(p.id, HONOUR_KIND, p.data));
    if (!h) return problems.push(`Honour ${i + 1}: no title.`);
    const bad = badDates(item, ['date'], { date: h.date });
    if (bad.length) problems.push(`Honour ${i + 1} (${h.title}): ${bad.join('')} isn’t YYYY, YYYY-MM or YYYY-MM-DD, so it was left out.`);
    const row: PlannedRow = { id: p.id, kind: HONOUR_KIND, data: p.data, isNew: p.isNew, label: [h.result, h.title].filter(Boolean).join(' · ') };
    if (!planned.has(p.id)) rows.push(row);
    else rows[rows.findIndex((r) => r.id === p.id)] = row;
    planned.set(p.id, row);
  });

  const removes: ImportPlan['removes'] = [];
  for (const ref of list(o.remove)) {
    if (typeof ref !== 'string' || !ref) continue;
    const r = byId.get(ref) ?? live.find((x) => (x.kind === HONOUR_KIND || x.kind === ENTRY_KIND) && x.data.key === slug(ref));
    if (!r || r.deleted_at || (r.kind !== HONOUR_KIND && r.kind !== ENTRY_KIND)) {
      problems.push(`Remove: nothing called "${ref}".`);
      continue;
    }
    removes.push({ id: r.id, label: String(r.data.title ?? ref) });
  }
  return { rows, removes, problems };
}

/** What to send Claude in a new chat so its reply can be pasted straight in (docs/cv-import.md says the same). */
export const CLAUDE_PROMPT = `I keep my honours (awards, prizes, results, certificates) and my CV in an app called LifeTracker. I'll tell you about things I've done; ask me questions to fill the gaps (dates, results, level, who gave it, my role, hours a week, what I did). When I say so, reply with ONE JSON block in this shape:

{
  "entries": [
    { "key": "school-orchestra", "kind": "activity", "title": "School orchestra", "role": "Leader", "org": "Example School", "where": "London", "start": "2023-09", "ongoing": true, "hoursPerWeek": 3, "points": ["Led the second violins in 12 concerts"], "note": "", "fav": true }
  ],
  "honours": [
    { "key": "ukmt-smc-2025", "title": "Senior Maths Challenge", "result": "Gold", "date": "2025-10", "field": "Maths", "level": "National", "org": "UKMT", "entry": "maths-club", "note": "", "link": "", "fav": false }
  ],
  "remove": []
}

Rules:
- "key": short, lowercase, unique, never changed later (re-sending a key updates that item instead of adding a copy). Items exported from the app have an "id" instead: keep it.
- Dates: "YYYY", "YYYY-MM" or "YYYY-MM-DD", only as exact as I know. Entries: "start", then "end" or "ongoing": true.
- entry "kind": education, activity, leadership, work, volunteering, project, programme or skill (for a skill or language, "role" is how good: Fluent, Grade 8).
- honour "field": Academic, Maths, Science, Coding, Music, Sport, Chess, Languages, Arts, Writing, Leadership, Service or Other. "level": School, Regional, National or International (leave it out if unsure).
- An honour's "entry" is the key of the CV entry it belongs to (optional).
- To correct something, send only its key and the fields that change. To delete, put its key or id in "remove".
- "fav": true for the few I'm proudest of. Leave out fields you don't know rather than guessing.`;

/** Everything as one block that planImport reads back (ids kept), for Claude to read or edit. */
export function exportJson(honours: Honour[], entries: Entry[]): string {
  const strip = <T extends Record<string, unknown>>(o: T) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== '' && v !== null && v !== false && !(Array.isArray(v) && !v.length)));
  return JSON.stringify(
    {
      entries: entries.map((e) => strip({ ...e } as unknown as Record<string, unknown>)),
      honours: honours.map((h) => strip({ ...h } as unknown as Record<string, unknown>)),
    },
    null,
    2,
  );
}
