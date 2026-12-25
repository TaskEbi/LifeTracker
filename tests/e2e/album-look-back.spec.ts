import { expect, test, type Page } from '@playwright/test';
import { png, pngTaken } from './pictures';

const BLUE: [number, number, number] = [40, 120, 200];
const file = (name: string, buffer: Buffer) => ({ name, mimeType: 'image/png', buffer });
const tab = (page: Page, name: RegExp) => page.getByRole('navigation', { name: 'Album' }).getByRole('button', { name });

/** Bring files in through "Bring in old photos" and return its sheet, at the plan. */
async function plan(page: Page, files: ReturnType<typeof file>[], faces = false) {
  await page.goto('/album/sheet');
  await page.getByRole('button', { name: 'Bring in old photos' }).click();
  const sheet = page.getByRole('dialog', { name: 'Bring in old photos' });
  if (faces) await sheet.getByRole('button', { name: 'Faces' }).click();
  await sheet.getByLabel('Choose old photos').setInputFiles(files);
  return sheet;
}

test('album: old photos land on the day they were taken, once, after a look at the plan', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-11-04T09:00:00+09:00'));
  const files = [file('IMG_1.png', pngTaken('2025:11:04 18:03:22', 120, 90, BLUE)), file('PXL_20261028_101112.png', png(120, 90, [200, 80, 60])), file('scan.png', png(120, 90, [60, 180, 90]))];
  const sheet = await plan(page, files);
  // nothing is added until it's confirmed
  await expect(sheet.getByText('2 photos onto 2 days')).toBeVisible();
  await expect(sheet.getByText('Tue 4 Nov 2025')).toBeVisible();
  await expect(sheet.getByText('Wed 28 Oct 2026')).toBeVisible();
  // the one without a date waits for a day to be picked
  await expect(sheet.getByText(/1 photo doesn’t say when it was taken/)).toBeVisible();
  await sheet.getByLabel('The day for these').fill('2026-10-05');
  await sheet.getByRole('button', { name: 'Put them on that day' }).click();
  await sheet.getByRole('button', { name: 'Add 3 photos' }).click();
  await expect(sheet.getByText('3 photos added to 3 days')).toBeVisible();
  await sheet.getByRole('button', { name: 'Done' }).click();
  await page.goto('/album/day/2026-10-28');
  await expect(page.getByRole('button', { name: 'Memory 1' })).toBeVisible();

  // choosing the dated ones again adds nothing
  const again = await plan(page, files.slice(0, 1));
  await expect(again.getByText('1 photo already in the album, left out.')).toBeVisible();
  await expect(again.getByRole('button', { name: 'Add 0 photos' })).toBeDisabled();
  await again.getByRole('button', { name: 'Back' }).click();
  await again.getByRole('button', { name: 'Close' }).click();

  // Home looks back at them
  await page.goto('/');
  const back = page.getByRole('region', { name: 'Look back' });
  await expect(back.getByRole('heading', { name: 'A year ago' })).toBeVisible();
  await back.getByRole('button', { name: 'A week ago' }).click();
  await back.getByRole('button', { name: /^A week ago, Wed 28 Oct/ }).click();
  const viewer = page.getByRole('dialog', { name: 'Photo 1 of 1' });
  await expect(viewer.getByRole('img', { name: /Memory, Wednesday 28 October 2026/ })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(viewer).toBeHidden();
});

