import { describe, expect, it } from 'vitest';
import { encodeVisualization, isVisualizationData, modelHash, visualizationMatchesResult } from '@architecture-simulation/contract';
import type { Architecture, VisualizationData } from '@architecture-simulation/contract';
import { Simulation } from '../../engine/src/index';
import { VisualizationCollector } from '../src/visualization-collector';
import { VisualizationReceiver, VisualizationSender } from '../src/visualization-transport';
import { failingAsyncJob, jobOnly, mixed, scheduledJob, single, visualize } from '../../../tests/helpers/visualization';
import { scheduledModel } from '../../../tests/helpers/scheduled-model';
import { FlowTimeline } from '../src/flow-timeline';

const counts = (data: VisualizationData) => data.final.counters.schedules![0]!;
function cut(model: Architecture, batch: number) {
  const collector = new VisualizationCollector(modelHash(model), model.simulation.seed, model);
  const simulation = new Simulation(model, { observation: collector.observe });
  simulation.batch(batch); simulation.cancel();
  const result = simulation.result();
  return { result, data: collector.finish(result) };
}
function check({ data, result }: ReturnType<typeof visualize> | ReturnType<typeof cut>): void {
  expect(isVisualizationData(data)).toBe(true);
  expect(visualizationMatchesResult(data, result)).toBe(true);
}

describe('scheduled job visualization 1.1.0', () => {
  it('keeps exact counts and one run record for each admitted job', () => {
    const run = visualize(jobOnly()); check(run);
    expect(run.data.version).toBe('1.1.0');
    expect(counts(run.data)).toEqual({ scheduleId: 'sync', triggered: 4, skipped: 0, rejected: 1, denied: 0, waiting: 0, active: 0, succeeded: 3, failed: 0, e2eSucceeded: 3, e2eFailed: 0 });
    expect(run.data.coverage.jobs).toMatchObject({ selectedRuns: 3, omittedRuns: 0 });
    expect(run.data.coverage).toMatchObject({ selectedRoots: 0, omittedRoots: 0 });
    expect(run.data.events.filter(event => event.type === 'job-started').map(event => event.timeUs)).toEqual([0, 25000, 50000]);
  });
  it('reports a waiting run that never started after cancel', () => {
    const run = cut(jobOnly(), 5); check(run);
    expect(run.result.status).toBe('cancelled');
    expect(counts(run.data)).toMatchObject({ triggered: 2, waiting: 1, active: 1, succeeded: 0 });
  });
  it('counts a failure of background work apart from the job run', () => {
    const run = visualize(failingAsyncJob()); check(run);
    expect(counts(run.data)).toMatchObject({ succeeded: 1, failed: 0, e2eSucceeded: 0, e2eFailed: 1 });
  });
  it('starts one particle at each job start', () => {
    const { data } = visualize(jobOnly());
    const timeline = new FlowTimeline(data, id => ({ id, from: ':schedule:sync', to: 'job', async: false, pointAt: () => ({ x: 0, y: 0 }) }));
    expect(timeline.waves.flatMap(wave => wave.transitions.map(() => wave.timeUs))).toEqual([0, 25000, 50000]);
  });
  it('matches the result for 200 seeds and every terminal status', () => {
    const statuses = new Set<string>();
    for (let seed = 0; seed < 200; seed++) {
      const model = scheduledModel(seed);
      const end = ['run', 'cancel', 'max-events', 'max-active-roots'][seed % 4]!;
      if (end === 'max-events') model.simulation.budgets.maxEvents = 5 + seed % 60;
      if (end === 'max-active-roots') model.simulation.budgets.maxActiveRoots = 1 + seed % 3;
      const run = end === 'cancel' ? cut(model, 1 + seed % 50) : visualize(model, {}, 1 + seed % 97);
      statuses.add(run.result.status);
      expect([seed, isVisualizationData(run.data), visualizationMatchesResult(run.data, run.result)]).toEqual([seed, true, true]);
    }
    expect([...statuses].sort()).toEqual(['cancelled', 'completed', 'limit-exceeded']);
  });
  it('gives the same bytes for batch sizes 1 and 10000', () => {
    for (const model of [jobOnly, mixed]) expect(encodeVisualization(visualize(model(), {}, 1).data).text).toBe(encodeVisualization(visualize(model()).data).text);
  });
  it('samples HTTP roots and job runs apart', () => {
    const run = visualize(mixed()); check(run);
    expect(run.data.coverage.selectedRoots + run.data.coverage.omittedRoots).toBe(run.result.http.offered);
    expect(run.data.coverage.selectedRoots).toBeGreaterThan(0);
    expect(run.data.coverage.jobs!.selectedRuns).toBeGreaterThan(0);
  });
  it('counts a trigger that the root budget denies', () => {
    const model = jobOnly(); model.simulation.budgets.maxActiveRoots = 1;
    const run = visualize(model); check(run);
    expect(run.result.cutoffReason).toBe('max-active-roots');
    expect(counts(run.data).denied).toBe(1);
  });
  it('keeps the schedule counts of 20 schedules in the smallest package', () => {
    const model = jobOnly(5, 2000);
    for (let index = 1; index < 20; index++) {
      const id = `job_${index}`;
      model.components.push({ ...structuredClone(model.components[0]!), id });
      model.flows.push({ id: `${id}_flow`, entryComponentId: id, steps: [] });
      model.schedules!.push(scheduledJob(`sync_${index}`, id));
    }
    const run = visualize(model, { maxBytes: 32768 }); check(run);
    expect(encodeVisualization(run.data).manifest.bytes).toBeLessThanOrEqual(32768);
    expect(run.data.final.counters.schedules).toHaveLength(20);
    expect(run.data.coverage.jobs!.selectedRuns + run.data.coverage.jobs!.omittedRuns).toBe(20 * 200);
  });
  it('sends the data through the chunk transport', () => {
    const { data, result } = visualize(mixed());
    const sender = new VisualizationSender(data); const receiver = new VisualizationReceiver(sender.manifest, result);
    let received: VisualizationData | undefined;
    for (let chunk = sender.next(); chunk; chunk = sender.next()) { received = receiver.accept(chunk); sender.ack(chunk.index); }
    expect(received).toEqual(data);
  });
  it('rejects job fields in 1.0.0 data and wrong counts in 1.1.0 data', () => {
    const http = visualize(single()).data;
    expect(http.version).toBe('1.0.0');
    expect(isVisualizationData({ ...http, coverage: { ...http.coverage, jobs: { selectedRuns: 0, omittedRuns: 0, runs: [] } } })).toBe(false);
    const { data, result } = visualize(jobOnly());
    const changed = structuredClone(data); counts(changed).succeeded = 2; counts(changed).failed = 1;
    expect(visualizationMatchesResult(changed, result)).toBe(false);
  });
});
