/**
 * The look tour: opens every screen with made-up data, saves a picture of each, and fails if a screen
 * crashes, scrolls sideways or has no heading. Pictures land in look/ (kept as a workflow artifact).
 */
import { expect, test } from '@playwright/test';
import { NOW, seedSample } from './sample';

const SCREENS: [name: string, path: string][] = [
  ['home', '/'],
  ['home-arena', '/home/arena'],
  ['home-more', '/home/more'],
  ['album', '/album'],
  ['album-yesterday', '/album/day/2026-12-24'],
  ['album-sheet', '/album/sheet'],
  ['album-reel', '/album/reel'],
  ...['base', 'violin', 'calendar', 'tasks', 'coding', 'sports', 'gym', 'study', 'chess', 'sleep', 'screen', 'reading', 'maths', 'future', 'cabinet', 'progress', 'bucket', 'hangar', 'mood', 'money', 'people', 'media', 'places', 'stage', 'honours', 'cv', 'motion', 'atlas', 'log', 'settings'].map((r): [string, string] => [r, `/${r}`]),
];

test('every screen, with made-up data', async ({ page }, info) => {
  test.setTimeout(600_000);
  await page.clock.setFixedTime(NOW);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(`${new URL(page.url()).pathname}: ${e.message}`));
  await seedSample(page);
  const problems: string[] = [];
  for (const [name, path] of SCREENS) {
    await page.goto(path);
    await page.getByRole('heading', { level: 1 }).first().waitFor({ timeout: 20_000 }).catch(() => problems.push(`${path}: no h1`));
    await page.waitForTimeout(1200);
    const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    if (over > 1) problems.push(`${path}: ${over}px too wide`);
    await page.screenshot({ path: `look/${info.project.name}/${name}.jpg`, type: 'jpeg', quality: 70, fullPage: true }).catch(async () => {
      await page.screenshot({ path: `look/${info.project.name}/${name}.jpg`, type: 'jpeg', quality: 70 });
    });
  }
  expect([...errors, ...problems]).toEqual([]);
});
