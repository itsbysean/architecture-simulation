import { readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { architectureSchema, COMPONENT_KINDS, expectedArrivals, parseArchitecture } from '@architecture-simulation/contract';

const root = fileURLToPath(new URL('../../fixtures/', import.meta.url));
const manifest = JSON.parse(readFileSync(join(root, 'manifest.json'), 'utf8')) as Record<string, { valid: boolean; code?: string; oracle?: string }>;

describe('shared fixture inventory', () => {
  for (const [path, entry] of Object.entries(manifest)) {
    it(path, () => {
      const result = parseArchitecture(readFileSync(join(root, path)));
      expect(result.ok).toBe(entry.valid);
      if (entry.code) expect(result.diagnostics.map(item => item.code)).toContain(entry.code);
      if (entry.valid) expect(entry.oracle).toBeTruthy();
    });
  }
  it('inventories every fixture, including security inputs', () => {
    const files = readdirSync(root, { recursive: true, withFileTypes: true })
      .filter(entry => entry.isFile() && entry.name.endsWith('.json') && entry.name !== 'manifest.json')
      .map(entry => relative(root, join(entry.parentPath, entry.name))).sort();
    expect(Object.keys(manifest).sort()).toEqual(files);
  });
  it('covers all kinds and distributions in valid fixtures', () => {
    const kinds = new Set<string>(); const distributions = new Set<string>(); const traffic = new Set<string>();
    for (const [path, entry] of Object.entries(manifest)) {
      if (!entry.valid) continue;
      const result = parseArchitecture(readFileSync(join(root, path)));
      if (!result.ok) throw new Error('Invalid fixture.');
      for (const component of result.model.components) {
        kinds.add(component.kind);
        for (const value of Object.values(component.config)) {
          if (value && typeof value === 'object' && 'kind' in value) distributions.add(String(value.kind));
        }
      }
      result.model.workloads.forEach(workload => traffic.add(workload.traffic.kind));
    }
    expect(kinds).toEqual(new Set(COMPONENT_KINDS));
    expect(distributions).toEqual(new Set(['fixed', 'uniform', 'lognormal']));
    expect(traffic).toEqual(new Set(['constant', 'ramp', 'spike']));
  });
  it('uses a local Draft 2020-12 schema without remote references', () => {
    expect(architectureSchema.$schema).toBe('https://json-schema.org/draft/2020-12/schema');
    const check = (value: unknown): void => {
      if (!value || typeof value !== 'object') return;
      for (const [key, child] of Object.entries(value)) {
        if (key === '$ref') expect(child).toMatch(/^#\//);
        check(child);
      }
    };
    check(architectureSchema);
  });
});

describe('independent traffic intensity arithmetic', () => {
  it('Constant 10/s × 2 seconds = 20 expected roots', () => {
    expect(expectedArrivals({ kind: 'constant', rps: 10 }, 2000)).toBe(20);
  });
  it('Ramp triangle 0→100/s over 1 second = 50', () => {
    expect(expectedArrivals({ kind: 'ramp', startRps: 0, endRps: 100 }, 1000)).toBe(50);
  });
  it('Spike 10/s × 0.8s + 100/s × 0.2s = 28', () => {
    expect(expectedArrivals({ kind: 'spike', baseRps: 10, peakRps: 100, startMs: 200, endMs: 400 }, 1000)).toBe(28);
  });
});
