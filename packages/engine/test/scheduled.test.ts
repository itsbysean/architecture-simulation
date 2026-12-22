import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { validateSimulationResult } from '@architecture-simulation/contract';
import type { Architecture, Component, ScheduleMetrics, SimulationResult } from '@architecture-simulation/contract';
import { ModelValidationError, Simulation } from '../src/index';
import type { SimulationOptions } from '../src/index';

type Schedule = NonNullable<Architecture['schedules']>[number];
type Overlap = NonNullable<Schedule['overlap']>;

const load = (name: string): Architecture => JSON.parse(readFileSync(new URL(`../../../fixtures/valid/${name}.json`, import.meta.url), 'utf8')) as Architecture;
const job = (id: string, processingMs: number, concurrency = 1): Component => ({ id, kind: 'processor', label: id, config: { replicas: 1, concurrency, queueCapacity: 0, processing: { kind: 'fixed', valueMs: processingMs } } });
const interval = (id: string, targetId: string, overlap: Overlap, initialDelayMs = 0, intervalMs = 10): Schedule => ({ id, targetId, execution: 'single', trigger: { kind: 'fixed-interval', initialDelayMs, intervalMs }, overlap });
const wait = (maxPending: number): Overlap => ({ policy: 'wait', maxPending });

/** One dedicated job and no workload, as in the contract reference traces. */
function jobOnly(processingMs: number, durationMs: number, drainMs: number, overlap: Overlap = { policy: 'skip' }, concurrency = 1): Architecture {
  const model = load('http-fixed');
  model.schemaVersion = '1.1.0'; model.engine.version = '1.1.0';
  model.simulation.durationMs = durationMs; model.simulation.drainMs = drainMs;
  model.components = [job('job', processingMs, concurrency)];
  model.flows = [{ id: 'job_flow', entryComponentId: 'job', steps: [] }];
  model.workloads = [] as unknown as Architecture['workloads'];
  model.schedules = [interval('sync', 'job', overlap)];
  return model;
}
/** HTTP API 2ms, Processor 3ms, DB 5ms, plus a job that uses the same DB. One HTTP arrival at 1ms. */
function shared(jobMs: number, dbQueueCapacity: number): Architecture {
  const model = load('http-fixed');
  model.schemaVersion = '1.1.0'; model.engine.version = '1.1.0';
  model.simulation.durationMs = 2; model.simulation.drainMs = 100;
  model.workloads[0]!.traffic = { kind: 'constant', rps: 1000 };
  const db = model.components.find(component => component.id === 'db')!;
  if (db.kind !== 'db') throw new Error('DB fixture required.');
  db.config.queueCapacity = dbQueueCapacity;
  model.components.push(job('job', jobMs));
  model.flows.push({ id: 'job_flow', entryComponentId: 'job', steps: [{ id: 'job_db', kind: 'access', targetId: 'db' }] });
  model.schedules = [interval('sync', 'job', { policy: 'skip' })];
  return model;
}

function run(model: Architecture, options: SimulationOptions = {}, batch = 10_000) {
  const starts: string[] = []; const processed: string[] = [];
  const simulation = new Simulation(model, {
    unreleasedSchedules: true,
    started: event => starts.push(`${event.rootId}/${event.componentId}@${event.timeUs}`),
    trace: event => { if (event.label.startsWith('processed:')) processed.push(`${event.label.slice('processed:'.length)}@${event.timeUs}`); },
    ...options
  });
  while (!simulation.terminal) simulation.batch(batch);
  const result = simulation.result();
  expect(validateSimulationResult(result).diagnostics).toEqual([]);
  return { simulation, result, counters: countersOf(result), starts, processed };
}
const countersOf = (result: SimulationResult) => (result.schedules ?? []).map(({ scheduleId, triggered, skipped, rejected, started, succeeded, failed, unfinished }) =>
  ({ scheduleId, triggered, skipped, rejected, started, succeeded, failed, unfinished }));
const counts = (triggered: number, skipped: number, rejected: number, started: number, succeeded: number, failed: number, unfinished: number) =>
  ({ scheduleId: 'sync', triggered, skipped, rejected, started, succeeded, failed, unfinished });

