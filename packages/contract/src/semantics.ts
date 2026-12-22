import { asciiCompare, modelHash } from './canonical';
import { LIMITS } from './constants';
import type { Diagnostic } from './diagnostics';
import type { Architecture, Component, Distribution, Flow, Step, Traffic } from './generated/architecture';

export interface BudgetEstimate {
  expectedRoots: number;
  arrivalUpperBound: number;
  latencySamplesUpperBound: number;
  configuredCapacity: number;
  totalSlots: number;
  rawSnapshotCount: number;
  snapshotStride: number;
  snapshotUpperBound: number;
  pointsPerSnapshot: number;
  seriesPointsUpperBound: number;
}

export type ValidationPurpose = 'draft' | 'execute' | 'publish';

export function expectedArrivals(traffic: Traffic, durationMs: number): number {
  switch (traffic.kind) {
    case 'constant': return traffic.rps * durationMs / 1_000;
    case 'ramp': return (traffic.startRps + traffic.endRps) * durationMs / 2_000;
    case 'spike': return (traffic.baseRps * (durationMs - traffic.endMs + traffic.startMs) + traffic.peakRps * (traffic.endMs - traffic.startMs)) / 1_000;
  }
}

export function isCompute(component: Component): boolean {
  return component.kind === 'http-service' || component.kind === 'message-consumer' || component.kind === 'processor';
}

export function effectiveSlots(component: Component): number {
  if ('concurrency' in component.config) {
    return component.config.concurrency * ('replicas' in component.config ? component.config.replicas : 1);
  }
  return 0;
}

function pointerExists(model: unknown, pointer: string): boolean {
  if (pointer === '') return true;
  let value = model;
  for (const token of pointer.slice(1).split('/')) {
    const key = token.replaceAll('~1', '/').replaceAll('~0', '~');
    if (value === null || typeof value !== 'object') return false;
    if (Array.isArray(value) && !/^(0|[1-9][0-9]*)$/.test(key)) return false;
    if (!Object.hasOwn(value, key)) return false;
    value = (value as Record<string, unknown>)[key];
  }
  return true;
}

function validUtcTimestamp(timestamp: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d{1,3})?Z$/.exec(timestamp);
  if (!match) return false;
  const [year, month, day, hour, minute, second] = match.slice(1, 7).map(Number) as [number, number, number, number, number, number];
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return year > 0 && month >= 1 && month <= 12 && day >= 1 && day <= days[month - 1]! && hour < 24 && minute < 60 && second < 60;
}

const targetKinds: Record<Step['kind'], Component['kind'][]> = {
  call: ['http-service', 'load-balancer', 'external-service'],
  invoke: ['processor'], access: ['db', 'nosql', 'object-storage'],
  cache: ['cache'], publish: ['queue', 'event-stream', 'pubsub']
};

