import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { violations } from './boundaries';

describe('module boundaries', () => {
  for (const module of ['contract', 'engine', 'viewer', 'builder', 'cli']) {
    it(`${module} follows its dependency direction`, () => {
      const root = fileURLToPath(new URL(`../../packages/${module}/`, import.meta.url));
      const directory = join(root, 'src');
      const failures: string[] = [];
      for (const entry of readdirSync(directory, { recursive: true, withFileTypes: true })) {
        if (!entry.isFile() || !entry.name.endsWith('.ts')) continue;
        const file = join(entry.parentPath, entry.name);
        failures.push(...violations(readFileSync(file, 'utf8'), file, module, root));
      }
      expect(failures).toEqual([]);
    });
  }
  it.each([
    "import fs from 'node:fs';", "export * from '@architecture-simulation/viewer';", "await import('fs/promises');",
    "type T = import('@architecture-simulation/cli').T;", "import '../../viewer/src/main';",
    'Math.random();', "Math['random']();", 'Math.sqrt(2);', 'Math.log(10);', 'Math.cos(1);', 'Date.now();', 'document.title;', 'globalThis.fetch();'
  ])('rejects a forbidden core dependency or API: %s', source => {
    expect(violations(source, '/packages/engine/src/index.ts', 'engine', '/packages/engine')).not.toEqual([]);
  });
  it('accepts a pure engine dependency on the public contract', () => {
    expect(violations("import type { SimulationResult } from '@architecture-simulation/contract';", '/packages/engine/src/index.ts', 'engine', '/packages/engine')).toEqual([]);
  });
  it('keeps execution out of main-thread viewer modules and limits virtual assets', () => {
    expect(violations("import { Simulation } from '@architecture-simulation/engine';", '/packages/viewer/src/app.ts', 'viewer', '/packages/viewer')).not.toEqual([]);
    expect(violations("import { Simulation } from '@architecture-simulation/engine';", '/packages/viewer/src/worker.ts', 'viewer', '/packages/viewer')).toEqual([]);
    expect(violations("import asset from 'virtual:unknown';", '/packages/viewer/src/main.ts', 'viewer', '/packages/viewer')).not.toEqual([]);
    expect(violations("import asset from 'virtual:architecture-simulation-worker';", '/packages/viewer/src/main.ts', 'viewer', '/packages/viewer')).toEqual([]);
  });
});