test('album: go through the photos, keep favourites, find them again and make a postcard', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-11-04T09:00:00+09:00'));
  await page.goto('/album');
  await page.getByLabel('Choose memories').setInputFiles(file('a.png', png(120, 90, BLUE)));
  const fresh = page.getByRole('dialog', { name: 'New memory' });
  await fresh.getByLabel('What it was (optional)').fill('Sunset from the bridge');
  await fresh.getByRole('button', { name: 'Save' }).click();
  await page.getByLabel('Choose memories').setInputFiles([file('b.png', png(120, 90, [200, 80, 60])), file('c.png', png(90, 120, [60, 180, 90]))]);
  await expect(page.getByText('2 memories added')).toBeVisible();

  await page.getByRole('button', { name: /^Memory 1/ }).click();
  await expect(page.getByRole('dialog', { name: 'Photo 1 of 3' }).getByText('Sunset from the bridge')).toBeVisible();
  await page.keyboard.press('ArrowRight');
  await page.getByRole('dialog', { name: 'Photo 2 of 3' }).getByRole('button', { name: 'Next photo' }).click();
  const third = page.getByRole('dialog', { name: 'Photo 3 of 3' });
  await expect(third.getByRole('button', { name: 'Next photo' })).toHaveCount(0);
  await third.getByRole('button', { name: 'Favourite' }).click();
  await expect(third.getByRole('button', { name: 'Favourite' })).toHaveAttribute('aria-pressed', 'true');
  await third.getByRole('button', { name: 'Close' }).click();
  await expect(page.getByRole('button', { name: 'Memory 3 (favourite)' })).toBeVisible();
  await page.reload(); // the heart is kept
  await expect(page.getByRole('button', { name: 'Memory 3 (favourite)' })).toBeVisible();

  await tab(page, /Find/).click();
  const list = page.getByRole('list', { name: 'Photos' });
  await expect(list.getByRole('listitem')).toHaveCount(3);
  await page.getByRole('button', { name: /Favourites/ }).click();
  await expect(list.getByRole('listitem')).toHaveCount(1);
  await page.getByRole('button', { name: 'All', exact: true }).click();
  await page.getByRole('searchbox', { name: 'Search the album' }).fill('bridge');
  await expect(list.getByRole('listitem')).toHaveCount(1);
  await list.getByRole('button', { name: /Sunset from the bridge/ }).click();

  // a postcard is a real picture; closing it goes back to the photo
  await page.getByRole('dialog', { name: 'Photo 1 of 1' }).getByRole('button', { name: 'Postcard' }).click();
  const card = page.getByRole('dialog', { name: 'Postcard' });
  const made = card.getByRole('img', { name: /^Postcard, Wednesday 4 November 2026: Sunset from the bridge/ });
  await expect(made).toBeVisible();
  const size = () => made.evaluate(async (i: HTMLImageElement) => (await i.decode(), [i.naturalWidth, i.naturalHeight]));
  expect(await size()).toEqual([1080, 1350]);
  await card.getByRole('button', { name: 'Tall' }).click();
  await expect(made).toBeVisible();
  await expect.poll(size).toEqual([1080, 1920]);
  await expect(card.getByRole('button', { name: 'Save or share' })).toBeEnabled();
  await card.getByRole('button', { name: 'Close' }).click();
  await expect(page.getByRole('dialog', { name: 'Photo 1 of 1' })).toBeVisible();
  await page.keyboard.press('Escape');

  await page.getByRole('searchbox', { name: 'Search the album' }).fill('nothing like this');
  await expect(page.getByText('Nothing matches. Try fewer words, or a month.')).toBeVisible();
});

test('album: a finished month has a reel and a poster, and any two faces can be compared', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-11-04T09:00:00+09:00'));
  const sheet = await plan(page, [3, 9, 17, 25].map((d) => file(`IMG_202610${String(d).padStart(2, '0')}_090000.png`, png(90, 120, [200, 60 + d * 5, 90]))), true);
  await sheet.getByRole('button', { name: 'Add 4 photos' }).click();
  await expect(sheet.getByText('4 photos added to 4 days')).toBeVisible();
  await sheet.getByRole('button', { name: 'Done' }).click();

  await tab(page, /Reel/).click();
  await page.getByRole('button', { name: 'Play October' }).click();
  const reel = page.getByRole('dialog', { name: 'October 2026 reel' });
  await expect(reel.getByText('2026, a month on film')).toBeVisible();
  await reel.getByRole('button', { name: 'Close the reel' }).click();

  await page.getByRole('button', { name: 'October poster' }).click();
  const poster = page.getByRole('dialog', { name: 'Month poster' });
  await expect(poster.getByRole('img', { name: 'October 2026 poster' })).toBeVisible();
  await poster.getByRole('button', { name: 'Close' }).click();

  const both = page.getByRole('region', { name: /Then and now/ });
  await both.getByLabel('Then', { exact: true }).selectOption({ label: 'Fri 9 Oct 2026' });
  await expect(both.getByRole('img', { name: 'Face, Friday 9 October 2026' })).toBeVisible();
  await both.getByRole('slider', { name: 'How much of each' }).fill('80');
  await expect(both.getByRole('slider', { name: 'How much of each' })).toHaveAttribute('aria-valuetext', '80% then, 20% now');
});

test('album: a day page tells the rest of that day', async ({ page }) => {
  await page.goto('/album');
  await expect(page.getByRole('heading', { level: 1, name: 'Album' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'The rest of the day' })).toHaveCount(0);
  await page.goto('/mood');
  await page.getByRole('group', { name: 'Inner weather' }).getByRole('button', { name: 'Clear' }).click();
  await page.getByRole('button', { name: 'Energy 4 of 5' }).click();
  await page.waitForTimeout(300);
  await page.goto('/album');
  await expect(page.getByRole('region', { name: 'The rest of the day' }).getByText('Clear · energy 4/5')).toBeVisible();
});
