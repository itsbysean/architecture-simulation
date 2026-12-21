import { componentPicker, inspectorSection } from '../helpers/studio';
import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { canonicalJson } from '@architecture-simulation/contract';
import type { Architecture } from '@architecture-simulation/contract';
import { runSimulation } from '../../packages/engine/src/index';
import { clickMore, studioSection, toolbarMenu } from '../helpers/studio';

async function expandPanels(page: import('@playwright/test').Page): Promise<void> {
  for (const name of ['Inspector', 'Results']) await page.getByRole('button', { name: 'Expand ' + name, exact: true }).click();
}

test.use({ viewport: { width: 1280, height: 720 }, reducedMotion: 'no-preference' });
test.beforeEach(async ({ page }) => { await page.goto('/'); await expect(page.locator('#run-state')).toHaveAttribute('data-state', 'ready'); });

test('keeps a viewport Studio at desktop sizes and all panels reachable through responsive modes', async ({ page }) => {
  await expandPanels(page);
  for (const [width, height] of [[1280, 720], [1440, 900], [1920, 1080], [1024, 768], [768, 1024], [390, 844], [320, 720]]) {
    await page.setViewportSize({ width: width!, height: height! });
    const expectedMode = width! >= 1200 ? 'desktop' : width! >= 900 ? 'compact' : 'narrow';
    await expect(page.locator('.studio-workspace')).toHaveAttribute('data-mode', expectedMode);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    if (expectedMode === 'desktop') {
      // Observer writes are batched outside delivery. Wait for actual geometry,
      // including desktop-to-desktop changes where the mode string is unchanged.
      await expect.poll(async () => { const canvas = (await page.locator('.diagram-panel').boundingBox())!; const results = (await page.locator('#studio-results').boundingBox())!; return results.y > canvas.y + canvas.height && (await page.locator('.diagram-scroll').boundingBox())!.height >= 359; }).toBe(true);
      const canvas = (await page.locator('.diagram-panel').boundingBox())!;
      const left = (await page.locator('#studio-sidebar').boundingBox())!;
      const right = (await page.locator('#studio-inspector').boundingBox())!;
      const results = (await page.locator('#studio-results').boundingBox())!;
      expect(left.x).toBeLessThan(canvas.x); expect(right.x).toBeGreaterThan(canvas.x + canvas.width);
      expect(results.x).toBe(canvas.x); expect(results.width).toBe(canvas.width); expect(results.y).toBeGreaterThan(canvas.y + canvas.height);
      expect(canvas.width).toBeGreaterThanOrEqual(560); expect((await page.locator('.diagram-scroll').boundingBox())!.height).toBeGreaterThanOrEqual(359);
      expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBe(height);
    } else {
      await studioSection(page, 'Configuration'); await expect(page.getByLabel('Traffic duration (ms)', { exact: true })).toBeVisible();
      if (expectedMode === 'narrow') await page.getByRole('button', { name: 'Close Simulation', exact: true }).click();
      await page.locator('.panel-launchers').getByRole('button', { name: 'Inspector', exact: true }).click();
      await expect(page.getByRole('dialog', { name: 'Inspector', exact: true })).toBeVisible(); await componentPicker(page); await expect(page.locator('#component-select')).toBeVisible();
      await page.keyboard.press('Escape'); await expect(page.getByRole('dialog')).toHaveCount(0);
    }
    await expect(page.locator('#run')).toBeVisible(); await toolbarMenu(page, 'More'); await expect(page.locator('#import-model')).toBeVisible();
    await page.locator('.toolbar-menu[open] > summary').click();
  }
});

