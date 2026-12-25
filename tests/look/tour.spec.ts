/**
 * The look tour: opens every screen with made-up data, saves a picture of each, and fails if a screen
 * crashes, scrolls sideways or has no heading. Pictures land in look/ (kept as a workflow artifact).
 */
import { expect, test, type Page } from '@playwright/test';
import { png } from '../e2e/pictures';
import { NOW, seedSample } from './sample';

const SCREENS: [name: string, path: string][] = [
  ['home', '/'],
  ['home-arena', '/home/arena'],
  ['home-more', '/home/more'],
  ['album', '/album'],
  ['album-yesterday', '/album/day/2026-12-24'],
  ['album-sheet', '/album/sheet'],
  ['album-find', '/album/find'],
  ['album-reel', '/album/reel'],
  ...['base', 'violin', 'calendar', 'tasks', 'coding', 'sports', 'gym', 'study', 'chess', 'sleep', 'screen', 'reading', 'maths', 'future', 'cabinet', 'progress', 'bucket', 'hangar', 'mood', 'money', 'people', 'media', 'places', 'stage', 'honours', 'cv', 'motion', 'atlas', 'log', 'settings'].map((r): [string, string] => [r, `/${r}`]),
];

/** Everything stored on the device before the tour, so it can be checked afterwards. */
const stored = (page: Page) =>
  page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((res, rej) => {
      const r = indexedDB.open('lifetracker-local');
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    const ask = <T,>(q: IDBRequest<T>) => new Promise<T>((res, rej) => ((q.onsuccess = () => res(q.result)), (q.onerror = () => rej(q.error))));
    const tx = db.transaction(['lt_records', 'log_entries', 'blobs']);
    const out: Record<string, string> = {};
    for (const t of ['lt_records', 'log_entries']) for (const row of (await ask(tx.objectStore(t).getAll())) as { id: string }[]) out[`${t} ${row.id}`] = JSON.stringify(row);
    const keys = await ask(tx.objectStore('blobs').getAllKeys());
    const blobs = (await ask(tx.objectStore('blobs').getAll())) as { bytes: ArrayBuffer; type: string }[];
    keys.forEach((k, i) => (out[`blob ${String(k)}`] = `${blobs[i].type} ${blobs[i].bytes.byteLength}`));
    db.close();
    return out;
  });

// in parts, so GitHub can open them side by side on several machines
const PART = 10;
for (let part = 0; part * PART < SCREENS.length; part++) test(`every screen, with made-up data (part ${part + 1})`, async ({ page }, info) => {
  test.setTimeout(420_000);
  await page.clock.setFixedTime(NOW);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(`${new URL(page.url()).pathname}: ${e.message}`));
  // nothing made-up goes to a real service: Chess.com says it doesn't know the player
  await page.route('https://api.chess.com/**', (r) => r.fulfill({ status: 404, headers: { 'access-control-allow-origin': '*' }, body: '{}' }));
  await seedSample(page);
  const before = await stored(page);
  const problems: string[] = [];
  for (const [name, path] of SCREENS.slice(part * PART, (part + 1) * PART)) {
    await page.goto(path);
    await page.getByRole('heading', { level: 1 }).first().waitFor({ timeout: 20_000 }).catch(() => problems.push(`${path}: no h1`));
    await page.waitForTimeout(1200);
    const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    if (over > 1) problems.push(`${path}: ${over}px too wide`);
    await page.screenshot({ path: `look/${info.project.name}/${name}.jpg`, type: 'jpeg', quality: 60, fullPage: true }).catch(async () => {
      await page.screenshot({ path: `look/${info.project.name}/${name}.jpg`, type: 'jpeg', quality: 60 });
    });
  }
  // only looking around never changes or loses what was saved, old rows included
  const after = await stored(page);
  for (const [k, v] of Object.entries(before)) if (after[k] !== v) problems.push(`${k}: ${after[k] === undefined ? 'gone' : 'changed'}`);
  expect([...errors, ...problems]).toEqual([]);
});

test('the album’s sheets, with made-up data', async ({ page }, info) => {
  test.setTimeout(240_000);
  await page.clock.setFixedTime(NOW);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await seedSample(page);
  const snap = async (name: string) => {
    await page.waitForTimeout(900);
    await page.screenshot({ path: `look/${info.project.name}/${name}.jpg`, type: 'jpeg', quality: 60 });
  };
  const dialog = page.getByRole('dialog');
  /** The made picture stands clear of the words under it. */
  const clear = async () => {
    const [pic, words] = [await dialog.getByRole('img').boundingBox(), await dialog.getByText('Made on this device').boundingBox()];
    expect(pic!.y + pic!.height).toBeLessThanOrEqual(words!.y);
  };
  await page.goto('/album/day/2026-12-24');
  await page.getByRole('button', { name: /^Memory 2/ }).click();
  await expect(dialog.getByRole('button', { name: 'Edit' })).toBeVisible();
  await snap('sheet-viewer');
  await dialog.getByRole('button', { name: 'Edit' }).click();
  await expect(dialog.getByRole('button', { name: 'Delete' })).toBeVisible();
  await snap('sheet-edit');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await dialog.getByRole('button', { name: 'Postcard' }).click();
  await expect(dialog.getByRole('img')).toBeVisible();
  await clear();
  await snap('sheet-postcard');
  await dialog.getByRole('button', { name: 'Tall' }).click();
  await expect(dialog.getByRole('img')).toBeVisible();
  await clear();
  await snap('sheet-postcard-tall');
  await page.goto('/album/sheet');
  await page.getByRole('button', { name: 'Bring in old photos' }).click();
  await expect(dialog).toBeVisible();
  await snap('sheet-import');
  const files = ['IMG_20261111_120000.png', 'IMG_20260203_120000.png', 'scan.png'].map((name) => ({ name, mimeType: 'image/png', buffer: png(120, 90, [200, 90, 60]) }));
  await dialog.getByLabel('Choose old photos').setInputFiles(files);
  await expect(dialog.getByText(/2 photos onto/)).toBeVisible();
  await snap('sheet-import-plan');
  await page.goto('/album/reel');
  await page.getByRole('button', { name: 'November poster' }).click();
  await expect(dialog.getByRole('img')).toBeVisible();
  await clear();
  await snap('sheet-poster');
  await dialog.getByRole('button', { name: 'Close' }).click();
  await page.getByRole('button', { name: 'Play November' }).click();
  await page.waitForTimeout(2600);
  expect(await page.locator('.al-rl__title h2').evaluate((h) => h.scrollWidth <= h.clientWidth && h.offsetWidth <= h.parentElement!.clientWidth)).toBe(true);
  await snap('month-reel');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await snap('month-reel-week');
  expect(errors).toEqual([]);
});
