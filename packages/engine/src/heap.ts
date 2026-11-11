export interface OrderedEvent {
  timeUs: number;
  priority: 0 | 1 | 2 | 3;
  sequence: number;
}

export function safeInteger(value: number, name: string): number {
  if (!Number.isSafeInteger(value) || value < 0) throw new RangeError(`${name} must be a nonnegative safe integer.`);
  return value;
}

export const compareEvents = (a: OrderedEvent, b: OrderedEvent): number => a.timeUs - b.timeUs || a.priority - b.priority || a.sequence - b.sequence;

/** Binary min-heap. Every pop rechecks priority, including newly inserted events. */
export class EventHeap<T extends OrderedEvent> {
  private readonly items: T[] = [];
  get size(): number { return this.items.length; }
  peek(): T | undefined { return this.items[0]; }
  clear(): void { this.items.length = 0; }
  push(event: T): void {
    safeInteger(event.timeUs, 'timeUs'); safeInteger(event.sequence, 'sequence');
    if (![0, 1, 2, 3].includes(event.priority)) throw new RangeError('Invalid event priority.');
    let index = this.items.length;
    this.items.push(event);
    while (index > 0) {
      const parent = (index - 1) >>> 1;
      if (compareEvents(this.items[parent]!, event) <= 0) break;
      this.items[index] = this.items[parent]!; index = parent;
    }
    this.items[index] = event;
  }
  pop(): T | undefined {
    const first = this.items[0];
    const last = this.items.pop();
    if (!last || this.items.length === 0) return first;
    let index = 0;
    while (index * 2 + 1 < this.items.length) {
      let child = index * 2 + 1;
      if (child + 1 < this.items.length && compareEvents(this.items[child + 1]!, this.items[child]!) < 0) child++;
      if (compareEvents(last, this.items[child]!) <= 0) break;
      this.items[index] = this.items[child]!; index = child;
    }
    this.items[index] = last;
    return first;
  }
}
