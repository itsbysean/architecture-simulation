import { test, expect } from '@playwright/test';

test('folding an application preserves its roles, live playback and distinct ports', async ({ page }) => {
  await page.goto('/');
  await page.locator('#import-model').setInputFiles('website/models/order-app.json');
  await expect(page.locator('.application')).toHaveCount(4);
  const app = page.locator('[data-anchor="api"]');
  const toggle = app.locator('.app-toggle');
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await expect(app.locator('.app-replicas')).toHaveText('× 2');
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

test('the client, a single app and infrastructure fold independently', async ({ page }) => {
  await page.goto('/?lang=ko');
  await page.locator('#import-model').setInputFiles('website/models/synchronous-api.json');
  const folders = page.locator('.application');
  await expect(folders).toHaveCount(3);
  await expect(folders.locator('.app-name')).toHaveText(['요청 출발지', '애플리케이션', '데이터베이스']);
  await expect(folders.locator('.app-replicas')).toHaveText(['', '× 1', '']);
  await folders.first().locator('.app-toggle').click();
  await expect(page.locator('.client-details')).toBeHidden();
  await expect(page.locator('.graph-card.compact')).toHaveCount(0);
  await folders.last().locator('.app-toggle').press('Enter');
  await expect(page.locator('.graph-card.compact')).toHaveCount(1);
  await page.selectOption('.language-picker', 'en');
  await expect(folders.locator('.app-name')).toHaveText(['Traffic source', 'Application', 'Database']);
  await expect(folders.locator('[aria-expanded=false]')).toHaveCount(2);
  await folders.first().locator('.app-toggle').press('Space');
  await expect(page.locator('.client-details')).toBeVisible();
});
