import { toolbarMenu, clickMore, setMotion } from '../helpers/studio';
import { buildSync } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { canonicalJson } from '@architecture-simulation/contract';
import type { Architecture } from '@architecture-simulation/contract';
import { runSimulation } from '../../packages/engine/src/index';
import { single } from '../helpers/visualization';
import type { startViewer } from '../../packages/viewer/src/app';

test.use({ reducedMotion: 'no-preference', viewport: { width: 1920, height: 1200 } });
async function load(page: Page, model = single('async-fixed')): Promise<Architecture> {
  await page.goto('/'); await expect(page.locator('#run-state')).toHaveAttribute('data-state', 'ready');
  await page.locator('#import-model').setInputFiles({ name: 'model.json', mimeType: 'application/json', buffer: Buffer.from(canonicalJson(model)) });
  await expect(page.locator('#run-state')).toHaveAttribute('data-state', 'ready'); return model;
}
async function pose(page: Page) {
  return page.evaluate(() => ({ p: document.getElementById('flow-replay')!.dataset['presentationMs'], particles: [...document.querySelectorAll('.flow-particle')].map(node => [node.getAttribute('display'), node.getAttribute('transform')]), nodes: [...document.querySelectorAll('.graph-node')].map(node => [node.getAttribute('data-observed'), node.getAttribute('data-processing'), node.getAttribute('data-blocked')]), asOf: document.querySelector('.replay-asof')!.textContent }));
}

test('prepared playback pauses, changes speed, shows final results and replays without another DES run', async ({ page }) => {
  const model = await load(page);
  // Observe a short finite replay at0.5x; default 1x remains covered separately.
  await page.getByLabel('Playback speed', { exact: true }).selectOption('0.5');
  await page.evaluate(() => {
    const original = Worker.prototype.postMessage; const sent: string[] = []; (globalThis as typeof globalThis & { playbackCommands: string[] }).playbackCommands = sent;
    Worker.prototype.postMessage = function(message: unknown, options?: Transferable[] | StructuredSerializeOptions) { if (sent.length < 100) sent.push((message as { type: string }).type); Reflect.apply(original, this, [message, options ?? []]); };
  });
  await expect(page.locator('#playback-action[data-action=play]')).toBeDisabled(); await expect(page.locator('#show-results')).toBeDisabled();
  await page.locator('#run').click(); await expect(page.locator('#flow-replay')).toHaveAttribute('data-state', 'playing');
  await page.waitForFunction(() => document.querySelectorAll('.flow-particle:not([display="none"])').length > 0);
  await page.locator('#playback-action[data-action=pause]').click(); await expect(page.locator('#flow-replay')).toHaveAttribute('data-state', 'paused');
  const frozen = await pose(page); await page.waitForTimeout(180); expect(await pose(page)).toEqual(frozen);
  await page.getByLabel('Playback speed', { exact: true }).selectOption('4'); expect(await pose(page)).toEqual(frozen);
  await page.getByLabel('Playback speed', { exact: true }).selectOption('0.5'); expect(await pose(page)).toEqual(frozen);
  await page.locator('#playback-action[data-action=resume]').click(); await expect(page.locator('#flow-replay')).toHaveAttribute('data-state', 'playing');
  await page.waitForFunction(p => Number(document.getElementById('flow-replay')!.dataset['presentationMs']) > Number(p), frozen.p);
  await page.getByLabel('Playback speed', { exact: true }).selectOption('2'); await page.locator('#show-results').click();
  await expect(page.locator('#flow-replay')).toHaveAttribute('data-state', 'completed'); await expect(page.locator('.flow-particle')).toHaveCount(0);
  await expect(page.locator('.replay-summary')).toHaveAttribute('data-basis', 'final'); await expect(page.locator('.replay-summary [data-counter="e2eSucceeded"] dd')).toHaveText('1');
  await expect(page.locator('.replay-summary [data-counter="e2eFailed"] dd')).toHaveText('0');
  await expect(page.locator('.replay-summary [data-counter="e2eUnfinished"] dd')).toHaveText('0');
  const finalPose = await pose(page);
  await clickMore(page, '#reset-playback'); await expect(page.locator('#flow-replay')).toHaveAttribute('data-state', 'ready');
  await expect(page.locator('#flow-replay')).toHaveAttribute('data-presentation-ms', '0'); await expect(page.locator('.flow-particle')).toHaveCount(0);
  expect(await page.locator('.graph-node[data-observed]:not([data-observed=""])').count()).toBe(0);
  await page.getByRole('button', { name: 'Play', exact: true }).click(); await expect(page.locator('#flow-replay')).toHaveAttribute('data-state', 'playing');
  await page.locator('#show-results').click(); expect(await pose(page)).toEqual(finalPose);
  await page.getByRole('button', { name: 'Replay', exact: true }).click(); await expect(page.locator('#flow-replay')).toHaveAttribute('data-state', 'playing'); await page.locator('#show-results').click();
  const sent = await page.evaluate(() => (globalThis as typeof globalThis & { playbackCommands: string[] }).playbackCommands); expect(sent.filter(type => type === 'RUN')).toHaveLength(1);
  const download = page.waitForEvent('download'); await toolbarMenu(page, 'Export'); await page.getByRole('button', { name: 'Export results JSON', exact: true }).click();
  expect(readFileSync((await (await download).path())!, 'utf8')).toBe(canonicalJson(runSimulation(model)));
  await clickMore(page, '#reset'); await expect(page.locator('#run-state')).toHaveAttribute('data-state', 'ready'); await expect(page.locator('#playback-action[data-action=play]')).toBeDisabled();
  await expect(page.locator('#export-results')).toBeDisabled();
});

