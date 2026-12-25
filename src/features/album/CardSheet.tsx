import { useEffect, useState } from 'react';
import { registerSheet } from '../../app/sheetRegistry';
import { closeSheet, openSheet, type SheetSpec } from '../../app/sheets';
import { data } from '../../data/store';
import { toast } from '../../data/ui';
import { MONTH_NAMES } from '../../domain/album/album';
import { longDay } from '../../domain/log/dates';
import { Sheet } from '../../ui/i/Sheet';
import { makePostcard, makePoster, type CardShape, type Made } from './cards';
import { saveAndTell } from './save';
import { albumOf } from './store';

/** A postcard of one photo ({id}) or a poster of a month ({month}): see it first, then save or share it. */
function CardSheet({ spec }: { spec: SheetSpec }) {
  const month = typeof spec.month === 'string' ? spec.month : null;
  const [shape, setShape] = useState<CardShape>('card');
  const [made, setMade] = useState<(Made & { url: string }) | null>(null);
  const [why, setWhy] = useState('');
  const [again, setAgain] = useState(0);

  useEffect(() => {
    let live = true;
    let url = '';
    setMade(null);
    setWhy('');
    const album = albumOf(data.get());
    const shot = album.shots.find((s) => s.id === spec.id);
    const work = month ? makePoster(album.days, month) : shot ? makePostcard(shot, shape) : Promise.reject(new Error('That photo has gone'));
    work.then(
      (m) => {
        if (!live) return;
        url = URL.createObjectURL(m.blob);
        setMade({ ...m, url });
      },
      (e: unknown) => live && setWhy(e instanceof Error && e.message ? e.message : 'That couldn’t be made'),
    );
    return () => {
      live = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [month, spec.id, shape, again]);

  const done = () => (spec.back ? openSheet(spec.back as SheetSpec) : closeSheet());
  const shot = albumOf(data.get()).shots.find((s) => s.id === spec.id);
  const what = month ? `${MONTH_NAMES[Number(month.slice(5)) - 1]} ${month.slice(0, 4)} poster` : `Postcard${shot ? `, ${longDay(shot.date)}${shot.caption ? `: ${shot.caption}` : ''}` : ''}`;
  return (
    <Sheet
      title={month ? 'Month poster' : 'Postcard'}
      onClose={done}
      footer={
        <button type="button" className="i-btn i-btn--sig" disabled={!made} onClick={() => made && void saveAndTell(made.blob, made.name, toast)}>
          Save or share
        </button>
      }
    >
      {!month && (
        <div className="i-chips" role="group" aria-label="Shape">
          <button type="button" className="i-chip" aria-pressed={shape === 'card'} onClick={() => setShape('card')}>
            Card
          </button>
          <button type="button" className="i-chip" aria-pressed={shape === 'story'} onClick={() => setShape('story')}>
            Tall
          </button>
        </div>
      )}
      <div className={`al-made${month || shape === 'story' ? ' is-tall' : ''}`} aria-busy={!made && !why}>
        {made ? (
          <img src={made.url} alt={what} />
        ) : why ? (
          <p role="alert">
            {why}.
            <button type="button" className="i-btn i-btn--sm" onClick={() => setAgain((n) => n + 1)}>
              Try again
            </button>
          </p>
        ) : (
          <p role="status">Developing…</p>
        )}
      </div>
      <p className="i-note">Made on this device. It only leaves it if you share it.</p>
    </Sheet>
  );
}

registerSheet('album-card', CardSheet);
