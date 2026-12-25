import { byDateDesc, honourLine, type Entry, type Honour } from '../../domain/cv/model';

/** One line for Home: the CV. */
export function cvLine(entries: Entry[]): string {
  if (!entries.length) return 'School, activities, roles, projects and skills';
  const on = entries.filter((e) => e.ongoing).length;
  return `${entries.length} entr${entries.length === 1 ? 'y' : 'ies'}${on ? ` · ${on} going now` : ''}`;
}

/** One line for Home: the honours. */
export function honoursLine(hs: Honour[]): string {
  if (!hs.length) return 'Awards, prizes, results and certificates';
  const latest = byDateDesc(hs, (h) => h.date)[0];
  return `${hs.length} honour${hs.length === 1 ? '' : 's'} · latest ${honourLine(latest)}`;
}
