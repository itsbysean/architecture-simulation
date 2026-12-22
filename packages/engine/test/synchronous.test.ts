import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { canonicalJson } from '@architecture-simulation/contract';
import type { Architecture, Component } from '@architecture-simulation/contract';
import { runSimulation, Simulation } from '../src/index';

function fixed(): Architecture {
  const model = JSON.parse(readFileSync(new URL('../../../fixtures/valid/http-fixed.json', import.meta.url), 'utf8')) as Architecture;
  model.simulation.durationMs = 2; model.simulation.drainMs = 100;
  model.workloads[0]!.traffic = { kind: 'constant', rps: 1000 };
  return model;
}
function single(processingMs = 10, queueCapacity = 0): Architecture {
  const model = fixed();
  const api = model.components[0];
  if (api.kind !== 'http-service') throw new Error('HTTP fixture required.');
  api.config.processing = { kind: 'fixed', valueMs: processingMs }; api.config.queueCapacity = queueCapacity;
  model.components = [api]; model.flows = [{ id: 'http_flow', entryComponentId: 'api', steps: [] }];
  return model;
}
const resource = (id: string, kind: 'cache' | 'external-service' | 'db', ms: number): Component => ({ id, kind, label: kind, config: { concurrency: 1, queueCapacity: 0, processing: { kind: 'fixed', valueMs: ms }, ...(kind === 'cache' ? { hitRatio: 1 } : {}), ...(kind === 'external-service' ? { failureProbability: 0 } : {}) } } as Component);

describe('shared synchronous slot execution', () => {
  it('matches HTTP 2ms + Processor 3ms + DB 5ms = 10ms, with parent slots held', () => {
    const result = runSimulation(fixed());
    expect(result.http).toMatchObject({ offered: 1, succeeded: 1, failed: 0, unfinished: 0, successLatency: { p50Us: 10000, maxUs: 10000, sumUs: '10000' } });
    expect(result.e2e.successLatency).toEqual(result.http.successLatency);
    const byId = new Map(result.components.map(component => [component.componentId, component]));
    expect(byId.get('api')?.activeAreaUs).toBe('10000');
    expect(byId.get('logic')?.activeAreaUs).toBe('8000');
    expect(byId.get('db')?.activeAreaUs).toBe('5000');
  });
  it('queues FIFO, rejects new work at exactly full, and integrates time areas', () => {
    const model = single(10, 1); model.simulation.durationMs = 4;
    const starts: string[] = [];
    const sim = new Simulation(model, { started: event => starts.push(`${event.rootId}@${event.timeUs}`), transition: event => {
      expect(event.active).toBeLessThanOrEqual(1); expect(event.queued).toBeLessThanOrEqual(1);
      expect(event.arrivals).toBe(event.succeeded + event.failed + event.active + event.queued);
    } });
    while (!sim.terminal) sim.batch();
    const result = sim.result();
    expect(starts).toEqual(['orders:1@1000', 'orders:2@11000']);
    expect(result.http).toMatchObject({ offered: 3, succeeded: 2, failed: 1, unfinished: 0, successLatency: { p50Us: 10000, p95Us: 19000 }, failedLatency: { p50Us: 0 } });
    expect(result.components[0]).toMatchObject({ activeAreaUs: '20000', queueAreaUs: '9000', waitSumUs: '9000', waitCount: 2, meanWaitUs: 4500, maxQueue: 1, capacityRejected: 1 });
  });
  it('releases at priority zero before a simultaneous arrival when waiting capacity is zero', () => {
    const model = single(2); model.simulation.durationMs = 4;
    const starts: string[] = []; const sim = new Simulation(model, { started: event => starts.push(event.rootId) });
    while (!sim.terminal) sim.batch();
    expect(starts).toEqual(['orders:1', 'orders:3']);
    expect(sim.result().http).toMatchObject({ succeeded: 2, failed: 1 });
  });
  it('allocates the lowest replica/slot index', () => {
    const model = single(); const api = model.components[0];
    if (api.kind !== 'http-service') throw new Error('HTTP required.');
    api.config.replicas = 2; api.config.concurrency = 2; model.simulation.durationMs = 1.25;
    model.workloads[0]!.traffic = { kind: 'constant', rps: 4000 };
    const slots: number[] = []; const sim = new Simulation(model, { started: event => slots.push(event.slot) });
    while (!sim.terminal) sim.batch(); expect(slots).toEqual([0, 1, 2, 3]);
    expect(sim.result().http.succeeded).toBe(4);
  });
  it.each(['db', 'nosql', 'object-storage'] as const)('preserves generic %s resource semantics', kind => {
    const model = fixed(); Object.assign(model.components[2]!, { kind });
    expect(runSimulation(model).http.successLatency.p50Us).toBe(10000);
  });
  it('calls a downstream HTTP handler and waits for its full path', () => {
    const model = fixed(); Object.assign(model.components[1]!, { kind: 'http-service' });
    model.flows[0].steps[0]!.kind = 'call';
    expect(runSimulation(model).http.successLatency.p50Us).toBe(10000);
  });
  it('reflects downstream resource contention in parent occupancy and HTTP latency', () => {
    const model = single(1, 10); model.simulation.durationMs = 3;
    Object.assign(model.components[0].config, { concurrency: 2 });
    const db = resource('store', 'db', 5); Object.assign(db.config, { queueCapacity: 10 }); model.components.push(db);
    model.flows[0].steps = [{ id: 'access_store', kind: 'access', targetId: 'store' }];
    const result = runSimulation(model);
    expect(result.http.successLatency).toMatchObject({ p50Us: 6000, maxUs: 10000, sumUs: '16000' });
    expect(result.components.find(component => component.componentId === 'api')?.activeAreaUs).toBe('16000');
    expect(result.components.find(component => component.componentId === 'store')?.waitSumUs).toBe('4000');
  });
  it('propagates downstream capacity rejection without repeating local processing', () => {
    const model = single(1, 10); model.simulation.durationMs = 3; Object.assign(model.components[0].config, { concurrency: 2 });
    model.components.push(resource('store', 'db', 5)); model.flows[0].steps = [{ id: 'access_store', kind: 'access', targetId: 'store' }];
    const result = runSimulation(model);
    expect(result.http).toMatchObject({ succeeded: 1, failed: 1, failedLatency: { p50Us: 1000 } });
    expect(result.components.find(component => component.componentId === 'api')).toMatchObject({ started: 2, succeeded: 1, failed: 1, activeAreaUs: '7000' });
  });
});

