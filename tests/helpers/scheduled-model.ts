import { readFileSync } from 'node:fs';
import type { Architecture } from '@architecture-simulation/contract';

/** Every choice comes from the seed. */
export function scheduledModel(seed: number): Architecture {
  const fixture = (name: string): Architecture => JSON.parse(readFileSync(new URL(`../../fixtures/valid/${name}.json`, import.meta.url), 'utf8')) as Architecture;
  let state = seed + 1;
  const pick = <T>(values: readonly T[]): T => { state = (state * 48271) % 2147483647; return values[state % values.length]!; };
  const model = fixture('http-fixed');
  model.schemaVersion = '1.1.0'; model.engine.version = '1.1.0';
  model.simulation.seed = seed; model.simulation.durationMs = pick([20, 60, 100]); model.simulation.drainMs = pick([0, 5, 1000]);
  model.components = [{ id: 'partner', kind: 'external-service', label: 'Partner', config: { concurrency: pick([1, 2, 8]), queueCapacity: pick([0, 2, 100]), processing: { kind: 'uniform', minMs: 1, maxMs: 6 }, failureProbability: pick([0, 0.3, 1]) } }];
  model.flows = [] as unknown as Architecture['flows']; model.schedules = [] as unknown as NonNullable<Architecture['schedules']>;
  const publishes = pick([false, true]);
  if (publishes) {
    const source = fixture('async-fixed');
    model.components.push(...source.components.filter(component => component.id !== 'api'));
    model.flows.push(source.flows.find(flow => flow.id === 'consumer_flow')!);
    model.subscriptions = source.subscriptions;
  }
  for (const id of pick([['a'], ['a', 'b']])) {
    model.components.push({ id: `job_${id}`, kind: 'processor', label: id, config: { replicas: pick([1, 2, 3]), concurrency: pick([1, 2, 3]), queueCapacity: 0, processing: { kind: 'uniform', minMs: 1, maxMs: pick([3, 25]) } } });
    model.flows.push({ id: `job_${id}_flow`, entryComponentId: `job_${id}`, steps: [{ id: `${id}_call`, kind: 'call', targetId: 'partner' }, ...(publishes ? [{ id: `${id}_publish`, kind: 'publish' as const, targetId: 'events' }] : [])] });
    const common = { id, targetId: `job_${id}`, execution: pick(['single', 'per-instance'] as const) };
    const initialDelayMs = pick([0, 3]); const periodMs = pick([2, 7, 15]);
    const policy = pick(['skip', 'wait', 'concurrent', 'delay'] as const);
    model.schedules.push(policy === 'delay'
      ? { ...common, trigger: { kind: 'fixed-delay', initialDelayMs, delayMs: periodMs } }
      : { ...common, trigger: { kind: 'fixed-interval', initialDelayMs, intervalMs: periodMs }, overlap: policy === 'skip' ? { policy } : policy === 'wait' ? { policy, maxPending: pick([1, 3]) } : { policy, maxPending: pick([0, 2]) } });
  }
  model.workloads = (pick([false, true]) ? [{ id: 'orders', entryId: 'api', traffic: { kind: 'constant', rps: 200 } }] : []) as unknown as Architecture['workloads'];
  if (model.workloads.length) {
    model.components.push({ id: 'api', kind: 'http-service', label: 'API', config: { replicas: 1, concurrency: 2, queueCapacity: 4, processing: { kind: 'fixed', valueMs: 2 } } });
    model.flows.push({ id: 'http_flow', entryComponentId: 'api', steps: [{ id: 'api_call', kind: 'call', targetId: 'partner' }] });
  }
  return model;
}
