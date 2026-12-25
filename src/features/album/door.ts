/** The light pieces other screens use; the album's own screens load when they're opened. */
import { openSheet } from '../../app/sheets';
import type { Shot } from '../../domain/album/album';

/** Look at these photos full screen, starting with this one. */
export const openPhotos = (shots: Shot[], id: string) => openSheet({ type: 'album-view', ids: shots.map((s) => s.id), id });
