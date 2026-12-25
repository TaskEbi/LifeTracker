import { useDeferredValue, useMemo, useState } from 'react';
import { useToday } from '../../data/lt';
import { toast } from '../../data/ui';
import { clipLength, type Shot } from '../../domain/album/album';
import { findShots, pickMemory, type FindKind } from '../../domain/album/recall';
import { shortDay } from '../../domain/log/dates';
import { openPhotos } from './door';
import { Photo } from './Photo';

const KINDS: { id: FindKind; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'fav', label: '♥ Favourites' },
  { id: 'words', label: 'With words' },
  { id: 'video', label: 'Videos' },
  { id: 'face', label: 'Faces' },
];
const PAGE = 90;

/** Every photo in one place: find one by its words, its month or its kind, or let the album pick. */
export function Find({ shots }: { shots: Shot[] }) {
  const today = useToday();
  const [q, setQ] = useState('');
  const [kind, setKind] = useState<FindKind>('all');
  const [n, setN] = useState(PAGE);
  const [last, setLast] = useState<string>();
  const query = useDeferredValue(q);
  const found = useMemo(() => findShots(shots, query, kind), [shots, query, kind]);
  const roll = () => {
    const s = pickMemory(shots, today, Math.random(), last);
    if (!s) return toast('Nothing from before today to pick from yet');
    setLast(s.id);
    openPhotos([s], s.id);
  };
  return (
    <section className="al-find" aria-label="Find a photo">
      <div className="al-find__q">
        <input type="search" className="i-input" value={q} placeholder="bridge, october, 2026…" aria-label="Search the album" enterKeyHint="search" onChange={(e) => (setQ(e.target.value), setN(PAGE))} />
        <button type="button" className="al-btn" onClick={roll}>
          <span aria-hidden="true">籤</span> Surprise me
        </button>
      </div>
      <div className="i-chips" role="group" aria-label="Show">
        {KINDS.map((k) => (
          <button key={k.id} type="button" className="i-chip" aria-pressed={kind === k.id} onClick={() => (setKind(k.id), setN(PAGE))}>
            {k.label}
          </button>
        ))}
      </div>
      <p className="al-find__n" role="status">
        {found.length} {found.length === 1 ? 'photo' : 'photos'}
      </p>
      {found.length ? (
        <ul className="al-finds" aria-label="Photos">
          {found.slice(0, n).map((s) => (
            <li key={s.id}>
              <button type="button" onClick={() => openPhotos(found, s.id)} aria-label={`${s.role === 'face' ? 'Face' : s.video ? `Video ${clipLength(s.dur)}` : 'Memory'}, ${shortDay(s.date)} ${s.date.slice(0, 4)}${s.caption ? `: ${s.caption}` : ''}${s.fav ? ' (favourite)' : ''}`}>
                <Photo shot={s} small />
                <small>{shortDay(s.date, today.slice(0, 4))}</small>
                {s.fav && <i aria-hidden="true">♥</i>}
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="al-hint">
          {!shots.length
            ? 'Nothing in the album yet. Everything you add turns up here.'
            : kind === 'fav' && !query
              ? 'No favourites yet. Open any photo and tap the heart.'
              : 'Nothing matches. Try fewer words, or a month.'}
        </p>
      )}
      {found.length > n && (
        <button type="button" className="al-btn" onClick={() => setN(n + PAGE)}>
          Show {Math.min(PAGE, found.length - n)} more
        </button>
      )}
    </section>
  );
}