describe('Cache, External Service, and Load Balancer', () => {
  it.each([[0, 8000, 1], [1, 3000, 0]])('executes miss steps only at hitRatio %s', (hitRatio, latency, dbCalls) => {
    const model = single(2); const cache = resource('lookup', 'cache', 1); Object.assign(cache.config, { hitRatio });
    model.components.push(cache, resource('store', 'db', 5));
    model.flows[0].steps = [{ id: 'lookup_step', kind: 'cache', targetId: 'lookup', missSteps: [{ id: 'fallback', kind: 'access', targetId: 'store' }] }];
    const result = runSimulation(model);
    expect(result.http.successLatency.p50Us).toBe(latency);
    expect(result.components.find(component => component.componentId === 'store')?.arrivals).toBe(dbCalls);
    expect(result.components.find(component => component.componentId === 'lookup')).toMatchObject({ cacheHits: hitRatio, cacheMisses: 1 - hitRatio });
  });
  it.each([0, 1])('propagates External failureProbability %s and stops later steps', failureProbability => {
    const model = single(2); const external = resource('partner', 'external-service', 3); Object.assign(external.config, { failureProbability });
    model.components.push(external, resource('store', 'db', 5));
    model.flows[0].steps = [{ id: 'partner_call', kind: 'call', targetId: 'partner' }, { id: 'after_call', kind: 'access', targetId: 'store' }];
    const result = runSimulation(model);
    expect(result.http.failed).toBe(failureProbability); expect(result.http.succeeded).toBe(1 - failureProbability);
    expect(result.components.find(component => component.componentId === 'store')?.arrivals).toBe(1 - failureProbability);
    expect(result.components.find(component => component.componentId === 'partner')?.externalFailures).toBe(failureProbability);
  });
  it('propagates a failure in a cache miss path', () => {
    const model = single(2); const cache = resource('lookup', 'cache', 1); Object.assign(cache.config, { hitRatio: 0 });
    const external = resource('partner', 'external-service', 3); Object.assign(external.config, { failureProbability: 1 });
    model.components.push(cache, external);
    model.flows[0].steps = [{ id: 'lookup_step', kind: 'cache', targetId: 'lookup', missSteps: [{ id: 'fallback', kind: 'call', targetId: 'partner' }] }];
    expect(runSimulation(model).http).toMatchObject({ succeeded: 0, failed: 1, failedLatency: { p50Us: 6000 } });
  });
  it('routes in list order with routing delay and reproducible target counts', () => {
    const model = single(2, 10); model.simulation.durationMs = 4; Object.assign(model.components[0].config, { concurrency: 2 });
    model.components.push({ id: 'backup', kind: 'http-service', label: 'Backup', config: { replicas: 1, concurrency: 2, queueCapacity: 10, processing: { kind: 'fixed', valueMs: 4 } } });
    model.flows.push({ id: 'backup_flow', entryComponentId: 'backup', steps: [] });
    model.components.push({ id: 'router', kind: 'load-balancer', label: 'Router', config: { targetFlowIds: ['http_flow', 'backup_flow'], routingLatency: { kind: 'fixed', valueMs: 1 } } });
    model.workloads[0]!.entryId = 'router';
    const result = runSimulation(model);
    expect(result.http.successLatency).toMatchObject({ p50Us: 3000, p95Us: 5000 });
    expect(result.components.find(component => component.componentId === 'api')?.arrivals).toBe(2);
    expect(result.components.find(component => component.componentId === 'backup')?.arrivals).toBe(1);
    expect(result.components.find(component => component.componentId === 'router')?.occupancy).toBeNull();
  });
});

