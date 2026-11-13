process.env.PLAYWRIGHT_BROWSERS_PATH='/tmp/psim-browsers';
"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const studio_ts_1 = require("/Users/sean/Documents/projects/architecture-simulation/tests/helpers/studio.ts");
const node_fs_1 = require("node:fs");
const { expect } = require('/Users/sean/Documents/projects/architecture-simulation/node_modules/@playwright/test');
let scenario;
const test = Object.assign((title, fn) => { scenario = fn; }, { use() { }, beforeEach() { } });
const playwright_1 = __importDefault(require("/Users/sean/Documents/projects/architecture-simulation/node_modules/@axe-core/playwright"));
const studio_ts_2 = require("/Users/sean/Documents/projects/architecture-simulation/tests/helpers/studio.ts");
const load = async (page, model) => {
    await (0, studio_ts_2.toolbarMenu)(page, 'More');
    await page.locator('#import-model').setInputFiles({ name: 'graph.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(model)) });
    await expect(page.locator('#run-state')).toHaveAttribute('data-state', 'ready');
    await page.locator('.toolbar-menu[open] > summary').click();
};
const fixture = (name) => JSON.parse((0, node_fs_1.readFileSync)(`fixtures/valid/${name}.json`, 'utf8'));
test.use({ viewport: { width: 1440, height: 900 }, reducedMotion: 'no-preference' });
test.beforeEach(async ({ page }) => { await page.goto('/'); await expect(page.locator('#run-state')).toHaveAttribute('data-state', 'ready'); });
test('all twelve card kinds reuse icons and exact saved data; keyboard nodes and edge Inspector stay synchronized', async ({ page }) => {
    const model = fixture('all-kinds');
    await load(page, model);
    await expect(page.locator('.graph-node')).toHaveCount(model.components.length);
    for (const c of model.components) {
        const card = page.locator(`.graph-node[data-component-id="${c.id}"]`);
        await expect(card.locator('.node-surface')).toHaveAttribute('width', '216');
        await expect(card.locator('.node-surface')).toHaveAttribute('height', '136');
        await expect(card.locator('.kind-icon')).toHaveCount(1);
        expect(await card.getAttribute('aria-label')).toContain(c.label);
    }
    await page.locator('#run').click();
    await expect(page.locator('#export-results')).toBeEnabled();
    await expect(page.locator('#show-results')).toBeEnabled();
    await page.locator('#show-results').click();
    await expect(page.locator('.node-metric-value').filter({ hasText: '—' })).toHaveCount(0);
    const component = model.components.find(c => c.kind === 'event-stream');
    await page.locator(`button[data-explorer-id="${component.id}"]`).click();
    await expect(page.locator('#component-select')).toHaveValue(component.id);
    await expect(page.locator('.inspector-component .kind-icon')).toHaveCount(1);
    const selected = page.locator(`.graph-node[data-component-id="${component.id}"]`);
    await selected.focus();
    await page.keyboard.press('ArrowRight');
    const id = await page.locator('.graph-node[aria-pressed=true]').getAttribute('data-component-id');
    await expect(page.locator('#component-select')).toHaveValue(id);
    await expect(page.locator(`button[data-explorer-id="${id}"]`)).toHaveAttribute('aria-pressed', 'true');
    const edge = page.locator('.edge-hit').first();
    await edge.evaluate(n => n.dispatchEvent(new MouseEvent('click', { bubbles: true })));
    const edgeId = await edge.getAttribute('data-edge-id');
    await expect(edge).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('.edge-selection')).toContainText(edgeId);
    await expect(page.locator('#replay-edge')).toHaveValue(edgeId);
    const options = await page.locator('#replay-edge option').evaluateAll(nodes => nodes.map(n => n.value));
    if (options.length > 1) {
        await (0, studio_ts_1.inspectorSection)(page, 'Detailed counters and sampled events');
        await page.locator('#replay-edge').selectOption(options[1]);
        await expect(page.locator(`.edge-hit[data-edge-id="${options[1]}"]`)).toHaveAttribute('aria-pressed', 'true');
    }
    await page.getByRole('button', { name: 'Fit to view', exact: true }).click();
    // Task05 rechecked the historical Firefox159 crash in dev and standalone.
    // The default full audit now completes; keep it enabled in every engine.
    expect((await new playwright_1.default({ page }).analyze()).violations).toEqual([]);
    const contrast = await page.locator('.graph-card').evaluateAll(cards => {
        const rgb = (s) => s.match(/[\d.]+/g).slice(0, 3).map(Number).map(c => c / 255);
        const luminance = (s) => rgb(s).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4).reduce((sum, v, i) => sum + v * [.2126, .7152, .0722][i], 0);
        const ratio = (a, b) => { const x = luminance(a), y = luminance(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
        return cards.flatMap(card => {
            const background = getComputedStyle(card.querySelector('.node-surface')).fill;
            const rows = [...card.querySelectorAll('.node-kind,.node-label,.node-metric-label,.node-metric-value,.node-state,.node-secondary')].map(n => ({ text: n.textContent, ratio: ratio(getComputedStyle(n).fill, background), minimum: 4.5 }));
            const icon = card.querySelector('.kind-icon'), tile = card.querySelector('.node-icon-tile');
            rows.push({ text: 'kind icon', ratio: ratio(getComputedStyle(icon).color, getComputedStyle(tile).fill), minimum: 3 });
            return rows;
        });
    });
    expect(contrast.filter(row => row.ratio < row.minimum)).toEqual([]);
});

(async()=>{const {firefox,devices}=require('/Users/sean/Documents/projects/architecture-simulation/node_modules/@playwright/test'); const browser=await firefox.launch({headless:true});try{const context=await browser.newContext({...devices['Desktop Firefox'],viewport:{width:1440,height:900},reducedMotion:'no-preference'});const page=await context.newPage();page.on('crash',()=>console.log('PAGE_CRASH'));await page.goto('http://127.0.0.1:4173/');await expect(page.locator('#run-state')).toHaveAttribute('data-state','ready');await scenario({page});console.log('EXACT_LIBRARY_PASS');}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});