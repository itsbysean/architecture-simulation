import type { Architecture, SimulationResult, VisualizationData } from '@architecture-simulation/contract';
import { element } from './dom';
import type { Connection } from './graph';
import { nodePresentation, componentCapacity } from './node-presentation';
import type { ReplayState } from './replay-state';
import { eventIdentity, eventLabel } from './replay-state';
import { StepChart, brokerHistory, componentHistory } from './chart-view';
import { disclosure, metricTable, formatMetric } from './metric-ui';
const set = (node: HTMLElement, value: string): void => { if (node.textContent !== value) node.textContent = value; };
/** Presentation of the SAME saved state projected for GraphView. Never owns a clock. */
export class InspectorView {
  readonly node = element('section', undefined, 'inspector-overview');
  private readonly status = element('p', '', 'inspector-state');
  private readonly asOf = element('p', '', 'inspector-asof');
  private readonly primary = element('div', undefined, 'inspector-primary');
  private readonly primaryLabel = element('span');
  private readonly primaryValue = element('strong');
  private readonly meter = element('meter');
  private readonly fillText = element('span', '', 'capacity-caption');
  private readonly rows = element('dl', undefined, 'inspector-values');
  private readonly values = new Map<string, HTMLElement>();
  private readonly history = element('div');
  private readonly final = element('div');
  private readonly semantics = element('p', '', 'inspector-semantics');
  private readonly observation = element('p', '', 'inspector-edge-observation');
  private model: Architecture | undefined;
  private id = '';
  private edge: Connection | undefined;
  private state: ReplayState | undefined;
  private result: SimulationResult | undefined;
  private data: VisualizationData | undefined;
  private chart: StepChart | undefined;
  constructor() {
    this.primary.append(this.primaryLabel, this.primaryValue, this.meter, this.fillText); this.meter.min = 0; this.meter.max = 1;
    this.node.append(this.semantics, this.status, this.asOf, this.primary, this.rows, this.history, this.final, disclosure('Sampled transition detail', this.observation));
  }
  configure(model: Architecture): void { this.model = model; this.result = undefined; this.data = undefined; this.state = undefined; }
  select(id: string, edge?: Connection): void { this.id = id; this.edge = edge; this.values.clear(); this.rows.replaceChildren(); this.observation.parentElement!.hidden = !edge; this.semantics.hidden = !edge; this.semantics.textContent = edge ? `${edge.async ? 'Asynchronous message delivery' : 'Synchronous ' + edge.label} · ${edge.visualizationId}. ${edge.async ? 'Message-copy completion is separate from HTTP.' : 'Response/ack returns on the same path.'}` : '';
    const c = this.model?.components.find(c => c.id === id); if (!c) return; this.node.className = `inspector-overview kind-${c.kind}`;
    const labels = edge ? ['Entered', 'Succeeded', 'Failed (includes rejection)', 'Rejected (subset)'] : ['queue', 'event-stream', 'pubsub'].includes(c.kind) ? ['In flight', 'Rejected publishes so far', 'Accepted copies so far', 'Completed copies so far', 'Failed copies so far', 'Overflow policy'] : ['Local processing', 'Downstream-blocked', 'Waiting', 'Succeeded so far', 'Failed so far', 'Rejected so far'];
    for (const label of labels) { const group = element('div'), value = element('dd', '—'); group.append(element('dt', label), value); this.rows.append(group); this.values.set(label, value); }
    this.rebuildHistory(); this.renderFinal(); this.update(this.state);
  }
  setResult(result?: SimulationResult): void { if (this.result === result) return; this.result = result; this.rebuildHistory(); this.renderFinal(); }
  setData(data?: VisualizationData): void { if (this.data === data) return; this.data = data; this.rebuildHistory(); }
  update(state?: ReplayState): void {
    this.state = state; const c = this.model?.components.find(c => c.id === this.id); if (!c || !this.model) return;
    const frame = state?.aggregate; set(this.asOf, frame ? `${state!.basis === 'final' ? 'Final' : 'Saved'} state · ${(frame.timeUs / 1000).toFixed(3)} ms · ordinal ${frame.ordinal}${state!.basis === 'saved' ? ' · held until next saved frame' : ''}` : 'Saved state unavailable at this cursor. Final calculation remains separate.');
    const put = (key: string, value: number | string | undefined): void => { const node = this.values.get(key); if (node) set(node, value === undefined ? '—' : String(value)); };
    if (this.edge) {
      this.primary.hidden = true;
      const count = frame?.counters.edges.find(e => e.edgeId === this.edge!.visualizationId);
      set(this.status, count ? state!.edgeCountersComplete ? 'Exact saved edge counters' : 'Partial edge updates · exact global totals in Details' : 'Edge counts unavailable; this does not mean zero calls.');
      put('Entered', count?.entered); put('Succeeded', count?.completed); put('Failed (includes rejection)', count?.failed); put('Rejected (subset)', count?.rejected);
      const matches = (e: import('@architecture-simulation/contract').VisualizationEvent): boolean => 'edgeId' in e ? e.edgeId === this.edge!.visualizationId : e.type === 'message' && `subscription:${e.subscriptionId}` === this.edge!.visualizationId;
      const retained = this.data?.events.filter(e => matches(e) && (!state?.cursor || e.timeUs <= state.cursor.timeUs && e.ordinal <= state.cursor.ordinal)) ?? [];
      const e = [...retained, ...(state?.cursor?.observations.filter(matches) ?? [])].at(-1);
      set(this.observation, e ? `Last sampled/staged transition: ${eventLabel(e)} · ${(e.timeUs / 1000).toFixed(3)} ms / ordinal ${e.ordinal}. ${eventIdentity(e)}. Sampled cue, not an aggregate counter.` : 'No retained transition at this cursor. Missing samples do not mean no traffic.');
      return;
    }
    this.primary.hidden = false; const p = nodePresentation(c, this.model, state); set(this.status, p.state); this.status.dataset['tone'] = p.tone;
    set(this.primaryLabel, p.label === 'Backlog' ? 'Current backlog / reserved' : p.label); set(this.primaryValue, p.value); this.primary.dataset['tone'] = p.tone;
    const capacity = componentCapacity(c, this.model); this.meter.hidden = p.ratio === undefined;
    this.fillText.hidden = p.ratio === undefined; set(this.fillText, p.ratio === undefined ? '' : `${formatMetric(p.ratio * 100)}% of configured capacity`);
    this.meter.setAttribute('aria-label', `${p.label} fill; held slots are not CPU utilization`); this.meter.value = p.ratio ?? 0; this.meter.setAttribute('aria-valuetext', p.ratio === undefined ? 'Capacity unavailable' : `${p.value}, ${formatMetric(p.ratio * 100)}%`);
    this.primary.title = p.description; if (capacity === undefined || capacity === 0) this.meter.hidden = true;
    const x = frame?.counters.components.find(x => x.componentId === c.id), b = frame?.counters.brokers.find(b => b.componentId === c.id);
    put('Local processing', x?.processing); put('Downstream-blocked', x ? x.active - x.processing : undefined); put('Waiting', x?.queued); put('Succeeded so far', x?.succeeded); put('Failed so far', x?.failed); put('Rejected so far', x?.rejected);
    put('In flight', b?.inFlightCopies); put('Rejected publishes so far', b?.rejectedPublishes); put('Accepted copies so far', b?.acceptedCopies); put('Completed copies so far', b?.completedCopies); put('Failed copies so far', b?.failedCopies); put('Overflow policy', 'Reject new publish');
    this.chart?.setCursor(state?.cursor?.timeUs);
  }
  private rebuildHistory(): void {
    this.chart?.dispose(); this.chart = undefined; this.history.replaceChildren(); const c = this.model?.components.find(c => c.id === this.id); if (!c || this.edge) return;
    const broker = ['queue', 'event-stream', 'pubsub'].includes(c.kind), series = broker ? brokerHistory(this.data, this.id) : componentHistory(this.result, this.id);
    if (!series.length) { this.history.append(element('p', 'Saved history unavailable. No intermediate values are inferred.', 'hint')); return; }
    this.chart = new StepChart(broker ? 'Backlog over virtual time' : 'Held slots and waiting over virtual time', series, this.result?.simulatedUntilUs ?? this.data?.final.timeUs ?? 0, broker ? 'Retained exact broker frames. Backlog includes pre-ack reservations; in flight is separate. Individual stream/subscription lanes may be full below total capacity.' : 'Canonical component snapshots. Local/blocked split history is unavailable.');
    this.chart.setCursor(this.state?.cursor?.timeUs); this.history.append(this.chart.node);
  }
  private renderFinal(): void {
    this.final.replaceChildren(); const c = this.model?.components.find(c => c.id === this.id); if (!c || this.edge) return;
    const info = element('p', '', 'hint');
    if (c.kind === 'message-consumer') info.textContent = `${c.config.replicas} configured replicas × ${c.config.concurrency} slots. Consumer waiting remains at the broker. Exact current per-replica history is unavailable.`;
    else if (c.kind === 'event-stream') info.textContent = `${c.config.partitions} configured partitions. Total backlog capacity can mask a full partition. Simplified static ownership only; replication, commits and rebalancing are not modeled.`;
    else if (c.kind === 'load-balancer') info.textContent = `${c.config.targetFlowIds.length} configured target flows. No slot capacity is configured.`;
    else info.textContent = 'Current counts use saved frames. Whole-run histories and final integrated metrics are separate.';
    this.final.append(info);
    if (c.kind === 'message-consumer' && this.result) this.final.append(disclosure('Final consumer replica occupancy', metricTable('Final consumer replicas', ['Replica', 'Occupancy', 'Usage'], this.result.consumerReplicas.filter(r => r.componentId === c.id), r => [r.replica, formatMetric(r.occupancy === null ? null : r.occupancy * 100, '%'), r.idle ? 'No message started' : 'Used'])));
    if (c.kind === 'event-stream' && this.result) this.final.append(disclosure('Final partitions and owners', metricTable('Final partition ownership', ['Partition', 'Owner replica', 'Backlog', 'In flight'], this.result.partitions.filter(p => p.brokerId === c.id), p => [p.partition, p.ownerReplica, p.backlog, p.inFlight])));
  }
  dispose(): void { this.chart?.dispose(); this.node.replaceChildren(); this.data = undefined; this.result = undefined; this.state = undefined; this.model = undefined; this.values.clear(); }
}
