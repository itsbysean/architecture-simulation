import { describe, expect, it } from 'vitest';
import { modelHash, validateArchitecture } from '../src/index';
import type { Architecture, ProcessorComponent, Schedule } from '../src/index';
import { fixture } from './models';

/** http-fixed (1 s, 10 runs/s) plus one dedicated job Processor. */
function scheduled(overrides: Partial<Schedule> = {}): Architecture {
  const model = fixture();
  model.schemaVersion = '1.1.0'; model.engine.version = '1.1.0';
  model.components.push({ id: 'job', kind: 'processor', label: 'Job', config: { replicas: 3, concurrency: 1, queueCapacity: 0, processing: { kind: 'fixed', valueMs: 5 } } });
  model.flows.push({ id: 'job_flow', entryComponentId: 'job', steps: [] });
  model.schedules = [{ id: 'sync', targetId: 'job', execution: 'single', trigger: { kind: 'fixed-interval', initialDelayMs: 0, intervalMs: 100 }, overlap: { policy: 'skip' }, ...overrides }];
  return model;
}
const job = (model: Architecture): ProcessorComponent => model.components.at(-1) as ProcessorComponent;
function fails(model: unknown, code: string, path: string): void {
  const result = validateArchitecture(model);
  expect(result.ok).toBe(false);
  expect(result.diagnostics).toEqual(expect.arrayContaining([expect.objectContaining({ code, path })]));
}
function estimate(model: Architecture) {
  const result = validateArchitecture(model);
  if (!result.ok) throw new Error(JSON.stringify(result.diagnostics));
  return result.estimate;
}

