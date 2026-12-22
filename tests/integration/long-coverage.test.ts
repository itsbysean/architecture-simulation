import { describe, expect, it } from 'vitest';
import { canonicalJson, encodeVisualization, isVisualizationData, visualizationMatchesResult } from '@architecture-simulation/contract';
import { runSimulation } from '../../packages/engine/src/index';
import { fixture, visualize } from '../helpers/visualization';

describe('bounded long-run coverage', () => {
  it('retains first/last-quarter activity and late rejection without changing computation', () => {
    const model = fixture('async-fixed'); model.simulation.durationMs = 30000; model.simulation.drainMs = 2000; model.simulation.sampleIntervalMs = 100;
    model.workloads[0]!.traffic = { kind: 'spike', baseRps: 80, peakRps: 2000, startMs: 27000, endMs: 29900 };
    model.components.find(c => c.kind === 'queue')!.config.capacity = 8;
    const a = visualize(model, {}, 317); const b = visualize(model, {}, 10000);
    expect(canonicalJson(a.result)).toBe(canonicalJson(runSimulation(model)));
    expect(encodeVisualization(a.data)).toEqual(encodeVisualization(b.data));
    expect(a.data.events.some(e => e.timeUs < 7500000)).toBe(true);
    expect(a.data.events.some(e => e.timeUs > 22500000)).toBe(true);
    expect(a.data.events.some(e => e.timeUs > 27000000 && 'phase' in e && e.phase === 'rejected')).toBe(true);
    expect(isVisualizationData(a.data) && visualizationMatchesResult(a.data, a.result)).toBe(true);
    expect(a.data.events.length).toBeLessThanOrEqual(8192); expect(a.data.coverage.selectedRoots).toBeLessThanOrEqual(128);
    expect(encodeVisualization(a.data).manifest.bytes).toBeLessThanOrEqual(2097152);
    for (const root of a.data.coverage.roots) if (root.omittedEvents) expect(root.retainedEvents).toBe(0);
  });
  it('keeps exact counters with tiny byte/event budgets and declares omitted lifecycles', () => {
    const model = fixture('async-fixed'); model.simulation.durationMs = 30000;
    const { data, result } = visualize(model, { maxBytes: 32768, maxEvents: 8 });
    expect(encodeVisualization(data).manifest.bytes).toBeLessThanOrEqual(32768);
    expect(isVisualizationData(data) && visualizationMatchesResult(data, result)).toBe(true);
    expect(data.events.length).toBeLessThanOrEqual(8); expect(data.coverage.omittedEvents).toBeGreaterThan(0);
  });
});
