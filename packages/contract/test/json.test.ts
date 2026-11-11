import { describe, expect, it } from 'vitest';
import { LIMITS, parseArchitecture, validateArchitecture } from '../src/index';
import { parseJson } from '../src/json';
import { fixture } from './models';

const code = (input: string | Uint8Array): string | undefined => parseArchitecture(input).diagnostics[0]?.code;

describe('strict JSON boundary', () => {
  it.each([
    ['{"a":1,"a":2}', '/a'],
    ['{"outer":[{"a":1,"\\u0061":2}]}', '/outer/0/a'],
    ['{"a/b":{"~":1,"~":2}}', '/a~1b/~0']
  ])('rejects duplicate keys before they are lost: %s', (input, path) => {
    expect(parseArchitecture(input)).toMatchObject({ ok: false, diagnostics: [{ code: 'duplicate-key', path }] });
  });
  it.each(['__proto__', 'constructor', 'prototype'])('rejects %s keys', key => {
    expect(code(`{"${key}":{}}`)).toBe('unsafe-key');
  });
  it.each(['', ' ', '[1,]', '{"a":1,}', '{"a" 1}', '01', '1e', '+1', 'true false', '"\\x20"', '"\n"', '\uFEFF{}'])('rejects invalid JSON: %j', input => {
    expect(code(input)).toBe('json-syntax');
  });
  it('accepts JSON escapes, scalar values, whitespace, and nested keys in different objects', () => {
    const values: unknown[] = [null, true, false, -0.5, 1e20, 'a"\\\n\t😀', { a: [{ x: 1 }, { x: 2 }] }];
    for (const value of values) expect(parseJson(` \r\n${JSON.stringify(value)}\t`)).toEqual(value);
  });
  it('checks bytes rather than UTF-16 length', () => {
    expect(code(' '.repeat(LIMITS.inputBytes + 1))).toBe('input-size');
    expect(code(`"${'😀'.repeat(LIMITS.inputBytes / 4)}"`)).toBe('input-size');
  });
  it('bounds nesting before JSON.parse', () => {
    expect(code('['.repeat(66) + '0' + ']'.repeat(66))).toBe('json-depth');
  });
  it.each([
    [0xc0, 0x80], [0xed, 0xa0, 0x80], [0xe0, 0x80, 0x80],
    [0xf4, 0x90, 0x80, 0x80], [0xf0, 0x9f], [0x80], [0xff], [0xc2, 0x20]
  ])('rejects malformed UTF-8: %j', (...bytes) => {
    expect(code(new Uint8Array(bytes))).toBe('utf8');
  });
  it('decodes UTF-8 with supplementary characters', () => {
    const model = fixture(); model.title = '모델 😀';
    const bytes = new TextEncoder().encode(JSON.stringify(model));
    const result = parseArchitecture(bytes);
    expect(result.ok && result.model.title).toBe('모델 😀');
  });
  it('rejects Infinity from an overflowing JSON number', () => {
    expect(code('{"number":1e999}')).toBe('finite-number');
  });
  it('rejects object cycles, nonfinite values, and non-JSON objects before schema validation', () => {
    const cyclic: Record<string, unknown> = {}; cyclic['self'] = cyclic;
    expect(validateArchitecture(cyclic).diagnostics[0]?.code).toBe('json-cycle');
    expect(validateArchitecture({ a: NaN }).diagnostics[0]?.code).toBe('finite-number');
    expect(validateArchitecture({ a: undefined }).diagnostics[0]?.code).toBe('json-type');
    expect(validateArchitecture(new Date()).diagnostics[0]?.code).toBe('json-type');
  });
  it('does not run getters on in-memory inputs', () => {
    let called = false;
    const value = Object.defineProperty({}, 'label', { enumerable: true, get() { called = true; return 'bad'; } });
    expect(validateArchitecture(value).diagnostics[0]?.code).toBe('json-type');
    expect(called).toBe(false);
  });
  it('rejects sparse arrays, symbols, and hidden serialization hooks', () => {
    expect(validateArchitecture(Array(2)).diagnostics[0]?.code).toBe('json-type');
    expect(validateArchitecture(Object.assign(Array(1), { extra: true })).diagnostics[0]?.code).toBe('json-type');
    expect(validateArchitecture({ [Symbol('hidden')]: 1 }).diagnostics[0]?.code).toBe('json-type');
    let called = false;
    const value = Object.defineProperty({}, 'toJSON', { value() { called = true; return {}; } });
    expect(validateArchitecture(value).diagnostics[0]?.code).toBe('json-type');
    expect(called).toBe(false);
  });
});
