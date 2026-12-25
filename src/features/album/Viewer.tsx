/**
 * One photo at a time, as big as the screen: swipe or use the arrows to go through them, double-tap or
 * pinch to look closer. From here a photo can be a favourite, be saved or shared, get words, or become
 * a postcard. Opened with the photos to go through: openPhotos(ids, id).
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent as RPointerEvent } from 'react';
import { navigate } from '../../app/router';
import { loadSectionFonts } from '../../app/sectionLook';
import { registerSheet } from '../../app/sheetRegistry';
import { closeSheet, openSheet, type SheetSpec } from '../../app/sheets';
import { data } from '../../data/store';
import { toast } from '../../data/ui';
import { useToday } from '../../data/lt';
import { stamp, type Shot } from '../../domain/album/album';
import { longDay, relativeDay } from '../../domain/log/dates';
import { useStore } from '../../lib/createStore';
import { photoUrl } from '../../lib/photos';
import { useDialog } from '../../ui/i/useDialog';
import { Photo } from './Photo';
import { saveAndTell, shotFile } from './save';
import { albumOf, toggleFav } from './store';
import './album.css';

const MAX_ZOOM = 4;
type View = { z: number; x: number; y: number };
const FIT: View = { z: 1, x: 0, y: 0 };

function Viewer({ spec }: { spec: SheetSpec }) {
  const all = useStore(data, (s) => albumOf(s).shots);
  const today = useToday();
  const shots = useMemo(() => {
    const by = new Map(all.map((s) => [s.id, s]));
    return (Array.isArray(spec.ids) ? (spec.ids as string[]) : []).map((id) => by.get(id)).filter((s): s is Shot => !!s);
  }, [all, spec.ids]);
  const [id, setId] = useState(String(spec.id ?? ''));
  const at = Math.max(0, shots.findIndex((s) => s.id === id));
  const shot = shots[at] as Shot | undefined;
  const box = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<View>(FIT);
  const [drag, setDrag] = useState<number | null>(null);
  const [way, setWay] = useState<'next' | 'prev' | ''>('');
  const [busy, setBusy] = useState(false);
  const ready = useRef<{ id: string; blob: Blob; name: string } | null>(null);

  const go = (step: 1 | -1) => {
    const next = shots[at + step];
    if (!next) return;
    setWay(step > 0 ? 'next' : 'prev');
    setView(FIT);
    setId(next.id);
  };
  const goRef = useRef(go);
  goRef.current = go;

  useDialog(box, closeSheet, '');
  useEffect(() => loadSectionFonts('album'), []);
  // before the first paint, so a key pressed the moment it opens counts
  useLayoutEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as Element | null)?.closest?.('video')) return; // the video's own keys
      if (e.key === 'ArrowRight') goRef.current(1);
      else if (e.key === 'ArrowLeft') goRef.current(-1);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  // the ones on either side, ready before they're asked for
  useEffect(() => {
    for (const s of [shots[at + 1], shots[at - 1]]) if (s && !s.video) void photoUrl(s.path);
  }, [at, shots]);

  // ─── fingers ───
  const fingers = useRef(new Map<number, { x: number; y: number }>());
  const from = useRef<{ x: number; y: number; view: View; gap: number; t: number } | null>(null);
  const lastTap = useRef(0);

  const clamp = (v: View): View => {
    const r = stage.current?.getBoundingClientRect();
    if (!r || v.z <= 1) return FIT;
    const mx = (r.width * (v.z - 1)) / 2;
    const my = (r.height * (v.z - 1)) / 2;
    return { z: v.z, x: Math.max(-mx, Math.min(mx, v.x)), y: Math.max(-my, Math.min(my, v.y)) };
  };
  const spread = () => {
    const [a, b] = [...fingers.current.values()];
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  };
  const anchor = () => {
    const pts = [...fingers.current.values()];
    from.current = pts.length ? { x: pts.reduce((n, p) => n + p.x, 0) / pts.length, y: pts.reduce((n, p) => n + p.y, 0) / pts.length, view, gap: spread(), t: performance.now() } : null;
  };

  const down = (e: RPointerEvent<HTMLDivElement>) => {
    if ((e.target as Element).closest('button, video')) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    anchor();
  };
  const move = (e: RPointerEvent<HTMLDivElement>) => {
    const f = from.current;
    if (!f || !fingers.current.has(e.pointerId)) return;
    fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const pts = [...fingers.current.values()];
    const x = pts.reduce((n, p) => n + p.x, 0) / pts.length;
    const y = pts.reduce((n, p) => n + p.y, 0) / pts.length;
    if (pts.length > 1 && f.gap) {
      setDrag(null);
      setView(clamp({ z: Math.max(1, Math.min(MAX_ZOOM, (f.view.z * spread()) / f.gap)), x: f.view.x + x - f.x, y: f.view.y + y - f.y }));
    } else if (f.view.z > 1) setView(clamp({ z: f.view.z, x: f.view.x + x - f.x, y: f.view.y + y - f.y }));
    else setDrag(x - f.x);
  };
  const up = (e: RPointerEvent<HTMLDivElement>) => {
    const f = from.current;
    if (!fingers.current.delete(e.pointerId) || !f) return;
    if (fingers.current.size) return anchor();
    from.current = null;
    setDrag(null);
    if (e.type === 'pointercancel') return;
    const dx = e.clientX - f.x;
    const dy = e.clientY - f.y;
    const quick = performance.now() - f.t < 300;
    if (Math.abs(dx) < 8 && Math.abs(dy) < 8 && quick) {
      const now = performance.now();
      if (now - lastTap.current < 320 && !shot?.video) {
        lastTap.current = 0;
        const r = stage.current!.getBoundingClientRect();
        // zoom in on the spot that was tapped
        setView(view.z > 1 ? FIT : clamp({ z: 2.5, x: (r.left + r.width / 2 - e.clientX) * 1.5, y: (r.top + r.height / 2 - e.clientY) * 1.5 }));
      } else lastTap.current = now;
      return;
    }
    if (f.view.z > 1) return;
    if (dy > 110 && Math.abs(dx) < 70) return closeSheet(); // pulled down: put it away
    if (Math.abs(dx) > (quick ? 34 : 80) && Math.abs(dx) > Math.abs(dy)) go(dx < 0 ? 1 : -1);
  };

  if (!shot) {
    return (
      <div className="al-vw" role="dialog" aria-modal="true" aria-label="Photo" tabIndex={-1} ref={box}>
        <p className="al-vw__gone">That photo has gone.</p>
        <button type="button" className="al-btn" onClick={closeSheet}>
          Close
        </button>
      </div>
    );
  }

  const kind = shot.role === 'face' ? 'Face' : shot.video ? 'Video' : 'Memory';
  const save = async () => {
    // the second tap has the file ready, so the phone lets the share sheet open
    if (ready.current?.id !== shot.id) {
      setBusy(true);
      const f = await shotFile(shot).catch(() => null);
      setBusy(false);
      if (!f) return toast(shot.path.startsWith('local:') ? 'That one is still on another device' : 'Couldn’t fetch it. Check your connection');
      ready.current = { id: shot.id, ...f };
    }
    await saveAndTell(ready.current.blob, ready.current.name, toast);
  };
  const lean = drag === null ? 0 : (drag > 0 && at === 0) || (drag < 0 && at === shots.length - 1) ? drag / 4 : drag;

  return (
    <div className="al-vw" role="dialog" aria-modal="true" aria-label={`Photo ${at + 1} of ${shots.length}`} tabIndex={-1} ref={box}>
      <header className="al-vw__top">
        <button
          type="button"
          className="al-vw__day"
          onClick={() => {
            closeSheet();
            navigate('album', shot.date === today ? [] : ['day', shot.date]);
          }}
          aria-label={`Open ${longDay(shot.date)}`}
        >
          <b>{relativeDay(shot.date, today)}</b>
          <small>{longDay(shot.date)} ›</small>
        </button>
        <span className="al-vw__n" aria-hidden="true">
          {at + 1}/{shots.length}
        </span>
        <button type="button" className="al-vw__x" onClick={closeSheet} aria-label="Close">
          ✕
        </button>
      </header>

      <div className={`al-vw__stage${view.z > 1 ? ' is-near' : ''}`} ref={stage} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
        <figure
          key={shot.id}
          className={`al-vw__pic${way ? ` is-${way}` : ''}${drag === null && view.z === 1 ? ' is-still' : ''}`}
          style={{ transform: view.z > 1 ? `translate(${view.x}px, ${view.y}px) scale(${view.z})` : lean ? `translateX(${lean}px) rotate(${lean / 60}deg)` : undefined }}
        >
          <Photo shot={shot} play alt={`${kind}, ${longDay(shot.date)}${shot.caption ? `: ${shot.caption}` : ''}`} />
          {!shot.video && view.z === 1 && <span className="al-stamp">{stamp(shot.date)}</span>}
        </figure>
        {at > 0 && (
          <button type="button" className="al-vw__go al-vw__go--prev" onClick={() => go(-1)} aria-label="Previous photo">
            ‹
          </button>
        )}
        {at < shots.length - 1 && (
          <button type="button" className="al-vw__go al-vw__go--next" onClick={() => go(1)} aria-label="Next photo">
            ›
          </button>
        )}
      </div>

      <p className={`al-vw__cap${shot.caption ? '' : ' is-none'}`} aria-live="polite">
        {shot.caption || (shot.role === 'face' ? 'Face of the day' : 'No words yet')}
      </p>

      <div className="al-vw__bar" role="group" aria-label="This photo">
        <button type="button" className={shot.fav ? 'is-on' : ''} aria-pressed={shot.fav} onClick={() => toggleFav(shot.id)}>
          <i aria-hidden="true">{shot.fav ? '♥' : '♡'}</i>
          Favourite
        </button>
        <button type="button" onClick={() => openSheet({ type: 'album-shot', id: shot.id, back: { ...spec, id: shot.id } })}>
          <i aria-hidden="true">✎</i>
          Edit
        </button>
        {!shot.video && (
          <button type="button" onClick={() => openSheet({ type: 'album-card', id: shot.id, back: { ...spec, id: shot.id } })}>
            <i aria-hidden="true">❏</i>
            Postcard
          </button>
        )}
        <button type="button" onClick={() => void save()} disabled={busy}>
          <i aria-hidden="true">↓</i>
          {busy ? 'Fetching…' : 'Save'}
        </button>
      </div>
    </div>
  );
}

registerSheet('album-view', Viewer);
