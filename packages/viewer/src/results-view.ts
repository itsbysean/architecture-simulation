import type { CompletionMetrics, SimulationResult } from '@psim/contract';
import { button, element, svg } from './dom';
import { kindLabels } from './graph';

const number = (value: number | null, suffix = ''): string => value === null ? 'No samples' : `${Number(value.toFixed(3))}${suffix}`;
function summary(items: [string, string][]): HTMLDListElement {
  const list = element('dl', undefined, 'metric-grid');
  for (const [label, value] of items) { const cell = element('div'); cell.append(element('dt', label), element('dd', value)); list.append(cell); }
  return list;
}
function table(title: string, headings: string[], rows: (string | number)[][]): HTMLElement {
  const wrapper = element('div', undefined, 'table-scroll'); const node = element('table'); const caption = element('caption', title); node.append(caption);
  const head = element('thead'); const heading = element('tr');
  for (const text of headings) { const cell = element('th', text); cell.scope = 'col'; heading.append(cell); } head.append(heading); node.append(head);
  const body = element('tbody'); node.append(body); wrapper.append(node);
  let page = 0; const controls = element('div', undefined, 'table-pages');
  const previous = button('Previous rows', () => { page--; draw(); }); const next = button('Next rows', () => { page++; draw(); });
  const draw = (): void => {
    body.replaceChildren();
    for (const row of rows.slice(page * 200, (page + 1) * 200)) { const tr = element('tr'); row.forEach((value, index) => { const cell = element(index === 0 ? 'th' : 'td', String(value)); if (index === 0) (cell as HTMLTableCellElement).scope = 'row'; tr.append(cell); }); body.append(tr); }
    caption.textContent = `${title}${rows.length > 200 ? ` — rows ${page * 200 + 1}–${Math.min(rows.length, (page + 1) * 200)} of ${rows.length}` : ''}`;
    previous.disabled = page === 0; next.disabled = (page + 1) * 200 >= rows.length;
  };
  if (rows.length > 200) { controls.append(previous, next); wrapper.append(controls); }
  draw(); return wrapper;
}
function details(label: string, child: Node): HTMLDetailsElement { const node = element('details'); node.append(element('summary', label), child); return node; }

