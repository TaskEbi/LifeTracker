/**
 * When a photo or video was taken, read from the file itself, so old ones can be put on the day they
 * belong to: a photo's EXIF date, a video's own creation time, or a date in the file's name. Pure
 * (works on bytes); nothing leaves the device.
 */
import { isDate } from '../log/dates';

export interface Taken {
  date: string;
  /** HH:MM:SS on the camera's clock, if it was given. */
  time: string | null;
  from: 'photo' | 'video' | 'name';
}

const sane = (date: string) => isDate(date) && date >= '1990-01-01';

/** "2026:10:14 18:03:22" as the camera writes it. */
export function exifDate(text: string): { date: string; time: string } | null {
  const m = /^(\d{4})[:-](\d{2})[:-](\d{2})[ T](\d{2}):(\d{2}):(\d{2})/.exec(text);
  if (!m) return null;
  const date = `${m[1]}-${m[2]}-${m[3]}`;
  return sane(date) && +m[4] < 24 && +m[5] < 60 && +m[6] < 60 ? { date, time: `${m[4]}:${m[5]}:${m[6]}` } : null;
}

/**
 * The date taken from a photo's EXIF block, wherever it sits in the first part of the file (JPEG, HEIC
 * and WebP all carry the same block). Prefers the moment of the shot over the file's last change.
 */
export function photoTaken(bytes: Uint8Array): { date: string; time: string } | null {
  for (let i = 0; i + 14 < bytes.length; i++) {
    // "Exif\0\0", then the TIFF header
    if (bytes[i] !== 0x45 || bytes[i + 1] !== 0x78 || bytes[i + 2] !== 0x69 || bytes[i + 3] !== 0x66 || bytes[i + 4] !== 0 || bytes[i + 5] !== 0) continue;
    const got = tiffDate(bytes.subarray(i + 6));
    if (got) return got;
  }
  return null;
}

function tiffDate(b: Uint8Array): { date: string; time: string } | null {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const le = b[0] === 0x49 && b[1] === 0x49;
  if (!le && !(b[0] === 0x4d && b[1] === 0x4d)) return null;
  const u16 = (o: number) => (o + 2 <= b.length ? v.getUint16(o, le) : 0);
  const u32 = (o: number) => (o + 4 <= b.length ? v.getUint32(o, le) : 0);
  if (u16(2) !== 42) return null;
  const text = (o: number) => {
    const at = u32(o + 8);
    return at + 19 <= b.length ? String.fromCharCode(...b.subarray(at, at + 19)) : '';
  };
  /** Finds a tag's entry in a directory. */
  const entry = (dir: number, tag: number) => {
    const n = u16(dir);
    for (let k = 0; k < n && k < 512; k++) if (u16(dir + 2 + k * 12) === tag) return dir + 2 + k * 12;
    return 0;
  };
  const ifd0 = u32(4);
  if (!ifd0) return null;
  const exif = entry(ifd0, 0x8769);
  if (exif) {
    const dir = u32(exif + 8);
    for (const tag of [0x9003, 0x9004]) {
      const e = dir ? entry(dir, tag) : 0;
      const got = e ? exifDate(text(e)) : null;
      if (got) return got;
    }
  }
  const e = entry(ifd0, 0x0132);
  return e ? exifDate(text(e)) : null;
}

/** Seconds from 1904 (a video's clock) to 1970. */
const MAC_EPOCH = 2_082_844_800;

/** A video's creation moment (UTC milliseconds) from its `mvhd` box, if this part of the file has it. */
export function videoTaken(bytes: Uint8Array): number | null {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  for (let i = 0; i + 20 < bytes.length; i++) {
    if (bytes[i] !== 0x6d || bytes[i + 1] !== 0x76 || bytes[i + 2] !== 0x68 || bytes[i + 3] !== 0x64) continue;
    const version = bytes[i + 4];
    const sec = version === 1 ? v.getUint32(i + 8) * 2 ** 32 + v.getUint32(i + 12) : v.getUint32(i + 8);
    const ms = (sec - MAC_EPOCH) * 1000;
    if (ms > Date.UTC(1995, 0, 1) && ms < Date.UTC(2100, 0, 1)) return ms;
  }
  return null;
}

/** A date in a file's name: IMG_20261014_180322.jpg, 2026-10-14 18.03.22.png, WhatsApp Image 2026-10-14 at… */
export function nameTaken(name: string): { date: string; time: string | null } | null {
  const m = /(?:^|[^\d])((?:19|20)\d{2})[-_.]?(\d{2})[-_.]?(\d{2})(?:[ _T-]+(?:at )?(\d{2})[-_.:]?(\d{2})[-_.:]?(\d{2}))?(?!\d)/.exec(name);
  if (!m) return null;
  const date = `${m[1]}-${m[2]}-${m[3]}`;
  if (!sane(date)) return null;
  const time = m[4] && +m[4] < 24 && +m[5] < 60 && +m[6] < 60 ? `${m[4]}:${m[5]}:${m[6]}` : null;
  return { date, time };
}

// ─── which day each file goes on ────────────────────────────────────────────

export interface Found {
  /** The file's place in the list that was chosen. */
  i: number;
  taken: Taken | null;
}
export interface ImportPlan {
  /** By day, oldest first; each day takes only what it has room for. */
  days: { date: string; files: Found[] }[];
  /** Already in the album: same day, same moment. */
  already: Found[];
  /** The day is full. */
  full: Found[];
  /** No date in the file, or a date that hasn't happened yet. */
  undated: Found[];
}

/** The moment kept with an imported photo, so it sorts within its day and isn't brought in twice. */
export const takenAt = (t: Taken) => `${t.date}T${t.time ?? '12:00:00'}.000Z`;

export function planImport(found: Found[], today: string, have: (date: string) => { memories: number; at: string[] }, perDay: number): ImportPlan {
  const plan: ImportPlan = { days: [], already: [], full: [], undated: [] };
  const by = new Map<string, Found[]>();
  const sorted = [...found].sort((a, b) => (a.taken && b.taken ? takenAt(a.taken).localeCompare(takenAt(b.taken)) || a.i - b.i : a.i - b.i));
  for (const f of sorted) {
    if (!f.taken || f.taken.date > today) {
      plan.undated.push(f);
      continue;
    }
    const at = takenAt(f.taken);
    const day = have(f.taken.date);
    // only an exact moment says it's the same photo; a bare date can't
    if (f.taken.time && day.at.includes(at)) {
      plan.already.push(f);
      continue;
    }
    const list = by.get(f.taken.date) ?? [];
    if (day.memories + list.length >= perDay) {
      plan.full.push(f);
      continue;
    }
    by.set(f.taken.date, [...list, f]);
  }
  plan.days = [...by.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([date, files]) => ({ date, files }));
  return plan;
}
