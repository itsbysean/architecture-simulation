import { afterEach, describe, expect, it, vi } from 'vitest';
import { canonicalJson, fileHash, isVisualizationManifest, modelHash, VISUALIZATION_LIMITS } from '@architecture-simulation/contract';
import { fixture, single, visualize } from '../../../tests/helpers/visualization';
import { WorkerController } from '../src/controller';
import type { WorkerCommand, WorkerResponse } from '../src/protocol';
import { VisualizationReceiver, VisualizationSender } from '../src/visualization-transport';

afterEach(() => vi.useRealTimers());

describe('bounded structured-clone display transport', () => {
  it('round-trips display data, limits each chunk and applies a two-chunk credit window', () => {
    const model = fixture('all-kinds'); model.simulation.durationMs = 1000; model.workloads[0]!.traffic = { kind: 'constant', rps: 1000 };
    const run = visualize(model); const sender = new VisualizationSender(run.data); const receiver = new VisualizationReceiver(sender.manifest, run.result);
    expect(sender.manifest.chunks).toBeGreaterThan(2);
    const first = sender.next()!; const second = sender.next()!;
    expect(sender.next()).toBeUndefined(); sender.ack(999); expect(sender.next()).toBeUndefined();
    expect(receiver.accept(structuredClone(first))).toBeUndefined(); sender.ack(first.index);
    let actual = receiver.accept(structuredClone(second)); sender.ack(second.index);
    while (!sender.complete) {
      const chunk = sender.next()!; expect(chunk.data.byteLength).toBeLessThanOrEqual(65536);
      actual = receiver.accept(structuredClone(chunk)); sender.ack(chunk.index);
    }
    expect(canonicalJson(actual)).toBe(canonicalJson(run.data));
    expect(sender.manifest.bytes).toBe(new TextEncoder().encode(canonicalJson(run.data)).length);
  });
  it('rejects oversized headers, missing/out-of-order/duplicate/truncated chunks and corrupt bytes', () => {
    const run = visualize(single()); const sender = new VisualizationSender(run.data); const first = sender.next()!;
    expect(isVisualizationManifest({ ...sender.manifest, bytes: 2 * 1024 * 1024 + 1 })).toBe(false);
    expect(() => new VisualizationReceiver({ ...sender.manifest, bytes: -1 }, run.result)).toThrow();
    expect(() => new VisualizationReceiver(sender.manifest, run.result).accept({ ...first, index: 1 })).toThrow();
    expect(() => new VisualizationReceiver(sender.manifest, run.result).accept({ ...first, data: first.data.slice(1) })).toThrow();
    const oversizedBuffer = new Uint8Array(new ArrayBuffer(first.data.length + 1), 0, first.data.length);
    oversizedBuffer.set(first.data);
    expect(() => new VisualizationReceiver(sender.manifest, run.result).accept({ ...first, data: oversizedBuffer })).toThrow('size');
    const receiver = new VisualizationReceiver(sender.manifest, run.result); receiver.accept(first);
    expect(() => receiver.accept(first)).toThrow();
    const corrupt = structuredClone(first); corrupt.data[0] = 0;
    expect(() => new VisualizationReceiver(sender.manifest, run.result).accept(corrupt)).toThrow('digest');
  });
  it('rejects syntactically valid payloads with wrong model, totals, policy or presentation fields', () => {
    const run = visualize(single());
    for (const mutate of [
      (data: typeof run.data) => { data.modelHash = '0'.repeat(64); },
      (data: typeof run.data) => { data.final.counters.messages.acceptedCopies++; },
      (data: typeof run.data) => { data.policy.maxBytes = VISUALIZATION_LIMITS.maxBytes + 1; },
      (data: typeof run.data) => { Object.assign(data.events[0]!, { presentationDuration: 120 }); }
    ]) {
      const wrong = structuredClone(run.data); mutate(wrong);
      const bytes = new TextEncoder().encode(canonicalJson(wrong));
      const receiver = new VisualizationReceiver({ version: '1.0.0', bytes: bytes.length, sha256: fileHash(bytes), chunks: 1 }, run.result);
      expect(() => receiver.accept({ index: 0, data: bytes })).toThrow();
    }
  });
});

