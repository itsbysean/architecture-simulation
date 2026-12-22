import { describe, expect, it } from 'vitest';
import { COMPONENT_KINDS, validateArchitecture } from '../src/index';
import type { Architecture, Step } from '../src/index';
import { fixture } from './models';

function fails(model: unknown, code: string, path?: string): void {
  const result = validateArchitecture(model);
  expect(result.ok).toBe(false);
  expect(result.diagnostics).toEqual(expect.arrayContaining([expect.objectContaining({ code, ...(path === undefined ? {} : { path }) })]));
}

describe('schema and semantic contract', () => {
  it('supports all twelve kinds as a valid connected draft', () => {
    const model = fixture('all-kinds');
    expect(new Set(model.components.map(component => component.kind))).toEqual(new Set(COMPONENT_KINDS));
    expect(validateArchitecture(model).ok).toBe(true);
  });
  it('keeps the handover example valid without approving its assumptions', () => {
    expect(validateArchitecture(fixture('order-demo'))).toMatchObject({ ok: true, diagnostics: [expect.objectContaining({ code: 'unaccepted-assumption', severity: 'warning' })] });
  });
  it.each(['schemaVersion', 'engine', 'math'])('rejects unsupported %s versions', field => {
    const model = fixture();
    if (field === 'schemaVersion') Object.assign(model, { schemaVersion: '2.0.0' });
    else Object.assign(model.engine, field === 'engine' ? { version: '2.0.0' } : { mathVersion: '2.0.0' });
    fails(model, field === 'math' ? 'schema-const' : 'schema-enum');
  });
  it('rejects unknown properties and incorrect numeric types without coercion', () => {
    const model = fixture(); Object.assign(model.simulation, { durationMs: '1000' });
    fails(model, 'schema-type', '/simulation/durationMs');
    Object.assign(model.simulation, { durationMs: 1000, duration: 1 });
    fails(model, 'schema-additionalProperties', '/simulation/duration');
  });
  it.each(['1api', 'Upper', 'has space', 'a'.repeat(65)])('rejects invalid IDs: %s', id => {
    const model = fixture(); model.modelId = id; fails(model, 'schema-pattern');
  });
  it('requires globally unique IDs, including nested steps and evidence', () => {
    const model = fixture('all-kinds'); model.sources[0]!.id = model.components[0].id;
    fails(model, 'duplicate-id', '/components/0/id');
    model.sources[0]!.id = 'source_unique';
    const cache = model.flows[0].steps.find(step => step.kind === 'cache');
    if (cache?.kind !== 'cache') throw new Error('Fixture requires Cache.');
    cache.missSteps[0]!.id = model.flows[1]!.steps[0]!.id;
    fails(model, 'duplicate-id');
  });
  it('requires exactly one flow per compute component', () => {
    const model = fixture(); model.flows.pop();
    fails(model, 'handler-count');
  });
  it.each(['call', 'invoke', 'access', 'cache', 'publish'] as const)('checks target kind for %s', kind => {
    const model = fixture();
    model.flows[0].steps = [{ id: 'bad_step', kind, targetId: kind === 'invoke' ? 'api' : 'logic', ...(kind === 'cache' ? { missSteps: [] } : {}) } as Step];
    fails(model, 'target-kind', '/flows/0/steps/0/targetId');
  });
  it('checks unknown references', () => {
    const model = fixture(); model.flows[0].steps[0]!.targetId = 'missing';
    fails(model, 'unknown-reference', '/flows/0/steps/0/targetId');
  });
  it('detects sync and async cycles including Load Balancer routing', () => {
    const model = fixture(); model.flows[1]!.steps.push({ id: 'loop', kind: 'call', targetId: 'api' });
    fails(model, 'execution-cycle');
    const catalog = fixture('all-kinds');
    catalog.flows[0].steps.push({ id: 'router_loop', kind: 'call', targetId: 'router' });
    fails(catalog, 'execution-cycle');
    const async = fixture('order-demo');
    async.flows[2]!.steps.push({ id: 'consumer_loop', kind: 'call', targetId: 'api' });
    fails(async, 'execution-cycle');
  });
  it('counts replicated slots and permits zero input waiting capacity', () => {
    const model = fixture(); const component = model.components[0];
    if (component.kind !== 'http-service') throw new Error('Fixture entry must be HTTP.');
    component.config.queueCapacity = 0; expect(validateArchitecture(model).ok).toBe(true);
    component.config.replicas = 128; component.config.concurrency = 33;
    fails(model, 'slot-limit', '/components/0/config');
    component.config.concurrency = 32; expect(validateArchitecture(model).ok).toBe(true);
  });
  it('requires zero Consumer queueCapacity and an HTTP workload entry', () => {
    const model = fixture('order-demo');
    const consumer = model.components.find(component => component.kind === 'message-consumer')!;
    Object.assign(consumer.config, { queueCapacity: 1 }); fails(model, 'schema-const');
    Object.assign(consumer.config, { queueCapacity: 0 }); model.workloads[0]!.entryId = consumer.id;
    fails(model, 'entry-kind', '/workloads/0/entryId');
  });
  it('checks subscription flow ownership, uniqueness, group, and broker counts', () => {
    const model = fixture('order-demo'); model.subscriptions[0]!.flowId = 'http_flow';
    fails(model, 'consumer-flow');
    model.subscriptions[0]!.flowId = 'consumer_flow'; model.subscriptions[0]!.groupId = null;
    fails(model, 'subscription-group');
    model.subscriptions[0]!.groupId = 'orders';
    model.subscriptions.push({ ...model.subscriptions[0]!, id: 'second_subscription' });
    fails(model, 'consumer-subscription'); fails(model, 'subscription-count');
    model.subscriptions = []; fails(model, 'subscription-count');
  });
  it('checks Queue groupId and unique Pub/Sub names', () => {
    const model = fixture('all-kinds');
    model.subscriptions.find(subscription => subscription.brokerId === 'jobs')!.groupId = 'group';
    fails(model, 'subscription-group');
    model.subscriptions.find(subscription => subscription.brokerId === 'jobs')!.groupId = null;
    const pubsub = model.subscriptions.filter(subscription => subscription.brokerId === 'broadcasts');
    pubsub[1]!.groupId = pubsub[0]!.groupId; fails(model, 'subscription-group');
  });
  it('includes partition and subscription multipliers in the capacity sum', () => {
    const model = fixture('all-kinds');
    const stream = model.components.find(component => component.kind === 'event-stream')!;
    if (stream.kind !== 'event-stream') throw new Error('Fixture requires Event Stream.');
    stream.config.partitions = 10; stream.config.capacityPerPartition = 100_000;
    fails(model, 'capacity-budget');
    stream.config.capacityPerPartition = 1;
    const pubsub = model.components.find(component => component.kind === 'pubsub')!;
    if (pubsub.kind !== 'pubsub') throw new Error('Fixture requires Pub/Sub.');
    pubsub.config.capacityPerSubscription = 100_000;
    const result = validateArchitecture(model);
    // Four original 100-capacity queues + 10 partition slots + four 10-capacity queues + two 100000-capacity subscriptions.
    expect(result.ok && result.estimate.configuredCapacity).toBe(4 * 100 + 10 + 4 * 10 + 2 * 100_000);
  });
  it('checks distribution ordering and allows only Fixed zero routing', () => {
    const model = fixture();
    Object.assign(model.components[0].config, { processing: { kind: 'uniform', minMs: 2, maxMs: 1 } });
    fails(model, 'distribution-bounds');
    Object.assign(model.components[0].config, { processing: { kind: 'lognormal', meanMs: 5, stddevMs: 0, maxMs: 4 } });
    fails(model, 'distribution-bounds');
    Object.assign(model.components[0].config, { processing: { kind: 'fixed', valueMs: 0 } });
    fails(model, 'schema-exclusiveMinimum');
  });
  it('checks spike boundaries in milliseconds and after quantization', () => {
    const model = fixture('spike');
    Object.assign(model.workloads[0]!.traffic, { endMs: 1001 }); fails(model, 'traffic-bounds');
    Object.assign(model.workloads[0]!.traffic, { startMs: 1, endMs: 1.0001 }); fails(model, 'traffic-bounds');
  });
  it('limits total expected arrivals across workloads', () => {
    const model = fixture(); model.simulation.durationMs = 2001;
    Object.assign(model.workloads[0]!.traffic, { rps: 100_000 }); fails(model, 'arrival-budget');
  });
  it('aggregates snapshot estimates to the fixed series limit', () => {
    const model = fixture(); model.simulation.durationMs = 3_600_000; model.simulation.drainMs = 3_600_000;
    model.simulation.sampleIntervalMs = 100; Object.assign(model.workloads[0]!.traffic, { rps: 0 });
    const result = validateArchitecture(model);
    expect(result.ok && result.estimate.rawSnapshotCount).toBe(72_001);
    expect(result.ok && result.estimate.snapshotUpperBound).toBeLessThanOrEqual(10_000);
  });
  it('limits cache miss nesting and total per-flow work', () => {
    const model = fixture('all-kinds');
    let step: Step = { id: 'leaf', kind: 'access', targetId: 'db' };
    for (let i = 0; i < 9; i++) step = { id: `cache_${i}`, kind: 'cache', targetId: 'lookup', missSteps: [step] };
    model.flows[0].steps = [step]; fails(model, 'miss-depth');
    model.flows[0].steps = Array.from({ length: 256 }, (_, i) => ({ id: `access_${i}`, kind: 'access', targetId: 'db' }));
    fails(model, 'hop-limit');
  });
  it('counts nested miss steps toward the per-flow limit', () => {
    const model = fixture('all-kinds');
    model.flows[0].steps = [{ id: 'lookups', kind: 'cache', targetId: 'lookup', missSteps: Array.from({ length: 256 }, (_, i) => ({ id: `db_${i}`, kind: 'access', targetId: 'db' })) }];
    fails(model, 'flow-step-limit');
  });
  it('validates view references and warns about unreachable components', () => {
    const model = fixture(); model.view = { positions: [{ componentId: 'missing', x: 0, y: 0 }] };
    fails(model, 'unknown-reference');
    model.view.positions = [{ componentId: 'api', x: 0, y: 0 }, { componentId: 'api', x: 1, y: 1 }];
    fails(model, 'duplicate-position');
    model.view.positions = []; model.flows[0].steps = [];
    expect(validateArchitecture(model)).toMatchObject({ ok: true, diagnostics: expect.arrayContaining([expect.objectContaining({ code: 'disconnected-component' })]) });
  });
});

