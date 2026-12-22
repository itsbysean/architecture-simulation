import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { canonicalJson, fileHash } from '@architecture-simulation/contract';
import type { Architecture } from '@architecture-simulation/contract';
import { runSimulation } from '../../packages/engine/src/index';
import { FlowTimeline } from '../../packages/viewer/src/flow-timeline';
import { SvgParticleRenderer } from '../../packages/viewer/src/particle-renderer';
import { visualize } from '../helpers/visualization';
import { geometry, TestFrames, TestLayer } from '../helpers/particles';

const history = JSON.parse(readFileSync('docs/verification/host-approved/v2-artifact-verification.json', 'utf8')) as { cases: { name: string; resultSha256: string }[] };
describe('approved model → visualization package → SVG renderer', () => {
  it.each(['prompt-v1', 'repository-v1', 'repository-v2'])('%s follows real edges and leaves data/results unchanged', name => {
    const model = JSON.parse(readFileSync(`docs/verification/host-approved/${name}.architecture.json`, 'utf8')) as Architecture;
    const { data, result } = visualize(model); const source = canonicalJson(data); const expected = canonicalJson(runSimulation(model));
    const edges = geometry(model); const timeline = new FlowTimeline(data, id => edges.get(id)); const clock = new TestFrames(); const layer = new TestLayer();
    const renderer = new SvgParticleRenderer(layer.svg, id => edges.get(id), undefined, 128, clock.environment);
    const actual = new Set(timeline.waves.flatMap(w => w.transitions.map(t => t.edge.id)));
    expect([...actual].sort()).toEqual(name === 'prompt-v1' ? ['step:http_flow:invoke_processor', 'step:processor_flow:access_database'] : ['step:notification_handler:send_mail', 'step:order_handler:publish_order', 'subscription:order_subscription']);
    const represented = new Set(timeline.waves.flatMap(w => w.transitions.map(t => t.event.rootId)));
    for (const root of represented) expect(data.coverage.roots.find(r => r.rootId === root)?.omittedEvents).toBe(0);
    renderer.load(data); clock.tick(0); clock.tick(renderer.status.timeline!.waves.find(w => w.transitions.length)!.startMs + 60); expect(renderer.status.active).toBeGreaterThan(0);
    renderer.reset(); expect(clock.pending.size).toBe(0); expect(layer.children).toEqual([]);
    renderer.load(data); clock.tick(100); renderer.dispose(); expect(clock.pending.size).toBe(0); expect(layer.children).toEqual([]);
    expect(canonicalJson(data)).toBe(source); expect(canonicalJson(result)).toBe(expected); expect(fileHash(expected)).toBe(history.cases.find(c => c.name === name)!.resultSha256);
  });
});

it('returns to the client on HTTP completion before asynchronous work finishes', () => {
  const model = JSON.parse(readFileSync('docs/verification/host-approved/repository-v2.architecture.json', 'utf8')) as Architecture;
  const { data } = visualize(model);
  const edges = geometry(model);
  const to = model.workloads[0]!.entryId;
  const id = 'client:' + to;
  edges.set(id, { id, from: ':client', to, async: false, pointAt: x => ({ x, y: 0 }) });
  const timeline = new FlowTimeline(data, key => edges.get(key), 128, true);
  const transitions = timeline.waves.flatMap(w => w.transitions).filter(t => t.edge.id === id);
  const arrival = transitions.find(t => t.direction === 1)!;
  const pair = transitions.filter(t => t.event.rootId === arrival.event.rootId);
  expect(pair.map(t => [t.direction, t.event.type])).toEqual([[1, 'arrival'], [-1, 'http-completed']]);
  const end = data.events.find(e => e.rootId === arrival.event.rootId && e.type === 'e2e-completed')!;
  expect(pair[1]!.event.timeUs).toBeLessThan(end.timeUs);
  expect(transitions.some(t => t.direction === -1 && t.outcome === 'failure')).toBe(true);
});
