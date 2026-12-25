/**
 * Pictures made from the album, drawn on a canvas on this device: a postcard of one photo, and a poster
 * of a month. Nothing is uploaded; what comes out goes to the phone's share sheet or a download.
 */
import { loadSectionFonts } from '../../app/sectionLook';
import { MONTH_NAMES, stamp, type AlbumDay, type Shot } from '../../domain/album/album';
import { daysOfMonth, posterPicks, posterRows } from '../../domain/album/recall';
import { longDay } from '../../domain/log/dates';
import { photoBlob } from '../../lib/photos';
import { bitmapOf } from './video';

export type CardShape = 'card' | 'story';
export interface Made {
  blob: Blob;
  name: string;
}

const PAPER = '#f7f1e8';
const INK = '#2b1f1a';
const AMBER = '#ffae5c';
const LABEL = "Syne, 'Zen Kaku Gothic New', system-ui, sans-serif";
const MONO = "'DM Mono', ui-monospace, monospace";
const MARKER = "'Permanent Marker', 'Marker Felt', 'Comic Sans MS', cursive";

/** The album's own lettering, if it can be had within a moment (offline it falls back to the phone's). */
async function lettering(text: string) {
  loadSectionFonts('album');
  const want = ["800 60px Syne", "400 30px 'DM Mono'", "400 40px 'Permanent Marker'"];
  const by = performance.now() + 2500;
  while (performance.now() < by) {
    const got = await Promise.all(want.map((f) => document.fonts.load(f, text || 'a').catch(() => [])));
    if (got.every((g) => g.length)) return;
    await new Promise((r) => setTimeout(r, 120));
  }
}

function blank(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const x = c.getContext('2d')!;
  x.imageSmoothingQuality = 'high';
  const g = x.createRadialGradient(w * 0.86, h * 0.04, 0, w * 0.5, h * 0.4, h * 0.85);
  g.addColorStop(0, '#7a1c0c');
  g.addColorStop(0.45, '#2f0f0a');
  g.addColorStop(1, '#120908');
  x.fillStyle = g;
  x.fillRect(0, 0, w, h);
  return [c, x] as const;
}

const out = (c: HTMLCanvasElement) =>
  new Promise<Blob>((yes, no) => c.toBlob((b) => (b ? yes(b) : no(new Error('This browser couldn’t make the picture'))), 'image/jpeg', 0.92));

/** Fill a box with a picture, centred, nothing stretched. */
function cover(x: CanvasRenderingContext2D, b: ImageBitmap, left: number, top: number, w: number, h: number) {
  const s = Math.max(w / b.width, h / b.height);
  const sw = w / s;
  const sh = h / s;
  x.drawImage(b, (b.width - sw) / 2, (b.height - sh) / 2, sw, sh, left, top, w, h);
}

function glow(x: CanvasRenderingContext2D, text: string, left: number, top: number, size: number) {
  x.save();
  x.font = `500 ${size}px ${MONO}`;
  x.textAlign = 'right';
  x.shadowColor = '#ff5a1f';
  x.shadowBlur = size * 0.45;
  x.fillStyle = AMBER;
  x.fillText(text, left, top);
  x.restore();
}

/** Break words into lines that fit; what doesn't fit in `max` lines ends in "…". */
function lines(x: CanvasRenderingContext2D, text: string, width: number, max: number): string[] {
  const done: string[] = [];
  let line = '';
  // long words (and languages without spaces) break anywhere
  const bits = text.split(/(\s+)/).flatMap((w) => (x.measureText(w).width > width ? [...w] : [w]));
  for (const w of bits) {
    if (x.measureText(line + w).width > width && line.trim()) {
      done.push(line.trim());
      line = w.trimStart();
    } else line += w;
  }
  if (line.trim()) done.push(line.trim());
  if (done.length <= max) return done;
  let last = done[max - 1];
  while (last && x.measureText(`${last}…`).width > width) last = last.slice(0, -1);
  return [...done.slice(0, max - 1), `${last}…`];
}

