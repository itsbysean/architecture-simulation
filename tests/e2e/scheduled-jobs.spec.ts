import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { canonicalJson } from '@architecture-simulation/contract';
import type { Architecture } from '@architecture-simulation/contract';
import { inspectorSection, resultsSection, setMotion, toolbarMenu } from '../helpers/studio';
import { failingAsyncJob, jobOnly, mixed, visualize } from '../helpers/visualization';

async function load(page: Page, model: Architecture): Promise<void> {
  await toolbarMenu(page, 'More');
  await page.locator('#import-model').setInputFiles({ name: 'jobs.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(model)) });
  await expect(page.locator('#run-state')).toHaveAttribute('data-state', 'ready');
  await page.locator('.toolbar-menu[open] > summary').click();
}
async function exported(page: Page): Promise<string> {
  const download = page.waitForEvent('download');
  await toolbarMenu(page, 'Export'); await page.getByRole('button', { name: 'Export results JSON', exact: true }).click();
  return readFileSync((await (await download).path())!, 'utf8');
}
const card = (page: Page) => page.locator('.schedule');
const errors: string[] = [];

test.use({ viewport: { width: 1440, height: 900 }, reducedMotion: 'no-preference' });
test.beforeEach(async ({ page }) => {
  errors.length = 0;
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  await page.goto('/'); await expect(page.locator('#run-state')).toHaveAttribute('data-state', 'ready');
});
test.afterEach(() => { expect(errors).toEqual([]); });

test('a model with traffic and a job runs like Node and replays both sources', async ({ page }, info) => {
  const model = mixed(); await load(page, model);
  await expect(page.locator('.client')).toHaveCount(1);
  await expect(card(page)).toHaveCount(1);
  await expect(card(page).locator('.client-count')).toHaveText(['—', '—', '—']);
  await page.locator('#run').click();
  await expect(page.locator('#flow-replay')).toHaveAttribute('data-state', 'completed', { timeout: 20000 });
  const { result } = visualize(model);
  expect(await exported(page)).toBe(canonicalJson(result));
  const job = result.schedules![0]!;
  await expect(card(page).locator('.client-count')).toHaveText([String(job.unfinished), String(job.succeeded), String(job.failed)]);
  await resultsSection(page, 'Scheduled jobs');
  await expect(page.locator('.results-panel table').first()).toContainText('sync');
  await page.screenshot({ path: info.outputPath('mixed.png') });
});

test('a job-only model can be edited, run, reset and replaced by an HTTP model', async ({ page }, info) => {
  await load(page, jobOnly());
  await expect(page.locator('.client')).toHaveCount(0);
  const clientLegend = page.getByText('Client combines all HTTP workloads.');
  await expect(clientLegend).toHaveAttribute('hidden', '');
  await expect(page.locator('.quick-traffic')).toBeHidden();
  const folder = page.locator('.app-toggle');
  await folder.press('Enter'); await expect(folder).toHaveAttribute('aria-expanded', 'false');
  await folder.press('Enter'); await expect(folder).toHaveAttribute('aria-expanded', 'true');
  await inspectorSection(page);
  const interval = page.getByLabel('Trigger interval (ms)');
  await expect(page.getByLabel('Max waiting tasks')).toHaveCount(0);
  await interval.fill('0');
  await page.getByRole('button', { name: 'Apply changes' }).last().click();
  await expect(interval).toHaveAttribute('aria-invalid', 'true');
  await interval.fill('30');
  await page.getByRole('button', { name: 'Apply changes' }).last().press('Enter');
  await expect(card(page).locator('.client-rate')).toHaveText('Every 30 ms');
  await page.locator('#run').click();
  await expect(card(page).locator('.client-count')).toHaveText(['0', '2', '0']);
  await expect(page.locator('.results-section-menu > summary')).toHaveText('Scheduled jobs');
  await expect(page.locator('.result-status')).toHaveText('All started job runs completed');
  await page.locator('#reset-run').click();
  await expect(card(page).locator('.client-count')).toHaveText(['—', '—', '—']);
  const http = JSON.parse(readFileSync('fixtures/valid/http-fixed.json', 'utf8')) as Architecture;
  await load(page, http);
  await expect(card(page)).toHaveCount(0);
  await expect(page.locator('.client')).toHaveCount(1);
  await expect(page.locator('.quick-traffic')).toBeVisible();
  await expect(clientLegend).not.toHaveAttribute('hidden');
  await page.screenshot({ path: info.outputPath('after-import.png') });
});

test('reduced motion, four languages and accessibility with a job-only model', async ({ page, browserName }, info) => {
  await load(page, jobOnly()); await setMotion(page, 'off');
  await page.locator('.toolbar-menu[open] > summary').click();
  await page.locator('#run').click();
  await expect(card(page).locator('.client-count')).toHaveText(['0', '3', '0']);
  // Known limitation: a full axe run after interaction can crash Firefox.
  if (browserName !== 'firefox') expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  for (const [language, rule, status] of [['ko', '10 ms마다', '시작한 작업 실행을 모두 완료했습니다'], ['ja', '10 ms ごと', '開始したジョブ実行はすべて完了しました'], ['zh-CN', '每 10 ms', '已开始的作业全部完成']] as const) {
    await page.locator('.language-picker').selectOption(language);
    await expect(card(page).locator('.client-rate')).toHaveText(rule);
    await expect(page.locator('.result-status')).toHaveText(status);
    await page.screenshot({ path: info.outputPath(`${language}.png`) });
  }
});

test('summary counts failed background work, and edge keys stay on model connections', async ({ page }) => {
  await load(page, failingAsyncJob()); await page.locator('#run').click();
  await expect(page.getByText('Final jobs · 0 succeeded · 1 failed · 0 unfinished')).toBeAttached();
  await page.locator('#reset-run').click(); await load(page, mixed());
  const edges = page.locator('.edge-hit');
  await edges.first().press('End'); await expect(edges.last()).toBeFocused();
  await edges.last().press('ArrowRight'); await expect(edges.first()).toBeFocused();
});

test('the job card counts the run that reached the root limit', async ({ page }) => {
  const model = jobOnly(25, 40, 5); model.simulation.budgets.maxActiveRoots = 1;
  await load(page, model); await setMotion(page, 'off'); await page.locator('.toolbar-menu[open] > summary').click();
  await page.locator('#run').click();
  // One run is active and the next trigger is denied. Both are unfinished, as in the results table.
  await expect(card(page).locator('.client-count')).toHaveText(['2', '0', '0']);
});

test('four-digit counts fit the job card in each language', async ({ page }, info) => {
  const model = jobOnly(5000, 20000); model.schedules![0]!.overlap = { policy: 'skip' };
  await load(page, model); await setMotion(page, 'off'); await page.locator('.toolbar-menu[open] > summary').click();
  await page.locator('#run').click();
  await expect(card(page).locator('text').last()).toHaveText(/Skipped \d{4} · Rejected 0/, { timeout: 20000 });
  for (const language of ['en', 'ko', 'ja', 'zh-CN']) {
    await page.locator('.language-picker').selectOption(language);
    const overflow = await card(page).evaluate(node => [...node.querySelectorAll('text')].filter(text => { const box = (text as SVGTextElement).getBBox(); return box.x < 0 || box.x + box.width > 216; }).map(text => text.textContent));
    expect(overflow).toEqual([]);
    await card(page).screenshot({ path: info.outputPath(`card-${language}.png`) });
  }
});
