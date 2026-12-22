import { readFileSync } from 'node:fs';
import { modelHash } from '@architecture-simulation/contract';
import type { Architecture, SimulationObservation, VisualizationPolicy } from '@architecture-simulation/contract';
import { Simulation } from '../../packages/engine/src/index';
import { VisualizationCollector } from '../../packages/viewer/src/visualization-collector';

export const fixture = (name = 'http-fixed'): Architecture => JSON.parse(readFileSync(new URL(`../../fixtures/valid/${name}.json`, import.meta.url), 'utf8')) as Architecture;
export function single(name = 'http-fixed'): Architecture {
  const model = fixture(name); model.simulation.durationMs = 2; model.simulation.drainMs = 100;
  model.workloads[0]!.traffic = { kind: 'constant', rps: 1000 }; return model;
}
export function visualize(model: Architecture, policy: Partial<VisualizationPolicy> = {}, batch = 10_000, observations?: SimulationObservation[]) {
  const collector = new VisualizationCollector(modelHash(model), model.simulation.seed, model, policy);
  const simulation = new Simulation(model, { observation: event => { observations?.push(event); collector.observe(event); } });
  while (!simulation.terminal) { simulation.batch(batch); simulation.pause(); simulation.resume(); }
  const result = simulation.result();
  if (simulation.observationFailed) throw new Error('Observer failed.');
  return { result, data: collector.finish(result), simulation };
}

type Schedule = NonNullable<Architecture['schedules']>[number];
export function scheduledJob(id: string, targetId: string, intervalMs = 10, maxPending = 1): Schedule {
  return { id, targetId, execution: 'single', trigger: { kind: 'fixed-interval', initialDelayMs: 0, intervalMs }, overlap: { policy: 'wait', maxPending } };
}
/** A job without a workload. The default is the wait trace of the contract: starts at 0, 25 and 50 ms. */
export function jobOnly(processingMs = 25, durationMs = 35, maxPending = 1): Architecture {
  const model = fixture(); model.schemaVersion = '1.1.0'; model.engine.version = '1.1.0';
  model.simulation.durationMs = durationMs; model.simulation.drainMs = 100;
  model.components = [{ id: 'job', kind: 'processor', label: 'Job', config: { replicas: 1, concurrency: 1, queueCapacity: 0, processing: { kind: 'fixed', valueMs: processingMs } } }];
  model.flows = [{ id: 'job_flow', entryComponentId: 'job', steps: [] }];
  model.workloads = [] as unknown as Architecture['workloads'];
  model.schedules = [scheduledJob('sync', 'job', 10, maxPending)];
  return model;
}
/** The HTTP fixture and one job that reads the same DB. */
export function mixed(): Architecture {
  const model = single(); model.schemaVersion = '1.1.0'; model.engine.version = '1.1.0';
  model.simulation.durationMs = 40;
  model.components.push({ id: 'job', kind: 'processor', label: 'Job', config: { replicas: 1, concurrency: 1, queueCapacity: 0, processing: { kind: 'fixed', valueMs: 5 } } });
  model.flows.push({ id: 'job_flow', entryComponentId: 'job', steps: [{ id: 'job_db', kind: 'access', targetId: 'db' }] });
  model.schedules = [scheduledJob('sync', 'job')];
  return model;
}
/** The job publishes, and the consumer of the copy always fails. */
export function failingAsyncJob(): Architecture {
  const model = jobOnly(1, 5); const source = fixture('async-fixed');
  model.components.push(...source.components.filter(component => ['events', 'worker'].includes(component.id)),
    { id: 'partner', kind: 'external-service', label: 'Partner', config: { concurrency: 8, queueCapacity: 8, processing: { kind: 'fixed', valueMs: 1 }, failureProbability: 1 } });
  model.flows[0]!.steps = [{ id: 'job_publish', kind: 'publish', targetId: 'events' }];
  model.flows.push({ id: 'consumer_flow', entryComponentId: 'worker', steps: [{ id: 'worker_call', kind: 'call', targetId: 'partner' }] });
  model.subscriptions = source.subscriptions;
  return model;
}
