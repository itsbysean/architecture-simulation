import Ajv2020 from 'ajv/dist/2020.js';
import schema from '../schema/result.schema.json' with { type: 'json' };
import { LIMITS } from './constants';
import { InputError } from './diagnostics';
import type { Diagnostic } from './diagnostics';
import type { CompletionMetrics, MessageMetrics, SimulationResult } from './results';
import { inspectJson } from './json';

const validateShape = new Ajv2020({ allErrors: true, strict: true, strictNumbers: true, ownProperties: true }).compile<SimulationResult>(schema);
export { schema as resultSchema };
export type ResultValidation = { ok: true; result: SimulationResult; diagnostics: Diagnostic[] } | { ok: false; diagnostics: Diagnostic[] };

export function validateSimulationResult(input: unknown): ResultValidation {
  try { inspectJson(input, null); }
  catch (error) {
    if (!(error instanceof InputError)) throw error;
    return { ok: false, diagnostics: [{ code: error.code, path: error.path, message: error.message, severity: 'error' }] };
  }
  if (!validateShape(input)) return { ok: false, diagnostics: (validateShape.errors ?? []).slice(0, 100).map(error => ({ code: `result-${error.keyword}`, path: error.instancePath, message: error.message ?? 'Invalid result.', severity: 'error' })) };
  const diagnostics: Diagnostic[] = [];
  const check = (condition: boolean, path: string, message: string): void => { if (!condition) diagnostics.push({ code: 'result-invariant', path, message, severity: 'error' }); };
  const completion = (metrics: CompletionMetrics, path: string): void => {
    check(metrics.offered === metrics.succeeded + metrics.failed + metrics.unfinished, path, 'Offered work must equal succeeded, failed, and unfinished work.');
    check(metrics.failureRate === (metrics.offered ? metrics.failed / metrics.offered : null), `${path}/failureRate`, 'Failure rate must use all offered work.');
    check(metrics.unfinishedRatio === (metrics.offered ? metrics.unfinished / metrics.offered : null), `${path}/unfinishedRatio`, 'Unfinished ratio must use all offered work.');
    for (const [key, count] of [['successLatency', metrics.succeeded], ['failedLatency', metrics.failed]] as const) {
      const latency = metrics[key]; const values = [latency.p50Us, latency.p95Us, latency.p99Us, latency.maxUs];
      check(latency.count === count, `${path}/${key}/count`, 'Latency samples must match their outcome count.');
      if (count === 0) check(values.every(value => value === null) && latency.sumUs === '0', `${path}/${key}`, 'Empty latency samples require null percentiles and zero sum.');
      else check(values.every(value => value !== null) && values.every((value, index) => index === 0 || value! >= values[index - 1]!) && BigInt(latency.sumUs) >= BigInt(latency.maxUs ?? 0), `${path}/${key}`, 'Nonempty latency percentiles must be ordered and bounded by their sum.');
    }
    for (const key of ['arrivalInterval', 'drainInterval'] as const) {
      const interval = metrics[key]; const duration = interval.endUs - interval.startUs;
      check(duration >= 0 && interval.perSecond === (duration ? interval.succeeded * 1_000_000 / duration : null), `${path}/${key}`, 'Throughput requires ordered interval bounds and the matching denominator.');
      check(duration !== 0 || interval.succeeded === 0, `${path}/${key}/succeeded`, 'An empty interval cannot contain successful completions.');
    }
    check(metrics.arrivalInterval.succeeded + metrics.drainInterval.succeeded === metrics.succeeded, path, 'Arrival and drain throughput counts must cover successful completions once.');
    check(metrics.arrivalInterval.endUs <= input.simulatedUntilUs && metrics.drainInterval.endUs >= metrics.arrivalInterval.endUs, path, 'Throughput intervals must match observation bounds.');
  };
  const messages = (metrics: MessageMetrics, path: string): void => check(metrics.acceptedCopies === metrics.completedCopies + metrics.failedCopies + metrics.queuedCopies + metrics.inFlightCopies, path, 'Accepted copies must equal terminal, queued, and in-flight copies.');
  completion(input.http, '/http'); completion(input.e2e, '/e2e'); messages(input.messages, '/messages');
  check(input.http.offered === input.e2e.offered && input.e2e.succeeded <= input.http.succeeded && input.e2e.succeeded + input.e2e.failed <= input.http.succeeded + input.http.failed, '/e2e', 'Roots cannot terminate before their HTTP boundary.');
  const reasons = input.status === 'completed' ? ['empty', 'drain'] : input.status === 'cancelled' ? ['cancelled'] : ['max-events', 'max-active-roots', 'max-messages', 'max-latency-samples'];
  check(reasons.includes(input.cutoffReason), '/cutoffReason', 'Cutoff reason must match run status.');
  input.components.forEach((component, index) => {
    const path = `/components/${index}`;
    check(component.arrivals === component.succeeded + component.failed + component.active + component.queued, path, 'Component arrivals must conserve work.');
    check(component.failed >= component.capacityRejected && component.started === component.succeeded + component.failed - component.capacityRejected + component.active, path, 'Starts must exclude admission rejections.');
    check(component.kind === 'load-balancer' ? component.slots === 0 && component.queued === 0 : component.slots > 0 && component.active <= component.slots, path, 'Active work must fit component slots.');
    check(component.maxQueue >= component.queued && component.waitCount === component.started, path, 'Queue maxima and wait counts must cover their samples.');
    check(component.meanQueue === (input.simulatedUntilUs ? Number(BigInt(component.queueAreaUs)) / input.simulatedUntilUs : null), `${path}/meanQueue`, 'Mean queue must come from the integrated area.');
    check(component.meanWaitUs === (component.waitCount ? Number(BigInt(component.waitSumUs)) / component.waitCount : null), `${path}/meanWaitUs`, 'Mean wait must come from the wait sum and count.');
    check(component.occupancy === (component.slots && input.simulatedUntilUs ? Number(BigInt(component.activeAreaUs)) / (component.slots * input.simulatedUntilUs) : null), `${path}/occupancy`, 'Occupancy must come from active-slot time.');
    if (component.kind === 'message-consumer') check(component.queued === 0 && component.queueAreaUs === '0', path, 'Consumer waiting belongs at the broker.');
  });
  input.brokers.forEach((broker, index) => {
    messages(broker, `/brokers/${index}`);
    check(broker.lag === broker.queuedCopies + broker.inFlightCopies && broker.maxBacklog >= broker.queuedCopies, `/brokers/${index}`, 'Broker lag and backlog maxima must match copy counts.');
    check(broker.meanBacklog === (input.simulatedUntilUs ? Number(BigInt(broker.backlogAreaUs)) / input.simulatedUntilUs : null), `/brokers/${index}/meanBacklog`, 'Mean backlog must come from its integrated area.');
  });
  for (const key of Object.keys(input.messages) as (keyof MessageMetrics)[]) check(input.messages[key] === input.brokers.reduce((sum, broker) => sum + broker[key], 0), `/messages/${key}`, 'Global message counts must equal broker counts.');
  input.partitions.forEach((partition, index) => check(partition.inFlight <= 1 && partition.accepted === partition.completed + partition.failed + partition.backlog + partition.inFlight, `/partitions/${index}`, 'Partitions must conserve copies and allow at most one in flight.'));
  const ids = [...input.components.map(component => component.componentId), ...input.brokers.map(broker => broker.componentId)];
  check(new Set(ids).size === ids.length, '/components', 'Component and broker IDs must be unique.');
  let points = 0;
  input.snapshots.forEach((snapshot, index) => {
    points += snapshot.components.length + 1;
    check(snapshot.atUs <= input.simulatedUntilUs && (index === 0 ? snapshot.atUs === 0 : snapshot.atUs > input.snapshots[index - 1]!.atUs), `/snapshots/${index}/atUs`, 'Snapshot times must start at zero and increase within the run.');
    check(snapshot.httpSucceeded <= input.http.succeeded && snapshot.e2eSucceeded <= input.e2e.succeeded, `/snapshots/${index}`, 'Snapshot success counts must not exceed final counts.');
    check(snapshot.components.length === ids.length && new Set(snapshot.components.map(component => component.componentId)).size === ids.length && snapshot.components.every(component => ids.includes(component.componentId)), `/snapshots/${index}/components`, 'Snapshots must cover each component once.');
  });
  check(points <= LIMITS.seriesPoints, '/snapshots', 'Combined aggregate and component series exceed the point budget.');
  check(input.snapshots.at(-1)!.atUs === input.simulatedUntilUs, '/snapshots', 'Final snapshot must match the terminal time.');
  check(input.http.successLatency.count + input.http.failedLatency.count + input.e2e.successLatency.count + input.e2e.failedLatency.count <= LIMITS.latencySamples, '/http', 'Exact latency samples exceed the fixed sample budget.');
  return diagnostics.length ? { ok: false, diagnostics } : { ok: true, result: input, diagnostics };
}