describe('run lifecycle and conservation', () => {
  it.each([1, 2, 17, 10000])('has identical canonical results across batch and pause variations (%s)', batchSize => {
    const model = fixed(); model.simulation.durationMs = 100; Object.assign(model.components[0].config, { queueCapacity: 10 });
    const expected = runSimulation(model);
    const sim = new Simulation(model);
    while (!sim.terminal) { sim.batch(batchSize); sim.pause(); expect(sim.batch(batchSize)).toBe(0); sim.resume(); }
    expect(canonicalJson(sim.result())).toBe(canonicalJson(expected));
    expect(sim.liveRoots).toBe(0);
  });
  it('marks drain remainders unfinished and includes completions at exactly cutoff', () => {
    const model = single(10, 1); model.simulation.durationMs = 4; model.simulation.drainMs = 7;
    const result = runSimulation(model);
    expect(result).toMatchObject({ status: 'completed', simulatedUntilUs: 11000, cutoffReason: 'drain' });
    expect(result.http).toMatchObject({ offered: 3, succeeded: 1, failed: 1, unfinished: 1 });
    expect(result.components[0]).toMatchObject({ active: 1, queued: 0 });
  });
  it('keeps event and active-root budget results partial and conserved', () => {
    const model = single(10, 10); model.simulation.durationMs = 4;
    model.simulation.budgets.maxEvents = 2;
    let result = runSimulation(model); expect(result.status).toBe('limit-exceeded'); expect(result.cutoffReason).toBe('max-events');
    expect(result.http.offered).toBe(result.http.succeeded + result.http.failed + result.http.unfinished);
    model.simulation.budgets.maxEvents = 1000; model.simulation.budgets.maxActiveRoots = 1;
    result = runSimulation(model); expect(result.status).toBe('limit-exceeded'); expect(result.cutoffReason).toBe('max-active-roots');
    expect(result.http.unfinished).toBe(2);
  });
  it('cancels without exporting a completed run', () => {
    const model = single(10, 10); model.simulation.durationMs = 20; const sim = new Simulation(model);
    sim.batch(10); sim.cancel(); const result = sim.result();
    expect(result.status).toBe('cancelled'); expect(result.cutoffReason).toBe('cancelled');
    expect(result.http.unfinished).toBeGreaterThan(0);
  });
  it('returns null for empty latency samples and zero observation denominators', () => {
    const model = single(); model.workloads[0]!.traffic = { kind: 'constant', rps: 0 };
    const result = runSimulation(model);
    expect(result.http.successLatency).toEqual({ count: 0, sumUs: '0', p50Us: null, p95Us: null, p99Us: null, maxUs: null });
    expect(result.components[0]?.occupancy).toBeNull(); expect(result.http.failureRate).toBeNull();
  });
});
