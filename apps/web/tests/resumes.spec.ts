import { randomUUID } from 'node:crypto';
import { expect, test, type APIRequestContext } from '@playwright/test';

const api = process.env.WORKSEARCH_API_URL ?? 'http://localhost:3000/api';

async function post(session: APIRequestContext, path: string, data: object) {
  const response = await session.post(api + path, { data });
  await expect(response).toBeOK();
  return response.json();
}

// A one-page ASCII PDF, with a text layer or just a painted rectangle.
function syntheticPdf(text?: string) {
  const stream = text ? 'BT /F1 12 Tf 50 700 Td (' + text + ') Tj ET' : '10 10 50 50 re f';
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    '<< /Length ' + stream.length + ' >>\nstream\n' + stream + '\nendstream',
  ];
  let pdf = '%PDF-1.4\n';
  const offsets = ['0000000000 65535 f '];
  objects.forEach((object, i) => {
    offsets.push(String(pdf.length).padStart(10, '0') + ' 00000 n ');
    pdf += (i + 1) + ' 0 obj\n' + object + '\nendobj\n';
  });
  const start = pdf.length;
  pdf += 'xref\n0 6\n' + offsets.join('\n') + '\ntrailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n' + start + '\n%%EOF';
  return { name: 'synthetic.pdf', mimeType: 'application/pdf', buffer: Buffer.from(pdf) };
}

