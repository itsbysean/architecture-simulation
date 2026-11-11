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
});
