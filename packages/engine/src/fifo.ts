/** FIFO with released references and amortized O(1) operations. */
export class Fifo<T> {
  private items: (T | undefined)[] = [];
  private head = 0;
  get length(): number { return this.items.length - this.head; }
  peek(): T | undefined { return this.items[this.head]; }
  push(item: T): void { this.items.push(item); }
  shift(): T | undefined {
    if (this.head === this.items.length) return undefined;
    const item = this.items[this.head]; this.items[this.head++] = undefined;
    if (this.head === this.items.length) { this.items.length = 0; this.head = 0; }
    else if (this.head > 4096 && this.head * 2 > this.items.length) { this.items = this.items.slice(this.head); this.head = 0; }
    return item;
  }
  clear(): void { this.items.length = 0; this.head = 0; }
}
