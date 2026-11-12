/* global MutationObserver, Element, HTMLProgressElement, document */
import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium, firefox, webkit, expect } from '@playwright/test';

const root = resolve('.'); const base = join(root, 'artifacts/host-acceptance');
const cli = join(root, 'skills/architecture-simulation/scripts/psim.mjs');
const guard = join(root, 'tests/helpers/network-denied.mjs');
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const publishedV2 = process.argv.includes('--published-v2');
const cases = [
  { name: 'prompt-v1', directory: join(base, 'published/prompt/v0001'), reviewed: true },
  { name: 'repository-v1', directory: join(base, 'published/repository/v0001'), reviewed: true },
  { name: 'repository-v2', directory: join(base, publishedV2 ? 'published/repository/v0002' : 'review-v2'), reviewed: publishedV2 }
];
const evidence = join(base, publishedV2 ? 'v2-browser-evidence' : 'browser-evidence'); mkdirSync(evidence, { recursive: true });
const report = { node: process.version, cliSha256: sha(readFileSync(cli)), cases: [], browsers: [], failures: [] };
const execute = (args, runtime = process.execPath) => {
  const result = spawnSync(runtime, ['--import', guard, cli, ...args], { encoding: 'utf8', maxBuffer: 20 * 1024 * 1024, timeout: 30000, env: { ...process.env, NODE_PATH: '' } });
  assert.equal(result.status, 0, result.stderr || result.stdout);
  assert.ok(!result.stderr.includes('PSIM_TEST_NETWORK_DENIED')); return result.stdout;
};
function verifyV1Files() {
  const manifest = JSON.parse(readFileSync('docs/verification/host-approved/v1-file-hashes.json', 'utf8'));
  for (const file of manifest.files) { const bytes = readFileSync(join(base, 'published', file.path)); assert.equal(sha(bytes), file.sha256); assert.equal(bytes.length, file.bytes); }
  return manifest.files.map(file => ({ path: file.path, sha256: file.sha256, unchanged: true }));
}
const scratch = mkdtempSync(join(realpathSync(tmpdir()), 'psim-approved-offline-'));
try {
  report.v1Before = verifyV1Files();
  for (const entry of cases) {
    entry.input = join(entry.directory, 'architecture.json'); entry.html = join(entry.directory, 'simulation.html');
    entry.text = readFileSync(entry.input, 'utf8'); entry.model = JSON.parse(entry.text);
    const validation = JSON.parse(execute(['validate', '--input', entry.input, '--json']));
    assert.equal(validation.data.reviewStatus, entry.reviewed ? 'approved' : 'draft');
    const source = readFileSync(entry.html, 'utf8');
    const payload = /<script id="psim-model" type="application\/octet-stream" data-file-hash="([a-f0-9]{64})" data-model-hash="([a-f0-9]{64})">([A-Za-z0-9+/=]*)<\/script>/.exec(source);
    assert.ok(payload); assert.equal(Buffer.from(payload[3], 'base64').toString('utf8'), entry.text);
    assert.equal(payload[1], sha(Buffer.from(entry.text))); assert.equal(payload[2], validation.data.modelHash);
    const expected = execute(['run', '--input', entry.input]); assert.equal(execute(['run', '--input', entry.input]), expected);
    const runtimes = [process.version];
    if (process.env.PSIM_NODE26) { assert.ok(existsSync(process.env.PSIM_NODE26)); assert.equal(execute(['run', '--input', entry.input], process.env.PSIM_NODE26), expected); runtimes.push('Node26'); }
    entry.expected = expected; entry.result = JSON.parse(expected);
    entry.resultsPath = entry.reviewed ? join(base, `${entry.name}.approved-results.json`) : join(entry.directory, 'results.json');
    writeFileSync(entry.resultsPath, expected);
    const rebuilt = join(scratch, `${entry.name}-rebuilt.html`); execute(['build', '--input', entry.input, '--output', rebuilt]);
    assert.equal(readFileSync(rebuilt, 'utf8'), source);
    entry.moved = join(scratch, `${entry.name}-alone.html`); copyFileSync(entry.html, entry.moved);
    report.cases.push({ name: entry.name, modelHash: validation.data.modelHash, reviewStatus: validation.data.reviewStatus, approvedInputEqualsEmbeddedBytes: true, htmlRebuildByteIdentical: true, resultSha256: sha(expected), resultReplayByteIdentical: true, runtimes, http: entry.result.http, e2e: entry.result.e2e, messages: entry.result.messages, brokers: entry.result.brokers });
  }
  for (const [name, browserType] of Object.entries({ chromium, firefox, webkit })) {
    const browser = await browserType.launch();
    try {
      for (const entry of cases) {
        const context = await browser.newContext({ offline: true, viewport: { width: 1440, height: 1000 }, acceptDownloads: true });
        try {
          const page = await context.newPage(); const communications = []; const errors = [];
          const allowed = pathToFileURL(entry.moved).href;
          context.on('request', request => { if (request.url() !== allowed && !/^(data:|blob:)/.test(request.url())) communications.push(request.url()); });
          page.on('websocket', socket => communications.push(socket.url())); page.on('pageerror', error => errors.push(error.message));
          page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
          const began = Date.now(); await page.goto(allowed); await expect(page.locator('#run-state')).toHaveAttribute('data-state', 'ready'); const readyMs = Date.now() - began;
          await expect(page.getByRole('heading', { name: entry.model.title, exact: true })).toBeVisible();
          await expect(page.locator('.model-metadata')).toHaveAttribute('data-review', entry.reviewed ? 'approved' : 'draft');
          await expect(page.locator('.graph-node')).toHaveCount(entry.model.components.length);
          for (const [index, component] of entry.model.components.entries()) {
            await page.locator('#component-select').selectOption(component.id);
            const form = page.getByRole('form', { name: 'Component parameters', exact: true });
            for (const [key, value] of Object.entries(component.config)) {
              if (key === 'queueCapacity' && component.kind === 'message-consumer') { await expect(form.getByText('Waiting capacity: 0 (fixed).', { exact: true })).toBeVisible(); continue; }
              if (typeof value === 'number') await expect(form.locator(`input[name="/components/${index}/config/${key}"]`)).toHaveValue(String(value));
              else if (value && typeof value === 'object' && value.kind === 'fixed') await expect(form.locator(`input[name="/components/${index}/config/${key}/valueMs"]`)).toHaveValue(String(value.valueMs));
            }
          }
          await page.evaluate(() => {
            globalThis.psimObservation = { states: [], progress: [], captionUpdates: 0 };
            new MutationObserver(records => {
              for (const record of records) {
                if (record.target instanceof Element && record.target.id === 'run-state' && record.attributeName === 'data-state') globalThis.psimObservation.states.push(record.target.getAttribute('data-state'));
                if (record.target instanceof HTMLProgressElement) globalThis.psimObservation.progress.push(record.target.value);
                if (record.target instanceof Element && record.target.matches('.node-metrics')) globalThis.psimObservation.captionUpdates++;
              }
            }).observe(document.getElementById('app'), { subtree: true, childList: true, attributes: true, attributeFilter: ['value', 'data-state'] });
          });
          async function runAndExport() {
            await page.locator('#run').click(); await expect(page.getByRole('button', { name: 'Export results JSON', exact: true })).toBeEnabled();
            const pending = page.waitForEvent('download'); await page.getByRole('button', { name: 'Export results JSON', exact: true }).click();
            const download = await pending; const text = readFileSync(await download.path(), 'utf8'); assert.equal(text, entry.expected);
          }
          await runAndExport(); const metrics = {};
          for (const [scope, label] of [['http', 'HTTP'], ['e2e', 'Root E2E']]) {
            await page.getByRole('radio', { name: label, exact: true }).check();
            const expected = entry.result[scope]; const fields = { Offered: expected.offered, Succeeded: expected.succeeded, Failed: expected.failed, Unfinished: expected.unfinished, 'Success p50': expected.successLatency.p50Us === null ? 'No samples' : `${expected.successLatency.p50Us / 1000} ms`, 'Success p95': expected.successLatency.p95Us === null ? 'No samples' : `${expected.successLatency.p95Us / 1000} ms` };
            for (const [field, value] of Object.entries(fields)) await expect(page.locator('dt').filter({ hasText: new RegExp(`^${field}$`) }).locator('..').locator('dd')).toHaveText(String(value));
            metrics[scope] = fields;
          }
          for (const [field, key] of [['Publish attempts', 'publishAttempts'], ['Accepted copies', 'acceptedCopies'], ['Rejected publishes', 'rejectedPublishes'], ['Completed copies', 'completedCopies'], ['Waiting / reserved copies', 'queuedCopies'], ['In-flight copies', 'inFlightCopies']]) {
            await expect(page.locator('dt').filter({ hasText: field }).locator('..').locator('dd')).toHaveText(String(entry.result.messages[key]));
          }
          if (entry.result.brokers.length) {
            await page.getByText('Broker backlog', { exact: true }).click();
            for (const broker of entry.result.brokers) {
              const row = page.getByRole('table', { name: 'Brokers', exact: true }).getByRole('row').filter({ has: page.getByRole('rowheader', { name: broker.componentId, exact: true }) });
              assert.deepEqual(await row.locator('th, td').allTextContents(), [broker.componentId, broker.acceptedCopies, broker.completedCopies, broker.failedCopies, broker.queuedCopies, broker.inFlightCopies, Number(broker.meanBacklog.toFixed(3)), broker.lag].map(String));
            }
          }
          const modelDownload = page.waitForEvent('download'); await page.getByRole('button', { name: 'Export architecture JSON', exact: true }).click();
          assert.equal(readFileSync(await (await modelDownload).path(), 'utf8'), entry.text);
          const observation = await page.evaluate(() => ({ ...globalThis.psimObservation, activeWebAnimations: document.getAnimations().length }));
          assert.equal(observation.activeWebAnimations, 0); assert.ok(observation.progress.includes(1)); assert.ok(observation.captionUpdates >= entry.model.components.length);
          // WebKit's screenshot helper injects a stylesheet that strict CSP rejects.
          // Keep CSP enforced and audit the app without that diagnostic operation.
          if (name !== 'webkit') await page.screenshot({ path: join(evidence, `${entry.name}-${name}.png`), fullPage: true });
          await page.locator('#reset').click(); await expect(page.locator('#run-state')).toHaveAttribute('data-state', 'ready'); await runAndExport();
          assert.deepEqual(communications, []); assert.deepEqual(errors, []);
          report.browsers.push({ browser: name, browserVersion: browser.version(), model: entry.name, readyMs, offline: true, movedHtmlAlone: true, externalRequests: communications, consoleErrors: errors, inspectorMatchesEveryComponent: true, uiMetrics: metrics, uiMessageCountersAndBrokerTableMatch: true, exactModelExport: true, workerResultMatchesCli: true, resetReplayMatchesCli: true, screenshotCaptured: name !== 'webkit', screenshotLimitation: name === 'webkit' ? 'Screenshot helper injects a CSP-blocked stylesheet; app audit does not take a screenshot or weaken CSP.' : null, visualUpdates: observation, animationScope: 'No continuous request animation by HANDOVER 9.1; aggregate state/progress updates verified.' });
        } finally { await context.close(); }
      }
    } finally { await browser.close(); }
  }
  report.v1After = verifyV1Files(); report.pass = true;
} catch (error) { report.pass = false; report.failures.push(error.message); process.exitCode = 1; }
finally {
  rmSync(scratch, { recursive: true, force: true });
  writeFileSync(`docs/verification/host-approved/${publishedV2 ? 'v2-artifact-verification' : 'artifact-verification'}.json`, JSON.stringify(report, null, 2) + '\n');
}
console.log(JSON.stringify({ pass: report.pass, modelCases: report.cases.length, browserCases: report.browsers.length, failures: report.failures }));
