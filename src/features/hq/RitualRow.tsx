import { useMemo, type CSSProperties } from 'react';
import { openSheet } from '../../app/sheets';
import { chainOf, type Ritual } from '../../domain/hq/rituals';
import { toggleRitual, useHq } from './store';

/** One ritual: the big tick, its cue, its chain. */
export function RitualRow({ r, today, compact }: { r: Ritual; today: string; compact?: boolean }) {
  const hq = useHq();
  const c = useMemo(() => chainOf(r, hq.ritualDays, today), [r, hq.ritualDays, today]);
  const done = hq.ritualDays.get(today)?.has(r.id) ?? false;
  return (
    <div className={`hq-rit${done ? ' is-done' : ''}`}>
      <button type="button" role="checkbox" aria-checked={done} className="hq-rit__ck" onClick={() => toggleRitual(r.id, today)} aria-label={`Done: ${r.title}`}>
        {done ? '✓' : ''}
      </button>
      <button type="button" className="hq-rit__t" onClick={() => openSheet({ type: 'hq-ritual', editId: r.id })}>
        <b>{r.title}</b>
        {r.cue && <small>{r.cue}</small>}
      </button>
      {!compact && (
        <span className="hq-rit__chain" role="img" aria-label={`Last 14 days: ${c.recent.filter((x) => x === true).length} done`}>
          {c.recent.map((x, i) => (
            <i key={i} className={x === true ? 'is-on' : x === false ? 'is-miss' : ''} style={{ '--i': i } as CSSProperties} />
          ))}
        </span>
      )}
      <span className={`hq-rit__n i-mono${c.held ? ' is-held' : ''}`} title={c.held ? 'One missed day: do it today or the chain breaks' : undefined}>
        {c.n}
      </span>
    </div>
  );
}
