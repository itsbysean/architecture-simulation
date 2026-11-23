import { describe, expect, it } from 'vitest';
import { canonicalJson } from '@architecture-simulation/contract';
import type { VisualizationData } from '@architecture-simulation/contract';
import type { FlowFrame } from '../src/flow-timeline';
import { FlowTimeline } from '../src/flow-timeline';
import { eventIdentity, eventLabel, replayState } from '../src/replay-state';
import { fixture, single, visualize } from '../../../tests/helpers/visualization';
import { geometry } from '../../../tests/helpers/particles';

const cursor = (timeUs: number, ordinal: number): FlowFrame => ({ timeUs, ordinal, presentationMs: 0, staged: false, completed: false, observations: [], active: [] });
const timeline = (data: VisualizationData, model = single()): FlowTimeline => { const edges = geometry(model); return new FlowTimeline(data, id => edges.get(id), 128, true); };

describe('exact replay frames and observed lifecycle cues', () => {
  it('stages REST entry, processing and both terminals in authoritative order without extra particles', () => {
    const model = single(); const { data } = visualize(model); const before = canonicalJson(data); const plan = timeline(data, model);
    expect(plan.waves.flatMap(w => w.observations)).toEqual(data.events);
    expect(plan.waves[0]!.observations[0]).toMatchObject({ type: 'arrival', timeUs: 1000 });
    expect(plan.waves[0]!.transitions).toEqual([]);
    expect(plan.waves.flatMap(w => w.observations).filter(e => e.type === 'request' && e.phase === 'started').map(e => [e.componentId, e.timeUs])).toEqual([['api', 1000], ['logic', 3000], ['db', 6000]]);
    expect(plan.waves.flatMap(w => w.observations).slice(-2).map(eventLabel)).toEqual(['✓ HTTP success', '✓ Root E2E success']);
    expect(plan.waves.every(w => new Set(w.observations.map(e => e.rootId)).size === w.observations.length)).toBe(true);
    const stage = plan.waves.find(w => w.observations.some(e => e.type === 'request' && e.phase === 'started'))!;
    const frame = plan.frameAt(stage.startMs + 60);
    expect(frame.timeUs).toBe(1000); expect(frame.ordinal).toBe(stage.observations[0]!.ordinal - 1);
    expect(replayState(data, frame).observed.get('api')).toMatchObject({ type: 'request', phase: 'started' });
    expect(canonicalJson(data)).toBe(before);
  });
  it('selects the last exact time AND ordinal boundary and never fills a missing frame', () => {
    const model = single(); model.simulation.sampleIntervalMs = 100; model.simulation.drainMs = 1000; Object.assign(model.components.find(c => c.id === 'db')!.config, { processing: { kind: 'fixed', valueMs: 500 } });
    const { data } = visualize(model); const point = data.frames.find(f => f.timeUs === 100000)!;
    expect(replayState(data, cursor(point.timeUs, point.ordinal)).aggregate).toBe(point);
    expect(replayState(data, cursor(point.timeUs, point.ordinal - 1)).aggregate).not.toBe(point);
    const before = replayState(data, cursor(199999, point.ordinal)); expect(before.aggregate).toBe(point); expect(before.basis).toBe('saved');
    const absent = { ...data, frames: [] };
    expect(replayState(absent, cursor(150000, point.ordinal))).toMatchObject({ aggregate: undefined, basis: 'unavailable' });
    expect(replayState(absent)).toMatchObject({ aggregate: data.final, basis: 'final' });
  });
  it('keeps local work separate from an occupied slot blocked on a child', () => {
    const model = single(); model.simulation.sampleIntervalMs = 100; model.simulation.drainMs = 1000; Object.assign(model.components.find(c => c.id === 'db')!.config, { processing: { kind: 'fixed', valueMs: 500 } });
    const { data } = visualize(model); const point = data.frames.find(f => f.timeUs === 100000)!;
    const c = replayState(data, cursor(point.timeUs, point.ordinal)).aggregate!.counters.components;
    expect(c.find(c => c.componentId === 'api')).toMatchObject({ active: 1, processing: 0, queued: 0 });
    expect(c.find(c => c.componentId === 'logic')).toMatchObject({ active: 1, processing: 0, queued: 0 });
    expect(c.find(c => c.componentId === 'db')).toMatchObject({ active: 1, processing: 1 });
  });
  it('shows Queue reservations before ack and counts overflow once', () => {
    const model = single('async-fixed'); model.simulation.durationMs = 4; model.simulation.sampleIntervalMs = 100; model.simulation.drainMs = 1000;
    Object.assign(model.components.find(c => c.id === 'api')!.config, { processing: { kind: 'fixed', valueMs: 1 } });
    Object.assign(model.components.find(c => c.id === 'events')!.config, { capacity: 1, publishLatency: { kind: 'fixed', valueMs: 200 } });
    const { data } = visualize(model); const point = data.frames.find(f => f.timeUs === 100000)!;
    const c = replayState(data, cursor(point.timeUs, point.ordinal)).aggregate!.counters;
    expect(c.messages).toMatchObject({ acceptedCopies: 1, queuedCopies: 1, inFlightCopies: 0, rejectedPublishes: 2 });
    expect(c.roots).toMatchObject({ offered: 3, httpFailed: 2, httpUnfinished: 1 });
    expect(c.edgeTotals.failed).toBe(2); expect(c.edgeTotals.rejected).toBe(2);
    expect(data.events.filter(e => e.type === 'publish' && e.phase === 'rejected').map(eventLabel)).toEqual(['× publish rejected: capacity', '× publish rejected: capacity']);
  });
  it('shows component FIFO waiting separately from local processing and capacity failure', () => {
    const model = single(); model.simulation.durationMs = 4; model.simulation.drainMs = 2000; model.simulation.sampleIntervalMs = 100;
    Object.assign(model.components.find(c => c.id === 'api')!.config, { replicas: 1, concurrency: 1, queueCapacity: 1, processing: { kind: 'fixed', valueMs: 500 } });
    const { data } = visualize(model); const point = data.frames.find(f => f.timeUs === 100000)!;
    expect(replayState(data, cursor(point.timeUs, point.ordinal)).aggregate!.counters.components.find(c => c.componentId === 'api')).toMatchObject({ arrivals: 3, active: 1, processing: 1, queued: 1, failed: 1, rejected: 1 });
    const rejected = data.events.find(e => e.type === 'request' && e.phase === 'rejected')!;
    expect(eventLabel(rejected)).toBe('× request rejected: capacity');
    if (rejected.type === 'request') expect(data.events.some(e => e.type === 'request' && e.callId === rejected.callId && e.phase === 'started')).toBe(false);
  });
  it('shows HTTP success before async E2E failure, rather than treating copy completion as root success', () => {
    const model = single('async-fixed'); model.simulation.sampleIntervalMs = 100; model.simulation.drainMs = 1000; Object.assign(model.components.find(c => c.id === 'worker')!.config, { processing: { kind: 'fixed', valueMs: 500 } });
    Object.assign(model.components.find(c => c.id === 'documents')!, { kind: 'external-service' });
    Object.assign(model.components.find(c => c.id === 'documents')!.config, { failureProbability: 1 }); model.flows[1]!.steps[0]!.kind = 'call';
    const { data } = visualize(model); const plan = timeline(data, model);
    expect(data.events.filter(e => e.type === 'http-completed').map(eventLabel)).toEqual(['✓ HTTP success']);
    expect(data.events.filter(e => e.type === 'message' && e.phase === 'failed').map(eventLabel)).toEqual(['× message copy failed']);
    expect(data.events.filter(e => e.type === 'e2e-completed').map(eventLabel)).toEqual(['× Root E2E failure']);
    const point = data.frames.find(f => f.timeUs === 100000)!; const r = replayState(data, cursor(point.timeUs, point.ordinal)).aggregate!.counters.roots;
    expect(r).toMatchObject({ httpSucceeded: 1, httpFailed: 0, e2eSucceeded: 0, e2eFailed: 0, e2eUnfinished: 1 });
    expect(plan.waves.flatMap(w => w.observations)).toEqual(data.events);
  });
  it('does not infer a terminal from a sampled gap or an actual drain cutoff', () => {
    const model = single('async-fixed'); model.simulation.drainMs = 5;
    const { data } = visualize(model); expect(replayState(data).aggregate!.counters.roots).toMatchObject({ httpSucceeded: 1, e2eUnfinished: 1 });
    expect(timeline(data, model).waves.flatMap(w => w.observations).some(e => e.type === 'e2e-completed')).toBe(false);
    const capped = visualize(model, { eventsPerRoot: 1 }).data;
    expect(timeline(capped, model).waves).toEqual([]);
    expect(replayState(capped).aggregate!.counters.roots).toEqual(data.final.counters.roots);
  });
  it('keeps exact frame conservation for all twelve kinds independently of sampled markers', () => {
    const model = fixture('all-kinds'); model.simulation.durationMs = 100; model.simulation.sampleIntervalMs = 100;
    const { data } = visualize(model); const before = canonicalJson(data);
    expect(new Set(model.components.map(c => c.kind)).size).toBe(12);
    for (const frame of [...data.frames, data.final]) {
      const state = replayState(data, cursor(frame.timeUs, frame.ordinal));
      // The explicit final frame is selected by a completed cursor, not prematurely at the same time.
      const c = frame === data.final ? replayState(data).aggregate!.counters : state.aggregate!.counters;
      for (const item of c.components) { expect(item.arrivals).toBe(item.active + item.queued + item.succeeded + item.failed); expect(item.processing).toBeLessThanOrEqual(item.active); }
      for (const item of [c.messages, ...c.brokers]) expect(item.acceptedCopies).toBe(item.queuedCopies + item.inFlightCopies + item.completedCopies + item.failedCopies);
      expect(c.roots.offered).toBe(c.roots.httpSucceeded + c.roots.httpFailed + c.roots.httpUnfinished);
      expect(c.roots.offered).toBe(c.roots.e2eSucceeded + c.roots.e2eFailed + c.roots.e2eUnfinished);
    }
    expect(canonicalJson(data)).toBe(before);
  });
  it.each([[2, 4], [4, 4], [4, 1]])('retains Kafka P=%s C=%s partition/replica identity and existing owner semantics', (partitions, replicas) => {
    const model = single('async-fixed'); model.simulation.durationMs = 10;
    Object.assign(model.components.find(c => c.id === 'events')!, { kind: 'event-stream', config: { preset: 'kafka-simplified', partitions, capacityPerPartition: 100, partitioning: 'round-robin', publishLatency: { kind: 'fixed', valueMs: 1 } } });
    Object.assign(model.components.find(c => c.id === 'worker')!.config, { replicas, concurrency: 1 }); model.subscriptions[0]!.groupId = 'group';
    const { data } = visualize(model); const observed = timeline(data, model).waves.flatMap(w => w.observations);
    const dispatched = observed.filter(e => e.type === 'message' && e.phase === 'dequeued');
    expect(dispatched.length).toBeGreaterThan(0);
    for (const event of dispatched) if (event.type === 'message') { expect(event.replica).toBe(event.partition! % replicas); expect(eventIdentity(event)).toContain(`partition ${event.partition}`); expect(eventIdentity(event)).toContain(`replica ${event.replica}`); }
  });
  it('labels selected-partition overflow without dispatching its rejected publish', () => {
    const model = single('async-fixed');
    Object.assign(model.components.find(c => c.id === 'events')!, { kind: 'event-stream', config: { preset: 'kafka-simplified', partitions: 2, capacityPerPartition: 1, partitioning: 'key-hash', publishLatency: { kind: 'fixed', valueMs: 1 } } });
    Object.assign(model.components.find(c => c.id === 'worker')!.config, { replicas: 1, concurrency: 1 }); model.subscriptions[0]!.groupId = 'group';
    model.flows[0].steps.push({ id: 'second_publish', kind: 'publish', targetId: 'events' }, { id: 'third_publish', kind: 'publish', targetId: 'events' });
    const { data } = visualize(model); const rejected = data.events.find(e => e.type === 'publish' && e.phase === 'rejected')!;
    expect(eventLabel(rejected)).toBe('× publish rejected: capacity');
    expect(data.final.counters.messages).toMatchObject({ acceptedCopies: 2, rejectedPublishes: 1 });
    if (rejected.type === 'publish') expect(data.events.some(e => e.type === 'message' && e.publishId === rejected.publishId)).toBe(false);
  });
  it('preserves two Pub/Sub copies and their separate success/failure with one root result', () => {
    const model = single('async-fixed');
    Object.assign(model.components.find(c => c.id === 'events')!, { kind: 'pubsub', config: { capacityPerSubscription: 1, publishLatency: { kind: 'fixed', valueMs: 1 } } }); model.subscriptions[0]!.groupId = 'first';
    const worker = structuredClone(model.components.find(c => c.id === 'worker')!); worker.id = 'second'; model.components.push(worker);
    model.flows.push({ id: 'second_flow', entryComponentId: 'second', steps: [] }); model.subscriptions.push({ id: 'second_subscription', brokerId: 'events', consumerId: 'second', flowId: 'second_flow', groupId: 'second_group' });
    Object.assign(model.components.find(c => c.id === 'documents')!, { kind: 'external-service' }); Object.assign(model.components.find(c => c.id === 'documents')!.config, { failureProbability: 1 }); model.flows[1]!.steps[0]!.kind = 'call';
    const { data } = visualize(model); const c = replayState(data).aggregate!.counters;
    expect(c.messages).toMatchObject({ acceptedCopies: 2, completedCopies: 1, failedCopies: 1 });
    expect(c.roots).toMatchObject({ offered: 1, httpSucceeded: 1, e2eFailed: 1 });
  });
});
