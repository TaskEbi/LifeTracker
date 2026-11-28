/** Sheets for Honours and the CV: an honour, an entry, and pasting a block from Claude. */
import { useMemo, useState } from 'react';
import { registerSheet } from '../../app/sheetRegistry';
import { closeSheet, type SheetSpec } from '../../app/sheets';
import { deleteRecord } from '../../data/records';
import { data } from '../../data/store';
import { toast } from '../../data/ui';
import { CLAUDE_PROMPT } from '../../domain/cv/importer';
import { ENTRY_KINDS, FIELDS, KIND_LABEL, LEVELS, LIMITS, sortEntries, type EntryKind, type Field as HonourField, type Level } from '../../domain/cv/model';
import { Picks, Toggle } from '../../ui/i/bits';
import { Sheet } from '../../ui/i/Sheet';
import { Field } from '../life/Frame';
import { applyCvImport, cvIn, planCvImport, saveEntry, saveHonour } from './store';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** A year, and if known a month and a day. */
function FuzzyDate({ label, value, onChange }: { label: string; value: string | null; onChange: (v: string | null) => void }) {
  const [y = '', m = '', d = ''] = (value ?? '').split('-');
  const set = (yy: string, mm: string, dd: string) => onChange(/^\d{4}$/.test(yy) ? [yy, mm, mm && dd].filter(Boolean).join('-') : null);
  const [year, setYear] = useState(y);
  return (
    <fieldset className="cv-date">
      <legend className="i-lab">{label}</legend>
      <input
        className="i-input"
        inputMode="numeric"
        placeholder="Year"
        aria-label={`${label}: year`}
        value={year}
        maxLength={4}
        onChange={(e) => {
          const v = e.target.value.replace(/\D/g, '');
          setYear(v);
          set(v, m, d);
        }}
      />
      <select className="i-input" aria-label={`${label}: month`} value={m} disabled={!/^\d{4}$/.test(year)} onChange={(e) => set(year, e.target.value, e.target.value ? d : '')}>
        <option value="">Month?</option>
        {MONTHS.map((n, i) => (
          <option key={n} value={String(i + 1).padStart(2, '0')}>
            {n}
          </option>
        ))}
      </select>
      <select className="i-input" aria-label={`${label}: day`} value={d} disabled={!m} onChange={(e) => set(year, m, e.target.value)}>
        <option value="">Day?</option>
        {Array.from({ length: new Date(Number(year) || 2000, Number(m) || 1, 0).getDate() }, (_, i) => String(i + 1).padStart(2, '0')).map((n) => (
          <option key={n} value={n}>
            {Number(n)}
          </option>
        ))}
      </select>
    </fieldset>
  );
}

function HonourSheet({ spec }: { spec: SheetSpec }) {
  const { honours, entries } = cvIn(data.get());
  const h = honours.find((x) => x.id === spec.editId);
  const [title, setTitle] = useState(h?.title ?? '');
  const [result, setResult] = useState(h?.result ?? '');
  const [date, setDate] = useState<string | null>(h?.date ?? null);
  const [field, setField] = useState<HonourField>(h?.field ?? ((spec.field as HonourField) || 'Academic'));
  const [level, setLevel] = useState<Level | ''>(h?.level ?? '');
  const [org, setOrg] = useState(h?.org ?? '');
  const [entry, setEntry] = useState(h?.entry ?? ((spec.entry as string) || ''));
  const [note, setNote] = useState(h?.note ?? '');
  const [link, setLink] = useState(h?.link ?? '');
  const [fav, setFav] = useState(h?.fav ?? false);
  const save = () => {
    saveHonour({ key: h?.key ?? '', title: title.trim(), result: result.trim(), date, field, level: level || null, org: org.trim(), note: note.trim(), entry: entry || null, link: link.trim(), fav }, h?.id);
    closeSheet();
  };
  return (
    <Sheet
      title={h ? h.title : 'An honour'}
      onClose={closeSheet}
      footer={
        <>
          {h && (
            <button type="button" className="i-btn i-btn--danger" onClick={() => (deleteRecord(h.id, `${h.title} removed`), closeSheet())}>
              Remove
            </button>
          )}
          <button type="button" className="i-btn i-btn--sig i-btn--block" disabled={!title.trim()} onClick={save}>
            Save honour
          </button>
        </>
      }
    >
      <Field label="What it was">
        <input className="i-input" data-autofocus value={title} onChange={(e) => setTitle(e.target.value)} maxLength={LIMITS.title} placeholder="Senior Maths Challenge, Grade 8 violin, county final" />
      </Field>
      <Field label="What you got · optional">
        <input className="i-input" value={result} onChange={(e) => setResult(e.target.value)} maxLength={LIMITS.result} placeholder="Gold, 1st, Distinction, Finalist" />
      </Field>
      <FuzzyDate label="When" value={date} onChange={setDate} />
      <Picks label="Field" value={field} onChange={setField} options={FIELDS.map((f) => ({ id: f, label: f }))} />
      <Picks label="Level" value={level} onChange={setLevel} options={[{ id: '' as const, label: 'Not set' }, ...LEVELS.map((l) => ({ id: l, label: l }))]} />
      <Field label="Given by · optional">
        <input className="i-input" value={org} onChange={(e) => setOrg(e.target.value)} maxLength={LIMITS.org} placeholder="UKMT, ABRSM, the school" />
      </Field>
      {entries.length > 0 && (
        <Field label="Part of · optional">
          <select className="i-input" value={entry} onChange={(e) => setEntry(e.target.value)}>
            <option value="">Nothing on the CV</option>
            {sortEntries(entries).map((e) => (
              <option key={e.id} value={e.id}>
                {e.title}
                {e.org ? ` · ${e.org}` : ''}
              </option>
            ))}
          </select>
        </Field>
      )}
      <Field label="The story · optional">
        <textarea className="i-textarea" value={note} onChange={(e) => setNote(e.target.value)} maxLength={LIMITS.note} rows={3} placeholder="What it took, how many took part, what it meant" />
      </Field>
      <Field label="Link · optional">
        <input className="i-input" type="url" value={link} onChange={(e) => setLink(e.target.value)} maxLength={LIMITS.link} placeholder="A certificate, results page or photo" />
      </Field>
      <Toggle on={fav} label="One of the best" hint="Shown first, on the wall" onChange={setFav} />
    </Sheet>
  );
}