describe('fixed-interval schedules: contract reference traces', () => {
  it('does not overlap when a run completes at the trigger time', () => {
    const { result, counters, starts, processed } = run(jobOnly(10, 25, 20));
    expect(starts).toEqual(['sync:1/job@0', 'sync:2/job@10000', 'sync:3/job@20000']);
    expect(processed).toEqual(['job:sync:1@10000', 'job:sync:2@20000', 'job:sync:3@30000']);
    expect(counters).toEqual([counts(3, 0, 0, 3, 3, 0, 0)]);
    expect(result).toMatchObject({ status: 'completed', simulatedUntilUs: 30000, http: { offered: 0 }, e2e: { offered: 0 } });
  });
  it('finishes at the last completion when the last trigger is skipped', () => {
    const { result, counters, starts } = run(jobOnly(25, 25, 20));
    expect(starts).toEqual(['sync:1/job@0']);
    expect(counters).toEqual([counts(3, 2, 0, 1, 1, 0, 0)]);
    expect(result).toMatchObject({ cutoffReason: 'empty', simulatedUntilUs: 25000 });
  });
  it('keeps one pending run, rejects the next, and runs pending work in drain', () => {
    const { result, counters, starts, processed } = run(jobOnly(25, 35, 100, wait(1)));
    expect(starts).toEqual(['sync:1/job@0', 'sync:2/job@25000', 'sync:4/job@50000']);
    expect(processed).toEqual(['job:sync:1@25000', 'job:sync:2@50000', 'job:sync:4@75000']);
    expect(counters).toEqual([counts(4, 0, 1, 3, 3, 0, 0)]);
    expect(result.simulatedUntilUs).toBe(75000);
    expect(result.components[0]).toMatchObject({ arrivals: 3, maxQueue: 0, capacityRejected: 0 });
  });
  it('decides the trigger after the pending run of the same time starts', () => {
    const { counters, starts } = run(jobOnly(20, 25, 100, wait(1)));
    expect(starts).toEqual(['sync:1/job@0', 'sync:2/job@20000', 'sync:3/job@40000']);
    expect(counters).toEqual([counts(3, 0, 0, 3, 3, 0, 0)]);
  });
});

describe('fixed-interval schedules: concurrent policy', () => {
  it('rejects a run when all slots are busy and nothing can wait', () => {
    const { counters, starts } = run(jobOnly(25, 35, 100, { policy: 'concurrent', maxPending: 0 }, 2));
    expect(starts).toEqual(['sync:1/job@0', 'sync:2/job@10000', 'sync:4/job@30000']);
    expect(counters).toEqual([counts(4, 0, 1, 3, 3, 0, 0)]);
  });
  it('starts pending work in FIFO order when a slot becomes free', () => {
    const { counters, starts } = run(jobOnly(25, 35, 100, { policy: 'concurrent', maxPending: 1 }, 2));
    expect(starts).toEqual(['sync:1/job@0', 'sync:2/job@10000', 'sync:3/job@25000', 'sync:4/job@35000']);
    expect(counters).toEqual([counts(4, 0, 0, 4, 4, 0, 0)]);
  });
});

describe('fixed-interval schedules: order at equal time', () => {
  it('runs workload arrivals first and then schedules by ID', () => {
    const model = shared(1, 100);
    model.components.push(job('job_b', 1)); model.flows.push({ id: 'job_b_flow', entryComponentId: 'job_b', steps: [] });
    model.schedules = [interval('b', 'job_b', { policy: 'skip' }, 1), interval('a', 'job', { policy: 'skip' }, 1)];
    const { starts, counters } = run(model);
    expect(starts.filter(start => start.endsWith('@1000'))).toEqual(['orders:1/api@1000', 'a:1/job@1000', 'b:1/job_b@1000']);
    expect(counters.map(counter => counter.scheduleId)).toEqual(['a', 'b']);
  });
  it('keeps arrivals first when the trigger time was known before the arrival time', () => {
    const model = shared(1, 100);
    model.components.push(job('job_b', 0.1)); model.flows.push({ id: 'job_b_flow', entryComponentId: 'job_b', steps: [] });
    model.schedules = [interval('sync', 'job_b', { policy: 'skip' }, 0, 1)];
    const { starts } = run(model);
    expect(starts.filter(start => start.endsWith('@1000'))).toEqual(['orders:1/api@1000', 'sync:2/job_b@1000']);
  });
});

