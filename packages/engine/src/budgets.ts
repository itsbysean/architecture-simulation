import { safeInteger } from './heap';

/** Live-state limits. Failed reservations do not admit or partially allocate state. */
export class StateBudgets {
  private roots = 0;
  private messages = 0;
  constructor(private readonly limits: { maxActiveRoots: number; maxMessages: number }, private readonly exceeded: (reason: 'max-active-roots' | 'max-messages') => void) {}
  get activeRoots(): number { return this.roots; }
  get activeMessages(): number { return this.messages; }
  reserve(kind: 'roots' | 'messages', count = 1): boolean {
    safeInteger(count, 'state reservation');
    const next = safeInteger(this[kind] + count, 'live state count');
    const limit = kind === 'roots' ? this.limits.maxActiveRoots : this.limits.maxMessages;
    if (next > limit) { this.exceeded(kind === 'roots' ? 'max-active-roots' : 'max-messages'); return false; }
    this[kind] = next; return true;
  }
  release(kind: 'roots' | 'messages', count = 1): void {
    safeInteger(count, 'state release');
    if (count > this[kind]) throw new RangeError('Cannot release unallocated state.');
    this[kind] -= count;
  }
}