test('resizes and collapses each panel by keyboard with a readable Canvas and preserved focus', async ({ page }) => {
  await expandPanels(page);
  for (const [name, direction, initial] of [['Simulation', 'ArrowRight', 208], ['Inspector', 'ArrowLeft', 280], ['Results', 'ArrowUp', 176]] as const) {
    const separator = page.getByRole('separator', { name: `Resize ${name}`, exact: true });
    await separator.focus(); await page.keyboard.press('Home');
    const minimum = Number(await separator.getAttribute('aria-valuemin')); expect(Number(await separator.getAttribute('aria-valuenow'))).toBe(minimum);
    await page.keyboard.press(`Shift+${direction}`);
    expect(Number(await separator.getAttribute('aria-valuenow'))).toBe(Math.min(minimum + 32, Number(await separator.getAttribute('aria-valuemax'))));
    await page.keyboard.press('End'); expect(Number(await separator.getAttribute('aria-valuenow'))).toBe(Number(await separator.getAttribute('aria-valuemax')));
    await separator.dblclick(); expect(Number(await separator.getAttribute('aria-valuenow'))).toBeLessThanOrEqual(initial);
    await separator.focus(); await page.keyboard.press('Enter');
    const expand = page.getByRole('button', { name: `Expand ${name}`, exact: true }); await expect(expand).toBeFocused();
    await expand.click(); await expect(page.getByRole('button', { name: `Collapse ${name}`, exact: true })).toBeVisible();
  }
  expect((await page.locator('.diagram-panel').boundingBox())!.width).toBeGreaterThanOrEqual(560);
  expect((await page.locator('.diagram-scroll').boundingBox())!.height).toBeGreaterThanOrEqual(359);
  await page.setViewportSize({ width: 1200, height: 900 });
  for (const name of ['Inspector', 'Simulation']) { await page.getByRole('separator', { name: `Resize ${name}`, exact: true }).focus(); await page.keyboard.press('End'); }
  expect((await page.locator('.diagram-scroll').boundingBox())!.width).toBeGreaterThanOrEqual(560);
  for (const [width, height] of [[1440, 500], [390, 844]]) {
    await page.setViewportSize({ width: width!, height: height! }); await expect(page.locator('.studio-workspace')).toHaveAttribute('data-flow', 'true');
    const results = page.getByRole('separator', { name: 'Resize Results', exact: true }); await results.focus(); await page.keyboard.press('End');
    await expect(results).toHaveAttribute('aria-valuenow', '360');
    expect((await page.locator('.diagram-scroll').boundingBox())!.height).toBeGreaterThanOrEqual(359);
  }
});

test('cleans pointer capture on cancel and supports repeat drags without document-wide drag handlers', async ({ page }) => {
  await expandPanels(page);
  for (const [name, dx, dy] of [['Simulation', 30, 0], ['Inspector', -20, 0], ['Results', 0, 15]] as const) {
    const handle = page.getByRole('separator', { name: `Resize ${name}`, exact: true });
    await handle.evaluate(node => node.addEventListener('pointerdown', event => { (globalThis as typeof globalThis & { resizePointer: number }).resizePointer = (event as PointerEvent).pointerId; }, { once: true }));
    const rect = (await handle.boundingBox())!; const start = Number(await handle.getAttribute('aria-valuenow'));
    await page.mouse.move(rect.x + rect.width / 2, rect.y + rect.height / 2); await page.mouse.down(); await page.mouse.move(rect.x + rect.width / 2 + dx, rect.y + rect.height / 2 + dy);
    await expect(page.locator('.studio-workspace')).toHaveAttribute('data-resizing', /.+/);
    expect(Number(await handle.getAttribute('aria-valuenow'))).not.toBe(start);
    const pointerId = await page.evaluate(() => (globalThis as typeof globalThis & { resizePointer: number }).resizePointer);
    await handle.dispatchEvent('pointercancel', { pointerId: pointerId + 100 }); await expect(page.locator('.studio-workspace')).toHaveAttribute('data-resizing', /.+/);
    await handle.dispatchEvent('pointercancel', { pointerId });
    await expect(page.locator('.studio-workspace')).not.toHaveAttribute('data-resizing');
    await page.mouse.up();
    const cancelled = await handle.getAttribute('aria-valuenow'); await page.mouse.move(1, 1); expect(await handle.getAttribute('aria-valuenow')).toBe(cancelled);
  }
});

test('navigation, collapse and Explorer retain draft form values, selection and validation guards', async ({ page }) => {
  await inspectorSection(page); const component = page.getByRole('form', { name: 'Component parameters', exact: true });
  const replicas = component.getByLabel('Instances', { exact: true }); await replicas.fill('3');
  const selected = await page.locator('#component-select').inputValue();
  await page.getByRole('button', { name: 'Collapse Inspector', exact: true }).click(); await page.getByRole('button', { name: 'Expand Inspector', exact: true }).click();
  await expect(replicas).toHaveValue('3'); await page.locator('.component-explorer button').last().click();
  await expect(page.locator('#component-select')).toHaveValue(selected); await expect(page.locator('#run')).toBeDisabled();
  await component.getByRole('button', { name: 'Discard changes', exact: true }).click();
  const last = page.locator('.component-explorer button').last(); const id = await last.getAttribute('data-explorer-id'); await last.click();
  await expect(last).toHaveAttribute('aria-pressed', 'true'); await expect(page.locator('#component-select')).toHaveValue(id!);
  await expect(page.locator(`.graph-node[data-component-id="${id}"]`)).toHaveAttribute('aria-pressed', 'true');
  await studioSection(page, 'Traffic & Workload'); const rate = page.getByRole('form', { name: 'Simulation parameters' }).getByLabel('Requests per second', { exact: true }); await rate.fill('42');
  await studioSection(page, 'Configuration'); await page.getByLabel('Traffic duration (ms)', { exact: true }).fill('2000');
  await studioSection(page, 'Overview'); await page.getByRole('button', { name: 'Collapse Simulation', exact: true }).click(); await page.getByRole('button', { name: 'Expand Simulation', exact: true }).click();
  await studioSection(page, 'Traffic & Workload'); await expect(rate).toHaveValue('42');
  await page.getByRole('form', { name: 'Simulation parameters' }).getByRole('button', { name: 'Apply changes', exact: true }).click();
  await expect(page.locator('#run')).toBeEnabled(); await expect(page.locator('.approval-badge')).toContainText('UNREVIEWED');
  await studioSection(page, 'Configuration'); await expect(page.getByLabel('Traffic duration (ms)', { exact: true })).toHaveValue('2000');
});