describe('scheduled job contract 1.1.0', () => {
  it('accepts a model for drafting and execution', () => {
    for (const purpose of ['draft', 'execute'] as const) expect(validateArchitecture(scheduled(), purpose).ok).toBe(true);
  });
  it('allows a job-only model in 1.1.0 and not in 1.0.0', () => {
    const model = scheduled(); model.workloads = [];
    expect(validateArchitecture(model).ok).toBe(true);
    const old = fixture(); old.workloads = [];
    fails(old, 'workload-required', '/workloads');
  });
  it('pairs versions with schedules', () => {
    const mixed = scheduled(); mixed.engine.version = '1.0.0';
    fails(mixed, 'version-mismatch', '/engine/version');
    const old = scheduled(); old.schemaVersion = '1.0.0'; old.engine.version = '1.0.0';
    fails(old, 'schedule-version', '/schedules');
    const empty = scheduled(); delete empty.schedules;
    fails(empty, 'schedule-required', '/schedules');
  });
  it('reports a budget error on the part that exceeds the limit', () => {
    const many = scheduled({ trigger: { kind: 'fixed-interval', initialDelayMs: 0, intervalMs: 1 } });
    many.simulation.durationMs = 300_000;
    fails(many, 'arrival-budget', '/schedules');
    many.workloads = [];
    fails(many, 'arrival-budget', '/schedules');
    const busy = scheduled(); Object.assign(busy.workloads[0]!.traffic, { rps: 100_000 }); busy.simulation.durationMs = 3000;
    fails(busy, 'arrival-budget', '/workloads');
  });
  it('checks the dedicated Processor target', () => {
    fails(scheduled({ targetId: 'missing' }), 'unknown-reference', '/schedules/0/targetId');
    fails(scheduled({ targetId: 'api' }), 'target-kind', '/schedules/0/targetId');
    const queued = scheduled(); job(queued).config.queueCapacity = 1;
    fails(queued, 'schedule-target-queue', '/schedules/0/targetId');
    const invoked = scheduled(); invoked.flows[0].steps.push({ id: 'run_job', kind: 'invoke', targetId: 'job' });
    fails(invoked, 'schedule-target-invoked', '/schedules/0/targetId');
    const shared = scheduled(); shared.schedules!.push({ ...shared.schedules![0]!, id: 'second' });
    fails(shared, 'schedule-target-shared', '/schedules/1/targetId');
  });
  it('requires overlap for an interval only', () => {
    const missing = scheduled(); delete missing.schedules![0]!.overlap;
    fails(missing, 'schedule-overlap', '/schedules/0/overlap');
    fails(scheduled({ trigger: { kind: 'fixed-delay', initialDelayMs: 0, delayMs: 100 } }), 'schedule-overlap', '/schedules/0/overlap');
  });
  it.each([
    ['maxPending on skip', { overlap: { policy: 'skip', maxPending: 1 } }],
    ['no pending for wait', { overlap: { policy: 'wait', maxPending: 0 } }],
    ['no policy default', { overlap: {} }],
    ['interval below 1 ms', { trigger: { kind: 'fixed-interval', initialDelayMs: 0, intervalMs: 0.5 } }],
    ['cron', { trigger: { kind: 'cron', initialDelayMs: 0, expression: '* * * * *' } }]
  ])('rejects %s', (_, overrides) => {
    expect(validateArchitecture(scheduled(overrides as unknown as Partial<Schedule>)).ok).toBe(false);
  });
  it('rejects a first trigger at or after the duration', () => {
    fails(scheduled({ trigger: { kind: 'fixed-interval', initialDelayMs: 1000, intervalMs: 100 } }), 'schedule-start', '/schedules/0/trigger/initialDelayMs');
  });
  it('includes schedules in IDs, the hop limit, and reachability', () => {
    fails(scheduled({ id: 'api' }), 'duplicate-id', '/schedules/0/id');
    const deep = scheduled(); deep.flows.at(-1)!.steps = Array.from({ length: 256 }, (_, index) => ({ id: `read_${index}`, kind: 'access' as const, targetId: 'db' }));
    fails(deep, 'hop-limit', '/schedules/0/targetId');
    expect(validateArchitecture(scheduled()).diagnostics.filter(item => item.code === 'disconnected-component')).toEqual([]);
  });
  it('adds runs, latency samples, and pending capacity to the estimate', () => {
    const base = estimate(fixture());
    // Triggers at 0, 100, ..., 900 in each of three replica scopes: 30 runs.
    const perInstance = estimate(scheduled({ execution: 'per-instance', overlap: { policy: 'wait', maxPending: 2 } }));
    expect(perInstance.expectedRoots - base.expectedRoots).toBe(30);
    expect(perInstance.latencySamplesUpperBound - base.latencySamplesUpperBound).toBe(90);
    expect(perInstance.configuredCapacity - base.configuredCapacity).toBe(6);
    // Delay bound: floor((1000 - 0) / 100) + 1 = 11 runs.
    const delay = scheduled({ trigger: { kind: 'fixed-delay', initialDelayMs: 0, delayMs: 100 } }); delete delay.schedules![0]!.overlap;
    expect(estimate(delay).expectedRoots - base.expectedRoots).toBe(11);
  });
  it('hashes each schedule field and ignores schedule array order', () => {
    const hash = modelHash(scheduled());
    const changes: Partial<Schedule>[] = [
      { id: 'other' }, { targetId: 'logic' }, { execution: 'per-instance' },
      { trigger: { kind: 'fixed-interval', initialDelayMs: 1, intervalMs: 100 } },
      { trigger: { kind: 'fixed-interval', initialDelayMs: 0, intervalMs: 101 } },
      { overlap: { policy: 'wait', maxPending: 1 } }
    ];
    for (const change of changes) expect(modelHash(scheduled(change)), JSON.stringify(change)).not.toBe(hash);
    const two = scheduled(); two.schedules!.push({ ...two.schedules![0]!, id: 'a_first' });
    const reversed = scheduled(); reversed.schedules = [two.schedules![1]!, two.schedules![0]!];
    expect(modelHash(reversed)).toBe(modelHash(two));
  });
});
