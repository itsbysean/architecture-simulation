import { componentPicker, inspectorSection } from '../helpers/studio';
import { toolbarMenu } from '../helpers/studio';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { expect, test } from '@playwright/test';
import { canonicalJson } from '@architecture-simulation/contract';
import { buildHtml } from '../../packages/builder/src/index';
import { runSimulation } from '../../packages/engine/src/index';
import { single } from '../helpers/visualization';

test.use({ reducedMotion: 'no-preference', viewport: { width: 1920, height: 1200 } });
test('offline lifecycle replay separates HTTP, copy and E2E failure and exposes static Inspector records', async ({ page, context }, info) => {
  const model = single('async-fixed');
  Object.assign(model.components.find(c => c.id === 'documents')!, { kind: 'external-service' });
  Object.assign(model.components.find(c => c.id === 'documents')!.config, { failureProbability: 1 }); model.flows[1]!.steps[0]!.kind = 'call';
  const html = buildHtml(canonicalJson(model)); const path = info.outputPath('state-review.html'); writeFileSync(path, html);
  const errors: string[] = []; const requests: string[] = [];
  page.on('pageerror', error => errors.push(error.message)); page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  page.on('request', request => { if (/^https?:/.test(request.url())) requests.push(request.url()); });
  await page.addInitScript(() => {
    const seen: string[] = []; (globalThis as typeof globalThis & { replayObserved: string[] }).replayObserved = seen;
    new MutationObserver(records => {
      for (const record of records) if (record.target instanceof Element) {
        const text = `${record.target.getAttribute('data-component-id')}:${record.target.getAttribute('data-observed')}`;
        if (seen.length < 200 && !seen.includes(text)) seen.push(text);
      }
    }).observe(document, { subtree: true, attributes: true, attributeFilter: ['data-observed'] });
  });
  await context.setOffline(true); await page.goto(pathToFileURL(path).href);
  await expect(page.locator('#run-state')).toHaveAttribute('data-state', 'ready');
  // Observe every individual lifecycle cue at 1×; fast playback may pass cues
  // between the bounded 100ms state notifications by design.
  await page.locator('#playback-speed').selectOption('1'); await page.locator('#run').click();
  await page.waitForFunction(() => ['api:→ REST arrival', 'api:✓ HTTP success', 'api:× Root E2E failure'].every(text => (globalThis as typeof globalThis & { replayObserved: string[] }).replayObserved.includes(text)));
  await expect(page.locator('#flow-replay')).toHaveAttribute('data-state', 'completed');
  await expect(page.locator('.replay-summary')).toHaveAttribute('data-basis', 'final');
  await expect(page.locator('.replay-summary [data-counter="httpSucceeded"] dd')).toHaveText('1');
  await expect(page.locator('.replay-summary [data-counter="httpFailed"] dd')).toHaveText('0');
  await expect(page.locator('.replay-summary [data-counter="httpUnfinished"] dd')).toHaveText('0');
  await expect(page.locator('.replay-summary [data-counter="e2eSucceeded"] dd')).toHaveText('0');
  await expect(page.locator('.replay-summary [data-counter="e2eFailed"] dd')).toHaveText('1');
  await expect(page.locator('.replay-summary [data-counter="e2eUnfinished"] dd')).toHaveText('0');
  await expect(page.locator('.replay-summary [data-counter="acceptedCopies"] dd')).toHaveText('1');
  await expect(page.locator('.replay-summary [data-counter="queuedCopies"] dd')).toHaveText('0');
  await expect(page.locator('.replay-summary [data-counter="inFlightCopies"] dd')).toHaveText('0');
  await expect(page.locator('.replay-summary [data-counter="completedCopies"] dd')).toHaveText('0');
  await expect(page.locator('.replay-summary [data-counter="failedCopies"] dd')).toHaveText('1');
  await componentPicker(page); await page.locator('#component-select').selectOption('events');
  await expect(page.locator('.replay-component')).toContainText('Broker copies: queued/reserved 0, in flight 0, completed 0, failed 1');
  await inspectorSection(page, 'Detailed counters and sampled events'); await page.locator('#replay-edge').selectOption('subscription:order_subscription');
  await expect(page.locator('.replay-edge-counts')).toContainText('entered 1, success 0, failure 1 (including 0 rejections)');
  await inspectorSection(page, 'Detailed counters and sampled events'); await page.getByText('Sampled request/message events', { exact: true }).click();
  await expect(page.locator('.replay-inspector table')).toContainText('✓ HTTP success'); await expect(page.locator('.replay-inspector table')).toContainText('× message copy failed'); await expect(page.locator('.replay-inspector table')).toContainText('× Root E2E failure');
  expect(await page.locator('.replay-inspector tbody tr').count()).toBeLessThanOrEqual(64);
  const download = page.waitForEvent('download'); await toolbarMenu(page, 'Export'); await page.getByRole('button', { name: 'Export results JSON', exact: true }).click();
  expect(readFileSync((await (await download).path())!, 'utf8')).toBe(canonicalJson(runSimulation(model)));
  if (info.project.name === 'chromium') {
    const directory = join('artifacts', process.env['ARCHITECTURE_SIMULATION_REVIEW_STAGE'] ?? 'm9-current', 'review', 'async-failure'); mkdirSync(directory, { recursive: true }); writeFileSync(join(directory, 'simulation.html'), html);
    await page.locator('.diagram-panel').screenshot({ path: join(directory, 'chromium.png') });
  }
  expect(requests).toEqual([]); expect(errors).toEqual([]);
});

