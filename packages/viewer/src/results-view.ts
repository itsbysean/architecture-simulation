import type { CompletionMetrics, SimulationResult, VisualizationData } from '@architecture-simulation/contract';
import { button, element } from './dom';
import { kindLabels } from './graph';
import { formatMetric as number, metricGrid as summary, metricTable as table, disclosure as details } from './metric-ui';
import { StepChart, brokerHistory, componentHistory } from './chart-view';
const SECTIONS = ['Overview', 'Time series', 'Components', 'Brokers & partitions', 'Consumer replica occupancy', 'Message copies', 'Scheduled jobs', 'Signals to inspect'] as const;
type Section = typeof SECTIONS[number];
export class ResultsView {
  readonly node = element('section', undefined, 'results-panel');
  readonly controls = element('div', undefined, 'results-header-controls');
  private readonly events = new AbortController();
  private readonly content = element('div', undefined, 'results-content');
  private readonly navigation = element('nav', undefined, 'results-navigation menu-body');
  readonly sectionMenu = element('details', undefined, 'results-section-menu canvas-disclosure');
  private readonly sectionLabel = element('summary', 'Overview');
  private readonly finalBadge = element('span', 'No result', 'result-final-badge');
  private readonly status = element('p', '', 'result-status');
  private readonly identity = element('p', '', 'result-identity');
  private readonly exportButton: HTMLButtonElement;
  private readonly sectionButtons = new Map<Section, HTMLButtonElement>();
  private result: SimulationResult | undefined;
  private data: VisualizationData | undefined;
  private scope: 'http' | 'e2e' = 'http';
  private section: Section = 'Overview';
  private chart: StepChart | undefined;
  private cursorUs: number | undefined;
  private chartSelection = '';
  constructor(exportResult?: () => void) {
    this.node.append(element('h2', 'Results'));
    const choices = element('fieldset', undefined, 'result-scope'); choices.append(element('legend', 'Completion boundary'));
    for (const [value, label] of [['http', 'HTTP'], ['e2e', 'End to end']] as const) {
      const radio = element('input'); radio.type = 'radio'; radio.name = 'result-scope'; radio.id = `result-${value}`; radio.checked = value === this.scope;
      const text = element('label', label); text.htmlFor = radio.id;
      radio.addEventListener('change', () => { this.scope = value; this.render(); }, { signal: this.events.signal }); choices.append(radio, text);
    }
    this.exportButton = button('Export results', () => exportResult?.(), undefined, this.events.signal); this.exportButton.disabled = true;
    this.sectionMenu.append(this.sectionLabel, this.navigation);
    this.controls.append(choices, this.sectionMenu, this.exportButton, this.finalBadge);
    this.sectionMenu.addEventListener('toggle', () => { if (this.sectionMenu.open) this.positionSections(); }, { signal: this.events.signal });
    window.addEventListener('resize', () => { if (this.sectionMenu.open) this.positionSections(); }, { signal: this.events.signal });
    this.sectionMenu.addEventListener('keydown', event => { if (event.key === 'Escape' && this.sectionMenu.open) { event.preventDefault(); event.stopPropagation(); this.sectionMenu.open = false; this.sectionLabel.focus(); } }, { signal: this.events.signal });
    this.navigation.setAttribute('aria-label', 'Results sections'); this.content.id = 'results-section';
    for (const name of SECTIONS) { const control = button(name, () => { this.section = name; this.chartSelection = ''; this.render(); this.sectionMenu.open = false; this.sectionLabel.focus(); }, undefined, this.events.signal); control.setAttribute('aria-controls', this.content.id); this.sectionButtons.set(name, control); this.navigation.append(control); }
    this.node.append(this.status, this.content, details('Run details', this.identity)); this.render();
  }
  dispose(): void { this.events.abort(); this.chart?.dispose(); this.clear(); }
  clear(): void { this.result = undefined; this.data = undefined; this.render(); }
  set(result: SimulationResult, context?: { title: string; version: number }): void {
    this.result = result;
    // A job-only run has no HTTP roots. Show its jobs first.
    if (result.schedules && !result.http.offered && this.section === 'Overview') this.section = 'Scheduled jobs';
    this.identity.textContent = `Final calculation${context ? ` · ${context.title} / v${context.version}` : ''} · model ${result.modelHash.slice(0, 12)} · computed ${(result.simulatedUntilUs / 1000).toFixed(3)} ms`;
    this.render();
  }
  setVisualization(data: VisualizationData): void { if (this.data === data) return; this.data = data; if (this.section === 'Brokers & partitions') this.render(); }
  setCursor(timeUs?: number): void { this.cursorUs = timeUs; this.chart?.setCursor(timeUs); }
  private render(): void {
    // Keep the section while the next run calculates.
    if (this.section === 'Scheduled jobs' && this.result && !this.result.schedules) this.section = 'Overview';
    this.sectionButtons.get('Scheduled jobs')!.hidden = !this.result?.schedules;
    this.chart?.dispose(); this.chart = undefined; this.content.replaceChildren(); this.exportButton.disabled = !this.result; this.sectionLabel.textContent = this.section;
    for (const [name, button] of this.sectionButtons) { button.disabled = !this.result; button.setAttribute('aria-pressed', String(name === this.section)); }
    const result = this.result;
    if (!result) { this.finalBadge.textContent = 'No result'; this.status.textContent = 'Final calculation not available'; this.identity.textContent = ''; this.content.append(element('p', 'Run the model to compare HTTP and asynchronous root completion.', 'hint')); return; }
    const m = result[this.scope], partial = result.status !== 'completed';
    const jobs = result.schedules ?? [];
    this.status.textContent = partial ? `Partial results — ${result.status}: ${result.cutoffReason}`
      : result.e2e.unfinished || result.http.unfinished || jobs.some(j => j.unfinished || j.e2e.unfinished) ? 'Time limit reached with unfinished work'
      : result.e2e.failed || result.http.failed || jobs.some(j => j.failed || j.e2e.failed) ? 'Run ended with modeled failures'
      : m.offered ? 'All modeled roots completed' : jobs.some(j => j.started) ? 'All started job runs completed' : 'No arrivals in the modeled interval';
    this.finalBadge.textContent = partial ? 'Partial calculation' : m.unfinished || jobs.some(j => j.unfinished || j.e2e.unfinished) ? 'Final · unfinished' : 'Final calculation';
    const explanation = element('p', this.scope === 'http' ? 'HTTP ends at response or failure, including publish acknowledgement.' : 'Includes the HTTP response and all related background tasks.', 'hint');
    if (this.section === 'Overview') {
      this.content.append(summary([['Offered', String(m.offered)], ['Succeeded', String(m.succeeded)], ['Failed', String(m.failed)], ['Unfinished', String(m.unfinished)], ['Failure rate', m.failureRate === null ? 'No arrivals' : number(m.failureRate * 100, '%')], ['Success p95', number(m.successLatency.p95Us === null ? null : m.successLatency.p95Us / 1000, ' ms')]], 'metric-grid result-kpis'));
      this.content.append(summary([['Success p50', number(m.successLatency.p50Us === null ? null : m.successLatency.p50Us / 1000, ' ms')], ['Arrival-interval throughput', number(m.arrivalInterval.perSecond, '/s')]], 'metric-grid result-secondary'));
      this.content.append(details('Latency and throughput details', summary([
        ['Success sample count', String(m.successLatency.count)], ['Success p99', number(m.successLatency.p99Us === null ? null : m.successLatency.p99Us / 1000, ' ms')], ['Success max', number(m.successLatency.maxUs === null ? null : m.successLatency.maxUs / 1000, ' ms')],
        ['Unfinished ratio', m.unfinishedRatio === null ? 'No arrivals' : number(m.unfinishedRatio * 100, '%')], ['Completions per second after traffic stops', number(m.drainInterval.perSecond, '/s')]
      ]), element('p', `Successful latency percentiles use successful samples only. Failure rate uses all offered roots. Arrival observation: ${m.arrivalInterval.startUs / 1000}–${m.arrivalInterval.endUs / 1000} ms. After traffic stops: ${m.drainInterval.startUs / 1000}–${m.drainInterval.endUs / 1000} ms. This rate only covers the remaining work. ${partial ? 'Partial/cutoff result.' : ''}`, 'hint'), element('code', result.modelHash)));
      this.content.append(details('Failed latency samples', summary(this.latencies(m))));
    } else if (this.section === 'Message copies') {
      const c = result.messages;
      this.content.append(element('h3', 'Asynchronous copies'), summary([['Publish attempts', String(c.publishAttempts)], ['Accepted copies', String(c.acceptedCopies)], ['Rejected publishes', String(c.rejectedPublishes)], ['Completed copies', String(c.completedCopies)], ['Failed copies', String(c.failedCopies)], ['Waiting / reserved copies', String(c.queuedCopies)], ['In-flight copies', String(c.inFlightCopies)]]), element('p', 'Message copies are separate from HTTP/Root E2E. Accepted = completed + failed + queued/reserved + in flight. Rejected publishes are not added to root failure again.', 'hint'));
    } else if (this.section === 'Scheduled jobs') {
      const ms = (value: number | null): string => number(value === null ? null : value / 1000);
      this.content.append(element('p', 'Job runs are counted apart from HTTP requests.', 'hint'),
        table('Scheduled jobs', ['Schedule', 'Triggered', 'Skipped', 'Rejected', 'Started', 'Succeeded', 'Failed', 'Unfinished', 'Start delay p95 (ms)', 'Success p95 (ms)'], jobs, j => [j.scheduleId, j.triggered, j.skipped, j.rejected, j.started, j.succeeded, j.failed, j.unfinished, ms(j.startDelay.p95Us), ms(j.successLatency.p95Us)]),
        table('Job runs including background work', ['Schedule', 'Succeeded', 'Failed', 'Unfinished', 'Success p95 (ms)'], jobs, j => [j.scheduleId, j.e2e.succeeded, j.e2e.failed, j.e2e.unfinished, ms(j.e2e.successLatency.p95Us)]));
    } else if (this.section === 'Components') {
      this.content.append(element('p', 'Average capacity used over the run, including time spent waiting for responses.', 'hint'));
      this.content.append(table('Components', ['ID', 'Kind', 'Started', 'Rejected', 'Waiting', 'Mean waiting', 'Mean wait (ms)', 'Occupancy', 'Cache hits', 'Cache misses', 'External failures', 'Clamps'], result.components, c => [c.componentId, kindLabels[c.kind], c.started, c.capacityRejected, c.queued, number(c.meanQueue), number(c.meanWaitUs === null ? null : c.meanWaitUs / 1000), c.occupancy === null ? 'No limit' : number(c.occupancy * 100, '%'), c.cacheHits, c.cacheMisses, c.externalFailures, c.distributionClamps]));
      this.selectChart(result.components.map(c => c.componentId), id => new StepChart('In progress and waiting', componentHistory(result, id), result.simulatedUntilUs, 'Canonical component snapshots. Local/blocked split history is unavailable.'));
    } else if (this.section === 'Brokers & partitions') {
      this.content.append(table('Brokers', ['ID', 'Accepted', 'Completed', 'Failed', 'Waiting / reserved', 'In flight', 'Mean backlog', 'Lag'], result.brokers, b => [b.componentId, b.acceptedCopies, b.completedCopies, b.failedCopies, b.queuedCopies, b.inFlightCopies, number(b.meanBacklog), b.lag]));
      this.content.append(details('Event Stream partitions and owners', table('Partitions', ['Broker', 'Partition', 'Owner replica', 'Accepted', 'Backlog', 'In flight', 'Completed', 'Failed'], result.partitions, p => [p.brokerId, p.partition, p.ownerReplica, p.accepted, p.backlog, p.inFlight, p.completed, p.failed])), element('p', 'Partition ownership is final static-owner model data. No replication, offset lag or delivery guarantee is inferred. Lag includes backlog and in flight.', 'hint'));
      this.selectChart(result.brokers.map(b => b.componentId), id => new StepChart('Broker backlog and in flight', brokerHistory(this.data, id), result.simulatedUntilUs, 'Retained exact visualization frames; gaps are possible.'));
    } else if (this.section === 'Consumer replica occupancy') {
      this.content.append(element('p', 'Final time-integrated replica occupancy. Exact current replica history is unavailable; sampled identities do not establish it.', 'hint'), table('Consumer replicas', ['Consumer', 'Replica', 'Occupancy', 'Idle'], result.consumerReplicas, r => [r.componentId, r.replica, number(r.occupancy === null ? null : r.occupancy * 100, '%'), r.idle ? 'No message started' : 'Used']));
    } else if (this.section === 'Time series') {
      const samples = result.snapshots;
      this.chart = new StepChart('Successful completions and asynchronous waiting copies over simulation time', [{ label: `${this.scope === 'http' ? 'HTTP' : 'Root E2E'} successful completions`, values: samples.map(s => ({ timeUs: s.atUs, value: this.scope === 'http' ? s.httpSucceeded : s.e2eSucceeded })) }, { label: 'Waiting / reserved message copies', values: samples.map(s => ({ timeUs: s.atUs, value: s.queuedCopies })) }], result.simulatedUntilUs, 'Canonical simulation snapshots.'); this.content.append(this.chart.node);
      this.content.append(details('Time-series values', table('Simulation-time snapshots', ['Time (ms)', 'HTTP succeeded', 'E2E succeeded', 'Waiting / reserved copies', 'In-flight copies'], samples, s => [s.atUs / 1000, s.httpSucceeded, s.e2eSucceeded, s.queuedCopies, s.inFlightCopies])));
    } else {
      const signals = result.components.filter(c => (c.occupancy ?? 0) >= .85 || c.capacityRejected > 0).map(c => `${c.componentId}: ${c.capacityRejected ? 'capacity rejected' : 'occupancy ≥85%'}`);
      signals.push(...result.brokers.filter(b => b.rejectedPublishes > 0).map(b => `${b.componentId}: ${b.rejectedPublishes} publishes rejected at capacity`));
      signals.push(...result.brokers.filter(b => b.queuedCopies > 0).map(b => `${b.componentId}: backlog remains at cutoff`));
      signals.push(...jobs.filter(j => j.rejected > 0).map(j => `${j.scheduleId}: ${j.rejected} job runs rejected at the overlap limit`));
      signals.push(...jobs.filter(j => j.skipped > 0).map(j => `${j.scheduleId}: ${j.skipped} triggers skipped while a run was active`));
      const list = element('ul'); for (const signal of signals) list.append(element('li', signal)); this.content.append(element('h3', 'Signals to inspect'), element('p', 'These heuristics do not prove a cause or prescribe replica counts.', 'hint'), signals.length ? list : element('p', 'No existing heuristic signal was triggered.'));
    }
    this.content.append(explanation); this.chart?.setCursor(this.cursorUs);
  }
  private positionSections(): void {
    const rect = this.sectionLabel.getBoundingClientRect();
    const above = rect.top - 8, below = window.innerHeight - rect.bottom - 8;
    const side = above >= Math.min(300, below) ? 'above' : 'below';
    this.sectionMenu.dataset['side'] = side;
    this.navigation.style.maxBlockSize = `${Math.max(48, side === 'above' ? above : below)}px`;
    this.navigation.style.transform = 'none';
    const box = this.navigation.getBoundingClientRect();
    const shift = box.left < 8 ? 8 - box.left : box.right > window.innerWidth - 8 ? window.innerWidth - 8 - box.right : 0;
    this.navigation.style.transform = `translateX(${shift}px)`;
  }
  private selectChart(ids: string[], create: (id: string) => StepChart): void {
    if (!ids.length) { this.content.append(element('p', 'No matching component or broker in this model.', 'hint')); return; }
    if (!ids.includes(this.chartSelection)) this.chartSelection = ids[0]!;
    const label = element('label', 'History component'); const select = element('select'); label.htmlFor = 'result-chart-component'; select.id = label.htmlFor;
    for (const id of ids) { const o = element('option', id); o.value = id; select.append(o); } select.value = this.chartSelection;
    const host = element('div'); const draw = (): void => { this.chart?.dispose(); this.chart = create(this.chartSelection); this.chart.setCursor(this.cursorUs); host.replaceChildren(this.chart.node); };
    select.addEventListener('change', () => { this.chartSelection = select.value; draw(); }); this.content.append(label, select, host); draw();
  }
  private latencies(m: CompletionMetrics): [string, string][] { const l = m.failedLatency; return [['Failed sample count', String(l.count)], ['Failed p50', number(l.p50Us === null ? null : l.p50Us / 1000, ' ms')], ['Failed p95', number(l.p95Us === null ? null : l.p95Us / 1000, ' ms')], ['Failed p99', number(l.p99Us === null ? null : l.p99Us / 1000, ' ms')], ['Failed max', number(l.maxUs === null ? null : l.maxUs / 1000, ' ms')]]; }
}
