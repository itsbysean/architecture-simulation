import { inspectorSection } from '../helpers/studio';
import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import type { Architecture } from '@architecture-simulation/contract';
import { clickMore, toolbarMenu } from '../helpers/studio';
const load = async (page: import('@playwright/test').Page, model: Architecture): Promise<void> => {
    await toolbarMenu(page, 'More');
    await page.locator('#import-model').setInputFiles({ name: 'graph.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(model)) });
    await expect(page.locator('#run-state')).toHaveAttribute('data-state', 'ready');
    await page.locator('.toolbar-menu[open] > summary').click();
};
const fixture = (name: string): Architecture => JSON.parse(readFileSync(`fixtures/valid/${name}.json`, 'utf8')) as Architecture;
test.use({ viewport: { width: 1440, height: 900 }, reducedMotion: 'no-preference' });
test.beforeEach(async ({ page }) => { await page.goto('/'); await expect(page.locator('#run-state')).toHaveAttribute('data-state', 'ready'); });
test('all twelve card kinds reuse icons and exact saved data; keyboard nodes and edge Inspector stay synchronized', async ({ page }, info) => {
    const model = fixture('all-kinds');
    await load(page, model);
    await expect(page.locator('.graph-node')).toHaveCount(model.components.length);
    for (const c of model.components) {
        const card = page.locator(`.graph-node[data-component-id="${c.id}"]`);
        await expect(card.locator('.node-surface')).toHaveAttribute('width', '216');
        await expect(card.locator('.node-surface')).toHaveAttribute('height', '136');
        await expect(card.locator('.kind-icon')).toHaveAttribute('data-kind', c.kind);
        await expect(card.locator('.kind-icon .model')).toHaveCount(1);
        await expect(card.locator('.kind-icon .warning')).toBeHidden();
        await expect(card.locator('.kind-icon')).toHaveAttribute('aria-hidden', 'true');
        if (c.kind === 'message-consumer') await expect(card.locator('.acknowledge')).toBeHidden();
        expect(await card.getAttribute('aria-label')).toContain(c.label);
    }
    await page.locator('#run').click();
    await expect(page.locator('#export-results')).toBeEnabled();
    await expect(page.locator('#show-results')).toBeEnabled();
    await page.locator('#show-results').click();
    await expect(page.locator('.node-metric-value').filter({ hasText: '—' })).toHaveCount(0);
    const component = model.components.find(c => c.kind === 'event-stream')!;
    await page.locator(`button[data-explorer-id="${component.id}"]`).click();
    await expect(page.locator('#component-select')).toHaveValue(component.id);
    await expect(page.locator('.inspector-component .kind-icon')).toHaveCount(1);
    const selected = page.locator(`.graph-node[data-component-id="${component.id}"]`);
    await selected.focus();
    await page.keyboard.press('ArrowRight');
    const id = await page.locator('.graph-node[aria-pressed=true]').getAttribute('data-component-id');
    await expect(page.locator('#component-select')).toHaveValue(id!);
    await expect(page.locator(`button[data-explorer-id="${id}"]`)).toHaveAttribute('aria-pressed', 'true');
    const edge = page.locator('.edge-hit').first();
    await edge.evaluate(n => n.dispatchEvent(new MouseEvent('click', { bubbles: true })));
    const edgeId = await edge.getAttribute('data-edge-id');
    await expect(edge).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('.edge-selection')).toContainText(edgeId!);
    await expect(page.locator('#replay-edge')).toHaveValue(edgeId!);
    const options = await page.locator('#replay-edge option').evaluateAll(nodes => nodes.map(n => (n as HTMLOptionElement).value));
    if (options.length > 1) {
        await inspectorSection(page, 'Detailed counters and sampled events'); await page.locator('#replay-edge').selectOption(options[1]!);
        await expect(page.locator(`.edge-hit[data-edge-id="${options[1]}"]`)).toHaveAttribute('aria-pressed', 'true');
    }
    await page.getByRole('button', { name: 'Fit to view', exact: true }).click();
    // Task05 reproduced a native Firefox159 signal11 crash for this exact
    // post-interaction audit, including full-rule legacy/direct variants.
    // Other full all-kinds/Inspector/Results Firefox audits run in studio-details.
    if (info.project.name !== 'firefox') expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    else info.annotations.push({type:'audit-limit',description:'Task05 exact post-interaction full axe audit crashes Firefox159; native journey/contrast run, full audits in stable states run separately. See M10-TASK05.'});
    const contrast = await page.locator('.graph-card').evaluateAll(cards => {
        // color-mix() may serialize as color(srgb ...) instead of rgb(...).
        const pixel = document.createElement('canvas').getContext('2d')!;
        const rgb = (s: string): number[] => {
            pixel.fillStyle = s;
            pixel.fillRect(0, 0, 1, 1);
            return Array.from(pixel.getImageData(0, 0, 1, 1).data).slice(0, 3).map(c => c / 255);
        };
        const luminance = (s: string): number => rgb(s).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4).reduce((sum, v, i) => sum + v * [ .2126, .7152, .0722 ][i]!, 0);
        const ratio = (a: string, b: string): number => { const x = luminance(a), y = luminance(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
        return cards.flatMap(card => {
            const background = getComputedStyle(card.querySelector('.node-readout')!).fill;
            const border = getComputedStyle(card.querySelector('.node-surface')!).stroke;
            const surface = getComputedStyle(card.querySelector('.node-surface')!).fill;
            const rows = [...card.querySelectorAll('.node-kind,.node-label,.node-metric-label,.node-metric-value,.node-state,.node-secondary')].map(n => ({
                text: n.textContent, ratio: ratio(getComputedStyle(n).fill, n.closest('.node-body') ? background : surface), minimum: 4.5
            }));
            rows.push({ text: 'card outline', ratio: ratio(border, surface), minimum: 3 });
            rows.push({ text: 'occupancy bar', ratio: ratio(getComputedStyle(card.querySelector('.node-fill')!).fill, getComputedStyle(card.querySelector('.node-track')!).fill), minimum: 3 });
            return rows;
        });
    });
    expect(contrast.filter(row => row.ratio < row.minimum)).toEqual([]);
});
test('direct edge selection has a wide hit target and preserves dirty-form guard', async ({ page }) => {
    const edge = page.locator('.edge-hit').first();
    await edge.scrollIntoViewIfNeeded();
    const midpoint = await edge.evaluate(n => { const p = (n as SVGPathElement).getPointAtLength((n as SVGPathElement).getTotalLength() / 4); const q = new DOMPoint(p.x, p.y).matrixTransform((n as SVGGraphicsElement).getScreenCTM()!); return { x: q.x, y: q.y }; });
    await page.mouse.click(midpoint.x, midpoint.y);
    await expect(edge).toHaveAttribute('aria-pressed', 'true');
    expect(await edge.evaluate(n => parseFloat(getComputedStyle(n).strokeWidth))).toBeGreaterThanOrEqual(12);
    const chosen = await page.locator('#component-select').inputValue();
    await inspectorSection(page); const field = page.locator('.inspector-panel input[type=number]').first();
    await field.fill('2');
    const other = page.locator('.edge-hit').last();
    await other.evaluate(n => n.dispatchEvent(new MouseEvent('click', { bubbles: true })));
    await expect(page.locator('#component-select')).toHaveValue(chosen);
    await expect(page.locator('.notice')).toContainText('Apply or discard component changes');
    await expect(edge).toHaveAttribute('aria-pressed', 'true');
    await page.getByRole('button', { name: 'Discard changes', exact: true }).last().click();
});
test('blank-space pan, cancel, wheel zoom, Fit and Explorer reveal preserve one graph and model bytes', async ({ page }) => {
    const model = fixture('all-kinds');
    await load(page, model);
    await expect(page.getByText('Canvas tools', { exact: true })).toHaveCount(0);
    await expect(page.locator('#flow-select')).toHaveCount(0);
    await expect(page.locator('.canvas-camera button')).toHaveCount(4);
    const canvas = page.locator('.diagram-scroll');
    const before = await page.locator('.architecture-graph').evaluate(n => ({ viewBox: n.getAttribute('viewBox'), count: n.querySelectorAll('.graph-node').length, paths: [...n.querySelectorAll('.edge')].map(p => p.getAttribute('d')) }));
    await page.getByRole('button', { name: 'Actual size 100%', exact: true }).click();
    const box = (await canvas.boundingBox())!;
    await canvas.evaluate(n => { n.scrollLeft = 100; n.scrollTop = 100; });
    const origin = await canvas.evaluate(n => [n.scrollLeft, n.scrollTop]);
    await page.mouse.move(box.x + 12, box.y + box.height - 40);
    await page.mouse.down();
    await page.mouse.move(box.x + 42, box.y + box.height - 70);
    await expect(canvas).toHaveAttribute('data-panning', 'true');
    await page.mouse.up();
    await expect(canvas).not.toHaveAttribute('data-panning', 'true');
    const after = await canvas.evaluate(n => [n.scrollLeft, n.scrollTop]);
    expect(after[0]).toBeLessThan(origin[0]!);
    await expect.poll(async () => (await canvas.evaluate(n => n.scrollTop))).toBeGreaterThan(origin[1]!);
    await page.mouse.move(box.x + 10, box.y + box.height - 40);
    await page.mouse.down();
    await canvas.evaluate(n => n.dispatchEvent(new PointerEvent('pointercancel', { pointerId: 1, bubbles: true })));
    await page.mouse.up();
    await expect(canvas).not.toHaveAttribute('data-panning', 'true');
    await page.getByRole('button', { name: 'Fit to view', exact: true }).click();
    const fit = parseFloat((await page.locator('.zoom-level').textContent())!);
    expect(fit).toBeLessThanOrEqual(100);
    await page.getByRole('button', { name: 'Actual size 100%', exact: true }).click();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.keyboard.down('Alt');
    await page.mouse.wheel(0, -100);
    await page.keyboard.up('Alt');
    expect(parseFloat((await page.locator('.zoom-level').textContent())!)).toBeGreaterThan(100);
    await page.getByRole('button', { name: 'Fit to view', exact: true }).click();
    const target = model.components.at(-1)!;
    await page.locator(`button[data-explorer-id="${target.id}"]`).click();
    const node = (await page.locator(`.graph-node[data-component-id="${target.id}"] .node-surface`).boundingBox())!;
    const visible = (await canvas.boundingBox())!;
    expect(node.x).toBeGreaterThanOrEqual(visible.x - 1);
    expect(node.x + node.width).toBeLessThanOrEqual(visible.x + visible.width + 1);
    const final = await page.locator('.architecture-graph').evaluate(n => ({ viewBox: n.getAttribute('viewBox'), count: n.querySelectorAll('.graph-node').length, paths: [...n.querySelectorAll('.edge')].map(p => p.getAttribute('d')) }));
    expect(final).toEqual(before);
});
test('real particles stay on shared curves through pan/zoom and panel resize; paused state and reset are stable', async ({ page }) => {
    const model = JSON.parse(readFileSync('docs/verification/host-approved/repository-v2.architecture.json', 'utf8')) as Architecture;
    await load(page, model);
    await page.locator('#playback-speed').selectOption('0.5');
    await page.locator('#run').click();
    await page.waitForFunction(() => { if (!document.querySelector('.flow-particle:not([display="none"])'))
        return false; (document.querySelector('#playback-action[data-action=pause]') as HTMLButtonElement).click(); if (document.querySelector('.flow-particle:not([display="none"])')) return true; (document.querySelector('#playback-action[data-action=resume]') as HTMLButtonElement).click(); return false; });
    await expect(page.locator('.architecture-graph')).not.toHaveAttribute('data-moving', '');
    await expect(page.locator('.graph-node[data-state=warning] .warning:visible')).toHaveCount(await page.locator('.graph-node[data-state=warning]').count());
    const check = async (): Promise<void> => {
        const distances = await page.locator('.flow-particle:not([display="none"])').evaluateAll(nodes => nodes.map(n => {
            const id = n.getAttribute('data-edge-id');
            const path = [...document.querySelectorAll<SVGPathElement>('.edge')].find(p => p.getAttribute('data-visualization-id') === id)!;
            const transform = n.getAttribute('transform')!.match(/translate\(([-\d.]+),([-\d.]+)\)/)!;
            const x = Number(transform[1]), y = Number(transform[2]);
            const length = path.getTotalLength();
            let nearest = Infinity;
            for (let i = 0; i <= 500; i++) {
                const p = path.getPointAtLength(length * i / 500);
                nearest = Math.min(nearest, Math.hypot(x - p.x, y - p.y));
            }
            return nearest;
        }));
        expect(distances.length).toBeGreaterThan(0);
        expect(Math.max(...distances)).toBeLessThan(2);
    };
    await check();
    const pose = await page.locator('#flow-replay').getAttribute('data-presentation-ms');
    await page.getByRole('button', { name: 'Actual size 100%', exact: true }).click();
    await page.getByRole('button', { name: 'Zoom in', exact: true }).click();
    await page.getByRole('button', { name: 'Expand Inspector', exact: true }).click();
    await page.getByRole('separator', { name: 'Resize Inspector', exact: true }).focus();
    await page.keyboard.press('Shift+ArrowLeft');
    await page.getByRole('button', { name: 'Collapse Simulation', exact: true }).click();
    await check();
    await expect(page.locator('#flow-replay')).toHaveAttribute('data-presentation-ms', pose!);
    await page.locator('#playback-action[data-action=resume]').click();
    await page.getByRole('button', { name: 'Fit to view', exact: true }).click();
    await page.locator('#show-results').click();
    const queue = page.locator('.graph-card[data-card-id=order_queue]');
    await expect(queue.locator('.node-state')).toHaveText('○ Idle');
    await expect(queue.locator('.node-secondary')).toContainText('Rejected so far 19');
    await expect(queue.locator('.node-metric-value')).toHaveText('0 / 100');
    expect(await page.locator('.flow-particle').count()).toBeLessThanOrEqual(128);
    await clickMore(page, '#reset-playback');
    await expect(page.locator('.flow-particle:not([display="none"])')).toHaveCount(0);
    await clickMore(page, '#reset');
    expect(await page.locator('.flow-particle').count()).toBe(0);
});
test('development resize transitions have no ResizeObserver warning, including moving playback and reduced motion', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.evaluate(() => { (globalThis as typeof globalThis & {
        resizeErrors: string[];
    }).resizeErrors = []; addEventListener('error', e => (globalThis as typeof globalThis & {
        resizeErrors: string[];
    }).resizeErrors.push(e.message)); });
    await page.locator('#run').click();
    await expect(page.locator('#flow-replay')).toHaveAttribute('data-state', 'playing');
    for (let i = 0; i < 2; i++)
        for (const [width, height] of [[1280, 720], [1024, 768], [390, 844], [1440, 900]]) {
            await page.setViewportSize({ width: width!, height: height! });
            await page.waitForTimeout(80);
        }
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(page.locator('#flow-replay')).toHaveAttribute('data-state', 'completed');
    await expect(page.locator('.flow-particle:not([display="none"])')).toHaveCount(0);
    await expect(page.locator('.node-metric-value').filter({ hasText: '—' })).toHaveCount(0);
    expect(errors).toEqual([]);
    expect(await page.evaluate(() => (globalThis as typeof globalThis & {
        resizeErrors: string[];
    }).resizeErrors)).toEqual([]);
});
test('edge keyboard access works before Run and selection survives preparation but clears on Escape/model replacement', async ({ page }) => {
    const publish = page.locator('.edge-hit[data-edge-id="step:http_flow:step_publish"]');
    await publish.focus();
    await page.keyboard.press('Enter');
    await expect(publish).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('.edge-selection')).toContainText('step:http_flow:step_publish');
    await page.locator('#run').click();
    await expect(page.locator('#show-results')).toBeEnabled();
    await expect(page.locator('#replay-edge')).toHaveValue('step:http_flow:step_publish');
    await page.locator('.diagram-scroll').focus();
    await page.keyboard.press('Escape');
    await expect(page.locator('.edge-selection')).toBeEmpty();
    await expect(page.locator('.edge-hit[aria-pressed=true]')).toHaveCount(0);
    await clickMore(page, '#reset');
    await publish.focus();
    await page.keyboard.press('Enter');
    await load(page, fixture('http-fixed'));
    await expect(page.locator('.edge-selection')).toBeEmpty();
    await expect(page.locator('.edge-hit[aria-pressed=true]')).toHaveCount(0);
    const first = page.locator('.edge-hit[tabindex="0"]');
    await expect(first).toHaveCount(1);
    await first.focus();
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('.edge-hit[aria-pressed=true]')).toBeFocused();
});