export class ResultsView {
  readonly node = element('section', undefined, 'results-panel');
  private readonly content = element('div');
  private result: SimulationResult | undefined;
  private scope: 'http' | 'e2e' = 'http';
  constructor() {
    this.node.append(element('h2', 'Results'));
    const choices = element('fieldset', undefined, 'result-scope'); choices.append(element('legend', 'Completion boundary'));
    for (const [value, label] of [['http', 'HTTP'], ['e2e', 'Root E2E']] as const) {
      const radio = element('input'); radio.type = 'radio'; radio.name = 'result-scope'; radio.id = `result-${value}`; radio.checked = value === this.scope;
      const text = element('label', label); text.htmlFor = radio.id;
      radio.addEventListener('change', () => { this.scope = value; this.render(); }); choices.append(radio, text);
    }
    this.node.append(choices, this.content); this.render();
  }
  clear(): void { this.result = undefined; this.render(); }
  set(result: SimulationResult): void { this.result = result; this.render(); }
  private render(): void {
    this.content.replaceChildren();
    const result = this.result;
    if (!result) { this.content.append(element('p', 'Run the model to compare HTTP and asynchronous root completion.', 'hint')); return; }
    const metrics = result[this.scope]; const partial = result.status !== 'completed';
    const status = partial ? `Partial results — ${result.status}: ${result.cutoffReason}` : result.e2e.unfinished || result.http.unfinished ? 'Drain ended with unfinished work' : result.e2e.failed || result.http.failed ? 'Run ended with modeled failures' : metrics.offered ? 'All modeled roots completed' : 'No arrivals in the modeled interval';
    this.content.append(element('p', status, 'result-status'), element('p', this.scope === 'http' ? 'HTTP ends at response or failure, including publish acknowledgement.' : 'Root E2E waits for HTTP and every asynchronous descendant. A failure is terminal only when all descendants finish.', 'hint'));
    this.content.append(summary([
      ['Offered', String(metrics.offered)], ['Succeeded', String(metrics.succeeded)], ['Failed', String(metrics.failed)], ['Unfinished', String(metrics.unfinished)],
      [`Failure rate${partial ? ' (partial)' : ''}`, metrics.failureRate === null ? 'No arrivals' : number(metrics.failureRate * 100, '%')], ['Unfinished ratio', metrics.unfinishedRatio === null ? 'No arrivals' : number(metrics.unfinishedRatio * 100, '%')],
      ['Success p50', number(metrics.successLatency.p50Us === null ? null : metrics.successLatency.p50Us / 1000, ' ms')], ['Success p95', number(metrics.successLatency.p95Us === null ? null : metrics.successLatency.p95Us / 1000, ' ms')],
      ['Success p99', number(metrics.successLatency.p99Us === null ? null : metrics.successLatency.p99Us / 1000, ' ms')], ['Success max', number(metrics.successLatency.maxUs === null ? null : metrics.successLatency.maxUs / 1000, ' ms')],
      ['Arrival-interval throughput', number(metrics.arrivalInterval.perSecond, '/s')], ['Drain throughput', number(metrics.drainInterval.perSecond, '/s')]
    ]));
    this.content.append(element('p', `Arrival observation: ${metrics.arrivalInterval.startUs / 1000}–${metrics.arrivalInterval.endUs / 1000} ms. Drain observation: ${metrics.drainInterval.startUs / 1000}–${metrics.drainInterval.endUs / 1000} ms. Drain throughput is not steady-state throughput.`, 'hint'));
    this.content.append(details('Failed latency samples', summary(this.latencies(metrics))));
    const messages = result.messages;
    this.content.append(element('h3', 'Asynchronous copies'), summary([
      ['Publish attempts', String(messages.publishAttempts)], ['Accepted copies', String(messages.acceptedCopies)], ['Rejected publishes', String(messages.rejectedPublishes)], ['Completed copies', String(messages.completedCopies)],
      ['Failed copies', String(messages.failedCopies)], ['Waiting / reserved copies', String(messages.queuedCopies)], ['In-flight copies', String(messages.inFlightCopies)]
    ]));
    this.content.append(element('p', 'Occupancy measures held slots, including downstream waits. It is not CPU utilization.', 'hint'));
    this.content.append(details('Component occupancy and waiting', table('Components', ['ID', 'Kind', 'Started', 'Rejected', 'Waiting', 'Mean waiting', 'Mean wait (ms)', 'Occupancy', 'Cache hits', 'Cache misses', 'External failures', 'Clamps'], result.components.map(component => [component.componentId, kindLabels[component.kind], component.started, component.capacityRejected, component.queued, number(component.meanQueue), number(component.meanWaitUs === null ? null : component.meanWaitUs / 1000), component.occupancy === null ? 'Not a slot resource' : number(component.occupancy * 100, '%'), component.cacheHits, component.cacheMisses, component.externalFailures, component.distributionClamps]))));
    this.content.append(details('Broker backlog', table('Brokers', ['ID', 'Accepted', 'Completed', 'Failed', 'Waiting / reserved', 'In flight', 'Mean backlog', 'Lag'], result.brokers.map(broker => [broker.componentId, broker.acceptedCopies, broker.completedCopies, broker.failedCopies, broker.queuedCopies, broker.inFlightCopies, number(broker.meanBacklog), broker.lag]))));
    this.content.append(details('Event Stream partitions and owners', table('Partitions', ['Broker', 'Partition', 'Owner replica', 'Accepted', 'Backlog', 'In flight', 'Completed', 'Failed'], result.partitions.map(partition => [partition.brokerId, partition.partition, partition.ownerReplica, partition.accepted, partition.backlog, partition.inFlight, partition.completed, partition.failed]))));
    this.content.append(details('Consumer replica occupancy', table('Consumer replicas', ['Consumer', 'Replica', 'Occupancy', 'Idle'], result.consumerReplicas.map(replica => [replica.componentId, replica.replica, number(replica.occupancy === null ? null : replica.occupancy * 100, '%'), replica.idle ? 'No message started' : 'Used']))));
    this.chart(result);
    const signals = result.components.filter(component => (component.occupancy ?? 0) >= 0.85 || component.capacityRejected > 0).map(component => `${component.componentId}: ${component.capacityRejected ? 'capacity rejected' : 'occupancy ≥85%'}`);
    signals.push(...result.brokers.filter(broker => broker.queuedCopies > 0).map(broker => `${broker.componentId}: backlog remains at cutoff`));
    if (signals.length) { const list = element('ul'); signals.forEach(text => list.append(element('li', text))); this.content.append(element('h3', 'Signals to inspect'), element('p', 'These heuristics do not prove a cause or prescribe replica counts.', 'hint'), list); }
  }
  private latencies(metrics: CompletionMetrics): [string, string][] {
    const latency = metrics.failedLatency;
    return [['Failed sample count', String(latency.count)], ['Failed p50', number(latency.p50Us === null ? null : latency.p50Us / 1000, ' ms')], ['Failed p95', number(latency.p95Us === null ? null : latency.p95Us / 1000, ' ms')], ['Failed p99', number(latency.p99Us === null ? null : latency.p99Us / 1000, ' ms')], ['Failed max', number(latency.maxUs === null ? null : latency.maxUs / 1000, ' ms')]];
  }
  private chart(result: SimulationResult): void {
    const figure = element('figure'); const chart = svg('svg', { viewBox: '0 0 760 190', class: 'series-chart', role: 'img', 'aria-labelledby': 'series-title', 'aria-describedby': 'series-caption' });
    chart.append(svg('title', { id: 'series-title' }, 'Successful completions and asynchronous waiting copies over simulation time'));
    const values = result.snapshots.map(snapshot => this.scope === 'http' ? snapshot.httpSucceeded : snapshot.e2eSucceeded); const maximum = Math.max(1, ...values, ...result.snapshots.map(snapshot => snapshot.queuedCopies));
    const until = Math.max(1, result.simulatedUntilUs);
    chart.append(svg('path', { d: 'M35 10 V160 H745', class: 'chart-axis' }));
    chart.append(svg('polyline', { points: result.snapshots.map((snapshot, index) => `${35 + snapshot.atUs / until * 710},${160 - values[index]! / maximum * 140}`).join(' '), class: 'series-completions' }));
    chart.append(svg('polyline', { points: result.snapshots.map(snapshot => `${35 + snapshot.atUs / until * 710},${160 - snapshot.queuedCopies / maximum * 140}`).join(' '), class: 'series-backlog' }));
    chart.append(svg('text', { x: 35, y: 181 }, '0 ms'), svg('text', { x: 640, y: 181 }, `${result.simulatedUntilUs / 1000} ms`));
    const caption = element('figcaption', 'Solid: successful root completions (count). Dashed: waiting / reserved message copies (count). Full values are in the time-series table.'); caption.id = 'series-caption';
    figure.append(chart, caption); this.content.append(figure);
    this.content.append(details('Time-series values', table('Simulation-time snapshots', ['Time (ms)', 'HTTP succeeded', 'E2E succeeded', 'Waiting / reserved copies', 'In-flight copies'], result.snapshots.map(snapshot => [snapshot.atUs / 1000, snapshot.httpSucceeded, snapshot.e2eSucceeded, snapshot.queuedCopies, snapshot.inFlightCopies]))));
  }
}
