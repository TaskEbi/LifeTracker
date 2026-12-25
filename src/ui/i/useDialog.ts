import { useEffect, useRef, type RefObject } from 'react';

/**
 * What every window over the app does: takes the focus and keeps it inside, closes on Escape, holds
 * the page behind still, and gives the focus back when it goes.
 */
export function useDialog(box: RefObject<HTMLElement | null>, onClose: () => void, first = '[data-autofocus], input, textarea, select, button:not(.i-sheet__x)') {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    const target = first ? box.current?.querySelector<HTMLElement>(first) : null;
    (target ?? box.current)?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        closeRef.current();
      }
      if (e.key === 'Tab' && box.current) {
        const f = [...box.current.querySelectorAll<HTMLElement>('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')].filter((el) => !el.hasAttribute('disabled'));
        if (!f.length) return;
        if (e.shiftKey && (document.activeElement === f[0] || document.activeElement === box.current)) {
          e.preventDefault();
          f[f.length - 1].focus();
        } else if (!e.shiftKey && document.activeElement === f[f.length - 1]) {
          e.preventDefault();
          f[0].focus();
        }
      }
    };
    document.addEventListener('keydown', onKey, true);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey, true);
      document.body.style.overflow = '';
      prev?.focus?.({ preventScroll: true });
    };
  }, []);
}
