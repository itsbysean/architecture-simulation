import { buildSync } from 'esbuild';
import { readFileSync } from 'node:fs';
import { createContext, runInContext } from 'node:vm';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { canonicalJson, encodeVisualization, fileHash, isVisualizationData, modelHash, visualizationMatchesResult } from '@architecture-simulation/contract';
import type { Architecture } from '@architecture-simulation/contract';
import { runSimulation } from '../../packages/engine/src/index';
import { fixture, single, visualize } from '../helpers/visualization';
import type { WorkerCommand, WorkerResponse } from '../../packages/viewer/src/protocol';
import { VisualizationReceiver } from '../../packages/viewer/src/visualization-transport';

afterEach(() => vi.useRealTimers());
const historical = JSON.parse(readFileSync(new URL('../../docs/verification/host-approved/v2-artifact-verification.json', import.meta.url), 'utf8')) as { cases: { name: string; modelHash: string; resultSha256: string }[] };

describe('approved M8 model regressions', () => {
  it.each(['prompt-v1', 'repository-v1', 'repository-v2'])('%s preserves approved result bytes and deterministic display data', name => {
    const model = JSON.parse(readFileSync(new URL(`../../docs/verification/host-approved/${name}.architecture.json`, import.meta.url), 'utf8')) as Architecture;
    const recorded = historical.cases.find(item => item.name === name)!;
    const a = visualize(model, {}, 1); const b = visualize(model, {}, 10000); const capped = visualize(model, { maxBytes: 32768, eventsPerRoot: 1 });
    expect(modelHash(model)).toBe(recorded.modelHash);
    for (const run of [a, b, capped]) {
      expect(fileHash(canonicalJson(run.result))).toBe(recorded.resultSha256);
      expect(canonicalJson(run.result)).toBe(canonicalJson(runSimulation(model)));
      expect(isVisualizationData(run.data) && visualizationMatchesResult(run.data, run.result)).toBe(true);
      expect(run.simulation.retainedWork).toBe(0);
    }
    expect(encodeVisualization(a.data)).toEqual(encodeVisualization(b.data));
  });
});

const workerSource = buildSync({ entryPoints: ['packages/viewer/src/worker.ts'], bundle: true, write: false, platform: 'browser', format: 'iife', target: 'es2023' }).outputFiles[0]!.text;
function worker(acknowledge = true) {
  const messages: WorkerResponse[] = []; const sentAt: number[] = []; let sequence = 0;
  const surface: { onmessage?: (event: { data: unknown }) => void; postMessage: (message: WorkerResponse, transfer?: ArrayBuffer[]) => void } = {
    postMessage(message, transfer) {
      const copy = structuredClone(message, { transfer: transfer ?? [] }); messages.push(copy); sentAt.push(Date.now());
      if (acknowledge && copy.type === 'VISUALIZATION_CHUNK') setTimeout(() => send({ type: 'VISUALIZATION_ACK', index: copy.chunk.index }), 0);
    }
  };
  type CommandBody = WorkerCommand extends infer C ? C extends WorkerCommand ? Omit<C, 'protocolVersion' | 'runId' | 'sequence'> : never : never;
  const send = (body: CommandBody): void => {
    const json = JSON.stringify({ ...body, protocolVersion: '1.0.0', runId: 'test', sequence: ++sequence });
    runInContext(`globalThis.onmessage({data:JSON.parse(${JSON.stringify(json)})})`, context);
  };
  const context = createContext(Object.assign(surface, { setTimeout, clearTimeout, TextEncoder, TextDecoder, Uint8Array, ArrayBuffer, performance: { now: () => Date.now() } }));
  runInContext(workerSource, context);
  return { messages, sentAt, send };
}

describe('actual bundled Worker adapter', () => {
  it('sends canonical completion first, then validated data, and cleans up after acknowledgements', async () => {
    vi.useFakeTimers(); const model = single('async-fixed'); const testWorker = worker();
    testWorker.send({ type: 'INIT', model }); testWorker.send({ type: 'RUN' }); await vi.runAllTimersAsync();
    const terminal = testWorker.messages.find(message => message.type === 'COMPLETED')!;
    expect(terminal.type).toBe('COMPLETED'); if (terminal.type !== 'COMPLETED') return;
    expect(terminal.visualizationPending).toBe(true); expect(canonicalJson(terminal.result)).toBe(canonicalJson(runSimulation(model)));
    const start = testWorker.messages.find(message => message.type === 'VISUALIZATION_START')!;
    expect(start.type).toBe('VISUALIZATION_START'); if (start.type !== 'VISUALIZATION_START') return;
    expect(start.sequence).toBeGreaterThan(terminal.sequence);
    const receiver = new VisualizationReceiver(start.manifest, terminal.result); let data;
    for (const message of testWorker.messages) if (message.type === 'VISUALIZATION_CHUNK') data = receiver.accept(message.chunk);
    expect(canonicalJson(data)).toBe(canonicalJson(visualize(model).data)); expect(vi.getTimerCount()).toBe(0);
    expect(testWorker.messages.some(message => message.type === 'ERROR')).toBe(false);
  });
  it('can disable collection without changing results or adding a handoff', async () => {
    vi.useFakeTimers(); const model = single(); const testWorker = worker();
    testWorker.send({ type: 'INIT', model, visualization: false }); testWorker.send({ type: 'RUN' }); await vi.runAllTimersAsync();
    const last = testWorker.messages.at(-1)!; expect(last.type).toBe('COMPLETED');
    if (last.type === 'COMPLETED') { expect(last.visualizationPending).toBe(false); expect(last.result).toEqual(runSimulation(model)); }
    expect(testWorker.messages.some(message => message.type.startsWith('VISUALIZATION_'))).toBe(false);
  });
  it('bounds unacknowledged chunks and times out display without losing the canonical result', async () => {
    vi.useFakeTimers(); const model = fixture('all-kinds'); model.simulation.durationMs = 1000; model.workloads[0]!.traffic = { kind: 'constant', rps: 1000 };
    const testWorker = worker(false); testWorker.send({ type: 'INIT', model }); testWorker.send({ type: 'RUN' });
    await vi.advanceTimersByTimeAsync(4999);
    expect(testWorker.messages.filter(message => message.type === 'VISUALIZATION_CHUNK')).toHaveLength(2);
    const canonical = testWorker.messages.find(message => message.type === 'COMPLETED'); expect(canonical?.type).toBe('COMPLETED');
    const startAt = testWorker.sentAt[testWorker.messages.findIndex(message => message.type === 'VISUALIZATION_START')]!;
    const chunkTimes = testWorker.messages.flatMap((message, index) => message.type === 'VISUALIZATION_CHUNK' ? [testWorker.sentAt[index]!] : []);
    expect(chunkTimes[1]! - chunkTimes[0]!).toBeGreaterThanOrEqual(100);
    await vi.advanceTimersByTimeAsync(startAt + 5000 - Date.now());
    expect(testWorker.messages.at(-1)).toMatchObject({ type: 'VISUALIZATION_UNAVAILABLE', reason: 'timeout' });
    expect(testWorker.messages.some(message => message.type === 'ERROR')).toBe(false); expect(vi.getTimerCount()).toBe(0);
  });
});