const TITLE_LABEL: Record<EntryKind, [string, string]> = {
  education: ['School or qualification', 'A levels, IGCSEs, Example School'],
  activity: ['Activity', 'School orchestra, maths club'],
  leadership: ['What you led', 'Student council, team'],
  work: ['Job', 'Summer intern, tutor'],
  volunteering: ['What you did', 'Food bank, coaching juniors'],
  project: ['Project', 'An app, research, a concert'],
  programme: ['Course or programme', 'Summer school, online course'],
  skill: ['Skill or language', 'Japanese, Python, piano'],
};

function EntrySheet({ spec }: { spec: SheetSpec }) {
  const e = cvIn(data.get()).entries.find((x) => x.id === spec.editId);
  const [kind, setKind] = useState<EntryKind>(e?.kind ?? ((spec.kind as EntryKind) || 'activity'));
  const [title, setTitle] = useState(e?.title ?? '');
  const [org, setOrg] = useState(e?.org ?? '');
  const [role, setRole] = useState(e?.role ?? '');
  const [where, setWhere] = useState(e?.where ?? '');
  const [start, setStart] = useState<string | null>(e?.start ?? null);
  const [end, setEnd] = useState<string | null>(e?.end ?? null);
  const [ongoing, setOngoing] = useState(e?.ongoing ?? !e);
  const [hours, setHours] = useState(e?.hoursPerWeek != null ? String(e.hoursPerWeek) : '');
  const [points, setPoints] = useState((e?.points ?? []).join('\n'));
  const [note, setNote] = useState(e?.note ?? '');
  const [link, setLink] = useState(e?.link ?? '');
  const [fav, setFav] = useState(e?.fav ?? false);
  const skill = kind === 'skill';
  const save = () => {
    const h = Number(hours);
    saveEntry(
      {
        key: e?.key ?? '',
        kind,
        title: title.trim(),
        org: org.trim(),
        role: role.trim(),
        where: where.trim(),
        start,
        end: ongoing ? null : end,
        ongoing,
        hoursPerWeek: hours.trim() && h > 0 ? Math.min(100, Math.round(h * 2) / 2) : null,
        points: points
          .split('\n')
          .map((p) => p.replace(/^\s*[-•*]\s*/, '').trim().slice(0, LIMITS.point))
          .filter(Boolean)
          .slice(0, LIMITS.points),
        note: note.trim(),
        link: link.trim(),
        fav,
      },
      e?.id,
    );
    closeSheet();
  };
  const [tl, ph] = TITLE_LABEL[kind];
  return (
    <Sheet
      title={e ? e.title : 'On the CV'}
      onClose={closeSheet}
      footer={
        <>
          {e && (
            <button type="button" className="i-btn i-btn--danger" onClick={() => (deleteRecord(e.id, `${e.title} removed`), closeSheet())}>
              Remove
            </button>
          )}
          <button type="button" className="i-btn i-btn--sig i-btn--block" disabled={!title.trim()} onClick={save}>
            Save entry
          </button>
        </>
      }
    >
      <Picks label="Kind" value={kind} onChange={setKind} options={ENTRY_KINDS.map((k) => ({ id: k, label: KIND_LABEL[k].one }))} />
      <Field label={tl}>
        <input className="i-input" data-autofocus value={title} onChange={(ev) => setTitle(ev.target.value)} maxLength={LIMITS.title} placeholder={ph} />
      </Field>
      <Field label={skill ? 'How good · optional' : 'Your role · optional'}>
        <input className="i-input" value={role} onChange={(ev) => setRole(ev.target.value)} maxLength={LIMITS.role} placeholder={skill ? 'Fluent, native, Grade 8, advanced' : 'Captain, leader, founder, member'} />
      </Field>
      {!skill && (
        <>
          <Field label="Where or with whom · optional">
            <input className="i-input" value={org} onChange={(ev) => setOrg(ev.target.value)} maxLength={LIMITS.org} placeholder="The school, a club, a company" />
          </Field>
          <Field label="Place · optional">
            <input className="i-input" value={where} onChange={(ev) => setWhere(ev.target.value)} maxLength={LIMITS.where} placeholder="City, or online" />
          </Field>
          <FuzzyDate label="Started" value={start} onChange={setStart} />
          <Toggle on={ongoing} label="Still doing it" onChange={setOngoing} />
          {!ongoing && <FuzzyDate label="Ended" value={end} onChange={setEnd} />}
          <Field label="Hours a week · optional">
            <input className="i-input" inputMode="decimal" value={hours} onChange={(ev) => setHours(ev.target.value.replace(/[^\d.]/g, ''))} />
          </Field>
          <Field label="What you did · one line each">
            <textarea className="i-textarea" value={points} onChange={(ev) => setPoints(ev.target.value)} rows={4} placeholder={'Led the second violins in 12 concerts\nRaised £800 for the music trip'} />
          </Field>
        </>
      )}
      <Field label="Notes for you · optional">
        <textarea className="i-textarea" value={note} onChange={(ev) => setNote(ev.target.value)} maxLength={LIMITS.note} rows={2} placeholder="Not shown on the CV" />
      </Field>
      <Field label="Link · optional">
        <input className="i-input" type="url" value={link} onChange={(ev) => setLink(ev.target.value)} maxLength={LIMITS.link} />
      </Field>
      <Toggle on={fav} label="One of your main ones" hint="Marked on the CV and the timeline" onChange={setFav} />
    </Sheet>
  );
}