test('OS reduced motion wins over system mode and motion-off changes keep final state without auto-restart', async ({ page }) => {
  await load(page); await page.emulateMedia({ reducedMotion: 'reduce' }); await page.locator('#run').click();
  await expect(page.locator('#flow-replay')).toHaveAttribute('data-state', 'completed'); await expect(page.locator('.flow-particle')).toHaveCount(0); const final = await pose(page);
  await clickMore(page, '#reset-playback'); await page.locator('#playback-action[data-action=play]').focus(); await page.keyboard.press('Enter'); await expect(page.locator('#flow-replay')).toHaveAttribute('data-state', 'completed'); expect(await pose(page)).toEqual(final);
  await page.emulateMedia({ reducedMotion: 'no-preference' }); await page.waitForTimeout(100); await expect(page.locator('#flow-replay')).toHaveAttribute('data-state', 'completed');
  await page.locator('#playback-action[data-action=play]').click(); await expect(page.locator('#flow-replay')).toHaveAttribute('data-state', 'playing');
  await setMotion(page, 'off'); await expect(page.locator('#flow-replay')).toHaveAttribute('data-state', 'completed'); await expect(page.locator('.flow-particle')).toHaveCount(0); expect(await pose(page)).toEqual(final);
  await setMotion(page, 'system'); await expect(page.locator('#flow-replay')).toHaveAttribute('data-state', 'completed');
  await page.locator('#playback-action[data-action=play]').click(); await expect(page.locator('#flow-replay')).toHaveAttribute('data-state', 'playing');
  await page.emulateMedia({ reducedMotion: 'reduce' }); await expect(page.locator('#flow-replay')).toHaveAttribute('data-state', 'completed'); await expect(page.locator('.flow-particle')).toHaveCount(0);
});

