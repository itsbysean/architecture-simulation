import { componentPicker } from '../helpers/studio';
import { toolbarMenu, clickMore, playbackDetails } from '../helpers/studio';
import { buildSync } from 'esbuild';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import type { Architecture } from '@architecture-simulation/contract';
import { canonicalJson, fileHash } from '@architecture-simulation/contract';
import { buildHtml } from '../../packages/builder/src/index';
import { runSimulation } from '../../packages/engine/src/index';
import type { GraphView } from '../../packages/viewer/src/graph';
import type { startViewer } from '../../packages/viewer/src/app';
import { single, visualize } from '../helpers/visualization';
import { burstPackage } from '../helpers/particles';

test.use({ reducedMotion: 'no-preference', viewport: { width: 1920, height: 1200 } });
interface Probe { samples: Record<string, { edge: string; root: string; direction: string; positions: string[] }>; maxPooled: number; maxActive: number }
async function observeParticles(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const probe: Probe = { samples: {}, maxPooled: 0, maxActive: 0 }; (globalThis as typeof globalThis & { particleProbe: Probe }).particleProbe = probe;
    new MutationObserver(() => {
      const all = [...document.querySelectorAll<SVGPathElement>('.flow-particle')];
      const active = all.filter(node => node.getAttribute('display') !== 'none' && getComputedStyle(node).visibility !== 'hidden');
      probe.maxPooled = Math.max(probe.maxPooled, all.length); probe.maxActive = Math.max(probe.maxActive, active.length);
      for (const node of active) {
        const key = node.getAttribute('data-event-ordinal')!; const position = node.getAttribute('transform')!;
        if (!probe.samples[key] && Object.keys(probe.samples).length < 200) probe.samples[key] = { edge: node.getAttribute('data-edge-id')!, root: node.getAttribute('data-root-id')!, direction: node.getAttribute('data-direction')!, positions: [] };
        const sample = probe.samples[key]; if (sample && !sample.positions.includes(position) && sample.positions.length < 3) sample.positions.push(position);
      }
    }).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['transform', 'display'] });
  });
}
const approved = (name: string): Architecture => JSON.parse(readFileSync(`docs/verification/host-approved/${name}.architecture.json`, 'utf8')) as Architecture;
const neededEdges = (name: string): string[] => name === 'prompt-v1' ? ['step:http_flow:invoke_processor', 'step:processor_flow:access_database'] : ['step:order_handler:publish_order', 'subscription:order_subscription', 'step:notification_handler:send_mail'];

for (const name of ['prompt-v1', 'repository-v1', 'repository-v2']) test(`standalone ${name} moves actual edge particles offline and preserves Metrics/Inspector`, async ({ page, context }, testInfo) => {
  const text = readFileSync(`docs/verification/host-approved/${name}.architecture.json`, 'utf8'); const model = approved(name);
  const html = buildHtml(text); const path = testInfo.outputPath('simulation.html'); writeFileSync(path, html);
  const errors: string[] = []; const external: string[] = [];
  page.on('pageerror', error => errors.push(error.message)); page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  page.on('request', request => { if (/^(https?|wss?):/.test(request.url())) external.push(request.url()); }); page.on('websocket', socket => external.push(socket.url()));
  // A particle moves for 120 ms. A slow headless renderer can paint less often than that.
  // The test controls the page clock so that replay frames do not depend on the machine.
  await page.clock.install({ time: 0 });
  await observeParticles(page); await context.setOffline(true); await page.goto(pathToFileURL(path).href);
  await expect(page.locator('#run-state')).toHaveAttribute('data-state', 'ready');
  await page.clock.pauseAt(60_000); await page.locator('#run').click();
  await expect(page.locator('#export-results')).toBeEnabled();
  const moved = (): Promise<boolean> => page.evaluate(edges => {
    const samples = Object.values((globalThis as typeof globalThis & { particleProbe: Probe }).particleProbe.samples);
    return edges.every(edge => samples.some(sample => sample.edge === edge && sample.positions.length >= 2));
  }, neededEdges(name));
  // 600 steps of 32 ms give about 19 s of replay time.
  for (let step = 0; step < 600 && !await moved(); step++) await page.clock.runFor(32);
  expect(await moved()).toBe(true);
  const probe = await page.evaluate(() => (globalThis as typeof globalThis & { particleProbe: Probe }).particleProbe);
  expect(probe.maxPooled).toBeLessThanOrEqual(128); expect(probe.maxActive).toBeLessThanOrEqual(128); expect(probe.maxActive).toBeGreaterThan(0);
  await page.clock.resume();
  await playbackDetails(page); await page.getByText('How to read playback', { exact: true }).click();
  await expect(page.getByText('Movement is stretched for display, not latency.', { exact: false })).toBeVisible();
  const download = page.waitForEvent('download'); await toolbarMenu(page, 'Export'); await page.getByRole('button', { name: 'Export results JSON', exact: true }).click();
  const result = readFileSync((await (await download).path())!, 'utf8'); expect(result).toBe(canonicalJson(runSimulation(model)));
  const selected = model.components.at(-1)!; await componentPicker(page); await page.locator('#component-select').selectOption(selected.id); await expect(page.locator('.inspector-panel h3').first()).toContainText(selected.label);
  if (testInfo.project.name === 'chromium') {
    const directory = join('artifacts', process.env['ARCHITECTURE_SIMULATION_REVIEW_STAGE'] ?? 'm9-current', 'review', name); mkdirSync(directory, { recursive: true }); writeFileSync(join(directory, 'simulation.html'), html);
    await page.locator('.diagram-panel').screenshot({ path: join(directory, 'chromium.png'), animations: 'allow' });
    writeFileSync(join(directory, 'browser.json'), JSON.stringify({ browser: testInfo.project.name, version: context.browser()!.version(), modelHash: model.review.approvedModelHash, htmlSha256: fileHash(html), resultSha256: fileHash(result), offline: true, probe }, null, 2) + '\n');
  }
  await clickMore(page, '#stop'); await expect(page.locator('#flow-replay')).toHaveAttribute('data-state', 'stopped');
  expect(await page.locator('.flow-particle:not([display="none"])').count()).toBe(0);
  await clickMore(page, '#reset'); await expect(page.locator('.flow-particle')).toHaveCount(0);
  expect(external).toEqual([]); expect(errors).toEqual([]);
});

