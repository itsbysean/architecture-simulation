import { describe, expect, it } from 'vitest';
import { canonicalJson } from '@architecture-simulation/contract';
import { SvgParticleRenderer } from '../src/particle-renderer';
import { replayState } from '../src/replay-state';
import { single, visualize } from '../../../tests/helpers/visualization';
import { geometry, TestFrames, TestLayer } from '../../../tests/helpers/particles';

function setup() {
  const model = single('async-fixed'); const { data, result } = visualize(model); const edges = geometry(model); const clock = new TestFrames(); const layer = new TestLayer();
  const renderer = new SvgParticleRenderer(layer.svg, id => edges.get(id), undefined, 128, clock.environment);
  renderer.load(data, false);
  return { model, data, result, edges, clock, layer, renderer };
}
const positions = (layer: TestLayer): (string | null)[] => layer.children.map(p => p.getAttribute('transform'));

describe('one presentation lifecycle and clock', () => {
  it('prepares, plays once, pauses frozen particles/state, and resumes without paused wall time', () => {
    const { renderer, clock, layer, data } = setup();
    expect(renderer.status).toMatchObject({ state: 'ready', frame: { presentationMs: 0, timeUs: 0, ordinal: 0, observations: [] }, pooled: 0 });
    renderer.play(); renderer.play(); expect(clock.pending.size).toBe(1);
    const p = renderer.status.timeline!.waves.find(w => w.transitions.length)!.startMs + 60;
    clock.tick(p); const pose = positions(layer); const frame = renderer.status.frame; const state = replayState(data, frame);
    const stale = [...clock.pending.values()][0]!; renderer.pause(); clock.tick(100000); stale(100000);
    expect(renderer.status).toMatchObject({ state: 'paused', pauseReason: 'user' }); expect(renderer.status.frame).toEqual(frame); expect(positions(layer)).toEqual(pose);
    expect(replayState(data, renderer.status.frame)).toEqual(state); expect(clock.pending.size).toBe(0);
    renderer.play(); clock.tick(100010); expect(renderer.status.frame!.presentationMs).toBe(p + 10); expect(clock.pending.size).toBe(1); renderer.dispose();
  });
  it('settles at the old speed before changing speed and keeps 120ms logical holds unchanged', () => {
    const { renderer, clock, data } = setup(); const source = canonicalJson(data); const waves = canonicalJson(renderer.status.timeline!.waves.map(w => [w.startMs, w.endMs, w.timeUs, w.observations.map(e => e.ordinal)]));
    renderer.play(); clock.tick(30); clock.now = 50; renderer.setSpeed(2);
    expect(renderer.status.frame!.presentationMs).toBe(50); expect(renderer.status.frame!.timeUs).toBe(1000);
    clock.tick(70); expect(renderer.status.frame!.presentationMs).toBe(90);
    clock.now = 80; renderer.setSpeed(8); expect(renderer.status.frame!.presentationMs).toBe(110);
    clock.tick(85); expect(renderer.status.frame!.presentationMs).toBe(150); expect(renderer.status.frame!.timeUs).toBe(1000);
    expect(renderer.status.timeline!.waves[0]!.endMs).toBe(120);
    expect(canonicalJson(renderer.status.timeline!.waves.map(w => [w.startMs, w.endMs, w.timeUs, w.observations.map(e => e.ordinal)]))).toBe(waves);
    expect(canonicalJson(data)).toBe(source); renderer.dispose();
  });
  it.each([0.5, 1, 2, 4, 8] as const)('maps wall deltas at %s× without changing virtual event order', speed => {
    const { renderer, clock } = setup(); renderer.setSpeed(speed); renderer.play();
    const plan = renderer.status.timeline!; let ordinal = 0; let virtual = 0;
    for (let t = 0; t < plan.durationMs / speed; t += 17) { clock.tick(t); const frame = renderer.status.frame!; expect(frame.presentationMs).toBeCloseTo(t * speed, 7); expect(frame.ordinal).toBeGreaterThanOrEqual(ordinal); expect(frame.timeUs).toBeGreaterThanOrEqual(virtual); ordinal = frame.ordinal; virtual = frame.timeUs; }
    clock.tick(plan.durationMs / speed); expect(renderer.status.state).toBe('completed'); expect(renderer.status.frame).toEqual(plan.frameAt(plan.durationMs)); expect(clock.pending.size).toBe(0); renderer.dispose();
  });
  it('rewinds and replays the same prepared data deterministically without stale markers or pool', () => {
    const { renderer, clock, layer } = setup(); const plan = renderer.status.timeline!; const data = plan.data;
    const p = plan.waves.find(w => w.transitions.length)!.startMs + 60;
    renderer.play(); clock.tick(p); const pose = positions(layer); const old = [...clock.pending.values()][0]!;
    renderer.rewind(); expect(renderer.status).toMatchObject({ state: 'ready', active: 0, pooled: 0, frame: { timeUs: 0, ordinal: 0, observations: [] } });
    expect(renderer.status.timeline).toBe(plan); expect(renderer.status.timeline!.data).toBe(data); old(999999); expect(layer.children).toEqual([]); expect(clock.pending.size).toBe(0);
    clock.now = 20000; renderer.play(); clock.tick(20000 + p); expect(positions(layer)).toEqual(pose); renderer.showResults(); renderer.play(); expect(renderer.status.state).toBe('playing'); renderer.dispose();
  });
  it('show results clears particles/callbacks and matches ordinary exact final projection', () => {
    const { renderer, clock, data, layer } = setup(); renderer.play(); clock.tick(500); const old = [...clock.pending.values()][0]!;
    renderer.showResults(); expect(renderer.status).toMatchObject({ state: 'completed', completionReason: 'show-results', active: 0, pooled: 0 });
    expect(renderer.status.frame).toEqual(renderer.status.timeline!.frameAt(renderer.status.timeline!.durationMs));
    expect(replayState(data, renderer.status.frame).aggregate).toBe(data.final); old(100000); expect(clock.pending.size).toBe(0); expect(layer.children).toEqual([]);
    renderer.showResults(); renderer.rewind(); expect(renderer.status.state).toBe('ready'); renderer.dispose();
  });
  it('throttles frame notifications by wall time at high speed', () => {
    const { data, edges, clock, layer } = setup(); let notifications = 0;
    const renderer = new SvgParticleRenderer(layer.svg, id => edges.get(id), status => { if (status.state === 'playing') notifications++; }, 128, clock.environment);
    renderer.setSpeed(8); renderer.load(data); notifications = 0;
    for (let t = 0; t <= 200; t += 16) clock.tick(t);
    expect(notifications).toBeLessThanOrEqual(2); expect(clock.pending.size).toBeLessThanOrEqual(1); renderer.dispose();
  });
  it('rejects unsupported speed without corrupting playback', () => {
    const { renderer } = setup(); expect(() => renderer.setSpeed(3 as 1)).toThrow('Unsupported'); expect(renderer.status.speed).toBe(1); renderer.dispose();
  });
});