test('Client sends and receives HTTP requests and resets its saved totals', async ({ page }) => {
    const model = JSON.parse(readFileSync('website/models/synchronous-api.json', 'utf8')) as Architecture;
    await load(page, model);
    const client = page.locator('.client');
    await expect(client.locator('.client-rate')).toHaveText('80 req/s');
    await expect(page.locator('.graph-node')).toHaveCount(2);
    await page.locator('#run').click();
    for (const direction of ['1', '-1']) {
        await page.waitForFunction(dir => !!document.querySelector(`.flow-particle[data-edge-id="client:order_api"][data-direction="${dir}"]:not([display="none"])`), direction);
    }
    await page.locator('#show-results').click();
    await expect(client.locator('.client-count')).toHaveText(['0', '79', '0']);
    await expect(client).toContainText('Final HTTP p95 10 ms');
    await clickMore(page, '#reset');
    await expect(client.locator('.client-count')).toHaveText(['—', '—', '—']);
    await expect(client).not.toContainText('10 ms');
});

test('Client aggregates multiple workloads and connects once per distinct entry', async ({ page }) => {
    const model = JSON.parse(readFileSync('website/models/synchronous-api.json', 'utf8')) as Architecture;
    model.components.push({ ...model.components[0]!, id: 'second', label: 'Second API' });
    model.flows.push({ id: 'second_flow', entryComponentId: 'second', steps: [] });
    (model.workloads as Architecture['workloads'][number][]).push({ ...model.workloads[0]!, id: 'other', entryId: 'second' },
        { ...model.workloads[0]!, id: 'more' });
    await load(page, model);
    await expect(page.locator('.client-rate')).toHaveText('240 req/s');
    await expect(page.locator('.edge[data-visualization-id^="client:"]')).toHaveCount(2);
});

