/**
 * Made-up data for the look tour: drawn faces and landscapes, a few months of the Album, some moods,
 * diary answers, places and practice. Nothing here is real. Written straight into the browser's own
 * IndexedDB, in the shapes the app has always stored (some rows leave out newer fields on purpose).
 */
import type { Page } from '@playwright/test';

export const TODAY = '2026-12-25';
export const NOW = new Date(`${TODAY}T18:30:00+08:00`);

export async function seedSample(page: Page) {
  await page.goto('/');
  await page.getByRole('heading', { level: 1 }).first().waitFor();
  await page.evaluate(async (today) => {
    const add = (d: string, n: number) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
    const canvas = (w: number, h: number) => {
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      return [c, c.getContext('2d')!] as const;
    };
    const face = (n: number, w: number) => {
      const h = (w * 4) / 3;
      const [c, x] = canvas(w, h);
      const g = x.createLinearGradient(0, 0, w, h);
      g.addColorStop(0, `hsl(${(n * 23) % 360} 38% 62%)`);
      g.addColorStop(1, `hsl(${(n * 23 + 60) % 360} 42% 34%)`);
      x.fillStyle = g;
      x.fillRect(0, 0, w, h);
      x.fillStyle = `hsl(${(n * 47) % 360} 45% 40%)`;
      x.beginPath();
      x.ellipse(w / 2, h * 1.02, w * 0.46, h * 0.28, 0, 0, 7);
      x.fill();
      x.fillStyle = '#e8b896';
      x.beginPath();
      x.ellipse(w / 2, h * 0.46, w * 0.24, h * 0.24, 0, 0, 7);
      x.fill();
      x.fillStyle = '#2a1c18';
      x.beginPath();
      x.ellipse(w / 2, h * 0.31, w * 0.26, h * 0.13, 0, 0, 7);
      x.fill();
      for (const s of [-1, 1]) {
        x.beginPath();
        x.arc(w / 2 + s * w * 0.09, h * 0.45, w * 0.018, 0, 7);
        x.fill();
      }
      x.strokeStyle = '#8a4a3a';
      x.lineWidth = w * 0.012;
      x.beginPath();
      x.arc(w / 2, h * 0.51, w * 0.07, 0.3, 2.8);
      x.stroke();
      return c;
    };
    const place = (n: number, w: number) => {
      const wide = n % 3 !== 0;
      const cw = wide ? w : w * 0.75;
      const ch = wide ? w * 0.75 : w;
      const [c, x] = canvas(cw, ch);
      const hue = (n * 71) % 360;
      const g = x.createLinearGradient(0, 0, 0, ch);
      g.addColorStop(0, `hsl(${hue} 62% 42%)`);
      g.addColorStop(0.6, `hsl(${(hue + 40) % 360} 78% 70%)`);
      x.fillStyle = g;
      x.fillRect(0, 0, cw, ch);
      x.fillStyle = 'rgb(255 244 214 / 0.95)';
      x.beginPath();
      x.arc(cw * (0.2 + ((n * 13) % 60) / 100), ch * 0.34, cw * 0.07, 0, 7);
      x.fill();
      for (let k = 0; k < 3; k++) {
        x.fillStyle = `hsl(${(hue + 160) % 360} ${40 - k * 6}% ${34 - k * 9}%)`;
        x.beginPath();
        x.moveTo(0, ch);
        for (let i = 0; i <= 24; i++) x.lineTo((cw * i) / 24, ch * (0.58 + k * 0.13) + Math.sin(i * 0.55 + n + k * 2) * ch * 0.05);
        x.lineTo(cw, ch);
        x.fill();
      }
      return c;
    };
    const blobOf = (c: HTMLCanvasElement) => new Promise<Blob>((r) => c.toBlob((b) => r(b!), 'image/jpeg', 0.85));

    const recs: Record<string, unknown>[] = [];
    const blobs: [string, { bytes: ArrayBuffer; type: string }][] = [];
    let seq = 0;
    const rec = (kind: string, date: string, data: Record<string, unknown>, section = 'cabinet') => {
      seq++;
      const at = `${date}T10:00:00.000Z`;
      recs.push({ id: `00000000-0000-4000-8000-${String(seq).padStart(12, '0')}`, section, kind, data, sort_order: seq, archived_at: null, created_at: at, updated_at: at, deleted_at: null });
    };
    const WORDS = ['Sunset from the bridge', 'Noodles after practice', 'The long ride', 'Rain all day', 'Concert night', 'Found this cat', 'Exam over!', 'Beach before dinner', 'New strings', 'Library until late'];
    const shot = async (n: number, date: string, role: 'face' | 'memory', extra: Record<string, unknown> = {}) => {
      const draw = role === 'face' ? face : place;
      const thumb = draw(n, 150).toDataURL('image/jpeg', 0.6);
      // older rows live in the bucket, which isn't there in the tour: they fall back to their thumbnail
      const recent = date >= add(today, -12) || extra.keep;
      delete extra.keep;
      const path = recent ? `local:sample-${n}-${role}` : `album/sample-${n}.webp`;
      if (recent) {
        const b = await blobOf(draw(n, 900));
        blobs.push([path, { bytes: await b.arrayBuffer(), type: b.type }]);
      }
      rec('album_shot', date, { date, role, path, thumb, caption: '', star: false, at: `${date}T09:0${n % 10}:00.000Z`, ...extra });
    };
    let n = 0;
    for (let i = 0; i < 150; i++) {
      const d = add(today, -i);
      n++;
      if (i % 9 !== 4 && i !== 0) await shot(n, d, 'face', i % 14 === 3 ? { caption: 'Tired, but the run was good' } : {});
      const count = i < 14 ? [2, 5, 3, 1, 4, 2, 8][i % 7] : [0, 1, 0, 2, 1, 0, 3][i % 7];
      for (let k = 0; k < count; k++) await shot(n * 10 + k, d, 'memory', { caption: (n + k) % 2 ? WORDS[(n + k) % WORDS.length] : '', star: k === 1, ...((n + k) % 5 === 0 ? { fav: true } : {}) });
    }
    // a year ago and a hundred days ago, for looking back
    await shot(9001, '2025-12-25', 'memory', { caption: 'Christmas lights', keep: true });
    await shot(9002, '2025-12-25', 'face', { keep: true });
    await shot(9003, '2025-12-24', 'memory', { caption: 'Wrapping paper everywhere' });
    // an old row with only the first version's fields
    rec('album_shot', '2025-06-01', { date: '2025-06-01', role: 'memory', path: 'album/old.webp', thumb: place(77, 150).toDataURL('image/jpeg', 0.6) });

    for (let i = 1; i < 40; i++) {
      const d = add(today, -i);
      if (i % 4) rec('hq_checkin', d, { date: d, mood: 1 + ((i * 7) % 5), energy: 1 + ((i * 3) % 5), stress: 1 + (i % 5), tags: ['Friends', 'Music'].slice(i % 2), note: i % 3 ? '' : 'Good practice, then tea.' });
      if (i % 3) rec('hq_diary', d, { date: d, text: ['The walk home in the rain.', 'Finally got the shift clean.', 'Dinner with everyone at the table.'][i % 3] });
    }
    rec('pl_place', '2026-10-02', { name: 'Kyoto', country: 'Japan', state: 'Been', first: '2026-10-02', note: '' });
    rec('pl_trip', '2026-10-01', { title: 'Autumn in Kansai', from: '2026-10-01', to: '2026-10-05', placeIds: [], note: '' });

    const topics = [
      ['violin', 'Violin', 'rose'],
      ['coding', 'Coding', 'blue'],
      ['study', 'Study', 'sage'],
    ].map(([k, name, color], i) => ({ id: `10000000-0000-4000-8000-00000000000${i}`, parent_id: null, name, color, sort_order: i, archived_at: null, created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z', deleted_at: null, k }));
    const entries: Record<string, unknown>[] = [];
    for (let i = 0; i < 60; i++)
      topics.forEach((t, j) => {
        if ((i + j) % 3 === 2) return;
        const d = add(today, -i);
        entries.push({ id: `20000000-0000-4000-8000-${String(i * 10 + j).padStart(12, '0')}`, date: d, topic_id: t.id, subcategory_id: null, minutes: 25 + ((i * 17 + j * 11) % 50), note: null, created_at: `${d}T10:00:00Z`, updated_at: `${d}T10:00:00Z`, deleted_at: null });
      });

    const db = await new Promise<IDBDatabase>((res, rej) => {
      const r = indexedDB.open('lifetracker-local');
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    const tx = db.transaction(['lt_records', 'log_topics', 'log_entries', 'blobs'], 'readwrite');
    for (const r of recs) tx.objectStore('lt_records').put(r);
    for (const { k: _k, ...t } of topics) tx.objectStore('log_topics').put(t);
    for (const e of entries) tx.objectStore('log_entries').put(e);
    for (const [k, v] of blobs) tx.objectStore('blobs').put(v, k);
    await new Promise((res, rej) => {
      tx.oncomplete = res;
      tx.onerror = () => rej(tx.error);
    });
    db.close();
  }, TODAY);
}
