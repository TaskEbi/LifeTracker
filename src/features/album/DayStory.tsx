import { useMemo, type ReactNode } from 'react';
import { loggedOn } from '../../data/logged';
import { data } from '../../data/store';
import { weatherOf } from '../../domain/hq/checkin';
import { shortMinutes } from '../../domain/log/duration';
import { outingOf, tripOf } from '../../domain/places/model';
import { useStore } from '../../lib/createStore';
import { useHq } from '../hq/store';

/** What else the app knows about a day, beside its photos: mood, diary, what you did, sleep, where you were. */
export function DayStory({ date }: { date: string }) {
  const st = useStore(data, (s) => s);
  const hq = useHq();
  const rows = useMemo(() => {
    const out: { k: string; label: string; text: ReactNode }[] = [];
    for (const r of st.lt_records.values()) {
      if (r.deleted_at) continue;
      if (r.kind === 'pl_trip') {
        const t = tripOf(r);
        if (t && t.from <= date && t.to >= date) out.push({ k: '旅', label: 'Trip', text: t.title });
      } else if (r.kind === 'pl_out') {
        const o = outingOf(r);
        if (o?.date === date) out.push({ k: '外', label: 'Outside', text: `${o.what ? `${o.what} · ` : ''}${shortMinutes(o.minutes)}` });
      }
    }
    const mood = hq.checkIns.find((c) => c.date === date);
    if (mood) out.push({ k: '天', label: 'Mood', text: [weatherOf(mood.mood).name, mood.energy ? `energy ${mood.energy}/5` : '', mood.note].filter(Boolean).join(' · ') });
    const diary = hq.diary.find((d) => d.date === date);
    if (diary) out.push({ k: '記', label: 'Diary', text: diary.text });
    const did = loggedOn(st, date);
    if (did.length) out.push({ k: '動', label: 'Did', text: did.map((l) => `${l.name} ${shortMinutes(l.minutes)}`).join(', ') });
    const sleep = [...st.log_metrics.values()].find((m) => !m.deleted_at && m.metric === 'sleep' && m.date === date);
    if (sleep) out.push({ k: '眠', label: 'Slept', text: shortMinutes(sleep.minutes) });
    return out;
  }, [st, hq, date]);
  if (!rows.length) return null;
  return (
    <section className="al-story" aria-labelledby="al-story-h">
      <div className="al-h2">
        <h2 id="al-story-h">
          <span aria-hidden="true">話</span> The rest of the day
        </h2>
      </div>
      <dl>
        {rows.map((r, i) => (
          <div key={i}>
            <dt>
              <span aria-hidden="true">{r.k}</span> {r.label}
            </dt>
            <dd>{r.text}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