test('new run and model replacement clear old particles; reduced motion keeps final Metrics', async ({ page }) => {
  await page.goto('/'); const model = single();
  const load = async (): Promise<void> => { await page.locator('#import-model').setInputFiles({ name: 'model.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(model)) }); await expect(page.locator('#run-state')).toHaveAttribute('data-state', 'ready'); };
  await load();
  for (let index = 0; index < 3; index++) {
    await page.locator('#run').click(); await expect(page.locator('#flow-replay')).toHaveAttribute('data-state', 'playing');
    await page.waitForFunction(() => document.querySelectorAll('.flow-particle:not([display="none"])').length > 0);
    const oldRemoved = await page.evaluate(() => {
      const old = [...document.querySelectorAll('.flow-particle')]; (document.getElementById('run') as HTMLButtonElement).click();
      return old.every(node => !node.isConnected) && document.querySelectorAll('.flow-particle').length === 0;
    }); expect(oldRemoved).toBe(true);
    await expect(page.locator('#flow-replay')).toHaveAttribute('data-state', 'playing'); await clickMore(page, '#reset'); await expect(page.locator('.flow-particle')).toHaveCount(0);
  }
  await page.locator('#run').click(); await expect(page.locator('#flow-replay')).toHaveAttribute('data-state', 'playing');
  await toolbarMenu(page, 'More'); await page.getByRole('button', { name: 'Restore Original Model', exact: true }).click(); await expect(page.locator('.flow-particle')).toHaveCount(0);
  await load(); await page.emulateMedia({ reducedMotion: 'reduce' }); await page.locator('#run').click();
  await playbackDetails(page); await expect(page.getByText('Motion reduced. Final metrics remain available.', { exact: true })).toBeVisible(); await expect(page.locator('.flow-particle')).toHaveCount(0);
  await expect(page.locator('#export-results')).toBeEnabled();
});

const workerSource = buildSync({ entryPoints: ['packages/viewer/src/worker.ts'], bundle: true, write: false, format: 'iife', platform: 'browser', target: 'es2023' }).outputFiles[0]!.text;
const harness = buildSync({ stdin: { contents: "export { GraphView } from './packages/viewer/src/graph'; export { startViewer } from './packages/viewer/src/app';", resolveDir: process.cwd() }, bundle: true, write: false, format: 'iife', platform: 'browser', globalName: 'ParticleHarness', target: 'es2023' }).outputFiles[0]!.text;
type Harness = { GraphView: typeof GraphView; startViewer: typeof startViewer };
test('native SVG pool reaches 128 without exceeding it and cleans up detached/disposed viewers', async ({ page }) => {
  await page.goto('/'); await page.addScriptTag({ content: harness }); const model = single(); const data = burstPackage(visualize(model).data, 128, 32);
  const result = await page.evaluate(async ({ model, data, source }) => {
    const api = (globalThis as typeof globalThis & { ParticleHarness: Harness }).ParticleHarness;
    const graph = new api.GraphView(model, () => {}); document.body.append(graph.node); graph.particles.load(data);
    await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
    const active = graph.particles.status.active; const pooled = graph.particles.status.pooled;
    graph.node.remove(); await new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
    const detached = graph.particles.status; graph.dispose();
    const root = document.createElement('div'); root.id = 'disposable'; document.body.append(root); const viewer = api.startViewer(root, model, source);
    await new Promise<void>((resolve, reject) => {
      const deadline = setTimeout(() => { clearInterval(timer); reject(new Error('Worker did not start.')); }, 3000);
      const timer = setInterval(() => { if (root.querySelector('#run-state')?.getAttribute('data-state') === 'ready') { clearInterval(timer); clearTimeout(deadline); resolve(); } }, 10);
    });
    (root.querySelector('#run') as HTMLButtonElement).click();
    await new Promise<void>((resolve, reject) => {
      const deadline = setTimeout(() => { clearInterval(timer); reject(new Error('Replay did not start.')); }, 3000);
      const timer = setInterval(() => { if (root.querySelectorAll('.flow-particle:not([display="none"])').length > 0) { clearInterval(timer); clearTimeout(deadline); resolve(); } }, 10);
    }); viewer.dispose();
    const disposedPaths = root.querySelectorAll('.flow-particle').length; root.remove();
    return { active, pooled, detachedActive: detached.active, detachedPooled: detached.pooled, disposedPaths };
  }, { model, data, source: workerSource });
  expect(result).toEqual({ active: 128, pooled: 128, detachedActive: 0, detachedPooled: 0, disposedPaths: 0 });
});
