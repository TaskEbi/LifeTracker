import { expect, test } from '@playwright/test';
import { png } from './pictures';

test('album: a face and memories for today, a caption and a cover, the contact sheet and the sealed reel', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-11-04T09:00:00+09:00'));
  await page.goto('/album');
  await expect(page.getByRole('heading', { level: 1, name: 'Album' })).toBeVisible();

  // the face: no camera in the test browser, so the camera screen offers the phone's own picker
  await page.getByRole('button', { name: /Take today’s face/ }).click();
  const cam = page.getByRole('dialog', { name: 'Today’s face' });
  await expect(cam.getByRole('button', { name: 'Use the phone’s camera' })).toBeVisible();
  await cam.getByLabel('Choose today’s face from your photos').setInputFiles({ name: 'face.png', mimeType: 'image/png', buffer: png(90, 120, [220, 170, 140]) });
  await expect(cam).toBeHidden();
  await expect(page.getByText('Today’s face is on film')).toBeVisible();
  await expect(page.getByRole('button', { name: /^Face, / })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Retake' })).toBeVisible();

  // one memory opens its sheet for a caption
  await page.getByLabel('Choose memories').setInputFiles({ name: 'a.png', mimeType: 'image/png', buffer: png(120, 90, [40, 120, 200]) });
  const sheet = page.getByRole('dialog', { name: 'New memory' });
  await sheet.getByLabel('What it was (optional)').fill('Sunset from the bridge');
  await sheet.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('button', { name: 'Memory 1: Sunset from the bridge' })).toBeVisible();

  // two more at once; the second becomes the day's cover
  await page.getByLabel('Choose memories').setInputFiles([
    { name: 'b.png', mimeType: 'image/png', buffer: png(120, 90, [200, 80, 60]) },
    { name: 'c.png', mimeType: 'image/png', buffer: png(120, 90, [60, 180, 90]) },
  ]);
  await expect(page.getByText('2 memories added')).toBeVisible();
  await expect(page.getByRole('list', { name: /^Memories, / }).getByRole('listitem')).toHaveCount(4); // three prints and the add slot
  await page.getByRole('button', { name: 'Memory 2' }).click();
  // the day's photos in order: the face, then the memories
  const viewer = page.getByRole('dialog', { name: 'Photo 3 of 4' });
  await viewer.getByRole('button', { name: 'Edit' }).click();
  await page.getByRole('dialog', { name: 'Memory' }).getByRole('button', { name: '☆ Make it the day’s cover' }).click();
  await page.getByRole('dialog', { name: 'Memory' }).getByRole('button', { name: 'Save' }).click();
  await viewer.getByRole('button', { name: 'Close' }).click(); // back at the photo, then the day
  await expect(page.getByRole('button', { name: 'Memory 2 (cover)' })).toBeVisible();

  // delete one, then undo
  await page.getByRole('button', { name: 'Memory 3' }).click();
  await page.getByRole('dialog', { name: 'Photo 4 of 4' }).getByRole('button', { name: 'Edit' }).click();
  await page.getByRole('dialog', { name: 'Memory' }).getByRole('button', { name: 'Delete' }).click();
  await expect(page.getByRole('button', { name: /^Memory 3/ })).toHaveCount(0);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByRole('button', { name: 'Memory 3' })).toBeVisible();

  // it survives a reload (kept in this browser)
  await page.reload();
  await expect(page.getByRole('button', { name: 'Memory 1: Sunset from the bridge' })).toBeVisible();
  await expect(page.getByText('Local only: photos and videos stay in this browser')).toBeVisible();

  // a video the album can't keep says why (videos that play are in album-video.spec.ts)
  await page.getByLabel('Choose memories').setInputFiles({ name: 'old.avi', mimeType: 'video/x-msvideo', buffer: Buffer.from('RIFF') });
  await expect(page.getByText('That kind of video can’t be kept (MP4, MOV or WebM)')).toBeVisible();

  // the contact sheet has today
  await page.getByRole('navigation', { name: 'Album' }).getByRole('button', { name: /Contact sheet/ }).click();
  await expect(page.getByRole('button', { name: 'Wed 4 Nov, face, 3 memories' })).toBeVisible();
  await page.getByRole('button', { name: 'Wed 4 Nov, face, 3 memories' }).click();
  await expect(page.getByRole('heading', { name: /Today/ })).toBeVisible();

  // the reel is sealed until 31 Dec, but a labelled sneak peek plays
  await page.getByRole('navigation', { name: 'Album' }).getByRole('button', { name: /Reel/ }).click();
  await expect(page.getByRole('heading', { name: 'Sealed until 31 December' })).toBeVisible();
  await page.getByRole('button', { name: 'Sneak peek at the year so far' }).click();
  const reel = page.getByRole('dialog', { name: '2026 reel' });
  await expect(reel.getByText('Sneak peek · the year so far')).toBeVisible();
  await reel.getByRole('button', { name: 'Close the reel' }).click();
  await expect(reel).toBeHidden();
});

test('album: the reel opens on New Year’s Eve, and a past day can be filled in', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-31T20:00:00+09:00'));
  await page.goto('/album/day/2026-12-30');
  await expect(page.getByRole('heading', { name: /Yesterday/ })).toBeVisible();
  await page.getByLabel('Choose memories').setInputFiles({ name: 'a.png', mimeType: 'image/png', buffer: png(120, 90, [40, 120, 200]) });
  await page.getByRole('dialog', { name: 'New memory' }).getByRole('button', { name: 'Save' }).click();
  await page.goto('/album/reel');
  await expect(page.getByRole('heading', { name: 'The 2026 reel' })).toBeVisible();
  await page.getByRole('button', { name: '▶ Play the reel' }).click();
  const reel = page.getByRole('dialog', { name: '2026 reel' });
  await expect(reel.getByText('a year on film')).toBeVisible();
  await expect(reel.getByText('Sneak peek · the year so far')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(reel).toBeHidden();
  // a future day can't be opened
  await page.goto('/album/day/2027-01-05');
  await expect(page.getByRole('heading', { name: /Today/ })).toBeVisible();
});
