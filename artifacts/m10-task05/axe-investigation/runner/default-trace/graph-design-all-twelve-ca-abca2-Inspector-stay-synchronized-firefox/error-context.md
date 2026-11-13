# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: graph-design.spec.ts >> all twelve card kinds reuse icons and exact saved data; keyboard nodes and edge Inspector stay synchronized
- Location: tests/e2e/graph-design.spec.ts:16:1

# Error details

```
Error: frame.evaluate: Page crashed
```

# Test source

```ts
  1   | import { inspectorSection } from '../helpers/studio';
  2   | import { readFileSync } from 'node:fs';
  3   | import { expect, test } from '@playwright/test';
  4   | import AxeBuilder from '@axe-core/playwright';
  5   | import type { Architecture } from '@psim/contract';
  6   | import { clickMore, toolbarMenu } from '../helpers/studio';
  7   | const load = async (page: import('@playwright/test').Page, model: Architecture): Promise<void> => {
  8   |     await toolbarMenu(page, 'More');
  9   |     await page.locator('#import-model').setInputFiles({ name: 'graph.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(model)) });
  10  |     await expect(page.locator('#run-state')).toHaveAttribute('data-state', 'ready');
  11  |     await page.locator('.toolbar-menu[open] > summary').click();
  12  | };
  13  | const fixture = (name: string): Architecture => JSON.parse(readFileSync(`fixtures/valid/${name}.json`, 'utf8')) as Architecture;
  14  | test.use({ viewport: { width: 1440, height: 900 }, reducedMotion: 'no-preference' });
  15  | test.beforeEach(async ({ page }) => { await page.goto('/'); await expect(page.locator('#run-state')).toHaveAttribute('data-state', 'ready'); });
  16  | test('all twelve card kinds reuse icons and exact saved data; keyboard nodes and edge Inspector stay synchronized', async ({ page }) => {
  17  |     const model = fixture('all-kinds');
  18  |     await load(page, model);
  19  |     await expect(page.locator('.graph-node')).toHaveCount(model.components.length);
  20  |     for (const c of model.components) {
  21  |         const card = page.locator(`.graph-node[data-component-id="${c.id}"]`);
  22  |         await expect(card.locator('.node-surface')).toHaveAttribute('width', '216');
  23  |         await expect(card.locator('.node-surface')).toHaveAttribute('height', '136');
  24  |         await expect(card.locator('.kind-icon')).toHaveCount(1);
  25  |         expect(await card.getAttribute('aria-label')).toContain(c.label);
  26  |     }
  27  |     await page.locator('#run').click();
  28  |     await expect(page.locator('#export-results')).toBeEnabled();
  29  |     await expect(page.locator('#show-results')).toBeEnabled();
  30  |     await page.locator('#show-results').click();
  31  |     await expect(page.locator('.node-metric-value').filter({ hasText: '—' })).toHaveCount(0);
  32  |     const component = model.components.find(c => c.kind === 'event-stream')!;
  33  |     await page.locator(`button[data-explorer-id="${component.id}"]`).click();
  34  |     await expect(page.locator('#component-select')).toHaveValue(component.id);
  35  |     await expect(page.locator('.inspector-component .kind-icon')).toHaveCount(1);
  36  |     const selected = page.locator(`.graph-node[data-component-id="${component.id}"]`);
  37  |     await selected.focus();
  38  |     await page.keyboard.press('ArrowRight');
  39  |     const id = await page.locator('.graph-node[aria-pressed=true]').getAttribute('data-component-id');
  40  |     await expect(page.locator('#component-select')).toHaveValue(id!);
  41  |     await expect(page.locator(`button[data-explorer-id="${id}"]`)).toHaveAttribute('aria-pressed', 'true');
  42  |     const edge = page.locator('.edge-hit').first();
  43  |     await edge.evaluate(n => n.dispatchEvent(new MouseEvent('click', { bubbles: true })));
  44  |     const edgeId = await edge.getAttribute('data-edge-id');
  45  |     await expect(edge).toHaveAttribute('aria-pressed', 'true');
  46  |     await expect(page.locator('.edge-selection')).toContainText(edgeId!);
  47  |     await expect(page.locator('#replay-edge')).toHaveValue(edgeId!);
  48  |     const options = await page.locator('#replay-edge option').evaluateAll(nodes => nodes.map(n => (n as HTMLOptionElement).value));
  49  |     if (options.length > 1) {
  50  |         await inspectorSection(page, 'Detailed counters and sampled events'); await page.locator('#replay-edge').selectOption(options[1]!);
  51  |         await expect(page.locator(`.edge-hit[data-edge-id="${options[1]}"]`)).toHaveAttribute('aria-pressed', 'true');
  52  |     }
  53  |     await page.getByRole('button', { name: 'Fit to view', exact: true }).click();
  54  |     // Task05 rechecked the historical Firefox159 crash in dev and standalone.
  55  |     // The default full audit now completes; keep it enabled in every engine.
> 56  |     expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
      |             ^ Error: frame.evaluate: Page crashed
  57  |     const contrast = await page.locator('.graph-card').evaluateAll(cards => {
  58  |         const rgb = (s: string): number[] => s.match(/[\d.]+/g)!.slice(0, 3).map(Number).map(c => c / 255);
  59  |         const luminance = (s: string): number => rgb(s).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4).reduce((sum, v, i) => sum + v * [ .2126, .7152, .0722 ][i]!, 0);
  60  |         const ratio = (a: string, b: string): number => { const x = luminance(a), y = luminance(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
  61  |         return cards.flatMap(card => {
  62  |             const background = getComputedStyle(card.querySelector('.node-surface')!).fill;
  63  |             const rows = [...card.querySelectorAll('.node-kind,.node-label,.node-metric-label,.node-metric-value,.node-state,.node-secondary')].map(n => ({ text: n.textContent, ratio: ratio(getComputedStyle(n).fill, background), minimum: 4.5 }));
  64  |             const icon = card.querySelector('.kind-icon')!, tile = card.querySelector('.node-icon-tile')!;
  65  |             rows.push({ text: 'kind icon', ratio: ratio(getComputedStyle(icon).color, getComputedStyle(tile).fill), minimum: 3 }); return rows;
  66  |         });
  67  |     });
  68  |     expect(contrast.filter(row => row.ratio < row.minimum)).toEqual([]);
  69  | });
  70  | test('direct edge selection has a wide hit target and preserves dirty-form guard', async ({ page }) => {
  71  |     const edge = page.locator('.edge-hit').first();
  72  |     await edge.scrollIntoViewIfNeeded();
  73  |     const midpoint = await edge.evaluate(n => { const p = (n as SVGPathElement).getPointAtLength((n as SVGPathElement).getTotalLength() / 4); const q = new DOMPoint(p.x, p.y).matrixTransform((n as SVGGraphicsElement).getScreenCTM()!); return { x: q.x, y: q.y }; });
  74  |     await page.mouse.click(midpoint.x, midpoint.y);
  75  |     await expect(edge).toHaveAttribute('aria-pressed', 'true');
  76  |     expect(await edge.evaluate(n => parseFloat(getComputedStyle(n).strokeWidth))).toBeGreaterThanOrEqual(12);
  77  |     const chosen = await page.locator('#component-select').inputValue();
  78  |     await inspectorSection(page); const field = page.locator('.inspector-panel input[type=number]').first();
  79  |     await field.fill('2');
  80  |     const other = page.locator('.edge-hit').last();
  81  |     await other.evaluate(n => n.dispatchEvent(new MouseEvent('click', { bubbles: true })));
  82  |     await expect(page.locator('#component-select')).toHaveValue(chosen);
  83  |     await expect(page.locator('.notice')).toContainText('Apply or discard component changes');
  84  |     await expect(edge).toHaveAttribute('aria-pressed', 'true');
  85  |     await page.getByRole('button', { name: 'Discard changes', exact: true }).last().click();
  86  | });
  87  | test('blank-space pan, cancel, wheel zoom, Fit and Explorer reveal preserve one graph and model bytes', async ({ page }) => {
  88  |     const model = fixture('all-kinds');
  89  |     await load(page, model);
  90  |     const canvas = page.locator('.diagram-scroll');
  91  |     const before = await page.locator('.architecture-graph').evaluate(n => ({ viewBox: n.getAttribute('viewBox'), count: n.querySelectorAll('.graph-node').length, paths: [...n.querySelectorAll('.edge')].map(p => p.getAttribute('d')) }));
  92  |     await page.getByRole('button', { name: 'Actual size 100%', exact: true }).click();
  93  |     const box = (await canvas.boundingBox())!;
  94  |     await canvas.evaluate(n => { n.scrollLeft = 100; n.scrollTop = 100; });
  95  |     const origin = await canvas.evaluate(n => [n.scrollLeft, n.scrollTop]);
  96  |     await page.mouse.move(box.x + 12, box.y + box.height - 40);
  97  |     await page.mouse.down();
  98  |     await page.mouse.move(box.x + 42, box.y + box.height - 70);
  99  |     await expect(canvas).toHaveAttribute('data-panning', 'true');
  100 |     await page.mouse.up();
  101 |     await expect(canvas).not.toHaveAttribute('data-panning', 'true');
  102 |     const after = await canvas.evaluate(n => [n.scrollLeft, n.scrollTop]);
  103 |     expect(after[0]).toBeLessThan(origin[0]!);
  104 |     await expect.poll(async () => (await canvas.evaluate(n => n.scrollTop))).toBeGreaterThan(origin[1]!);
  105 |     await page.mouse.move(box.x + 10, box.y + box.height - 40);
  106 |     await page.mouse.down();
  107 |     await canvas.evaluate(n => n.dispatchEvent(new PointerEvent('pointercancel', { pointerId: 1, bubbles: true })));
  108 |     await page.mouse.up();
  109 |     await expect(canvas).not.toHaveAttribute('data-panning', 'true');
  110 |     await page.getByRole('button', { name: 'Fit to view', exact: true }).click();
  111 |     const fit = parseFloat((await page.locator('.zoom-level').textContent())!);
  112 |     expect(fit).toBeLessThanOrEqual(100);
  113 |     await page.getByRole('button', { name: 'Actual size 100%', exact: true }).click();
  114 |     await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  115 |     await page.keyboard.down('Alt');
  116 |     await page.mouse.wheel(0, -100);
  117 |     await page.keyboard.up('Alt');
  118 |     expect(parseFloat((await page.locator('.zoom-level').textContent())!)).toBeGreaterThan(100);
  119 |     await page.getByRole('button', { name: 'Fit to view', exact: true }).click();
  120 |     const target = model.components.at(-1)!;
  121 |     await page.locator(`button[data-explorer-id="${target.id}"]`).click();
  122 |     const node = (await page.locator(`.graph-node[data-component-id="${target.id}"] .node-surface`).boundingBox())!;
  123 |     const visible = (await canvas.boundingBox())!;
  124 |     expect(node.x).toBeGreaterThanOrEqual(visible.x - 1);
  125 |     expect(node.x + node.width).toBeLessThanOrEqual(visible.x + visible.width + 1);
  126 |     const final = await page.locator('.architecture-graph').evaluate(n => ({ viewBox: n.getAttribute('viewBox'), count: n.querySelectorAll('.graph-node').length, paths: [...n.querySelectorAll('.edge')].map(p => p.getAttribute('d')) }));
  127 |     expect(final).toEqual(before);
  128 | });
  129 | test('real particles stay on shared curves through pan/zoom and panel resize; paused state and reset are stable', async ({ page }) => {
  130 |     const model = JSON.parse(readFileSync('docs/verification/host-approved/repository-v2.architecture.json', 'utf8')) as Architecture;
  131 |     await load(page, model);
  132 |     await page.locator('#playback-speed').selectOption('0.5');
  133 |     await page.locator('#run').click();
  134 |     await page.waitForFunction(() => { if (!document.querySelector('.flow-particle:not([display="none"])'))
  135 |         return false; (document.querySelector('#playback-action[data-action=pause]') as HTMLButtonElement).click(); if (document.querySelector('.flow-particle:not([display="none"])')) return true; (document.querySelector('#playback-action[data-action=resume]') as HTMLButtonElement).click(); return false; });
  136 |     const check = async (): Promise<void> => {
  137 |         const distances = await page.locator('.flow-particle:not([display="none"])').evaluateAll(nodes => nodes.map(n => {
  138 |             const id = n.getAttribute('data-edge-id');
  139 |             const path = [...document.querySelectorAll<SVGPathElement>('.edge')].find(p => p.getAttribute('data-visualization-id') === id)!;
  140 |             const transform = n.getAttribute('transform')!.match(/translate\(([-\d.]+),([-\d.]+)\)/)!;
  141 |             const x = Number(transform[1]), y = Number(transform[2]);
  142 |             const length = path.getTotalLength();
  143 |             let nearest = Infinity;
  144 |             for (let i = 0; i <= 500; i++) {
  145 |                 const p = path.getPointAtLength(length * i / 500);
  146 |                 nearest = Math.min(nearest, Math.hypot(x - p.x, y - p.y));
  147 |             }
  148 |             return nearest;
  149 |         }));
  150 |         expect(distances.length).toBeGreaterThan(0);
  151 |         expect(Math.max(...distances)).toBeLessThan(2);
  152 |     };
  153 |     await check();
  154 |     const pose = await page.locator('#flow-replay').getAttribute('data-presentation-ms');
  155 |     await page.getByRole('button', { name: 'Actual size 100%', exact: true }).click();
  156 |     await page.getByRole('button', { name: 'Zoom in', exact: true }).click();
```