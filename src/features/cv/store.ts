/**
 * Honours (`cv_honour`) and CV entries (`cv_entry`): lt_records under the cabinet section.
 * Imported rows take their id from pairId('cv:honour' | 'cv:entry', key). No migration, no XP.
 */
import { sectionRecords } from '../../data/lt';
import { pairId } from '../../data/logActions';
import { saveRecord } from '../../data/records';
import { commit, data, type DataState } from '../../data/store';
import type { LtRecord } from '../../data/types';
import { planImport, type ImportPlan } from '../../domain/cv/importer';
import { ENTRY_KIND, entryData, entryOf, HONOUR_KIND, honourData, honourOf, type Entry, type Honour } from '../../domain/cv/model';
import { useStore } from '../../lib/createStore';

export const CV_SECTION = 'cabinet' as const;

let lastMap: DataState['lt_records'] | null = null;
let last: { honours: Honour[]; entries: Entry[] } = { honours: [], entries: [] };
export function cvIn(st: DataState) {
  if (st.lt_records === lastMap) return last;
  lastMap = st.lt_records;
  const entries = sectionRecords(st, CV_SECTION, ENTRY_KIND)
    .map(entryOf)
    .filter((x): x is Entry => x != null);
  const ids = new Set(entries.map((x) => x.id));
  const honours = sectionRecords(st, CV_SECTION, HONOUR_KIND)
    .map(honourOf)
    .filter((x): x is Honour => x != null)
    // A link to an entry that has gone reads as no link.
    .map((h) => (h.entry && !ids.has(h.entry) ? { ...h, entry: null } : h));
  last = { honours, entries };
  return last;
}
export const useCv = () => useStore(data, cvIn);

/** Saves what the sheet shows, keeping any fields it doesn't (from an import). */
function save(kind: string, value: Record<string, unknown>, id?: string) {
  const prev = id ? data.get().lt_records.get(id) : undefined;
  return saveRecord(CV_SECTION, kind, { ...(prev && !prev.deleted_at ? prev.data : {}), ...value }, id);
}
export const saveHonour = (h: Omit<Honour, 'id'>, id?: string) => save(HONOUR_KIND, honourData({ ...h, id: '' }), id);
export const saveEntry = (e: Omit<Entry, 'id'>, id?: string) => save(ENTRY_KIND, entryData({ ...e, id: '' }), id);
export function patchHonour(h: Honour, patch: Partial<Honour>) {
  const { id, ...rest } = { ...h, ...patch };
  saveHonour(rest, id);
}

export const planCvImport = (text: string) => planImport(text, [...data.get().lt_records.values()], pairId);

/** Saves a checked import: every row in one commit. */
export function applyCvImport(plan: ImportPlan): number {
  const st = data.get();
  const t = new Date().toISOString();
  let order = [...st.lt_records.values()].reduce((m, r) => (r.section === CV_SECTION && (r.kind === HONOUR_KIND || r.kind === ENTRY_KIND) ? Math.max(m, r.sort_order) : m), 0);
  const rows: LtRecord[] = plan.rows.map((p) => {
    const prev = st.lt_records.get(p.id);
    return prev
      ? { ...prev, kind: p.kind, data: p.data, deleted_at: null, updated_at: t }
      : { id: p.id, section: CV_SECTION, kind: p.kind, data: p.data, sort_order: ++order, archived_at: null, created_at: t, updated_at: t, deleted_at: null };
  });
  for (const r of plan.removes) {
    const prev = st.lt_records.get(r.id);
    if (prev && !prev.deleted_at) rows.push({ ...prev, deleted_at: t, updated_at: t });
  }
  commit('lt_records', rows);
  return rows.length;
}
