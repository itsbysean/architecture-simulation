import { buildSync } from 'esbuild';
import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { canonicalJson, encodeVisualization } from '@architecture-simulation/contract';
import type { Architecture } from '@architecture-simulation/contract';
import type { WorkerController } from '../../packages/viewer/src/controller';
import type { VisualizationReceipt } from '../../packages/viewer/src/visualization-transport';
import { visualize } from '../helpers/visualization';

const workerSource = buildSync({ entryPoints: ['packages/viewer/src/worker.ts'], bundle: true, write: false, platform: 'browser', format: 'iife', target: 'es2023' }).outputFiles[0]!.text;
const harness = buildSync({ stdin: { contents: "export { WorkerController } from './packages/viewer/src/controller'; export { canonicalJson, fileHash } from '@architecture-simulation/contract';", resolveDir: process.cwd() }, bundle: true, write: false, platform: 'browser', format: 'iife', globalName: 'ArchitectureSimulationVisualization', target: 'es2023' }).outputFiles[0]!.text;

test('native Blob Worker display data matches Node for the three approved models', async ({ page }) => {
  const errors: string[] = []; page.on('pageerror', error => errors.push(error.message));
  await page.goto('/'); await page.addScriptTag({ content: harness });
  for (const name of ['prompt-v1', 'repository-v1', 'repository-v2']) {
    const model = JSON.parse(readFileSync(`docs/verification/host-approved/${name}.architecture.json`, 'utf8')) as Architecture;
    const expected = visualize(model); const encoded = encodeVisualization(expected.data);
    const actual = await page.evaluate(({ model, source }) => new Promise<{ result: string; displayHash: string; retainedEvents: number }>((resolve, reject) => {
      const api = (globalThis as typeof globalThis & { ArchitectureSimulationVisualization: { WorkerController: typeof WorkerController; canonicalJson: typeof canonicalJson; fileHash: (text: string) => string } }).ArchitectureSimulationVisualization;
      let result = ''; const timer = setTimeout(() => { controller.dispose(); reject(new Error('Display handoff timed out.')); }, 8000);
      const controller = new api.WorkerController(source, (state, message) => {
        if (state === 'error') { clearTimeout(timer); controller.dispose(); reject(new Error('Worker error.')); }
        if (message?.type === 'COMPLETED') result = api.canonicalJson(message.result);
      }, undefined, (receipt: VisualizationReceipt) => {
        if (receipt.status === 'ready') {
          clearTimeout(timer); const displayHash = api.fileHash(api.canonicalJson(receipt.data)); const retainedEvents = receipt.data.events.length;
          controller.dispose(); resolve({ result, displayHash, retainedEvents });
        } else if (receipt.status === 'unavailable') { clearTimeout(timer); controller.dispose(); reject(new Error(receipt.reason)); }
      });
      controller.configure(model, true);
    }), { model, source: workerSource });
    expect(actual.result).toBe(canonicalJson(expected.result)); expect(actual.displayHash).toBe(encoded.manifest.sha256); expect(actual.retainedEvents).toBe(expected.data.events.length);
  }
  expect(errors).toEqual([]);
});
