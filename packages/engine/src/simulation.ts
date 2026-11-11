import { effectiveSlots, ENGINE_VERSION, LIMITS, MATH_VERSION, modelHash, SCHEMA_VERSION, validateArchitecture } from '@psim/contract';
import type { Architecture, Component, ComponentMetrics, CutoffReason, Diagnostic, Flow, SimulationResult, SimulationSnapshot, Step } from '@psim/contract';
import { StateBudgets } from './budgets';
import { compileDistribution } from './distribution';
import type { DurationSampler } from './distribution';
import { Fifo } from './fifo';
import { EventKernel } from './kernel';
import type { TraceEvent } from './kernel';
import { CompletionAccumulator } from './metrics';
import { RandomStreams } from './random';
import { ArrivalSchedule } from './traffic';
import type { Arrival } from './traffic';

interface Root {
  id: string;
  arrivedUs: number;
  httpTerminal: boolean;
  failed: boolean;
  outstandingAsync: number;
  publishOrdinal: number;
  hops: number;
}
interface Outcome { ok: boolean; hit?: boolean }
interface Task {
  root: Root;
  node: NodeState;
  enqueuedUs: number;
  flowId: string;
  stepId: string;
  slot: number;
  done: (outcome: Outcome) => void;
}
interface NodeState {
  component: Component;
  flow: Flow | undefined;
  sampler: DurationSampler;
  slots: boolean[];
  queue: Fifo<Task>;
  active: number;
  arrivals: number;
  started: number;
  succeeded: number;
  failed: number;
  capacityRejected: number;
  maxQueue: number;
  lastUs: number;
  queueAreaUs: bigint;
  activeAreaUs: bigint;
  waitSumUs: bigint;
  cacheHits: number;
  cacheMisses: number;
  externalFailures: number;
  distributionClamps: number;
  drainScheduled: boolean;
  roundRobin: number;
}

export interface Transition {
  timeUs: number; componentId: string; active: number; queued: number;
  arrivals: number; succeeded: number; failed: number;
}
export interface SimulationOptions {
  trace?: (event: TraceEvent) => void;
  transition?: (event: Transition) => void;
  started?: (event: { rootId: string; componentId: string; timeUs: number; slot: number }) => void;
}

export class ModelValidationError extends Error {
  constructor(readonly diagnostics: Diagnostic[]) { super('Architecture validation failed.'); }
}

/** One engine for headless use and the future Worker adapter. */
export class Simulation {
  private readonly model: Architecture;
  private readonly hash: string;
  private readonly kernel: EventKernel;
  private readonly random: RandomStreams;
  private readonly budgets: StateBudgets;
  private readonly arrivals: ArrivalSchedule;
  private readonly nodes = new Map<string, NodeState>();
  private readonly flows = new Map<string, Flow>();
  private readonly roots = new Map<string, Root>();
  private readonly http: CompletionAccumulator;
  private readonly e2e: CompletionAccumulator;
  private readonly snapshots: SimulationSnapshot[] = [];
  private readonly durationUs: number;
  private readonly snapshotIntervalUs: number;
  private arrivalEvents = 0;
  private cachedResult: SimulationResult | undefined;
  constructor(input: unknown, private readonly options: SimulationOptions = {}) {
    const validated = validateArchitecture(input, 'execute');
    if (!validated.ok) throw new ModelValidationError(validated.diagnostics);
    this.model = JSON.parse(JSON.stringify(validated.model)) as Architecture;
    this.hash = modelHash(this.model);
    // M4 adds broker execution. Never silently skip unsupported components.
    if (this.model.components.some(component => ['message-consumer', 'queue', 'pubsub', 'event-stream'].includes(component.kind))) {
      throw new Error('Broker execution is not implemented yet (M4).');
    }
    this.durationUs = Math.round(this.model.simulation.durationMs * 1_000);
    const cutoffUs = this.durationUs + Math.round(this.model.simulation.drainMs * 1_000);
    this.kernel = new EventKernel(cutoffUs, this.model.simulation.budgets.maxEvents, options.trace);
    this.random = new RandomStreams(this.model.simulation.seed);
    this.budgets = new StateBudgets(this.model.simulation.budgets, reason => this.kernel.limit(reason));
    this.http = new CompletionAccumulator(this.durationUs); this.e2e = new CompletionAccumulator(this.durationUs);
    this.arrivals = new ArrivalSchedule(this.model.workloads, this.durationUs);
    this.snapshotIntervalUs = Math.round(this.model.simulation.sampleIntervalMs * 1_000) * validated.estimate.snapshotStride;
    for (const flow of this.model.flows) this.flows.set(flow.id, flow);
    const components = [...this.model.components].sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
    for (const component of components) {
      const sampler = component.kind === 'load-balancer' ? compileDistribution(component.config.routingLatency, true) : 'processing' in component.config ? compileDistribution(component.config.processing) : () => ({ timeUs: 1, clamped: false });
      this.nodes.set(component.id, {
        component, flow: this.model.flows.find(flow => flow.entryComponentId === component.id), sampler,
        slots: Array.from({ length: effectiveSlots(component) }, () => false), queue: new Fifo(),
        active: 0, arrivals: 0, started: 0, succeeded: 0, failed: 0, capacityRejected: 0, maxQueue: 0,
        lastUs: 0, queueAreaUs: 0n, activeAreaUs: 0n, waitSumUs: 0n,
        cacheHits: 0, cacheMisses: 0, externalFailures: 0, distributionClamps: 0, drainScheduled: false, roundRobin: 0
      });
    }
    this.captureSnapshot();
    this.scheduleArrivals();
    if (this.arrivals.peekTimeUs() === null) this.kernel.finish();
    else this.scheduleSnapshot(this.snapshotIntervalUs);
  }

