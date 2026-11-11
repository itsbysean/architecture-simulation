import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { calculationModel, canonicalJson, fileHash, modelHash, validateArchitecture } from '../src/index';
import { fixture } from './models';

describe('canonical model and approval hash', () => {
  it('sorts keys explicitly and keeps step-like array order, Unicode, and LF', () => {
    expect(canonicalJson({ z: -0, a: { '2': 'two', '10': 'ten' }, text: '한😀', steps: ['z', 'a'] }))
      .toBe('{"a":{"10":"ten","2":"two"},"steps":["z","a"],"text":"한😀","z":0}\n');
  });
  it('hashes exact bytes with the independent SHA-256 abc vector', () => {
    expect(fileHash('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
    expect(fileHash(new TextEncoder().encode('abc'))).toBe(fileHash('abc'));
    expect(fileHash('abc\n')).not.toBe(fileHash('abc'));
  });
  it('matches Node SHA-256 for the portable canonical UTF-8 hash', () => {
    const model = fixture(); model.components[0].label = '한😀';
    expect(modelHash(model)).toBe(createHash('sha256').update(canonicalJson(calculationModel(model)), 'utf8').digest('hex'));
  });
  it('sorts all ID sets without changing the original arrays or claim pointers', () => {
    const first = fixture('all-kinds');
    const original = JSON.stringify(first);
    const second = fixture('all-kinds');
    second.components.reverse(); second.flows.reverse(); second.subscriptions.reverse(); second.workloads.reverse();
    expect(modelHash(first)).toBe(modelHash(second));
    expect(JSON.stringify(first)).toBe(original);
  });
  it('excludes display, provenance, review, identity, and model revision fields', () => {
    const first = fixture(); const second = fixture();
    second.title = 'Changed'; second.modelId = 'renamed_model'; second.modelVersion = 999;
    second.view = { positions: [{ componentId: 'api', x: 100, y: -3 }] };
    second.sources = []; second.claims = []; second.assumptions = []; second.limitations = [];
    expect(modelHash(first)).toBe(modelHash(second));
    expect(fileHash(canonicalJson(first))).not.toBe(fileHash(canonicalJson(second)));
    const scope = calculationModel(first) as Record<string, unknown>;
    expect(Object.keys(scope).sort()).toEqual(['components', 'engine', 'flows', 'simulation', 'subscriptions', 'workloads']);
  });
  it('preserves meaningful step order and Load Balancer target order', () => {
    const first = fixture('all-kinds'); const second = fixture('all-kinds');
    second.flows[0].steps.reverse(); expect(modelHash(first)).not.toBe(modelHash(second));
    const router = second.components.find(component => component.kind === 'load-balancer');
    if (router?.kind !== 'load-balancer') throw new Error('Fixture requires a Load Balancer.');
    router.config.targetFlowIds = ['http_flow', 'backup_flow'];
    const before = modelHash(second); router.config.targetFlowIds.reverse();
    expect(modelHash(second)).not.toBe(before);
  });
  it('changes hashes for calculation values, seed, IDs, connections, and engine math', () => {
    const initial = fixture(); const hash = modelHash(initial);
    const changes = [
      () => { const m = fixture(); m.simulation.seed++; return m; },
      () => { const m = fixture(); m.components[0].id = 'api2'; return m; },
      () => { const m = fixture(); m.flows[0].steps = []; return m; },
      () => { const m = fixture(); Object.assign(m.engine, { mathVersion: '2.0.0' }); return m; }
    ];
    for (const change of changes) expect(modelHash(change())).not.toBe(hash);
  });
  it('does not normalize Unicode strings', () => {
    const first = fixture(); const second = fixture();
    first.components[0].label = '\u00e9'; second.components[0].label = 'e\u0301';
    expect(modelHash(first)).not.toBe(modelHash(second));
  });
  it('accepts a matching approved model and rejects changes without reapproval', () => {
    const model = fixture(); model.assumptions.forEach(assumption => { assumption.accepted = true; });
    model.review = { status: 'approved', approvedModelHash: modelHash(model), approvedAt: '2026-11-12T00:00:00Z' };
    expect(validateArchitecture(model, 'publish').ok).toBe(true);
    model.view = { positions: [] }; model.modelVersion++;
    expect(validateArchitecture(model, 'publish').ok).toBe(true);
    model.simulation.seed++;
    const result = validateArchitecture(model);
    expect(result.ok).toBe(false);
    expect(result.diagnostics.map(item => item.code)).toContain('approval-hash');
  });
  it.each(['2026-02-29T00:00:00Z', '2026-11-12T24:00:00Z', '2026-11-12T00:60:00Z', '2026-00-12T00:00:00Z'])('rejects impossible UTC approval times: %s', timestamp => {
    const model = fixture(); model.assumptions.forEach(assumption => { assumption.accepted = true; });
    model.review = { status: 'approved', approvedModelHash: modelHash(model), approvedAt: timestamp };
    const result = validateArchitecture(model);
    expect(result.diagnostics.map(item => item.code)).toContain('approval-timestamp');
  });
});
