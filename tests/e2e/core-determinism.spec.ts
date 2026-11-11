import { buildSync } from 'esbuild';
import { expect, test } from '@playwright/test';
import * as Engine from '../../packages/engine/src/index';

const source = buildSync({ entryPoints: ['packages/engine/src/index.ts'], bundle: true, write: false, format: 'iife', platform: 'browser', globalName: 'PsimCore', target: 'es2023' }).outputFiles[0]!.text;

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
  const actual = await page.evaluate(`JSON.stringify((${collect.toString()})(PsimCore))`);
  expect(actual).toBe(JSON.stringify(collect(Engine)));
});