describe('evidence and review', () => {
  function withSource(): Architecture {
    const model = fixture();
    model.sources = [{ id: 'code', kind: 'repository', repoAlias: 'repo_api', path: 'src/api.ts', startLine: 2, endLine: 4, revision: null, contentHash: 'a'.repeat(64) }];
    return model;
  }
  it.each(['../secret', '/tmp/code', 'a/../b', 'C:/code', 'https://x/code', 'a\\code', 'a\0code', './a', 'a//b'])('rejects unsafe evidence paths: %j', path => {
    const model = withSource(); Object.assign(model.sources[0]!, { path }); fails(model, 'relative-path');
  });
  it('requires consistent line ranges and observed evidence', () => {
    const model = withSource(); Object.assign(model.sources[0]!, { startLine: 8, endLine: 1 });
    fails(model, 'source-lines');
    Object.assign(model.sources[0]!, { startLine: null, endLine: null });
    model.claims = [{ id: 'observed', path: '/components/0/config', classification: 'observed', sourceIds: [], note: 'Code structure only.' }];
    fails(model, 'claim-evidence');
    model.claims[0]!.sourceIds = ['missing']; fails(model, 'unknown-reference');
  });
  it('resolves RFC 6901 pointers against the original document', () => {
    const model = fixture(); model.claims = [{ id: 'claim', path: '/components/0/id', classification: 'assumed', sourceIds: [], note: 'Assumed.' }];
    expect(validateArchitecture(model).ok).toBe(true);
    for (const path of ['/missing', '/components/01', '/components/length', '/components/~2']) {
      model.claims[0]!.path = path; expect(validateArchitecture(model).ok).toBe(false);
    }
  });
  it('requires actual recorded approval and accepted assumptions for publication', () => {
    const result = validateArchitecture(fixture(), 'publish');
    expect(result.ok).toBe(false);
    expect(result.diagnostics.map(item => item.code)).toContain('approval-required');
    expect(result.diagnostics.map(item => item.code)).toContain('unaccepted-assumption');
  });
});

describe('application membership', () => {
  it('groups roles without changing the simulation hash', async () => {
    const { modelHash } = await import('../src/index');
    const model = fixture('async-fixed');
    const before = modelHash(model);
    model.view = { positions: [], applications: [{ label: 'Orders', componentIds: ['api', 'worker'] }] };
    expect(validateArchitecture(model).ok).toBe(true);
    expect(modelHash(model)).toBe(before);
  });
  it.each([['unknown','unknown-reference'], ['events','application-role'], ['api','duplicate-role']])('rejects %s', (id, code) => {
    const model = fixture('async-fixed');
    model.view = { positions: [], applications: [{ label: 'Orders', componentIds: ['api', id!] }] };
    fails(model, code!, '/view/applications/0/componentIds/1');
  });
});
