import { test, expect } from '@playwright/test';

test('folding an application preserves its roles, live playback and distinct ports', async ({ page }) => {
  await page.goto('/');
  await page.locator('#import-model').setInputFiles('website/models/order-app.json');
  const toggle = page.locator('.app-toggle');
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('.app-replicas')).toHaveText('× 2');
  const lines = page.locator('.edge');
  const routes = () => lines.evaluateAll(edges => edges.map(el => el.getAttribute('d')));
  const initial = await routes();
  await page.locator('#run').click();
  await expect(page.locator('.architecture-graph[data-moving]')).toBeVisible();
  await toggle.click();
  await expect(page.locator('.graph-card.compact')).toHaveCount(2);
  await expect(page.locator('.graph-card.compact .node-body').first()).toBeHidden();
  await expect(page.locator('.architecture-graph[data-moving]')).toBeVisible();
  expect(await routes()).not.toEqual(initial);
  await expect(page.locator('.connection-port')).toHaveCount(initial.length * 2);
  await page.locator('[data-component-id="worker"]').click();
  await expect(page.locator('[data-component-id="worker"]')).toHaveAttribute('aria-pressed', 'true');
  await toggle.press('Space');
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  expect(await routes()).toEqual(initial);
  await expect(page.locator('[data-component-id="worker"]')).toHaveAttribute('aria-pressed', 'true');
});
