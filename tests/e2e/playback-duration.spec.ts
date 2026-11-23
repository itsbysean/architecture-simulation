import { toolbarMenu, clickMore } from '../helpers/studio';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { expect, test } from '@playwright/test';
import { canonicalJson, fileHash } from '@architecture-simulation/contract';
import type { Architecture } from '@architecture-simulation/contract';
import { buildHtml } from '../../packages/builder/src/index';
import { runSimulation } from '../../packages/engine/src/index';

// Explicit opt-in: these measure real wall playback, including 143–182s at 1×.
// Normal functional suites neither skip cases nor spend minutes on duration measurement.
if (process.env['ARCHITECTURE_SIMULATION_MEASURE_PLAYBACK'] === '1') {
  test.use({ reducedMotion: 'no-preference', viewport: { width: 1920, height: 1200 } });
  for (const name of ['prompt-v1', 'repository-v1', 'repository-v2']) for (const speed of [1, 2, 4, 8]) test(`${name} real wall playback at ${speed}x`, async ({ page, context }, info) => {
    test.setTimeout(240000);
    const text = readFileSync(`docs/verification/host-approved/${name}.architecture.json`, 'utf8'); const model = JSON.parse(text) as Architecture; const expected = runSimulation(model);
    const html = buildHtml(text); const file = info.outputPath('simulation.html'); writeFileSync(file, html);
    const errors: string[] = []; const external: string[] = [];
    page.on('pageerror', error => errors.push(error.message)); page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
    page.on('request', request => { if (/^(https?|wss?):/.test(request.url())) external.push(request.url()); });
    await page.addInitScript(() => {
      const probe: { start?: number; end?: number; duration?: number } = {}; (globalThis as typeof globalThis & { durationProbe: typeof probe }).durationProbe = probe;
      new MutationObserver(() => {
        const node = document.getElementById('flow-replay'); if (!node) return;
        if (node.dataset['state'] === 'playing' && probe.start === undefined) { probe.start = performance.now(); probe.duration = Number(node.dataset['durationMs']); }
        if (node.dataset['state'] === 'completed' && probe.start !== undefined && probe.end === undefined) probe.end = performance.now();
      }).observe(document, { subtree: true, attributes: true, attributeFilter: ['data-state'] });
    });
    await context.setOffline(true); await page.goto(pathToFileURL(file).href); await expect(page.locator('#run-state')).toHaveAttribute('data-state', 'ready');
    await page.getByLabel('Playback speed', { exact: true }).selectOption(String(speed)); await page.locator('#run').click();
    await expect(page.locator('#flow-replay')).toHaveAttribute('data-state', 'playing');
    await expect(page.locator('#export-results')).toBeEnabled();
    await page.waitForFunction(() => document.getElementById('flow-replay')?.dataset['state'] === 'completed', undefined, { timeout: 220000 });
    const measured = await page.evaluate(() => (globalThis as typeof globalThis & { durationProbe: { start: number; end: number; duration: number } }).durationProbe);
    const actualWallMs = measured.end - measured.start; const expectedWallMs = measured.duration / speed;
    expect(Math.abs(actualWallMs - expectedWallMs)).toBeLessThan(Math.max(2500, expectedWallMs * 0.05));
    const finalText = await page.locator('.replay-roots').textContent(); const copies = await page.locator('.replay-copies').textContent();
    await page.locator('#playback-action[data-action=play]').click();
    const showResults = await page.evaluate(async () => {
      const start = performance.now(); (document.getElementById('show-results') as HTMLButtonElement).click(); const handlerMs = performance.now() - start;
      await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
      return { handlerMs, afterTwoFramesMs: performance.now() - start, state: document.getElementById('flow-replay')!.dataset['state'], particles: document.querySelectorAll('.flow-particle').length };
    });
    expect(showResults.state).toBe('completed'); expect(showResults.particles).toBe(0); expect(await page.locator('.replay-roots').textContent()).toBe(finalText);
    await page.emulateMedia({ reducedMotion: 'reduce' }); await clickMore(page, '#reset-playback'); await page.locator('#playback-action[data-action=play]').click();
    await expect(page.locator('#flow-replay')).toHaveAttribute('data-state', 'completed'); await expect(page.locator('.flow-particle')).toHaveCount(0); expect(await page.locator('.replay-roots').textContent()).toBe(finalText);
    const download = page.waitForEvent('download'); await toolbarMenu(page, 'Export'); await page.getByRole('button', { name: 'Export results JSON', exact: true }).click();
    const result = readFileSync((await (await download).path())!, 'utf8'); expect(result).toBe(canonicalJson(expected));
    const directory = join('artifacts', 'm9-task05', 'durations'); mkdirSync(directory, { recursive: true });
    writeFileSync(join(directory, `${name}-${speed}x.json`), JSON.stringify({ recordedAtUtc: new Date().toISOString(), browser: info.project.name, version: context.browser()!.version(), modelHash: model.review.approvedModelHash, resultSha256: fileHash(result), htmlSha256: fileHash(html), configuredArrivalMs: model.simulation.durationMs, drainAllowanceMs: model.simulation.drainMs, simulatedUntilUs: expected.simulatedUntilUs, presentationDurationMs: measured.duration, speed, expectedWallMs, actualWallMs, showResults, reducedMotion: { state: 'completed', spatialParticles: 0, sameFinalCounters: true }, finalText, copies, offline: true, consoleErrors: errors, externalRequests: external }, null, 2) + '\n');
    expect(errors).toEqual([]); expect(external).toEqual([]);
  });
}
