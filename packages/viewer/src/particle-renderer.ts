import type { VisualizationData } from '@architecture-simulation/contract';
import { VISUALIZATION_LIMITS } from '@architecture-simulation/contract';
import { svg } from './dom';
import { FlowTimeline } from './flow-timeline';
import type { FlowEdge, FlowFrame, FlowTransition } from './flow-timeline';

export type ParticleState = 'empty' | 'ready' | 'playing' | 'paused' | 'stopped' | 'completed' | 'disposed';
export const PLAYBACK_SPEEDS = [0.5, 1, 2, 4, 8] as const;
export type PlaybackSpeed = typeof PLAYBACK_SPEEDS[number];
export type PauseReason = 'user' | 'visibility';
export type CompletionReason = 'timeline' | 'show-results' | 'reduced-motion' | 'motion-off';
export interface ParticleStatus { state: ParticleState; frame: FlowFrame | undefined; timeline: FlowTimeline | undefined; active: number; pooled: number; geometryFaults: number; reducedMotion: boolean; motionOff: boolean; hidden: boolean; speed: PlaybackSpeed; pauseReason: PauseReason | null; completionReason: CompletionReason | null; pendingFrame: boolean }
export interface ParticleEnvironment { request: (callback: FrameRequestCallback) => number; cancel: (id: number) => void; create: () => SVGPathElement; motionAllowed: () => boolean; now: () => number; hidden: () => boolean }
const defaultEnvironment = (): ParticleEnvironment => {
  const preference = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : undefined;
  return { request: callback => requestAnimationFrame(callback), cancel: id => cancelAnimationFrame(id), create: () => svg('path', { class: 'flow-particle', 'aria-hidden': 'true', display: 'none' }), motionAllowed: () => !preference?.matches, now: () => performance.now(), hidden: () => document.visibilityState === 'hidden' };
};
const arrow = 'M8 0L-6 -6L-3 0L-6 6Z';

