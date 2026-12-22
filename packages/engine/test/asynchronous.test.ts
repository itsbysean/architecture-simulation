import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { canonicalJson } from '@architecture-simulation/contract';
import type { Architecture, Component, MessageMetrics } from '@architecture-simulation/contract';
import { runSimulation, Simulation } from '../src/index';
import type { SimulationOptions } from '../src/index';

type MessageEvent = Parameters<NonNullable<SimulationOptions['message']>>[0];
function fixture(): Architecture {
  const model = JSON.parse(readFileSync(new URL('../../../fixtures/valid/async-fixed.json', import.meta.url), 'utf8')) as Architecture;
  model.simulation.durationMs = 2; model.simulation.drainMs = 100; model.workloads[0]!.traffic = { kind: 'constant', rps: 1000 };
  return model;
}
function queue(): Architecture {
  const model = fixture(); model.components = model.components.filter(component => component.id !== 'documents') as Architecture['components'];
  model.flows[1]!.steps = [];
  Object.assign(model.components.find(component => component.id === 'api')!.config, { replicas: 1, concurrency: 4, processing: { kind: 'fixed', valueMs: 1 } });
  Object.assign(model.components.find(component => component.id === 'worker')!.config, { replicas: 1, concurrency: 1 });
  return model;
}
function pubsub(): Architecture {
  const model = queue();
  Object.assign(model.components.find(component => component.id === 'events')!, { kind: 'pubsub', config: { capacityPerSubscription: 100, publishLatency: { kind: 'fixed', valueMs: 1 } } });
  model.subscriptions[0]!.groupId = 'one';
  const second = JSON.parse(JSON.stringify(model.components.find(component => component.id === 'worker'))) as Component;
  second.id = 'second'; model.components.push(second);
  model.flows.push({ id: 'second_flow', entryComponentId: 'second', steps: [] });
  model.subscriptions.push({ id: 'second_subscription', brokerId: 'events', consumerId: 'second', flowId: 'second_flow', groupId: 'two' });
  return model;
}
function stream(partitions: number, replicas: number, concurrency = 1): Architecture {
  const model = queue(); model.simulation.durationMs = 20; model.simulation.drainMs = 500;
  Object.assign(model.components.find(component => component.id === 'events')!, { kind: 'event-stream', config: { preset: 'kafka-simplified', partitions, capacityPerPartition: 100, partitioning: 'round-robin', publishLatency: { kind: 'fixed', valueMs: 1 } } });
  Object.assign(model.components.find(component => component.id === 'worker')!.config, { replicas, concurrency });
  model.subscriptions[0]!.groupId = 'workers'; return model;
}
function conserve(metrics: MessageMetrics): void {
  expect(metrics.acceptedCopies).toBe(metrics.completedCopies + metrics.failedCopies + metrics.queuedCopies + metrics.inFlightCopies);
}
function execute(model: Architecture, message?: (event: MessageEvent) => void): ReturnType<Simulation['result']> {
  const sim = new Simulation(model, { ...(message ? { message } : {}), transition: event => {
    const component = model.components.find(component => component.id === event.componentId)!;
    if (component.kind === 'message-consumer') expect(event.queued).toBe(0);
    if (component.kind !== 'load-balancer') {
      const slots = 'concurrency' in component.config ? component.config.concurrency * ('replicas' in component.config ? component.config.replicas : 1) : 0;
      expect(event.active).toBeLessThanOrEqual(slots);
    }
    expect(event.arrivals).toBe(event.succeeded + event.failed + event.active + event.queued);
  } });
  while (!sim.terminal) sim.batch();
  const result = sim.result(); conserve(result.messages); result.brokers.forEach(conserve);
  return result;
}