describe('fixed-interval schedules: shared resources and run boundary', () => {
  it('delays HTTP work behind a job and keeps jobs out of HTTP metrics', () => {
    const { result, counters } = run(shared(3, 100));
    expect(result.http).toMatchObject({ offered: 1, succeeded: 1, successLatency: { maxUs: 12000 } });
    expect(result.e2e).toMatchObject({ offered: 1, succeeded: 1, successLatency: { maxUs: 12000 } });
    expect(result.components.find(component => component.componentId === 'db')).toMatchObject({ arrivals: 2, succeeded: 2 });
    expect(counters).toEqual([counts(1, 0, 0, 1, 1, 0, 0)]);
    expect(result.simulatedUntilUs).toBe(13000);
  });
  it('fails the job when the shared DB rejects it', () => {
    const { result, counters } = run(shared(7, 0));
    expect(result.http).toMatchObject({ succeeded: 1, failed: 0, successLatency: { maxUs: 10000 } });
    expect(counters).toEqual([counts(1, 0, 0, 1, 0, 1, 0)]);
  });
  it('ends the run at handler completion, and the simulation waits for the consumer', () => {
    const model = jobOnly(1, 25, 200);
    const source = load('async-fixed');
    model.components.push(...source.components.filter(component => component.id !== 'api'));
    const worker = model.components.find(component => component.id === 'worker')!;
    if (worker.kind !== 'message-consumer') throw new Error('Consumer fixture required.');
    worker.config.replicas = 1; worker.config.concurrency = 1; worker.config.processing = { kind: 'fixed', valueMs: 50 };
    model.flows[0]!.steps = [{ id: 'job_publish', kind: 'publish', targetId: 'events' }];
    model.flows.push(source.flows.find(flow => flow.id === 'consumer_flow')!);
    model.subscriptions = source.subscriptions;
    const { result, counters } = run(model);
    expect(counters).toEqual([counts(3, 0, 0, 3, 3, 0, 0)]);
    expect(result.messages).toMatchObject({ completedCopies: 3, queuedCopies: 0, inFlightCopies: 0 });
    // Three consumers of 50 + 4 ms in sequence, from the first delivery at 2 ms.
    expect(result.simulatedUntilUs).toBe(164000);
  });
});

describe('fixed-interval schedules: terminal states', () => {
  it('counts active and pending runs as unfinished at the cutoff', () => {
    const { result, counters } = run(jobOnly(25, 35, 5, wait(5)));
    expect(result).toMatchObject({ status: 'completed', cutoffReason: 'drain', simulatedUntilUs: 40000 });
    expect(counters).toEqual([counts(4, 0, 0, 2, 1, 0, 3)]);
  });
  it('reports live runs as unfinished after cancel', () => {
    const simulation = new Simulation(jobOnly(25, 1000, 100, wait(5)), { unreleasedSchedules: true });
    simulation.batch(5); simulation.cancel();
    expect(simulation.liveRoots).toBe(2);
    const result = simulation.result();
    expect(result.status).toBe('cancelled');
    expect(validateSimulationResult(result).diagnostics).toEqual([]);
    expect(countersOf(result)).toEqual([counts(2, 0, 0, 1, 0, 0, 2)]);
  });
  it('reports live runs as unfinished at the event limit', () => {
    const model = jobOnly(25, 1000, 100, wait(5)); model.simulation.budgets.maxEvents = 6;
    const { result, counters } = run(model);
    expect(result).toMatchObject({ status: 'limit-exceeded', cutoffReason: 'max-events' });
    expect(counters).toEqual([counts(2, 0, 0, 1, 0, 0, 2)]);
  });
  it('counts a trigger that the root budget denies as unfinished', () => {
    const model = jobOnly(25, 35, 100, wait(5)); model.simulation.budgets.maxActiveRoots = 1;
    const { result, counters } = run(model);
    expect(result).toMatchObject({ status: 'limit-exceeded', cutoffReason: 'max-active-roots' });
    expect(counters).toEqual([counts(2, 0, 0, 1, 0, 0, 2)]);
  });
  it('gives the same bytes for batch sizes 1 and 10000', () => {
    for (const model of [() => shared(3, 100), () => jobOnly(25, 35, 100, wait(1))]) {
      const one = run(model(), {}, 1); const many = run(model());
      expect(JSON.stringify([one.result, one.counters, one.starts])).toBe(JSON.stringify([many.result, many.counters, many.starts]));
    }
  });
});

