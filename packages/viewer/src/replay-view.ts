import type { VisualizationData, VisualizationFrame } from '@architecture-simulation/contract';
import type { FlowFrame } from './flow-timeline';
import { element } from './dom';
import { eventIdentity, eventLabel, replayState } from './replay-state';
import type { ReplayState } from './replay-state';

const set = (node: HTMLElement, value: string): void => { if (node.textContent !== value) node.textContent = value; };
const at = (frame: VisualizationFrame): string => `${(frame.timeUs / 1000).toFixed(3)} ms / ordinal ${frame.ordinal}`;

/** Static text/tables stay readable without spatial animation. No live per-event announcements. */
export class ReplayView {
  private readonly interactions = new AbortController();
  readonly summary = element('section', undefined, 'replay-summary');
  readonly inspector = element('section', undefined, 'replay-inspector');
  private readonly asOf = element('p', '', 'replay-asof');
  private readonly roots = element('p', '', 'replay-roots');
  private readonly copies = element('p', '', 'replay-copies');
  private readonly edges = element('p', '', 'replay-edges');
  private readonly coverage = element('p', '', 'replay-coverage');
  private readonly component = element('p', '', 'replay-component');
  private readonly edgeDetail = element('p', '', 'replay-edge-detail');
  private readonly edgeSelect = element('select');
  private readonly edgeCounts = element('p', '', 'replay-edge-counts');
  private readonly rootSelect = element('select');
  private readonly rootCoverage = element('p', '', 'replay-root-coverage');
  private readonly eventRows = element('tbody');
  private data: VisualizationData | undefined;
  private edgeOwner = '';
  private selectedEdge = '';
  inspectEdge(id: string): void { this.selectedEdge = id; if ([...this.edgeSelect.options].some(option => option.value === id)) this.edgeSelect.value = id; this.renderEdge(); }
  private currentState: ReplayState | undefined;
  constructor(private readonly selected?: (id: string) => boolean) {
    this.summary.append(element('h3', 'Exact aggregate counters'), this.asOf, this.roots, this.copies, this.edges, this.coverage);
    const label = element('label', 'Sampled root to inspect'); label.htmlFor = 'replay-root'; this.rootSelect.id = label.htmlFor;
    const table = element('table'); table.append(element('caption', 'Retained observations — whole run, including events after the replay cursor'));
    const head = element('thead'); const row = element('tr');
    for (const name of ['Virtual ms / ordinal', 'Observed event', 'Identity']) { const cell = element('th', name); cell.scope = 'col'; row.append(cell); }
    head.append(row); table.append(head, this.eventRows); const scroll = element('div', undefined, 'table-scroll'); scroll.append(table);
    const details = element('details'); details.append(element('summary', 'Sampled request/message events'), label, this.rootSelect, this.rootCoverage, scroll);
    const edgeLabel = element('label', 'Connected edge counters'); edgeLabel.htmlFor = 'replay-edge'; this.edgeSelect.id = edgeLabel.htmlFor;
    this.inspector.append(element('h3', 'Replay details'), this.component, this.edgeDetail, edgeLabel, this.edgeSelect, this.edgeCounts, details);
    this.edgeSelect.addEventListener('change', () => { const id = this.edgeSelect.value; if (this.selected && !this.selected(id)) this.edgeSelect.value = this.selectedEdge; else this.selectedEdge = id; this.renderEdge(); }, { signal: this.interactions.signal });
    this.rootSelect.addEventListener('change', () => this.renderEvents(), { signal: this.interactions.signal }); this.clear();
  }
  dispose(): void { this.interactions.abort(); this.clear(); }
  clear(): void {
    this.data = undefined; this.summary.hidden = true; this.inspector.hidden = true;
    this.rootSelect.replaceChildren(); this.eventRows.replaceChildren();
    this.edgeSelect.replaceChildren(); this.edgeOwner = ''; this.selectedEdge = ''; this.currentState = undefined;
    for (const key of ['basis', 'asOfUs', 'ordinal']) delete this.summary.dataset[key];
    for (const node of [this.asOf, this.roots, this.copies, this.edges, this.coverage, this.component, this.edgeDetail, this.edgeCounts, this.rootCoverage]) set(node, '');
  }
  setData(data: VisualizationData): void {
    if (this.data === data) return;
    this.data = data; this.summary.hidden = false; this.inspector.hidden = false;
    this.rootSelect.replaceChildren();
    for (const root of data.coverage.roots) { const option = element('option', root.rootId); option.value = root.rootId; this.rootSelect.append(option); }
    this.rootSelect.disabled = data.coverage.roots.length === 0; this.renderEvents();
    const c = data.coverage;
    set(this.coverage, `Sample: ${c.selectedRoots} selected roots; ${c.omittedRoots} aggregate-only roots. ${c.retainedEvents}/${c.observedEvents} retained events; ${c.framesOmitted} omitted frames. ${c.byteLimited ? 'Byte limit applied. ' : ''}${c.details === 'global-only' ? 'Final component/broker details unavailable. ' : ''}${c.edgeUpdatesOmitted ? `Per-edge counters incomplete: ${c.edgeUpdatesOmitted} omitted updates. Global edge totals remain exact. ` : ''}Counts include all work. Rejection is included in failure, not an additional failure.`);
  }
  update(cursor: FlowFrame | undefined, selected: string, connectedEdges: string[] = []): ReplayState | undefined {
    const data = this.data; if (!data) return;
    const state = replayState(data, cursor); const frame = state.aggregate;
    this.currentState = state;
    if (this.edgeOwner !== selected) {
      this.edgeOwner = selected; this.edgeSelect.replaceChildren();
      for (const edge of connectedEdges) { const option = element('option', edge); option.value = edge; this.edgeSelect.append(option); }
      this.edgeSelect.disabled = connectedEdges.length === 0;
      if (connectedEdges.includes(this.selectedEdge)) this.edgeSelect.value = this.selectedEdge;
      else this.selectedEdge = this.edgeSelect.value;
    }
    this.renderEdge();
    this.summary.dataset['basis'] = state.basis;
    set(this.asOf, frame ? `${state.basis === 'final' ? 'Final' : 'Saved'} aggregate at ${at(frame)}. ${state.basis === 'saved' ? 'Values held until the next retained frame; no interpolation.' : `Calculation ${data.status}: ${data.cutoffReason}.`}` : 'No saved aggregate frame at or before the replay cursor. Final Metrics remain available.');
    if (!frame) {
      delete this.summary.dataset['asOfUs']; delete this.summary.dataset['ordinal'];
      for (const node of [this.roots, this.copies, this.edges, this.component, this.edgeDetail]) set(node, 'Saved values unavailable at this cursor.');
      return state;
    }
    this.summary.dataset['asOfUs'] = String(frame.timeUs); this.summary.dataset['ordinal'] = String(frame.ordinal);
    const c = frame.counters; const r = c.roots; const m = c.messages; const e = c.edgeTotals;
    set(this.roots, `Roots offered ${r.offered}; budget admitted ${r.admitted}, denied ${r.admissionDenied}. HTTP: success ${r.httpSucceeded}, failure ${r.httpFailed}, unfinished ${r.httpUnfinished}. Root E2E: success ${r.e2eSucceeded}, failure ${r.e2eFailed}, unfinished ${r.e2eUnfinished}.`);
    set(this.copies, `Message copies: accepted ${m.acceptedCopies} = queued ${m.queuedCopies} + in flight ${m.inFlightCopies} + completed ${m.completedCopies} + failed ${m.failedCopies}. Publish attempts ${m.publishAttempts}; capacity rejections ${m.rejectedPublishes}. Queued includes pre-ack reservations.`);
    set(this.edges, `Edges: entered ${e.entered}; success ${e.completed}; failure ${e.failed} (including ${e.rejected} rejections).`);
    const component = c.components.find(item => item.componentId === selected); const broker = c.brokers.find(item => item.componentId === selected);
    set(this.component, `${selected} — ${at(frame)}. ${component ? `Active ${component.active}: local processing ${component.processing}, child-blocked ${component.active - component.processing}; component waiting ${component.queued}; success ${component.succeeded}, failure ${component.failed} (including ${component.rejected} rejections).` : 'Component details unavailable.'}${broker ? ` Broker copies: queued/reserved ${broker.queuedCopies}, in flight ${broker.inFlightCopies}, completed ${broker.completedCopies}, failed ${broker.failedCopies}; rejected publishes ${broker.rejectedPublishes}.` : ''}`);
    const observed = state.observed.get(selected);
    set(this.edgeDetail, observed ? `Last sampled/staged observation: ${eventLabel(observed)} at ${(observed.timeUs / 1000).toFixed(3)} ms / ordinal ${observed.ordinal}. ${eventIdentity(observed)}. This cue does not update the saved aggregate frame.` : 'No retained observation for this component at this cursor.');
    return state;
  }
  private renderEdge(): void {
    const state = this.currentState; const frame = state?.aggregate;
    const edge = frame?.counters.edges.find(item => item.edgeId === this.edgeSelect.value);
    set(this.edgeCounts, edge && frame ? `${edge.edgeId} at ${at(frame)}: entered ${edge.entered}, success ${edge.completed}, failure ${edge.failed} (including ${edge.rejected} rejections). ${state!.edgeCountersComplete ? 'Exact saved edge counts.' : 'Partial per-edge updates; use exact global edge totals.'}` : 'No retained counters for this edge at the selected frame. This does not mean zero calls.');
  }
  private renderEvents(): void {
    this.eventRows.replaceChildren(); const data = this.data; if (!data) return;
    const root = data.coverage.roots.find(item => item.rootId === this.rootSelect.value);
    set(this.rootCoverage, root ? `${root.retainedEvents} retained, ${root.omittedEvents} omitted. ${root.omittedEvents ? 'Gapped trace; no continuous request path is claimed. ' : ''}${root.terminalRetained ? 'Root E2E terminal retained.' : 'No retained Root E2E terminal; this alone does not mean failure or unfinished work.'}` : 'No sampled roots; use exact aggregate counters and final Metrics.');
    for (const event of data.events) if (event.rootId === root?.rootId) {
      const row = element('tr'); row.append(element('td', `${(event.timeUs / 1000).toFixed(3)} / ${event.ordinal}`), element('td', eventLabel(event)), element('td', eventIdentity(event))); this.eventRows.append(row);
    }
  }
}
