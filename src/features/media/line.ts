import { DOING, yearInMedia, type MediaItem } from '../../domain/media/model';

/** One line for Home. */
export function mediaLine(items: MediaItem[], today: string): string {
  const on = items.filter((m) => m.state === 'On it');
  if (on.length) return `${DOING[on[0].type]} ${on[0].title}${on.length > 1 ? ` + ${on.length - 1} more` : ''}`;
  const y = yearInMedia(items, Number(today.slice(0, 4))).finished;
  return items.length ? `${y} finished this year` : 'Films, shows, anime, manga, music, games';
}