async function copy(text: string, done: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast(done);
  } catch {
    toast('Couldn’t copy: this browser doesn’t allow it');
  }
}

function ImportSheet() {
  const [text, setText] = useState('');
  const plan = useMemo(() => (text.trim() ? planCvImport(text) : null), [text]);
  const adds = plan?.rows.filter((r) => r.isNew) ?? [];
  const ups = plan?.rows.filter((r) => !r.isNew) ?? [];
  const n = (plan?.rows.length ?? 0) + (plan?.removes.length ?? 0);
  const save = () => {
    if (!plan || !n) return;
    applyCvImport(plan);
    toast([adds.length && `${adds.length} added`, ups.length && `${ups.length} updated`, plan.removes.length && `${plan.removes.length} removed`].filter(Boolean).join(', '));
    closeSheet();
  };
  return (
    <Sheet
      title="Paste from Claude"
      onClose={closeSheet}
      footer={
        <button type="button" className="i-btn i-btn--sig i-btn--block" disabled={!n} onClick={save}>
          {n ? `Save ${n} change${n === 1 ? '' : 's'}` : 'Save'}
        </button>
      }
    >
      <p className="i-note">
        Ask Claude for your honours or CV “as a LifeTracker import block”, then paste its reply here. Things already here are updated, not doubled. In a new chat, send Claude the prompt first.
      </p>
      <button type="button" className="i-btn i-btn--sm" onClick={() => copy(CLAUDE_PROMPT, 'Prompt copied: paste it to Claude')}>
        Copy the prompt for Claude
      </button>
      <Field label="Claude’s block">
        <textarea className="i-textarea cv-paste" data-autofocus value={text} onChange={(e) => setText(e.target.value)} rows={8} spellCheck={false} placeholder={'{ "honours": [ … ], "entries": [ … ] }'} />
      </Field>
      {plan && (
        <div className="cv-plan" role="status" aria-label="What will change">
          {adds.length > 0 && (
            <p>
              <b>{adds.length} new:</b> {adds.slice(0, 20).map((r) => r.label).join('; ')}
              {adds.length > 20 ? '…' : ''}
            </p>
          )}
          {ups.length > 0 && (
            <p>
              <b>{ups.length} updated:</b> {ups.slice(0, 20).map((r) => r.label).join('; ')}
              {ups.length > 20 ? '…' : ''}
            </p>
          )}
          {plan.removes.length > 0 && (
            <p>
              <b>{plan.removes.length} removed:</b> {plan.removes.map((r) => r.label).join('; ')}
            </p>
          )}
          {plan.problems.length > 0 && (
            <ul className="cv-plan__bad" aria-label="Problems">
              {plan.problems.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          )}
        </div>
      )}
    </Sheet>
  );
}

export { copy };
registerSheet('cv-honour', HonourSheet);
registerSheet('cv-entry', EntrySheet);
registerSheet('cv-import', ImportSheet);
