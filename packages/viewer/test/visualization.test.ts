import { describe, expect, it } from 'vitest';
import { canonicalJson, encodeVisualization, isVisualizationData, isVisualizationEvent, modelHash, VISUALIZATION_LIMITS, visualizationBytes, visualizationMatchesResult } from '@architecture-simulation/contract';
import type { Component, SimulationObservation } from '@architecture-simulation/contract';
import { runSimulation, Simulation } from '@architecture-simulation/engine';
import { fixture, single, visualize } from '../../../tests/helpers/visualization';
import { VisualizationCollector } from '../src/visualization-collector';

describe('authoritative lifecycle conversion', () => {
  it('matches an independent 2+3+5ms synchronous trace and reverse call correlation', () => {
    const { data, result } = visualize(single());
    expect(data.events.filter(event => event.type === 'request' && ['started', 'processing-completed', 'completed'].includes(event.phase)).map(event => [event.componentId, event.type === 'request' && event.phase, event.timeUs])).toEqual([
      ['api', 'started', 1000], ['api', 'processing-completed', 3000], ['logic', 'started', 3000], ['logic', 'processing-completed', 6000], ['db', 'started', 6000], ['db', 'processing-completed', 11000], ['db', 'completed', 11000], ['logic', 'completed', 11000], ['api', 'completed', 11000]
    ]);
    const entered = data.events.filter(event => event.type === 'request' && event.phase === 'entered');
    expect(entered.map(event => event.type === 'request' && [event.callId, event.parentCallId, event.edgeId])).toEqual([
      ['orders:1/call/1', null, null], ['orders:1/call/2', 'orders:1/call/1', 'step:http_flow:step_logic'], ['orders:1/call/3', 'orders:1/call/2', 'step:logic_flow:step_db']
    ]);
    expect(data.events.filter(event => event.type === 'http-completed' || event.type === 'e2e-completed').map(event => [event.type, event.timeUs, 'outcome' in event ? event.outcome : null])).toEqual([['http-completed', 11000, 'success'], ['e2e-completed', 11000, 'success']]);
    expect(result.http.successLatency.p50Us).toBe(10000);
    expect(isVisualizationData(data) && visualizationMatchesResult(data, result)).toBe(true);
  });
  it('separates reserve, ack, dequeue, processing, HTTP and Root E2E', () => {
    const { data, result } = visualize(single('async-fixed'));
    expect(data.events.filter(event => event.type === 'publish' || event.type === 'message' || event.type === 'http-completed' || event.type === 'e2e-completed').map(event => [event.type, 'phase' in event ? event.phase : 'outcome' in event ? event.outcome : null, event.timeUs])).toEqual([
      ['publish', 'attempt', 3000], ['message', 'enqueued', 3000], ['publish', 'acknowledged', 4000], ['http-completed', 'success', 4000], ['message', 'dequeued', 4000], ['message', 'completed', 18000], ['e2e-completed', 'success', 18000]
    ]);
    expect(result.http.successLatency.p50Us).toBe(3000); expect(result.e2e.successLatency.p50Us).toBe(17000);
    expect(data.events.find(event => event.type === 'message')).toMatchObject({ messageId: 'orders:1/step_publish/1/order_subscription', publishId: 'orders:1/publish/1', subscriptionId: 'order_subscription', partition: null });
  });
  it('records reserved Queue capacity and rejection without fictitious messages', () => {
    const model = single('async-fixed'); model.simulation.durationMs = 4;
    Object.assign(model.components.find(c => c.id === 'api')!.config, { processing: { kind: 'fixed', valueMs: 1 } });
    Object.assign(model.components.find(c => c.id === 'events')!.config, { capacity: 1, publishLatency: { kind: 'fixed', valueMs: 5 } });
    const { data, result } = visualize(model);
    expect(data.events.filter(e => e.type === 'publish' && e.phase === 'rejected').map(e => e.timeUs)).toEqual([3000, 4000]);
    expect(data.events.filter(e => e.type === 'message' && e.phase === 'dequeued').map(e => e.timeUs)).toEqual([7000]);
    expect(data.final.counters.messages).toEqual(result.messages);
    expect(data.final.counters.roots).toMatchObject({ offered: 3, httpFailed: 2, e2eFailed: 2, httpSucceeded: 1, e2eSucceeded: 1 });
    expect(isVisualizationData(data)).toBe(true);
  });
  it.each([[2, 4], [4, 1], [4, 4]])('preserves Event Stream partition FIFO/owner with P=%s C=%s', (partitions, replicas) => {
    const model = single('async-fixed'); model.simulation.durationMs = 20; model.simulation.drainMs = 500;
    Object.assign(model.components.find(c => c.id === 'events')!, { kind: 'event-stream', config: { preset: 'kafka-simplified', partitions, capacityPerPartition: 100, partitioning: 'round-robin', publishLatency: { kind: 'fixed', valueMs: 1 } } });
    Object.assign(model.components.find(c => c.id === 'worker')!.config, { replicas, concurrency: 1 }); model.subscriptions[0]!.groupId = 'group';
    const observations: SimulationObservation[] = []; const { data, result } = visualize(model, {}, 7, observations);
    const accepted = observations.filter(e => e.type === 'message' && e.phase === 'enqueued');
    const dequeued = observations.filter(e => e.type === 'message' && e.phase === 'dequeued');
    for (let p = 0; p < partitions; p++) {
      expect(dequeued.filter(e => e.type === 'message' && e.partition === p).map(e => e.type === 'message' && e.messageId)).toEqual(accepted.filter(e => e.type === 'message' && e.partition === p).map(e => e.type === 'message' && e.messageId));
    }
    expect(dequeued.every(e => e.type === 'message' && e.replica === e.partition! % replicas)).toBe(true);
    expect(data.final.counters.messages).toEqual(result.messages); expect(isVisualizationData(data)).toBe(true);
  });
  it('keeps Pub/Sub copies atomic and waits for failed and successful descendants', () => {
    const model = single('async-fixed');
    Object.assign(model.components.find(c => c.id === 'events')!, { kind: 'pubsub', config: { capacityPerSubscription: 1, publishLatency: { kind: 'fixed', valueMs: 1 } } });
    model.subscriptions[0]!.groupId = 'one';
    const second = structuredClone(model.components.find(c => c.id === 'worker')!) as Component; second.id = 'second'; model.components.push(second);
    model.flows.push({ id: 'second_flow', entryComponentId: 'second', steps: [] });
    model.subscriptions.push({ id: 'second_subscription', brokerId: 'events', consumerId: 'second', flowId: 'second_flow', groupId: 'two' });
    Object.assign(model.components.find(c => c.id === 'documents')!, { kind: 'external-service' }); Object.assign(model.components.find(c => c.id === 'documents')!.config, { failureProbability: 1 }); model.flows[1]!.steps[0]!.kind = 'call';
    const { data, result } = visualize(model);
    expect(data.final.counters.messages).toMatchObject({ acceptedCopies: 2, completedCopies: 1, failedCopies: 1 });
    expect(data.events.filter(e => e.type === 'http-completed')).toMatchObject([{ outcome: 'success' }]);
    expect(data.events.filter(e => e.type === 'e2e-completed')).toMatchObject([{ outcome: 'failure' }]);
    expect(visualizationMatchesResult(data, result)).toBe(true);
    model.simulation.durationMs = 5; model.simulation.drainMs = 500;
    const many = visualize(model);
    expect(many.result.messages.rejectedPublishes).toBeGreaterThan(0);
    expect(many.data.final.counters.messages.acceptedCopies % 2).toBe(0);
  });
  it('does not fabricate completion at drain/cancel/engine budget cutoffs', () => {
    const model = single('async-fixed'); model.simulation.drainMs = 5;
    let run = visualize(model);
    expect(run.data.final.counters.roots).toMatchObject({ httpSucceeded: 1, e2eUnfinished: 1 });
    expect(run.data.events.some(e => e.type === 'e2e-completed')).toBe(false);
    expect(isVisualizationData(run.data)).toBe(true);
    model.simulation.budgets.maxMessages = 1; model.simulation.durationMs = 20;
    run = visualize(model);
    expect(run.result.status).toBe('limit-exceeded'); expect(visualizationMatchesResult(run.data, run.result)).toBe(true);
  });
  it('shows only actual cache branches and selected balancer edges', () => {
    const model = fixture('all-kinds'); model.simulation.durationMs = 20; model.simulation.drainMs = 1000;
    for (const hitRatio of [0, 1]) {
      Object.assign(model.components.find(c => c.id === 'lookup')!.config, { hitRatio });
      const { data } = visualize(model);
      const entered = data.events.filter(e => e.type === 'request' && e.phase === 'entered');
      expect(entered.some(e => e.type === 'request' && e.edgeId === 'step:http_flow:miss_db')).toBe(hitRatio === 0);
      expect(entered.some(e => e.type === 'request' && e.edgeId === 'route:router:http_flow')).toBe(true);
      expect(isVisualizationData(data)).toBe(true);
    }
  });
  it('correlates two selected LB routes with zero routing time and no unused branches', () => {
    const model = single(); model.simulation.durationMs = 3;
    const alternate = structuredClone(model.components[0]) as Component; alternate.id = 'alternate'; model.components.push(alternate);
    model.flows.push({ id: 'alternate_flow', entryComponentId: 'alternate', steps: [] });
    model.components.push({ id: 'router', kind: 'load-balancer', label: 'Router', config: { targetFlowIds: ['http_flow', 'alternate_flow'], routingLatency: { kind: 'fixed', valueMs: 0 } } }); model.workloads[0]!.entryId = 'router';
    const { data } = visualize(model);
    const routes = data.events.filter(e => e.type === 'request' && e.phase === 'entered' && e.sourceComponentId === 'router');
    expect(routes.map(e => e.type === 'request' && [e.rootId, e.componentId, e.edgeId, e.timeUs])).toEqual([['orders:1', 'api', 'route:router:http_flow', 1000], ['orders:2', 'alternate', 'route:router:alternate_flow', 2000]]);
    expect(isVisualizationData(data)).toBe(true);
  });
  it('labels a full selected Kafka partition while another partition remains empty', () => {
    const model = single('async-fixed');
    Object.assign(model.components.find(c => c.id === 'events')!, { kind: 'event-stream', config: { preset: 'kafka-simplified', partitions: 2, capacityPerPartition: 1, partitioning: 'key-hash', publishLatency: { kind: 'fixed', valueMs: 1 } } });
    Object.assign(model.components.find(c => c.id === 'worker')!.config, { replicas: 1, concurrency: 1 }); model.subscriptions[0]!.groupId = 'group';
    model.flows[0].steps.push({ id: 'second_publish', kind: 'publish', targetId: 'events' }, { id: 'third_publish', kind: 'publish', targetId: 'events' });
    const { data, result } = visualize(model);
    const rejected = data.events.filter(e => e.type === 'publish' && e.phase === 'rejected'); expect(rejected).toHaveLength(1);
    expect(rejected[0]).toMatchObject({ phase: 'rejected', partition: result.partitions.find(p => p.accepted > 0)!.partition });
    expect(result.partitions.some(p => p.accepted === 0)).toBe(true); expect(data.final.counters.messages).toMatchObject({ acceptedCopies: 2, rejectedPublishes: 1 });
  });
  it('records resource overflow without starting processing for rejected calls', () => {
    const model = single(); model.simulation.durationMs = 4; Object.assign(model.components[0].config, { queueCapacity: 0 });
    const { data } = visualize(model);
    const rejected = data.events.filter(e => e.type === 'request' && e.phase === 'rejected'); expect(rejected).toHaveLength(2);
    expect(rejected.every(e => e.type === 'request' && e.reason === 'capacity' && !data.events.some(other => other.type === 'request' && other.callId === e.callId && other.phase === 'started'))).toBe(true);
    expect(data.final.counters.roots).toMatchObject({ httpFailed: 2, e2eFailed: 2 });
  });
  it('keeps local processing separate from slots blocked on a child at exact frames', () => {
    const model = single(); model.simulation.drainMs = 1000; model.simulation.sampleIntervalMs = 100; Object.assign(model.components.find(c => c.id === 'db')!.config, { processing: { kind: 'fixed', valueMs: 500 } });
    const { data, result } = visualize(model); const frame = data.frames.find(f => f.timeUs === 100000)!;
    expect(frame.counters.components).toMatchObject([{ componentId: 'api', active: 1, processing: 0 }, { componentId: 'db', active: 1, processing: 1 }, { componentId: 'logic', active: 1, processing: 0 }]);
    for (const point of data.frames) {
      const snapshot = result.snapshots.find(s => s.atUs === point.timeUs)!;
      for (const component of point.counters.components) expect(snapshot.components.find(c => c.componentId === component.componentId)).toMatchObject({ active: component.active, queued: component.queued });
    }
  });
  it('correlates nested publishes and delays E2E until the final descendant', () => {
    const model = single('async-fixed'); model.components = model.components.filter(c => c.id !== 'documents') as typeof model.components;
    model.components.push({ id: 'second_queue', kind: 'queue', label: 'Queue', config: { capacity: 100, publishLatency: { kind: 'fixed', valueMs: 1 } } }, { id: 'second', kind: 'message-consumer', label: 'Consumer', config: { replicas: 1, concurrency: 1, queueCapacity: 0, processing: { kind: 'fixed', valueMs: 20 } } });
    model.flows[1]!.steps = [{ id: 'nested_publish', kind: 'publish', targetId: 'second_queue' }];
    model.flows.push({ id: 'second_flow', entryComponentId: 'second', steps: [] });
    model.subscriptions.push({ id: 'second_sub', brokerId: 'second_queue', consumerId: 'second', flowId: 'second_flow', groupId: null });
    const { data, result } = visualize(model);
    expect(data.events.find(e => e.type === 'publish' && e.stepId === 'nested_publish')).toMatchObject({ messageId: 'orders:1/step_publish/1/order_subscription', publishId: 'orders:1/publish/2', callId: 'orders:1/call/2' });
    expect(data.events.filter(e => e.type === 'message' && e.phase === 'completed').map(e => e.timeUs)).toEqual([15000, 35000]);
    expect(data.events.find(e => e.type === 'e2e-completed')).toMatchObject({ timeUs: 35000, outcome: 'success' });
    expect(result.e2e.successLatency.p50Us).toBe(34000); expect(isVisualizationData(data)).toBe(true);
  });
  it('distinguishes live-root budget denial from HTTP capacity failure', () => {
    const model = single(); model.simulation.durationMs = 4; model.simulation.budgets.maxActiveRoots = 1;
    const { data, result } = visualize(model);
    expect(data.events.filter(e => e.type === 'arrival').map(e => e.type === 'arrival' && e.admitted)).toEqual([true, false]);
    expect(data.final.counters.roots).toMatchObject({ offered: 2, admitted: 1, admissionDenied: 1, httpFailed: 0, httpUnfinished: 2, e2eUnfinished: 2 });
    expect(result.cutoffReason).toBe('max-active-roots'); expect(isVisualizationData(data) && visualizationMatchesResult(data, result)).toBe(true);
  });
  it('preserves a cancelled run and its exact unfinished counters without terminal particles', () => {
    const model = single(); const collector = new VisualizationCollector(modelHash(model), model.simulation.seed, model);
    const simulation = new Simulation(model, { observation: collector.observe }); simulation.batch(2); simulation.cancel();
    const result = simulation.result(); const data = collector.finish(result);
    expect(data.status).toBe('cancelled'); expect(data.final.counters.roots).toMatchObject({ offered: 1, httpUnfinished: 1, e2eUnfinished: 1 });
    expect(data.events.some(e => e.type === 'http-completed' || e.type === 'e2e-completed')).toBe(false);
    expect(isVisualizationData(data) && visualizationMatchesResult(data, result)).toBe(true);
  });
});

