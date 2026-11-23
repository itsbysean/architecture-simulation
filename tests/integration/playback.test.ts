import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { canonicalJson, fileHash, modelHash } from '@architecture-simulation/contract';
import type { Architecture } from '@architecture-simulation/contract';
import { runSimulation } from '../../packages/engine/src/index';
import { SvgParticleRenderer, PLAYBACK_SPEEDS } from '../../packages/viewer/src/particle-renderer';
import { replayState } from '../../packages/viewer/src/replay-state';
import { visualize, single } from '../helpers/visualization';
import { geometry, TestFrames, TestLayer } from '../helpers/particles';

const historical = JSON.parse(readFileSync('docs/verification/m9-task04-checks.json', 'utf8')) as { models: { name: string; modelHash: string; resultSha256: string; visualizationSha256: string; timelineSha256: string }[] };
describe('approved models through the playback lifecycle', () => {
  it.each(['prompt-v1', 'repository-v1', 'repository-v2'])('%s preserves exact results, data and timeline across every playback operation', name => {
    const model = JSON.parse(readFileSync(`docs/verification/host-approved/${name}.architecture.json`, 'utf8')) as Architecture;
    const previous = historical.models.find(m => m.name === name)!; const { data, result } = visualize(model); const source = canonicalJson(data); const expected = canonicalJson(result);
    const clock = new TestFrames(); const layer = new TestLayer(); const edges = geometry(model);
    const renderer = new SvgParticleRenderer(layer.svg, id => edges.get(id), undefined, 128, clock.environment); renderer.load(data, false); const plan = renderer.status.timeline!;
    const normalized = plan.waves.map(w => ({ startMs: w.startMs, endMs: w.endMs, virtualUs: w.timeUs, observations: w.observations.map(e => e.ordinal), cues: w.transitions.map(t => ({ ordinal: t.event.ordinal, rootId: t.event.rootId, edge: t.edge.id, direction: t.direction, kind: t.kind, outcome: t.outcome })) }));
    expect(fileHash(canonicalJson(normalized))).toBe(previous.timelineSha256);
    const final = (): void => {
      expect(renderer.status.state).toBe('completed'); expect(replayState(data, renderer.status.frame).aggregate).toBe(data.final);
      expect(data.final.counters.messages.queuedCopies).toBe(0); expect(data.final.counters.messages.inFlightCopies).toBe(0);
      expect(clock.pending.size).toBe(0); expect(renderer.status.active).toBe(0);
    };
    for (const speed of PLAYBACK_SPEEDS) {
      renderer.rewind(); renderer.setSpeed(speed); renderer.play(); const start = clock.now;
      clock.tick(start + plan.durationMs / speed); final();
    }
    renderer.rewind(); renderer.play(); clock.tick(clock.now + 70); renderer.pause(); const paused = renderer.status.frame;
    clock.tick(clock.now + 100000); expect(renderer.status.frame).toEqual(paused); renderer.play(); clock.tick(clock.now + plan.durationMs); final();
    renderer.rewind(); renderer.play(); clock.tick(clock.now + 30); renderer.setSpeed(8); renderer.showResults(); final(); expect(renderer.status.pooled).toBe(0);
    clock.allowed = false; renderer.rewind(); renderer.play(); final();
    renderer.reset(); renderer.load(data); final(); renderer.dispose(); expect(layer.children).toEqual([]);
    expect(canonicalJson(data)).toBe(source); expect(fileHash(source)).toBe(previous.visualizationSha256);
    expect(canonicalJson(result)).toBe(expected); expect(expected).toBe(canonicalJson(runSimulation(model))); expect(fileHash(expected)).toBe(previous.resultSha256); expect(modelHash(model)).toBe(previous.modelHash);
    if (name === 'repository-v2') expect(data.final.counters.roots).toMatchObject({ httpSucceeded: 180, httpFailed: 19, e2eSucceeded: 180, e2eFailed: 19, httpUnfinished: 0, e2eUnfinished: 0 });
  });
  it('keeps exact aggregate fallback when every selected lifecycle is gapped', () => {
    const model = single('async-fixed'); const { data, result } = visualize(model, { eventsPerRoot: 1, maxBytes: 32768 }); const edges = geometry(model); const clock = new TestFrames(); const layer = new TestLayer();
    const renderer = new SvgParticleRenderer(layer.svg, id => edges.get(id), undefined, 128, clock.environment);
    renderer.load(data); expect(renderer.status).toMatchObject({ state: 'completed', active: 0, pooled: 0 });
    renderer.rewind(); renderer.setSpeed(8); renderer.play(); renderer.showResults();
    expect(replayState(data, renderer.status.frame).aggregate!.counters.roots).toMatchObject({ httpSucceeded: result.http.succeeded, e2eSucceeded: result.e2e.succeeded });
    expect(clock.pending.size).toBe(0); renderer.dispose();
  });
});
