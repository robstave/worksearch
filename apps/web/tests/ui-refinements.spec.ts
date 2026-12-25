import { randomUUID } from 'node:crypto';
import { expect, test, type APIRequestContext, type Page } from '@playwright/test';

const api = process.env.WORKSEARCH_API_URL ?? 'http://localhost:3000/api';
const admin = {
  email: process.env.WORKSEARCH_TEST_ADMIN_EMAIL ?? 'admin@worksearch.local',
  password: process.env.WORKSEARCH_TEST_ADMIN_PASSWORD ?? 'admin123',
};
const user = { email: `ui-${randomUUID()}@example.test`, password: randomUUID() };
let adminSession: APIRequestContext;
let ownerId: string;
let companyId: string;
let applicationId: string;
const company = 'Acme Manufacturing with an unusually long company name';
const locations = ['REMOTE', 'ONSITE', 'HYBRID', 'CONTRACT'] as const;

async function post(request: APIRequestContext, path: string, data: object) {
  const response = await request.post(api + path, { data });
  await expect(response).toBeOK();
  return response.json();
}

test.beforeAll(async ({ playwright }) => {
  adminSession = await playwright.request.newContext();
  await post(adminSession, '/auth/login', admin);
  ownerId = (await post(adminSession, '/admin/users', user)).id;
  const session = await playwright.request.newContext();
  try {
    await post(session, '/auth/login', user);
    companyId = (await post(session, '/companies', { name: company, star: true })).id;
    for (let i = 0; i < 20; i++) {
      const firm = await post(session, '/companies', { name: `Firm ${i}` });
      if (i === 0) {
        for (let n = 0; n < 16; n++)
          await post(session, '/applications', { companyId: firm.id, jobTitle: `Vacancy ${n}` });
      }
    }
    for (let i = 0; i < 5; i++) {
      const application = await post(session, '/applications', { companyId, jobTitle: `Role ${i}`, initialState: 'APPLIED',
        appliedAt: '2025-02-14', workLocation: locations[i % 4] });
      if (i === 0) applicationId = application.id;
    }
    for (const name of ['Alpha', 'Zulu']) await post(session, '/job-boards', { name });
  } finally {
    await session.dispose();
  }
});

test.afterAll(async () => {
  try {
    if (ownerId) await expect(await adminSession.delete(api + '/admin/users/' + ownerId)).toBeOK();
  } finally {
    await adminSession?.dispose();
  }
});

async function signIn(page: Page, credentials = user) {
  await page.goto('/login');
  await page.getByLabel('Email', { exact: true }).fill(credentials.email);
  await page.getByLabel('Password', { exact: true }).fill(credentials.password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/applications\/list$/);
}

test('favorites persist, sort and toggle directly on desktop and mobile', async ({ page }) => {
  await signIn(page);
  await page.goto('/job-boards');
  const star = page.getByRole('button', { name: 'Star Zulu', exact: true });
  await expect(star).toHaveAttribute('aria-pressed', 'false');
  await star.click();
  await expect(star).toHaveAttribute('aria-pressed', 'true');
  await page.reload();
  await expect(star).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Starred', exact: true }).click();
  await expect(page.locator('tbody tr').first()).toContainText('Zulu');
  await page.getByRole('columnheader', { name: /Starred/ }).getByRole('button').click();
  await expect(page.locator('tbody tr').first()).toContainText('Alpha');
  await page.setViewportSize({ width: 768, height: 900 });
  await page.getByLabel('Sort job boards').selectOption('starred-desc');
  await star.click();
  await expect(star).toHaveAttribute('aria-pressed', 'false');
  await expect(page).toHaveURL(/\/job-boards$/);
});

