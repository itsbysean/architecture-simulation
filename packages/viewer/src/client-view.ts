import type { Architecture, SimulationResult } from '@architecture-simulation/contract';
import { svg } from './dom';
import type { FlowPoint } from './flow-timeline';
import type { ReplayState } from './replay-state';

// Rates describe the configured source. Counters are global HTTP totals, never sampled particles.
export function clientRate(model: Architecture, timeUs: number): number {
  const ms = timeUs / 1000;
  if (ms >= model.simulation.durationMs) return 0;
  return model.workloads.reduce((sum, { traffic: t }) => {
    if (t.kind === 'constant') return sum + t.rps;
    if (t.kind === 'ramp') return sum + t.startRps + (t.endRps - t.startRps) * ms / model.simulation.durationMs;
    return sum + (ms >= t.startMs && ms < t.endMs ? t.peakRps : t.baseRps);
  }, 0);
}

function laptop(): SVGGElement {
  const art = svg('g', { transform: 'translate(8 5)', 'aria-hidden': 'true', class: 'client-laptop' });
  art.append(
    svg('rect', { x: 7, y: 5, width: 68, height: 45, rx: 5, fill: '#456783' }),
    svg('rect', { x: 7, y: 2, width: 68, height: 45, rx: 5, fill: '#92bfe6' }),
    svg('rect', { x: 12, y: 7, width: 58, height: 35, rx: 2, fill: '#fffbed' }),
    svg('path', { d: 'M12 7H70V15H12Z', fill: '#42647f' }),
    ...['#ffa79f', '#ffda79', '#94dfc4'].map((fill, i) => svg('circle', { cx: 17 + i * 6, cy: 11, r: 1.8, fill })),
    svg('circle', { cx: 41, cy: 23, r: 5.5, fill: '#49799f' }),
    svg('path', { d: 'M30 38Q30 29 41 29T52 38Z', fill: '#639bc6' }),
    svg('path', { d: 'M0 56H82L78 60H4Z', fill: '#42647f' }),
    svg('path', { d: 'M7 47H75L82 56H0Z', fill: '#bfddf6' }),
    svg('path', { d: 'M34 50H48L50 54H32Z', fill: '#729dc0' })
  );
  return art;
}

export class ClientView {
  readonly node = svg('g', { class: 'client', role: 'img' });
  private readonly rate = svg('text', { x: 101, y: 48, class: 'client-rate' });
  private readonly values = ['Awaiting', 'Succeeded', 'Failed'].map((label, i) => {
    const x = [39, 112, 180][i]!;
    const value = svg('text', { x, y: 103, 'text-anchor': 'middle', class: 'client-count' });
    return { label, value, caption: svg('text', { x, y: 86, 'text-anchor': 'middle' }, label) };
  });
  private readonly latency = svg('text', { x: 108, y: 126, 'text-anchor': 'middle' });
  private result: SimulationResult | undefined;

  constructor(position: FlowPoint) {
    this.node.setAttribute('transform', `translate(${position.x} ${position.y})`);
    const details = svg('g', { class: 'client-details' });
    this.node.append(laptop(), svg('text', { x: 101, y: 28, class: 'node-label' }, 'Client'), this.rate, details);
    details.append(svg('rect', { x: 5, y: 68, width: 206, height: 68, rx: 9, class: 'client-panel' }),
      ...this.values.flatMap(v => [v.caption, v.value]), this.latency);
  }

  setResult(model: Architecture, result?: SimulationResult): void {
    this.result = result;
    this.update(model);
  }

  update(model: Architecture, state?: ReplayState): void {
    const roots = state?.aggregate?.counters.roots;
    const http = this.result?.http;
    const totals = state ? [roots?.httpUnfinished, roots?.httpSucceeded, roots?.httpFailed]
      : [http?.unfinished, http?.succeeded, http?.failed];
    const rate = clientRate(model, state?.aggregate?.timeUs ?? 0);
    const p95 = http?.successLatency.p95Us;
    const write = (node: SVGTextElement, value: string): void => {
      if (node.textContent !== value) node.textContent = value;
    };
    write(this.rate, `${Number(rate.toFixed(3))} req/s`);
    this.values.forEach(({ value }, i) => write(value, String(totals[i] ?? '—')));
    const scope = this.result && this.result.status !== 'completed' ? 'Partial' : 'Final';
    write(this.latency, `${scope} HTTP p95  ${p95 == null ? '—' : p95 / 1000 + ' ms'}`);
    const label = this.values.map(v => v.label + ' ' + v.value.textContent).join(', ');
    this.node.setAttribute('aria-label', `Client, all HTTP workloads, ${this.rate.textContent}. ${label}. ${this.latency.textContent}`);
  }
}
