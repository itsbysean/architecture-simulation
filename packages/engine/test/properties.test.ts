import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { canonicalJson, validateArchitecture, validateSimulationResult } from '@architecture-simulation/contract';
import type { Architecture } from '@architecture-simulation/contract';
import { Simulation, runSimulation } from '../src/index';

describe('bounded twelve-kind replay properties', () => {
  for (let seed = 0; seed < 24; seed++) it(`conserves and replays seed ${seed} across set order and scheduling`, () => {
    const model = JSON.parse(readFileSync(new URL('../../../fixtures/valid/all-kinds.json', import.meta.url), 'utf8')) as Architecture;
    model.simulation.seed = seed; model.simulation.durationMs = 100; model.simulation.drainMs = seed % 3 === 0 ? 0 : 1000;
    model.workloads[0]!.traffic = seed % 3 === 0 ? { kind: 'constant', rps: 600 } : seed % 3 === 1 ? { kind: 'ramp', startRps: 100, endRps: 800 } : { kind: 'spike', baseRps: 100, peakRps: 1000, startMs: 20, endMs: 80 };
    for (const [index, component] of model.components.entries()) {
      if ('processing' in component.config) component.config.processing = index % 3 === 0 ? { kind: 'fixed', valueMs: 1 + seed % 4 } : index % 3 === 1 ? { kind: 'uniform', minMs: 1, maxMs: 5 } : { kind: 'lognormal', meanMs: 3, stddevMs: 2, maxMs: 7 };
      if ('queueCapacity' in component.config && component.kind !== 'message-consumer') component.config.queueCapacity = seed % 4;
      if (component.kind === 'cache') component.config.hitRatio = [0, 0.5, 1][seed % 3]!;
      if (component.kind === 'external-service') component.config.failureProbability = [0, 0.2, 1][seed % 3]!;
      if (component.kind === 'event-stream') { component.config.partitions = 2; component.config.partitioning = seed % 2 ? 'key-hash' : 'round-robin'; component.config.capacityPerPartition = 2; }
    }
    expect(validateArchitecture(model).ok).toBe(true);
    const expected = runSimulation(model); expect(validateSimulationResult(expected).ok).toBe(true);
    const reordered = structuredClone(model); reordered.components.reverse(); reordered.flows.reverse(); reordered.subscriptions.reverse(); reordered.workloads.reverse();
    for (const size of [1, 13, 10000]) {
      const simulation = new Simulation(reordered);
      while (!simulation.terminal) { simulation.batch(size); if (!simulation.terminal) { simulation.pause(); simulation.resume(); } }
      expect(canonicalJson(simulation.result())).toBe(canonicalJson(expected)); expect(simulation.retainedWork).toBe(0);
    }
  });
});

describe('scheduled job result invariants', () => {
  const statuses = new Set<string>();
  /** Every choice comes from the seed. */
  function scheduledModel(seed: number): Architecture {
    const fixture = (name: string): Architecture => JSON.parse(readFileSync(new URL(`../../../fixtures/valid/${name}.json`, import.meta.url), 'utf8')) as Architecture;
    let state = seed + 1;
    const pick = <T>(values: readonly T[]): T => { state = (state * 48271) % 2147483647; return values[state % values.length]!; };
    const model = fixture('http-fixed');
    model.schemaVersion = '1.1.0'; model.engine.version = '1.1.0';
    model.simulation.seed = seed; model.simulation.durationMs = pick([20, 60, 100]); model.simulation.drainMs = pick([0, 5, 1000]);
    model.components = [{ id: 'partner', kind: 'external-service', label: 'Partner', config: { concurrency: pick([1, 2, 8]), queueCapacity: pick([0, 2, 100]), processing: { kind: 'uniform', minMs: 1, maxMs: 6 }, failureProbability: pick([0, 0.3, 1]) } }];
    model.flows = [] as unknown as Architecture['flows']; model.schedules = [] as unknown as NonNullable<Architecture['schedules']>;
    const publishes = pick([false, true]);
    if (publishes) {
      const source = fixture('async-fixed');
      model.components.push(...source.components.filter(component => component.id !== 'api'));
      model.flows.push(source.flows.find(flow => flow.id === 'consumer_flow')!);
      model.subscriptions = source.subscriptions;
    }
    for (const id of pick([['a'], ['a', 'b']])) {
      model.components.push({ id: `job_${id}`, kind: 'processor', label: id, config: { replicas: pick([1, 2, 3]), concurrency: pick([1, 2, 3]), queueCapacity: 0, processing: { kind: 'uniform', minMs: 1, maxMs: pick([3, 25]) } } });
      model.flows.push({ id: `job_${id}_flow`, entryComponentId: `job_${id}`, steps: [{ id: `${id}_call`, kind: 'call', targetId: 'partner' }, ...(publishes ? [{ id: `${id}_publish`, kind: 'publish' as const, targetId: 'events' }] : [])] });
      const common = { id, targetId: `job_${id}`, execution: pick(['single', 'per-instance'] as const) };
      const initialDelayMs = pick([0, 3]); const periodMs = pick([2, 7, 15]);
      const policy = pick(['skip', 'wait', 'concurrent', 'delay'] as const);
      model.schedules.push(policy === 'delay'
        ? { ...common, trigger: { kind: 'fixed-delay', initialDelayMs, delayMs: periodMs } }
        : { ...common, trigger: { kind: 'fixed-interval', initialDelayMs, intervalMs: periodMs }, overlap: policy === 'skip' ? { policy } : policy === 'wait' ? { policy, maxPending: pick([1, 3]) } : { policy, maxPending: pick([0, 2]) } });
    }
    model.workloads = (pick([false, true]) ? [{ id: 'orders', entryId: 'api', traffic: { kind: 'constant', rps: 200 } }] : []) as unknown as Architecture['workloads'];
    if (model.workloads.length) {
      model.components.push({ id: 'api', kind: 'http-service', label: 'API', config: { replicas: 1, concurrency: 2, queueCapacity: 4, processing: { kind: 'fixed', valueMs: 2 } } });
      model.flows.push({ id: 'http_flow', entryComponentId: 'api', steps: [{ id: 'api_call', kind: 'call', targetId: 'partner' }] });
    }
    return model;
  }

  for (let seed = 0; seed < 200; seed++) it(`holds for seed ${seed}`, () => {
    const model = scheduledModel(seed);
    const end = ['run', 'cancel', 'max-events', 'max-active-roots'][seed % 4]!;
    if (end === 'max-events') model.simulation.budgets.maxEvents = 5 + seed % 60;
    if (end === 'max-active-roots') model.simulation.budgets.maxActiveRoots = 1 + seed % 3;
    const simulation = new Simulation(model, { unreleasedSchedules: true });
    if (end === 'cancel') { simulation.batch(1 + seed % 50); simulation.cancel(); }
    while (!simulation.terminal) simulation.batch(1 + seed % 97);
    const result = simulation.result(); statuses.add(result.status);
    expect(validateSimulationResult(result).diagnostics).toEqual([]);
    for (const [index, schedule] of model.schedules!.entries()) {
      const metrics = result.schedules!.find(entry => entry.scheduleId === schedule.id)!;
      const target = result.components.find(component => component.componentId === model.schedules![index]!.targetId)!;
      expect(target).toMatchObject({ arrivals: metrics.started, capacityRejected: 0 });
    }
    if (!model.workloads.length) expect([result.http.offered, result.e2e.offered]).toEqual([0, 0]);
  });

  it('covers every terminal status', () => { expect([...statuses].sort()).toEqual(['cancelled', 'completed', 'limit-exceeded']); });
});
