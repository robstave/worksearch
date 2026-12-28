import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';

const api = process.env.WORKSEARCH_API_URL ?? 'http://localhost:3000/api';

test('rehearse, revise and remove a private interview story', async ({ page, context, request }) => {
  const title = 'How did you resolve conflict? ' + randomUUID();
  const owner = context.request;
  await expect(await owner.post(api + '/auth/login', { data: {
    email: process.env.INTERVIEW_EMAIL ?? 'demo@worksearch.local',
    password: process.env.INTERVIEW_PASSWORD ?? 'demo123',
  } })).toBeOK();
  await expect(await request.post(api + '/auth/login', { data: {
    email: process.env.OTHER_EMAIL ?? 'admin@worksearch.local',
    password: process.env.OTHER_PASSWORD ?? 'admin123',
  } })).toBeOK();

  await page.goto('/');
  await page.getByRole('link', { name: 'Resources' }).first().click();
  await page.getByRole('link', { name: 'Interviews' }).click();
  await page.getByText('+ Add Interview').click();
  await page.getByLabel('Title *').fill(title);
  const tags = ['Team dynamics', 'Q4 / launch'];
  for (const tag of [...tags, 'temporary']) {
    await page.getByLabel('Tags', { exact: true }).fill(tag);
    await page.getByLabel('Tags', { exact: true }).press('Enter');
  }
  await page.getByLabel('Remove tag temporary').click();
  await page.getByLabel('Story', { exact: true }).fill('First draft');
  const created = page.waitForResponse(r => r.url() === api + '/interviews' && r.request().method() === 'POST');
  await page.getByText('Create Interview').click();
  const original = await (await created).json();
  expect(original.tags).toEqual(tags);
  await page.getByLabel('Dismiss notification').click();
  const url = api + '/interviews/' + original.id;
  try {
    expect((await request.get(url)).status()).toBe(404);
    expect((await request.patch(url, { data: { title: 'changed' } })).status()).toBe(404);
    expect((await request.delete(url)).status()).toBe(404);
    expect((await (await request.get(api + '/interviews?search=' + encodeURIComponent(title))).json()).items).toEqual([]);

    const entry = page.getByRole('link', { name: title });
    await expect(page.getByRole('table')).toBeVisible();
    await entry.click();
    await page.getByLabel('Edit Story').click();
    await page.getByLabel('Edit Notes').click();
    const storyMd = '**Revised** ' + 'long answer '.repeat(50);
    await page.getByLabel('Story', { exact: true }).fill(storyMd);
    await page.getByLabel('Notes', { exact: true }).fill('Remember the deadline');
    await page.getByText('Save Changes').click();
    await expect(entry).toBeVisible();
    await page.setViewportSize({ width: 375, height: 812 });
    await page.reload();
    await expect(entry).toBeVisible();
    await expect(page.getByRole('table')).toBeHidden();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
    await entry.click();
    await expect(page.locator('strong', { hasText: 'Revised' })).toBeVisible();
    await expect(page.getByText('Remember the deadline')).toBeVisible();
    for (const tag of tags) await expect(page.getByLabel('Remove tag ' + tag)).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
    const revised = await (await owner.get(url)).json();
    expect(revised).toMatchObject({ title, tags, storyMd, createdAt: original.createdAt });
    expect(Date.parse(revised.updatedAt)).toBeGreaterThan(Date.parse(original.updatedAt));
    await page.getByText('Delete Interview', { exact: true }).click();
    await page.getByRole('button', { name: 'Delete', exact: true }).click();
    await expect(page).toHaveURL(/\/resources\/interviews$/);
    expect((await owner.get(url)).status()).toBe(404);
  } finally {
    await owner.delete(url);
  }
});

test('title-only drafts and partial updates retain server-managed fields', async ({ request }) => {
  await expect(await request.post(api + '/auth/login', { data: {
    email: process.env.INTERVIEW_EMAIL ?? 'demo@worksearch.local',
    password: process.env.INTERVIEW_PASSWORD ?? 'demo123',
  } })).toBeOK();
  const endpoint = api + '/interviews';
  for (const data of [{}, { title: '  ' }, { title: 'Question', tags: [1] }]) {
    expect((await request.post(endpoint, { data })).status()).toBe(400);
  }
  const draft = await (await request.post(endpoint, { data: { title: '  Draft  ' } })).json();
  const url = endpoint + '/' + draft.id;
  try {
    expect(draft).toMatchObject({ title: 'Draft', tags: [], storyMd: '', notesMd: '' });
    expect((await request.patch(url, { data: { title: null } })).status()).toBe(400);
    const tags = ['custom, punctuation', 'Second'];
    await expect(await request.patch(url, { data: { tags } })).toBeOK();
    const updated = await request.patch(url, { data: {
      storyMd: 'Answer', notesMd: 'Details', createdAt: '2000-01-01', ownerId: 'other',
    } });
    await expect(updated).toBeOK();
    expect(await (await request.get(url)).json()).toMatchObject({
      tags, createdAt: draft.createdAt, title: 'Draft', storyMd: 'Answer', notesMd: 'Details',
    });
  } finally {
    await request.delete(url);
  }
});