test('pause and resume during the bounded package handoff determine autoplay without recalculation', async ({ page }) => {
  const model = JSON.parse(readFileSync('docs/verification/host-approved/repository-v2.architecture.json', 'utf8')) as Architecture;
  await load(page, model);
  // The page clicks Pause when the handoff starts. A slow browser cannot finish the handoff before that click.
  await page.evaluate(() => {
    const state = document.getElementById('playback-state')!;
    new MutationObserver((_, observer) => {
      if (state.dataset['state'] !== 'preparing') return;
      observer.disconnect(); document.querySelector<HTMLButtonElement>('#playback-action[data-action=pause]')!.click();
    }).observe(state, { attributes: true, attributeFilter: ['data-state'] });
  });
  await page.locator('#run').click();
  await expect(page.locator('#playback-state')).toContainText('paused by user');
  await expect(page.locator('#flow-replay')).toHaveAttribute('data-state', 'paused');
  await expect(page.locator('#flow-replay')).toHaveAttribute('data-presentation-ms', '0'); await expect(page.locator('.flow-particle')).toHaveCount(0);
  await page.locator('#playback-action[data-action=resume]').click(); await expect(page.locator('#flow-replay')).toHaveAttribute('data-state', 'playing'); await page.locator('#show-results').click();
  await expect(page.locator('.replay-summary [data-counter="httpSucceeded"] dd')).toHaveText('180');
  await expect(page.locator('.replay-summary [data-counter="httpFailed"] dd')).toHaveText('19');
  await expect(page.locator('.replay-summary [data-counter="httpUnfinished"] dd')).toHaveText('0');
  await page.locator('#run').click(); await expect(page.locator('#playback-state')).toHaveAttribute('data-state', 'preparing');
  await page.evaluate(() => { (document.getElementById('playback-action') as HTMLButtonElement).click(); (document.getElementById('playback-action') as HTMLButtonElement).click(); });
  await expect(page.locator('#flow-replay')).toHaveAttribute('data-state', 'playing'); await page.locator('#show-results').click();
  await expect(page.locator('.replay-summary [data-counter="e2eSucceeded"] dd')).toHaveText('180');
  await expect(page.locator('.replay-summary [data-counter="e2eFailed"] dd')).toHaveText('19');
  await expect(page.locator('.replay-summary [data-counter="e2eUnfinished"] dd')).toHaveText('0');
});

test('visibility pauses the same clock and requires manual resume, with an explicit headless fallback', async ({ page, context }, info) => {
  await load(page); await page.getByLabel('Playback speed', { exact: true }).selectOption('0.5'); await page.locator('#run').click(); await expect(page.locator('#flow-replay')).toHaveAttribute('data-state', 'playing');
  const other = await context.newPage(); await other.goto('about:blank'); await other.bringToFront();
  const nativeHidden = await page.evaluate(() => document.visibilityState === 'hidden');
  if (!nativeHidden) await page.evaluate(() => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); document.dispatchEvent(new Event('visibilitychange')); });
  await expect(page.locator('#flow-replay')).toHaveAttribute('data-pause-reason', 'visibility'); const paused = await pose(page); await page.waitForTimeout(180); expect(await pose(page)).toEqual(paused);
  await other.close(); await page.bringToFront();
  if (!nativeHidden) await page.evaluate(() => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' }); document.dispatchEvent(new Event('visibilitychange')); });
  await expect(page.locator('#flow-replay')).toHaveAttribute('data-state', 'paused'); expect(await pose(page)).toEqual(paused);
  await page.locator('#playback-action[data-action=resume]').click(); await expect(page.locator('#flow-replay')).toHaveAttribute('data-state', 'playing'); await page.locator('#playback-action[data-action=pause]').click();
  await page.evaluate(() => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); document.dispatchEvent(new Event('visibilitychange')); Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' }); document.dispatchEvent(new Event('visibilitychange')); });
  await expect(page.locator('#flow-replay')).toHaveAttribute('data-pause-reason', 'user'); await expect(page.locator('#flow-replay')).toHaveAttribute('data-state', 'paused');
  writeFileSync(info.outputPath('visibility.json'), JSON.stringify({ browser: info.project.name, method: nativeHidden ? 'native-tab-switch plus synthetic user-pause case' : 'synthetic visibilityState + visibilitychange; native headless tab switch stayed visible', nativeHidden }, null, 2));
  await page.evaluate(() => { Reflect.deleteProperty(document, 'visibilityState'); document.dispatchEvent(new Event('visibilitychange')); });
});