describe('fixed-interval schedules: release guard', () => {
  it('rejects schedules without the unreleased option', () => {
    expect(() => new Simulation(jobOnly(1, 25, 1))).toThrow(ModelValidationError);
  });
});

const delayed = (delayMs: number, execution: Schedule['execution'] = 'single'): Schedule => ({ id: 'sync', targetId: 'job', execution, trigger: { kind: 'fixed-delay', initialDelayMs: 0, delayMs } });

/** Job only, fixed-delay. */
function delayJob(processingMs: number, delayMs: number, durationMs: number, drainMs = 100): Architecture {
  const model = jobOnly(processingMs, durationMs, drainMs);
  model.schedules = [delayed(delayMs)];
  return model;
}
function replicate(model: Architecture, replicas: number, concurrency = 1): Architecture {
  const target = model.components.find(component => component.id === 'job')!;
  if (target.kind !== 'processor') throw new Error('Processor required.');
  target.config.replicas = replicas; target.config.concurrency = concurrency;
  model.schedules![0].execution = 'per-instance';
  return model;
}
/** Two replicas that share a DB with one slot, so their run times differ. */
function twoInstances(schedule: Schedule, durationMs: number, drainMs = 100): Architecture {
  const model = jobOnly(1, durationMs, drainMs);
  const db = load('http-fixed').components.find(component => component.id === 'db')!;
  model.components.push(db);
  model.flows[0]!.steps = [{ id: 'job_db', kind: 'access', targetId: 'db' }];
  model.schedules = [schedule];
  return replicate(model, 2);
}
/** HTTP arrivals at 100 ms steps and a job whose delay triggers are known only at completion. */
function lateArrival(delayMs: number): Architecture {
  const model = load('http-fixed');
  model.schemaVersion = '1.1.0'; model.engine.version = '1.1.0';
  model.simulation.durationMs = 150; model.simulation.drainMs = 100;
  model.components.push(job('job', 10)); model.flows.push({ id: 'job_flow', entryComponentId: 'job', steps: [] });
  model.schedules = [delayed(delayMs)];
  return model;
}

describe('fixed-delay schedules', () => {
  it('waits for completion before the delay starts', () => {
    const { result, counters, starts } = run(delayJob(10, 5, 40));
    expect(starts).toEqual(['sync:1/job@0', 'sync:2/job@15000', 'sync:3/job@30000']);
    expect(counters).toEqual([counts(3, 0, 0, 3, 3, 0, 0)]);
    expect(result).toMatchObject({ cutoffReason: 'empty', simulatedUntilUs: 40000 });
  });
  it('does not trigger at the duration', () => {
    const { result, counters } = run(delayJob(10, 10, 20));
    expect(counters).toEqual([counts(1, 0, 0, 1, 1, 0, 0)]);
    expect(result.simulatedUntilUs).toBe(10000);
  });
  it('schedules the next delay after a failed run', () => {
    const model = delayJob(1, 5, 10);
    model.components.push({ id: 'partner', kind: 'external-service', label: 'Partner', config: { concurrency: 1, queueCapacity: 0, processing: { kind: 'fixed', valueMs: 1 }, failureProbability: 1 } });
    model.flows[0]!.steps = [{ id: 'job_call', kind: 'call', targetId: 'partner' }];
    const { result, counters, starts } = run(model);
    expect(starts.filter(start => start.includes('/job@'))).toEqual(['sync:1/job@0', 'sync:2/job@7000']);
    expect(counters).toEqual([counts(2, 0, 0, 2, 0, 2, 0)]);
    expect(result.simulatedUntilUs).toBe(9000);
  });
  it('runs delay triggers that come before the next known arrival', () => {
    const { result, counters, starts } = run(lateArrival(5));
    expect(starts.filter(start => start.includes('/job@'))).toEqual(Array.from({ length: 10 }, (_, index) => `sync:${index + 1}/job@${index * 15000}`));
    expect(starts).toContain('orders:1/api@100000');
    expect(counters).toEqual([counts(10, 0, 0, 10, 10, 0, 0)]);
    expect(result.http).toMatchObject({ offered: 1, succeeded: 1 });
    expect(result.simulatedUntilUs).toBe(145000);
  });
  it('runs an arrival before a delay trigger of the same time', () => {
    const admitted: string[] = [];
    run(lateArrival(10), { trace: event => { if (event.timeUs === 100000 && event.label.startsWith('admit:')) admitted.push(event.label); } });
    expect(admitted).toEqual(['admit:orders:1', 'admit:sync:6']);
  });
});

