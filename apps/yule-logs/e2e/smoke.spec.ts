import { expect, test } from '@playwright/test';

import { assertNoHorizontalScroll, openApp, watchConsole } from '@x10/shared/e2e';

test('smoke: loads log pile, switches lenses, focuses Today item, creates account with no console errors', async ({
  page,
}, info) => {
  const consoleWatch = watchConsole(page);
  const phone = info.project.name === 'phone';
  await openApp(page, '/');

  await expect(page.getByTestId('log-pile-svg')).toBeVisible();
  await expect(page.locator('[data-testid^="log-"]').first()).toBeVisible();

  // Switch lens to ARR at risk
  await page.getByRole('radiogroup', { name: 'Lens' }).getByRole('radio', { name: /ARR at risk/ }).click();

  // Focus a Today item
  if (phone) {
    await page.getByRole('button', { name: /^Today/ }).click();
  }
  await page.getByRole('button', { name: /to renewal/ }).first().click();
  await expect(page.getByTestId('log-detail')).toBeVisible();

  // List view toggle works
  await page.getByRole('radio', { name: 'List' }).click();
  await expect(page.getByRole('table')).toBeVisible();

  // Create an account in Woodshed
  await openApp(page, '/woodshed');
  await page.getByLabel('Account name').fill('Cedar Peak Analytics');
  await page.getByRole('button', { name: 'Add account' }).click();
  await expect(page.getByText('Account added to the woodshed.')).toBeVisible();

  await assertNoHorizontalScroll(page);
  consoleWatch.assertClean();
});

test('AC5: publishing a new scorecard creates a new immutable row on Splitting maul', async ({ page }) => {
  await openApp(page, '/maul');
  const beforeCount = await page.getByTestId('scorecard-row').count();
  expect(beforeCount).toBeGreaterThanOrEqual(1);

  await page.getByLabel('Release notes').fill('E2E immutable rebuild');
  await page.getByRole('button', { name: 'Publish new scorecard' }).click();
  await expect(page.getByText('New immutable scorecard published.')).toBeVisible();

  const afterCount = await page.getByTestId('scorecard-row').count();
  expect(afterCount).toBe(beforeCount + 1);
});

test('nowebgl fallback renders full SVG log pile cleanly', async ({ page }) => {
  await openApp(page, '/?nowebgl=1');
  await expect(page.getByTestId('log-pile-svg')).toBeVisible();
});
