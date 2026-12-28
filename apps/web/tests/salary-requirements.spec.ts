import { randomUUID } from 'node:crypto';
import { expect, test, type APIRequestContext } from '@playwright/test';

const api = process.env.WORKSEARCH_API_URL ?? 'http://localhost:3000/api';

async function post(session: APIRequestContext, path: string, data: object) {
  const response = await session.post(api + path, { data });
  await expect(response).toBeOK();
  return response.json();
}

test('salary requirements save independently and stay off the list', async ({ page, context }) => {
  const session = context.request;
  await post(session, '/auth/login', {
    email: process.env.WORKSEARCH_TEST_ADMIN_EMAIL ?? 'admin@worksearch.local',
    password: process.env.WORKSEARCH_TEST_ADMIN_PASSWORD ?? 'admin123',
  });
  const company = await post(session, '/companies', { name: 'Salary ' + randomUUID() });
  try {
    const data = { companyId: company.id, jobTitle: 'Range only', salaryRange: '$120k–150k' };
    expect(await post(session, '/applications', data)).toMatchObject({
      salaryRange: data.salaryRange, salaryRequirements: null,
    });
    expect((await session.post(api + '/applications', {
      data: { ...data, salaryRequirements: 140000 },
    })).status()).toBe(400);

    await page.goto('/applications/new');
    const range = page.getByLabel('Salary Range');
    const requirements = page.getByLabel('Salary Requirements');
    await page.getByLabel('Company (required)').fill(company.name.slice(0, 18));
    await page.getByText(company.name, { exact: true }).click();
    const title = 'Engineer ' + randomUUID();
    await page.getByLabel('Job Title (required)').fill(title);
    await range.fill(data.salaryRange);
    await requirements.fill('Target $145k plus bonus');
    await page.getByRole('button', { name: 'Save as Interested' }).click();
    await page.waitForURL('**/applications/list');
    const row = page.getByRole('row').filter({ hasText: title });
    await expect(row).toContainText(data.salaryRange);
    await expect(row).not.toContainText('Target $145k plus bonus');
    await expect(page.getByRole('columnheader', { name: 'Salary Requirements' })).toHaveCount(0);
    await row.getByText(title).click();
    await expect(requirements).toHaveValue('Target $145k plus bonus');
    const path = new URL(page.url()).pathname;
    expect((await session.patch(api + path, { data: { salaryRequirements: false } })).status()).toBe(400);
    for (const value of ['Negotiable', '']) {
      await requirements.fill(value);
      await page.getByRole('button', { name: 'Save & Close' }).click();
      await page.waitForURL('**/applications/list');
      await page.goto(path);
      await expect(range).toHaveValue(data.salaryRange);
      await expect(requirements).toHaveValue(value);
    }
  } finally {
    await expect(await session.delete(api + '/companies/' + company.id)).toBeOK();
  }
});