describe('static motion and visibility policies', () => {
  it('loads exact final state without movement for OS reduced motion and allows static controls', () => {
    const { renderer, clock, data, layer } = setup(); clock.allowed = false; renderer.load(data);
    expect(renderer.status).toMatchObject({ state: 'completed', completionReason: 'reduced-motion', reducedMotion: true, pooled: 0 });
    expect(renderer.status.frame!.timeUs).toBe(data.final.timeUs); expect(clock.pending.size).toBe(0); expect(layer.children).toEqual([]);
    renderer.rewind(); expect(renderer.status.state).toBe('ready'); renderer.play(); expect(renderer.status.state).toBe('completed'); expect(clock.pending.size).toBe(0);
    clock.allowed = true; renderer.policyChanged(); expect(renderer.status.state).toBe('completed'); expect(clock.pending.size).toBe(0); renderer.play(); expect(clock.pending.size).toBe(1); renderer.dispose();
  });
  it('applies dynamic OS/user motion changes immediately and never auto-restarts', () => {
    const { renderer, clock, layer } = setup(); renderer.play(); clock.tick(500); const old = [...clock.pending.values()][0]!;
    renderer.setMotionOff(true); expect(renderer.status).toMatchObject({ state: 'completed', completionReason: 'motion-off', pooled: 0 }); old(100000); expect(layer.children).toEqual([]); expect(clock.pending.size).toBe(0);
    clock.allowed = false; renderer.setMotionOff(false); renderer.play(); expect(renderer.status.completionReason).toBe('reduced-motion');
    clock.allowed = true; renderer.policyChanged(); expect(clock.pending.size).toBe(0); renderer.play(); clock.tick(510); clock.allowed = false; renderer.policyChanged(); expect(renderer.status.pooled).toBe(0); expect(clock.pending.size).toBe(0); renderer.dispose();
  });
  it('freezes the last visible frame, preserves a visibility reason and requires manual Resume', () => {
    const { renderer, clock, layer } = setup(); renderer.play(); clock.tick(500); const pose = positions(layer); const frame = renderer.status.frame;
    clock.hidden = true; clock.now = 100000; renderer.visibilityChanged();
    expect(renderer.status).toMatchObject({ state: 'paused', pauseReason: 'visibility' }); expect(renderer.status.frame).toEqual(frame); expect(positions(layer)).toEqual(pose);
    clock.hidden = false; renderer.visibilityChanged(); clock.tick(200000); expect(clock.pending.size).toBe(0); expect(renderer.status.frame).toEqual(frame);
    renderer.play(); clock.tick(200010); expect(renderer.status.frame!.presentationMs).toBe(510); renderer.dispose();
  });
  it('keeps a user pause distinct across hidden/visible events', () => {
    const { renderer, clock } = setup(); renderer.play(); clock.tick(50); renderer.pause();
    clock.hidden = true; renderer.visibilityChanged(); clock.hidden = false; renderer.visibilityChanged(); expect(renderer.status.pauseReason).toBe('user'); expect(clock.pending.size).toBe(0); renderer.dispose();
  });
  it('blocks initial hidden autoplay and guards RAF if an event was delayed', () => {
    const { renderer, clock, data } = setup(); clock.hidden = true; renderer.load(data); expect(renderer.status).toMatchObject({ state: 'paused', pauseReason: 'visibility', pooled: 0 }); expect(clock.pending.size).toBe(0);
    clock.hidden = false; renderer.play(); clock.tick(20); const frame = renderer.status.frame;
    clock.hidden = true; clock.tick(100000); expect(renderer.status.frame).toEqual(frame); expect(renderer.status.pauseReason).toBe('visibility'); expect(clock.pending.size).toBe(0); renderer.dispose();
  });
  it('handles reentrant show-results/disposal and all methods after dispose without reviving a loop', () => {
    const { data, clock, edges, layer } = setup(); let finishOnReady = false;
    const renderer = new SvgParticleRenderer(layer.svg, id => edges.get(id), status => { if (finishOnReady && status.state === 'ready') renderer.showResults(); }, 128, clock.environment);
    renderer.load(data); renderer.showResults(); finishOnReady = true; renderer.play(); expect(renderer.status.state).toBe('completed'); expect(clock.pending.size).toBe(0);
    renderer.dispose(); renderer.load(data); renderer.play(); renderer.pause(); renderer.rewind(); renderer.showResults(); renderer.setSpeed(8); renderer.setMotionOff(true); renderer.visibilityChanged(); renderer.policyChanged();
    expect(renderer.status.state).toBe('disposed'); expect(layer.children).toEqual([]); expect(clock.pending.size).toBe(0);
  });
});