describe('Queue reservation, acknowledgement, and separate boundaries', () => {
  it('matches HTTP 2+1 = 3ms and E2E 3+10+4 = 17ms', () => {
    const result = execute(fixture());
    expect(result.http).toMatchObject({ offered: 1, succeeded: 1, successLatency: { p50Us: 3000 } });
    expect(result.e2e).toMatchObject({ succeeded: 1, successLatency: { p50Us: 17000 } });
    expect(result.messages).toMatchObject({ publishAttempts: 1, acceptedCopies: 1, completedCopies: 1 });
  });
  it('counts reserved pre-ack messages against capacity even while the consumer is idle', () => {
    const model = queue(); model.simulation.durationMs = 4;
    Object.assign(model.components.find(component => component.id === 'events')!.config, { capacity: 1, publishLatency: { kind: 'fixed', valueMs: 5 } });
    const started: number[] = []; const result = execute(model, event => { if (event.action === 'started') started.push(event.timeUs); });
    expect(result.messages).toMatchObject({ publishAttempts: 3, acceptedCopies: 1, rejectedPublishes: 2 });
    expect(started).toEqual([7000]);
    expect(result.http).toMatchObject({ succeeded: 1, failed: 2 });
  });
  it('keeps waiting at the broker and frees capacity when consumption starts', () => {
    const model = queue(); model.simulation.durationMs = 5;
    Object.assign(model.components.find(component => component.id === 'events')!.config, { capacity: 1 });
    const started: string[] = []; const result = execute(model, event => { if (event.action === 'started') started.push(`${event.rootId}@${event.timeUs}`); });
    expect(started).toEqual(['orders:1@3000', 'orders:2@13000']);
    expect(result.messages).toMatchObject({ publishAttempts: 4, acceptedCopies: 2, rejectedPublishes: 2, completedCopies: 2 });
    expect(result.brokers[0]).toMatchObject({ maxBacklog: 1, backlogAreaUs: '11000', inFlightAreaUs: '20000' });
  });
  it('preserves publish FIFO even with varying acknowledgement latency', () => {
    const model = queue(); model.simulation.durationMs = 20; model.simulation.drainMs = 300;
    Object.assign(model.components.find(component => component.id === 'events')!.config, { publishLatency: { kind: 'uniform', minMs: 1, maxMs: 5 } });
    const accepted: string[] = []; const started: string[] = [];
    execute(model, event => { if (event.action === 'accepted') accepted.push(event.messageId); if (event.action === 'started') started.push(event.messageId); });
    expect(started).toEqual(accepted); expect(new Set(accepted).size).toBe(accepted.length);
    expect(accepted[0]).toBe('orders:1/step_publish/1/order_subscription');
  });
  it('does not change HTTP success after a downstream consumer failure', () => {
    const model = fixture();
    const storage = model.components.find(component => component.id === 'documents')!;
    Object.assign(storage, { kind: 'external-service' }); Object.assign(storage.config, { failureProbability: 1 });
    model.flows[1]!.steps[0]!.kind = 'call';
    const result = execute(model);
    expect(result.http).toMatchObject({ succeeded: 1, failed: 0 });
    expect(result.e2e).toMatchObject({ succeeded: 0, failed: 1, failedLatency: { p50Us: 17000 } });
    expect(result.messages.failedCopies).toBe(1);
  });
  it('leaves pre-ack and in-flight work unfinished at cutoff', () => {
    const model = queue(); model.simulation.drainMs = 1;
    Object.assign(model.components.find(component => component.id === 'events')!.config, { publishLatency: { kind: 'fixed', valueMs: 5 } });
    let result = execute(model);
    expect(result.http.unfinished).toBe(1); expect(result.messages).toMatchObject({ acceptedCopies: 1, queuedCopies: 1, failedCopies: 0 });
    const normal = fixture(); normal.simulation.drainMs = 5; result = execute(normal);
    expect(result.http.succeeded).toBe(1); expect(result.e2e.unfinished).toBe(1); expect(result.messages.inFlightCopies).toBe(1);
    expect(result.cutoffReason).toBe('drain');
  });
});