test('keyboard controls retain names/focus and prepared paused replay passes accessibility smoke', async ({ page }) => {
  await load(page); await page.locator('#run').focus(); await page.keyboard.press('Enter'); await expect(page.locator('#flow-replay')).toHaveAttribute('data-state', 'playing');
  await page.locator('#playback-action[data-action=pause]').focus(); await page.keyboard.press('Space'); await expect(page.locator('#flow-replay')).toHaveAttribute('data-state', 'paused');
  await page.locator('#playback-action[data-action=resume]').focus(); expect(await page.locator('#playback-action[data-action=resume]').evaluate(node => getComputedStyle(node).outlineStyle)).not.toBe('none');
  await expect(page.getByRole('combobox', { name: 'Playback speed', exact: true })).toBeEnabled(); await toolbarMenu(page, 'More'); await expect(page.getByRole('combobox', { name: 'Motion', exact: true })).toBeEnabled(); await page.locator('.toolbar-menu[open] > summary').click();
  const audit = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  expect(audit.violations.map(v => ({ id: v.id, nodes: v.nodes.map(n => n.target) }))).toEqual([]);
  await page.locator('#playback-action[data-action=resume]').focus(); await page.keyboard.press('Enter'); await expect(page.locator('#flow-replay')).toHaveAttribute('data-state', 'playing');
  await page.locator('#show-results').focus(); await page.keyboard.press('Enter'); await expect(page.locator('#playback-action[data-action=play]')).toHaveAccessibleName('Replay');
});

const workerSource = buildSync({ entryPoints: ['packages/viewer/src/worker.ts'], bundle: true, write: false, format: 'iife', platform: 'browser', target: 'es2023' }).outputFiles[0]!.text;
const harness = buildSync({ stdin: { contents: "export { startViewer } from './packages/viewer/src/app';", resolveDir: process.cwd() }, bundle: true, write: false, format: 'iife', platform: 'browser', globalName: 'PlaybackHarness', target: 'es2023' }).outputFiles[0]!.text;
test('replacement and disposal release Viewer policy listeners, Worker URLs and particle callbacks', async ({ page }) => {
  await page.goto('/'); await page.addScriptTag({ content: harness });
  const result = await page.evaluate(async ({ model, source }) => {
    const api = (globalThis as typeof globalThis & { PlaybackHarness: { startViewer: typeof startViewer } }).PlaybackHarness;
    const OriginalObserver = ResizeObserver; const observers = new Set<ResizeObserver>();
    globalThis.ResizeObserver = class extends OriginalObserver {
      constructor(callback: ResizeObserverCallback) { super(callback); observers.add(this); }
      override disconnect(): void { observers.delete(this); super.disconnect(); }
    };
    const add = EventTarget.prototype.addEventListener; const remove = EventTarget.prototype.removeEventListener;
    const live = new Map<EventTarget, Set<EventListenerOrEventListenerObject | null>>();
    const relevant = (target: EventTarget, type: string): boolean => target === document && type === 'visibilitychange' || typeof MediaQueryList !== 'undefined' && target instanceof MediaQueryList && type === 'change';
    EventTarget.prototype.addEventListener = function(type, listener, options) { if (relevant(this, type)) { const set = live.get(this) ?? new Set(); set.add(listener); live.set(this, set); } add.call(this, type, listener, options); };
    EventTarget.prototype.removeEventListener = function(type, listener, options) { if (relevant(this, type)) { live.get(this)?.delete(listener); if (!live.get(this)?.size) live.delete(this); } remove.call(this, type, listener, options); };
    const created = URL.createObjectURL; const revoked = URL.revokeObjectURL; const urls = new Set<string>();
    URL.createObjectURL = function(blob) { const url = created.call(URL, blob); urls.add(url); return url; }; URL.revokeObjectURL = function(url) { urls.delete(url); revoked.call(URL, url); };
    let maximumListeners = 0;
    const wait = (root: HTMLElement, selector: string): Promise<void> => new Promise((resolve, reject) => { const start = performance.now(); const poll = (): void => { if (root.querySelector(selector)) resolve(); else if (performance.now() - start > 5000) reject(new Error(selector)); else setTimeout(poll, 10); }; poll(); });
    for (let i = 0; i < 3; i++) {
      const root = document.createElement('div'); root.id = 'disposable'; document.body.append(root); const viewer = api.startViewer(root, model, source);
      await wait(root, '#run-state[data-state="ready"]'); (root.querySelector('#run') as HTMLButtonElement).click(); await wait(root, '#flow-replay[data-state="playing"]');
      maximumListeners = Math.max(maximumListeners, [...live.values()].reduce((n, set) => n + set.size, 0));
      (root.querySelector('#reset-playback') as HTMLButtonElement).click(); (root.querySelector('#playback-action[data-action=play]') as HTMLButtonElement).click();
      viewer.dispose(); expectUnused();
      if (root.querySelector('#flow-replay')?.getAttribute('data-state') !== 'disposed' || root.querySelector('.graph-node[data-observed]:not([data-observed=""])')) throw new Error('Disposed presentation state remained.');
      const before = root.innerHTML;
      const node = root.querySelector('.graph-node')!; node.dispatchEvent(new MouseEvent('click', { bubbles: true })); node.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
      const select = root.querySelector('#component-select') as HTMLSelectElement; select.value = model.components.at(-1)!.id; select.dispatchEvent(new Event('change'));
      root.querySelector('#replay-edge')!.dispatchEvent(new Event('change')); root.querySelector('#replay-root')!.dispatchEvent(new Event('change'));
      if (root.innerHTML !== before || root.querySelector('.graph-node[tabindex="0"]')) throw new Error('Disposed DOM handlers remained active.');
      root.remove();
    }
    function expectUnused(): void { if (live.size || urls.size || observers.size || document.querySelectorAll('#disposable .flow-particle').length) throw new Error('Owned listener/URL/ResizeObserver leaked.'); }
    EventTarget.prototype.addEventListener = add; EventTarget.prototype.removeEventListener = remove; URL.createObjectURL = created; URL.revokeObjectURL = revoked; globalThis.ResizeObserver = OriginalObserver;
    return { listeners: live.size, urls: urls.size, maximumListeners };
  }, { model: single('async-fixed'), source: workerSource });
  expect(result).toEqual({ listeners: 0, urls: 0, maximumListeners: 2 });
});