  get state(): EventKernel['state'] { return this.kernel.state; }
  get nowUs(): number { return this.kernel.nowUs; }
  get terminal(): boolean { return this.kernel.terminal; }
  get processedEvents(): number { return this.kernel.processedEvents; }
  get liveRoots(): number { return this.roots.size; }
  pause(): void { this.kernel.pause(); }
  resume(): void { this.kernel.resume(); }
  cancel(): void { this.kernel.cancel(); }
  batch(size = 10_000): number { return this.kernel.batch(size); }

  private scheduleArrivals(): void {
    const time = this.arrivals.peekTimeUs();
    if (time === null) return;
    this.kernel.schedule(time, 2, () => {
      const group = this.arrivals.nextBatch(); this.arrivalEvents += group.length;
      for (const arrival of group) this.kernel.schedule(time, 2, () => { this.arrivalEvents--; this.arrive(arrival); }, `arrival:${arrival.rootId}`);
      this.scheduleArrivals();
    }, 'arrival-group');
  }

  private arrive(arrival: Arrival): void {
    this.http.offered++; this.e2e.offered++;
    if (!this.budgets.reserve('roots')) return;
    const root: Root = { id: arrival.rootId, arrivedUs: arrival.timeUs, httpTerminal: false, failed: false, outstandingAsync: 0, publishOrdinal: 0, hops: 0 };
    this.roots.set(root.id, root);
    this.kernel.schedule(this.nowUs, 1, () => this.request(root, arrival.entryId, '', '', outcome => {
      root.httpTerminal = true; root.failed ||= !outcome.ok;
      this.http.complete(outcome.ok, root.arrivedUs, this.nowUs);
      this.completeRoot(root);
    }), `admit:${root.id}`);
  }

  private completeRoot(root: Root): void {
    if (!root.httpTerminal || root.outstandingAsync !== 0) return;
    this.e2e.complete(!root.failed, root.arrivedUs, this.nowUs);
    this.roots.delete(root.id); this.budgets.release('roots');
    if (this.roots.size === 0 && this.arrivalEvents === 0 && this.arrivals.peekTimeUs() === null) this.kernel.finish();
  }

  private integrate(node: NodeState): void {
    const elapsed = BigInt(this.nowUs - node.lastUs);
    node.queueAreaUs += elapsed * BigInt(node.queue.length);
    node.activeAreaUs += elapsed * BigInt(node.active);
    node.lastUs = this.nowUs;
  }
  private changed(node: NodeState): void {
    this.options.transition?.({ timeUs: this.nowUs, componentId: node.component.id, active: node.active, queued: node.queue.length, arrivals: node.arrivals, succeeded: node.succeeded, failed: node.failed });
  }

