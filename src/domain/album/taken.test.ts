import { describe, expect, it } from 'vitest';
import { exifDate, nameTaken, photoTaken, planImport, takenAt, videoTaken, type Taken } from './taken';

/** The start of a photo with an EXIF block, as a camera writes it. */
function photo(le: boolean, opts: { original?: string; modified?: string }): Uint8Array {
  const tiff = new Uint8Array(160);
  const v = new DataView(tiff.buffer);
  tiff.set(le ? [0x49, 0x49] : [0x4d, 0x4d]);
  v.setUint16(2, 42, le);
  v.setUint32(4, 8, le);
  const put = (o: number, tag: number, type: number, count: number, value: number) => {
    v.setUint16(o, tag, le);
    v.setUint16(o + 2, type, le);
    v.setUint32(o + 4, count, le);
    v.setUint32(o + 8, value, le);
  };
  const str = (o: number, s: string) => [...s].forEach((c, i) => (tiff[o + i] = c.charCodeAt(0)));
  v.setUint16(8, 2, le);
  put(10, 0x0132, 2, 20, 100);
  put(22, 0x8769, 4, 1, 50);
  str(100, opts.modified ?? '0000:00:00 00:00:00');
  v.setUint16(50, 1, le);
  put(52, 0x9003, 2, 20, 125);
  str(125, opts.original ?? '    :  :     :  :  ');
  return new Uint8Array([0xff, 0xd8, 0xff, 0xe1, 0, 0, 0x45, 0x78, 0x69, 0x66, 0, 0, ...tiff]);
}

describe('when a photo was taken', () => {
  it('reads the camera’s date, whichever way round its bytes are', () => {
    expect(photoTaken(photo(true, { original: '2026:10:14 18:03:22' }))).toEqual({ date: '2026-10-14', time: '18:03:22' });
    expect(photoTaken(photo(false, { original: '2025:01:02 03:04:05' }))).toEqual({ date: '2025-01-02', time: '03:04:05' });
  });
  it('falls back to the last change, and gives up on nonsense', () => {
    expect(photoTaken(photo(true, { modified: '2024:02:29 10:00:00' }))).toEqual({ date: '2024-02-29', time: '10:00:00' });
    expect(photoTaken(photo(true, {}))).toBeNull();
    expect(photoTaken(new Uint8Array([1, 2, 3]))).toBeNull();
    // cut off in the middle of the block
    expect(photoTaken(photo(true, { original: '2026:10:14 18:03:22' }).subarray(0, 40))).toBeNull();
    expect(exifDate('2026:13:40 10:00:00')).toBeNull();
    expect(exifDate('0000:00:00 00:00:00')).toBeNull();
  });
  it('reads a video’s own clock', () => {
    const b = new Uint8Array(64);
    b.set([0x6d, 0x76, 0x68, 0x64], 10);
    new DataView(b.buffer).setUint32(18, Date.UTC(2026, 9, 14, 9, 0, 0) / 1000 + 2_082_844_800);
    expect(videoTaken(b)).toBe(Date.UTC(2026, 9, 14, 9, 0, 0));
    expect(videoTaken(new Uint8Array(64))).toBeNull();
  });
  it('reads a date in the name', () => {
    expect(nameTaken('IMG_20261014_180322.jpg')).toEqual({ date: '2026-10-14', time: '18:03:22' });
    expect(nameTaken('WhatsApp Image 2026-10-14 at 18.03.22.jpeg')).toEqual({ date: '2026-10-14', time: '18:03:22' });
    expect(nameTaken('2025-06-01.png')).toEqual({ date: '2025-06-01', time: null });
    expect(nameTaken('IMG_4821.HEIC')).toBeNull();
    expect(nameTaken('99992026101455.jpg')).toBeNull();
  });
});

describe('putting old photos on their days', () => {
  const t = (date: string, time: string | null = null): Taken => ({ date, time, from: 'photo' });
  const none = () => ({ memories: 0, at: [] as string[] });
  it('sorts by day, fills only the room there is, and sets aside the rest with a reason', () => {
    const found = [t('2026-10-02', '10:00:00'), t('2026-10-01', '09:00:00'), t('2026-10-01', '08:00:00'), null, t('2027-01-01'), t('2026-10-01', '11:00:00')].map((taken, i) => ({ i, taken }));
    const plan = planImport(found, '2026-12-25', (d) => (d === '2026-10-01' ? { memories: 6, at: ['2026-10-01T09:00:00.000Z'] } : none()), 8);
    expect(plan.days.map((d) => [d.date, d.files.map((f) => f.i)])).toEqual([
      ['2026-10-01', [2, 5]],
      ['2026-10-02', [0]],
    ]);
    expect(plan.already.map((f) => f.i)).toEqual([1]);
    expect(plan.undated.map((f) => f.i)).toEqual([3, 4]);
    expect(plan.full).toEqual([]);
  });
  it('a full day takes no more; two shots in one second both come in', () => {
    const same = [0, 1, 2].map((i) => ({ i, taken: t('2026-10-01', '09:00:00') }));
    expect(planImport(same, '2026-12-25', none, 2)).toMatchObject({ days: [{ files: [{ i: 0 }, { i: 1 }] }], full: [{ i: 2 }], already: [] });
    expect(takenAt(t('2026-10-01'))).toBe('2026-10-01T12:00:00.000Z');
  });
});
