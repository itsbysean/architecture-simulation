import model from 'virtual:architecture-simulation-model';
import workerSource from 'virtual:architecture-simulation-worker';
import { startViewer } from './app';
import './style.css';

const root = document.querySelector<HTMLElement>('#app');
if (root) {
  const viewer = startViewer(root, model, workerSource);
  if (import.meta.hot) import.meta.hot.dispose(() => viewer.dispose());
  window.addEventListener('pagehide', () => viewer.dispose(), { once: true });
}
