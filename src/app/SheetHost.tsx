import { useEffect, useState } from 'react';
import { toast } from '../data/ui';
import { Sheet } from '../ui/i/Sheet';
import { Fault } from './Fault';
import { sheetLoaders } from './sheetLoaders';
import { sheetRegistry } from './sheetRegistry';
import { closeSheet, useSheet } from './sheets';

/** Renders whichever sheet is open, fetching it first if needed. Keyed so a new sheet starts with fresh state. */
export function SheetHost() {
  const spec = useSheet();
  const [, loaded] = useState(0);
  const type = spec?.type;
  useEffect(() => {
    if (!type || sheetRegistry.has(type)) return;
    let here = true;
    sheetLoaders[type]?.().then(
      () => here && loaded((n) => n + 1),
      () => {
        if (!here) return;
        closeSheet();
        toast('Couldn’t open that just now. Check your connection and try again');
      },
    );
    return () => {
      here = false;
    };
  }, [type]);
  if (!spec) return null;
  const C = sheetRegistry.get(spec.type);
  if (!C)
    return sheetLoaders[spec.type] ? (
      <p className="i-opening" role="status">
        Opening…
      </p>
    ) : null;
  const key = JSON.stringify(spec);
  return (
    <Fault
      key={key}
      instead={
        <Sheet title="That didn’t open" onClose={closeSheet}>
          <p className="i-note">Something in this window broke. Everything you’ve saved is still here; close it and try again, or reload the app.</p>
        </Sheet>
      }
    >
      <C spec={spec} />
    </Fault>
  );
}
