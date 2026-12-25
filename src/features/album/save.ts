/** Getting a picture or a video out of the app: the phone's share sheet, else a download. */
import type { Shot } from '../../domain/album/album';
import { photoBlob } from '../../lib/photos';

/** Hand the file to the share sheet (Save Image or Save Video on an iPhone), else download it. */
export async function saveFile(blob: Blob, name: string): Promise<'shared' | 'downloaded'> {
  const file = new File([blob], name, { type: blob.type });
  if (navigator.canShare?.({ files: [file] })) {
    await navigator.share({ files: [file], title: name });
    return 'shared';
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 30_000);
  return 'downloaded';
}

/**
 * Save a file and say what happened. Closing the share sheet isn't a failure; and a phone only opens it
 * straight after a tap, so if the file took too long to get ready it asks for one more tap.
 */
export async function saveAndTell(blob: Blob, name: string, tell: (text: string) => void) {
  try {
    if ((await saveFile(blob, name)) === 'downloaded') tell(`Saved ${name}`);
  } catch (e) {
    const why = (e as DOMException).name;
    if (why === 'NotAllowedError') tell('It’s ready now: tap save once more');
    else if (why !== 'AbortError') tell('Couldn’t save that. Try again');
  }
}

/** A stored photo as a JPEG (every app takes those), or a video as it is. Null if it isn't on this device or in the bucket. */
export async function shotFile(shot: Shot): Promise<{ blob: Blob; name: string } | null> {
  const blob = await photoBlob(shot.path).catch(() => null);
  if (!blob) return null;
  const base = `lifetracker-${shot.date}${shot.role === 'face' ? '-face' : ''}`;
  if (shot.video) return { blob, name: `${base}.${blob.type === 'video/quicktime' ? 'mov' : blob.type === 'video/webm' ? 'webm' : 'mp4'}` };
  if (blob.type === 'image/jpeg') return { blob, name: `${base}.jpg` };
  const bmp = await createImageBitmap(blob);
  const c = document.createElement('canvas');
  c.width = bmp.width;
  c.height = bmp.height;
  c.getContext('2d')!.drawImage(bmp, 0, 0);
  bmp.close();
  const jpg = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/jpeg', 0.93));
  return jpg ? { blob: jpg, name: `${base}.jpg` } : null;
}
