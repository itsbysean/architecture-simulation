import type { VisualizationData } from '@psim/contract';
import { VISUALIZATION_LIMITS } from '@psim/contract';
import { svg } from './dom';
import { FlowTimeline } from './flow-timeline';
import type { FlowEdge, FlowFrame, FlowTransition } from './flow-timeline';

export type ParticleState = 'empty' | 'ready' | 'playing' | 'paused' | 'stopped' | 'completed' | 'disposed';
export interface ParticleStatus { state: ParticleState; frame: FlowFrame | undefined; timeline: FlowTimeline | undefined; active: number; pooled: number; geometryFaults: number; reducedMotion: boolean }
export interface ParticleEnvironment { request: (callback: FrameRequestCallback) => number; cancel: (id: number) => void; create: () => SVGPathElement; motionAllowed: () => boolean }
const defaultEnvironment = (): ParticleEnvironment => {
  const preference = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : undefined;
  return { request: callback => requestAnimationFrame(callback), cancel: id => cancelAnimationFrame(id), create: () => svg('path', { class: 'flow-particle', 'aria-hidden': 'true', display: 'none' }), motionAllowed: () => !preference?.matches };
};
const circle = 'M-3.5,0a3.5,3.5 0 1,0 7,0a3.5,3.5 0 1,0 -7,0';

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
  private readonly badRoots = new Set<string>();
  private readonly environment: ParticleEnvironment;
  constructor(private readonly layer: SVGGElement, private readonly resolve: (id: string) => FlowEdge | undefined, private readonly changed?: (status: ParticleStatus) => void, private readonly maximum: number = VISUALIZATION_LIMITS.maxParticles, environment?: ParticleEnvironment) {
    this.environment = environment ?? defaultEnvironment();
  }
  get status(): ParticleStatus { return { state: this.currentState, frame: this.currentFrame, timeline: this.timeline, active: this.active, pooled: this.pool.length, geometryFaults: this.badRoots.size, reducedMotion: this.reduced }; }
  private notify(): void { try { this.changed?.(this.status); } catch { /* Display observers cannot own or break the RAF lifecycle. */ } }
  private cancelFrame(): void { this.generation++; if (this.frameId !== undefined) this.environment.cancel(this.frameId); this.frameId = undefined; this.lastTimestamp = undefined; }
  private hide(): void { this.active = 0; for (const item of this.pool) { item.node.setAttribute('display', 'none'); item.ordinal = undefined; } }
  reset(): void {
    if (this.currentState === 'disposed') return;
    this.cancelFrame(); this.layer.replaceChildren(); this.pool.length = 0; this.timeline = undefined; this.currentFrame = undefined;
    this.elapsedMs = 0; this.reduced = false; this.badRoots.clear(); this.currentState = 'empty'; this.active = 0; this.lastNotification = -Infinity; this.notify();
  }
  load(data: VisualizationData, autoplay = true): void {
    if (this.currentState === 'disposed') return;
    this.reset(); if (this.status.state === 'disposed') return;
    const generation = this.generation;
    this.timeline = new FlowTimeline(data, this.resolve, this.maximum, true); this.currentFrame = this.timeline.frameAt(0); this.currentState = this.currentFrame.completed ? 'completed' : 'ready'; this.notify();
    if (generation === this.generation && autoplay && this.currentState === 'ready') this.play();
  }
  play(): void {
    if (!this.timeline || this.currentState === 'disposed' || this.currentState === 'playing') return;
    if (!this.environment.motionAllowed()) { this.reduced = true; this.hide(); this.currentState = 'paused'; this.notify(); return; }
    if (this.currentState === 'completed' || this.currentState === 'stopped') { this.elapsedMs = 0; this.lastNotification = -Infinity; this.currentFrame = this.timeline.frameAt(0); }
    this.reduced = false; this.currentState = 'playing'; this.lastTimestamp = undefined; this.notify(); this.schedule();
  }
  pause(): void {
    if (this.currentState !== 'playing') return;
    this.cancelFrame(); this.currentState = 'paused'; this.notify();
  }
  stop(): void {
    if (this.currentState === 'disposed') return;
    this.cancelFrame(); this.hide(); this.elapsedMs = 0; this.currentFrame = undefined; this.currentState = this.timeline ? 'stopped' : 'empty'; this.notify();
  }
  dispose(): void {
    if (this.currentState === 'disposed') return;
    this.cancelFrame(); this.currentState = 'disposed'; this.timeline = undefined; this.currentFrame = undefined; this.badRoots.clear(); this.active = 0;
    this.layer.replaceChildren(); this.pool.length = 0; this.layer.remove(); this.notify();
  }
  private schedule(): void {
    if (this.currentState !== 'playing' || this.frameId !== undefined) return;
    const generation = this.generation;
    this.frameId = this.environment.request(timestamp => {
      if (generation !== this.generation || this.currentState !== 'playing') return;
      this.frameId = undefined;
      if (this.layer.isConnected === false) { this.reset(); return; }
      if (!this.environment.motionAllowed()) { this.reduced = true; this.pause(); this.hide(); this.notify(); return; }
      if (!Number.isFinite(timestamp)) { this.stop(); return; }
      if (this.lastTimestamp !== undefined) this.elapsedMs += Math.max(0, timestamp - this.lastTimestamp);
      this.lastTimestamp = Math.max(timestamp, this.lastTimestamp ?? timestamp);
      this.currentFrame = this.timeline!.frameAt(this.elapsedMs); this.paint(this.currentFrame);
      if (this.currentFrame.completed) { this.currentState = 'completed'; this.notify(); }
      else if (this.elapsedMs - this.lastNotification >= 100) { this.lastNotification = this.elapsedMs; this.notify(); }
      if (generation === this.generation) this.schedule();
    });
  }
  private bind(node: SVGPathElement, transition: FlowTransition): void {
    const response = transition.direction === -1;
    node.setAttribute('d', transition.outcome === 'failure' ? 'M-3.5,-3.5L3.5,3.5M-3.5,3.5L3.5,-3.5' : transition.kind === 'delivery' ? 'M0,-4.5L4.5,0L0,4.5L-4.5,0Z' : circle);
    node.setAttribute('class', `flow-particle flow-${transition.kind}${response ? ' flow-return' : ''}${transition.outcome === 'failure' ? ' flow-failure' : ''}`);
    node.setAttribute('data-edge-id', transition.edge.id); node.setAttribute('data-root-id', transition.event.rootId);
    node.setAttribute('data-event-ordinal', String(transition.event.ordinal)); node.setAttribute('data-virtual-us', String(transition.event.timeUs)); node.setAttribute('data-direction', String(transition.direction));
  }
  private paint(frame: FlowFrame): void {
    this.active = 0;
    for (const item of frame.active) {
      if (this.active >= Math.min(this.maximum, VISUALIZATION_LIMITS.maxParticles) || this.badRoots.has(item.transition.event.rootId)) continue;
      try {
        const point = item.transition.edge.pointAt(item.transition.direction === 1 ? item.progress : 1 - item.progress);
        if (!Number.isFinite(point.x) || !Number.isFinite(point.y)) throw new Error('Invalid particle geometry.');
        let sprite = this.pool[this.active];
        if (!sprite) { sprite = { node: this.environment.create(), ordinal: undefined }; this.pool.push(sprite); this.layer.append(sprite.node); }
        if (sprite.ordinal !== item.transition.event.ordinal) { this.bind(sprite.node, item.transition); sprite.ordinal = item.transition.event.ordinal; }
        sprite.node.setAttribute('transform', `translate(${point.x.toFixed(3)},${point.y.toFixed(3)})`); sprite.node.removeAttribute('display'); this.active++;
      } catch { this.badRoots.add(item.transition.event.rootId); }
    }
    for (let index = this.active; index < this.pool.length; index++) { this.pool[index]!.node.setAttribute('display', 'none'); this.pool[index]!.ordinal = undefined; }
  }
}
