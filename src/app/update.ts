/**
 * A new version takes over by reloading the page. It waits until that can't cost you anything: no
 * window open, nothing being typed, no focus session running.
 */
import { focusStore } from '../features/focus/focus';

export function safeToReload(d: { dialog: boolean; typing: boolean; focus: boolean }): boolean {
  return !d.dialog && !d.typing && !d.focus;
}

const now = () => {
  const el = document.activeElement;
  return {
    dialog: !!document.querySelector('[aria-modal="true"], dialog[open]'),
    typing: el instanceof HTMLElement && (el.isContentEditable || el instanceof HTMLTextAreaElement || (el instanceof HTMLInputElement && !['checkbox', 'radio', 'button', 'range'].includes(el.type))),
    focus: !!focusStore.get().focus?.startedAt,
  };
};

export function reloadWhenSafe() {
  const go = () => {
    if (!safeToReload(now())) return;
    window.clearInterval(t);
    window.location.reload();
  };
  const t = window.setInterval(go, 4000);
  go();
}