test('small-screen modal transitions retain dirty input and restore panes without losing controls', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 }); await expect(page.locator('.studio-workspace')).toHaveAttribute('data-mode', 'narrow'); await studioSection(page, 'Configuration');
  const duration = page.getByLabel('Traffic duration (ms)', { exact: true }); await duration.fill('2345'); await page.keyboard.press('Escape');
  await expect(page.locator('.panel-launchers').getByRole('button', { name: 'Simulation', exact: true })).toBeFocused();
  await studioSection(page, 'Configuration'); await expect(duration).toHaveValue('2345');
  await page.setViewportSize({ width: 1440, height: 900 }); await expect(page.locator('.studio-workspace')).toHaveAttribute('data-mode', 'desktop');
  await expect(page.getByRole('dialog')).toHaveCount(0); await expect(duration).toHaveValue('2345');
  await expect(page.getByRole('button', { name: 'Collapse Simulation', exact: true })).toBeFocused();
  await expect(page.locator('#run')).toBeDisabled();
  await page.getByRole('form', { name: 'Simulation parameters' }).getByRole('button', { name: 'Discard changes' }).click();
  await expect(page.locator('#run')).toBeEnabled();
});

test('panel interactions preserve a prepared playback, geometry and exact final results without another RUN', async ({ page }) => {
  const model = JSON.parse(readFileSync('docs/verification/host-approved/repository-v2.architecture.json', 'utf8')) as Architecture;
  await page.locator('#import-model').setInputFiles({ name: 'model.json', mimeType: 'application/json', buffer: Buffer.from(canonicalJson(model)) });
  await expect(page.locator('#run-state')).toHaveAttribute('data-state', 'ready');
  await page.evaluate(() => { const original = Worker.prototype.postMessage; (globalThis as typeof globalThis & { runs: number }).runs = 0; Worker.prototype.postMessage = function(...args) { if (args[0]?.type === 'RUN') (globalThis as typeof globalThis & { runs: number }).runs++; return Reflect.apply(original, this, args); }; });
  await page.locator('#run').click(); await expect(page.locator('#flow-replay')).toHaveAttribute('data-state', 'playing');
  const edges = await page.locator('.edge').evaluateAll(nodes => nodes.map(n => n.getAttribute('d')));
  await expandPanels(page);
  const count = await page.locator('.graph-node').count(); await page.getByRole('button', { name: 'Collapse Simulation', exact: true }).click();
  await page.getByRole('button', { name: 'Expand Simulation', exact: true }).click();
  await page.getByRole('separator', { name: 'Resize Inspector', exact: true }).focus(); await page.keyboard.press('ArrowLeft');
  await expect(page.locator('#flow-replay')).toHaveAttribute('data-state', 'playing');
  await page.locator('#playback-action[data-action=pause]').click();
  const pose = () => page.evaluate(() => ({ cursor: document.querySelector('#flow-replay')!.getAttribute('data-presentation-ms'), particles: [...document.querySelectorAll('.flow-particle')].map(n => n.getAttribute('transform')), nodes: [...document.querySelectorAll('.graph-node')].map(n => [n.getAttribute('data-observed'), n.getAttribute('data-processing')]) }));
  const paused = await pose();
  await page.getByRole('button', { name: 'Collapse Results', exact: true }).click(); await page.getByRole('button', { name: 'Expand Results', exact: true }).click();
  expect(await pose()).toEqual(paused); expect(await page.locator('.edge').evaluateAll(nodes => nodes.map(n => n.getAttribute('d')))).toEqual(edges);
  expect(await page.locator('.graph-node').count()).toBe(count); expect(await page.locator('.flow-particle').count()).toBeLessThanOrEqual(128);
  await page.locator('#playback-action[data-action=resume]').click(); await page.locator('#show-results').click();
  await toolbarMenu(page, 'Export'); const download = page.waitForEvent('download'); await page.getByRole('button', { name: 'Export results JSON', exact: true }).click();
  expect(readFileSync((await (await download).path())!, 'utf8')).toBe(canonicalJson(runSimulation(model)));
  expect(await page.evaluate(() => (globalThis as typeof globalThis & { runs: number }).runs)).toBe(1);
  await clickMore(page, '#reset-playback'); await page.locator('#playback-action[data-action=play]').click(); await page.locator('#show-results').click();
});