/** One photo as a print pinned up in the darkroom, with its words and its date. */
export async function makePostcard(shot: Shot, shape: CardShape): Promise<Made> {
  // the full photo only: its thumbnail would come out as a blur
  const [, full] = await Promise.all([lettering(shot.caption), photoBlob(shot.path).catch(() => null)]);
  if (!full) throw new Error(shot.path.startsWith('local:') ? 'That photo is still on another device' : 'The photo couldn’t be fetched. Check your connection');
  const b = await createImageBitmap(full);
  const W = 1080;
  const H = shape === 'story' ? 1920 : 1350;
  const [c, x] = blank(W, H);
  const side = 34;
  x.font = `400 58px ${MARKER}`;
  const maxW = W * 0.84 - side * 2;
  // the words' height is only known once the print's width is, so allow for two lines
  const foot = shot.caption ? 210 : 110;
  const s = Math.min(maxW / b.width, (H * (shape === 'story' ? 0.66 : 0.76) - side - foot) / b.height);
  const w = b.width * s;
  const h = b.height * s;
  const pw = w + side * 2;
  const ph = h + side + foot;
  x.save();
  x.translate(W / 2, H / 2 - (shape === 'story' ? 40 : 20));
  x.rotate((-1.6 * Math.PI) / 180);
  x.shadowColor = 'rgb(0 0 0 / 0.6)';
  x.shadowBlur = 60;
  x.shadowOffsetY = 34;
  x.fillStyle = PAPER;
  x.fillRect(-pw / 2, -ph / 2, pw, ph);
  x.shadowColor = 'transparent';
  x.drawImage(b, -w / 2, -ph / 2 + side, w, h);
  glow(x, stamp(shot.date), w / 2 - 24, -ph / 2 + side + h - 28, 40);
  if (shot.caption) {
    x.font = `400 58px ${MARKER}`;
    x.fillStyle = INK;
    x.textAlign = 'center';
    const words = lines(x, shot.caption, w, 2);
    words.forEach((l, i) => x.fillText(l, 0, -ph / 2 + side + h + (words.length === 1 ? 128 : 86 + i * 72)));
  }
  // a strip of tape holding it up
  x.translate(0, -ph / 2);
  x.rotate((3 * Math.PI) / 180);
  x.fillStyle = 'rgb(255 214 150 / 0.72)';
  x.fillRect(-95, -28, 190, 56);
  x.restore();
  x.textAlign = 'center';
  x.fillStyle = '#f0d6c6';
  x.font = `400 34px ${MONO}`;
  x.fillText(longDay(shot.date), W / 2, H - (shape === 'story' ? 150 : 48));
  b.close();
  return { blob: await out(c), name: `lifetracker-postcard-${shot.date}.jpg` };
}

/** A month on one tall sheet: up to twelve of its days, its name and how much was kept. */
export async function makePoster(days: Map<string, AlbumDay>, month: string): Promise<Made> {
  const name = MONTH_NAMES[Number(month.slice(5)) - 1];
  const kept = daysOfMonth(days, month);
  const picks = posterPicks(days, month);
  const [, all] = await Promise.all([lettering(name), Promise.all(picks.map((s) => bitmapOf(s)))]);
  const have = picks.map((s, i) => ({ s, b: all[i] })).filter((p): p is { s: Shot; b: ImageBitmap } => !!p.b);
  if (!have.length) throw new Error('None of that month’s photos are on this device yet');
  const W = 1080;
  const H = 1920;
  const [c, x] = blank(W, H);
  const pad = 64;
  x.fillStyle = '#fbeee2';
  x.textAlign = 'left';
  let size = 150;
  do x.font = `800 ${size}px ${LABEL}`;
  while (x.measureText(name).width > W - pad * 2 && (size -= 4) > 40);
  x.fillText(name, pad - 4, 226);
  x.font = `400 36px ${MONO}`;
  x.fillStyle = AMBER;
  x.fillText(`${month.slice(0, 4)} · on film`, pad, 290);

  const top = 340;
  const bottom = H - 170;
  const gap = 14;
  const rows = posterRows(have.length);
  const rh = (bottom - top - gap * (rows.length - 1)) / rows.length;
  let i = 0;
  rows.forEach((n, r) => {
    const cw = (W - pad * 2 - gap * (n - 1)) / n;
    for (let k = 0; k < n; k++, i++) {
      const { s, b } = have[i];
      const left = pad + k * (cw + gap);
      const y = top + r * (rh + gap);
      x.fillStyle = PAPER;
      x.fillRect(left, y, cw, rh);
      cover(x, b, left + 8, y + 8, cw - 16, rh - 16);
      glow(x, String(Number(s.date.slice(8))), left + cw - 24, y + rh - 28, 36);
      b.close();
    }
  });

  const faces = [...kept.values()].filter((d) => d.face).length;
  const memories = [...kept.values()].reduce((n, d) => n + d.memories.length, 0);
  x.textAlign = 'left';
  x.fillStyle = '#f0d6c6';
  x.font = `400 34px ${MONO}`;
  x.fillText([`${kept.size} ${kept.size === 1 ? 'day' : 'days'}`, faces ? `${faces} ${faces === 1 ? 'face' : 'faces'}` : '', memories ? `${memories} ${memories === 1 ? 'memory' : 'memories'}` : ''].filter(Boolean).join(' · '), pad, H - 84);
  return { blob: await out(c), name: `lifetracker-${name.toLowerCase()}-${month.slice(0, 4)}.jpg` };
}