  /** Called at priority 1. Capacity applies before processing, never to running slots. */
  private request(root: Root, componentId: string, flowId: string, stepId: string, done: Task['done']): void {
    if (++root.hops > LIMITS.hops) throw new RangeError('Root hop budget exceeded.');
    const node = this.nodes.get(componentId)!;
    const task: Task = { root, node, enqueuedUs: this.nowUs, flowId, stepId, slot: -1, done };
    this.integrate(node); node.arrivals++;
    if (node.component.kind === 'load-balancer') { this.startBalancer(task); return; }
    const slot = node.slots.indexOf(false);
    if (slot !== -1 && node.queue.length === 0) { this.start(task, slot); return; }
    const capacity = 'queueCapacity' in node.component.config ? node.component.config.queueCapacity : 0;
    if (node.queue.length >= capacity) {
      node.failed++; node.capacityRejected++; this.changed(node);
      this.kernel.schedule(this.nowUs, 0, () => done({ ok: false }), `reject:${componentId}:${root.id}`);
    } else { node.queue.push(task); node.maxQueue = Math.max(node.maxQueue, node.queue.length); this.changed(node); }
  }

  private start(task: Task, slot: number): void {
    const node = task.node;
    this.integrate(node); node.slots[slot] = true; task.slot = slot;
    node.active++; node.started++; node.waitSumUs += BigInt(this.nowUs - task.enqueuedUs);
    this.changed(node);
    this.options.started?.({ rootId: task.root.id, componentId: node.component.id, timeUs: this.nowUs, slot });
    const flowId = node.flow?.id ?? task.flowId;
    const stepId = node.flow ? '' : task.stepId;
    const sample = node.sampler(this.random.get(node.component.id, flowId, stepId, 'processing'));
    if (sample.clamped) node.distributionClamps++;
    this.kernel.schedule(this.nowUs + sample.timeUs, 0, () => {
      if (node.flow) {
        if (node.flow.steps.length === 0) this.finishTask(task, { ok: true });
        else this.kernel.schedule(this.nowUs, 1, () => this.steps(task, node.flow!.steps, 0, ok => this.finishTask(task, { ok })), `steps:${node.component.id}:${task.root.id}`);
      } else if (node.component.kind === 'cache') {
        const hit = this.random.get(node.component.id, task.flowId, task.stepId, 'cache-hit').uniform() < node.component.config.hitRatio;
        if (hit) node.cacheHits++; else node.cacheMisses++;
        this.finishTask(task, { ok: true, hit });
      } else if (node.component.kind === 'external-service') {
        const failed = this.random.get(node.component.id, task.flowId, task.stepId, 'external-failure').uniform() < node.component.config.failureProbability;
        if (failed) node.externalFailures++;
        this.finishTask(task, { ok: !failed });
      } else this.finishTask(task, { ok: true });
    }, `processed:${node.component.id}:${task.root.id}`);
  }

  private steps(task: Task, items: Step[], index: number, done: (ok: boolean) => void): void {
    if (index === items.length) { this.kernel.schedule(this.nowUs, 0, () => done(true), 'handler-complete'); return; }
    const step = items[index]!;
    const next = (ok: boolean): void => {
      if (!ok || index + 1 === items.length) done(ok);
      else this.kernel.schedule(this.nowUs, 1, () => this.steps(task, items, index + 1, done), `continue:${step.id}:${task.root.id}`);
    };
    if (step.kind === 'publish') throw new Error('Broker execution is not implemented yet (M4).');
    this.request(task.root, step.targetId, task.node.flow!.id, step.id, outcome => {
      if (!outcome.ok) { next(false); return; }
      if (step.kind === 'cache' && !outcome.hit && step.missSteps.length > 0) {
        this.kernel.schedule(this.nowUs, 1, () => this.steps(task, step.missSteps, 0, next), `cache-miss:${step.id}:${task.root.id}`);
      } else next(true);
    });
  }

  private finishTask(task: Task, outcome: Outcome): void {
    const node = task.node;
    this.integrate(node); node.active--;
    if (task.slot >= 0) node.slots[task.slot] = false;
    if (outcome.ok) node.succeeded++; else node.failed++;
    this.changed(node); this.scheduleDrain(node); task.done(outcome);
  }
  private scheduleDrain(node: NodeState): void {
    if (node.drainScheduled || node.queue.length === 0) return;
    node.drainScheduled = true;
    this.kernel.schedule(this.nowUs, 1, () => {
      node.drainScheduled = false;
      let slot: number;
      while (node.queue.length > 0 && (slot = node.slots.indexOf(false)) !== -1) {
        this.integrate(node); const task = node.queue.shift()!; this.start(task, slot);
      }
    }, `drain:${node.component.id}`);
  }