test('steps between the same two components share one line and stay selectable one by one', async ({ page }) => {
    const model = fixture('http-fixed');
    const flow = model.flows[0]!; const first = flow.steps[0]!;
    flow.steps = [first, { ...first, id: 'second_step' }, { ...first, id: 'third_step' }];
    model.review = { status: 'draft', approvedAt: null, approvedModelHash: null };
    await load(page, model);
    // Edge counters need one run of the unapproved model.
    await page.locator('#run').click();
    await expect(page.locator('#show-results')).toBeEnabled();
    await page.locator('#show-results').click();
    await expect(page.locator('.edge-hit')).toHaveCount(2);
    const line = page.locator(`.edge-hit[aria-label^="${flow.entryComponentId} → "]`);
    await expect(line).toHaveAttribute('aria-label', `${flow.entryComponentId} → ${first.targetId}: 3 × invoke`);
    await line.evaluate(n => n.dispatchEvent(new MouseEvent('click', { bubbles: true })));
    await expect(line).toHaveAttribute('aria-pressed', 'true');
    const third = `step:${flow.id}:third_step`;
    await expect(page.locator('#replay-edge option')).toHaveCount(3);
    await inspectorSection(page, 'Detailed counters and sampled events'); await page.locator('#replay-edge').selectOption(third);
    await expect(page.locator('.edge-selection')).toContainText(third);
    await expect(line).toHaveAttribute('aria-pressed', 'true');
});
