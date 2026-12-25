import { useMemo, useState, type CSSProperties } from 'react';
import type { Shot } from '../../domain/album/album';
import { longDay, shortDay } from '../../domain/log/dates';
import { Photo } from './Photo';

/** Any two faces laid over each other, with a line to drag between them. */
export function Compare({ faces }: { faces: Shot[] }) {
  const [a, setA] = useState<string | null>(null);
  const [b, setB] = useState<string | null>(null);
  const [cut, setCut] = useState(50);
  const list = useMemo(() => [...faces].sort((x, y) => x.date.localeCompare(y.date)), [faces]);
  if (list.length < 2) return null;
  const then = list.find((s) => s.id === a) ?? list[0];
  const now = list.find((s) => s.id === b) ?? list[list.length - 1];
  const pick = (label: string, value: Shot, set: (id: string) => void) => (
    <label className="al-cmp__pick">
      <span>{label}</span>
      <select aria-label={label} className="i-select" value={value.id} onChange={(e) => set(e.target.value)}>
        {list.map((s) => (
          <option key={s.id} value={s.id}>
            {shortDay(s.date)} {s.date.slice(0, 4)}
          </option>
        ))}
      </select>
    </label>
  );
  return (
    <section className="al-cmp" aria-labelledby="al-cmp-h">
      <div className="al-h2">
        <h2 id="al-cmp-h">
          <span aria-hidden="true">比</span> Then and now
        </h2>
      </div>
      <div className="al-cmp__frame" style={{ '--cut': `${cut}%` } as CSSProperties}>
        <Photo shot={now} alt={`Face, ${longDay(now.date)}`} />
        <Photo shot={then} alt={`Face, ${longDay(then.date)}`} className="al-cmp__then" />
        <i className="al-cmp__line" aria-hidden="true" />
        <span className="al-cmp__tag" aria-hidden="true">
          {shortDay(then.date)}
        </span>
        <span className="al-cmp__tag al-cmp__tag--now" aria-hidden="true">
          {shortDay(now.date)}
        </span>
        <input type="range" min={0} max={100} value={cut} onChange={(e) => setCut(Number(e.target.value))} aria-label="How much of each" aria-valuetext={`${cut}% then, ${100 - cut}% now`} />
      </div>
      <div className="al-cmp__picks">
        {pick('Then', then, setA)}
        {pick('Now', now, setB)}
      </div>
    </section>
  );
}