test('company widths, individual badges and row actions survive result changes', async ({ page }) => {
  await signIn(page);
  await page.goto('/companies');
  const row = page.getByRole('row').filter({ hasText: company });
  const badges = row.locator('[aria-label="Application statuses"] > span');
  await expect(badges).toHaveCount(5);
  await expect(row.getByRole('link', { name: '5', exact: true })).toBeVisible();
  await badges.first().focus();
  await expect(page.getByRole('tooltip')).toContainText(/Role 0[\s\S]*Applied[\s\S]*Applied:.*2025[\s\S]*Status updated:.*2025/);
  const widths = () => page.getByRole('columnheader').evaluateAll(cells => cells.map(cell => cell.getBoundingClientRect().width));
  const initial = await widths();
  const crowded = page.getByRole('row').filter({ has: page.getByRole('link', { name: 'Firm 0', exact: true }) });
  const crowdedBadges = crowded.locator('[aria-label="Application statuses"] > span');
  await expect(crowdedBadges).toHaveCount(16);
  expect(await crowdedBadges.evaluateAll(items => new Set(items.map(el => el.getBoundingClientRect().top)).size)).toBeGreaterThan(1);
  await page.getByRole('button', { name: /^Name/ }).click();
  await expect(row).toHaveCount(0);
  expect(await widths()).toEqual(initial);
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await expect(row).toBeVisible();
  expect(await widths()).toEqual(initial);
  await page.getByRole('button', { name: /^Name/ }).click();
  await page.getByLabel('Filter companies').selectOption('star');
  await expect(page.locator('tbody tr')).toHaveCount(1);
  expect(await widths()).toEqual(initial);

  const trigger = row.getByRole('button', { name: 'Actions for ' + company });
  await trigger.focus();
  await page.keyboard.press('ArrowDown');
  const menu = page.getByRole('menu');
  await expect(menu.getByRole('menuitem')).toHaveText(['Edit company', 'New application', 'Delete company']);
  await expect(menu.getByText('Edit company')).toBeFocused();
  await page.keyboard.press('End');
  await expect(menu.getByText('Delete company')).toBeFocused();
  expect(await menu.evaluate(el => {
    const box = el.getBoundingClientRect();
    return el.contains(document.elementFromPoint(box.right - 4, box.bottom - 4));
  })).toBe(true);
  await page.keyboard.press('Escape');
  await expect(trigger).toBeFocused();
  await trigger.click();
  await menu.getByText('Delete company').click();
  await page.getByRole('alertdialog').getByText('Cancel').click();
  await expect(row).toBeVisible();
  await expect(trigger).toBeFocused();
  await trigger.click();
  await menu.getByText('Edit company').click();
  await expect(page.getByRole('dialog').getByLabel('Name', { exact: true })).toHaveValue(company);
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await trigger.click();
  await menu.getByText('New application').click();
  await expect(page.getByLabel('Company (required)')).toHaveValue(company);
});

test('location tooltips and themed status colors agree across views', async ({ page }) => {
  await signIn(page);
  for (const [letter, label] of [['R', 'Remote'], ['O', 'On-site'], ['H', 'Hybrid'], ['C', 'Contract']]) {
    const badge = page.getByRole('table').getByLabel(label, { exact: true }).first();
    await expect(badge).toHaveText(letter);
    await badge.hover();
    await expect(page.getByRole('tooltip')).toHaveText(label);
  }
  for (const theme of ['dark', 'light']) {
    await page.evaluate(value => localStorage.setItem('worksearch-theme', value), theme);
    await page.goto('/applications/list');
    const applied = page.getByRole('row').filter({ hasText: 'Role 0' }).getByText('Applied', { exact: true });
    await expect(applied).toBeVisible();
    const color = await applied.evaluate(el => getComputedStyle(el).backgroundColor);
    await page.goto('/companies');
    const badge = page.getByRole('table').getByLabel(/^Role 0/);
    await expect(badge).toHaveCSS('background-color', color);
    await page.goto('/applications/board');
    await expect(page.getByText('Applied', { exact: true }).locator('..').locator('div').first()).toHaveCSS('background-color', color);
    await page.goto('/applications/' + applicationId);
    await expect(page.getByText('Applied', { exact: true }).first()).toHaveCSS('background-color', color);
    await page.goto('/analytics/sankey');
    await expect(page.locator('.sankey-node').filter({ hasText: /^Applied$/ }).locator('rect').first()).toHaveCSS('fill', color);
    await page.goto('/analytics/timeline');
    await expect(page.getByText('Applied', { exact: true }).locator('..').locator('div').first()).toHaveCSS('background-color', color);
    await page.goto('/companies/' + companyId);
    await expect(page.getByText('Applied', { exact: true }).first()).toHaveCSS('background-color', color);
  }
});

