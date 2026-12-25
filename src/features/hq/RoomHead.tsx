import type { CSSProperties, ReactNode } from 'react';
import { navigate } from '../../app/router';
import { ChannelBar } from '../../app/Shell';
import { Icon } from '../../ui/i/Icon';
import { ROOMS, type RoomId } from './rooms';

/** A room's heading: the same way back from every one. */
export function RoomHead({ room, children }: { room: RoomId; children?: ReactNode }) {
  const r = ROOMS[room];
  return (
    <>
      <ChannelBar current="base" />
      <header className="hq-rh" style={{ '--rc': r.c } as CSSProperties}>
        <button type="button" className="i-home" onClick={() => navigate('base')}>
          <Icon name="left" size={18} />
          <span>Hideout</span>
        </button>
        <div className="hq-rh__t">
          <span className="hq-rh__k" aria-hidden="true">
            {r.kanji}
          </span>
          <div>
            <h1>{r.name}</h1>
            <p>{r.blurb}</p>
          </div>
        </div>
        {children}
      </header>
    </>
  );
}
