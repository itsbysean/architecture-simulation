import { modelHash, validateArchitecture, VISUALIZATION_LIMITS } from '@architecture-simulation/contract';
import { ModelValidationError, Simulation } from '@architecture-simulation/engine';
import { isEnvelope, PROTOCOL_VERSION } from './protocol';
import type { WorkerCommand, WorkerResponse } from './protocol';
import { VisualizationCollector } from './visualization-collector';
import { VisualizationSender } from './visualization-transport';

interface Port { onmessage: ((event: { data: unknown }) => void) | null; postMessage: (message: WorkerResponse, transfer?: Transferable[]) => void }
const port = globalThis as unknown as Port;
let simulation: Simulation | undefined;
let model: WorkerCommand & { type: 'INIT' } | undefined;
let runId = '';
let inputSequence = 0;
let outputSequence = 0;
let epoch = 0;
let scheduled = false;
let lastProgress = -Infinity;
let collector: VisualizationCollector | undefined;
let sender: VisualizationSender | undefined;
let displayTick: ReturnType<typeof setTimeout> | undefined;
let displayDeadline: ReturnType<typeof setTimeout> | undefined;
let terminalSent = false;

type Body = WorkerResponse extends infer R ? R extends WorkerResponse ? Omit<R, 'protocolVersion' | 'runId' | 'sequence'> : never : never;
function send(body: Body, transfer?: Transferable[]): void {
  port.postMessage({ ...body, protocolVersion: PROTOCOL_VERSION, runId, sequence: ++outputSequence } as WorkerResponse, transfer);
}
function clearDisplay(): void {
  clearTimeout(displayTick); clearTimeout(displayDeadline); displayTick = undefined; displayDeadline = undefined;
  collector = undefined; sender = undefined;
}
function displayUnavailable(reason: 'collector-error' | 'transport-error' | 'timeout'): void {
  clearDisplay(); send({ type: 'VISUALIZATION_UNAVAILABLE', reason });
}
function initialize(): void {
  clearDisplay(); terminalSent = false;
  const input = model!.model;
  if (model!.visualization === false) { simulation = new Simulation(input); return; }
  const checked = validateArchitecture(input, 'execute');
  if (!checked.ok) throw new ModelValidationError(checked.diagnostics);
  collector = new VisualizationCollector(modelHash(checked.model), checked.model.simulation.seed, checked.model);
  simulation = new Simulation(checked.model, { observation: collector.observe });
}
function sendDisplayChunk(): void {
  try {
    const chunk = sender?.next();
    if (chunk) send({ type: 'VISUALIZATION_CHUNK', chunk }, [chunk.data.buffer as ArrayBuffer]);
    if (sender) displayTick = setTimeout(sendDisplayChunk, 100);
  } catch { displayUnavailable('transport-error'); }
}
function fail(error: unknown): void {
  clearDisplay();
  simulation?.cancel(); epoch++; scheduled = false;
  send({ type: 'ERROR', diagnostics: error instanceof ModelValidationError ? error.diagnostics : [{ code: 'worker', path: '', message: 'The simulation Worker could not complete this operation.', severity: 'error' }] });
}
function terminal(): void {
  if (!simulation?.terminal || terminalSent) return;
  terminalSent = true;
  const result = simulation.result();
  send({ type: result.status === 'cancelled' ? 'CANCELLED' : 'COMPLETED', result, visualizationPending: !!collector });
  if (!collector) return;
  try {
    if (simulation.observationFailed) { displayUnavailable('collector-error'); return; }
    sender = new VisualizationSender(collector.finish(result)); collector = undefined;
    send({ type: 'VISUALIZATION_START', manifest: sender.manifest });
    displayDeadline = setTimeout(() => displayUnavailable('timeout'), VISUALIZATION_LIMITS.handoffMs);
    sendDisplayChunk();
  } catch { displayUnavailable('collector-error'); }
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
      initialize();
      send({ type: 'READY', modelHash: modelHash(initialization.model) });
      return;
    }
    if (message.runId !== runId || message.sequence <= inputSequence || !simulation || !model) return;
    inputSequence = message.sequence;
    switch (message.type) {
      case 'VISUALIZATION_ACK': {
        const index = (message as WorkerCommand & { type: 'VISUALIZATION_ACK' }).index;
        if (Number.isSafeInteger(index) && index >= 0) sender?.ack(index);
        if (sender?.complete) clearDisplay();
        break;
      }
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
        initialize();
        send({ type: 'READY', modelHash: modelHash(model.model) }); break;
      }
      default: throw new Error('Unknown Worker command.');
    }
  } catch (error) { fail(error); }
};