describe('atomic Pub/Sub copies', () => {
  it('admits every subscription or none when one subscription is full', () => {
    const model = pubsub(); model.simulation.durationMs = 5; model.simulation.drainMs = 300;
    Object.assign(model.components.find(component => component.id === 'events')!.config, { capacityPerSubscription: 1 });
    Object.assign(model.components.find(component => component.id === 'worker')!.config, { processing: { kind: 'fixed', valueMs: 1 } });
    Object.assign(model.components.find(component => component.id === 'second')!.config, { processing: { kind: 'fixed', valueMs: 100 } });
    const copies: string[] = []; const result = execute(model, event => { if (event.action === 'accepted') copies.push(event.rootId); });
    expect(result.messages).toMatchObject({ publishAttempts: 4, acceptedCopies: 4, rejectedPublishes: 2, completedCopies: 4 });
    expect(copies.filter(id => id === 'orders:3' || id === 'orders:4')).toEqual([]);
    expect(result.http).toMatchObject({ succeeded: 2, failed: 2 });
  });
  it('keeps an E2E root unfinished until every copy terminates, even after one fails', () => {
    const model = pubsub(); model.simulation.drainMs = 10;
    Object.assign(model.components.find(component => component.id === 'worker')!.config, { processing: { kind: 'fixed', valueMs: 1 } });
    Object.assign(model.components.find(component => component.id === 'second')!.config, { processing: { kind: 'fixed', valueMs: 100 } });
    model.components.push({ id: 'failure', kind: 'external-service', label: 'Failure', config: { concurrency: 1, queueCapacity: 0, processing: { kind: 'fixed', valueMs: 1 }, failureProbability: 1 } });
    model.flows[1]!.steps = [{ id: 'fail_call', kind: 'call', targetId: 'failure' }];
    let result = execute(model);
    expect(result.http.succeeded).toBe(1); expect(result.messages).toMatchObject({ acceptedCopies: 2, failedCopies: 1, inFlightCopies: 1 });
    expect(result.e2e).toMatchObject({ failed: 0, unfinished: 1 });
    model.simulation.drainMs = 200; result = execute(model);
    expect(result.e2e).toMatchObject({ failed: 1, unfinished: 0 });
    expect(result.messages).toMatchObject({ failedCopies: 1, completedCopies: 1 });
  });
  it('applies the live-message budget to all copies atomically', () => {
    const model = pubsub(); model.simulation.budgets.maxMessages = 1;
    const result = execute(model);
    expect(result.status).toBe('limit-exceeded'); expect(result.cutoffReason).toBe('max-messages');
    expect(result.messages).toMatchObject({ acceptedCopies: 0, queuedCopies: 0, inFlightCopies: 0 });
    expect(result.http.unfinished).toBe(1);
  });
});

describe('Event Stream partition owners and FIFO', () => {
  it('rotates eligible partitions for one owner instead of monopolizing a low partition ID', () => {
    const starts: number[] = []; execute(stream(4, 1), event => { if (event.action === 'started') starts.push(event.partition!); });
    expect(starts.slice(0, 8)).toEqual([0, 1, 2, 3, 0, 1, 2, 3]);
  });
  it.each([[4, 1, 1], [4, 4, 1], [2, 4, 1], [4, 1, 2]])('enforces P=%s C=%s concurrency=%s together', (partitions, replicas, concurrency) => {
    const model = stream(partitions!, replicas!, concurrency!);
    const accepted = new Map<number, string[]>(); const started = new Map<number, string[]>();
    const active = new Map<number, number>(); const perOwner = new Map<number, number>();
    const result = execute(model, event => {
      const partition = event.partition!;
      if (event.action === 'accepted') { const group = accepted.get(partition) ?? []; group.push(event.messageId); accepted.set(partition, group); }
      if (event.action === 'started') {
        const group = started.get(partition) ?? []; group.push(event.messageId); started.set(partition, group);
        expect(event.replica).toBe(partition % replicas!);
        active.set(partition, (active.get(partition) ?? 0) + 1); expect(active.get(partition)).toBe(1);
        perOwner.set(event.replica!, (perOwner.get(event.replica!) ?? 0) + 1); expect(perOwner.get(event.replica!)!).toBeLessThanOrEqual(concurrency!);
      }
      if (event.action === 'completed' || event.action === 'failed') { active.set(partition, active.get(partition)! - 1); perOwner.set(event.replica!, perOwner.get(event.replica!)! - 1); }
    });
    expect(started).toEqual(accepted); expect(result.messages.completedCopies).toBe(19);
    for (const partition of result.partitions) expect(partition.accepted).toBe(partition.completed + partition.failed + partition.backlog + partition.inFlight);
    if (replicas! > partitions!) expect(result.consumerReplicas.filter(replica => replica.replica >= partitions!).every(replica => replica.idle && replica.occupancy === 0)).toBe(true);
  });
  it('rejects a full selected partition even while another partition is empty', () => {
    const model = stream(2, 1); model.simulation.durationMs = 2;
    Object.assign(model.components.find(component => component.id === 'events')!.config, { partitioning: 'key-hash', capacityPerPartition: 1 });
    model.flows[0].steps.push({ id: 'publish_two', kind: 'publish', targetId: 'events' }, { id: 'publish_three', kind: 'publish', targetId: 'events' });
    const result = execute(model);
    let hash = 0x811c9dc5n; for (const byte of new TextEncoder().encode('orders:1')) hash = ((hash ^ BigInt(byte)) * 0x01000193n) & 0xffffffffn;
    const partition = Number(hash % 2n);
    expect(result.partitions.find(item => item.partition === partition)?.accepted).toBe(2);
    expect(result.partitions.find(item => item.partition !== partition)?.accepted).toBe(0);
    expect(result.messages).toMatchObject({ acceptedCopies: 2, rejectedPublishes: 1, completedCopies: 2 });
    expect(result.http.failed).toBe(1); expect(result.e2e.failed).toBe(1);
  });
});

