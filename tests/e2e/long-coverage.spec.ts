import { inspectorSection } from '../helpers/studio';
import { toolbarMenu } from '../helpers/studio';
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { expect, test } from '@playwright/test';
import { canonicalJson } from '@architecture-simulation/contract';
import { buildHtml } from '../../packages/builder/src/index';
import { runSimulation } from '../../packages/engine/src/index';
import { fixture, visualize } from '../helpers/visualization';

test('long late-spike package keeps late rejection cues and exact final state offline', async ({ page, context }, info) => {
  const model = fixture('async-fixed'); model.simulation.durationMs = 30000; model.simulation.drainMs = 2000; model.simulation.sampleIntervalMs = 100;
  model.workloads[0]!.traffic = { kind: 'spike', baseRps: 80, peakRps: 2000, startMs: 27000, endMs: 29900 }; model.components.find(c => c.kind === 'queue')!.config.capacity = 8;
  const expected = visualize(model); const late = expected.data.events.find(e => e.timeUs > 27000000 && 'phase' in e && e.phase === 'rejected')!;
  const errors: string[] = [], requests: string[] = [];
  page.on('pageerror', error => errors.push(error.message)); page.on('request', request => { if (/^(https?|wss?):/.test(request.url())) requests.push(request.url()); });
  const file = info.outputPath('late-spike.html'); writeFileSync(file, buildHtml(canonicalJson(model))); await context.setOffline(true); await page.goto(pathToFileURL(file).href);
  await expect(page.locator('#run-state')).toHaveAttribute('data-state', 'ready'); await expect(page.locator('#playback-speed')).toHaveValue('1');
  await page.locator('#run').click(); await expect(page.locator('#flow-replay')).toHaveAttribute('data-state', 'playing'); await page.locator('#show-results').click();
  await expect(page.locator('.replay-summary')).toHaveAttribute('data-basis', 'final'); await expect(page.locator('.replay-copies [data-counter="rejectedPublishes"] dd')).toHaveText(String(expected.result.messages.rejectedPublishes));
  await inspectorSection(page, 'Detailed counters and sampled events'); await page.getByText('Sampled request/message events', { exact: true }).click(); await page.locator('#replay-root').selectOption(late.rootId);
  await expect(page.locator('.replay-inspector tbody')).toContainText(String(late.timeUs / 1000));
  const download = page.waitForEvent('download'); await toolbarMenu(page, 'Export'); await page.getByRole('button', { name: 'Export results JSON', exact: true }).click(); expect(readFileSync((await (await download).path())!, 'utf8')).toBe(canonicalJson(runSimulation(model)));
  expect(errors).toEqual([]); expect(requests).toEqual([]);
});

test('configured byte/event pressure uses aggregate-only fallback without invented particles', async ({ page, context }, info) => {
  const model = fixture('http-fixed'); model.simulation.durationMs = 5000; model.simulation.drainMs = 10000; model.workloads[0]!.traffic = { kind: 'constant', rps: 10 };
  // Existing fixed per-root cap: a real long flow has >64 observations. Each
  // retained root is explicitly gapped; timeline must not invent its route.
  const api = model.components.find(c => c.id === 'api')!; if (api.kind === 'http-service') { api.config.concurrency = 128; api.config.queueCapacity = 1000; }
  const logic = model.flows.find(f => f.entryComponentId === 'logic')!;
  logic.steps = Array.from({ length: 24 }, (_, index) => ({ id: `read_${index}`, kind: 'access', targetId: 'db' }));
  const expected = visualize(model); expect(expected.data.coverage.selectedRoots).toBeGreaterThan(0); expect(expected.data.coverage.roots.every(r => r.omittedEvents > 0)).toBe(true);
  const file = info.outputPath('fallback.html'); writeFileSync(file, buildHtml(canonicalJson(model))); await context.setOffline(true); await page.goto(pathToFileURL(file).href); await expect(page.locator('#run-state')).toHaveAttribute('data-state', 'ready'); await page.locator('#run').click();
  await expect(page.locator('#flow-replay')).toHaveAttribute('data-state', 'completed'); await expect(page.locator('.flow-particle')).toHaveCount(0); await expect(page.locator('.replay-summary')).toHaveAttribute('data-basis', 'final');
  await expect(page.locator('#playback-help')).toContainText('No sampled movement does not mean idle.');
  const download = page.waitForEvent('download'); await toolbarMenu(page, 'Export'); await page.getByRole('button', { name: 'Export results JSON', exact: true }).click(); expect(readFileSync((await (await download).path())!, 'utf8')).toBe(canonicalJson(expected.result));
});
