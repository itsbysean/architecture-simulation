# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: playback.spec.ts >> prepared playback pauses, changes speed, shows final results and replays without another DES run
- Location: tests/e2e/playback.spec.ts:23:1

# Error details

```
Error: expect(locator).toHaveAttribute(expected) failed

Locator:  locator('#flow-replay')
Expected: "playing"
Received: "completed"
Timeout:  5000ms

Call log:
  - Expect "toHaveAttribute" locator('#flow-replay') with timeout 5000ms
  - waiting for locator('#flow-replay')
    12 × locator resolved to <p data-speed="4" data-active="0" data-pooled="1" id="flow-replay" class="flow-note" data-pause-reason="" data-omitted-cues="0" data-state="completed" data-virtual-us="18000" data-duration-ms="2417" data-presentation-ms="2417" data-completion-reason="timeline">Edge replay completed · virtual 18.0 ms · 0 activ…</p>
       - unexpected value "completed"

```

```yaml
- main:
  - link "Skip to Architecture":
    - /url: "#diagram-title"
  - group "Simulation toolbar":
    - heading "◇ pSim" [level=1]
    - heading "Assumed HTTP 3ms and asynchronous E2E 17ms" [level=2]
    - text: v1 ○ Draft · UNREVIEWED
    - button "Run"
    - button "Replay"
    - text: Speed
    - combobox "Playback speed":
      - option "0.5×"
      - option "1×"
      - option "2×"
      - option "4×" [selected]
      - option "8×"
    - button "Show results" [disabled]
    - group: Export
    - group: More
    - status: Model imported. Review its approval status and assumptions before running.
  - region "Simulation":
    - heading "Simulation" [level=2]
    - button "Collapse Simulation" [expanded]: ‹
    - region "Simulation content":
      - navigation "Simulation":
        - button "Overview"
        - button "Traffic & Workload"
        - button "Configuration"
        - button "Assumptions"
      - heading "Components" [level=3]
      - list:
        - listitem:
          - button "HTTP Service (HTTP Service)" [pressed]: HTTP Service
        - listitem:
          - button "NoSQL (NoSQL)": NoSQL
        - listitem:
          - button "Queue (Queue)": Queue
        - listitem:
          - button "Message Consumer (Message Consumer)": Message Consumer
      - heading "Model" [level=3]
      - paragraph: Model v1 · Seed 42 · Duration 2 ms
      - group: Model details
  - separator "Resize Simulation"
  - region "Architecture":
    - heading "Architecture" [level=2]
    - status: Completed
    - progressbar "Simulation progress"
    - button "Fit to view": Fit
    - button "Zoom out": −
    - status "Canvas zoom": 100%
    - button "Zoom in": +
    - button "Actual size 100%": 100%
    - status: Playback completed
    - text: Virtual 18.000 / 18.000 ms Final state 18.000 ms
    - group: Canvas tools
    - group: Playback details
    - group "Architecture":
      - group "Architecture components; Tab selects a node, Enter or Space inspects it":
        - 'button "events → worker: delivery"'
        - 'button "worker → documents: access"'
        - 'button "api → events: publish ack"'
        - 'button "REST API: HTTP Service (HTTP Service)" [pressed]': REST API
        - text: Occupied slots0 / 8○ IdleLocal 0 · Blocked 0 · Waiting…
        - 'button "NoSQL: NoSQL (NoSQL)"': NoSQL
        - text: Occupied slots0 / 4○ IdleLocal 0 · Blocked 0 · Waiting…
        - 'button "Queue: Queue (Queue)"': Queue
        - text: Backlog0 / 100○ IdleIn flight 0
        - 'button "Consumer: Message Consumer (Message Consumer)"': Consumer
        - text: Occupied slots0 / 4○ Idle2 replicas · Local 0 · Blocke…
  - region "Results":
    - heading "Results" [level=2]
    - group "Completion boundary":
      - text: Completion boundary
      - radio "HTTP" [checked]
      - text: HTTP
      - radio "Root E2E"
      - text: Root E2E
    - group: Overview
    - button "Export results"
    - text: Final calculation
    - button "Collapse Results" [expanded]: ⌄
    - region "Results content":
      - paragraph: All modeled roots completed
      - term: Offered
      - definition: "1"
      - term: Succeeded
      - definition: "1"
      - term: Failed
      - definition: "0"
      - term: Unfinished
      - definition: "0"
      - term: Failure rate
      - definition: 0%
      - term: Success p95
      - definition: 3 ms
      - term: Success p50
      - definition: 3 ms
      - term: Arrival-interval throughput
      - definition: 0/s
      - group: Latency and throughput details
      - group: Failed latency samples
      - paragraph: HTTP ends at response or failure, including publish acknowledgement.
      - group: Run details
  - separator "Resize Results"
  - region "Inspector":
    - heading "Inspector" [level=2]
    - button "Collapse Inspector" [expanded]: ›
    - region "Inspector content":
      - complementary:
        - group: Select component
        - heading "HTTP Service — HTTP Service" [level=3]
        - paragraph: ○ Idle
        - paragraph: Final state · 18.000 ms · ordinal 22
        - text: Occupied slots
        - strong: 0 / 8
        - meter "Occupied slots fill; held slots are not CPU utilization"
        - text: 0% of configured capacity
        - term: Local processing
        - definition: "0"
        - term: Downstream-blocked
        - definition: "0"
        - term: Waiting
        - definition: "0"
        - term: Succeeded so far
        - definition: "1"
        - term: Failed so far
        - definition: "0"
        - term: Rejected so far
        - definition: "0"
        - 'figure "Full calculated run · Solid: Held slots; Dashed: Component waiting. Later points are future to the replay cursor."':
          - img "Held slots and waiting over virtual time": 01Count0 ms18 ms
          - text: "Full calculated run · Solid: Held slots; Dashed: Component waiting. Later points are future to the replay cursor."
          - group: Chart sample values
        - paragraph: Current counts use saved frames. Whole-run histories and final integrated metrics are separate.
        - group: Configuration
        - group: Detailed counters and sampled events
        - group: Sources and assumptions
  - separator "Resize Inspector"
```

