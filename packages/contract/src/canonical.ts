import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex, utf8ToBytes } from '@noble/hashes/utils.js';
import type { Architecture } from './generated/architecture';
import { inspectJson } from './json';

export const asciiCompare = (left: string, right: string): number => left < right ? -1 : left > right ? 1 : 0;

/** JSON key order is explicit, including keys that look like array indices. */
export function canonicalJson(value: unknown): string {
  // Architecture input limits belong to its parser/validator, not result serialization.
  inspectJson(value, null);
  const encode = (item: unknown): string => {
    if (Array.isArray(item)) return `[${item.map(encode).join(',')}]`;
    if (item !== null && typeof item === 'object') {
      const object = item as Record<string, unknown>;
      return `{${Object.keys(object).sort(asciiCompare).map(key => `${JSON.stringify(key)}:${encode(object[key])}`).join(',')}}`;
    }
    return JSON.stringify(item);
  };
  return `${encode(value)}\n`;
}

/** Do not reorder the source document: claim pointers refer to its original arrays. */
export function calculationModel(model: Architecture): unknown {
  const sorted = <T extends { id: string }>(items: T[]): T[] => [...items].sort((a, b) => asciiCompare(a.id, b.id));
  return {
    engine: model.engine,
    simulation: model.simulation,
    components: sorted(model.components),
    flows: sorted(model.flows),
    subscriptions: sorted(model.subscriptions),
    workloads: sorted(model.workloads),
    // Absent in 1.0.0 models. Adding an empty key would change every approved hash.
    ...(model.schedules && { schedules: sorted(model.schedules) })
  };
}

export const hashBytes = (bytes: Uint8Array): string => bytesToHex(sha256(bytes));
export const modelHash = (model: Architecture): string => hashBytes(utf8ToBytes(canonicalJson(calculationModel(model))));
/** Hash the exact architecture.json bytes separately from the calculation model. */
export const fileHash = (input: string | Uint8Array): string => hashBytes(typeof input === 'string' ? utf8ToBytes(input) : input);
