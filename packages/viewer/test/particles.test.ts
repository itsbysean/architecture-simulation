import { describe, expect, it } from 'vitest';
import { canonicalJson } from '@architecture-simulation/contract';
import { FlowTimeline, FLOW_MOVE_MS } from '../src/flow-timeline';
import { SvgParticleRenderer } from '../src/particle-renderer';
import { connections, connectionGeometry } from '../src/graph';
import { single, visualize } from '../../../tests/helpers/visualization';
import { burstPackage, geometry, TestFrames, TestLayer } from '../../../tests/helpers/particles';

function setup(maximum = 128) {
  const model = single(); const run = visualize(model); const edges = geometry(model); const clock = new TestFrames(); const layer = new TestLayer();
  const renderer = new SvgParticleRenderer(layer.svg, id => edges.get(id), undefined, maximum, clock.environment);
  return { model, ...run, edges, clock, layer, renderer };
}

describe('authoritative edge timeline', () => {
  it('selects only executed sync calls and reverse responses with qualified flow IDs', () => {
    const { data, edges } = setup(); const timeline = new FlowTimeline(data, id => edges.get(id));
    expect(timeline.waves.flatMap(wave => wave.transitions.map(t => [t.edge.id, t.direction, t.kind, t.event.timeUs]))).toEqual([
      ['step:http_flow:step_logic', 1, 'request', 3000], ['step:logic_flow:step_db', 1, 'request', 6000], ['step:logic_flow:step_db', -1, 'response', 11000], ['step:http_flow:step_logic', -1, 'response', 11000]
    ]);
    expect(timeline.waves.map(w => w.startMs)).toEqual([0, 123, 248, 368]);
    expect(timeline.durationMs).toBe(488);
    expect(timeline.frameAt(60)).toMatchObject({ timeUs: 3000, staged: true, active: [{ progress: 0.5 }] });
    expect(timeline.frameAt(121)).toMatchObject({ timeUs: 4000, staged: false, active: [] });
    expect(timeline.frameAt(488)).toMatchObject({ timeUs: data.final.timeUs, completed: true, active: [] });
  });
  it('preserves equal-time ordinal order and distinguishes publish/ack/delivery', () => {
    const model = single('async-fixed'); const { data } = visualize(model); const edges = geometry(model);
    const timeline = new FlowTimeline(data, id => edges.get(id)); const cues = timeline.waves.flatMap(w => w.transitions);
    expect(cues.map(t => t.kind)).toEqual(['publish', 'acknowledgement', 'delivery', 'request', 'response']);
    expect(cues.map(t => t.event.ordinal)).toEqual([...cues].map(t => t.event.ordinal).sort((a, b) => a - b));
    const ack = timeline.waves.find(w => w.transitions.some(t => t.kind === 'acknowledgement'))!;
    const delivery = timeline.waves.find(w => w.transitions.some(t => t.kind === 'delivery'))!;
    expect(delivery.timeUs).toBe(ack.timeUs); expect(delivery.startMs).toBeGreaterThanOrEqual(ack.endMs);
    expect(delivery.transitions[0]!.edge).toMatchObject({ id: 'subscription:order_subscription', from: 'events', to: 'worker', async: true });
  });
  it('does not reconstruct gapped or omitted roots and keeps the source package unchanged', () => {
    const model = single(); const { data } = visualize(model, { eventsPerRoot: 6 }); const before = canonicalJson(data); const edges = geometry(model);
    const timeline = new FlowTimeline(data, id => edges.get(id));
    expect(timeline.waves).toEqual([]); expect(timeline.coverage.gappedRoots).toBe(1); expect(timeline.coverage.gappedCues).toBeGreaterThan(0); expect(canonicalJson(data)).toBe(before);
  });
  it('falls back for a root with bad/missing edge geometry while other roots remain usable', () => {
    const { data, edges } = setup(); const burst = burstPackage(data, 2); const broken = structuredClone(burst); const first = broken.events[0]!;
    if (first.type !== 'request') throw new Error('Expected request.'); broken.events[0] = { ...first, edgeId: 'step:other_flow:step_logic' };
    const timeline = new FlowTimeline(broken, id => edges.get(id));
    expect(timeline.coverage).toMatchObject({ invalidRoots: 1, missingEdges: 1, invalidCues: 1, retainedCues: 1 });
    expect(timeline.waves[0]!.transitions[0]!.event.rootId).toBe('burst:1');
    const wrong = new FlowTimeline(burst, id => { const edge = edges.get(id); return edge ? { ...edge, to: 'wrong' } : undefined; });
    expect(wrong.waves).toEqual([]);
  });
  it('caps particles independently of sampled requests and drops later cues of a capped root', () => {
    const { data, edges } = setup(); const burst = burstPackage(data, 128, 1); const timeline = new FlowTimeline(burst, id => edges.get(id), 8);
    expect(burst.coverage.selectedRoots).toBe(128); expect(timeline.frameAt(0).active).toHaveLength(8); expect(timeline.coverage).toMatchObject({ cappedRoots: 120, capOmissions: 120 });
    const many = new FlowTimeline(burstPackage(data, 128, 32), id => edges.get(id), 1000);
    expect(many.maximum).toBe(128); expect(many.waves.every(w => w.transitions.length <= 128)).toBe(true);
    expect(many.waves.flatMap(w => w.transitions).length).toBe(4096);
  });
  it('uses one cubic definition for SVG d and start/middle/end positions', () => {
    const edge = connections(single())[0]!; const shape = connectionGeometry(edge, { x: 0, y: 0 }, { x: 300, y: 100 });
    expect(shape.d).toBe('M216,68 C258,68 258,168 300,168');
    expect(shape.pointAt(0)).toEqual({ x: 216, y: 68 }); expect(shape.pointAt(0.5)).toEqual({ x: 258, y: 118 }); expect(shape.pointAt(1)).toEqual({ x: 300, y: 168 });
  });
  it('uses the contract flow-qualified key and does not alias another flow', () => {
    const model = single();
    const { data } = visualize(model); const edges = geometry(model); const timeline = new FlowTimeline(data, id => edges.get(id));
    expect(timeline.waves.flatMap(w => w.transitions.map(t => [t.edge.id, t.edge.from, t.edge.to]))).toEqual([
      ['step:http_flow:step_logic', 'api', 'logic'], ['step:logic_flow:step_db', 'logic', 'db'], ['step:logic_flow:step_db', 'logic', 'db'], ['step:http_flow:step_logic', 'api', 'logic']
    ]);
    expect(edges.has('step:logic_flow:step_logic')).toBe(false);
  });
});

