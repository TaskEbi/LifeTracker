import { describe, expect, it } from 'vitest';
import { isLoadFault, mayRefresh } from './Fault';
import { safeToReload } from './update';

describe('when a screen breaks', () => {
  it('tells a screen that could not load from one that crashed', () => {
    expect(isLoadFault(new TypeError('Failed to fetch dynamically imported module: https://x/assets/A.js'))).toBe(true);
    expect(isLoadFault(new TypeError('Importing a module script failed.'))).toBe(true);
    expect(isLoadFault(new TypeError("'text/html' is not a valid JavaScript MIME type."))).toBe(true);
    expect(isLoadFault(new TypeError("undefined is not an object (evaluating 'a.b')"))).toBe(false);
  });
  it('reloads by itself at most once a minute, online, with nothing open', () => {
    expect(mayRefresh(100_000, 0, true, false)).toBe(true);
    expect(mayRefresh(100_000, 90_000, true, false)).toBe(false);
    expect(mayRefresh(100_000, 0, false, false)).toBe(false);
    expect(mayRefresh(100_000, 0, true, true)).toBe(false);
  });
  it('holds a new version back while something is open or being typed', () => {
    expect(safeToReload({ dialog: false, typing: false, focus: false })).toBe(true);
    expect(safeToReload({ dialog: true, typing: false, focus: false })).toBe(false);
    expect(safeToReload({ dialog: false, typing: true, focus: false })).toBe(false);
    expect(safeToReload({ dialog: false, typing: false, focus: true })).toBe(false);
  });
});
