import { inspectorSection, componentPicker, resultsSection } from '../helpers/studio';
import { toolbarMenu, clickMore } from '../helpers/studio';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { copyFileSync, cpSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { expect, test } from '@playwright/test';
import { canonicalJson, modelHash } from '@architecture-simulation/contract';
import type { Architecture } from '@architecture-simulation/contract';

const require = createRequire(import.meta.url);
const fixture = (name: string): Architecture => JSON.parse(readFileSync(`fixtures/valid/${name}.json`, 'utf8')) as Architecture;
const guard = resolve('tests/helpers/network-denied.mjs');
function cli(executable: string, args: string[], cwd: string): string {
  const result = spawnSync(process.execPath, ['--import', guard, executable, ...args], { cwd, env: { ...process.env, NODE_PATH: '', DO_NOT_TRACK: '1', DISABLE_TELEMETRY: '1' }, encoding: 'utf8', maxBuffer: 20 * 1024 * 1024, timeout: 30000 });
  expect(result.status, result.stderr || result.stdout).toBe(0); expect(result.stderr).not.toContain('ARCHITECTURE_SIMULATION_TEST_NETWORK_DENIED'); return result.stdout;
}

test('installs the Skill, publishes verified pairs, deletes installation, and replays every seed offline', async ({ page, context }) => {
  const directory = mkdtempSync(join(realpathSync(tmpdir()), 'architecture-simulation-installed-')); const opened = mkdtempSync(join(realpathSync(tmpdir()), 'architecture-simulation-alone-'));
  try {
    writeFileSync(join(directory, 'package.json'), '{"private":true}');
    cli(require.resolve('skills/bin/cli.mjs'), ['add', resolve('.'), '--skill', 'architecture-simulation', '--agent', 'codex', '--copy', '--yes', '--json'], directory);
    const isolated = join(directory, 'standalone-skill'); cpSync(join(directory, '.agents/skills/architecture-simulation'), isolated, { recursive: true });
    rmSync(join(directory, '.agents'), { recursive: true }); const executable = join(isolated, 'scripts/architecture-simulation.mjs');
    const cases: { html: string; expected: string; model: Architecture }[] = [];
    for (const [index, seed] of [0, 1, 42, 4294967295].entries()) {
      const model = fixture('all-kinds'); model.simulation.seed = seed; model.simulation.durationMs = 100; model.simulation.drainMs = index === 3 ? 0 : 1000;
      model.workloads[0]!.traffic = index % 3 === 0 ? { kind: 'constant', rps: 500 } : index % 3 === 1 ? { kind: 'ramp', startRps: 100, endRps: 900 } : { kind: 'spike', baseRps: 100, peakRps: 800, startMs: 20, endMs: 80 };
      const stream = model.components.find(component => component.kind === 'event-stream')!;
      if (stream.kind === 'event-stream') { stream.config.partitions = 2; stream.config.partitioning = 'key-hash'; }
      const consumer = model.components.find(component => component.id === 'worker')!;
      if (consumer.kind === 'message-consumer') consumer.config.replicas = index % 2 ? 1 : 4;
      // Automated fixtures simulate completed host approval. Real host acceptance is recorded separately.
      model.assumptions.forEach(assumption => { assumption.accepted = true; }); model.review = { status: 'approved', approvedModelHash: modelHash(model), approvedAt: '2026-11-12T00:00:00Z' };
      const input = join(directory, `model-${index}.json`); writeFileSync(input, canonicalJson(model)); const root = join(directory, `versions-${index}`);
      const expected = cli(executable, ['run', '--input', input], directory); cli(executable, ['publish', '--input', input, '--output-root', root], directory);
      const html = join(opened, `seed-${seed}.html`); copyFileSync(join(root, 'v0001/simulation.html'), html); cases.push({ html, expected, model });
    }
    rmSync(directory, { recursive: true });
    const errors: string[] = []; const communications: string[] = [];
    page.on('pageerror', error => errors.push(error.message)); page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
    const allowedDocuments = new Set(cases.map(entry => pathToFileURL(entry.html).href));
    context.on('request', request => { if (!allowedDocuments.has(request.url()) && !/^(blob:|data:)/.test(request.url())) communications.push(request.url()); }); page.on('websocket', socket => communications.push(socket.url()));
    await context.setOffline(true);
    for (const entry of cases) {
      await page.goto(pathToFileURL(entry.html).href); await expect(page.locator('#run-state')).toHaveAttribute('data-state', 'ready'); await page.locator('#run').click();
      await expect(page.locator('#export-results')).toBeEnabled();
      const download = page.waitForEvent('download'); await toolbarMenu(page, 'Export'); await page.getByRole('button', { name: 'Export results JSON', exact: true }).click();
      expect(readFileSync((await (await download).path())!, 'utf8')).toBe(entry.expected);
      if (entry.model.simulation.seed === 0) {
        await resultsSection(page, 'Consumer replica occupancy');
        const idle = page.getByRole('table', { name: 'Consumer replicas', exact: true }).getByRole('row').filter({ has: page.getByRole('rowheader', { name: 'worker', exact: true }) }).filter({ has: page.getByRole('cell', { name: '2', exact: true }) });
        await expect(idle).toContainText('No message started'); await expect(idle).toContainText('0%');
      }
    }
    expect(errors).toEqual([]); expect(communications).toEqual([]);
  } finally { rmSync(directory, { recursive: true, force: true }); rmSync(opened, { recursive: true, force: true }); }
});

test('resets before partition-owner edits and rebuilds unreviewed JSON through the copied CLI', async ({ page, context }) => {
  const directory = mkdtempSync(join(realpathSync(tmpdir()), 'architecture-simulation-edit-build-'));
  try {
    const installed = join(directory, 'skill'); cpSync(resolve('skills/architecture-simulation'), installed, { recursive: true });
    const executable = join(installed, 'scripts/architecture-simulation.mjs'); const model = fixture('all-kinds'); model.simulation.durationMs = 100;
    model.workloads[0]!.traffic = { kind: 'constant', rps: 1000 };
    const stream = model.components.find(component => component.kind === 'event-stream')!;
    if (stream.kind === 'event-stream') { stream.config.partitions = 2; stream.config.partitioning = 'key-hash'; }
    const consumer = model.components.find(component => component.id === 'worker')!;
    if (consumer.kind === 'message-consumer') { consumer.config.replicas = 4; consumer.config.concurrency = 1; }
    model.assumptions.forEach(assumption => { assumption.accepted = true; }); model.review = { status: 'approved', approvedModelHash: modelHash(model), approvedAt: '2026-11-12T00:00:00Z' };
    const input = join(directory, 'original.json'); writeFileSync(input, canonicalJson(model)); const html = join(directory, 'original.html');
    cli(executable, ['build', '--input', input, '--output', html], directory); await context.setOffline(true);
    await page.goto(pathToFileURL(html).href); await expect(page.locator('#run')).toBeEnabled(); await componentPicker(page); await page.locator('#component-select').selectOption('worker');
    await inspectorSection(page); const replicas = page.getByRole('form', { name: 'Component parameters' }).getByLabel('Instances', { exact: true });
    await page.locator('#run').click(); await expect(page.locator('#export-results')).toBeEnabled(); await expect(replicas).toBeDisabled();
    await clickMore(page, '#reset'); await expect(replicas).toBeEnabled(); await replicas.fill('1'); await page.getByRole('form', { name: 'Component parameters' }).getByRole('button', { name: 'Apply changes', exact: true }).click();
    const exported = page.waitForEvent('download'); await toolbarMenu(page, 'Export'); await page.getByRole('button', { name: 'Export architecture JSON', exact: true }).click();
    const text = readFileSync((await (await exported).path())!, 'utf8'); const draft = JSON.parse(text) as Architecture;
    expect(draft.review).toEqual({ status: 'draft', approvedAt: null, approvedModelHash: null }); expect(modelHash(draft)).not.toBe(modelHash(model));
    const edited = join(directory, 'edited.json'); writeFileSync(edited, text);
    const rejected = spawnSync(process.execPath, [executable, 'publish', '--input', edited, '--output-root', join(directory, 'rejected')], { encoding: 'utf8' }); expect(rejected.status).toBe(2);
    const rebuilt = join(directory, 'rebuilt.html'); cli(executable, ['build', '--input', edited, '--output', rebuilt], directory);
    const expected = cli(executable, ['run', '--input', edited], directory);
    await page.goto(pathToFileURL(rebuilt).href); await expect(page.locator('#run')).toBeEnabled(); await page.locator('#run').click();
    await expect(page.locator('#export-results')).toBeEnabled(); const results = page.waitForEvent('download'); await toolbarMenu(page, 'Export'); await page.getByRole('button', { name: 'Export results JSON', exact: true }).click();
    expect(readFileSync((await (await results).path())!, 'utf8')).toBe(expected);
  } finally { rmSync(directory, { recursive: true, force: true }); }
});
