import { effectiveSlots, LIMITS, MATH_VERSION, modelHash, validateArchitecture } from '@architecture-simulation/contract';
import type { Architecture, BrokerMetrics, Component, ComponentMetrics, CutoffReason, Diagnostic, Flow, MessageMetrics, ObservationInput, RequestObservation, SimulationObservation, SimulationResult, SimulationSnapshot, Step, Subscription } from '@architecture-simulation/contract';
import { StateBudgets } from './budgets';
import { compileDistribution } from './distribution';
import type { DurationSampler } from './distribution';
import { Fifo } from './fifo';
import { EventKernel } from './kernel';
import type { TraceEvent } from './kernel';
import { CompletionAccumulator } from './metrics';
import { ScheduleRuns } from './schedules';
import type { ScheduleScope } from './schedules';
import { fnv1a, RandomStreams } from './random';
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
  entryId: string;
  observationCalls: number;
  /** Set for a job run. Job runs do not count in HTTP or E2E metrics. */
  scope?: ScheduleScope<Root>;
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
  callId: string;
  origin: TaskOrigin;
  wasQueued: boolean;
}
interface TaskOrigin { parentCallId: string | null; sourceComponentId: string | null; edgeId: string | null; messageId: string | null }
interface NodeState {
  component: Exclude<Component, BrokerComponent>;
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
  replicaActive: number[];
  replicaStarted: number[];
  replicaAreaUs: bigint[];
  replicaLastUs: number[];
}

type BrokerComponent = Extract<Component, { kind: 'queue' | 'pubsub' | 'event-stream' }>;
interface Message { id: string; root: Root; ready: boolean; lane: Lane; broker: BrokerState; publishId: string; sourceCallId: string; sourceComponentId: string }
interface Lane {
  subscription: Subscription;
  queue: Fifo<Message>;
  partition: number | null;
  owner: number | null;
  inFlight: number;
  accepted: number;
  completed: number;
  failed: number;
}
interface BrokerState {
  component: BrokerComponent;
  lanes: Lane[];
  sampler: DurationSampler;
  roundRobin: number;
  ownerCursors: Map<number, number>;
  dispatchScheduled: boolean;
  metrics: MessageMetrics;
  lastUs: number;
  backlogAreaUs: bigint;
  inFlightAreaUs: bigint;
  maxBacklog: number;
}