describe('single-loop bounded SVG lifecycle', () => {
  it('paints start/middle, hides completion, and reuses the same sprite for the next transition', () => {
    const { data, clock, layer, renderer } = setup(); renderer.load(data); expect(clock.pending.size).toBe(1);
    clock.tick(0); const waves = renderer.status.timeline!.waves.filter(w => w.transitions.length); const start = waves[0]!.startMs; clock.tick(start); const first = layer.children[0]!; expect(first.getAttribute('transform')).toBe('translate(248.000,100.000) rotate(0.00)');
    clock.tick(start + 60); expect(first.getAttribute('transform')).toBe('translate(292.000,100.000) rotate(0.00)');
    clock.tick(waves[0]!.endMs); expect(first.getAttribute('display')).toBe('none'); expect(renderer.status.active).toBe(0);
    clock.tick(waves[1]!.startMs); expect(layer.children[0]).toBe(first); expect(clock.created).toBe(1); expect(renderer.status.active).toBe(1);
    clock.tick(waves[2]!.startMs + 60);
    expect(first.getAttribute('transform')).toMatch(/rotate\(-?180\.00\)$/);
    clock.tick(renderer.status.timeline!.durationMs); expect(renderer.status.state).toBe('completed'); expect(renderer.status.active).toBe(0); expect(clock.pending.size).toBe(0);
    renderer.dispose(); expect(layer.children).toEqual([]); expect(layer.isConnected).toBe(false);
  });
  it('turns with a curved route and reverses on the same tangent', () => {
    const { data, edges, clock, layer, renderer } = setup();
    const id = 'step:http_flow:step_logic';
    edges.set(id, { ...edges.get(id)!, pointAt: t => ({ x: t * 100, y: t * t * 100 }) });
    renderer.load(data);
    const waves = renderer.status.timeline!.waves.filter(w => w.transitions.length);
    clock.tick(0);
    const angleAt = (index: number, progress: number): number => {
      clock.tick(waves[index]!.startMs + FLOW_MOVE_MS * progress);
      return Number(layer.children[0]!.getAttribute('transform')!.match(/rotate\(([^)]+)\)/)![1]);
    };
    expect(angleAt(0, 0.25)).toBeCloseTo(26.6, 1);
    expect(angleAt(0, 0.5)).toBeCloseTo(45, 1);
    expect(angleAt(3, 0.5)).toBeCloseTo(-135, 1);
    renderer.dispose();
  });
  it('keeps pause positions fixed and resumes without including the paused wall interval', () => {
    const { data, clock, layer, renderer } = setup(); renderer.load(data); clock.tick(0); const start = renderer.status.timeline!.waves.find(w => w.transitions.length)!.startMs; clock.tick(start + 60); renderer.pause();
    const position = layer.children[0]!.getAttribute('transform'); expect(clock.pending.size).toBe(0);
    clock.tick(10000); expect(layer.children[0]!.getAttribute('transform')).toBe(position);
    renderer.play(); clock.tick(10000); expect(layer.children[0]!.getAttribute('transform')).toBe(position);
    clock.tick(10030); expect(renderer.status.frame?.presentationMs).toBe(start + 90); renderer.dispose();
  });
  it('never allocates over 128 sprites even with many moves from every sampled request', () => {
    const { data, clock, renderer } = setup(1000); renderer.load(burstPackage(data, 128, 32));
    for (let t = 0; t <= 32 * 128 * FLOW_MOVE_MS; t += 60) { clock.tick(t); expect(renderer.status.active).toBeLessThanOrEqual(128); expect(renderer.status.pooled).toBeLessThanOrEqual(128); expect(clock.pending.size).toBeLessThanOrEqual(1); if (renderer.status.state === 'completed') break; }
    expect(clock.created).toBe(128); expect(clock.pending.size).toBe(0); renderer.dispose();
  });
  it('cancels and ignores old callbacks on reset, replacement, stop and disposal', () => {
    const { data, clock, layer, renderer } = setup(); renderer.load(data); const old = [...clock.pending.values()][0]!; clock.tick(0);
    renderer.reset(); expect(clock.pending.size).toBe(0); expect(layer.children).toEqual([]); old(60); expect(layer.children).toEqual([]);
    renderer.load(data); clock.tick(60); expect(clock.pending.size).toBe(1); renderer.load(data); expect(layer.children).toEqual([]); expect(clock.pending.size).toBe(1);
    clock.tick(120); renderer.stop(); expect(renderer.status.active).toBe(0); expect(clock.pending.size).toBe(0);
    renderer.dispose(); renderer.load(data); renderer.play(); old(1000); expect(clock.pending.size).toBe(0); expect(layer.children).toEqual([]);
  });
  it('stops on detached DOM and respects reduced motion without hiding final data', () => {
    const { data, clock, layer, renderer } = setup(); clock.allowed = false; renderer.load(data);
    expect(renderer.status).toMatchObject({ state: 'completed', completionReason: 'reduced-motion', reducedMotion: true, active: 0 }); expect(clock.pending.size).toBe(0); expect(renderer.status.timeline?.data.final).toBe(data.final);
    clock.allowed = true; renderer.play(); clock.tick(0); layer.isConnected = false; clock.tick(60);
    expect(clock.pending.size).toBe(0); expect(layer.children).toEqual([]); renderer.dispose();
  });
});
