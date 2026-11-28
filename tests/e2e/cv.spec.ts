import { expect, test, type Page } from '@playwright/test';

const dialog = (page: Page, name: string | RegExp) => page.getByRole('dialog', { name });

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('lifetracker-fx', 'off'));
  await page.clock.setFixedTime(new Date('2026-11-28T10:00:00+00:00'));
});

const BLOCK = `Here you go:
\`\`\`json
{
  "entries": [
    { "key": "maths-club", "kind": "activity", "title": "Maths club", "role": "Founder", "org": "Example School", "start": "2024-09", "ongoing": true, "hoursPerWeek": 2, "points": ["Ran weekly olympiad sessions"] }
  ],
  "honours": [
    { "key": "smc-2025", "title": "Senior Maths Challenge", "result": "Gold", "date": "2025-10", "field": "Maths", "level": "National", "org": "UKMT", "entry": "maths-club", "fav": true },
    { "key": "grade-8", "title": "Grade 8 violin", "result": "Distinction", "date": "2024", "field": "Music", "level": "International", "org": "ABRSM" }
  ]
}
\`\`\``;

test('honours and the CV: added by hand, pasted from Claude, linked, on the timeline', async ({ page }) => {
  await page.goto('/home/more');
  await page.getByRole('region', { name: 'Life' }).getByRole('button', { name: /^Honours/ }).click();
  await expect(page).toHaveURL(/\/honours$/);

  await page.getByRole('button', { name: 'Add an honour' }).click();
  const add = dialog(page, 'An honour');
  await add.getByLabel('What it was').fill('County chess championship');
  await add.getByLabel('What you got · optional').fill('2nd');
  await add.getByLabel('When: year').fill('2023');
  await add.getByLabel('When: month').selectOption('03');
  await add.getByRole('group', { name: 'Field' }).getByRole('button', { name: 'Chess' }).click();
  await add.getByRole('group', { name: 'Level' }).getByRole('button', { name: 'Regional' }).click();
  await add.getByRole('button', { name: 'Save honour' }).click();
  await expect(page.getByRole('region', { name: '2023' })).toContainText('2nd · Mar 2023');

  await page.getByRole('button', { name: 'Paste from Claude' }).click();
  const paste = dialog(page, 'Paste from Claude');
  await paste.getByLabel('Claude’s block').fill(BLOCK);
  await expect(paste.getByRole('status', { name: 'What will change' })).toContainText('3 new');
  await paste.getByRole('button', { name: 'Save 3 changes' }).click();
  await expect(page.getByRole('region', { name: 'The best' })).toContainText('Senior Maths Challenge');
  await expect(page.getByRole('region', { name: '2025' })).toContainText('Gold · UKMT · Maths club · Oct 2025');
  await expect(page.locator('.lf-head__big')).toContainText('3');

  // The same block again updates rather than doubling.
  await page.getByRole('button', { name: 'Paste from Claude' }).click();
  const again = dialog(page, 'Paste from Claude');
  await again.getByLabel('Claude’s block').fill(BLOCK);
  await expect(again.getByRole('status', { name: 'What will change' })).toContainText('3 updated');
  await again.getByRole('button', { name: 'Save 3 changes' }).click();
  await expect(page.locator('.lf-head__big')).toContainText('3');

  await page.goto('/cv');
  const club = page.getByRole('article', { name: 'Maths club' });
  await expect(club).toContainText('Founder, Maths club');
  await expect(club).toContainText('Sep 2024 – now · 2 h a week');
  await expect(club).toContainText('Ran weekly olympiad sessions');
  await expect(club.getByRole('button', { name: /Gold · Senior Maths Challenge/ })).toBeVisible();

  await page.getByRole('button', { name: '+ Skills and languages' }).click();
  const skill = dialog(page, 'On the CV');
  await skill.getByLabel('Skill or language').fill('Japanese');
  await skill.getByLabel('How good · optional').fill('Native');
  await skill.getByRole('button', { name: 'Save entry' }).click();
  await expect(page.getByRole('region', { name: 'Skills and languages' })).toContainText('Japanese');

  await page.getByRole('navigation', { name: 'CV pages' }).getByRole('button', { name: 'Timeline' }).click();
  await expect(page).toHaveURL(/\/cv\/timeline$/);
  await expect(page.getByRole('region', { name: '2024' })).toContainText('Founder, Maths club');
  await expect(page.getByRole('region', { name: '2024' })).toContainText('Distinction · Grade 8 violin');

  await page.reload();
  await expect(page.getByRole('region', { name: '2025' })).toContainText('Senior Maths Challenge');
  await page.goto('/home/more');
  await expect(page.getByRole('region', { name: 'Life' }).getByRole('button', { name: /^CV/ })).toContainText('2 entries · 2 going now');
});
