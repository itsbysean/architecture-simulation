import { modelHash } from '@psim/contract';
import { ModelValidationError, Simulation } from '@psim/engine';
import { isEnvelope, PROTOCOL_VERSION } from './protocol';
import type { WorkerCommand, WorkerResponse } from './protocol';

interface Port { onmessage: ((event: { data: unknown }) => void) | null; postMessage: (message: WorkerResponse) => void }
const port = globalThis as unknown as Port;
let simulation: Simulation | undefined;
let model: WorkerCommand & { type: 'INIT' } | undefined;
let runId = '';
let inputSequence = 0;
let outputSequence = 0;
let epoch = 0;
let scheduled = false;
let lastProgress = -Infinity;

type Body = WorkerResponse extends infer R ? R extends WorkerResponse ? Omit<R, 'protocolVersion' | 'runId' | 'sequence'> : never : never;
function send(body: Body): void {
  port.postMessage({ ...body, protocolVersion: PROTOCOL_VERSION, runId, sequence: ++outputSequence } as WorkerResponse);
}
function fail(error: unknown): void {
  simulation?.cancel(); epoch++; scheduled = false;
  send({ type: 'ERROR', diagnostics: error instanceof ModelValidationError ? error.diagnostics : [{ code: 'worker', path: '', message: 'The simulation Worker could not complete this operation.', severity: 'error' }] });
}
function terminal(): void {
  if (!simulation?.terminal) return;
  const result = simulation.result();
  send({ type: result.status === 'cancelled' ? 'CANCELLED' : 'COMPLETED', result });
}
function queueBatch(): void {
  if (scheduled) return;
  scheduled = true; const token = epoch;
  setTimeout(() => {
    if (token !== epoch) return;
    scheduled = false;
    if (!simulation || simulation.state === 'paused' || simulation.state === 'cancelled') return;
    try {
      simulation.batch(10_000);
      if (simulation.terminal) { terminal(); return; }
      const wall = performance.now();
      if (wall - lastProgress >= 100) {
        lastProgress = wall;
        const cutoff = Math.round(model!.model.simulation.durationMs * 1000) + Math.round(model!.model.simulation.drainMs * 1000);
        send({ type: 'PROGRESS', fraction: cutoff ? Math.min(1, simulation.nowUs / cutoff) : 1 });
        send({ type: 'SNAPSHOT', snapshot: simulation.snapshot() });
      }
      if (simulation.state === 'running') queueBatch();
    } catch (error) { fail(error); }
  }, 0);
}

port.onmessage = event => {
  const message = event.data;
  if (!isEnvelope(message)) return;
  try {
    if (message.type === 'INIT') {
      if (message.runId === runId && message.sequence <= inputSequence) return;
      epoch++; scheduled = false; simulation?.cancel();
      runId = message.runId; inputSequence = message.sequence; outputSequence = 0; lastProgress = -Infinity;
      const initialization = message as WorkerCommand & { type: 'INIT' };
      model = initialization;
      simulation = new Simulation(initialization.model);
      send({ type: 'READY', modelHash: modelHash(initialization.model) });
      return;
    }
    if (message.runId !== runId || message.sequence <= inputSequence || !simulation || !model) return;
    inputSequence = message.sequence;
    switch (message.type) {
      case 'RUN':
      case 'RESUME':
        if (simulation.terminal) terminal();
        else { simulation.resume(); queueBatch(); }
        break;
      case 'PAUSE':
        if (simulation.terminal) terminal();
        else { simulation.pause(); send({ type: 'PAUSED', snapshot: simulation.snapshot() }); }
        break;
      case 'CANCEL':
        epoch++; scheduled = false; simulation.cancel(); terminal(); break;
      case 'RESET': {
        const next = (message as WorkerCommand & { type: 'RESET' }).nextRunId;
        if (typeof next !== 'string' || !/^[a-z0-9_-]{1,64}$/.test(next) || next === runId) throw new Error('Invalid reset ID.');
        epoch++; scheduled = false; simulation.cancel();
        runId = next; inputSequence = 0; outputSequence = 0; lastProgress = -Infinity;
        simulation = new Simulation(model.model);
        send({ type: 'READY', modelHash: modelHash(model.model) }); break;
      }
      default: throw new Error('Unknown Worker command.');
    }
  } catch (error) { fail(error); }
};
