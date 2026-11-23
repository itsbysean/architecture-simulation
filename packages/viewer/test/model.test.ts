import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { modelHash } from '@architecture-simulation/contract';
import type { Architecture } from '@architecture-simulation/contract';
import { DraftModel, distributionAs, trafficAs } from '../src/model';

const fixture = (): Architecture => JSON.parse(readFileSync(new URL('../../../fixtures/valid/http-fixed.json', import.meta.url), 'utf8')) as Architecture;
describe('validated experiment drafts', () => {
  it('removes approval only after a real valid calculation change and keeps the original', () => {
    const original = fixture(); original.assumptions.forEach(assumption => { assumption.accepted = true; });
    original.review = { status: 'approved', approvedModelHash: modelHash(original), approvedAt: '2026-11-12T00:00:00Z' };
    const draft = new DraftModel(original);
    expect(draft.commit('/simulation/seed', original.simulation.seed)).toMatchObject({ ok: true, changed: false });
    expect(draft.model.review.status).toBe('approved');
    expect(draft.commit('/simulation/seed', 13).ok).toBe(true);
    expect(draft.model.review).toEqual({ status: 'draft', approvedModelHash: null, approvedAt: null });
    expect(draft.hash).not.toBe(modelHash(original)); expect(draft.original).toEqual(original);
    expect(draft.restore()).toEqual(original);
  });
  it('keeps a previous valid model on schema, budget, and coupled-field failures', () => {
    const draft = new DraftModel(fixture()); const hash = draft.hash;
    expect(draft.commit('/simulation/seed', NaN).ok).toBe(false);
    expect(draft.apply([{ path: '/components/0/config/replicas', value: 128 }, { path: '/components/0/config/concurrency', value: 33 }]).ok).toBe(false);
    expect(draft.hash).toBe(hash);
    expect(draft.apply([{ path: '/components/0/config/replicas', value: 128 }, { path: '/components/0/config/concurrency', value: 32 }]).ok).toBe(true);
  });
  it('demotes evidence for an edited value instead of retaining a false observed claim', () => {
    const model = fixture(); model.claims = [{ id: 'slot_claim', path: '/components/0/config/concurrency', classification: 'observed', sourceIds: [model.sources[0]!.id], note: 'Original parameter.' }];
    const draft = new DraftModel(model); expect(draft.commit('/components/0/config/concurrency', 3).ok).toBe(true);
    expect(draft.model.claims[0]).toMatchObject({ classification: 'assumed', note: expect.stringContaining('unreviewed experiment') });
    expect(draft.original.claims[0]?.classification).toBe('observed');
  });
  it('does not allow topology, kinds, evidence, or approval to be edited through the inspector API', () => {
    const draft = new DraftModel(fixture());
    for (const path of ['/components/0/kind', '/flows/0/steps/0/targetId', '/review/status', '/sources/0/statement', '/components/0/config']) expect(draft.commit(path, 'changed').ok).toBe(false);
  });
  it('keeps provenance valid when a distribution change removes an evidenced field', () => {
    const model = fixture(); model.claims = [{ id: 'timing_claim', path: '/components/0/config/processing/valueMs', classification: 'observed', sourceIds: [model.sources[0]!.id], note: 'Original timing.' }];
    const draft = new DraftModel(model);
    expect(draft.commit('/components/0/config/processing', { kind: 'uniform', minMs: 1, maxMs: 3 }).ok).toBe(true);
    expect(draft.model.claims[0]).toMatchObject({ path: '/components/0/config/processing', classification: 'assumed', note: expect.stringContaining('/processing/valueMs') });
  });
  it('supports distribution changes and keeps mean/stddev values explicit', () => {
    const draft = new DraftModel(fixture());
    expect(draft.commit('/components/0/config/processing', { kind: 'lognormal', meanMs: 2, stddevMs: 0.4, maxMs: 20 }).ok).toBe(true);
    expect(distributionAs('uniform', { kind: 'fixed', valueMs: 2 })).toEqual({ kind: 'uniform', minMs: 1, maxMs: 3 });
    expect(trafficAs('spike', { kind: 'constant', rps: 10 }, 300)).toEqual({ kind: 'spike', baseRps: 10, peakRps: 30, startMs: 100, endMs: 200 });
  });
  it('imports only valid UTF-8 models and does not replace the embedded original', () => {
    const original = fixture(); const draft = new DraftModel(original);
    expect(draft.import(new TextEncoder().encode('{"a":1,"a":2}')).ok).toBe(false);
    const changed = fixture(); changed.title = 'Imported';
    expect(draft.import(new TextEncoder().encode(JSON.stringify(changed))).ok).toBe(true);
    expect(draft.model.title).toBe('Imported'); expect(draft.restore().title).toBe(original.title);
  });
});