describe('per-instance schedules', () => {
  it('keeps one delay chain for each replica', () => {
    const { result, counters, starts } = run(twoInstances(delayed(10), 25));
    expect(starts.filter(start => start.includes('/job@'))).toEqual(['sync:0:1/job@0', 'sync:1:1/job@0', 'sync:0:2/job@16000', 'sync:1:2/job@21000']);
    expect(counters).toEqual([counts(4, 0, 0, 4, 4, 0, 0)]);
    expect(result.simulatedUntilUs).toBe(27000);
  });
  it('applies the overlap policy to each replica', () => {
    const { result, counters, starts } = run(twoInstances(interval('sync', 'job', { policy: 'skip' }), 15));
    expect(starts.filter(start => start.includes('/job@'))).toEqual(['sync:0:1/job@0', 'sync:1:1/job@0', 'sync:0:2/job@10000']);
    expect(counters).toEqual([counts(4, 1, 0, 3, 3, 0, 0)]);
    expect(result.simulatedUntilUs).toBe(16000);
  });
  it('counts an unfinished chain at the cutoff', () => {
    const { result, counters } = run(twoInstances(delayed(10), 25, 0));
    expect(result).toMatchObject({ cutoffReason: 'drain', simulatedUntilUs: 25000 });
    expect(counters).toEqual([counts(4, 0, 0, 4, 3, 0, 1)]);
  });
  it('keeps each run on the slots of its replica', () => {
    for (const [maxPending, rejected, times] of [[0, 2, [0, 10, 30]], [1, 0, [0, 10, 25, 35]]] as const) {
      const slots: [string, number, number][] = [];
      const model = replicate(jobOnly(25, 35, 100, { policy: 'concurrent', maxPending }, 2), 2, 2);
      const { counters } = run(model, { started: event => slots.push([event.rootId, event.slot, event.timeUs]) });
      expect(slots.filter(([, , time]) => time === 0).map(([, slot]) => slot)).toEqual([0, 2]);
      for (const [rootId, slot] of slots) expect(Math.floor(slot / 2)).toBe(Number(rootId.split(':')[1]));
      for (const replica of [0, 1]) expect(slots.filter(([rootId]) => rootId.startsWith(`sync:${replica}:`)).map(([, , time]) => time / 1000)).toEqual(times);
      expect(counters).toEqual([counts(8, 0, rejected, 8 - rejected, 8 - rejected, 0, 0)]);
    }
  });
  it('orders replicas by number', () => {
    const { starts } = run(replicate(delayJob(1, 100, 5), 11));
    expect(starts).toEqual(Array.from({ length: 11 }, (_, replica) => `sync:${replica}:1/job@0`));
  });
  it('reports live delay runs as unfinished after cancel', () => {
    let started = 0;
    const simulation = new Simulation(delayJob(10, 5, 40), { unreleasedSchedules: true, started: () => { started++; } });
    while (started < 2) simulation.batch(1);
    simulation.cancel();
    const result = simulation.result();
    expect(validateSimulationResult(result).diagnostics).toEqual([]);
    expect(countersOf(result)).toEqual([counts(2, 0, 0, 2, 1, 0, 1)]);
  });
  it('gives the same bytes for batch sizes 1 and 10000', () => {
    for (const model of [() => twoInstances(delayed(10), 25), () => lateArrival(10)]) {
      const one = run(model(), {}, 1); const many = run(model());
      expect(JSON.stringify([one.result, one.counters, one.starts])).toBe(JSON.stringify([many.result, many.counters, many.starts]));
    }
  });
});

/** A job that publishes to a queue with one slow consumer. */
function publishingJob(drainMs = 200): Architecture {
  const model = jobOnly(1, 25, drainMs);
  const source = load('async-fixed');
  model.components.push(...source.components.filter(component => component.id !== 'api'));
  const worker = model.components.find(component => component.id === 'worker')!;
  if (worker.kind !== 'message-consumer') throw new Error('Consumer fixture required.');
  worker.config.replicas = 1; worker.config.concurrency = 1; worker.config.processing = { kind: 'fixed', valueMs: 50 };
  model.flows[0]!.steps = [{ id: 'job_publish', kind: 'publish', targetId: 'events' }];
  model.flows.push(source.flows.find(flow => flow.id === 'consumer_flow')!);
  model.subscriptions = source.subscriptions;
  return model;
}

