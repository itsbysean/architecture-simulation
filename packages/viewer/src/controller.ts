import { modelHash, validateSimulationResult } from '@psim/contract';
import type { Architecture } from '@psim/contract';
import { isEnvelope, PROTOCOL_VERSION } from './protocol';
import type { ViewerState, WorkerCommand, WorkerResponse } from './protocol';

type Transport = Pick<Worker, 'postMessage' | 'terminate' | 'onmessage' | 'onerror'>;
export type WorkerFactory = (source: string) => { worker: Transport; release: () => void };
const defaultFactory: WorkerFactory = source => {
  if (typeof Worker === 'undefined') throw new Error('Web Workers are unavailable.');
  const url = URL.createObjectURL(new Blob([source], { type: 'text/javascript' }));
  try { return { worker: new Worker(url), release: () => URL.revokeObjectURL(url) }; }
  catch (error) { URL.revokeObjectURL(url); throw error; }
};

/** Owns one Worker. Run IDs and response sequences prevent stale updates after reset. */
export class WorkerController {
  private transport: ReturnType<WorkerFactory> | undefined;
  private generation = 0;
  private currentId = '';
  private outbound = 0;
  private inbound = 0;
  private model: Architecture | undefined;
  private autoRun = false;
  private currentState: ViewerState = 'loading';
  constructor(private readonly source: string, private readonly update: (state: ViewerState, message?: WorkerResponse) => void, private readonly factory: WorkerFactory = defaultFactory) {}
  get state(): ViewerState { return this.currentState; }
  get runId(): string { return this.currentId; }
  private stateTo(state: ViewerState, message?: WorkerResponse): void { this.currentState = state; this.update(state, message); }
  private release(): void { this.transport?.worker.terminate(); this.transport?.release(); this.transport = undefined; }
  dispose(): void { this.release(); }
  configure(model: Architecture, autoRun = false): void {
    this.release(); this.model = model; this.autoRun = autoRun;
    this.currentId = `r${++this.generation}`; this.outbound = 0; this.inbound = 0; this.stateTo('loading');
    try {
      const transport = this.factory(this.source); this.transport = transport;
      transport.worker.onmessage = event => this.receive(event.data);
      transport.worker.onerror = event => { event.preventDefault(); this.release(); this.stateTo('error'); };
      this.send({ type: 'INIT', model });
    } catch { this.release(); this.stateTo('error'); }
  }
  private send(body: { type: 'INIT'; model: Architecture } | { type: 'RESET'; nextRunId: string } | { type: 'RUN' | 'PAUSE' | 'RESUME' | 'CANCEL' }): void {
    this.transport?.worker.postMessage({ ...body, protocolVersion: PROTOCOL_VERSION, runId: this.currentId, sequence: ++this.outbound } satisfies WorkerCommand);
  }
  run(): void {
    if (this.currentState === 'ready') { this.stateTo('running'); this.send({ type: 'RUN' }); }
    else if (['completed', 'cancelled', 'limit-exceeded', 'stopping'].includes(this.currentState) && this.model) this.configure(this.model, true);
  }
  pause(): void { if (this.currentState === 'running') { this.stateTo('pausing'); this.send({ type: 'PAUSE' }); } }
  resume(): void { if (this.currentState === 'paused') { this.stateTo('running'); this.send({ type: 'RESUME' }); } }
  cancel(): void { if (['running', 'pausing', 'paused'].includes(this.currentState)) { this.stateTo('stopping'); this.send({ type: 'CANCEL' }); } }
  reset(): void {
    if (!this.model) return;
    if (!this.transport) { this.configure(this.model); return; }
    const next = `r${++this.generation}`;
    const command: WorkerCommand = { type: 'RESET', nextRunId: next, protocolVersion: PROTOCOL_VERSION, runId: this.currentId, sequence: ++this.outbound };
    this.currentId = next; this.outbound = 0; this.inbound = 0; this.autoRun = false;
    this.stateTo('loading'); this.transport.worker.postMessage(command);
  }
  private receive(raw: unknown): void {
    if (!this.transport || !isEnvelope(raw) || raw.runId !== this.currentId || raw.sequence <= this.inbound) return;
    const message = raw as WorkerResponse; this.inbound = message.sequence;
    switch (message.type) {
      case 'READY':
        if (!this.model || message.modelHash !== modelHash(this.model)) { this.release(); this.stateTo('error'); return; }
        this.stateTo('ready', message); if (message.runId === this.currentId && this.autoRun) { this.autoRun = false; this.run(); } break;
      case 'PAUSED': this.stateTo('paused', message); break;
      case 'COMPLETED':
      case 'CANCELLED':
        if (!validateSimulationResult(message.result).ok || !this.model || message.result.modelHash !== modelHash(this.model)) { this.release(); this.stateTo('error'); return; }
        this.release(); this.stateTo(message.result.status === 'limit-exceeded' ? 'limit-exceeded' : message.result.status === 'cancelled' ? 'cancelled' : 'completed', message); break;
      case 'ERROR': this.release(); this.stateTo('error', message); break;
      case 'PROGRESS':
      case 'SNAPSHOT': this.update(this.currentState, message); break;
    }
  }
}
