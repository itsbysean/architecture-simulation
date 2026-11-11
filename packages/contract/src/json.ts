import { utf8ToBytes } from '@noble/hashes/utils.js';
import { LIMITS } from './constants';
import { InputError, pointerToken } from './diagnostics';

const unsafeKeys = new Set(['__proto__', 'prototype', 'constructor']);

/** Decode strict UTF-8 without Node or DOM APIs. Reject malformed byte sequences. */
function decodeUtf8(bytes: Uint8Array): string {
  const chunks: string[] = [];
  let points: number[] = [];
  for (let i = 0; i < bytes.length;) {
    const first = bytes[i++]!;
    let point: number;
    let continuation: number;
    let minimum: number;
    if (first < 0x80) { point = first; continuation = 0; minimum = 0; }
    else if (first >= 0xc2 && first <= 0xdf) { point = first & 0x1f; continuation = 1; minimum = 0x80; }
    else if (first >= 0xe0 && first <= 0xef) { point = first & 0x0f; continuation = 2; minimum = 0x800; }
    else if (first >= 0xf0 && first <= 0xf4) { point = first & 0x07; continuation = 3; minimum = 0x10000; }
    else throw new InputError('utf8', '', 'Input must use valid UTF-8.');
    for (let j = 0; j < continuation; j++) {
      const byte = bytes[i++];
      if (byte === undefined || (byte & 0xc0) !== 0x80) throw new InputError('utf8', '', 'Input must use valid UTF-8.');
      point = (point << 6) | (byte & 0x3f);
    }
    if (point < minimum || point > 0x10ffff || (point >= 0xd800 && point <= 0xdfff)) {
      throw new InputError('utf8', '', 'Input must use valid UTF-8.');
    }
    points.push(point);
    if (points.length === 8_192) { chunks.push(String.fromCodePoint(...points)); points = []; }
  }
  chunks.push(String.fromCodePoint(...points));
  return chunks.join('');
}

/** Inspect before JSON.parse, which would discard duplicate object keys. */
export function parseJson(input: string | Uint8Array): unknown {
  if (input.length > LIMITS.inputBytes || (typeof input === 'string' && utf8ToBytes(input).length > LIMITS.inputBytes)) {
    throw new InputError('input-size', '', 'Input exceeds 5 MiB.');
  }
  const text = typeof input === 'string' ? input : decodeUtf8(input);
  let cursor = 0;
  const number = /-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?(?:[eE][+-]?[0-9]+)?/y;
  const fail = (path: string): never => { throw new InputError('json-syntax', path, 'Input must be valid JSON.'); };
  const space = (): void => { while (' \t\r\n'.includes(text[cursor] ?? '\0')) cursor++; };
  const string = (path: string): string => {
    const start = cursor++;
    while (cursor < text.length) {
      const char = text[cursor++];
      if (char === '\\') cursor++;
      else if (char === '"') {
        try { return JSON.parse(text.slice(start, cursor)) as string; }
        catch { fail(path); }
      }
    }
    return fail(path);
  };
  const value = (path: string, depth: number): void => {
    if (depth > LIMITS.jsonDepth) throw new InputError('json-depth', path, 'JSON nesting exceeds 64 levels.');
    space();
    const char = text[cursor];
    if (char === '{') {
      cursor++; space();
      const keys = new Set<string>();
      if (text[cursor] === '}') { cursor++; return; }
      for (;;) {
        if (text[cursor] !== '"') fail(path);
        const key = string(path);
        const childPath = `${path}/${pointerToken(key)}`;
        if (unsafeKeys.has(key)) throw new InputError('unsafe-key', childPath, 'Prototype-related keys are forbidden.');
        if (keys.has(key)) throw new InputError('duplicate-key', childPath, 'Object keys must be unique.');
        keys.add(key); space();
        if (text[cursor++] !== ':') fail(childPath);
        value(childPath, depth + 1); space();
        const delimiter = text[cursor++];
        if (delimiter === '}') return;
        if (delimiter !== ',') fail(path);
        space();
      }
    } else if (char === '[') {
      cursor++; space();
      if (text[cursor] === ']') { cursor++; return; }
      let index = 0;
      for (;;) {
        value(`${path}/${index++}`, depth + 1); space();
        const delimiter = text[cursor++];
        if (delimiter === ']') return;
        if (delimiter !== ',') fail(path);
      }
    } else if (char === '"') { string(path); }
    else if (text.startsWith('true', cursor)) cursor += 4;
    else if (text.startsWith('false', cursor)) cursor += 5;
    else if (text.startsWith('null', cursor)) cursor += 4;
    else {
      number.lastIndex = cursor;
      const match = number.exec(text);
      if (!match) fail(path);
      cursor = number.lastIndex;
    }
  };
  value('', 0); space();
  if (cursor !== text.length) fail('');
  try { return JSON.parse(text) as unknown; }
  catch { return fail(''); }
}

/** Check edited in-memory values too. AJV must never receive cycles or non-JSON values. */
export function inspectJson(input: unknown, maxBytes: number | null = LIMITS.inputBytes): void {
  const ancestors = new Set<object>();
  const visit = (value: unknown, path: string, depth: number): void => {
    if (depth > LIMITS.jsonDepth) throw new InputError('json-depth', path, 'JSON nesting exceeds 64 levels.');
    if (typeof value === 'number' && !Number.isFinite(value)) throw new InputError('finite-number', path, 'Numbers must be finite.');
    if (value === null || typeof value === 'string' || typeof value === 'boolean' || typeof value === 'number') return;
    if (typeof value !== 'object') throw new InputError('json-type', path, 'Only JSON values are allowed.');
    if (ancestors.has(value)) throw new InputError('json-cycle', path, 'JSON values must not contain object cycles.');
    const prototype: unknown = Object.getPrototypeOf(value);
    if (!Array.isArray(value) && prototype !== Object.prototype && prototype !== null) {
      throw new InputError('json-type', path, 'Only plain JSON objects are allowed.');
    }
    ancestors.add(value);
    if (Array.isArray(value) && (Object.keys(value).length !== value.length || Object.keys(value).some(key => !/^(0|[1-9][0-9]*)$/.test(key) || Number(key) >= value.length))) {
      throw new InputError('json-type', path, 'JSON arrays must be dense and have no extra properties.');
    }
    for (const key of Reflect.ownKeys(value)) {
      if (Array.isArray(value) && key === 'length') continue;
      if (typeof key !== 'string') throw new InputError('json-type', path, 'JSON properties must have string keys.');
      const childPath = `${path}/${pointerToken(key)}`;
      if (unsafeKeys.has(key)) throw new InputError('unsafe-key', childPath, 'Prototype-related keys are forbidden.');
      const descriptor = Object.getOwnPropertyDescriptor(value, key)!;
      if (!('value' in descriptor) || !descriptor.enumerable) throw new InputError('json-type', childPath, 'JSON properties must be enumerable data properties.');
      visit(descriptor.value, childPath, depth + 1);
    }
    ancestors.delete(value);
  };
  visit(input, '', 0);
  if (maxBytes !== null) {
    const serialized = JSON.stringify(input);
    if (serialized.length > maxBytes || utf8ToBytes(serialized).length > maxBytes) throw new InputError('input-size', '', 'Input exceeds the byte limit.');
  }
}
