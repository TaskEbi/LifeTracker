/**
 * 歴 CV, at /cv: everything you've done laid out as a CV (school, activities, roles, work,
 * volunteering, projects, courses, skills, with the honours each led to), and the same on one
 * timeline (/cv/timeline). Copies out as text, or as a block for Claude to read and edit.
 */
import { useMemo } from 'react';
import { navigate, useRoute } from '../../app/router';
import { openSheet } from '../../app/sheets';
import { exportJson } from '../../domain/cv/importer';
import { byDateDesc, cvText, dateLabel, ENTRY_KINDS, FIELD_ICON, honourLine, KIND_LABEL, sortEntries, spanLabel, type Entry, type Honour } from '../../domain/cv/model';
import { H2, Meter } from '../../ui/i/bits';
import { Empty, LifePage } from '../life/Frame';
import { HonourRow, LevelTag } from './HonoursPage';
import { copy } from './sheets';
import { useCv } from './store';
import './cv.css';

/** One line for Home. */
export function cvLine(entries: Entry[]): string {
  if (!entries.length) return 'School, activities, roles, projects and skills';
  const on = entries.filter((e) => e.ongoing).length;
  return `${entries.length} entr${entries.length === 1 ? 'y' : 'ies'}${on ? ` · ${on} going now` : ''}`;
}

export function CvPage() {
  const route = useRoute();
  const tab = route.rest[0] === 'timeline' ? 'timeline' : '';
  const { honours, entries } = useCv();
  const any = entries.length + honours.length > 0;
  return (
    <LifePage id="cv" line={any ? cvLine(entries) : undefined} tabs={any ? [{ id: '', label: 'CV' }, { id: 'timeline', label: 'Timeline' }] : undefined} tab={tab}>
      {!any ? (
        <>
          <Empty action="Add the first entry" onAction={() => openSheet({ type: 'cv-entry' })}>
            Everything you’ve done, kept as a CV: school, activities, roles, work, volunteering, projects, courses and skills, with dates, hours and what you did, and the honours each one led to. Copy it out as text when a form asks.
          </Empty>
          <button type="button" className="i-btn i-btn--block cv-empty-alt" onClick={() => openSheet({ type: 'cv-import' })}>
            Paste from Claude
          </button>
        </>
      ) : tab === 'timeline' ? (
        <Timeline honours={honours} entries={entries} />
      ) : (
        <Cv honours={honours} entries={entries} />
      )}
    </LifePage>
  );
}

function EntryCard({ e, honours }: { e: Entry; honours: Honour[] }) {
  const mine = byDateDesc(
    honours.filter((h) => h.entry === e.id),
    (h) => h.date,
  );
  const skill = e.kind === 'skill';
  const head = skill ? e.title : [e.role, e.title].filter(Boolean).join(', ');
  return (
    <article className="cv-entry" aria-label={e.title}>
      <button type="button" className="cv-entry__head" onClick={() => openSheet({ type: 'cv-entry', editId: e.id })}>
        <b>
          {head}
          {e.fav ? ' ★' : ''}
        </b>
        {skill ? e.role && <small>{e.role}</small> : (e.org || e.where) && <small>{[e.org, e.where].filter(Boolean).join(' · ')}</small>}
        {!skill && (spanLabel(e) || e.hoursPerWeek) && <em>{[spanLabel(e), e.hoursPerWeek ? `${e.hoursPerWeek} h a week` : ''].filter(Boolean).join(' · ')}</em>}
      </button>
      {e.points.length > 0 && (
        <ul className="cv-entry__pts">
          {e.points.map((p, i) => (
            <li key={i}>{p}</li>
          ))}
        </ul>
      )}
      {mine.length > 0 && (
        <div className="cv-entry__hon" aria-label={`Honours from ${e.title}`}>
          {mine.map((h) => (
            <button key={h.id} type="button" className="cv-chip" onClick={() => openSheet({ type: 'cv-honour', editId: h.id })}>
              賞 {honourLine(h)}
              {h.date ? ` · ${h.date.slice(0, 4)}` : ''}
            </button>
          ))}
        </div>
      )}
    </article>
  );
}

