import { describe, expect, it } from 'vitest';
import { sheetLoaders } from './sheetLoaders';

const files = import.meta.glob<string>('../features/**/*.tsx', { query: '?raw', import: 'default', eager: true });
/** Loaded with the shell, so they never need fetching. */
const ALWAYS = ['../features/home/QuickSheet.tsx', '../features/focus/FocusSheet.tsx'];

describe('sheets that load on demand', () => {
  const registered = Object.entries(files).flatMap(([file, src]) => [...src.matchAll(/^registerSheet\('([^']+)'/gm)].map((m) => ({ file, type: m[1] })));

  it('knows where every registered sheet lives', () => {
    expect(registered.length).toBeGreaterThan(80);
    const missing = registered.filter((r) => !ALWAYS.includes(r.file) && !(r.type in sheetLoaders)).map((r) => r.type);
    expect(missing).toEqual([]);
  });

  it('points each one at the file that registers it', () => {
    for (const { file, type } of registered) {
      if (ALWAYS.includes(file)) continue;
      expect(String(sheetLoaders[type]), type).toContain(file.replace('../features/', '').replace('.tsx', ''));
    }
  });

  it('only opens sheets that exist', () => {
    const known = new Set(registered.map((r) => r.type));
    const opened = Object.values(files).flatMap((src) => [...src.matchAll(/openSheet\(\{\s*type:\s*'([^']+)'/g)].map((m) => m[1]));
    expect([...new Set(opened)].filter((t) => !known.has(t))).toEqual([]);
  });
});
