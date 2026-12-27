import { randomUUID } from 'node:crypto';
import { expect, test, type APIRequestContext } from '@playwright/test';

const api = process.env.WORKSEARCH_API_URL ?? 'http://localhost:3000/api';

async function post(session: APIRequestContext, path: string, data: object) {
  const response = await session.post(api + path, { data });
  await expect(response).toBeOK();
  return response.json();
}

test('security clearance belongs to the listing and saves independently', async ({ page, context }) => {
  const session = context.request;
  await post(session, '/auth/login', {
    email: process.env.WORKSEARCH_TEST_ADMIN_EMAIL ?? 'admin@worksearch.local',
    password: process.env.WORKSEARCH_TEST_ADMIN_PASSWORD ?? 'admin123',
  });
  const company = await post(session, '/companies', { name: 'Clearance ' + randomUUID() });
  try {
    const data = { companyId: company.id, jobTitle: 'Default flags' };
    expect(await post(session, '/applications', data)).toMatchObject({ securityClearance: false });
    expect((await session.post(api + '/applications', {
      data: { ...data, securityClearance: 'TS' },
    })).status()).toBe(400);

    await page.goto('/applications/new');
    const clearance = page.getByRole('checkbox', { name: /Security Clearance/ });
    const longShot = page.getByRole('checkbox', { name: /Long Shot/ });
    await expect(clearance).not.toBeChecked();
    await page.getByLabel('Company (required)').fill(company.name.slice(0, 18));
    await page.getByText(company.name, { exact: true }).click();
    await page.getByLabel('Job Title (required)').fill('Clearance role');
    await longShot.check();
    await clearance.check();
    const creation = page.waitForResponse(r => r.url() === api + '/applications' && r.request().method() === 'POST');
    await page.getByRole('button', { name: 'Save as Interested' }).click();
    const created = await (await creation).json();
    expect(created).toMatchObject({ securityClearance: true, longShot: true });
    await page.waitForURL('**/applications/list');

    const path = '/applications/' + created.id;
    expect((await session.patch(api + path, { data: { securityClearance: null } })).status()).toBe(400);
    await page.goto(path);
    await expect(clearance).toBeChecked();
    await clearance.uncheck();
    await page.getByRole('button', { name: 'Save & Close' }).click();
    await page.waitForURL('**/applications/list');
    await page.goto(path);
    await expect(longShot).toBeChecked();
    await expect(clearance).not.toBeChecked();
  } finally {
    await expect(await session.delete(api + '/companies/' + company.id)).toBeOK();
  }
});