test('desktop and modal content retain names, focus indicators and accessibility semantics', async ({ page }) => {
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(page.locator('.studio-workspace')).toHaveAttribute('data-mode', width === 390 ? 'narrow' : 'desktop');
    if (width === 390) await studioSection(page, 'Overview');
    const audit = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
    expect(audit.violations.map(v => ({ id: v.id, nodes: v.nodes.map(n => n.target) }))).toEqual([]);
    if (width === 390) await page.keyboard.press('Escape');
  }
});

test('motion preferences label final only when final data exists, including after reset', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(page.locator('.playback-badge')).not.toContainText('final');
  await page.locator('#run').click(); await expect(page.locator('#flow-replay')).toHaveAttribute('data-state', 'completed');
  await expect(page.locator('.playback-badge')).toHaveText('Motion reduced · final');
  await clickMore(page, '#reset'); await expect(page.locator('.playback-badge')).not.toContainText('final');
  await expect(page.locator('.playback-badge')).toHaveAttribute('role', 'status');
});

test('display handoff failure remains visible while final Metrics and export remain usable', async ({ page }) => {
  const model = readFileSync('docs/verification/host-approved/repository-v2.architecture.json');
  await page.locator('#import-model').setInputFiles({ name: 'model.json', mimeType: 'application/json', buffer: model });
  await expect(page.locator('#run-state')).toHaveAttribute('data-state', 'ready');
  await page.evaluate(() => { const original = Worker.prototype.postMessage; Worker.prototype.postMessage = function(...args) { if (args[0]?.type !== 'VISUALIZATION_ACK') return Reflect.apply(original, this, args); }; });
  await page.locator('#run').click();
  await expect(page.locator('.playback-badge')).toHaveText('Replay unavailable; final Metrics available', { timeout: 8000 });
  await expect(page.locator('.playback-badge')).toBeVisible(); await expect(page.locator('#export-results')).toBeEnabled();
  await toolbarMenu(page, 'Export'); const download = page.waitForEvent('download'); await page.getByRole('button', { name: 'Export results JSON', exact: true }).click();
  const result = JSON.parse(readFileSync((await (await download).path())!, 'utf8')) as { http: { succeeded: number; failed: number; unfinished: number } };
  expect(result.http).toMatchObject({ succeeded: 180, failed: 19, unfinished: 0 });
});

test('long names and 200% text keep every navigation section reachable in a 200-component model', async ({ page }) => {
  const model = JSON.parse(readFileSync('fixtures/valid/http-fixed.json', 'utf8')) as Architecture;
  model.title = 'Long architecture title — '.repeat(4); model.components = [model.components[0]!];
  model.flows = [{ id: 'http_flow', entryComponentId: model.components[0]!.id, steps: [] }];
  for (let i = 0; i < 199; i++) model.components.push({ id: `wide_${i}`, kind: 'db', label: `Database ${i} — a deliberately long component name for the Explorer`, config: { concurrency: 1, queueCapacity: 0, processing: { kind: 'fixed', valueMs: 1 } } });
  await page.locator('#import-model').setInputFiles({ name: 'wide.json', mimeType: 'application/json', buffer: Buffer.from(canonicalJson(model)) });
  await expect(page.locator('.component-explorer button')).toHaveCount(200);
  await expect(page.locator('.model-fullname')).toHaveText(model.title);
  await page.evaluate(() => { document.documentElement.style.fontSize = '28px'; });
  await expect(page.locator('.studio-workspace')).toHaveAttribute('data-flow', 'true');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await studioSection(page, 'Configuration'); await expect(page.getByLabel('Traffic duration (ms)', { exact: true })).toBeVisible();
  await studioSection(page, 'Assumptions'); await expect(page.getByText('Sources and model limitations', { exact: true })).toBeVisible();
  await studioSection(page, 'Overview'); await page.locator('.component-explorer button').last().click();
  await expect(page.locator('#component-select')).toHaveValue('wide_99');
  await expect(page.locator('#run')).toBeVisible();
});
