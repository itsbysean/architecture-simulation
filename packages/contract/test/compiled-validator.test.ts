import { readFileSync, readdirSync } from 'node:fs';
import Ajv from 'ajv/dist/2020.js';
import { describe, expect, it } from 'vitest';
import schema from '../schema/architecture.schema.json' with { type: 'json' };
import compiled from '../src/generated/architecture-validator.mjs';

describe('precompiled structural validator', () => {
  const baseline = new Ajv({ allErrors: true, strict: true, strictNumbers: true, ownProperties: true }).compile(schema);
  it('agrees with the public standard schema across fixtures and union mutations', () => {
    const fixtures = new URL('../../../fixtures/valid/', import.meta.url);
    for (const name of readdirSync(fixtures).filter(name => name.endsWith('.json'))) {
      const input = JSON.parse(readFileSync(new URL(name, fixtures), 'utf8'));
      const cases: unknown[] = [input, { ...input, extra: true }, { ...input, components: [{ ...input.components[0], kind: 'unknown' }] }];
      for (const component of input.components) {
        for (const key of Object.keys(component.config)) {
          const missing = structuredClone(component); delete missing.config[key];
          cases.push({ ...input, components: [missing] });
        }
      }
      for (const value of cases) expect(compiled(value), name).toBe(baseline(value));
    }
    for (const value of [null, [], 0, {}, { components: [{ kind: '__proto__' }] }]) expect(compiled(value)).toBe(baseline(value));
  });
  it('agrees with the public schema on schedule unions', () => {
    const model = JSON.parse(readFileSync(new URL('../../../fixtures/valid/http-fixed.json', import.meta.url), 'utf8'));
    const interval = { kind: 'fixed-interval', initialDelayMs: 0, intervalMs: 10 };
    const delay = { kind: 'fixed-delay', initialDelayMs: 0, delayMs: 10 };
    const schedule = (trigger: unknown, overlap?: unknown) => ({ ...model, schemaVersion: '1.1.0', schedules: [{ id: 'sync', targetId: 'logic', execution: 'single', trigger, ...(overlap === undefined ? {} : { overlap }) }] });
    const valid = [schedule(delay), schedule(interval, { policy: 'skip' }), schedule(interval, { policy: 'wait', maxPending: 1 }), schedule(interval, { policy: 'concurrent', maxPending: 0 })];
    const invalid = [schedule({ ...delay, kind: 'cron' }), schedule({ ...interval, kind: 'fixed-delay' }), schedule(interval, { policy: 'queue' }), schedule(interval, {}), schedule(interval, { policy: 'wait' }), schedule(interval, { policy: 'concurrent' }), schedule(interval, { policy: 'skip', maxPending: 1 })];
    for (const [cases, expected] of [[valid, true], [invalid, false]] as const) for (const value of cases) {
      expect(compiled(value), JSON.stringify(value.schedules)).toBe(expected);
      expect(baseline(value)).toBe(expected);
    }
  });
});