export interface Transition {
  timeUs: number; componentId: string; active: number; queued: number;
  arrivals: number; succeeded: number; failed: number;
}
export interface SimulationOptions {
  /** Display-only observer. Failure disables observation, never the calculation. */
  observation?: (event: SimulationObservation) => void;
  trace?: (event: TraceEvent) => void;
  transition?: (event: Transition) => void;
  started?: (event: { rootId: string; componentId: string; timeUs: number; slot: number }) => void;
  message?: (event: { action: 'accepted' | 'started' | 'completed' | 'failed'; messageId: string; rootId: string; brokerId: string; subscriptionId: string; partition: number | null; replica: number | null; timeUs: number }) => void;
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
  private readonly brokers = new Map<string, BrokerState>();
  private readonly consumerBrokers = new Map<string, BrokerState>();
  private readonly flows = new Map<string, Flow>();
  private readonly roots = new Map<string, Root>();
  private readonly http: CompletionAccumulator;
  private readonly e2e: CompletionAccumulator;
  private readonly snapshots: SimulationSnapshot[] = [];
  private readonly durationUs: number;
  private readonly snapshotIntervalUs: number;
  private readonly schedules: ScheduleRuns<Root>;
  /** Times of registered source events. The last item is the earliest. */
  private readonly sourceTimes: number[] = [];
  /** Registered workload arrivals and schedule triggers that did not run yet. */
  private sourceEvents = 0;
  private cachedResult: SimulationResult | undefined;
  private observationOrdinal = 0;
  private failedObservation = false;
  constructor(input: unknown, private readonly options: SimulationOptions = {}) {
    const validated = validateArchitecture(input, 'execute');
    if (!validated.ok) throw new ModelValidationError(validated.diagnostics);
    this.model = JSON.parse(JSON.stringify(validated.model)) as Architecture;
    this.hash = modelHash(this.model);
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
      if (component.kind === 'queue' || component.kind === 'pubsub' || component.kind === 'event-stream') {
        const subscriptions = this.model.subscriptions.filter(subscription => subscription.brokerId === component.id).sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
        const count = component.kind === 'event-stream' ? component.config.partitions : subscriptions.length;
        const lanes: Lane[] = Array.from({ length: count }, (_, index) => {
          const subscription = subscriptions[component.kind === 'event-stream' ? 0 : index]!;
          const consumer = this.model.components.find(node => node.id === subscription.consumerId)!;
          const replicas = 'replicas' in consumer.config ? consumer.config.replicas : 1;
          return { subscription, queue: new Fifo(), partition: component.kind === 'event-stream' ? index : null, owner: component.kind === 'event-stream' ? index % replicas : null, inFlight: 0, accepted: 0, completed: 0, failed: 0 };
        });
        const broker: BrokerState = {
          component, lanes, sampler: compileDistribution(component.config.publishLatency), roundRobin: 0, ownerCursors: new Map(), dispatchScheduled: false,
          metrics: { publishAttempts: 0, acceptedCopies: 0, rejectedPublishes: 0, completedCopies: 0, failedCopies: 0, queuedCopies: 0, inFlightCopies: 0 },
          lastUs: 0, backlogAreaUs: 0n, inFlightAreaUs: 0n, maxBacklog: 0
        };
        this.brokers.set(component.id, broker);
        subscriptions.forEach(subscription => this.consumerBrokers.set(subscription.consumerId, broker));
        continue;
      }
      const sampler = component.kind === 'load-balancer' ? compileDistribution(component.config.routingLatency, true) : 'processing' in component.config ? compileDistribution(component.config.processing) : () => ({ timeUs: 1, clamped: false });
      this.nodes.set(component.id, {
        component, flow: this.model.flows.find(flow => flow.entryComponentId === component.id), sampler,
        slots: Array.from({ length: effectiveSlots(component) }, () => false), queue: new Fifo(),
        active: 0, arrivals: 0, started: 0, succeeded: 0, failed: 0, capacityRejected: 0, maxQueue: 0,
        lastUs: 0, queueAreaUs: 0n, activeAreaUs: 0n, waitSumUs: 0n,
        cacheHits: 0, cacheMisses: 0, externalFailures: 0, distributionClamps: 0, drainScheduled: false, roundRobin: 0,
        replicaActive: Array.from({ length: 'replicas' in component.config ? component.config.replicas : 1 }, () => 0),
        replicaStarted: Array.from({ length: 'replicas' in component.config ? component.config.replicas : 1 }, () => 0),
        replicaAreaUs: Array.from({ length: 'replicas' in component.config ? component.config.replicas : 1 }, () => 0n),
        replicaLastUs: Array.from({ length: 'replicas' in component.config ? component.config.replicas : 1 }, () => 0)
      });
    }
    this.schedules = new ScheduleRuns(this.model, this.durationUs);
    this.captureSnapshot();
    this.scheduleSources();
    if (!this.hasSourceWork()) this.kernel.finish();
    else this.scheduleSnapshot(this.snapshotIntervalUs);
  }

  get state(): EventKernel['state'] { return this.kernel.state; }
  get nowUs(): number { return this.kernel.nowUs; }
  get terminal(): boolean { return this.kernel.terminal; }
  get processedEvents(): number { return this.kernel.processedEvents; }
  get observationFailed(): boolean { return this.failedObservation; }
  get liveRoots(): number { return this.roots.size; }
  get retainedWork(): number { return this.roots.size + this.kernel.pendingEvents + this.schedules.pendingRuns + [...this.nodes.values()].reduce((sum, node) => sum + node.queue.length, 0) + [...this.brokers.values()].reduce((sum, broker) => sum + broker.lanes.reduce((count, lane) => count + lane.queue.length, 0), 0); }
  pause(): void { this.kernel.pause(); }
  resume(): void { this.kernel.resume(); }
  cancel(): void { this.kernel.cancel(); }
  batch(size = 10_000): number { return this.kernel.batch(size); }

  private observe(event: ObservationInput): void {
    if (!this.options.observation || this.failedObservation) return;
    try { this.options.observation(Object.freeze({ ...event, timeUs: this.nowUs, ordinal: ++this.observationOrdinal }) as SimulationObservation); }
    catch { this.failedObservation = true; }
  }
  private task(root: Root, node: NodeState, flowId: string, stepId: string, done: Task['done'], origin: TaskOrigin = { parentCallId: null, sourceComponentId: null, edgeId: null, messageId: null }): Task {
    return { root, node, enqueuedUs: this.nowUs, flowId, stepId, slot: -1, done, origin, wasQueued: false, callId: this.options.observation ? `${root.id}/call/${++root.observationCalls}` : '' };
  }
  private observeTask(task: Task, phase: RequestObservation['phase'], outcome: RequestObservation['outcome'] = null, reason: RequestObservation['reason'] = null): void {
    this.observe({ type: 'request', phase, rootId: task.root.id, componentId: task.node.component.id, flowId: task.node.flow?.id ?? (task.flowId || null), callId: task.callId, ...task.origin, wasQueued: task.wasQueued, outcome, reason });
  }

  /** One source event for each time. Arrivals register first, so they run before triggers. */
  private scheduleSources(): void {
    const arrivalUs = this.arrivals.peekTimeUs(); const triggerUs = this.schedules.peekTimeUs();
    const time = arrivalUs === null ? triggerUs : triggerUs === null ? arrivalUs : Math.min(arrivalUs, triggerUs);
    // A delay trigger can come before the registered time. Then it needs its own, earlier event.
    if (time === null || time >= (this.sourceTimes.at(-1) ?? Infinity)) return;
    this.sourceTimes.push(time);
    this.kernel.schedule(time, 2, () => {
      this.sourceTimes.pop();
      if (this.arrivals.peekTimeUs() === time) {
        const group = this.arrivals.nextBatch(); this.sourceEvents += group.length;
        for (const arrival of group) this.kernel.schedule(time, 2, () => { this.sourceEvents--; this.arrive(arrival); }, `arrival:${arrival.rootId}`);
      }
      for (const scope of this.schedules.takeDue(time)) {
        this.sourceEvents++;
        this.kernel.schedule(time, 2, () => { this.sourceEvents--; this.trigger(scope); }, `trigger:${scope.id}`);
      }
      this.scheduleSources();
    }, arrivalUs === time ? 'arrival-group' : 'trigger-group');
  }
  private hasSourceWork(): boolean {
    return this.sourceEvents > 0 || this.arrivals.peekTimeUs() !== null || this.schedules.peekTimeUs() !== null;
  }

  private trigger(scope: ScheduleScope<Root>): void {
    const { decision, runId } = this.schedules.decide(scope);
    const observed = { type: 'schedule-trigger', rootId: runId, componentId: scope.targetId, scheduleId: scope.id } as const;
    if (decision === 'skip' || decision === 'reject') { this.observe({ ...observed, decision }); return; }
    const admitted = this.budgets.reserve('roots');
    this.observe({ ...observed, decision: admitted ? decision : 'denied' });
    if (!admitted) return;
    const root: Root = { id: runId, arrivedUs: this.nowUs, httpTerminal: false, failed: false, outstandingAsync: 0, publishOrdinal: 0, hops: 0, entryId: scope.targetId, observationCalls: 0, scope };
    this.roots.set(root.id, root);
    scope.stats.admitted++;
    if (decision === 'wait') scope.pending.push(root);
    else this.launch(scope, root);
  }

  /** Reserves the run state now. The run takes its slot at priority 1. */
  private launch(scope: ScheduleScope<Root>, root: Root): void {
    scope.active++;
    this.kernel.schedule(this.nowUs, 1, () => {
      scope.stats.started++; scope.stats.startDelayUs.push(this.nowUs - root.arrivedUs);
      this.observe({ type: 'job-started', rootId: root.id, componentId: scope.targetId, scheduleId: scope.id });
      this.request(root, scope.targetId, '', '', outcome => {
        root.httpTerminal = true; root.failed ||= !outcome.ok;
        scope.active--; scope.stats[outcome.ok ? 'succeeded' : 'failed']++;
        (outcome.ok ? scope.stats.successUs : scope.stats.failedUs).push(this.nowUs - root.arrivedUs);
        this.observe({ type: 'job-completed', rootId: root.id, componentId: scope.targetId, scheduleId: scope.id, outcome: outcome.ok ? 'success' : 'failure' });
        const next = scope.pending.shift();
        if (next) this.launch(scope, next);
        // Register the next delay trigger before the finish check.
        if (this.schedules.completed(scope, this.nowUs)) this.scheduleSources();
        this.completeRoot(root);
      }, undefined, scope.replica);
    }, `admit:${root.id}`);
  }

  private arrive(arrival: Arrival): void {
    this.http.offered++; this.e2e.offered++;
    const admitted = this.budgets.reserve('roots');
    this.observe({ type: 'arrival', rootId: arrival.rootId, componentId: arrival.entryId, flowId: this.nodes.get(arrival.entryId)!.flow?.id ?? null, workloadId: arrival.workloadId, admitted });
    if (!admitted) return;
    const root: Root = { id: arrival.rootId, arrivedUs: arrival.timeUs, httpTerminal: false, failed: false, outstandingAsync: 0, publishOrdinal: 0, hops: 0, entryId: arrival.entryId, observationCalls: 0 };
    this.roots.set(root.id, root);
    this.kernel.schedule(this.nowUs, 1, () => this.request(root, arrival.entryId, '', '', outcome => {
      root.httpTerminal = true; root.failed ||= !outcome.ok;
      this.http.complete(outcome.ok, root.arrivedUs, this.nowUs);
      this.observe({ type: 'http-completed', rootId: root.id, componentId: root.entryId, outcome: outcome.ok ? 'success' : 'failure' });
      this.completeRoot(root);
    }), `admit:${root.id}`);
  }

  private completeRoot(root: Root): void {
    if (!root.httpTerminal || root.outstandingAsync !== 0) return;
    if (root.scope) {
      (root.failed ? root.scope.stats.e2eFailedUs : root.scope.stats.e2eSuccessUs).push(this.nowUs - root.arrivedUs);
      this.observe({ type: 'job-e2e-completed', rootId: root.id, componentId: root.entryId, scheduleId: root.scope.id, outcome: root.failed ? 'failure' : 'success' });
    } else {
      this.e2e.complete(!root.failed, root.arrivedUs, this.nowUs);
      this.observe({ type: 'e2e-completed', rootId: root.id, componentId: root.entryId, outcome: root.failed ? 'failure' : 'success' });
    }
    this.roots.delete(root.id); this.budgets.release('roots');
    if (this.roots.size === 0 && !this.hasSourceWork()) this.kernel.finish();
  }

  private integrate(node: NodeState): void {
    const elapsed = BigInt(this.nowUs - node.lastUs);
    node.queueAreaUs += elapsed * BigInt(node.queue.length);
    node.activeAreaUs += elapsed * BigInt(node.active);
    node.lastUs = this.nowUs;
  }
  private integrateReplica(node: NodeState, replica: number): void {
    node.replicaAreaUs[replica] = node.replicaAreaUs[replica]! + BigInt(this.nowUs - node.replicaLastUs[replica]!) * BigInt(node.replicaActive[replica]!);
    node.replicaLastUs[replica] = this.nowUs;
  }
  private changed(node: NodeState): void {
    this.options.transition?.({ timeUs: this.nowUs, componentId: node.component.id, active: node.active, queued: node.queue.length, arrivals: node.arrivals, succeeded: node.succeeded, failed: node.failed });
  }

  /** Called at priority 1. Capacity applies before processing, never to running slots. */
  private request(root: Root, componentId: string, flowId: string, stepId: string, done: Task['done'], origin?: TaskOrigin, replica: number | null = null): void {
    if (++root.hops > LIMITS.hops) throw new RangeError('Root hop budget exceeded.');
    const node = this.nodes.get(componentId)!;
    const task = this.task(root, node, flowId, stepId, done, origin);
    this.integrate(node); node.arrivals++;
    this.observeTask(task, 'entered');
    if (node.component.kind === 'load-balancer') { this.startBalancer(task); return; }
    const slot = this.consumerSlot(node, replica);
    if (slot !== -1 && node.queue.length === 0) { this.start(task, slot); return; }
    const capacity = 'queueCapacity' in node.component.config ? node.component.config.queueCapacity : 0;
    if (node.queue.length >= capacity) {
      node.failed++; node.capacityRejected++; this.changed(node);
      this.observeTask(task, 'rejected', 'failure', 'capacity');
      this.kernel.schedule(this.nowUs, 0, () => done({ ok: false }), `reject:${componentId}:${root.id}`);
    } else { node.queue.push(task); task.wasQueued = true; node.maxQueue = Math.max(node.maxQueue, node.queue.length); this.changed(node); this.observeTask(task, 'queued'); }
  }

  private start(task: Task, slot: number): void {
    const node = task.node;
    this.integrate(node); node.slots[slot] = true; task.slot = slot;
    node.active++; node.started++; node.waitSumUs += BigInt(this.nowUs - task.enqueuedUs);
    const replica = Math.floor(slot / ('concurrency' in node.component.config ? node.component.config.concurrency : 1));
    this.integrateReplica(node, replica); node.replicaActive[replica] = node.replicaActive[replica]! + 1; node.replicaStarted[replica] = node.replicaStarted[replica]! + 1;
    this.changed(node);
    this.options.started?.({ rootId: task.root.id, componentId: node.component.id, timeUs: this.nowUs, slot });
    this.observeTask(task, 'started');
    const flowId = node.flow?.id ?? task.flowId;
    const stepId = node.flow ? '' : task.stepId;
    const sample = node.sampler(this.random.get(node.component.id, flowId, stepId, 'processing'));
    if (sample.clamped) node.distributionClamps++;
    this.kernel.schedule(this.nowUs + sample.timeUs, 0, () => {
      this.observeTask(task, 'processing-completed');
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
    if (step.kind === 'publish') { this.publish(task, step, next); return; }
    this.request(task.root, step.targetId, task.node.flow!.id, step.id, outcome => {
      if (!outcome.ok) { next(false); return; }
      if (step.kind === 'cache' && !outcome.hit && step.missSteps.length > 0) {
        this.kernel.schedule(this.nowUs, 1, () => this.steps(task, step.missSteps, 0, next), `cache-miss:${step.id}:${task.root.id}`);
      } else next(true);
    }, { parentCallId: task.callId, sourceComponentId: task.node.component.id, edgeId: `step:${task.node.flow!.id}:${step.id}`, messageId: task.origin.messageId });
  }

  private finishTask(task: Task, outcome: Outcome): void {
    const node = task.node;
    this.integrate(node); node.active--;
    if (task.slot >= 0) {
      node.slots[task.slot] = false;
      const replica = Math.floor(task.slot / ('concurrency' in node.component.config ? node.component.config.concurrency : 1));
      this.integrateReplica(node, replica); node.replicaActive[replica] = node.replicaActive[replica]! - 1;
    }
    if (outcome.ok) node.succeeded++; else node.failed++;
    this.observeTask(task, 'completed', outcome.ok ? 'success' : 'failure', outcome.ok ? null : node.component.kind === 'external-service' ? 'external' : 'downstream');
    this.changed(node); this.scheduleDrain(node);
    const broker = this.consumerBrokers.get(node.component.id);
    if (broker) this.scheduleDispatch(broker);
    task.done(outcome);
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

  private integrateBroker(broker: BrokerState): void {
    const elapsed = BigInt(this.nowUs - broker.lastUs);
    broker.backlogAreaUs += elapsed * BigInt(broker.metrics.queuedCopies);
    broker.inFlightAreaUs += elapsed * BigInt(broker.metrics.inFlightCopies);
    broker.lastUs = this.nowUs;
  }
  private observeMessage(message: Message, action: 'accepted' | 'started' | 'completed' | 'failed', replica: number | null): void {
    this.options.message?.({ action, messageId: message.id, rootId: message.root.id, brokerId: message.broker.component.id, subscriptionId: message.lane.subscription.id, partition: message.lane.partition, replica, timeUs: this.nowUs });
    this.observe({ type: 'message', phase: action === 'accepted' ? 'enqueued' : action === 'started' ? 'dequeued' : action, rootId: message.root.id, messageId: message.id, publishId: message.publishId, sourceCallId: message.sourceCallId, sourceComponentId: message.sourceComponentId, componentId: message.broker.component.id, consumerId: message.lane.subscription.consumerId, flowId: message.lane.subscription.flowId, subscriptionId: message.lane.subscription.id, partition: message.lane.partition, replica });
  }

  /** Reserve all selected backlog lanes before scheduling acknowledgement. */
  private publish(task: Task, step: Step, done: (ok: boolean) => void): void {
    if (++task.root.hops > LIMITS.hops) throw new RangeError('Root hop budget exceeded.');
    const broker = this.brokers.get(step.targetId)!;
    const component = broker.component;
    broker.metrics.publishAttempts++;
    const ordinal = ++task.root.publishOrdinal;
    const lanes = component.kind === 'event-stream'
      ? [broker.lanes[component.config.partitioning === 'key-hash' ? fnv1a(task.root.id) % component.config.partitions : broker.roundRobin++ % component.config.partitions]!]
      : broker.lanes;
    const publication = { rootId: task.root.id, componentId: component.id, sourceComponentId: task.node.component.id, flowId: task.node.flow!.id, stepId: step.id, edgeId: `step:${task.node.flow!.id}:${step.id}`, publishId: `${task.root.id}/publish/${ordinal}`, callId: task.callId, messageId: task.origin.messageId, partition: component.kind === 'event-stream' ? lanes[0]!.partition : null };
    this.observe({ type: 'publish', phase: 'attempt', ...publication });
    const capacity = component.kind === 'queue' ? component.config.capacity : component.kind === 'pubsub' ? component.config.capacityPerSubscription : component.config.capacityPerPartition;
    if (lanes.some(lane => lane.queue.length >= capacity)) {
      broker.metrics.rejectedPublishes++;
      this.observe({ type: 'publish', phase: 'rejected', ...publication });
      this.kernel.schedule(this.nowUs, 0, () => done(false), `publish-reject:${component.id}:${task.root.id}`);
      return;
    }
    if (!this.budgets.reserve('messages', lanes.length)) return;
    this.integrateBroker(broker);
    const messages = lanes.map(lane => {
      const message: Message = { id: `${task.root.id}/${step.id}/${ordinal}/${lane.subscription.id}`, root: task.root, ready: false, lane, broker, publishId: publication.publishId, sourceCallId: task.callId, sourceComponentId: task.node.component.id };
      lane.queue.push(message); lane.accepted++;
      broker.metrics.acceptedCopies++; broker.metrics.queuedCopies++; task.root.outstandingAsync++;
      this.observeMessage(message, 'accepted', lane.owner);
      return message;
    });
    broker.maxBacklog = Math.max(broker.maxBacklog, broker.metrics.queuedCopies);
    const sample = broker.sampler(this.random.get(component.id, task.node.flow!.id, step.id, 'publish'));
    this.kernel.schedule(this.nowUs + sample.timeUs, 0, () => {
      messages.forEach(message => { message.ready = true; });
      this.observe({ type: 'publish', phase: 'acknowledged', ...publication });
      // Give newly eligible delivery its sequence before the publisher's next step.
      this.scheduleDispatch(broker); done(true);
    }, `ack:${component.id}:${task.root.id}`);
  }

  private scheduleDispatch(broker: BrokerState): void {
    if (broker.dispatchScheduled) return;
    broker.dispatchScheduled = true;
    this.kernel.schedule(this.nowUs, 1, () => {
      broker.dispatchScheduled = false;
      if (broker.component.kind === 'event-stream') {
        const consumer = this.nodes.get(broker.lanes[0]!.subscription.consumerId)!;
        const config = consumer.component.config;
        if (!('replicas' in config)) throw new Error('Event Stream requires a Consumer.');
        for (let owner = 0; owner < config.replicas; owner++) {
          const owned = broker.lanes.filter(lane => lane.owner === owner);
          if (!owned.length) continue;
          let slot: number;
          while ((slot = this.consumerSlot(consumer, owner)) !== -1) {
            const cursor = broker.ownerCursors.get(owner) ?? 0;
            let selected = -1;
            for (let offset = 0; offset < owned.length; offset++) {
              const candidate = (cursor + offset) % owned.length;
              const lane = owned[candidate]!;
              if (lane.inFlight === 0 && lane.queue.peek()?.ready) { selected = candidate; break; }
            }
            if (selected === -1) break;
            broker.ownerCursors.set(owner, (selected + 1) % owned.length);
            this.startMessage(broker, owned[selected]!, consumer, slot);
          }
        }
      } else {
        for (const lane of broker.lanes) {
          const consumer = this.nodes.get(lane.subscription.consumerId)!;
          let slot: number;
          while (lane.queue.peek()?.ready && (slot = this.consumerSlot(consumer, null)) !== -1) this.startMessage(broker, lane, consumer, slot);
        }
      }
    }, `dispatch:${broker.component.id}`);
  }

  private consumerSlot(node: NodeState, owner: number | null): number {
    if (owner === null) return node.slots.indexOf(false);
    const concurrency = 'concurrency' in node.component.config ? node.component.config.concurrency : 1;
    for (let slot = owner * concurrency; slot < (owner + 1) * concurrency; slot++) if (!node.slots[slot]) return slot;
    return -1;
  }
  private startMessage(broker: BrokerState, lane: Lane, node: NodeState, slot: number): void {
    this.integrateBroker(broker);
    const message = lane.queue.shift()!;
    lane.inFlight++; broker.metrics.queuedCopies--; broker.metrics.inFlightCopies++;
    const concurrency = 'concurrency' in node.component.config ? node.component.config.concurrency : 1;
    const replica = Math.floor(slot / concurrency);
    this.observeMessage(message, 'started', replica);
    if (++message.root.hops > LIMITS.hops) throw new RangeError('Root hop budget exceeded.');
    this.integrate(node); node.arrivals++;
    const task = this.task(message.root, node, lane.subscription.flowId, '', outcome => {
      this.integrateBroker(broker);
      lane.inFlight--; broker.metrics.inFlightCopies--;
      if (outcome.ok) { lane.completed++; broker.metrics.completedCopies++; }
      else { lane.failed++; broker.metrics.failedCopies++; message.root.failed = true; }
      message.root.outstandingAsync--; this.budgets.release('messages');
      this.observeMessage(message, outcome.ok ? 'completed' : 'failed', replica);
      this.scheduleDispatch(broker); this.completeRoot(message.root);
    }, { parentCallId: message.sourceCallId, sourceComponentId: broker.component.id, edgeId: null, messageId: message.id });
    this.observeTask(task, 'entered');
    this.start(task, slot);
  }

  private messageTotals(): MessageMetrics {
    const totals: MessageMetrics = { publishAttempts: 0, acceptedCopies: 0, rejectedPublishes: 0, completedCopies: 0, failedCopies: 0, queuedCopies: 0, inFlightCopies: 0 };
    for (const broker of this.brokers.values()) for (const key of Object.keys(totals) as (keyof MessageMetrics)[]) totals[key] += broker.metrics[key];
    return totals;
  }

  private startBalancer(task: Task): void {
    const node = task.node; const component = node.component;
    if (component.kind !== 'load-balancer') throw new Error('Expected Load Balancer.');
    node.started++; node.active++; this.changed(node);
    this.observeTask(task, 'started');
    const flowId = component.config.targetFlowIds[node.roundRobin++ % component.config.targetFlowIds.length]!;
    const target = this.flows.get(flowId)!.entryComponentId;
    const sample = node.sampler(this.random.get(component.id, task.flowId, task.stepId, 'routing'));
    this.kernel.schedule(this.nowUs + sample.timeUs, 0, () => {
      this.observeTask(task, 'processing-completed');
      this.kernel.schedule(this.nowUs, 1, () => this.request(task.root, target, task.flowId, task.stepId, outcome => this.finishTask(task, outcome), { parentCallId: task.callId, sourceComponentId: component.id, edgeId: `route:${component.id}:${flowId}`, messageId: task.origin.messageId }), `route:${component.id}`);
    }, `routed:${component.id}`);
  }

  private scheduleSnapshot(timeUs: number): void {
    if (timeUs > this.kernel.cutoffUs) return;
    this.kernel.schedule(timeUs, 3, () => { this.captureSnapshot(); this.scheduleSnapshot(timeUs + this.snapshotIntervalUs); }, 'snapshot');
  }
  snapshot(): SimulationSnapshot {
    if (this.cachedResult) return this.cachedResult.snapshots.at(-1)!;
    const totals = this.messageTotals();
    const components = [
      ...[...this.nodes.values()].map(node => ({ componentId: node.component.id, active: node.active, queued: node.queue.length })),
      ...[...this.brokers.values()].map(broker => ({ componentId: broker.component.id, active: broker.metrics.inFlightCopies, queued: broker.metrics.queuedCopies }))
    ].sort((a, b) => a.componentId < b.componentId ? -1 : a.componentId > b.componentId ? 1 : 0);
    return { atUs: this.nowUs, httpSucceeded: this.http.successCount, e2eSucceeded: this.e2e.successCount, queuedCopies: totals.queuedCopies, inFlightCopies: totals.inFlightCopies, components };
  }
  private captureSnapshot(): void {
    const snapshot = this.snapshot();
    if (this.snapshots.at(-1)?.atUs === snapshot.atUs) this.snapshots[this.snapshots.length - 1] = snapshot;
    else this.snapshots.push(snapshot);
    this.observe({ type: 'checkpoint' });
  }

  result(): SimulationResult {
    if (!this.terminal) throw new Error('A final result requires a terminal run state.');
    if (this.cachedResult) return this.cachedResult;
    this.captureSnapshot();
    const components: ComponentMetrics[] = [...this.nodes.values()].map(node => {
      this.integrate(node);
      const slots = node.slots.length;
      return {
        componentId: node.component.id, kind: node.component.kind, slots, arrivals: node.arrivals, started: node.started, succeeded: node.succeeded, failed: node.failed,
        capacityRejected: node.capacityRejected, active: node.active, queued: node.queue.length, maxQueue: node.maxQueue,
        queueAreaUs: node.queueAreaUs.toString(), activeAreaUs: node.activeAreaUs.toString(), waitSumUs: node.waitSumUs.toString(), waitCount: node.started,
        meanQueue: this.nowUs ? Number(node.queueAreaUs) / this.nowUs : null,
        meanWaitUs: node.started ? Number(node.waitSumUs) / node.started : null,
        occupancy: slots && this.nowUs ? Number(node.activeAreaUs) / (slots * this.nowUs) : null,
        cacheHits: node.cacheHits, cacheMisses: node.cacheMisses, externalFailures: node.externalFailures, distributionClamps: node.distributionClamps
      };
    });
    const brokers: BrokerMetrics[] = [...this.brokers.values()].map(broker => {
      this.integrateBroker(broker);
      return { componentId: broker.component.id, ...broker.metrics, maxBacklog: broker.maxBacklog, backlogAreaUs: broker.backlogAreaUs.toString(), inFlightAreaUs: broker.inFlightAreaUs.toString(), meanBacklog: this.nowUs ? Number(broker.backlogAreaUs) / this.nowUs : null, lag: broker.metrics.queuedCopies + broker.metrics.inFlightCopies };
    });
    const consumerReplicas = [...this.nodes.values()].filter(node => node.component.kind === 'message-consumer').flatMap(node => {
      const concurrency = 'concurrency' in node.component.config ? node.component.config.concurrency : 1;
      return node.replicaAreaUs.map((_, replica) => {
        this.integrateReplica(node, replica);
        return { componentId: node.component.id, replica, activeAreaUs: node.replicaAreaUs[replica]!.toString(), occupancy: this.nowUs ? Number(node.replicaAreaUs[replica]!) / (concurrency * this.nowUs) : null, idle: node.replicaStarted[replica] === 0 };
      });
    });
    const partitions = [...this.brokers.values()].flatMap(broker => broker.component.kind === 'event-stream' ? broker.lanes.map(lane => ({ brokerId: broker.component.id, partition: lane.partition!, ownerReplica: lane.owner!, accepted: lane.accepted, backlog: lane.queue.length, inFlight: lane.inFlight, completed: lane.completed, failed: lane.failed })) : []);
    this.cachedResult = {
      status: this.kernel.state === 'cancelled' ? 'cancelled' : this.kernel.state === 'limit-exceeded' ? 'limit-exceeded' : 'completed',
      schemaVersion: this.model.schemaVersion, engineVersion: this.model.engine.version, mathVersion: MATH_VERSION, modelHash: this.hash, seed: this.model.simulation.seed,
      simulatedUntilUs: this.nowUs, cutoffReason: this.kernel.cutoffReason as CutoffReason,
      http: this.http.result(this.nowUs), e2e: this.e2e.result(this.nowUs),
      messages: this.messageTotals(), brokers,
      components, partitions, consumerReplicas, snapshots: this.snapshots as SimulationResult['snapshots'],
      // A 1.0.0 result has no schedules key.
      ...(this.model.schedules && { schedules: this.schedules.metrics() as NonNullable<SimulationResult['schedules']> })
    };
    // Keep aggregate counts, not completed roots or terminal task closures.
    this.roots.clear(); this.schedules.clear(); for (const node of this.nodes.values()) node.queue.clear();
    for (const broker of this.brokers.values()) for (const lane of broker.lanes) lane.queue.clear();
    return this.cachedResult;
  }
}

export function runSimulation(model: unknown, batchSize = 10_000): SimulationResult {
  const simulation = new Simulation(model);
  while (!simulation.terminal) simulation.batch(batchSize);
  return simulation.result();
}
