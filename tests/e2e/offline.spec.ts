import { toolbarMenu, clickMore } from '../helpers/studio';
import { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { expect, test } from '@playwright/test';
import { buildHtml } from '../../packages/builder/src/index';
import { canonicalJson } from '@architecture-simulation/contract';
import type { Architecture } from '@architecture-simulation/contract';
import { runSimulation } from '../../packages/engine/src/index';

test('moves HTML alone and runs/imports/exports offline under strict CSP', async ({ page, context }, testInfo) => {
  const directory = mkdtempSync(join(tmpdir(), 'architecture-simulation-offline-')); const copied = mkdtempSync(join(tmpdir(), 'architecture-simulation-moved-'));
  try {
    const model = JSON.parse(readFileSync('fixtures/valid/async-fixed.json', 'utf8')) as Architecture;
    model.title = '</script><img src="https://attacker.invalid/x" onerror="globalThis.pwned=1">\u2028\u2029';
    model.components[0]!.label = '<svg onload="alert(1)">';
    const text = JSON.stringify(model, null, 2) + '\n'; const source = join(directory, 'simulation.html');
    writeFileSync(source, buildHtml(text)); copyFileSync(source, join(copied, 'alone.html')); rmSync(directory, { recursive: true });
    const requests: string[] = []; const errors: string[] = [];
    page.on('request', request => { if (/^(https?|wss?):/.test(request.url())) requests.push(request.url()); });
    page.on('websocket', socket => requests.push(socket.url()));
    page.on('pageerror', error => errors.push(error.message)); page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
    await context.setOffline(true);
    const started = Date.now(); await page.goto(pathToFileURL(join(copied, 'alone.html')).href);
    await expect(page.locator('#run-state')).toHaveAttribute('data-state', 'ready'); const readyMs = Date.now() - started; expect(readyMs).toBeLessThanOrEqual(2000);
    writeFileSync(testInfo.outputPath('offline-startup.json'), JSON.stringify({ browser: testInfo.project.name, readyMs, limitMs: 2000, htmlBytes: readFileSync(join(copied, 'alone.html')).byteLength, offline: true, scheme: 'file' }));
    await expect(page.getByRole('heading', { name: model.title, exact: true })).toBeVisible();
    expect(await page.evaluate(() => Object.hasOwn(globalThis, 'pwned'))).toBe(false);
    await page.locator('#run').click(); await expect(page.locator('#export-results')).toBeEnabled();
    const download = page.waitForEvent('download'); await toolbarMenu(page, 'Export'); await page.getByRole('button', { name: 'Export results JSON', exact: true }).click();
    expect(readFileSync((await (await download).path())!, 'utf8')).toBe(canonicalJson(runSimulation(model)));
    const exported = page.waitForEvent('download'); await toolbarMenu(page, 'Export'); await page.getByRole('button', { name: 'Export architecture JSON', exact: true }).click();
    expect(readFileSync((await (await exported).path())!, 'utf8')).toBe(text);
    await clickMore(page, '#reset');
    await page.locator('#import-model').setInputFiles({ name: 'roundtrip.json', mimeType: 'application/json', buffer: Buffer.from(text) });
    await expect(page.locator('#run')).toBeEnabled();
    expect(requests).toEqual([]); expect(errors).toEqual([]);
  } finally { rmSync(directory, { recursive: true, force: true }); rmSync(copied, { recursive: true, force: true }); }
});

test('blocks a tampered embedded payload before creating a Worker', async ({ page }) => {
  const directory = mkdtempSync(join(tmpdir(), 'architecture-simulation-tamper-'));
  try {
    const text = readFileSync('fixtures/valid/http-fixed.json', 'utf8');
    const html = buildHtml(text).replace(/data-file-hash="[a-f0-9]{64}"/, `data-file-hash="${'0'.repeat(64)}"`);
    writeFileSync(join(directory, 'tampered.html'), html); const workers: string[] = []; page.on('worker', worker => workers.push(worker.url()));
    await page.goto(pathToFileURL(join(directory, 'tampered.html')).href);
    await expect(page.getByText('The embedded model is invalid or its integrity check failed. Simulation is blocked.', { exact: true })).toBeVisible(); expect(workers).toEqual([]);
  } finally { rmSync(directory, { recursive: true, force: true }); }
});