describe('schedule results', () => {
  const only = (result: SimulationResult) => result.schedules![0]!;

  it('reports the versions and the exact latency of each run', () => {
    const { result } = run(jobOnly(25, 35, 100, wait(1)));
    expect(result).toMatchObject({ schemaVersion: '1.1.0', engineVersion: '1.1.0' });
    expect(only(result)).toMatchObject({
      startDelay: { count: 3, sumUs: '35000', p50Us: 15000, maxUs: 20000 },
      successLatency: { count: 3, sumUs: '110000', p50Us: 40000, maxUs: 45000 },
      failedLatency: { count: 0, p50Us: null },
      e2e: { succeeded: 3, failed: 0, unfinished: 0, successLatency: { sumUs: '110000' } }
    });
  });
  it('separates run completion from job end-to-end completion', () => {
    expect(only(run(publishingJob()).result)).toMatchObject({
      successLatency: { count: 3, sumUs: '6000', maxUs: 2000 },
      e2e: { succeeded: 3, successLatency: { sumUs: '300000', p50Us: 100000, maxUs: 144000 } }
    });
    expect(only(run(publishingJob(35)).result)).toMatchObject({ succeeded: 3, unfinished: 0, e2e: { succeeded: 1, failed: 0, unfinished: 2 } });
  });
  it('fails end-to-end, but not the run, when a consumer fails', () => {
    const model = publishingJob(500);
    model.components.push({ id: 'partner', kind: 'external-service', label: 'Partner', config: { concurrency: 1, queueCapacity: 0, processing: { kind: 'fixed', valueMs: 1 }, failureProbability: 1 } });
    model.flows[1]!.steps = [{ id: 'consumer_call', kind: 'call', targetId: 'partner' }];
    expect(only(run(model).result)).toMatchObject({ succeeded: 3, failed: 0, e2e: { succeeded: 0, failed: 3, unfinished: 0 } });
  });
  it('counts a denied trigger as an unfinished run without an admitted job', () => {
    const model = jobOnly(25, 35, 100, wait(5)); model.simulation.budgets.maxActiveRoots = 1;
    expect(only(run(model).result)).toMatchObject({ unfinished: 2, e2e: { unfinished: 1 } });
  });
  it('gives a 1.0.0 result no schedules key', () => {
    const result = new Simulation(load('http-fixed'));
    while (!result.terminal) result.batch();
    expect('schedules' in result.result()).toBe(false);
  });

  it.each<[string, (result: SimulationResult) => void, string]>([
    ['different versions', result => { result.engineVersion = '1.0.0'; }, '/engineVersion'],
    ['schedules in 1.0.0', result => { result.schemaVersion = result.engineVersion = '1.0.0' as const; }, '/schedules'],
    ['1.1.0 without schedules', result => { delete result.schedules; }, '/schedules'],
    ['a wrong order', result => { (result.schedules as ScheduleMetrics[]).push({ ...result.schedules![0], scheduleId: 'a' }); }, '/schedules/1/scheduleId'],
    ['a lost run', result => { result.schedules![0].triggered++; }, '/schedules/0'],
    ['too few starts', result => { result.schedules![0].started = 2; }, '/schedules/0/started'],
    ['a missing delay sample', result => { result.schedules![0].startDelay.count = 2; }, '/schedules/0/startDelay/count'],
    ['end-to-end without a run', result => { result.schedules![0].e2e.succeeded = 4; }, '/schedules/0/e2e'],
    ['too many admitted runs', result => { result.schedules![0].e2e.unfinished = 1; }, '/schedules/0/e2e/unfinished'],
    ['an accepted trigger without a job', result => { result.schedules![0].triggered++; result.schedules![0].unfinished++; }, '/schedules']
  ])('rejects %s', (_, change, path) => {
    const result = run(jobOnly(25, 35, 100, wait(1))).result;
    change(result);
    const checked = validateSimulationResult(result);
    expect(checked.ok).toBe(false);
    expect(checked.diagnostics.map(diagnostic => diagnostic.path)).toContain(path);
  });
});
