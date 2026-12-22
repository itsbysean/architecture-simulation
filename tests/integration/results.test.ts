import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { canonicalJson, LIMITS, validateArchitecture, validateSimulationResult } from '@architecture-simulation/contract';
import type { Architecture } from '@architecture-simulation/contract';
import { runSimulation, Simulation } from '../../packages/engine/src/index';
import { latencySummary } from '../../packages/engine/src/metrics';

const fixture = (name: string): Architecture => JSON.parse(readFileSync(new URL(`../../fixtures/valid/${name}.json`, import.meta.url), 'utf8')) as Architecture;

describe('result schema and metric semantics', () => {
  it.each(['http-fixed', 'async-fixed', 'all-kinds', 'ramp', 'spike', 'order-demo'])('validates engine results for %s', name => {
    const result = validateSimulationResult(runSimulation(fixture(name)));
    expect(result.diagnostics).toEqual([]); expect(result.ok).toBe(true);
  });
  it('uses nearest rank, exact BigInt sums, and null for empty samples', () => {
    expect(latencySummary([4000, 1000, 3000, 2000])).toEqual({ count: 4, sumUs: '10000', p50Us: 2000, p95Us: 4000, p99Us: 4000, maxUs: 4000 });
    expect(latencySummary([Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER]).sumUs).toBe('27021597764222973');
    expect(latencySummary([]).p50Us).toBeNull(); expect(latencySummary([0]).p50Us).toBe(0);
  });
  it('rejects false success counts, zero-valued empty samples, and inconsistent statuses', () => {
    const result = runSimulation(fixture('async-fixed'));
    result.http.offered++; expect(validateSimulationResult(result).ok).toBe(false); result.http.offered--;
    result.http.failedLatency.p50Us = 0; expect(validateSimulationResult(result).ok).toBe(false); result.http.failedLatency.p50Us = null;
    result.cutoffReason = 'cancelled'; expect(validateSimulationResult(result).ok).toBe(false);
  });
  it('rejects copy conservation and occupancy errors', () => {
    const result = runSimulation(fixture('async-fixed'));
    result.messages.acceptedCopies++; expect(validateSimulationResult(result).ok).toBe(false); result.messages.acceptedCopies--;
    result.components[0]!.occupancy = 1; expect(validateSimulationResult(result).ok).toBe(false);
  });
  it('separates arrival-interval and drain throughput without changing latency', () => {
    const model = fixture('http-fixed'); model.simulation.durationMs = 2; model.simulation.drainMs = 100;
    model.workloads[0]!.traffic = { kind: 'constant', rps: 1000 };
    const result = runSimulation(model);
    expect(result.http.arrivalInterval).toEqual({ startUs: 0, endUs: 2000, succeeded: 0, perSecond: 0 });
    expect(result.http.drainInterval).toEqual({ startUs: 2000, endUs: 11000, succeeded: 1, perSecond: 1_000_000 / 9000 });
    expect(result.http.successLatency.p50Us).toBe(10000);
  });
  it('does not derive final metrics from snapshot density', () => {
    const first = fixture('all-kinds'); first.simulation.sampleIntervalMs = 100;
    const second = fixture('all-kinds'); second.simulation.sampleIntervalMs = 1000;
    const a = runSimulation(first); const b = runSimulation(second);
    expect(a.http).toEqual(b.http); expect(a.e2e).toEqual(b.e2e); expect(a.components).toEqual(b.components); expect(a.brokers).toEqual(b.brokers);
  });
  it('bounds aggregate plus all component time-series points at 200 nodes', () => {
    const model = fixture('http-fixed');
    const api = model.components[0]; Object.assign(api.config, { processing: { kind: 'fixed', valueMs: 3_600_000 } });
    model.components = [api]; model.flows = [{ id: 'http_flow', entryComponentId: api.id, steps: [] }];
    for (let i = 0; i < 199; i++) model.components.push({ id: `resource_${i}`, kind: 'db', label: 'DB', config: { concurrency: 1, queueCapacity: 0, processing: { kind: 'fixed', valueMs: 1 } } });
    model.simulation.durationMs = 1; model.simulation.drainMs = 3_600_000; model.simulation.sampleIntervalMs = 100;
    model.workloads[0]!.traffic = { kind: 'constant', rps: 100_000 };
    const validation = validateArchitecture(model); expect(validation.ok).toBe(true);
    if (!validation.ok) return;
    expect(validation.estimate.seriesPointsUpperBound).toBeLessThanOrEqual(LIMITS.seriesPoints);
    const result = runSimulation(model);
    expect(result.snapshots.reduce((sum, snapshot) => sum + snapshot.components.length + 1, 0)).toBeLessThanOrEqual(LIMITS.seriesPoints);
    expect(validateSimulationResult(result).diagnostics).toEqual([]);
  });
  it('releases terminal task state while preserving unfinished metrics and snapshots', () => {
    const model = fixture('async-fixed'); model.simulation.durationMs = 5; model.simulation.drainMs = 0; model.workloads[0]!.traffic = { kind: 'constant', rps: 1000 };
    const simulation = new Simulation(model); while (!simulation.terminal) simulation.batch();
    const result = simulation.result(); expect(result.e2e.unfinished).toBeGreaterThan(0);
    expect(simulation.retainedWork).toBe(0); expect(simulation.snapshot()).toEqual(result.snapshots.at(-1));
    expect(canonicalJson(simulation.result())).toBe(canonicalJson(result));
  });
  it('keeps architecture byte limits separate from canonical result serialization', () => {
    const value = { label: 'a'.repeat(LIMITS.inputBytes + 1) };
    expect(canonicalJson(value).length).toBeGreaterThan(LIMITS.inputBytes);
    expect(validateArchitecture(value).diagnostics[0]?.code).toBe('input-size');
  });
});
