import { componentPicker, inspectorSection } from '../helpers/studio';
import { toolbarMenu, clickMore, studioSection } from '../helpers/studio';
import { readFileSync, writeFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { canonicalJson, modelHash } from '@architecture-simulation/contract';
import type { Architecture } from '@architecture-simulation/contract';
import { runSimulation } from '../../packages/engine/src/index';
import AxeBuilder from '@axe-core/playwright';

const fixture = (name: string): Architecture => JSON.parse(readFileSync(new URL(`../../fixtures/valid/${name}.json`, import.meta.url), 'utf8')) as Architecture;
async function load(page: Page, model: Architecture): Promise<void> {
  await page.locator('#import-model').setInputFiles({ name: 'architecture.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(model)) });
  await expect(page.getByRole('heading', { name: model.title, exact: true })).toBeVisible();
  await expect(page.locator('#run-state')).toHaveAttribute('data-state', 'ready'); await expect(page.locator('#run')).toBeEnabled();
}
async function exportJson(page: Page, name: string): Promise<string> {
  await toolbarMenu(page, 'Export'); const pending = page.waitForEvent('download'); await page.getByRole('button', { name, exact: true }).click();
  const downloaded = await pending; return readFileSync((await downloaded.path())!, 'utf8');
}

test.beforeEach(async ({ page }) => { await page.goto('/'); await expect(page.locator('#run-state')).toHaveAttribute('data-state', 'ready'); });

test('runs in the Worker and exports exact headless results with separate HTTP/E2E', async ({ page }, testInfo) => {
  const model = fixture('async-fixed'); await load(page, model);
  await page.locator('#run').click(); await expect(page.locator('#export-results')).toBeEnabled();
  const result = await exportJson(page, 'Export results JSON'); expect(result).toBe(canonicalJson(runSimulation(model)));
  await page.getByRole('button', { name: 'Expand Results' }).click();
  await expect(page.getByRole('radio', { name: 'HTTP', exact: true })).toBeChecked();
  await page.getByRole('radio', { name: 'End to end', exact: true }).check();
  await expect(page.getByText('Includes the HTTP response and all related background tasks.', { exact: false })).toBeVisible();
  await studioSection(page, 'Configuration'); await expect(page.getByLabel('Traffic duration (ms)', { exact: true })).toBeDisabled();
  if (testInfo.project.name === 'chromium') await page.screenshot({ path: testInfo.outputPath('viewer.png'), fullPage: true });
  await clickMore(page, '#reset'); await expect(page.getByLabel('Traffic duration (ms)', { exact: true })).toBeEnabled();
});

test('keeps invalid values out, clears approval after edits, and restores the embedded original', async ({ page }) => {
  const model = fixture('http-fixed'); model.assumptions.forEach(assumption => { assumption.accepted = true; });
  model.review = { status: 'approved', approvedModelHash: modelHash(model), approvedAt: '2026-11-12T00:00:00Z' };
  await load(page, model);
  await inspectorSection(page); const form = page.getByRole('form', { name: 'Component parameters' });
  await form.getByLabel('Instances', { exact: true }).fill('0'); await expect(page.locator('#run')).toBeDisabled();
  await form.getByRole('button', { name: 'Apply changes', exact: true }).click();
  await expect(form.getByText('Changes were not applied', { exact: false })).toBeVisible();
  await expect(form.getByLabel('Instances', { exact: true })).toHaveAttribute('aria-invalid', 'true');
  await form.getByRole('button', { name: 'Discard changes', exact: true }).click();
  expect(JSON.parse(await exportJson(page, 'Export architecture JSON'))).toEqual(model);
  await form.getByLabel('Max concurrent requests per instance', { exact: true }).fill('2'); await form.getByRole('button', { name: 'Apply changes', exact: true }).click();
  await expect(page.locator('#run')).toBeEnabled();
  const modified = JSON.parse(await exportJson(page, 'Export architecture JSON')) as Architecture;
  expect(modified.review).toEqual({ status: 'draft', approvedModelHash: null, approvedAt: null }); expect(modelHash(modified)).not.toBe(modelHash(model));
  await toolbarMenu(page, 'More'); await page.getByRole('button', { name: 'Restore Original Model', exact: true }).click();
  const restored = JSON.parse(await exportJson(page, 'Export architecture JSON')) as Architecture;
  expect(restored.modelId).toBe('order_demo'); expect(restored.components).toHaveLength(6);
});

test('supports distribution/traffic changes and keyboard inspection of all twelve kinds', async ({ page }) => {
  await load(page, fixture('all-kinds'));
  await expect(page.locator('.graph-node')).toHaveCount(15);
  await componentPicker(page); await page.locator('#component-select').selectOption('lookup');
  await inspectorSection(page); await expect(page.getByText('Hit ratio is fixed and independent for every lookup.', { exact: false })).toBeVisible();
  await inspectorSection(page); const form = page.getByRole('form', { name: 'Component parameters' });
  await form.getByRole('radio', { name: 'Uniform range', exact: true }).check();
  await form.getByLabel('Minimum time (ms)', { exact: true }).fill('1'); await form.getByLabel('Maximum time (ms)', { exact: true }).fill('2');
  await form.getByRole('button', { name: 'Apply changes', exact: true }).click(); await expect(page.locator('#run')).toBeEnabled();
  await studioSection(page, 'Traffic & Workload'); const parameters = page.getByRole('form', { name: 'Simulation parameters' });
  await parameters.getByRole('radio', { name: 'Gradual change', exact: true }).check();
  await parameters.getByRole('button', { name: 'Apply changes', exact: true }).click(); await expect(page.locator('#run')).toBeEnabled();
  const exported = JSON.parse(await exportJson(page, 'Export architecture JSON')) as Architecture;
  expect(exported.components.find(component => component.id === 'lookup')?.config).toMatchObject({ processing: { kind: 'uniform', minMs: 1, maxMs: 2 } });
  expect(exported.workloads[0]!.traffic.kind).toBe('ramp');
  const node = page.locator('[data-component-id="worker"]'); await node.focus(); await page.keyboard.press('Space');
  await expect(page.locator('#component-select')).toHaveValue('worker');
});

test('handles pause/reset and stop/new-run races without stale snapshots', async ({ page }, testInfo) => {
  const model = fixture('reference-20-nodes'); await load(page, model);
  await page.locator('#run').click();
  await page.waitForFunction(() => (document.querySelector('progress') as HTMLProgressElement).value > 0 && document.querySelector('#run-state')?.getAttribute('data-state') === 'running');
  const pausedWithin = await page.evaluate(async () => {
    const start = performance.now(); (document.querySelector('#playback-action[data-action=pause]') as HTMLButtonElement).click();
    await new Promise<void>((resolve, reject) => {
      const poll = (): void => { if (document.querySelector('#run-state')?.getAttribute('data-state') === 'paused') resolve(); else if (performance.now() - start > 2000) reject(new Error('Pause did not acknowledge.')); else setTimeout(poll, 1); }; poll();
    }); return performance.now() - start;
  });
  expect(pausedWithin).toBeLessThanOrEqual(250);
  writeFileSync(testInfo.outputPath('pause-response.json'), JSON.stringify({ browser: testInfo.project.name, pauseMs: pausedWithin, limitMs: 250, fixture: 'reference-20-nodes', afterProgress: true }));
  await page.evaluate(() => { (document.querySelector('#playback-action[data-action=resume]') as HTMLButtonElement).click(); (document.querySelector('#reset') as HTMLButtonElement).click(); });
  await expect(page.locator('#run-state')).toHaveAttribute('data-state', 'ready');
  await expect(page.locator('#export-results')).toBeDisabled();
  await page.evaluate(() => { (document.querySelector('#run') as HTMLButtonElement).click(); (document.querySelector('#stop') as HTMLButtonElement).click(); (document.querySelector('#run') as HTMLButtonElement).click(); });
  await expect(page.locator('#export-results')).toBeEnabled();
  expect(await exportJson(page, 'Export results JSON')).toBe(canonicalJson(runSimulation(model)));
});

test('shows partial and unfinished work and rejects unsafe imports as plain data', async ({ page }) => {
  const model = fixture('async-fixed'); model.simulation.durationMs = 5; model.simulation.drainMs = 0; model.workloads[0]!.traffic = { kind: 'constant', rps: 1000 };
  await load(page, model); await page.locator('#run').click(); await expect(page.locator('#export-results')).toBeEnabled();
  await page.getByRole('button', { name: 'Expand Results' }).click();
  await expect(page.locator('.result-status')).toHaveText('Time limit reached with unfinished work');
  await clickMore(page, '#reset'); await expect(page.locator('#import-model')).toBeEnabled();
  await page.locator('#import-model').setInputFiles({ name: 'invalid.json', mimeType: 'application/json', buffer: Buffer.from('{"__proto__":{}}') });
  await expect(page.getByText('Import rejected.', { exact: false })).toBeVisible();
  const malicious = JSON.parse(readFileSync(new URL('../../fixtures/security/plain-text-labels.json', import.meta.url), 'utf8')) as Architecture;
  await load(page, malicious); await expect(page.locator('main img')).toHaveCount(0);
  await expect(page.getByRole('heading', { name: malicious.title, exact: true })).toBeVisible();
});

test('opens the inspector in a compact drawer at 900px and stays operable at 200 nodes', async ({ page }, testInfo) => {
  const model = fixture('http-fixed'); model.components = [model.components[0]]; model.flows = [{ id: 'http_flow', entryComponentId: 'api', steps: [] }];
  for (let i = 0; i < 199; i++) model.components.push({ id: `db_${i}`, kind: 'db', label: `DB ${i}`, config: { concurrency: 1, queueCapacity: 0, processing: { kind: 'fixed', valueMs: 1 } } });
  await load(page, model); await expect(page.locator('.graph-node')).toHaveCount(200);
  const elapsed = await page.evaluate(() => {
    const started = performance.now(); const select = document.querySelector('#component-select') as HTMLSelectElement; select.value = 'db_198'; select.dispatchEvent(new Event('change')); return performance.now() - started;
  }); expect(elapsed).toBeLessThanOrEqual(250);
  writeFileSync(testInfo.outputPath('graph-response.json'), JSON.stringify({ browser: testInfo.project.name, selectMs: elapsed, nodes: 200, limitMs: 250 }));
  await page.setViewportSize({ width: 900, height: 900 });
  await page.locator('.panel-launchers').getByRole('button', { name: 'Inspector', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Inspector', exact: true })).toBeVisible();
  await expect(page.locator('#component-select')).toHaveValue('db_198');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test('passes accessibility smoke checks and returns explicit cancelled results within the response budget', async ({ page }, testInfo) => {
  const audit = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  expect(audit.violations.map(violation => ({ id: violation.id, nodes: violation.nodes.map(node => node.target) }))).toEqual([]);
  await load(page, fixture('reference-20-nodes'));
  await page.locator('#run').click();
  await page.waitForFunction(() => (document.querySelector('progress') as HTMLProgressElement).value > 0 && document.querySelector('#run-state')?.getAttribute('data-state') === 'running');
  const stoppedWithin = await page.evaluate(async () => {
    const start = performance.now(); (document.querySelector('#stop') as HTMLButtonElement).click();
    await new Promise<void>((resolve, reject) => {
      const poll = (): void => { if (document.querySelector('#run-state')?.getAttribute('data-state') === 'cancelled') resolve(); else if (performance.now() - start > 2000) reject(new Error('Stop did not acknowledge.')); else setTimeout(poll, 1); }; poll();
    }); return performance.now() - start;
  });
  expect(stoppedWithin).toBeLessThanOrEqual(250);
  writeFileSync(testInfo.outputPath('stop-response.json'), JSON.stringify({ browser: testInfo.project.name, stopMs: stoppedWithin, limitMs: 250, fixture: 'reference-20-nodes', afterProgress: true, axeViolations: audit.violations.length }));
  const cancelled = JSON.parse(await exportJson(page, 'Export results JSON')) as { status: string; cutoffReason: string };
  expect(cancelled).toMatchObject({ status: 'cancelled', cutoffReason: 'cancelled' });
  await page.getByRole('button', { name: 'Expand Results' }).click();
  await expect(page.getByText('Partial results — cancelled: cancelled', { exact: true })).toBeVisible();
});

test('advanced options keep their model values and role-specific fields follow the language', async ({ page }) => {
  await page.goto('/');
  const model = fixture('async-fixed');
  await load(page, model);
  await studioSection(page, 'Configuration');
  const seed = page.locator('input[name="/simulation/seed"]');
  await expect(seed).toBeHidden();
  await page.getByText('Advanced settings', { exact: true }).click();
  await expect(seed).toHaveValue(String(model.simulation.seed));
  await expect(page.getByLabel('Chart recording interval (ms)', { exact: true })).toHaveValue(String(model.simulation.sampleIntervalMs));
  await componentPicker(page);
  await page.locator('#component-select').selectOption('worker');
  await inspectorSection(page);
  await expect(page.getByLabel('Max concurrent messages per instance')).toBeVisible();
  await page.selectOption('.language-picker', 'ko');
  await expect(page.getByLabel('인스턴스당 동시 처리할 최대 메시지 수')).toBeVisible();
  await expect(seed).toHaveAccessibleName('난수 초기값');
  await expect(page.locator('[data-card-id="worker"] .node-metric-label')).toHaveText('처리 중인 메시지');
});