test('admin row menu preserves self-delete guard and confirmations', async ({ page }) => {
  await signIn(page, admin);
  await page.goto('/admin/users');
  const trigger = page.getByRole('button', { name: 'Actions for ' + admin.email, exact: true });
  await trigger.click();
  const items = page.getByRole('menuitem');
  await expect(items).toHaveText(['Edit user', /Set password/, 'Clear data', 'Delete user']);
  await expect(page.getByRole('menuitem', { name: 'Delete user' })).toHaveAttribute('aria-disabled', 'true');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Actions for ' + user.email }).click();
  await page.getByRole('menuitem', { name: 'Clear data' }).click();
  await expect(page.getByRole('alertdialog')).toContainText(user.email);
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
});

test.describe('touch cards', () => {
  test.use({ hasTouch: true, viewport: { width: 768, height: 900 } });

  test('a tap shows the work type without opening the application', async ({ page }) => {
    await signIn(page);
    const badge = page.getByLabel('Remote', { exact: true }).filter({ visible: true }).first();
    await badge.tap();
    await expect(page.getByRole('tooltip')).toHaveText('Remote');
    await expect(page).toHaveURL(/\/applications\/list$/);
  });
});

test('salary and advertised range persist and clear independently', async ({ page }) => {
  await signIn(page);
  const legacy = '$120k–$150k posted, asked for $145k';
  const created = await post(page.request, '/applications', {
    companyId, jobTitle: 'Compensation test', salaryRange: legacy,
  });
  expect(created.salary).toBeNull();
  const path = '/applications/' + created.id;
  const forbidden = await adminSession.patch(api + path, { data: { salary: 'Other owner' } });
  expect(forbidden.status()).toBe(404);

  await page.goto(path);
  const range = page.getByLabel('Salary Range', { exact: true });
  const salary = page.getByLabel('Salary', { exact: true });
  await expect(range).toHaveValue(legacy);
  await expect(salary).toHaveValue('');

  async function saveAndCheck(expectedRange: string | null, expectedSalary: string | null) {
    await page.getByRole('button', { name: 'Save & Close' }).click();
    await expect(page).toHaveURL(/\/applications\/list$/);
    const stored = await page.request.get(api + path);
    expect(await stored.json()).toMatchObject({ salaryRange: expectedRange, salary: expectedSalary });
    await page.goto(path);
    await expect(range).toHaveValue(expectedRange ?? '');
    await expect(salary).toHaveValue(expectedSalary ?? '');
  }

  await salary.fill('  $75/hr plus benefits  ');
  await saveAndCheck(legacy, '$75/hr plus benefits');
  await range.fill('');
  await saveAndCheck(null, '$75/hr plus benefits');
  await range.fill('  $65–80/hr  ');
  await salary.fill('');
  await saveAndCheck('$65–80/hr', null);
});

test('create an application with only quoted salary', async ({ page }) => {
  await signIn(page);
  await page.goto('/applications/new');
  await page.getByLabel('Company (required)').fill('Acme');
  await page.getByRole('button', { name: /Acme Manufacturing/ }).click();
  await page.getByLabel('Job Title (required)').fill('Quoted salary only');
  await page.getByLabel('Salary', { exact: true }).fill('Flexible with equity');
  await page.getByRole('button', { name: 'Create Application' }).click();
  await expect(page).toHaveURL(/\/applications\/list$/);
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 800 });
    await expect(page.getByText('Salary: Flexible with equity', { exact: true }).filter({ visible: true })).toBeVisible();
  }
});
