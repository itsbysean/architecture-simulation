import type { Architecture, Diagnostic, SimulationResult, SimulationSnapshot } from '@psim/contract';

export const PROTOCOL_VERSION = '1.0.0' as const;
interface Envelope { protocolVersion: typeof PROTOCOL_VERSION; runId: string; sequence: number }
export type WorkerCommand = Envelope & (
  | { type: 'INIT'; model: Architecture }
  | { type: 'RUN' | 'PAUSE' | 'RESUME' | 'CANCEL' }
  | { type: 'RESET'; nextRunId: string }
);
export type WorkerResponse = Envelope & (
  | { type: 'READY'; modelHash: string }
  | { type: 'PROGRESS'; fraction: number }
  | { type: 'SNAPSHOT' | 'PAUSED'; snapshot: SimulationSnapshot }
  | { type: 'COMPLETED' | 'CANCELLED'; result: SimulationResult }
  | { type: 'ERROR'; diagnostics: Diagnostic[] }
);
export type ViewerState = 'loading' | 'ready' | 'running' | 'pausing' | 'paused' | 'stopping' | 'completed' | 'cancelled' | 'limit-exceeded' | 'error';

export function isEnvelope(value: unknown): value is Envelope & { type: string } {
  if (!value || typeof value !== 'object') return false;
  const message = value as Record<string, unknown>;
  return message['protocolVersion'] === PROTOCOL_VERSION && typeof message['runId'] === 'string' && /^[a-z0-9_-]{1,64}$/.test(message['runId']) && Number.isSafeInteger(message['sequence']) && Number(message['sequence']) > 0 && typeof message['type'] === 'string';
}
