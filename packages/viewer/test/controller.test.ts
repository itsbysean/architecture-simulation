import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { modelHash } from '@architecture-simulation/contract';
import type { Architecture } from '@architecture-simulation/contract';
import { runSimulation } from '@architecture-simulation/engine';
import { WorkerController } from '../src/controller';
import type { WorkerCommand, WorkerResponse } from '../src/protocol';

class FakeWorker {
  onmessage: Worker['onmessage'] = null;
  onerror: Worker['onerror'] = null;
  sent: WorkerCommand[] = [];
  terminated = false;
  released = false;
  postMessage(message: unknown): void { this.sent.push(message as WorkerCommand); }
  terminate(): void { this.terminated = true; }
  emit(message: WorkerResponse): void { this.onmessage?.call(this as unknown as Worker, { data: message } as MessageEvent); }
}
const model = (): Architecture => JSON.parse(readFileSync(new URL('../../../fixtures/valid/http-fixed.json', import.meta.url), 'utf8')) as Architecture;
function setup() {
  const workers: FakeWorker[] = []; const updates: string[] = [];
  const controller = new WorkerController('owned source', state => updates.push(state), () => { const worker = new FakeWorker(); workers.push(worker); return { worker, release: () => { worker.released = true; } }; });
  const architecture = model(); controller.configure(architecture);
  const ready = (worker = workers.at(-1)!): void => worker.emit({ protocolVersion: '1.0.0', runId: controller.runId, sequence: 1, type: 'READY', modelHash: modelHash(architecture) });
  return { controller, workers, updates, architecture, ready };
}
describe('Worker lifecycle and stale response guard', () => {
  it('starts once and ignores duplicate Run while running', () => {
    const { controller, workers, ready } = setup(); ready(); controller.run(); controller.run();
    expect(workers[0]!.sent.map(message => message.type)).toEqual(['INIT', 'RUN']); expect(controller.state).toBe('running');
  });
  it('uses a new run ID on Reset and ignores a queued old PAUSED response', () => {
    const { controller, workers, ready } = setup(); ready(); controller.run(); controller.pause(); const old = controller.runId;
    controller.reset(); expect(controller.runId).not.toBe(old);
    workers[0]!.emit({ protocolVersion: '1.0.0', runId: old, sequence: 99, type: 'PAUSED', snapshot: runSimulation(model()).snapshots[0] });
    expect(controller.state).toBe('loading'); ready(); expect(controller.state).toBe('ready');
    expect(workers[0]!.sent.at(-1)?.type).toBe('RESET');
  });
  it('can start a new Run before an old Cancel acknowledgement arrives', () => {
    const { controller, workers, architecture, ready } = setup(); ready(); controller.run(); controller.cancel(); const old = controller.runId;
    controller.run(); expect(workers[0]!.terminated && workers[0]!.released).toBe(true);
    const result = runSimulation(architecture); result.status = 'cancelled'; result.cutoffReason = 'cancelled';
    workers[0]!.emit({ protocolVersion: '1.0.0', runId: old, sequence: 50, type: 'CANCELLED', result });
    expect(controller.state).toBe('loading'); ready(); expect(controller.state).toBe('running');
    expect(workers[1]!.sent.map(message => message.type)).toEqual(['INIT', 'RUN']);
  });
  it('ignores duplicate response sequences and releases resources at completion', () => {
    const { controller, workers, architecture, ready } = setup(); ready(); controller.run();
    workers[0]!.emit({ protocolVersion: '1.0.0', runId: controller.runId, sequence: 1, type: 'ERROR', diagnostics: [] });
    expect(controller.state).toBe('running');
    workers[0]!.emit({ protocolVersion: '1.0.0', runId: controller.runId, sequence: 2, type: 'COMPLETED', result: runSimulation(architecture) });
    expect(controller.state).toBe('completed'); expect(workers[0]!.released && workers[0]!.terminated).toBe(true);
  });
  it('rejects a result/READY hash mismatch and does not run a fallback engine', () => {
    const { controller, workers } = setup();
    workers[0]!.emit({ protocolVersion: '1.0.0', runId: controller.runId, sequence: 1, type: 'READY', modelHash: '0'.repeat(64) });
    expect(controller.state).toBe('error'); expect(workers[0]!.terminated).toBe(true);
    const failed = new WorkerController('source', () => {}, () => { throw new Error('Workers unavailable.'); }); failed.configure(model()); expect(failed.state).toBe('error');
  });
});