class FakeWorker {
  onmessage: Worker['onmessage'] = null; onerror: Worker['onerror'] = null;
  sent: WorkerCommand[] = []; released = false;
  postMessage(message: unknown): void { this.sent.push(structuredClone(message) as WorkerCommand); }
  terminate(): void { this.released = true; }
  emit(message: WorkerResponse): void { this.onmessage?.call(this as unknown as Worker, { data: structuredClone(message) } as MessageEvent); }
}
function setup(throwConsumer = false) {
  const model = single(); const run = visualize(model); const workers: FakeWorker[] = [];
  const states: string[] = [];
  const controller = new WorkerController('', state => states.push(state), () => { const worker = new FakeWorker(); workers.push(worker); return { worker, release: () => { worker.released = true; } }; }, () => { if (throwConsumer) throw new Error('Renderer not available.'); });
  controller.configure(model);
  let sequence = 0;
  type ResponseBody = WorkerResponse extends infer R ? R extends WorkerResponse ? Omit<R, 'runId' | 'sequence' | 'protocolVersion'> : never : never;
  const send = (body: ResponseBody): void => workers.at(-1)!.emit({ ...body, protocolVersion: '1.0.0', runId: controller.runId, sequence: ++sequence });
  const ready = (): void => send({ type: 'READY', modelHash: modelHash(model) });
  const terminal = (): void => send({ type: 'COMPLETED', result: run.result, visualizationPending: true });
  return { model, run, workers, states, controller, send, ready, terminal };
}

describe('controller terminal display handoff', () => {
  it('delivers canonical results before display and preserves replay data after Worker release', () => {
    const { controller, workers, ready, terminal, send, run } = setup(true); ready(); controller.run(); terminal();
    expect(controller.state).toBe('completed'); expect(controller.visualization.status).toBe('receiving'); expect(workers[0]!.released).toBe(false);
    const sender = new VisualizationSender(run.data); send({ type: 'VISUALIZATION_START', manifest: sender.manifest });
    for (let chunk = sender.next(); chunk; chunk = sender.next()) {
      send({ type: 'VISUALIZATION_CHUNK', chunk }); sender.ack(chunk.index);
    }
    expect(controller.visualization).toEqual({ status: 'ready', data: run.data }); expect(controller.state).toBe('completed'); expect(workers[0]!.released).toBe(true);
    expect(workers[0]!.sent.at(-1)?.type).toBe('VISUALIZATION_ACK');
    controller.reset(); expect(controller.visualization.status).toBe('none'); controller.dispose();
  });
  it.each(['timeout', 'malformed', 'worker-error', 'late-error', 'unavailable'] as const)('keeps canonical completion after %s', mode => {
    vi.useFakeTimers(); const { controller, workers, ready, terminal, send } = setup(); ready(); controller.run(); terminal();
    if (mode === 'timeout') vi.advanceTimersByTime(5000);
    else if (mode === 'malformed') send({ type: 'VISUALIZATION_CHUNK', chunk: { index: 0, data: new Uint8Array(1) } });
    else if (mode === 'unavailable') send({ type: 'VISUALIZATION_UNAVAILABLE', reason: 'collector-error' });
    else if (mode === 'late-error') send({ type: 'ERROR', diagnostics: [] });
    else workers[0]!.onerror?.call(workers[0] as unknown as AbstractWorker, { preventDefault() {} } as ErrorEvent);
    expect(controller.state).toBe('completed'); expect(controller.visualization.status).toBe('unavailable'); expect(workers[0]!.released).toBe(true); expect(vi.getTimerCount()).toBe(0);
  });
  it('discards stale display messages on Reset and clears pending cleanup timers', () => {
    vi.useFakeTimers(); const { controller, workers, ready, terminal, run } = setup(); ready(); controller.run(); terminal();
    const old = controller.runId; controller.reset();
    workers[0]!.emit({ protocolVersion: '1.0.0', runId: old, sequence: 100, type: 'VISUALIZATION_START', manifest: new VisualizationSender(run.data).manifest });
    expect(controller.state).toBe('loading'); expect(controller.visualization.status).toBe('none'); expect(vi.getTimerCount()).toBe(0); controller.dispose();
  });
  it('allows a display consumer to Reset during terminal notification without reviving old state', () => {
    vi.useFakeTimers(); const model = single(); const run = visualize(model); const worker = new FakeWorker();
    const controller = new WorkerController('', () => {}, () => ({ worker, release: () => { worker.released = true; } }), receipt => { if (receipt.status === 'receiving') controller.reset(); });
    controller.configure(model); const oldId = controller.runId;
    worker.emit({ protocolVersion: '1.0.0', runId: oldId, sequence: 1, type: 'READY', modelHash: modelHash(model) }); controller.run();
    worker.emit({ protocolVersion: '1.0.0', runId: oldId, sequence: 2, type: 'COMPLETED', result: run.result, visualizationPending: true });
    expect(controller.runId).not.toBe(oldId); expect(controller.state).toBe('loading'); expect(controller.visualization.status).toBe('none'); expect(vi.getTimerCount()).toBe(0); controller.dispose();
  });
});
