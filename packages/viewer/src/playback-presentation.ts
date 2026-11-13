import type { ViewerState } from './protocol';
import type { ParticleState } from './particle-renderer';
/** A label/action projection, not a second lifecycle or disabled-state policy. */
export function playbackAction(state: ViewerState, receiving: boolean, intent: string, replay?: ParticleState): { action: 'play' | 'pause' | 'resume'; label: string } {
  if (state === 'pausing') return { action: 'pause', label: 'Pausing calculation…' };
  if (state === 'running') return { action: 'pause', label: 'Pause calculation' };
  if (state === 'paused') return { action: 'resume', label: 'Resume calculation' };
  if (receiving) return intent === 'pause' ? { action: 'resume', label: 'Resume pending replay' } : { action: 'pause', label: 'Pause pending replay' };
  if (replay === 'playing') return { action: 'pause', label: 'Pause playback' };
  if (replay === 'paused') return { action: 'resume', label: 'Resume playback' };
  return { action: 'play', label: replay === 'completed' || replay === 'stopped' ? 'Replay' : 'Play' };
}