test('reduced motion preserves overflow and actual unfinished counters without invented completion', async ({ page }) => {
  const model = single('async-fixed'); model.simulation.durationMs = 4; model.simulation.drainMs = 5;
  Object.assign(model.components.find(c => c.id === 'api')!.config, { processing: { kind: 'fixed', valueMs: 1 } });
  Object.assign(model.components.find(c => c.id === 'events')!.config, { capacity: 1, publishLatency: { kind: 'fixed', valueMs: 200 } });
  await page.goto('/'); await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.locator('#import-model').setInputFiles({ name: 'model.json', mimeType: 'application/json', buffer: Buffer.from(canonicalJson(model)) });
  await expect(page.locator('#run-state')).toHaveAttribute('data-state', 'ready'); await page.locator('#run').click();
  await expect(page.locator('.replay-summary')).toHaveAttribute('data-basis', 'final');
  await expect(page.locator('.replay-summary [data-counter="httpSucceeded"] dd')).toHaveText('0');
  await expect(page.locator('.replay-summary [data-counter="httpFailed"] dd')).toHaveText('2');
  await expect(page.locator('.replay-summary [data-counter="httpUnfinished"] dd')).toHaveText('1');
  await expect(page.locator('.replay-summary [data-counter="e2eSucceeded"] dd')).toHaveText('0');
  await expect(page.locator('.replay-summary [data-counter="e2eFailed"] dd')).toHaveText('2');
  await expect(page.locator('.replay-summary [data-counter="e2eUnfinished"] dd')).toHaveText('1');
  await expect(page.locator('.replay-summary [data-counter="acceptedCopies"] dd')).toHaveText('1');
  await expect(page.locator('.replay-summary [data-counter="queuedCopies"] dd')).toHaveText('1');
  await expect(page.locator('.replay-summary [data-counter="inFlightCopies"] dd')).toHaveText('0');
  await expect(page.locator('.replay-summary [data-counter="completedCopies"] dd')).toHaveText('0');
  await expect(page.locator('.replay-summary [data-counter="failedCopies"] dd')).toHaveText('0');
  await expect(page.locator('.replay-summary [data-counter="rejectedPublishes"] dd')).toHaveText('2');
  await inspectorSection(page, 'Detailed counters and sampled events'); await page.getByText('Sampled request/message events', { exact: true }).click(); await page.locator('#replay-root').selectOption('orders:2');
  await expect(page.locator('.replay-inspector table')).toContainText('× publish rejected: capacity');
  await page.locator('#replay-root').selectOption('orders:1');
  await expect(page.locator('.replay-root-coverage')).toContainText('No retained Root E2E terminal');
  await expect(page.locator('.replay-inspector table')).not.toContainText('Root E2E success');
  expect(await page.locator('.flow-particle:not([display="none"])').count()).toBe(0);
});