describe('root descendants and run replay', () => {
  it('registers nested publishes before completing their parent message', () => {
    const model = queue(); Object.assign(model.components.find(component => component.id === 'api')!.config, { processing: { kind: 'fixed', valueMs: 2 } });
    model.components.push({ id: 'second_queue', kind: 'queue', label: 'Second Queue', config: { capacity: 100, publishLatency: { kind: 'fixed', valueMs: 1 } } });
    model.components.push({ id: 'second', kind: 'message-consumer', label: 'Second Consumer', config: { replicas: 1, concurrency: 1, queueCapacity: 0, processing: { kind: 'fixed', valueMs: 20 } } });
    model.flows[1]!.steps = [{ id: 'nested_publish', kind: 'publish', targetId: 'second_queue' }];
    model.flows.push({ id: 'second_flow', entryComponentId: 'second', steps: [] });
    model.subscriptions.push({ id: 'second_sub', brokerId: 'second_queue', consumerId: 'second', flowId: 'second_flow', groupId: null });
    const result = execute(model);
    expect(result.http.successLatency.p50Us).toBe(3000); expect(result.e2e.successLatency.p50Us).toBe(34000);
    expect(result.messages).toMatchObject({ acceptedCopies: 2, completedCopies: 2 });
  });
  it('continues accepted descendants after a later HTTP step fails', () => {
    const model = queue();
    model.components.push({ id: 'failure', kind: 'external-service', label: 'Failure', config: { concurrency: 1, queueCapacity: 0, processing: { kind: 'fixed', valueMs: 1 }, failureProbability: 1 } });
    model.flows[0].steps.push({ id: 'late_failure', kind: 'call', targetId: 'failure' });
    const result = execute(model);
    expect(result.http).toMatchObject({ failed: 1, failedLatency: { p50Us: 3000 } });
    expect(result.messages.completedCopies).toBe(1); expect(result.e2e).toMatchObject({ failed: 1, failedLatency: { p50Us: 12000 } });
  });
  it('replays the complete twelve-kind fixture across batch/pause choices', () => {
    const model = JSON.parse(readFileSync(new URL('../../../fixtures/valid/all-kinds.json', import.meta.url), 'utf8')) as Architecture;
    model.simulation.durationMs = 100;
    const expected = runSimulation(model);
    for (const size of [1, 17, 10000]) {
      const simulation = new Simulation(model);
      while (!simulation.terminal) { simulation.batch(size); simulation.pause(); simulation.resume(); }
      expect(canonicalJson(simulation.result())).toBe(canonicalJson(expected));
    }
    conserve(expected.messages);
  });
});
