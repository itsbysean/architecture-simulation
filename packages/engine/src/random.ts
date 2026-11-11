/** FNV-1a 32-bit over UTF-8, with replacement of unpaired UTF-16 surrogates. */
export function fnv1a(value: string): number {
  let hash = 0x811c9dc5;
  const byte = (code: number): void => { hash = Math.imul(hash ^ code, 0x01000193) >>> 0; };
  for (const char of value) {
    let point = char.codePointAt(0)!;
    if (point >= 0xd800 && point <= 0xdfff) point = 0xfffd;
    if (point < 0x80) byte(point);
    else if (point < 0x800) { byte(0xc0 | (point >>> 6)); byte(0x80 | (point & 63)); }
    else if (point < 0x10000) { byte(0xe0 | (point >>> 12)); byte(0x80 | ((point >>> 6) & 63)); byte(0x80 | (point & 63)); }
    else { byte(0xf0 | (point >>> 18)); byte(0x80 | ((point >>> 12) & 63)); byte(0x80 | ((point >>> 6) & 63)); byte(0x80 | (point & 63)); }
  }
  return hash;
}

const rotate = (value: number, shift: number): number => (value << shift) | (value >>> (32 - shift));

export class RandomStream {
  private readonly state: [number, number, number, number];
  constructor(seed: number) {
    let value = seed >>> 0;
    const split = (): number => {
      value = (value + 0x9e3779b9) >>> 0;
      let mixed = value;
      mixed = Math.imul(mixed ^ (mixed >>> 16), 0x21f0aaad);
      mixed = Math.imul(mixed ^ (mixed >>> 15), 0x735a2d97);
      return (mixed ^ (mixed >>> 15)) >>> 0;
    };
    this.state = [split(), split(), split(), split()];
    if (this.state.every(word => word === 0)) this.state[3] = 1;
  }
  nextUint32(): number {
    const state = this.state;
    const result = Math.imul(rotate(Math.imul(state[1], 5), 7), 9) >>> 0;
    const temporary = state[1] << 9;
    state[2] ^= state[0]; state[3] ^= state[1]; state[1] ^= state[2]; state[0] ^= state[3];
    state[2] ^= temporary; state[3] = rotate(state[3], 11);
    return result;
  }
  uniform(): number { return (this.nextUint32() + 0.5) / 4294967296; }
}

export class RandomStreams {
  private readonly streams = new Map<string, RandomStream>();
  constructor(private readonly seed: number) {}
  get(componentId: string, flowId: string, stepId: string, purpose: string): RandomStream {
    const key = `${componentId}/${flowId}/${stepId}/${purpose}`;
    let stream = this.streams.get(key);
    if (!stream) { stream = new RandomStream((this.seed ^ fnv1a(key)) >>> 0); this.streams.set(key, stream); }
    return stream;
  }
}