  private startBalancer(task: Task): void {
    const node = task.node; const component = node.component;
    if (component.kind !== 'load-balancer') throw new Error('Expected Load Balancer.');
    node.started++; node.active++; this.changed(node);
    const flowId = component.config.targetFlowIds[node.roundRobin++ % component.config.targetFlowIds.length]!;
    const target = this.flows.get(flowId)!.entryComponentId;
    const sample = node.sampler(this.random.get(component.id, task.flowId, task.stepId, 'routing'));
    this.kernel.schedule(this.nowUs + sample.timeUs, 0, () => {
      this.kernel.schedule(this.nowUs, 1, () => this.request(task.root, target, task.flowId, task.stepId, outcome => this.finishTask(task, outcome)), `route:${component.id}`);
    }, `routed:${component.id}`);
  }

  private scheduleSnapshot(timeUs: number): void {
    if (timeUs > this.kernel.cutoffUs) return;
    this.kernel.schedule(timeUs, 3, () => { this.captureSnapshot(); this.scheduleSnapshot(timeUs + this.snapshotIntervalUs); }, 'snapshot');
  }
  snapshot(): SimulationSnapshot {
    if (this.cachedResult) return this.cachedResult.snapshots.at(-1)!;
    return { atUs: this.nowUs, httpSucceeded: this.http.successCount, e2eSucceeded: this.e2e.successCount, queuedCopies: 0, inFlightCopies: 0, components: [...this.nodes.values()].map(node => ({ componentId: node.component.id, active: node.active, queued: node.queue.length })) };
  }
  private captureSnapshot(): void {
    const snapshot = this.snapshot();
    if (this.snapshots.at(-1)?.atUs === snapshot.atUs) this.snapshots[this.snapshots.length - 1] = snapshot;
    else this.snapshots.push(snapshot);
  }

  result(): SimulationResult {
    if (!this.terminal) throw new Error('A final result requires a terminal run state.');
    if (this.cachedResult) return this.cachedResult;
    this.captureSnapshot();
    const components: ComponentMetrics[] = [...this.nodes.values()].map(node => {
      this.integrate(node);
      const slots = node.slots.length;
      return {
        componentId: node.component.id, slots, arrivals: node.arrivals, started: node.started, succeeded: node.succeeded, failed: node.failed,
        capacityRejected: node.capacityRejected, active: node.active, queued: node.queue.length, maxQueue: node.maxQueue,
        queueAreaUs: node.queueAreaUs.toString(), activeAreaUs: node.activeAreaUs.toString(), waitSumUs: node.waitSumUs.toString(), waitCount: node.started,
        meanQueue: this.nowUs ? Number(node.queueAreaUs) / this.nowUs : null,
        meanWaitUs: node.started ? Number(node.waitSumUs) / node.started : null,
        occupancy: slots && this.nowUs ? Number(node.activeAreaUs) / (slots * this.nowUs) : null,
        cacheHits: node.cacheHits, cacheMisses: node.cacheMisses, externalFailures: node.externalFailures, distributionClamps: node.distributionClamps
      };
    });
    this.cachedResult = {
      status: this.kernel.state === 'cancelled' ? 'cancelled' : this.kernel.state === 'limit-exceeded' ? 'limit-exceeded' : 'completed',
      schemaVersion: SCHEMA_VERSION, engineVersion: ENGINE_VERSION, mathVersion: MATH_VERSION, modelHash: this.hash, seed: this.model.simulation.seed,
      simulatedUntilUs: this.nowUs, cutoffReason: this.kernel.cutoffReason as CutoffReason,
      http: this.http.result(this.nowUs), e2e: this.e2e.result(this.nowUs),
      messages: { publishAttempts: 0, acceptedCopies: 0, rejectedPublishes: 0, completedCopies: 0, failedCopies: 0, queuedCopies: 0, inFlightCopies: 0 },
      components, partitions: [], consumerReplicas: [], snapshots: this.snapshots
    };
    // Keep aggregate counts, not completed roots or terminal task closures.
    this.roots.clear(); for (const node of this.nodes.values()) node.queue.clear();
    return this.cachedResult;
  }
}

export function runSimulation(model: unknown, batchSize = 10_000): SimulationResult {
  const simulation = new Simulation(model);
  while (!simulation.terminal) simulation.batch(batchSize);
  return simulation.result();
}