test('playback details keep stable rows as digits change and selects reserve arrow space', async ({ page }) => {
  const model = JSON.parse(readFileSync('docs/verification/host-approved/repository-v2.architecture.json', 'utf8')) as Architecture;
  await load(page, model);
  const speed = page.locator('#playback-speed');
  await speed.selectOption('8');
  await page.getByText('Playback details', { exact: true }).click();
  await page.locator('#run').click();
  const panel = page.locator('.playback-details');
  if (!await panel.isVisible()) await page.getByText('Playback details', { exact: true }).click();
  await expect(panel.locator('.replay-summary')).toBeVisible();
  const layout = () => panel.locator('.live-metrics > div').evaluateAll(rows => rows.map(row => {
    const label = row.querySelector('dt')!.getBoundingClientRect();
    const value = row.querySelector('dd')!.getBoundingClientRect();
    return [label.left, label.top, value.right, value.height];
  }));
  const before = await layout();
  const elapsed = panel.locator('[data-counter=elapsed] dd');
  const first = parseFloat(await elapsed.innerText());
  await expect.poll(async () => parseFloat(await elapsed.innerText())).toBeGreaterThan(Math.max(first, 10));
  expect(await layout()).toEqual(before);
  await page.setViewportSize({width: 390, height: 844});
  expect(await panel.evaluate(node => node.scrollWidth <= node.clientWidth)).toBe(true);
  await expect(speed).toHaveCSS('padding-right', '36px');
  expect(await speed.evaluate(node => getComputedStyle(node).backgroundPosition)).toContain('12px');
  await page.emulateMedia({ forcedColors: 'active' });
  await expect(speed).not.toHaveCSS('appearance', 'none');
});
