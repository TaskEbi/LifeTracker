/**
 * Bring in old photos: choose a lot at once, and each goes on the day it was taken (read from the file
 * on this device). Shows the plan first; nothing is added until that is confirmed.
 */
import { useEffect, useRef, useState } from 'react';
import { registerSheet } from '../../app/sheetRegistry';
import { closeSheet } from '../../app/sheets';
import { data } from '../../data/store';
import { useToday } from '../../data/lt';
import { MEMORIES_PER_DAY, type ShotRole } from '../../domain/album/album';
import { nameTaken, photoTaken, planImport, takenAt, videoTaken, type Found, type ImportPlan, type Taken } from '../../domain/album/taken';
import { shortDay } from '../../domain/log/dates';
import { Sheet } from '../../ui/i/Sheet';
import { isVideoFile, readClip } from './clip';
import { addClip, addShot, albumOf } from './store';

const KB = 1024;
const bytes = async (b: Blob) => new Uint8Array(await b.arrayBuffer());

/** A moment on the clock of the time zone the app is set to. */
function onClock(ms: number, timeZone: string): { date: string; time: string } {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(new Date(ms)).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}:${p.second}` };
}

/** When a file was taken: what the camera wrote in it, else a date in its name. */
async function readTaken(f: File, timeZone: string): Promise<Taken | null> {
  try {
    if (isVideoFile(f)) {
      // the date sits at the start or the end of a video, never in the middle
      const ms = videoTaken(await bytes(f.slice(0, KB * KB))) ?? (f.size > KB * KB ? videoTaken(await bytes(f.slice(-KB * KB))) : null);
      if (ms) return { ...onClock(ms, timeZone), from: 'video' };
    } else {
      const got = photoTaken(await bytes(f.slice(0, 512 * KB))) ?? (f.size > 512 * KB && f.size < 30 * KB * KB ? photoTaken(await bytes(f)) : null);
      if (got) return { ...got, from: 'photo' };
    }
  } catch {
    /* unreadable: the name may still say */
  }
  const named = nameTaken(f.name);
  return named ? { ...named, from: 'name' } : null;
}

type Step = { k: 'choose' } | { k: 'reading'; done: number; of: number } | { k: 'plan'; files: File[]; found: Found[]; plan: ImportPlan } | { k: 'adding'; done: number; of: number } | { k: 'done'; added: number; days: number; failed: { name: string; why: string }[]; stopped: boolean };

const photos = (n: number) => `${n} ${n === 1 ? 'photo' : 'photos'}`;

function Import() {
  const today = useToday();
  const [role, setRole] = useState<ShotRole>('memory');
  const [step, setStep] = useState<Step>({ k: 'choose' });
  const [loose, setLoose] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const live = useRef(true);
  const stop = useRef(false);
  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
    };
  }, []);

  const perDay = role === 'face' ? 1 : MEMORIES_PER_DAY;
  const planFor = (found: Found[]) =>
    planImport(
      found,
      today,
      (date) => {
        const day = albumOf(data.get()).days.get(date);
        const mine = role === 'face' ? (day?.face ? [day.face] : []) : (day?.memories ?? []);
        return { memories: mine.length, at: mine.map((s) => s.at) };
      },
      perDay,
    );

  const choose = async (all: File[]) => {
    const files = role === 'face' ? all.filter((f) => !isVideoFile(f)) : all;
    if (!files.length) return;
    const zone = data.get().settings.log_timezone;
    const found: Found[] = [];
    setStep({ k: 'reading', done: 0, of: files.length });
    for (let i = 0; i < files.length; i++) {
      found.push({ i, taken: await readTaken(files[i], zone) });
      if (!live.current) return;
      setStep({ k: 'reading', done: i + 1, of: files.length });
    }
    setStep({ k: 'plan', files, found, plan: planFor(found) });
  };

  const add = async (files: File[], plan: ImportPlan) => {
    const jobs = plan.days.flatMap((d) => d.files.map((f) => ({ date: d.date, f })));
    const failed: { name: string; why: string }[] = [];
    const on = new Set<string>();
    let added = 0;
    stop.current = false;
    setStep({ k: 'adding', done: 0, of: jobs.length });
    // one at a time: a phone can't open fifty photos at once
    for (const { date, f } of jobs) {
      if (stop.current || !live.current) break;
      const file = files[f.i];
      const at = f.taken ? takenAt(f.taken) : undefined;
      try {
        // a face from another device may have arrived since the plan was made: never put one over it
        if (role === 'face' && albumOf(data.get()).days.get(date)?.face) {
          failed.push({ name: file.name, why: 'that day already has a face' });
          setStep({ k: 'adding', done: added + failed.length, of: jobs.length });
          continue;
        }
        if (isVideoFile(file)) await addClip(await readClip(file), date, '', at);
        else await addShot(file, date, role, '', at);
        added++;
        on.add(date);
      } catch (e) {
        failed.push({ name: file.name, why: isVideoFile(file) && e instanceof Error ? e.message : 'it couldn’t be read' });
      }
      if (live.current) setStep({ k: 'adding', done: added + failed.length, of: jobs.length });
    }
    if (live.current) setStep({ k: 'done', added, days: on.size, failed, stopped: stop.current });
  };

  const picker = (
    <input
      ref={input}
      type="file"
      accept={role === 'face' ? 'image/*' : 'image/*,video/*'}
      multiple
      hidden
      aria-label="Choose old photos"
      onChange={(e) => {
        const files = [...(e.target.files ?? [])];
        e.target.value = '';
        void choose(files);
      }}
    />
  );
  const total = step.k === 'plan' ? step.plan.days.reduce((n, d) => n + d.files.length, 0) : 0;
  const footer =
    step.k === 'choose' ? (
      <button type="button" className="i-btn i-btn--sig" onClick={() => input.current?.click()}>
        Choose photos
      </button>
    ) : step.k === 'plan' ? (
      <>
        <button type="button" className="i-btn" onClick={() => setStep({ k: 'choose' })}>
          Back
        </button>
        <button type="button" className="i-btn i-btn--sig" disabled={!total} onClick={() => void add(step.files, step.plan)}>
          Add {photos(total)}
        </button>
      </>
    ) : step.k === 'adding' ? (
      <button type="button" className="i-btn" onClick={() => (stop.current = true)}>
        Stop here
      </button>
    ) : step.k === 'done' ? (
      <button type="button" className="i-btn i-btn--sig" onClick={closeSheet}>
        Done
      </button>
    ) : undefined;

  return (
    <Sheet title="Bring in old photos" onClose={closeSheet} footer={footer}>
      {picker}
      {step.k === 'choose' && (
        <>
          <p className="i-note">Choose as many as you like. Each one goes on the day it was taken, read from the photo itself on this device. You’ll see where they’re going before anything is added.</p>
          <div className="i-chips" role="group" aria-label="Add them as">
            <button type="button" className="i-chip" aria-pressed={role === 'memory'} onClick={() => setRole('memory')}>
              Memories
            </button>
            <button type="button" className="i-chip" aria-pressed={role === 'face'} onClick={() => setRole('face')}>
              Faces
            </button>
          </div>
          <p className="i-note">{role === 'face' ? 'One face a day, only on days that don’t have one yet. They join the timelapse in the year’s reel.' : `Photos and short videos, up to ${MEMORIES_PER_DAY} a day.`}</p>
        </>
      )}
      {(step.k === 'reading' || step.k === 'adding') && (
        <div className="al-imp__run">
          <p role="status">
            {step.k === 'reading' ? 'Reading the dates' : 'Adding'} · {step.done} of {step.of}
          </p>
          <span className="al-imp__bar" aria-hidden="true">
            <i style={{ width: `${(step.done / Math.max(1, step.of)) * 100}%` }} />
          </span>
          {step.k === 'adding' && <p className="i-note">Keep this open until it’s done. What’s already added stays.</p>}
        </div>
      )}
      {step.k === 'plan' && (
        <>
          <p className="al-imp__sum">
            {total ? (
              <>
                <b>{photos(total)}</b> onto <b>{step.plan.days.length === 1 ? '1 day' : `${step.plan.days.length} days`}</b>
              </>
            ) : (
              <b>Nothing to add yet</b>
            )}
          </p>
          {step.plan.days.length > 0 && (
            <ul className="al-imp__days" aria-label="Where they’re going">
              {step.plan.days.map((d) => (
                <li key={d.date}>
                  <span>
                    {shortDay(d.date)} {d.date.slice(0, 4)}
                  </span>
                  <b>{d.files.length}</b>
                </li>
              ))}
            </ul>
          )}
          {step.plan.already.length > 0 && <p className="i-note">{photos(step.plan.already.length)} already in the album, left out.</p>}
          {step.plan.full.length > 0 && <p className="i-note">{role === 'face' ? `${photos(step.plan.full.length)} left out: that day already has a face.` : `${photos(step.plan.full.length)} left out: a day holds ${MEMORIES_PER_DAY}.`}</p>}
          {step.plan.undated.length > 0 && (
            <div className="al-imp__loose">
              <p className="i-note">
                {photos(step.plan.undated.length)} {step.plan.undated.length === 1 ? 'doesn’t' : 'don’t'} say when {step.plan.undated.length === 1 ? 'it was' : 'they were'} taken. Pick a day, or leave {step.plan.undated.length === 1 ? 'it' : 'them'} out.
              </p>
              <label className="i-field">
                <span className="i-lab">The day for these</span>
                <input className="i-input" type="date" max={today} value={loose} onChange={(e) => setLoose(e.target.value)} />
              </label>
              <button
                type="button"
                className="i-btn i-btn--sm"
                disabled={!loose || loose > today}
                onClick={() => {
                  const left = new Set(step.plan.undated.map((f) => f.i));
                  const found = step.found.map((f) => (left.has(f.i) ? { ...f, taken: { date: loose, time: null, from: 'name' as const } } : f));
                  setStep({ ...step, found, plan: planFor(found) });
                }}
              >
                Put them on that day
              </button>
            </div>
          )}
        </>
      )}
      {step.k === 'done' && (
        <div className="al-imp__run">
          <p className="al-imp__sum" role="status">
            {step.added ? (
              <>
                <b>{photos(step.added)}</b> added to <b>{step.days === 1 ? '1 day' : `${step.days} days`}</b>
                {step.stopped ? ', then stopped' : ''}
              </>
            ) : (
              <b>Nothing was added</b>
            )}
          </p>
          {step.failed.length > 0 && (
            <ul className="al-imp__bad" aria-label="Left out">
              {step.failed.map((f, i) => (
                <li key={i}>
                  {f.name}: {f.why}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </Sheet>
  );
}

registerSheet('album-import', Import);
