import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { loadSectionFonts } from '../../app/sectionLook';
import { useToday } from '../../data/lt';
import { coverOf } from '../../domain/album/album';
import { dayShots, flashbacks, pickMemory } from '../../domain/album/recall';
import { shortDay } from '../../domain/log/dates';
import { openPhotos } from './door';
import { Photo } from './Photo';
import { useAlbum } from './store';
import './album.css';

/** The same number all day, a different one tomorrow. */
const rollFor = (date: string) => ([...date].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % 997) / 997;
/** Fewer memories than this and picking one at random is just showing the same few. */
const ENOUGH = 5;

/**
 * Home's look back: this day a week, a month or a year ago; on other days, one memory picked for today.
 * Shows nothing until there's something to show.
 */
export function FlashbackCard() {
  const today = useToday();
  const { days, shots } = useAlbum();
  const backs = useMemo(() => flashbacks(days, today), [days, today]);
  const [at, setAt] = useState(0);
  const [other, setOther] = useState<string | null>(null);
  const picked = useMemo(() => {
    if (other) return shots.find((s) => s.id === other) ?? null;
    if (backs.length || shots.filter((s) => s.role === 'memory' && s.date < today).length < ENOUGH) return null;
    return pickMemory(shots, today, rollFor(today));
  }, [other, backs, shots, today]);
  const back = picked ? null : backs[Math.min(at, backs.length - 1)];
  const some = !!(picked || back);
  useEffect(() => {
    if (some) loadSectionFonts('album');
  }, [some]);
  if (!some) return null;

  const day = back ? back.day : days.get(picked!.date);
  const all = dayShots(day);
  const lead = picked ?? coverOf(day) ?? day!.face!;
  const stack = [lead, ...all.filter((s) => s.id !== lead.id)].slice(0, 3);
  const label = back ? back.label : 'Remember this?';
  const next = pickMemory(shots, today, 0, lead.id);
  return (
    <section className="h-sec al-fb" aria-label="Look back">
      <div className="h-h2row">
        <h2 className="h-h2">
          <span aria-hidden="true">昔</span> {label}
        </h2>
        {next && next.id !== lead.id && (
          <button type="button" className="i-link" onClick={() => setOther(pickMemory(shots, today, Math.random(), lead.id)?.id ?? null)}>
            Another ↻
          </button>
        )}
      </div>
      <button type="button" className="al-fb__open" onClick={() => openPhotos(all, lead.id)} aria-label={`${label}, ${shortDay(lead.date, today)}${lead.caption ? `: ${lead.caption}` : ''}. ${all.length} ${all.length === 1 ? 'photo' : 'photos'}`}>
        <span className="al-fb__stack" key={lead.id} aria-hidden="true">
          {stack.map((s, i) => (
            <span key={s.id} className="al-fb__print" style={{ '--i': i } as CSSProperties}>
              <Photo shot={s} small />
            </span>
          ))}
        </span>
        <span className="al-fb__t">
          <b>{lead.caption || (lead.role === 'face' ? 'Your face that day' : 'No words, just the picture')}</b>
          <small>
            {shortDay(lead.date, today)} · {all.length} {all.length === 1 ? 'photo' : 'photos'}
          </small>
        </span>
      </button>
      {(backs.length > 1 || (picked && backs.length > 0)) && (
        <div className="i-chips" role="group" aria-label="How far back">
          {backs.map((b, i) => (
            <button key={b.date} type="button" className="i-chip" aria-pressed={back === b} onClick={() => (setAt(i), setOther(null))}>
              {b.label}
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
