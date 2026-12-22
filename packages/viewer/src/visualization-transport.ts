import { encodeVisualization, fileHash, isVisualizationData, isVisualizationManifest, VISUALIZATION_LIMITS, visualizationMatchesResult } from '@architecture-simulation/contract';
import type { SimulationResult, VisualizationData, VisualizationManifest } from '@architecture-simulation/contract';

export interface VisualizationChunk { index: number; data: Uint8Array }
export type VisualizationReceipt = { status: 'none' | 'receiving' } | { status: 'ready'; data: VisualizationData } | { status: 'unavailable'; reason: 'collector-error' | 'transport-error' | 'timeout' | 'aborted' };

/** Holds one capped package and at most two outstanding chunk IDs. Rate limiting is in the Worker adapter. */
export class VisualizationSender {
  readonly manifest: VisualizationManifest;
  private readonly bytes: Uint8Array;
  private nextIndex = 0;
  private readonly pending = new Set<number>();
  constructor(data: VisualizationData) {
    const encoded = encodeVisualization(data); this.manifest = encoded.manifest; this.bytes = new TextEncoder().encode(encoded.text);
  }
  next(): VisualizationChunk | undefined {
    if (this.pending.size >= VISUALIZATION_LIMITS.inFlightChunks || this.nextIndex >= this.manifest.chunks) return;
    const index = this.nextIndex++; this.pending.add(index);
    return { index, data: this.bytes.slice(index * VISUALIZATION_LIMITS.chunkBytes, (index + 1) * VISUALIZATION_LIMITS.chunkBytes) };
  }
  ack(index: number): void { this.pending.delete(index); }
  get complete(): boolean { return this.nextIndex === this.manifest.chunks && this.pending.size === 0; }
}

/** Allocates only after validating the header; no partial package escapes to the renderer. */
export class VisualizationReceiver {
  private readonly bytes: Uint8Array;
  private nextIndex = 0;
  constructor(private readonly manifest: VisualizationManifest, private readonly result: SimulationResult) {
    if (!isVisualizationManifest(manifest)) throw new Error('Invalid visualization manifest.');
    this.bytes = new Uint8Array(manifest.bytes);
  }
  accept(chunk: VisualizationChunk): VisualizationData | undefined {
    if (!chunk || chunk.index !== this.nextIndex || !(chunk.data instanceof Uint8Array)) throw new Error('Invalid visualization chunk.');
    const offset = chunk.index * VISUALIZATION_LIMITS.chunkBytes;
    const length = Math.min(VISUALIZATION_LIMITS.chunkBytes, this.manifest.bytes - offset);
    if (length <= 0 || chunk.data.byteLength !== length || chunk.data.byteOffset !== 0 || !(chunk.data.buffer instanceof ArrayBuffer) || chunk.data.buffer.byteLength !== length) throw new Error('Invalid visualization chunk size.');
    this.bytes.set(chunk.data, offset); this.nextIndex++;
    if (this.nextIndex !== this.manifest.chunks) return;
    if (fileHash(this.bytes) !== this.manifest.sha256) throw new Error('Visualization digest mismatch.');
    const data: unknown = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(this.bytes));
    if (!isVisualizationData(data) || data.version !== this.manifest.version || !visualizationMatchesResult(data, this.result)) throw new Error('Invalid visualization payload.');
    return data;
  }
}
