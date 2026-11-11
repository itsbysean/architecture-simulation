import { expect, test } from '@playwright/test';

test('starts the development viewer with the shared contract', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'pSim' })).toBeVisible();
  await expect(page.getByText('Model contract 1.0.0 ready.')).toBeVisible();
  await expect(page.getByRole('main')).toHaveCount(1);
  expect(errors).toEqual([]);
});
