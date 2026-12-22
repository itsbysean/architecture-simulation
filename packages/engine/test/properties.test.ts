import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { canonicalJson, validateArchitecture, validateSimulationResult } from '@architecture-simulation/contract';
import type { Architecture } from '@architecture-simulation/contract';
import { Simulation, runSimulation } from '../src/index';
import { scheduledModel } from '../../../tests/helpers/scheduled-model';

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
  for (let seed = 0; seed < 200; seed++) it(`holds for seed ${seed}`, () => {
    const model = scheduledModel(seed);
    const end = ['run', 'cancel', 'max-events', 'max-active-roots'][seed % 4]!;
    if (end === 'max-events') model.simulation.budgets.maxEvents = 5 + seed % 60;
    if (end === 'max-active-roots') model.simulation.budgets.maxActiveRoots = 1 + seed % 3;
    const simulation = new Simulation(model);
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
