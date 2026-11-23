import { parseArchitecture } from '@architecture-simulation/contract';
import workerSource from 'virtual:architecture-simulation-worker';
import { startViewer } from './app';

const root = document.getElementById('app')!;
try {
  const payload = document.getElementById('architecture-simulation-model')!;
  const bytes = Uint8Array.from(atob(payload.textContent ?? ''), character => character.charCodeAt(0));
  const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  const parsed = parseArchitecture(text);
  if (!parsed.ok) throw new Error('Invalid embedded model.');
  const viewer = startViewer(root, parsed.model, workerSource, { text, fileHash: payload.dataset['fileHash']!, modelHash: payload.dataset['modelHash']! });
  window.addEventListener('pagehide', () => viewer.dispose(), { once: true });
} catch {
  root.textContent = 'Cannot open this simulator. The embedded model or integrity data is invalid.';
  root.setAttribute('role', 'alert');
}
