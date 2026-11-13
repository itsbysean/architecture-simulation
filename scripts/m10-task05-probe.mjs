/* global performance, window, document, PerformanceObserver, MutationObserver, Worker, ResizeObserver */
// Test instrumentation only. No probe or global hook enters the shipped Viewer.
export function installProbe() {
  const p = window.probe = { enabled: false, callbacks: [], intervals: [], longTasks: [], longFrames: [], validationMs: [], loadMs: [], stateMs: [], inspectorMs: [], overviewMs: [], observers: new Set(), messages: [], maxPending: 0, maxParticles: 0, maxActive: 0, terminated: 0, off: false, holdTermination: false, held: [], completionAt: 0, preparedAt: 0 };
  const request = window.requestAnimationFrame.bind(window), cancel = window.cancelAnimationFrame.bind(window); const pending = new Set(); let last;
  window.requestAnimationFrame = callback => {
    const id = request(stamp => {
      pending.delete(id); const start = performance.now(); callback(stamp);
      if (p.enabled) {
        if (p.callbacks.length < 8192) p.callbacks.push(performance.now() - start);
        if (last !== undefined && p.intervals.length < 8192) p.intervals.push(stamp - last); last = stamp;
        p.maxParticles = Math.max(p.maxParticles, document.querySelectorAll('.flow-particle').length);
        p.maxActive = Math.max(p.maxActive, document.querySelectorAll('.flow-particle:not([display="none"])').length);
      } else last = undefined;
    }); pending.add(id); if (p.enabled) p.maxPending = Math.max(p.maxPending, pending.size); return id;
  };
  window.cancelAnimationFrame = id => { pending.delete(id); cancel(id); };
  for (const [type, key] of [['longtask', 'longTasks'], ['long-animation-frame', 'longFrames']]) {
    if (PerformanceObserver.supportedEntryTypes.includes(type)) new PerformanceObserver(list => { if (p.enabled) for (const e of list.getEntries()) if (p[key].length < 8192) p[key].push({ start: e.startTime, duration: e.duration }); }).observe({ type });
    else p[key] = null;
  }
  const NativeObserver=ResizeObserver; window.ResizeObserver=class extends NativeObserver{constructor(callback){super(callback);p.observers.add(this)}disconnect(){p.observers.delete(this);super.disconnect()}};
  const NativeWorker = Worker;
  window.Worker = class extends NativeWorker {
    constructor(...args) { super(...args); this.addEventListener('message', e => { if (p.messages.length < 2000) p.messages.push({ type: e.data.type, at: performance.now(), bytes: e.data.chunk?.data.byteLength }); if (e.data.type === 'COMPLETED') p.completionAt = performance.now(); }); }
    postMessage(message, ...args) { if (p.off && message.type === 'INIT') message = { ...message, visualization: false }; return super.postMessage(message, ...args); }
    terminate() { p.terminated++; if (p.holdTermination) p.held.push(() => super.terminate()); else super.terminate(); }
  };
  new MutationObserver(() => { if (!p.preparedAt && p.completionAt && ['playing', 'completed'].includes(document.getElementById('flow-replay')?.dataset.state)) p.preparedAt = performance.now(); }).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-state'] });
}
export const quantiles = values => {
  if (!values?.length) return null; const ordered = [...values].sort((a, b) => a - b); const at = p => ordered[Math.min(ordered.length - 1, Math.ceil(ordered.length * p) - 1)];
  return { count: ordered.length, p50: at(0.5), p95: at(0.95), p99: at(0.99), max: ordered.at(-1) };
};