export function validateSemantics(model: Architecture, purpose: ValidationPurpose): { diagnostics: Diagnostic[]; estimate: BudgetEstimate } {
  const diagnostics: Diagnostic[] = [];
  const error = (code: string, path: string, message: string): void => { diagnostics.push({ code, path, message, severity: 'error' }); };
  const warn = (code: string, path: string, message: string): void => { diagnostics.push({ code, path, message, severity: 'warning' }); };
  const ids = new Map<string, string>();
  const register = (id: string, path: string): void => {
    if (ids.has(id)) error('duplicate-id', path, 'Object IDs must be globally unique.');
    else ids.set(id, path);
  };
  register(model.modelId, '/modelId');
  for (const field of ['sources', 'claims', 'assumptions', 'components', 'flows', 'subscriptions', 'workloads', 'schedules'] as const) {
    model[field]?.forEach((value, index) => register(value.id, `/${field}/${index}/id`));
  }
  const components = new Map(model.components.map(component => [component.id, component]));
  const flows = new Map(model.flows.map(flow => [flow.id, flow]));
  const componentIndex = new Map(model.components.map((component, index) => [component.id, index]));
  const handlers = new Map<string, Flow[]>();
  const subscriptions = new Map<string, typeof model.subscriptions>();
  const graph = new Map(model.components.map(component => [component.id, new Set<string>()]));
  const edge = (from: string, to: string): void => { if (components.has(to)) graph.get(from)?.add(to); };

  const distribution = (value: Distribution | { kind: 'fixed'; valueMs: number }, path: string): void => {
    if (value.kind === 'uniform' && value.minMs > value.maxMs) error('distribution-bounds', path, 'minMs must not exceed maxMs.');
    if (value.kind === 'lognormal' && value.maxMs < value.meanMs) error('distribution-bounds', path, 'maxMs must be at least meanMs.');
  };
  model.components.forEach((component, index) => {
    const path = `/components/${index}/config`;
    if (effectiveSlots(component) > LIMITS.slotsPerNode) error('slot-limit', path, 'Effective slots must not exceed 4096 per component.');
    if ('processing' in component.config) distribution(component.config.processing, `${path}/processing`);
    if ('publishLatency' in component.config) distribution(component.config.publishLatency, `${path}/publishLatency`);
    if (component.kind === 'load-balancer') {
      distribution(component.config.routingLatency, `${path}/routingLatency`);
      component.config.targetFlowIds.forEach((id, targetIndex) => {
        const target = flows.get(id);
        const targetPath = `${path}/targetFlowIds/${targetIndex}`;
        if (!target) error('unknown-reference', targetPath, 'Target flow does not exist.');
        else if (components.get(target.entryComponentId)?.kind !== 'http-service') error('target-kind', targetPath, 'Load Balancer targets must be HTTP Service flows.');
        else edge(component.id, target.entryComponentId);
      });
    }
  });

  let stepCount = 0;
  model.flows.forEach((flow, index) => {
    const path = `/flows/${index}`;
    const entry = components.get(flow.entryComponentId);
    if (!entry) error('unknown-reference', `${path}/entryComponentId`, 'Entry component does not exist.');
    else if (!isCompute(entry)) error('entry-kind', `${path}/entryComponentId`, 'Only HTTP Service, Message Consumer, and Processor can have a flow.');
    const group = handlers.get(flow.entryComponentId) ?? [];
    group.push(flow); handlers.set(flow.entryComponentId, group);
    let flowSteps = 0;
    const steps = (items: Step[], stepsPath: string, depth: number): void => {
      if (depth > LIMITS.missDepth) error('miss-depth', stepsPath, 'Cache miss nesting must not exceed eight.');
      items.forEach((step, stepIndex) => {
        const stepPath = `${stepsPath}/${stepIndex}`;
        stepCount++; flowSteps++;
        register(step.id, `${stepPath}/id`);
        const target = components.get(step.targetId);
        if (!target) error('unknown-reference', `${stepPath}/targetId`, 'Step target does not exist.');
        else if (!targetKinds[step.kind].includes(target.kind)) error('target-kind', `${stepPath}/targetId`, 'Target kind is not allowed for this step.');
        else edge(flow.entryComponentId, target.id);
        if (step.kind === 'cache') steps(step.missSteps, `${stepPath}/missSteps`, depth + 1);
      });
    };
    steps(flow.steps, `${path}/steps`, 0);
    if (flowSteps > LIMITS.stepsPerFlow) error('flow-step-limit', `${path}/steps`, 'A flow must not exceed 256 steps, including miss steps.');
  });
  if (stepCount > LIMITS.steps) error('step-limit', '/flows', 'Total steps must not exceed 2000.');
  model.components.forEach((component, index) => {
    if (isCompute(component) && handlers.get(component.id)?.length !== 1) {
      error('handler-count', `/components/${index}`, 'Each compute component requires exactly one flow.');
    }
  });

  const subscribedConsumers = new Set<string>();
  model.subscriptions.forEach((subscription, index) => {
    const path = `/subscriptions/${index}`;
    const broker = components.get(subscription.brokerId);
    const consumer = components.get(subscription.consumerId);
    const flow = flows.get(subscription.flowId);
    const group = subscriptions.get(subscription.brokerId) ?? [];
    group.push(subscription); subscriptions.set(subscription.brokerId, group);
    if (!broker) error('unknown-reference', `${path}/brokerId`, 'Broker does not exist.');
    else if (!['queue', 'event-stream', 'pubsub'].includes(broker.kind)) error('target-kind', `${path}/brokerId`, 'Subscription requires a broker.');
    if (!consumer) error('unknown-reference', `${path}/consumerId`, 'Consumer does not exist.');
    else if (consumer.kind !== 'message-consumer') error('target-kind', `${path}/consumerId`, 'Subscription requires a Message Consumer.');
    if (!flow) error('unknown-reference', `${path}/flowId`, 'Consumer flow does not exist.');
    else if (flow.entryComponentId !== subscription.consumerId) error('consumer-flow', `${path}/flowId`, 'Flow entry must match consumerId.');
    if (subscribedConsumers.has(subscription.consumerId)) error('consumer-subscription', `${path}/consumerId`, 'A consumer can belong to only one subscription.');
    subscribedConsumers.add(subscription.consumerId);
    if (broker?.kind === 'queue' && subscription.groupId !== null) error('subscription-group', `${path}/groupId`, 'Queue groupId must be null.');
    if ((broker?.kind === 'event-stream' || broker?.kind === 'pubsub') && subscription.groupId === null) error('subscription-group', `${path}/groupId`, 'This broker requires a groupId.');
    if (broker && consumer) edge(broker.id, consumer.id);
  });
  model.components.forEach((component, index) => {
    const count = subscriptions.get(component.id)?.length ?? 0;
    if ((component.kind === 'queue' || component.kind === 'event-stream') && count !== 1) error('subscription-count', `/components/${index}`, 'Queue and Event Stream require exactly one subscription.');
    if (component.kind === 'pubsub') {
      if (count < 1) error('subscription-count', `/components/${index}`, 'Pub/Sub requires at least one subscription.');
      const names = (subscriptions.get(component.id) ?? []).map(item => item.groupId);
      if (new Set(names).size !== names.length) error('subscription-group', `/components/${index}`, 'Pub/Sub subscription names must be unique within the broker.');
    }
  });

  model.workloads.forEach((workload, index) => {
    const path = `/workloads/${index}`;
    const entry = components.get(workload.entryId);
    if (!entry) error('unknown-reference', `${path}/entryId`, 'Workload entry does not exist.');
    else if (entry.kind !== 'http-service' && entry.kind !== 'load-balancer') error('entry-kind', `${path}/entryId`, 'Workloads must enter HTTP Service or Load Balancer.');
    if (workload.traffic.kind === 'spike') {
      const { startMs, endMs } = workload.traffic;
      if (!(startMs < endMs && endMs <= model.simulation.durationMs)) error('traffic-bounds', `${path}/traffic`, 'Spike requires startMs < endMs <= durationMs.');
      else if (Math.round(startMs * 1_000) >= Math.round(endMs * 1_000)) error('traffic-bounds', `${path}/traffic`, 'Spike boundaries must remain distinct in microseconds.');
    }
  });

  const schedules = model.schedules ?? [];
  if (model.schemaVersion !== model.engine.version) error('version-mismatch', '/engine/version', 'Schema and engine versions must be equal.');
  if (model.schemaVersion === '1.0.0') {
    if (model.schedules) error('schedule-version', '/schedules', 'Schedules require version 1.1.0.');
    if (model.workloads.length === 0) error('workload-required', '/workloads', 'Version 1.0.0 requires at least one workload.');
  } else if (!model.schedules) error('schedule-required', '/schedules', 'Version 1.1.0 requires at least one schedule.');
  // The engine does not run schedules yet. Never produce a result that silently omits them.
  if (model.schedules && purpose !== 'draft') error('schedules-not-executable', '/schedules', 'Scheduled jobs can be validated but cannot run yet.');

  const invoked = new Set<string>();
  const collectInvoked = (steps: Step[]): void => steps.forEach(step => {
    if (step.kind === 'invoke') invoked.add(step.targetId);
    else if (step.kind === 'cache') collectInvoked(step.missSteps);
  });
  model.flows.forEach(flow => collectInvoked(flow.steps));
  const arrivalEndUs = Math.round(model.simulation.durationMs * 1_000);
  const scheduled = new Set<string>();
  let scheduledRuns = 0;
  let pendingCapacity = 0;
  schedules.forEach((schedule, index) => {
    const path = `/schedules/${index}`;
    const target = components.get(schedule.targetId);
    let scopes = 1;
    if (!target) error('unknown-reference', `${path}/targetId`, 'Schedule target does not exist.');
    else if (target.kind !== 'processor') error('target-kind', `${path}/targetId`, 'Schedule target must be a Processor.');
    else {
      if (target.config.queueCapacity !== 0) error('schedule-target-queue', `${path}/targetId`, 'Schedule target requires queueCapacity 0.');
      if (invoked.has(target.id)) error('schedule-target-invoked', `${path}/targetId`, 'An invoke step cannot target a schedule target.');
      if (scheduled.has(target.id)) error('schedule-target-shared', `${path}/targetId`, 'Only one schedule can target a Processor.');
      scheduled.add(target.id);
      if (schedule.execution === 'per-instance') scopes = target.config.replicas;
    }
    const { trigger, overlap } = schedule;
    if (trigger.kind === 'fixed-interval' && !overlap) error('schedule-overlap', `${path}/overlap`, 'A fixed-interval schedule requires an overlap policy.');
    if (trigger.kind === 'fixed-delay' && overlap) error('schedule-overlap', `${path}/overlap`, 'A fixed-delay schedule cannot have an overlap policy.');
    if (overlap && overlap.policy !== 'skip') pendingCapacity += overlap.maxPending * scopes;
    const initialUs = Math.round(trigger.initialDelayMs * 1_000);
    if (initialUs >= arrivalEndUs) { error('schedule-start', `${path}/trigger/initialDelayMs`, 'initialDelayMs must be less than durationMs.'); return; }
    scheduledRuns += scopes * (trigger.kind === 'fixed-interval'
      ? Math.floor((arrivalEndUs - 1 - initialUs) / Math.round(trigger.intervalMs * 1_000)) + 1
      : Math.floor((arrivalEndUs - initialUs) / Math.round(trigger.delayMs * 1_000)) + 1);
  });

  // The same graph contains synchronous calls, broker deliveries, cache misses, and LB targets.
  const state = new Map<string, 'visiting' | 'done'>();
  let hasCycle = false;
  const visit = (id: string): void => {
    if (state.get(id) === 'visiting') {
      error('execution-cycle', `/components/${componentIndex.get(id)}`, 'Execution graph must be a DAG.'); hasCycle = true; return;
    }
    if (state.has(id)) return;
    state.set(id, 'visiting');
    for (const target of [...graph.get(id) ?? []].sort(asciiCompare)) visit(target);
    state.set(id, 'done');
  };
  for (const id of [...components.keys()].sort(asciiCompare)) visit(id);

  // Bound expansion too: a short DAG can repeatedly invoke the same downstream handler.
  if (!hasCycle) {
    const memo = new Map<string, number>();
    const stepCost = (steps: Step[]): number => steps.reduce((sum, step) => Math.min(LIMITS.hops + 1, sum + cost(step.targetId) + (step.kind === 'cache' ? stepCost(step.missSteps) : 0)), 0);
    const cost = (id: string): number => {
      if (memo.has(id)) return memo.get(id)!;
      const component = components.get(id);
      let count = 1;
      if (component?.kind === 'load-balancer') count += Math.max(0, ...component.config.targetFlowIds.map(flow => cost(flows.get(flow)?.entryComponentId ?? '')));
      else if (component && isCompute(component)) count += stepCost(handlers.get(id)?.[0]?.steps ?? []);
      else if (component && ['queue', 'event-stream', 'pubsub'].includes(component.kind)) count += (subscriptions.get(id) ?? []).reduce((sum, subscription) => sum + cost(subscription.consumerId), 0);
      count = Math.min(count, LIMITS.hops + 1); memo.set(id, count); return count;
    };
    // Only valid edges can be expanded safely. Kind/reference errors already reject the model.
    if (!diagnostics.some(item => item.severity === 'error')) {
      model.workloads.forEach((workload, index) => {
        if (cost(workload.entryId) > LIMITS.hops) error('hop-limit', `/workloads/${index}/entryId`, 'Worst-case root expansion exceeds 256 component visits.');
      });
      schedules.forEach((schedule, index) => {
        if (cost(schedule.targetId) > LIMITS.hops) error('hop-limit', `/schedules/${index}/targetId`, 'Worst-case root expansion exceeds 256 component visits.');
      });
    }
  }
  const reachable = new Set<string>();
  const pending = [...model.workloads.map(workload => workload.entryId), ...schedules.map(schedule => schedule.targetId)];
  for (let i = 0; i < pending.length; i++) {
    const id = pending[i]!;
    if (reachable.has(id)) continue;
    reachable.add(id); pending.push(...graph.get(id) ?? []);
  }
  model.components.forEach((component, index) => {
    if (!reachable.has(component.id)) warn('disconnected-component', `/components/${index}`, model.schedules ? 'Component is unreachable from HTTP workloads and schedules.' : 'Component is unreachable from HTTP workloads.');
  });

  model.sources.forEach((source, index) => {
    if (source.kind !== 'repository') return;
    const path = `/sources/${index}`;
    if (source.path.includes('\\') || source.path.includes('\0') || /^[a-z][a-z0-9+.-]*:/i.test(source.path) || source.path.split('/').some(part => part === '..' || part === '.' || part === '')) {
      error('relative-path', `${path}/path`, 'Evidence paths must be relative slash-separated paths without dot segments or schemes.');
    }
    if ((source.startLine === null) !== (source.endLine === null) || (source.startLine !== null && source.endLine !== null && source.startLine > source.endLine)) {
      error('source-lines', path, 'Line ranges must both be null or ordered positive integers.');
    }
  });
  const sourceIds = new Set(model.sources.map(source => source.id));
  model.claims.forEach((claim, index) => {
    const path = `/claims/${index}`;
    if (!pointerExists(model, claim.path)) error('claim-pointer', `${path}/path`, 'Claim pointer does not resolve in the original document.');
    claim.sourceIds.forEach((id, sourceIndex) => {
      if (!sourceIds.has(id)) error('unknown-reference', `${path}/sourceIds/${sourceIndex}`, 'Claim source does not exist.');
    });
    if (claim.classification === 'observed' && claim.sourceIds.length === 0) error('claim-evidence', `${path}/sourceIds`, 'Observed claims require evidence.');
    if (claim.classification === 'estimated' || claim.classification === 'assumed') warn('model-assumption', path, 'This claim uses an estimate or assumption.');
  });
  const grouped = new Set<string>();
  model.view?.applications?.forEach((app, i) => {
    app.componentIds.forEach((id, j) => {
      const path = `/view/applications/${i}/componentIds/${j}`;
      const component = components.get(id);
      if (!component) error('unknown-reference', path, 'Application member does not exist.');
      else if (!['http-service', 'message-consumer', 'processor'].includes(component.kind))
        error('application-role', path, 'Only HTTP services, message consumers and processors can be application roles.');
      if (grouped.has(id)) error('duplicate-role', path, 'An application role can occur only once.');
      grouped.add(id);
    });
  });
  const positioned = new Set<string>();
  model.view?.positions.forEach((position, index) => {
    if (!components.has(position.componentId)) error('unknown-reference', `/view/positions/${index}/componentId`, 'Position component does not exist.');
    if (positioned.has(position.componentId)) error('duplicate-position', `/view/positions/${index}/componentId`, 'A component can have at most one position.');
    positioned.add(position.componentId);
  });

  model.assumptions.forEach((assumption, index) => {
    if (!assumption.accepted) {
      if (purpose === 'publish' || model.review.status === 'approved') error('unaccepted-assumption', `/assumptions/${index}/accepted`, 'Publication approval requires accepted assumptions.');
      else warn('unaccepted-assumption', `/assumptions/${index}/accepted`, 'This assumption has not been accepted.');
    }
  });
  if (model.review.status === 'approved') {
    if (!validUtcTimestamp(model.review.approvedAt)) error('approval-timestamp', '/review/approvedAt', 'Approval time must be a valid UTC timestamp.');
    if (model.review.approvedModelHash !== modelHash(model)) error('approval-hash', '/review/approvedModelHash', 'Approval hash differs from the calculation model.');
  } else if (purpose === 'publish') error('approval-required', '/review/status', 'Publication requires user approval recorded by the AI host.');

  let configuredCapacity = pendingCapacity;
  let totalSlots = 0;
  for (const component of model.components) {
    totalSlots += effectiveSlots(component);
    if ('queueCapacity' in component.config) configuredCapacity += component.config.queueCapacity;
    else if (component.kind === 'queue') configuredCapacity += component.config.capacity;
    else if (component.kind === 'event-stream') configuredCapacity += component.config.partitions * component.config.capacityPerPartition;
    else if (component.kind === 'pubsub') configuredCapacity += component.config.capacityPerSubscription * (subscriptions.get(component.id)?.length ?? 0);
  }
  const expectedRoots = scheduledRuns + model.workloads.reduce((sum, workload) => sum + Math.max(0, expectedArrivals(workload.traffic, model.simulation.durationMs)), 0);
  const arrivalUpperBound = scheduledRuns + model.workloads.reduce((sum, workload) => sum + Math.ceil(Math.max(0, expectedArrivals(workload.traffic, model.simulation.durationMs))), 0);
  // HTTP arrivals give two samples (HTTP, E2E). Job runs give three.
  const latencySamplesUpperBound = 2 * arrivalUpperBound + scheduledRuns;
  const durationUs = Math.round(model.simulation.durationMs * 1_000) + Math.round(model.simulation.drainMs * 1_000);
  const intervalUs = Math.round(model.simulation.sampleIntervalMs * 1_000);
  const rawSnapshotCount = Math.ceil(durationUs / intervalUs) + 1;
  const pointsPerSnapshot = model.components.length + 1;
  const maximumSnapshots = Math.floor(LIMITS.seriesPoints / pointsPerSnapshot);
  const snapshotStride = Math.max(1, Math.ceil((rawSnapshotCount - 1) / (maximumSnapshots - 1)));
  const snapshotUpperBound = Math.ceil((rawSnapshotCount - 1) / snapshotStride) + 1;
  const seriesPointsUpperBound = snapshotUpperBound * pointsPerSnapshot;
  if (configuredCapacity > LIMITS.configuredCapacity) error('capacity-budget', '/components', 'Configured waiting capacity exceeds 1000000, including broker multipliers.');
  if (expectedRoots > LIMITS.expectedRoots) error('arrival-budget', '/workloads', model.schedules ? 'Expected roots across workloads and schedules exceed 200000.' : 'Expected roots across workloads exceed 200000.');
  if (latencySamplesUpperBound > LIMITS.latencySamples) error('sample-budget', '/workloads', 'Latency sample upper bound exceeds 1000000.');
  return { diagnostics, estimate: { expectedRoots, arrivalUpperBound, latencySamplesUpperBound, configuredCapacity, totalSlots, rawSnapshotCount, snapshotStride, snapshotUpperBound, pointsPerSnapshot, seriesPointsUpperBound } };
}
