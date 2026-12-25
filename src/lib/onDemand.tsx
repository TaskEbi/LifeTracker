/**
 * A screen that loads when it's first needed, and at once after that. `React.lazy` alone always
 * waits a beat, even for code that is already here; this renders straight away once loaded, and
 * `preloadAll` fetches the rest in quiet moments, so in practice only the first seconds ever wait.
 */
import { lazy, Suspense, useState, type ComponentType } from 'react';

export interface OnDemand {
  (): React.JSX.Element;
  preload: () => Promise<unknown>;
}

export function onDemand(load: () => Promise<ComponentType>, waiting = 'LIFETRACKER · loading…'): OnDemand {
  let Ready: ComponentType | null = null;
  let going: Promise<{ default: ComponentType }> | null = null;
  const get = () =>
    (going ??= load().then(
      (C) => {
        Ready = C;
        return { default: C };
      },
      (e: unknown) => {
        going = null; // offline or an old version: the next try starts fresh
        throw e;
      },
    ));
  function Screen() {
    // decided once per visit, so finishing the download never swaps (and resets) the screen underneath you
    const [Now] = useState<ComponentType>(() => Ready ?? lazy(get));
    return (
      <Suspense fallback={<p className="i-loading i-loading--late">{waiting}</p>}>
        <Now />
      </Suspense>
    );
  }
  return Object.assign(Screen, { preload: get });
}

type Idle = (cb: () => void) => void;
const idle: Idle = (cb) => (typeof requestIdleCallback === 'function' ? requestIdleCallback(cb, { timeout: 3000 }) : window.setTimeout(cb, 120));

/** Fetch these one at a time while nothing else is happening. A failure is left for the real visit to report. */
export function preloadAll(loads: (() => Promise<unknown>)[], after = 2500): () => void {
  let stopped = false;
  const next = (i: number) => {
    if (stopped || i >= loads.length) return;
    idle(() => {
      if (stopped) return;
      void loads[i]().catch(() => undefined).then(() => next(i + 1));
    });
  };
  const t = window.setTimeout(() => next(0), after);
  return () => {
    stopped = true;
    window.clearTimeout(t);
  };
}
