/**
 * When a screen breaks, only that screen does: the rest of the app, and everything saved, carries on.
 * If the cause is a new version having replaced the files this one was still using, the page reloads
 * itself once and the screen opens; that is the usual reason a screen can't load.
 */
import { Component, type ReactNode } from 'react';
import { sheets } from './sheets';

const KEY = 'lifetracker-refreshed';

/** The files for a screen couldn't be fetched: offline before it was ever opened, or an old version. */
export const isLoadFault = (e: unknown) => /dynamically imported module|importing a module script|preload css|valid javascript mime type/i.test(e instanceof Error ? e.message : String(e));

/** At most one automatic reload a minute, never while a sheet is open (it may hold typed words). */
export function mayRefresh(now: number, last: number, online: boolean, sheetOpen: boolean): boolean {
  return online && !sheetOpen && now - last > 60_000;
}

function refreshOnce(): boolean {
  try {
    const last = Number(sessionStorage.getItem(KEY) ?? 0);
    if (!mayRefresh(Date.now(), last, navigator.onLine, sheets.get().sheet !== null)) return false;
    sessionStorage.setItem(KEY, String(Date.now()));
  } catch {
    return false; // can't remember having tried, so don't risk a loop
  }
  window.location.reload();
  return true;
}

interface Props {
  children: ReactNode;
  /** Decoration: show nothing instead of a message. */
  quiet?: boolean;
  /** Shown instead of the usual page message (a sheet uses its own frame). */
  instead?: ReactNode;
}

export class Fault extends Component<Props, { error: unknown }> {
  state = { error: null as unknown };
  static getDerivedStateFromError(error: unknown) {
    return { error: error ?? new Error('Unknown') };
  }
  componentDidCatch(error: unknown) {
    if (!this.props.quiet && isLoadFault(error)) refreshOnce();
  }
  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    if (this.props.quiet) return null;
    if (this.props.instead) return this.props.instead;
    const load = isLoadFault(error);
    return (
      <section className="i-fault" role="alert">
        <span className="i-fault__k" aria-hidden="true">
          {load ? '圏外' : '不調'}
        </span>
        <h1>{load ? 'This screen isn’t on this device yet' : 'This screen hit a snag'}</h1>
        <p>{load ? 'It needs a connection the first time it opens. Everything you’ve saved is still here.' : 'Everything you’ve saved is still here, and the rest of the app works. Reloading usually clears it.'}</p>
        <div className="i-fault__do">
          <button type="button" className="i-btn i-btn--sig" onClick={() => window.location.reload()}>
            Reload
          </button>
          <button type="button" className="i-btn" onClick={() => window.location.assign('/')}>
            Go Home
          </button>
        </div>
      </section>
    );
  }
}
