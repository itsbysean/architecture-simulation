import { expect, test } from '@playwright/test';

test('starts the development viewer with the shared contract', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Architecture Simulation Studio' })).toBeVisible();
  await expect(page.locator('#run-state')).toHaveText('Ready');
  await expect(page.getByRole('main')).toHaveCount(1);
  expect(errors).toEqual([]);
});
