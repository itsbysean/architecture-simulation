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
