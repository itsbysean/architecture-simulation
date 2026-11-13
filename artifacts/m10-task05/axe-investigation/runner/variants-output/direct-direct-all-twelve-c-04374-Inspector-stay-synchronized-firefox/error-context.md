# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: direct.spec.ts >> direct all twelve card kinds reuse icons and exact saved data; keyboard nodes and edge Inspector stay synchronized
- Location: ../../../../../private/tmp/psim-m10-task05-axe/runner/direct.spec.ts:16:1

# Error details

```
Error: page.evaluate: Page crashed
```

# Test source

```ts
  1  | import { inspectorSection } from '/Users/sean/Documents/projects/architecture-simulation/tests/helpers/studio';
  2  | import { readFileSync } from 'node:fs';
  3  | import { expect, test } from '/Users/sean/Documents/projects/architecture-simulation/node_modules/@playwright/test';
  4  | import AxeBuilder from '/Users/sean/Documents/projects/architecture-simulation/node_modules/@axe-core/playwright';
  5  | import type { Architecture } from '@psim/contract';
  6  | import { clickMore, toolbarMenu } from '/Users/sean/Documents/projects/architecture-simulation/tests/helpers/studio';
  7  | const load = async (page: import('@playwright/test').Page, model: Architecture): Promise<void> => {
  8  |     await toolbarMenu(page, 'More');
  9  |     await page.locator('#import-model').setInputFiles({ name: 'graph.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(model)) });
  10 |     await expect(page.locator('#run-state')).toHaveAttribute('data-state', 'ready');
  11 |     await page.locator('.toolbar-menu[open] > summary').click();
  12 | };
  13 | const fixture = (name: string): Architecture => JSON.parse(readFileSync(`fixtures/valid/${name}.json`, 'utf8')) as Architecture;
  14 | test.use({ viewport: { width: 1440, height: 900 }, reducedMotion: 'no-preference' });
  15 | test.beforeEach(async ({ page }) => { await page.goto('/'); await expect(page.locator('#run-state')).toHaveAttribute('data-state', 'ready'); });
  16 | test('direct all twelve card kinds reuse icons and exact saved data; keyboard nodes and edge Inspector stay synchronized', async ({ page }) => {
  17 |     const model = fixture('all-kinds');
  18 |     await load(page, model);
  19 |     await expect(page.locator('.graph-node')).toHaveCount(model.components.length);
  20 |     for (const c of model.components) {
  21 |         const card = page.locator(`.graph-node[data-component-id="${c.id}"]`);
  22 |         await expect(card.locator('.node-surface')).toHaveAttribute('width', '216');
  23 |         await expect(card.locator('.node-surface')).toHaveAttribute('height', '136');
  24 |         await expect(card.locator('.kind-icon')).toHaveCount(1);
  25 |         expect(await card.getAttribute('aria-label')).toContain(c.label);
  26 |     }
  27 |     await page.locator('#run').click();
  28 |     await expect(page.locator('#export-results')).toBeEnabled();
  29 |     await expect(page.locator('#show-results')).toBeEnabled();
  30 |     await page.locator('#show-results').click();
  31 |     await expect(page.locator('.node-metric-value').filter({ hasText: '—' })).toHaveCount(0);
  32 |     const component = model.components.find(c => c.kind === 'event-stream')!;
  33 |     await page.locator(`button[data-explorer-id="${component.id}"]`).click();
  34 |     await expect(page.locator('#component-select')).toHaveValue(component.id);
  35 |     await expect(page.locator('.inspector-component .kind-icon')).toHaveCount(1);
  36 |     const selected = page.locator(`.graph-node[data-component-id="${component.id}"]`);
  37 |     await selected.focus();
  38 |     await page.keyboard.press('ArrowRight');
  39 |     const id = await page.locator('.graph-node[aria-pressed=true]').getAttribute('data-component-id');
  40 |     await expect(page.locator('#component-select')).toHaveValue(id!);
  41 |     await expect(page.locator(`button[data-explorer-id="${id}"]`)).toHaveAttribute('aria-pressed', 'true');
  42 |     const edge = page.locator('.edge-hit').first();
  43 |     await edge.evaluate(n => n.dispatchEvent(new MouseEvent('click', { bubbles: true })));
  44 |     const edgeId = await edge.getAttribute('data-edge-id');
  45 |     await expect(edge).toHaveAttribute('aria-pressed', 'true');
  46 |     await expect(page.locator('.edge-selection')).toContainText(edgeId!);
  47 |     await expect(page.locator('#replay-edge')).toHaveValue(edgeId!);
  48 |     const options = await page.locator('#replay-edge option').evaluateAll(nodes => nodes.map(n => (n as HTMLOptionElement).value));
  49 |     if (options.length > 1) {
  50 |         await inspectorSection(page, 'Detailed counters and sampled events'); await page.locator('#replay-edge').selectOption(options[1]!);
  51 |         await expect(page.locator(`.edge-hit[data-edge-id="${options[1]}"]`)).toHaveAttribute('aria-pressed', 'true');
  52 |     }
  53 |     await page.getByRole('button', { name: 'Fit to view', exact: true }).click();
  54 |     // Task05 rechecked the historical Firefox159 crash in dev and standalone.
  55 |     // The default full audit now completes; keep it enabled in every engine.
> 56 |     const builder = new AxeBuilder({page}); await page.evaluate(builder.script()); const scan=await page.evaluate(() => (window as any).axe.run(document,{})); console.log('DIRECT_AUDIT', JSON.stringify({violations:scan.violations,incomplete:scan.incomplete.map((r:any)=>({id:r.id,count:r.nodes.length}))})); expect(scan.violations).toEqual([]);
     |                                                                                                          ^ Error: page.evaluate: Page crashed
  57 |     const contrast = await page.locator('.graph-card').evaluateAll(cards => {
  58 |         const rgb = (s: string): number[] => s.match(/[\d.]+/g)!.slice(0, 3).map(Number).map(c => c / 255);
  59 |         const luminance = (s: string): number => rgb(s).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4).reduce((sum, v, i) => sum + v * [ .2126, .7152, .0722 ][i]!, 0);
  60 |         const ratio = (a: string, b: string): number => { const x = luminance(a), y = luminance(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
  61 |         return cards.flatMap(card => {
  62 |             const background = getComputedStyle(card.querySelector('.node-surface')!).fill;
  63 |             const rows = [...card.querySelectorAll('.node-kind,.node-label,.node-metric-label,.node-metric-value,.node-state,.node-secondary')].map(n => ({ text: n.textContent, ratio: ratio(getComputedStyle(n).fill, background), minimum: 4.5 }));
  64 |             const icon = card.querySelector('.kind-icon')!, tile = card.querySelector('.node-icon-tile')!;
  65 |             rows.push({ text: 'kind icon', ratio: ratio(getComputedStyle(icon).color, getComputedStyle(tile).fill), minimum: 3 }); return rows;
  66 |         });
  67 |     });
  68 |     expect(contrast.filter(row => row.ratio < row.minimum)).toEqual([]);
  69 | });
  70 | 
```