/** Owns one RAF loop and one capped, reusable SVG overlay. It never executes the engine. */
export class SvgParticleRenderer {
  private timeline: FlowTimeline | undefined;
  private currentFrame: FlowFrame | undefined;
  private currentState: ParticleState = 'empty';
  private readonly pool: { node: SVGPathElement; ordinal: number | undefined }[] = [];
  private frameId: number | undefined;
  private generation = 0;
  private elapsedMs = 0;
  private lastTimestamp: number | undefined;
  private lastNotification = -Infinity;
  private active = 0;
  private reduced = false;
  private motionOff = false;
  private speed: PlaybackSpeed = 1;
  private pauseReason: PauseReason | null = null;
  private completionReason: CompletionReason | null = null;
  private readonly badRoots = new Set<string>();
  private readonly environment: ParticleEnvironment;
  constructor(private readonly layer: SVGGElement, private readonly resolve: (id: string) => FlowEdge | undefined, private readonly changed?: (status: ParticleStatus) => void, private readonly maximum: number = VISUALIZATION_LIMITS.maxParticles, environment?: ParticleEnvironment) {
    this.environment = environment ?? defaultEnvironment();
  }
  get status(): ParticleStatus { return { state: this.currentState, frame: this.currentFrame, timeline: this.timeline, active: this.active, pooled: this.pool.length, geometryFaults: this.badRoots.size, reducedMotion: this.reduced, motionOff: this.motionOff, hidden: this.environment.hidden(), speed: this.speed, pauseReason: this.pauseReason, completionReason: this.completionReason, pendingFrame: this.frameId !== undefined }; }
  private notify(): void { try { this.changed?.(this.status); } catch { /* Display observers cannot own or break the RAF lifecycle. */ } }
  private cancelFrame(): void { this.generation++; if (this.frameId !== undefined) this.environment.cancel(this.frameId); this.frameId = undefined; this.lastTimestamp = undefined; }
  private hide(): void { this.active = 0; for (const item of this.pool) { item.node.setAttribute('display', 'none'); item.ordinal = undefined; } }
  private clearPool(): void { this.layer.replaceChildren(); this.pool.length = 0; this.active = 0; }
  reset(): void {
    if (this.currentState === 'disposed') return;
    this.cancelFrame(); this.clearPool(); this.timeline = undefined; this.currentFrame = undefined;
    this.elapsedMs = 0; this.reduced = !this.environment.motionAllowed(); this.pauseReason = null; this.completionReason = null; this.badRoots.clear(); this.currentState = 'empty'; this.lastNotification = -Infinity; this.notify();
  }
  load(data: VisualizationData, autoplay = true): void {
    if (this.currentState === 'disposed') return;
    const generation = this.generation + 1;
    this.reset(); if (this.generation !== generation || this.status.state === 'disposed') return;
    this.timeline = new FlowTimeline(data, this.resolve, this.maximum, true); this.initialFrame();
    this.currentState = this.currentFrame!.completed ? 'completed' : 'ready';
    if (this.currentState === 'completed') this.completionReason = 'timeline';
    if (this.motionOff || this.reduced) { this.finish(this.motionOff ? 'motion-off' : 'reduced-motion'); return; }
    this.notify();
    if (generation === this.generation && autoplay && this.currentState === 'ready') this.play();
  }
  play(): void {
    if (!this.timeline || this.currentState === 'disposed' || this.currentState === 'playing') return;
    this.reduced = !this.environment.motionAllowed();
    if (this.motionOff || this.reduced) { this.finish(this.motionOff ? 'motion-off' : 'reduced-motion'); return; }
    const plan = this.timeline;
    if (this.currentState === 'completed' || this.currentState === 'stopped') {
      const generation = this.generation + 1; this.rewind(); if (this.generation !== generation) return;
    }
    if (this.timeline !== plan || this.currentFrame?.completed || this.status.state === 'disposed' || this.status.state === 'playing') return;
    if (this.environment.hidden()) { this.currentState = 'paused'; this.pauseReason = 'visibility'; this.notify(); return; }
    this.currentState = 'playing'; this.pauseReason = null; this.completionReason = null; this.lastTimestamp = this.environment.now(); this.currentFrame = this.timeline.frameAt(this.elapsedMs); this.paint(this.currentFrame); this.notify(); this.schedule();
  }
  pause(reason: PauseReason = 'user'): void {
    if (!this.timeline || !['playing', 'ready', 'paused'].includes(this.currentState)) return;
    const playing = this.currentState === 'playing';
    if (playing && reason === 'user' && !this.environment.hidden()) this.advance(this.environment.now());
    if (playing && this.status.state !== 'playing') return;
    this.cancelFrame(); this.currentState = 'paused'; this.pauseReason = reason; this.notify();
  }
  private initialFrame(): void { const frame = this.timeline!.frameAt(0); this.currentFrame = frame.completed ? frame : { ...frame, timeUs: 0, ordinal: 0, observations: [], active: [] }; }
  rewind(): void {
    if (!this.timeline || this.currentState === 'disposed') return;
    this.cancelFrame(); this.clearPool(); this.elapsedMs = 0; this.lastNotification = -Infinity; this.badRoots.clear(); this.pauseReason = null; this.completionReason = null;
    this.initialFrame(); this.currentState = this.currentFrame!.completed ? 'completed' : 'ready'; if (this.currentState === 'completed') this.completionReason = 'timeline'; this.notify();
  }
  showResults(): void { if (this.timeline && this.currentState !== 'disposed') this.finish('show-results'); }
  private finish(reason: CompletionReason, clear = true): void {
    this.cancelFrame(); if (clear) this.clearPool(); else this.hide();
    this.elapsedMs = this.timeline!.durationMs; this.currentFrame = this.timeline!.frameAt(this.elapsedMs); this.currentState = 'completed'; this.pauseReason = null; this.completionReason = reason; this.notify();
  }
  setSpeed(speed: PlaybackSpeed): void {
    if (this.currentState === 'disposed') return;
    if (!(PLAYBACK_SPEEDS as readonly number[]).includes(speed)) throw new RangeError('Unsupported playback speed.');
    if (this.currentState === 'playing') {
      if (this.environment.hidden()) this.visibilityChanged(); else this.advance(this.environment.now());
    }
    if (this.status.state !== 'disposed') { this.speed = speed; this.notify(); }
  }
  setMotionOff(off: boolean): void { if (this.currentState !== 'disposed') { this.motionOff = off; this.policyChanged(); } }
  policyChanged(): void {
    if (this.currentState === 'disposed') return;
    this.reduced = !this.environment.motionAllowed();
    if (this.timeline && (this.motionOff || this.reduced)) this.finish(this.motionOff ? 'motion-off' : 'reduced-motion'); else this.notify();
  }
  visibilityChanged(): void {
    if (this.currentState === 'disposed') return;
    if (this.environment.hidden() && this.currentState === 'playing') this.pause('visibility'); else this.notify();
  }
  stop(): void {
    if (this.currentState === 'disposed') return;
    this.cancelFrame(); this.hide(); this.elapsedMs = 0; this.currentFrame = undefined; this.pauseReason = null; this.completionReason = null; this.currentState = this.timeline ? 'stopped' : 'empty'; this.notify();
  }
  dispose(): void {
    if (this.currentState === 'disposed') return;
    this.cancelFrame(); this.currentState = 'disposed'; this.timeline = undefined; this.currentFrame = undefined; this.badRoots.clear(); this.active = 0;
    this.elapsedMs = 0; this.pauseReason = null; this.completionReason = null;
    this.clearPool(); this.layer.remove(); this.notify();
  }
  private advance(timestamp: number): void {
    if (!Number.isFinite(timestamp)) { this.stop(); return; }
    if (this.lastTimestamp !== undefined) this.elapsedMs = Math.min(this.timeline!.durationMs, this.elapsedMs + Math.max(0, timestamp - this.lastTimestamp) * this.speed);
    this.lastTimestamp = Math.max(timestamp, this.lastTimestamp ?? timestamp);
    this.currentFrame = this.timeline!.frameAt(this.elapsedMs); this.paint(this.currentFrame);
    if (this.currentFrame.completed) this.finish('timeline', false);
  }
  private schedule(): void {
    if (this.currentState !== 'playing' || this.frameId !== undefined) return;
    const generation = this.generation;
    this.frameId = this.environment.request(timestamp => {
      if (generation !== this.generation || this.currentState !== 'playing') return;
      this.frameId = undefined;
      if (this.layer.isConnected === false) { this.reset(); return; }
      if (!this.environment.motionAllowed() || this.motionOff) { this.policyChanged(); return; }
      if (this.environment.hidden()) { this.visibilityChanged(); return; }
      this.advance(timestamp);
      if (generation !== this.generation) return;
      if (this.currentState === 'playing' && timestamp - this.lastNotification >= 100) { this.lastNotification = timestamp; this.notify(); }
      if (generation === this.generation) this.schedule();
    });
  }
  private bind(node: SVGPathElement, transition: FlowTransition): void {
    const response = transition.direction === -1;
    node.setAttribute('d', transition.outcome === 'failure' ? 'M-3.5,-3.5L3.5,3.5M-3.5,3.5L3.5,-3.5' : transition.kind === 'delivery' ? 'M0,-6L7,0L0,6L-7,0Z' : arrow);
    node.setAttribute('class', `flow-particle flow-${transition.kind}${response ? ' flow-return' : ''}${transition.outcome === 'failure' ? ' flow-failure' : ''}`);
    node.setAttribute('data-edge-id', transition.edge.id); node.setAttribute('data-root-id', transition.event.rootId);
    node.setAttribute('data-event-ordinal', String(transition.event.ordinal)); node.setAttribute('data-virtual-us', String(transition.event.timeUs)); node.setAttribute('data-direction', String(transition.direction));
  }
  refreshGeometry(): void {
    if (this.currentFrame && this.active) this.paint(this.currentFrame);
  }
  private paint(frame: FlowFrame): void {
    this.active = 0;
    for (const item of frame.active) {
      if (this.active >= Math.min(this.maximum, VISUALIZATION_LIMITS.maxParticles) || this.badRoots.has(item.transition.event.rootId)) continue;
      try {
        const { edge, direction, kind, outcome } = item.transition;
        const progress = direction === 1 ? item.progress : 1 - item.progress;
        const point = edge.pointAt(progress);
        let rotation = '';
        if (kind !== 'delivery' && outcome !== 'failure') {
          // Sample the route itself so the arrow follows bends even after a seek.
          const step = progress < 0.5 ? 0.001 : -0.001;
          const nearby = edge.pointAt(progress + step);
          const sign = Math.sign(step) * direction;
          const angle = Math.atan2((nearby.y - point.y) * sign, (nearby.x - point.x) * sign);
          if (!Number.isFinite(angle)) throw new Error('Invalid particle direction.');
          rotation = ` rotate(${(angle * 180 / Math.PI).toFixed(2)})`;
        }
        if (!Number.isFinite(point.x) || !Number.isFinite(point.y)) throw new Error('Invalid particle geometry.');
        let sprite = this.pool[this.active];
        if (!sprite) { sprite = { node: this.environment.create(), ordinal: undefined }; this.pool.push(sprite); this.layer.append(sprite.node); }
        if (sprite.ordinal !== item.transition.event.ordinal) { this.bind(sprite.node, item.transition); sprite.ordinal = item.transition.event.ordinal; }
        sprite.node.setAttribute('transform', `translate(${point.x.toFixed(3)},${point.y.toFixed(3)})${rotation}`); sprite.node.removeAttribute('display'); this.active++;
      } catch { this.badRoots.add(item.transition.event.rootId); }
    }
    for (let index = this.active; index < this.pool.length; index++) { this.pool[index]!.node.setAttribute('display', 'none'); this.pool[index]!.ordinal = undefined; }
  }
}