test('review locally, save explicitly and fork only the current application', async ({ page, context, playwright, baseURL }) => {
  const admin = await playwright.request.newContext();
  const session = context.request;
  const user = { email: randomUUID() + '@example.test', password: randomUUID() };
  await post(admin, '/auth/login', {
    email: process.env.WORKSEARCH_TEST_ADMIN_EMAIL ?? 'admin@worksearch.local',
    password: process.env.WORKSEARCH_TEST_ADMIN_PASSWORD ?? 'admin123',
  });
  const { id: userId } = await post(admin, '/admin/users', user);
  try {
    await post(session, '/auth/login', user);
    const company = await post(session, '/companies', { name: 'Example Research' });
    const appData = { companyId: company.id, jobTitle: 'Fixture role',
      jobDescriptionMd: 'Synthetic posting', otherNotesMd: 'Optional note' };
    const first = await post(session, '/applications', appData);
    await page.goto('/resources/resumes');
    const button = (name: string) => page.getByRole('button', { name, exact: true });
    const profile = page.getByLabel('Job Profile', { exact: true });
    await profile.fill('Target senior IC roles.');
    await button('Save Job Profile').click();
    await expect(page.getByText('Job Profile saved.', { exact: true })).toBeVisible();
    await page.goto('/profile');
    await expect(profile).toHaveValue('Target senior IC roles.');
    await page.goto('/resources/resumes');
    await button('Add resume').click();
    const text = page.getByLabel('Resume text', { exact: true });
    const selection = page.getByLabel('Saved resume', { exact: true });
    const requests: { url: string; method: string; body: string | null }[] = [];
    context.on('request', r => requests.push({ url: r.url(), method: r.method(), body: r.postData() }));
    const file = page.locator('input[type=file]');
    await file.setInputFiles(syntheticPdf());
    await expect(page.getByText(/scanned or unreadable files/)).toBeVisible();
    const raw = 'Synthetic analyst: fixture+role@example.test, 212-555-0142 ext. 25';
    await file.setInputFiles(syntheticPdf(raw));
    await expect(text).toHaveValue(raw);
    await page.getByLabel('Resume key').fill('Analyst');
    const kept = '2019-2024, 2025-04-23, version 2.10.321, SKU-2125550142';
    await text.fill(raw + '\n' + kept);
    await button('Scrub email and phone').click();
    await expect(text).toHaveValue('Synthetic analyst: [email], [phone]\n' + kept);
    await text.fill('Reviewed original\n' + kept);
    expect(requests.filter(r => !r.url.startsWith(baseURL!) || r.method !== 'GET' || r.body
      || /fixture|Reviewed|%PDF|synthetic\.pdf/i.test(r.url))).toEqual([]);
    const writes = requests.length;
    await button('Save resume').click();
    await expect(button('Open resume')).toBeVisible();
    expect(requests.slice(writes).filter(r => r.method !== 'GET').map(r => JSON.parse(r.body!))).toEqual([
      { key: 'Analyst', text: 'Reviewed original\n' + kept },
    ]);
    const original = await selection.inputValue();
    const stale = await (await session.get(api + '/resumes/' + original)).json();
    await expect(await session.patch(api + '/resumes/' + original, { data: stale })).toBeOK();
    const second = await post(session, '/applications', { ...appData, resumeId: original });
    await page.goto('/applications/' + first.id);
    await expect(selection).toHaveValue('');
    await selection.selectOption(original);
    await button('Save').click();
    await button('Open resume').click();
    await expect(text).toHaveValue('Reviewed original\n' + kept);
    const rejected = await session.patch(api + '/resumes/' + original + '/applications/' + first.id, {
      data: { ...stale, text: 'Stale draft' },
    });
    expect(rejected.status()).toBe(409);
    expect(await (await session.get(api + '/resumes')).json()).toHaveLength(1);
    await text.fill('Discard me');
    await button('Cancel').click();
    await button('Open resume').click();
    await expect(text).toHaveValue('Reviewed original\n' + kept);
    const before = requests.length;
    await text.fill('Adjusted +1 (415) 555-0132');
    await button('Scrub email and phone').click();
    await expect(text).toHaveValue('Adjusted [phone]');
    expect(requests.slice(before)).toEqual([]);
    await button('Save resume').click();
    await expect(selection.locator('option:checked')).toHaveText('Analyst (copy)');
    await page.reload();
    await button('Open resume').click();
    await expect(text).toHaveValue('Adjusted [phone]');
    await page.goto('/applications/' + second.id);
    await expect(selection).toHaveValue(original);
    await button('Open resume').click();
    await expect(text).toHaveValue('Reviewed original\n' + kept);
    await text.fill('Manual update only');
    await button('Save resume').click();
    await expect(button('Open resume')).toBeVisible();
    await page.reload();
    await expect(selection).toHaveValue(original);
    await button('Open resume').click();
    await expect(text).toHaveValue('Manual update only');
    await button('Cancel').click();
    await selection.selectOption('');
    await button('Save').click();
    await expect(page.getByText('Application saved.', { exact: true })).toBeVisible();
    await page.reload();
    await expect(selection).toHaveValue('');
    expect((await session.post(api + '/resumes', { data: { key: 'Analyst', text: 'Duplicate' } })).status()).toBe(409);
    const listing = await (await session.get(api + '/resumes')).json();
    expect(listing.map(Object.keys)).toEqual([
      ['id', 'key', 'applicationCount'], ['id', 'key', 'applicationCount'],
    ]);
    expect(JSON.stringify(listing)).not.toContain('Target senior IC roles.');
    const getApp = await (await session.get(api + '/applications/' + first.id)).json();
    expect(JSON.stringify(getApp)).not.toContain('Adjusted [phone]');
    expect(getApp).toMatchObject({ jobDescriptionMd: appData.jobDescriptionMd, otherNotesMd: appData.otherNotesMd,
      matchScore: null, scoreNotesMd: null });
    expect((await session.post(api + '/applications/' + first.id + '/score/preview')).status()).toBe(403);
    expect(await (await admin.get(api + '/resumes')).json()).not.toContainEqual(expect.objectContaining({ id: original }));
    expect((await admin.get(api + '/resumes/' + original)).status()).toBe(404);
    const otherContext = await page.context().browser()!.newContext({ storageState: await admin.storageState(), baseURL });
    try {
      const otherPage = await otherContext.newPage();
      await otherPage.goto('/applications/new');
      await expect(otherPage.getByLabel('Saved resume', { exact: true })).toBeVisible();
      await expect(otherPage.locator('#resume-selection option[value="' + original + '"]')).toHaveCount(0);
    } finally { await otherContext.close(); }
    const draft = await (await session.get(api + '/resumes/' + original)).json();
    expect((await admin.patch(api + '/resumes/' + original, { data: draft })).ok()).toBe(false);
    expect((await admin.patch(api + '/resumes/' + original + '/applications/' + first.id, { data: draft })).ok()).toBe(false);
    const foreignCompany = await post(admin, '/companies', { name: 'Isolation fixture' });
    try {
      expect((await admin.post(api + '/applications', { data: { ...appData, companyId: foreignCompany.id, resumeId: original } })).status()).toBe(404);
    } finally { await admin.delete(api + '/companies/' + foreignCompany.id); }
  } finally {
    await expect(await admin.delete(api + '/admin/users/' + userId)).toBeOK();
    await admin.dispose();
  }
});
