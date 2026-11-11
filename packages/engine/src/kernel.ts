import { EventHeap, safeInteger } from './heap';
import type { OrderedEvent } from './heap';

export type KernelState = 'ready' | 'running' | 'paused' | 'completed' | 'limit-exceeded' | 'cancelled';
interface Event extends OrderedEvent { action: () => void; label: string }
export interface TraceEvent extends OrderedEvent { label: string }

/** Wall-clock-free execution. Adapters yield between batches to handle UI controls. */
export class EventKernel {
  private readonly heap = new EventHeap<Event>();
  private sequence = 0;
  private currentTimeUs = 0;
  private processed = 0;
  private currentState: KernelState = 'ready';
  private reason: string | null = null;
  constructor(readonly cutoffUs: number, readonly maxEvents: number, private readonly trace?: (event: TraceEvent) => void) {
    safeInteger(cutoffUs, 'cutoffUs'); safeInteger(maxEvents, 'maxEvents');
    if (maxEvents === 0) throw new RangeError('maxEvents must be positive.');
  }
  get nowUs(): number { return this.currentTimeUs; }
  get state(): KernelState { return this.currentState; }
  get cutoffReason(): string | null { return this.reason; }
  get processedEvents(): number { return this.processed; }
  get pendingEvents(): number { return this.heap.size; }
  get terminal(): boolean { return ['completed', 'limit-exceeded', 'cancelled'].includes(this.currentState); }
  schedule(timeUs: number, priority: OrderedEvent['priority'], action: () => void, label = ''): void {
    if (this.terminal) return;
    safeInteger(timeUs, 'timeUs');
    if (timeUs < this.currentTimeUs) throw new RangeError('Events cannot move simulation time backwards.');
    this.sequence = safeInteger(this.sequence + 1, 'sequence');
    this.heap.push({ timeUs, priority, sequence: this.sequence, action, label });
  }
  pause(): void { if (this.currentState === 'running') this.currentState = 'paused'; }
  resume(): void { if (this.currentState === 'ready' || this.currentState === 'paused') this.currentState = 'running'; }
  cancel(): void { if (!this.terminal) { this.currentState = 'cancelled'; this.reason = 'cancelled'; this.heap.clear(); } }
  finish(): void { if (!this.terminal) { this.currentState = 'completed'; this.reason = 'empty'; this.heap.clear(); } }
  limit(reason: string): void { if (!this.terminal) { this.currentState = 'limit-exceeded'; this.reason = reason; this.heap.clear(); } }
  batch(maximum = 10_000): number {
    if (!Number.isSafeInteger(maximum) || maximum < 1 || maximum > 10_000) throw new RangeError('A batch must contain 1–10000 events.');
    if (this.currentState === 'ready') this.resume();
    if (this.currentState !== 'running') return 0;
    let count = 0;
    while (count < maximum && this.currentState === 'running') {
      const next = this.heap.peek();
      if (!next || next.timeUs > this.cutoffUs) {
        this.currentState = 'completed'; this.reason = next ? 'drain' : 'empty';
        if (next) this.currentTimeUs = this.cutoffUs;
        this.heap.clear(); break;
      }
      if (this.processed === this.maxEvents) { this.limit('max-events'); break; }
      const event = this.heap.pop()!;
      this.currentTimeUs = event.timeUs; this.processed++; count++;
      this.trace?.({ timeUs: event.timeUs, priority: event.priority, sequence: event.sequence, label: event.label });
      event.action();
    }
    return count;
  }
}
