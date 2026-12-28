import { expect, test } from '@playwright/test';

for (const width of [1280, 375]) {
  test(`company application scores at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    const applied = { currentState: 'APPLIED', appliedAt: '2025-01-02', hot: false };
    await page.route('**/auth/me', route => route.fulfill({
      json: { id: 'owner', email: 'owner@example.com', role: 'user' },
    }));
    await page.route('**/companies/acme/visits', route => route.fulfill({ json: [] }));
    await page.route('**/companies/acme', route => {
      if (route.request().isNavigationRequest()) return route.continue();
      return route.fulfill({
        json: {
          id: 'acme', name: 'Acme', tags: [],
          applications: [
            { ...applied, id: 'a', jobTitle: 'Engineer', matchScore: 0 },
            { ...applied, id: 'b', jobTitle: 'Designer', matchScore: null },
            { id: 'c', jobTitle: 'Analyst', currentState: 'INTERESTED', appliedAt: null, matchScore: 82, hot: false },
          ],
        },
      });
    });

    await page.goto('/companies/acme');
    const engineer = page.getByRole('link', { name: /Engineer/ });
    await expect(engineer.getByText('Applied: 1/2/2025')).toBeVisible();
    await expect(engineer.getByText('Applied', { exact: true })).toBeVisible();
    await expect(engineer.getByLabel('Job match: 0 out of 100')).toBeVisible();
    const designer = page.getByRole('link', { name: /Designer/ });
    await expect(designer.getByText('Applied: 1/2/2025')).toBeVisible();
    await expect(designer.getByRole('progressbar')).toHaveCount(0);
    await expect(designer).not.toContainText('—');
    await expect(page.getByRole('link', { name: /Analyst/ }).getByLabel('Job match: 82 out of 100')).toBeVisible();
    expect(await engineer.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  });
}
