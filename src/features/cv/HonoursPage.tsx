/**
 * 賞 Honours, at /honours: every award, prize, result and certificate, the best first, then year
 * by year, filtered by field and level. Added one at a time or pasted from Claude.
 */
import { useMemo, useState } from 'react';
import { openSheet } from '../../app/sheets';
import { byDateDesc, dateLabel, FIELD_ICON, FIELDS, honourLine, honoursByYear, honourStats, LEVELS, type Field, type Honour, type Level } from '../../domain/cv/model';
import { H2, Meter } from '../../ui/i/bits';
import { Empty, LifePage } from '../life/Frame';
import { useCv } from './store';
import './sheets';
import './cv.css';

/** One line for Home. */
export function honoursLine(hs: Honour[]): string {
  if (!hs.length) return 'Awards, prizes, results and certificates';
  const latest = byDateDesc(hs, (h) => h.date)[0];
  return `${hs.length} honour${hs.length === 1 ? '' : 's'} · latest ${honourLine(latest)}`;
}

const LV_SHORT: Record<Level, string> = { School: 'SCH', Regional: 'REG', National: 'NAT', International: 'INT' };

export function LevelTag({ level }: { level: Level | null }) {
  if (!level) return null;
  return (
    <span className={`cv-lv cv-lv--${level.toLowerCase()}`} title={`${level} level`}>
      {LV_SHORT[level]}
    </span>
  );
}

export function HonourRow({ h, entryName }: { h: Honour; entryName?: string }) {
  return (
    <button type="button" className="i-row cv-row" onClick={() => openSheet({ type: 'cv-honour', editId: h.id })}>
      <span className="lf-row-k" aria-hidden="true">
        {FIELD_ICON[h.field]}
      </span>
      <span className="i-row__t">
        <b>
          {h.title}
          {h.fav ? ' ★' : ''}
        </b>
        <small>{[h.result, h.org, entryName, dateLabel(h.date)].filter(Boolean).join(' · ')}</small>
      </span>
      <LevelTag level={h.level} />
    </button>
  );
}

export function HonoursPage() {
  const { honours, entries } = useCv();
  const [field, setField] = useState<Field | ''>('');
  const [level, setLevel] = useState<Level | ''>('');
  const [q, setQ] = useState('');
  const stats = useMemo(() => honourStats(honours), [honours]);
  const names = useMemo(() => new Map(entries.map((e) => [e.id, e.title])), [entries]);
  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return honours.filter((h) => (!field || h.field === field) && (!level || h.level === level) && (!s || [h.title, h.result, h.org, h.note].some((x) => x.toLowerCase().includes(s))));
  }, [honours, field, level, q]);
  const best = byDateDesc(
    honours.filter((h) => h.fav),
    (h) => h.date,
  );
  const filtered = !!(field || level || q.trim());
  const fields = FIELDS.filter((f) => honours.some((h) => h.field === f));
  const levels = LEVELS.filter((l) => honours.some((h) => h.level === l));
  const high = stats.byLevel.National + stats.byLevel.International;

  return (
    <LifePage
      id="honours"
      line={honours.length ? honoursLine(honours) : undefined}
      aside={
        honours.length ? (
          <div className="lf-head__big">
            <b>{honours.length}</b>
            <span>honours</span>
          </div>
        ) : undefined
      }
    >
      {!honours.length ? (
        <>
          <Empty action="Add an honour" onAction={() => openSheet({ type: 'cv-honour' })}>
            Every award, prize, result and certificate in one place: the ones you’re proudest of first, then year by year. Add them one at a time, or tell Claude about them and paste its block in.
          </Empty>
          <button type="button" className="i-btn i-btn--block cv-empty-alt" onClick={() => openSheet({ type: 'cv-import' })}>
            Paste from Claude
          </button>
        </>
      ) : (
        <>
          <div className="lf-acts">
            <button type="button" className="i-btn i-btn--sig" onClick={() => openSheet({ type: 'cv-honour' })}>
              + Honour
            </button>
            <button type="button" className="i-btn" onClick={() => openSheet({ type: 'cv-import' })}>
              Paste from Claude
            </button>
          </div>
          <div className="i-meters">
            <Meter value={stats.byLevel.International} label="International" />
            <Meter value={high} label="National or above" />
            <Meter value={stats.span ? (stats.span[0] === stats.span[1] ? stats.span[0] : `${stats.span[0]}–${stats.span[1].slice(2)}`) : '–'} label="Years" />
          </div>

          {!filtered && best.length > 0 && (
            <section aria-label="The best">
              <H2>The best</H2>
              <div className="lf-cards cv-trophies">
                {best.map((h) => (
                  <button key={h.id} type="button" className="lf-card cv-trophy" onClick={() => openSheet({ type: 'cv-honour', editId: h.id })}>
                    <em>
                      {FIELD_ICON[h.field]} {h.field}
                      {h.level ? ` · ${h.level}` : ''}
                    </em>
                    <b>{h.title}</b>
                    {h.result && <span className="cv-trophy__r">{h.result}</span>}
                    <small>{[h.org, dateLabel(h.date)].filter(Boolean).join(' · ')}</small>
                  </button>
                ))}
              </div>
            </section>
          )}

          {honours.length > 8 && <input className="i-input lf-search" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search honours" aria-label="Search honours" />}
          {fields.length > 1 && (
            <div className="lf-pills cv-pills" role="group" aria-label="Field">
              {(['', ...fields] as const).map((f) => (
                <button key={f || 'all'} type="button" className="lf-pill" aria-pressed={field === f} onClick={() => setField(f)}>
                  {f ? `${FIELD_ICON[f]} ${f}` : 'Every field'}
                </button>
              ))}
            </div>
          )}
          {levels.length > 1 && (
            <div className="lf-pills cv-pills" role="group" aria-label="Level">
              {(['', ...levels] as const).map((l) => (
                <button key={l || 'any'} type="button" className="lf-pill" aria-pressed={level === l} onClick={() => setLevel(l)}>
                  {l || 'Any level'}
                </button>
              ))}
            </div>
          )}

          {honoursByYear(list).map((y) => (
            <section key={y.year || 'undated'} aria-label={y.year || 'Undated'}>
              <H2 aside={String(y.list.length)}>{y.year || 'Undated'}</H2>
              <div className="i-pnl i-pnl--flush">
                {y.list.map((h) => (
                  <HonourRow key={h.id} h={h} entryName={h.entry ? names.get(h.entry) : undefined} />
                ))}
              </div>
            </section>
          ))}
          {!list.length && <p className="i-note">Nothing matches.</p>}
          {stats.byField.length > 1 && !filtered && (
            <p className="i-note cv-fields">{stats.byField.map((f) => `${FIELD_ICON[f.field]} ${f.field} ${f.n}`).join(' · ')}</p>
          )}
        </>
      )}
    </LifePage>
  );
}