function Cv({ honours, entries }: { honours: Honour[]; entries: Entry[] }) {
  const kinds = ENTRY_KINDS.filter((k) => entries.some((e) => e.kind === k));
  const missing = ENTRY_KINDS.filter((k) => !kinds.includes(k));
  const top = [...byDateDesc(honours.filter((h) => h.fav), (h) => h.date), ...byDateDesc(honours.filter((h) => !h.fav), (h) => h.date)].slice(0, 5);
  const on = entries.filter((e) => e.ongoing);
  const hours = on.reduce((a, e) => a + (e.hoursPerWeek ?? 0), 0);
  return (
    <>
      <div className="lf-acts">
        <button type="button" className="i-btn i-btn--sig" onClick={() => openSheet({ type: 'cv-entry' })}>
          + Entry
        </button>
        <button type="button" className="i-btn" onClick={() => openSheet({ type: 'cv-import' })}>
          Paste from Claude
        </button>
      </div>
      <div className="i-meters">
        <Meter value={entries.length} label="Entries" />
        <Meter value={on.length} label="Going now" />
        <Meter value={hours ? `${hours} h` : '–'} label="A week, going now" />
      </div>

      {kinds.map((k) => (
        <section key={k} aria-label={KIND_LABEL[k].many}>
          <H2
            aside={
              <button type="button" className="i-link" onClick={() => openSheet({ type: 'cv-entry', kind: k })} aria-label={`Add to ${KIND_LABEL[k].many}`}>
                + Add
              </button>
            }
          >
            {KIND_LABEL[k].k} {KIND_LABEL[k].many}
          </H2>
          <div className="cv-entries">
            {sortEntries(entries.filter((e) => e.kind === k)).map((e) => (
              <EntryCard key={e.id} e={e} honours={honours} />
            ))}
          </div>
        </section>
      ))}

      <section aria-label="Honours">
        <H2
          aside={
            <button type="button" className="i-link" onClick={() => navigate('honours')}>
              {honours.length ? `All ${honours.length} ▶` : 'Honours ▶'}
            </button>
          }
        >
          賞 Honours
        </H2>
        {top.length ? (
          <div className="i-pnl i-pnl--flush">
            {top.map((h) => (
              <HonourRow key={h.id} h={h} />
            ))}
          </div>
        ) : (
          <p className="i-note">No honours yet. Awards, prizes and results you add show here, and on the entry they came from.</p>
        )}
      </section>

      {missing.length > 0 && (
        <>
          <H2>Add a section</H2>
          <div className="lf-pills" role="group" aria-label="Add a section">
            {missing.map((k) => (
              <button key={k} type="button" className="lf-pill" onClick={() => openSheet({ type: 'cv-entry', kind: k })}>
                + {KIND_LABEL[k].many}
              </button>
            ))}
          </div>
        </>
      )}

      <H2>Take it with you</H2>
      <div className="lf-acts cv-share">
        <button type="button" className="i-btn" onClick={() => copy(cvText(entries, honours), 'CV copied as text')}>
          Copy as text
        </button>
        <button type="button" className="i-btn" onClick={() => copy(exportJson(honours, entries), 'Copied: paste it to Claude to edit')}>
          Copy for Claude
        </button>
      </div>
      <p className="i-note">“Copy for Claude” copies everything as a block Claude can read, change and give back to paste in.</p>
    </>
  );
}

type Item = { at: string | null; h?: Honour; e?: Entry };

function Timeline({ honours, entries }: { honours: Honour[]; entries: Entry[] }) {
  const years = useMemo(() => {
    const items: Item[] = [...entries.map((e) => ({ at: e.start ?? e.end, e })), ...honours.map((h) => ({ at: h.date, h }))];
    const out: { year: string; list: Item[] }[] = [];
    for (const it of byDateDesc(items, (x) => x.at)) {
      const year = it.at?.slice(0, 4) ?? '';
      const last = out[out.length - 1];
      if (last && last.year === year) last.list.push(it);
      else out.push({ year, list: [it] });
    }
    return out;
  }, [honours, entries]);
  return (
    <div className="cv-tl">
      {years.map((y) => (
        <section key={y.year || 'undated'} className="cv-tl__year" aria-label={y.year || 'Undated'}>
          <h2 className="cv-tl__y">{y.year || 'Undated'}</h2>
          <ol>
            {y.list.map((it) =>
              it.h ? (
                <li key={it.h.id} className="cv-tl__it is-honour">
                  <button type="button" onClick={() => openSheet({ type: 'cv-honour', editId: it.h!.id })}>
                    <span className="cv-tl__k" aria-hidden="true">
                      {FIELD_ICON[it.h.field]}
                    </span>
                    <span className="cv-tl__t">
                      <b>
                        {honourLine(it.h)}
                        {it.h.fav ? ' ★' : ''}
                      </b>
                      <small>{[it.h.org, dateLabel(it.h.date)].filter(Boolean).join(' · ')}</small>
                    </span>
                    <LevelTag level={it.h.level} />
                  </button>
                </li>
              ) : (
                <li key={it.e!.id} className="cv-tl__it is-entry">
                  <button type="button" onClick={() => openSheet({ type: 'cv-entry', editId: it.e!.id })}>
                    <span className="cv-tl__k" aria-hidden="true">
                      {KIND_LABEL[it.e!.kind].k}
                    </span>
                    <span className="cv-tl__t">
                      <b>
                        {it.e!.kind === 'skill' ? [it.e!.title, it.e!.role].filter(Boolean).join(': ') : [it.e!.role, it.e!.title].filter(Boolean).join(', ')}
                        {it.e!.fav ? ' ★' : ''}
                      </b>
                      <small>{[KIND_LABEL[it.e!.kind].one, it.e!.org, spanLabel(it.e!)].filter(Boolean).join(' · ')}</small>
                    </span>
                  </button>
                </li>
              ),
            )}
          </ol>
        </section>
      ))}
    </div>
  );
}