# Test source

```ts
  1   | import { toolbarMenu, clickMore, setMotion } from '../helpers/studio';
  2   | import { buildSync } from 'esbuild';
  3   | import { readFileSync, writeFileSync } from 'node:fs';
  4   | import { expect, test } from '@playwright/test';
  5   | import type { Page } from '@playwright/test';
  6   | import AxeBuilder from '@axe-core/playwright';
  7   | import { canonicalJson } from '@psim/contract';
  8   | import type { Architecture } from '@psim/contract';
  9   | import { runSimulation } from '../../packages/engine/src/index';
  10  | import { single } from '../helpers/visualization';
  11  | import type { startViewer } from '../../packages/viewer/src/app';
  12  | 
  13  | test.use({ reducedMotion: 'no-preference', viewport: { width: 1920, height: 1200 } });
  14  | async function load(page: Page, model = single('async-fixed')): Promise<Architecture> {
  15  |   await page.goto('/'); await expect(page.locator('#run-state')).toHaveAttribute('data-state', 'ready');
  16  |   await page.locator('#import-model').setInputFiles({ name: 'model.json', mimeType: 'application/json', buffer: Buffer.from(canonicalJson(model)) });
  17  |   await expect(page.locator('#run-state')).toHaveAttribute('data-state', 'ready'); return model;
  18  | }
  19  | async function pose(page: Page) {
  20  |   return page.evaluate(() => ({ p: document.getElementById('flow-replay')!.dataset['presentationMs'], particles: [...document.querySelectorAll('.flow-particle')].map(node => [node.getAttribute('display'), node.getAttribute('transform')]), nodes: [...document.querySelectorAll('.graph-node')].map(node => [node.getAttribute('data-observed'), node.getAttribute('data-processing'), node.getAttribute('data-blocked')]), asOf: document.querySelector('.replay-asof')!.textContent }));
  21  | }
  22  | 
  23  | test('prepared playback pauses, changes speed, shows final results and replays without another DES run', async ({ page }) => {
  24  |   const model = await load(page);
  25  |   await page.evaluate(() => {
  26  |     const original = Worker.prototype.postMessage; const sent: string[] = []; (globalThis as typeof globalThis & { playbackCommands: string[] }).playbackCommands = sent;
  27  |     Worker.prototype.postMessage = function(message: unknown, options?: Transferable[] | StructuredSerializeOptions) { if (sent.length < 100) sent.push((message as { type: string }).type); Reflect.apply(original, this, [message, options ?? []]); };
  28  |   });
  29  |   await expect(page.locator('#playback-action[data-action=play]')).toBeDisabled(); await expect(page.locator('#show-results')).toBeDisabled();
  30  |   await page.locator('#run').click(); await expect(page.locator('#flow-replay')).toHaveAttribute('data-state', 'playing');
  31  |   await page.waitForFunction(() => document.querySelectorAll('.flow-particle:not([display="none"])').length > 0);
  32  |   await page.locator('#playback-action[data-action=pause]').click(); await expect(page.locator('#flow-replay')).toHaveAttribute('data-state', 'paused');
  33  |   const frozen = await pose(page); await page.waitForTimeout(180); expect(await pose(page)).toEqual(frozen);
  34  |   await page.getByLabel('Playback speed', { exact: true }).selectOption('4'); expect(await pose(page)).toEqual(frozen);
> 35  |   await page.locator('#playback-action[data-action=resume]').click(); await expect(page.locator('#flow-replay')).toHaveAttribute('data-state', 'playing');
      |                                                                                                                  ^ Error: expect(locator).toHaveAttribute(expected) failed
  36  |   await page.waitForFunction(p => Number(document.getElementById('flow-replay')!.dataset['presentationMs']) > Number(p), frozen.p);
  37  |   await page.getByLabel('Playback speed', { exact: true }).selectOption('2'); await page.locator('#show-results').click();
  38  |   await expect(page.locator('#flow-replay')).toHaveAttribute('data-state', 'completed'); await expect(page.locator('.flow-particle')).toHaveCount(0);
  39  |   await expect(page.locator('.replay-summary')).toHaveAttribute('data-basis', 'final'); await expect(page.locator('.replay-roots')).toContainText('Root E2E: success 1, failure 0, unfinished 0');
  40  |   const finalPose = await pose(page);
  41  |   await clickMore(page, '#reset-playback'); await expect(page.locator('#flow-replay')).toHaveAttribute('data-state', 'ready');
  42  |   await expect(page.locator('#flow-replay')).toHaveAttribute('data-presentation-ms', '0'); await expect(page.locator('.flow-particle')).toHaveCount(0);
  43  |   expect(await page.locator('.graph-node[data-observed]:not([data-observed=""])').count()).toBe(0);
  44  |   await page.getByRole('button', { name: 'Play', exact: true }).click(); await expect(page.locator('#flow-replay')).toHaveAttribute('data-state', 'playing');
  45  |   await page.locator('#show-results').click(); expect(await pose(page)).toEqual(finalPose);
  46  |   await page.getByRole('button', { name: 'Replay', exact: true }).click(); await expect(page.locator('#flow-replay')).toHaveAttribute('data-state', 'playing'); await page.locator('#show-results').click();
  47  |   const sent = await page.evaluate(() => (globalThis as typeof globalThis & { playbackCommands: string[] }).playbackCommands); expect(sent.filter(type => type === 'RUN')).toHaveLength(1);
  48  |   const download = page.waitForEvent('download'); await toolbarMenu(page, 'Export'); await page.getByRole('button', { name: 'Export results JSON', exact: true }).click();
  49  |   expect(readFileSync((await (await download).path())!, 'utf8')).toBe(canonicalJson(runSimulation(model)));
  50  |   await clickMore(page, '#reset'); await expect(page.locator('#run-state')).toHaveAttribute('data-state', 'ready'); await expect(page.locator('#playback-action[data-action=play]')).toBeDisabled();
  51  |   await expect(page.locator('#export-results')).toBeDisabled();
  52  | });
  53  | 
  54  | test('OS reduced motion wins over system mode and motion-off changes keep final state without auto-restart', async ({ page }) => {
  55  |   await load(page); await page.emulateMedia({ reducedMotion: 'reduce' }); await page.locator('#run').click();
  56  |   await expect(page.locator('#flow-replay')).toHaveAttribute('data-state', 'completed'); await expect(page.locator('.flow-particle')).toHaveCount(0); const final = await pose(page);
  57  |   await clickMore(page, '#reset-playback'); await page.locator('#playback-action[data-action=play]').focus(); await page.keyboard.press('Enter'); await expect(page.locator('#flow-replay')).toHaveAttribute('data-state', 'completed'); expect(await pose(page)).toEqual(final);
  58  |   await page.emulateMedia({ reducedMotion: 'no-preference' }); await page.waitForTimeout(100); await expect(page.locator('#flow-replay')).toHaveAttribute('data-state', 'completed');
  59  |   await page.locator('#playback-action[data-action=play]').click(); await expect(page.locator('#flow-replay')).toHaveAttribute('data-state', 'playing');
  60  |   await setMotion(page, 'off'); await expect(page.locator('#flow-replay')).toHaveAttribute('data-state', 'completed'); await expect(page.locator('.flow-particle')).toHaveCount(0); expect(await pose(page)).toEqual(final);
  61  |   await setMotion(page, 'system'); await expect(page.locator('#flow-replay')).toHaveAttribute('data-state', 'completed');
  62  |   await page.locator('#playback-action[data-action=play]').click(); await expect(page.locator('#flow-replay')).toHaveAttribute('data-state', 'playing');
  63  |   await page.emulateMedia({ reducedMotion: 'reduce' }); await expect(page.locator('#flow-replay')).toHaveAttribute('data-state', 'completed'); await expect(page.locator('.flow-particle')).toHaveCount(0);
  64  | });
  65  | 
  66  | test('pause and resume during the bounded package handoff determine autoplay without recalculation', async ({ page }) => {
  67  |   const model = JSON.parse(readFileSync('docs/verification/host-approved/repository-v2.architecture.json', 'utf8')) as Architecture;
  68  |   await load(page, model); await page.locator('#run').click();
  69  |   await expect(page.locator('#playback-state')).toHaveAttribute('data-state', 'preparing');
  70  |   await page.locator('#playback-action[data-action=pause]').click(); await expect(page.locator('#playback-state')).toContainText('paused by user');
  71  |   await expect(page.locator('#flow-replay')).toHaveAttribute('data-state', 'paused');
  72  |   await expect(page.locator('#flow-replay')).toHaveAttribute('data-presentation-ms', '0'); await expect(page.locator('.flow-particle')).toHaveCount(0);
  73  |   await page.locator('#playback-action[data-action=resume]').click(); await expect(page.locator('#flow-replay')).toHaveAttribute('data-state', 'playing'); await page.locator('#show-results').click();
  74  |   await expect(page.locator('.replay-roots')).toContainText('HTTP: success 180, failure 19, unfinished 0');
  75  |   await page.locator('#run').click(); await expect(page.locator('#playback-state')).toHaveAttribute('data-state', 'preparing');
  76  |   await page.evaluate(() => { (document.getElementById('playback-action') as HTMLButtonElement).click(); (document.getElementById('playback-action') as HTMLButtonElement).click(); });
  77  |   await expect(page.locator('#flow-replay')).toHaveAttribute('data-state', 'playing'); await page.locator('#show-results').click();
  78  |   await expect(page.locator('.replay-roots')).toContainText('Root E2E: success 180, failure 19, unfinished 0');
  79  | });
  80  | 
  81  | test('visibility pauses the same clock and requires manual resume, with an explicit headless fallback', async ({ page, context }, info) => {
  82  |   await load(page); await page.getByLabel('Playback speed', { exact: true }).selectOption('0.5'); await page.locator('#run').click(); await expect(page.locator('#flow-replay')).toHaveAttribute('data-state', 'playing');
  83  |   const other = await context.newPage(); await other.goto('about:blank'); await other.bringToFront();
  84  |   const nativeHidden = await page.evaluate(() => document.visibilityState === 'hidden');
  85  |   if (!nativeHidden) await page.evaluate(() => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); document.dispatchEvent(new Event('visibilitychange')); });
  86  |   await expect(page.locator('#flow-replay')).toHaveAttribute('data-pause-reason', 'visibility'); const paused = await pose(page); await page.waitForTimeout(180); expect(await pose(page)).toEqual(paused);
  87  |   await other.close(); await page.bringToFront();
  88  |   if (!nativeHidden) await page.evaluate(() => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' }); document.dispatchEvent(new Event('visibilitychange')); });
  89  |   await expect(page.locator('#flow-replay')).toHaveAttribute('data-state', 'paused'); expect(await pose(page)).toEqual(paused);
  90  |   await page.locator('#playback-action[data-action=resume]').click(); await expect(page.locator('#flow-replay')).toHaveAttribute('data-state', 'playing'); await page.locator('#playback-action[data-action=pause]').click();
  91  |   await page.evaluate(() => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); document.dispatchEvent(new Event('visibilitychange')); Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' }); document.dispatchEvent(new Event('visibilitychange')); });
  92  |   await expect(page.locator('#flow-replay')).toHaveAttribute('data-pause-reason', 'user'); await expect(page.locator('#flow-replay')).toHaveAttribute('data-state', 'paused');
  93  |   writeFileSync(info.outputPath('visibility.json'), JSON.stringify({ browser: info.project.name, method: nativeHidden ? 'native-tab-switch plus synthetic user-pause case' : 'synthetic visibilityState + visibilitychange; native headless tab switch stayed visible', nativeHidden }, null, 2));
  94  |   await page.evaluate(() => { Reflect.deleteProperty(document, 'visibilityState'); document.dispatchEvent(new Event('visibilitychange')); });
  95  | });
  96  | 
  97  | test('keyboard controls retain names/focus and prepared paused replay passes accessibility smoke', async ({ page }) => {
  98  |   await load(page); await page.locator('#run').focus(); await page.keyboard.press('Enter'); await expect(page.locator('#flow-replay')).toHaveAttribute('data-state', 'playing');
  99  |   await page.locator('#playback-action[data-action=pause]').focus(); await page.keyboard.press('Space'); await expect(page.locator('#flow-replay')).toHaveAttribute('data-state', 'paused');
  100 |   await page.locator('#playback-action[data-action=resume]').focus(); expect(await page.locator('#playback-action[data-action=resume]').evaluate(node => getComputedStyle(node).outlineStyle)).not.toBe('none');
  101 |   await expect(page.getByRole('combobox', { name: 'Playback speed', exact: true })).toBeEnabled(); await toolbarMenu(page, 'More'); await expect(page.getByRole('combobox', { name: 'Motion', exact: true })).toBeEnabled(); await page.locator('.toolbar-menu[open] > summary').click();
  102 |   const audit = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  103 |   expect(audit.violations.map(v => ({ id: v.id, nodes: v.nodes.map(n => n.target) }))).toEqual([]);
  104 |   await page.locator('#playback-action[data-action=resume]').focus(); await page.keyboard.press('Enter'); await expect(page.locator('#flow-replay')).toHaveAttribute('data-state', 'playing');
  105 |   await page.locator('#show-results').focus(); await page.keyboard.press('Enter'); await expect(page.locator('#playback-action[data-action=play]')).toHaveAccessibleName('Replay');
  106 | });
  107 | 
  108 | const workerSource = buildSync({ entryPoints: ['packages/viewer/src/worker.ts'], bundle: true, write: false, format: 'iife', platform: 'browser', target: 'es2023' }).outputFiles[0]!.text;
  109 | const harness = buildSync({ stdin: { contents: "export { startViewer } from './packages/viewer/src/app';", resolveDir: process.cwd() }, bundle: true, write: false, format: 'iife', platform: 'browser', globalName: 'PlaybackHarness', target: 'es2023' }).outputFiles[0]!.text;
  110 | test('replacement and disposal release Viewer policy listeners, Worker URLs and particle callbacks', async ({ page }) => {
  111 |   await page.goto('/'); await page.addScriptTag({ content: harness });
  112 |   const result = await page.evaluate(async ({ model, source }) => {
  113 |     const api = (globalThis as typeof globalThis & { PlaybackHarness: { startViewer: typeof startViewer } }).PlaybackHarness;
  114 |     const OriginalObserver = ResizeObserver; const observers = new Set<ResizeObserver>();
  115 |     globalThis.ResizeObserver = class extends OriginalObserver {
  116 |       constructor(callback: ResizeObserverCallback) { super(callback); observers.add(this); }
  117 |       override disconnect(): void { observers.delete(this); super.disconnect(); }
  118 |     };
  119 |     const add = EventTarget.prototype.addEventListener; const remove = EventTarget.prototype.removeEventListener;
  120 |     const live = new Map<EventTarget, Set<EventListenerOrEventListenerObject | null>>();
  121 |     const relevant = (target: EventTarget, type: string): boolean => target === document && type === 'visibilitychange' || typeof MediaQueryList !== 'undefined' && target instanceof MediaQueryList && type === 'change';
  122 |     EventTarget.prototype.addEventListener = function(type, listener, options) { if (relevant(this, type)) { const set = live.get(this) ?? new Set(); set.add(listener); live.set(this, set); } add.call(this, type, listener, options); };
  123 |     EventTarget.prototype.removeEventListener = function(type, listener, options) { if (relevant(this, type)) { live.get(this)?.delete(listener); if (!live.get(this)?.size) live.delete(this); } remove.call(this, type, listener, options); };
  124 |     const created = URL.createObjectURL; const revoked = URL.revokeObjectURL; const urls = new Set<string>();
  125 |     URL.createObjectURL = function(blob) { const url = created.call(URL, blob); urls.add(url); return url; }; URL.revokeObjectURL = function(url) { urls.delete(url); revoked.call(URL, url); };
  126 |     let maximumListeners = 0;
  127 |     const wait = (root: HTMLElement, selector: string): Promise<void> => new Promise((resolve, reject) => { const start = performance.now(); const poll = (): void => { if (root.querySelector(selector)) resolve(); else if (performance.now() - start > 5000) reject(new Error(selector)); else setTimeout(poll, 10); }; poll(); });
  128 |     for (let i = 0; i < 3; i++) {
  129 |       const root = document.createElement('div'); root.id = 'disposable'; document.body.append(root); const viewer = api.startViewer(root, model, source);
  130 |       await wait(root, '#run-state[data-state="ready"]'); (root.querySelector('#run') as HTMLButtonElement).click(); await wait(root, '#flow-replay[data-state="playing"]');
  131 |       maximumListeners = Math.max(maximumListeners, [...live.values()].reduce((n, set) => n + set.size, 0));
  132 |       (root.querySelector('#reset-playback') as HTMLButtonElement).click(); (root.querySelector('#playback-action[data-action=play]') as HTMLButtonElement).click();
  133 |       viewer.dispose(); expectUnused();
  134 |       if (root.querySelector('#flow-replay')?.getAttribute('data-state') !== 'disposed' || root.querySelector('.graph-node[data-observed]:not([data-observed=""])')) throw new Error('Disposed presentation state remained.');
  135 |       const before = root.innerHTML;
```