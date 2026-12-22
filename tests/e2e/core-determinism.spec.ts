import { buildSync } from 'esbuild';
import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import * as Engine from '../../packages/engine/src/index';
import type { Architecture } from '@architecture-simulation/contract';

const source = buildSync({ entryPoints: ['packages/engine/src/index.ts'], bundle: true, write: false, format: 'iife', platform: 'browser', globalName: 'ArchitectureSimulationCore', target: 'es2023' }).outputFiles[0]!.text;

function collect(core: typeof Engine): unknown {
  const seeds = [0, 1, 42, 4294967295];
  return {
    prng: seeds.map(seed => { const random = new core.RandomStream(seed); return Array.from({ length: 256 }, () => random.nextUint32()); }),
    fnv: ['', 'a', 'foobar', '한글', '😀', 'load_0:10000', '\ud800'].map(text => core.fnv1a(text)),
    math: [Number.MIN_VALUE, 1e-300, 0.0001, 0.5, 1, 2, 1000, 1e300].map(value => [core.portableLog(value), core.portableSqrt(value)]),
    exp: [-745, -700, -1, 0, 1, 10, 700, 709].map(value => core.portableExp(value)),
    cos: [0, 0.1, 1, 2, 3, 4, 5, 6, core.TAU].map(value => core.portableCos(value)),
    samples: seeds.map(seed => {
      const random = new core.RandomStream(seed);
      const sample = core.compileDistribution({ kind: 'lognormal', meanMs: 10, stddevMs: 4, maxMs: 50 });
      return Array.from({ length: 1024 }, () => sample(random));
    }),
    ramp: Array.from({ length: 49 }, (_, index) => core.arrivalTimeUs({ kind: 'ramp', startRps: 0, endRps: 100 }, 1_000_000, index + 1))
  };
}

test('matches Node PRNG, portable math, microsecond samples, and ramp arrivals', async ({ page }) => {
  await page.goto('/');
  await page.addScriptTag({ content: source });
  const actual = await page.evaluate(`JSON.stringify((${collect.toString()})(ArchitectureSimulationCore))`);
  expect(actual).toBe(JSON.stringify(collect(Engine)));
});

test('matches Node synchronous component results across seeds, batches, and pauses', async ({ page }) => {
  const original = JSON.parse(readFileSync(new URL('../../fixtures/valid/all-kinds.json', import.meta.url), 'utf8')) as Architecture;
  const model: Architecture = { ...original, components: original.components.filter(component => !['queue', 'pubsub', 'event-stream', 'message-consumer'].includes(component.kind)) as Architecture['components'], subscriptions: [] };
  const ids = new Set(model.components.map(component => component.id));
  model.flows = original.flows.filter(flow => ids.has(flow.entryComponentId)) as Architecture['flows'];
  model.flows.forEach(flow => { flow.steps = flow.steps.filter(step => step.kind !== 'publish'); });
  model.simulation.durationMs = 100;
  model.workloads[0]!.traffic = { kind: 'constant', rps: 1000 };
  await page.goto('/'); await page.addScriptTag({ content: source });
  for (const seed of [0, 42, 4294967295]) {
    model.simulation.seed = seed;
    const expected = JSON.stringify(Engine.runSimulation(model));
    const actual = await page.evaluate(input => {
      const core = (globalThis as typeof globalThis & { ArchitectureSimulationCore: typeof Engine }).ArchitectureSimulationCore;
      const simulation = new core.Simulation(input);
      while (!simulation.terminal) { simulation.batch(17); simulation.pause(); simulation.resume(); }
      return JSON.stringify(simulation.result());
    }, model);
    expect(actual).toBe(expected);
  }
});

test('matches complete twelve-kind asynchronous results and message conservation', async ({ page }) => {
  const model = JSON.parse(readFileSync(new URL('../../fixtures/valid/all-kinds.json', import.meta.url), 'utf8')) as Architecture;
  model.simulation.durationMs = 100; model.workloads[0]!.traffic = { kind: 'constant', rps: 1000 };
  await page.goto('/'); await page.addScriptTag({ content: source });
  for (const seed of [0, 42, 4294967295]) {
    model.simulation.seed = seed;
    const expected = JSON.stringify(Engine.runSimulation(model));
    const actual = await page.evaluate(input => {
      const core = (globalThis as typeof globalThis & { ArchitectureSimulationCore: typeof Engine }).ArchitectureSimulationCore;
      const simulation = new core.Simulation(input);
      while (!simulation.terminal) { simulation.batch(11); simulation.pause(); simulation.resume(); }
      const result = simulation.result(); const metrics = result.messages;
      if (metrics.acceptedCopies !== metrics.completedCopies + metrics.failedCopies + metrics.queuedCopies + metrics.inFlightCopies) throw new Error('Message conservation failed.');
      return JSON.stringify(result);
    }, model);
    expect(actual).toBe(expected);
  }
});
