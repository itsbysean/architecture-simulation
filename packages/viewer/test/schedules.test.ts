import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Architecture } from '@architecture-simulation/contract';
import { DraftModel } from '../src/model';

const fixture = (): Architecture => JSON.parse(readFileSync(new URL('../../../fixtures/valid/http-fixed.json', import.meta.url), 'utf8')) as Architecture;
function scheduled(): Architecture {
  const model = fixture(); model.schemaVersion = '1.1.0'; model.engine.version = '1.1.0';
  model.components.push({ id: 'job', kind: 'processor', label: 'Job', config: { replicas: 1, concurrency: 1, queueCapacity: 0, processing: { kind: 'fixed', valueMs: 1 } } });
  model.flows.push({ id: 'job_flow', entryComponentId: 'job', steps: [] });
  model.schedules = [{ id: 'sync', targetId: 'job', execution: 'single', trigger: { kind: 'fixed-delay', initialDelayMs: 0, delayMs: 100 } }];
  return model;
}

describe('Viewer before scheduled job support', () => {
  it('does not open a model whose schedules it cannot show', () => {
    expect(() => new DraftModel(scheduled())).toThrow();
  });
  it('rejects an import and keeps the current model', () => {
    const draft = new DraftModel(fixture()); const hash = draft.hash;
    const result = draft.import(new TextEncoder().encode(JSON.stringify(scheduled())));
    expect(result).toMatchObject({ ok: false, diagnostics: expect.arrayContaining([expect.objectContaining({ code: 'schedules-not-executable' })]) });
    expect(draft.hash).toBe(hash);
  });
});