describe('display-only budgets, sampling and deterministic replay', () => {
  it('is byte-identical across batches/pauses and leaves canonical results and kernel trace unchanged', () => {
    const model = fixture('all-kinds'); model.simulation.durationMs = 100;
    const expected = visualize(model); const expectedHash = modelHash(model);
    for (const batch of [1, 7, 10000]) {
      const run = visualize(model, {}, batch);
      expect(encodeVisualization(run.data)).toEqual(encodeVisualization(expected.data));
      expect(canonicalJson(run.result)).toBe(canonicalJson(runSimulation(model, batch))); expect(modelHash(model)).toBe(expectedHash);
    }
    const trace = (enabled: boolean): string => {
      const events: unknown[] = []; const simulation = new Simulation(model, { trace: e => events.push(e), ...(enabled ? { observation: () => {} } : {}) });
      while (!simulation.terminal) simulation.batch(); return JSON.stringify(events);
    };
    expect(trace(true)).toBe(trace(false));
  });
  it('spreads fixed virtual windows and keeps exact aggregates when every lifecycle is truncated', () => {
    const model = fixture('http-fixed'); model.workloads[0]!.traffic = { kind: 'constant', rps: 1000 }; model.simulation.durationMs = 250;
    const { data, result } = visualize(model, { eventsPerRoot: 1, maxRoots: 16 });
    expect(data.coverage.roots.map(root => root.rootId)).toEqual([...Array.from({ length: 8 }, (_, i) => `orders:${i + 1}`), ...Array.from({ length: 8 }, (_, i) => `orders:${i + 200}`)]);
    expect(data.coverage.roots.every(root => root.retainedEvents === 1 && root.omittedEvents > 0 && !root.terminalRetained)).toBe(true);
    expect(data.final.counters.roots).toMatchObject({ offered: result.http.offered, httpSucceeded: result.http.succeeded, httpFailed: result.http.failed });
    expect(data.coverage.omittedEvents).toBeGreaterThan(data.coverage.retainedEvents); expect(isVisualizationData(data)).toBe(true);
  });
  it('enforces 32KiB through 2MiB serialized budgets and count caps without changing workload', () => {
    const model = fixture('all-kinds'); model.simulation.durationMs = 1000; model.workloads[0]!.traffic = { kind: 'constant', rps: 1000 }; model.simulation.sampleIntervalMs = 100;
    const expected = canonicalJson(runSimulation(model));
    for (const maxBytes of [32768, 65536, VISUALIZATION_LIMITS.maxBytes]) {
      const { data, result } = visualize(model, { maxBytes, maxFrames: 4, maxEdges: 1 }); const encoded = encodeVisualization(data);
      expect(visualizationBytes(encoded.text)).toBeLessThanOrEqual(maxBytes); expect(data.events.length).toBeLessThanOrEqual(8192); expect(data.frames.length).toBeLessThanOrEqual(4);
      expect(data.coverage.edgeUpdatesOmitted).toBeGreaterThan(0); expect(data.coverage.omittedRoots).toBeGreaterThan(0);
      expect(canonicalJson(result)).toBe(expected); expect(isVisualizationData(data) && visualizationMatchesResult(data, result)).toBe(true);
      expect(encodeVisualization(visualize(model, { maxBytes, maxFrames: 4, maxEdges: 1 }, 13).data)).toEqual(encoded);
    }
  });
  it('isolates a throwing observer and exposes its failure without changing results', () => {
    const model = single(); let calls = 0;
    const simulation = new Simulation(model, { observation: () => { calls++; throw new Error('Display failed.'); } });
    while (!simulation.terminal) simulation.batch();
    expect(calls).toBe(1); expect(simulation.observationFailed).toBe(true); expect(canonicalJson(simulation.result())).toBe(canonicalJson(runSimulation(model)));
  });
  it('falls back to exact global counters when detailed tables cannot fit the byte budget', () => {
    const model = single();
    for (let index = 0; index < 197; index++) model.components.push({ id: `resource_${index}_${'x'.repeat(40)}`, kind: 'db', label: 'DB', config: { concurrency: 1, queueCapacity: 0, processing: { kind: 'fixed', valueMs: 1 } } });
    const { data, result } = visualize(model, { maxBytes: 32768, maxEvents: 2 });
    expect(data.coverage.details).toBe('global-only'); expect(data.coverage.byteLimited).toBe(true);
    expect(data.events.length).toBeLessThanOrEqual(2); expect(data.final.counters.components).toEqual([]);
    expect(data.final.counters.roots).toMatchObject({ offered: 1, httpSucceeded: 1, e2eSucceeded: 1 });
    expect(encodeVisualization(data).manifest.bytes).toBeLessThanOrEqual(32768); expect(isVisualizationData(data) && visualizationMatchesResult(data, result)).toBe(true);
    expect(canonicalJson(result)).toBe(canonicalJson(runSimulation(model)));
  });
  it('rejects presentation durations, malformed event kinds and altered final totals', () => {
    const { data, result } = visualize(single());
    expect(data.events.every(isVisualizationEvent)).toBe(true);
    expect(isVisualizationEvent({ ...data.events[0], presentationDuration: 120 })).toBe(false);
    expect(isVisualizationEvent({ ...data.events[0], type: 'decorative' })).toBe(false);
    const wrong = structuredClone(data); wrong.final.counters.roots.httpSucceeded++;
    expect(isVisualizationData(wrong)).toBe(false); expect(visualizationMatchesResult(wrong, result)).toBe(false);
    expect(visualizationBytes('한글😀')).toBe(new TextEncoder().encode('한글😀').length);
  });
});
