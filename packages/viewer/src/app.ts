import { canonicalJson, fileHash, LIMITS, modelHash, parseArchitecture } from '@psim/contract';
import type { Diagnostic, Distribution, SimulationResult, Step } from '@psim/contract';
import { WorkerController } from './controller';
import { button, download, element } from './dom';
import { ParameterForm } from './forms';
import type { Change } from './forms';
import { GraphView, kindLabels } from './graph';
import { DraftModel, valueAt } from './model';
import { ResultsView } from './results-view';
import type { ViewerState, WorkerResponse } from './protocol';
import type { VisualizationReceipt } from './visualization-transport';
import type { ParticleStatus } from './particle-renderer';
import { ReplayView } from './replay-view';

export interface Integrity { text: string; fileHash: string; modelHash: string }
const stateLabels: Record<ViewerState, string> = { loading: 'Starting Worker…', ready: 'Ready', running: 'Running', pausing: 'Pausing…', paused: 'Paused', stopping: 'Stopping…', completed: 'Completed', cancelled: 'Cancelled — partial results', 'limit-exceeded': 'Limit reached — partial results', error: 'Worker error — simulation unavailable' };

export class Viewer {
  private readonly draft: DraftModel;
  private readonly controller: WorkerController;
  private graph!: GraphView;
  private readonly results = new ResultsView();
  private readonly replay = new ReplayView();
  private result: SimulationResult | undefined;
  private selected: string;
  private workload = 0;
  private hasRun = false;
  private disposed = false;
  private previewEnabled = false;
  private importing = false;
  private importGeneration = 0;
  private currentText: string;
  private readonly originalText: string;
  private readonly status = element('p', 'Starting Worker…', 'run-state');
  private readonly notice = element('p', '', 'notice');
  private readonly title = element('h2');
  private readonly metadata = element('p', '', 'model-metadata');
  private readonly hashes = element('code');
  private readonly sourceNotes = element('div');
  private readonly progress = element('progress');
  private readonly parameters = element('section', undefined, 'parameters-panel');
  private readonly inspector = element('aside', undefined, 'inspector-panel');
  private readonly diagram = element('div', undefined, 'diagram-scroll');
  private readonly flowNote = element('p', 'Edge replay starts after calculation.', 'flow-note');
  private readonly workloadSelect = element('select');
  private readonly componentSelect = element('select');
  private readonly flowSelect = element('select');
  private readonly parameterFormHost = element('div');
  private readonly inspectorFormHost = element('div');
  private readonly inspectorHeading = element('h3');
  private readonly inspectorNotes = element('div');
  private parameterForm: ParameterForm | undefined;
  private componentForm: ParameterForm | undefined;
  private readonly importInput = element('input');
  private readonly exportModel = button('Export architecture JSON', () => this.exportArchitecture());
  private readonly exportResults = button('Export results JSON', () => { if (this.result) download('results.json', canonicalJson(this.result)); });
  private readonly run = button('Run', () => {
    if (this.disposed || this.pending()) return;
    this.graph.particles.reset(); this.previewEnabled = true;
    this.hasRun = true; this.result = undefined; this.results.clear(); this.controller.run();
  }, 'primary');
  private readonly pause = button('Pause', () => this.controller.pause());
  private readonly resume = button('Resume', () => this.controller.resume());
  private readonly stop = button('Stop', () => { this.previewEnabled = false; this.graph.particles.stop(); this.controller.cancel(); });

  constructor(private readonly root: HTMLElement, input: unknown, workerSource: string, integrity?: Integrity) {
    if (integrity) {
      const parsed = parseArchitecture(integrity.text);
      if (!parsed.ok || fileHash(integrity.text) !== integrity.fileHash || modelHash(parsed.model) !== integrity.modelHash || canonicalJson(parsed.model) !== canonicalJson(input)) throw new Error('Embedded model integrity check failed.');
    }
    this.draft = new DraftModel(input); this.selected = this.draft.model.components[0].id;
    this.originalText = integrity?.text ?? canonicalJson(this.draft.original); this.currentText = this.originalText;
    this.controller = new WorkerController(workerSource, (state, message) => this.workerUpdate(state, message), undefined, receipt => this.visualizationUpdate(receipt));
    this.build(); this.renderModel(); this.controller.configure(this.draft.model);
  }
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true; this.importGeneration++; this.graph.dispose(); this.controller.dispose();
    this.root.querySelectorAll<HTMLButtonElement | HTMLInputElement | HTMLSelectElement>('button,input,select').forEach(control => { control.disabled = true; });
  }
  private pending(): boolean { return Boolean(this.parameterForm?.dirty || this.componentForm?.dirty); }
  private announce(text: string): void { if (this.notice.textContent !== text) this.notice.textContent = text; }
  private build(): void {
    this.root.replaceChildren();
    const header = element('header', undefined, 'app-header');
    const brand = element('div'); brand.append(element('p', 'Architecture Simulation', 'eyebrow'), element('h1', 'pSim'));
    const controls = element('div', undefined, 'run-controls');
    this.run.id = 'run'; this.pause.id = 'pause'; this.resume.id = 'resume'; this.stop.id = 'stop';
    const reset = button('Reset Simulation', () => this.reset()); reset.id = 'reset';
    const restore = button('Restore Original Model', () => { this.importGeneration++; this.importing = false; this.draft.restore(); this.currentText = this.originalText; this.hasRun = false; this.result = undefined; this.results.clear(); this.renderModel(); this.controller.configure(this.draft.model); this.announce('Original model restored.'); });
    controls.append(this.run, this.pause, this.resume, reset, this.stop, restore);
    this.status.id = 'run-state'; this.status.setAttribute('role', 'status');
    this.progress.max = 1; this.progress.value = 0; this.progress.setAttribute('aria-label', 'Simulation progress');
    header.append(brand, controls, this.status, this.progress);
    const main = element('main'); this.title.id = 'model-title'; this.title.tabIndex = -1;
    const intro = element('section', undefined, 'model-heading'); intro.append(this.title, this.metadata, element('p', 'Results simulate supplied assumptions. They are not measurements or performance guarantees.', 'disclaimer'));
    const integrity = element('details'); integrity.append(element('summary', 'Model hashes and versions'), this.hashes, element('p', 'Approval metadata comes from the model file; it is not a cryptographic signature.', 'hint')); intro.append(integrity);
    const notes = element('details'); notes.append(element('summary', 'Sources and model limitations'), this.sourceNotes); intro.append(notes);
    const files = element('div', undefined, 'file-controls');
    const importLabel = element('label', 'Import architecture JSON'); this.importInput.type = 'file'; this.importInput.id = 'import-model'; this.importInput.name = 'architecture'; this.importInput.accept = '.json,application/json'; importLabel.htmlFor = this.importInput.id;
    this.importInput.addEventListener('change', () => { void this.importModel(); });
    files.append(importLabel, this.importInput, this.exportModel, this.exportResults); intro.append(files);
    this.notice.setAttribute('role', 'status'); intro.append(this.notice);
    const workbench = element('div', undefined, 'workbench');
    this.parameters.append(element('h2', 'Traffic and simulation'));
    const workloadLabel = element('label', 'Workload to edit'); this.workloadSelect.id = 'workload-select'; workloadLabel.htmlFor = this.workloadSelect.id;
    this.workloadSelect.addEventListener('change', () => {
      if (this.parameterForm?.dirty) { this.workloadSelect.value = String(this.workload); this.announce('Apply or discard traffic changes before switching workloads.'); return; }
      this.workload = Number(this.workloadSelect.value); this.renderParameters();
    });
    const flowLabel = element('label', 'Displayed flow'); this.flowSelect.id = 'flow-select'; flowLabel.htmlFor = this.flowSelect.id;
    this.flowSelect.addEventListener('change', () => this.graph.displayFlow(this.flowSelect.value));
    this.parameters.append(workloadLabel, this.workloadSelect, flowLabel, this.flowSelect, this.parameterFormHost);
    const central = element('section', undefined, 'diagram-panel'); const diagramTitle = element('h2', 'Architecture'); diagramTitle.id = 'diagram-title';
    const zoom = element('div', undefined, 'diagram-controls');
    zoom.append(button('Zoom out', () => this.graph.zoom(0.8)), button('Zoom in', () => this.graph.zoom(1.25)), button('Pan left', () => this.diagram.scrollBy({ left: -200 })), button('Pan right', () => this.diagram.scrollBy({ left: 200 })), button('Pan up', () => this.diagram.scrollBy({ top: -150 })), button('Pan down', () => this.diagram.scrollBy({ top: 150 })));
    this.diagram.setAttribute('aria-labelledby', diagramTitle.id); this.diagram.tabIndex = 0; this.diagram.setAttribute('role', 'group');
    this.flowNote.id = 'flow-replay';
    central.append(diagramTitle, zoom, element('p', 'Solid: synchronous call or publish acknowledgement. Dashed: asynchronous delivery. Select a node with click, Enter, or Space.', 'diagram-legend'), element('p', 'Filled dots: request/publish. Hollow dots: response/ack. Diamonds: async delivery. X: failed return. Movement is stretched for display, not latency. Node counts use the saved aggregate time below. Node symbols are last sampled/staged observations. Metrics remain final calculation values. Stop ends the preview.', 'diagram-legend'), this.flowNote, this.diagram, this.replay.summary);
    this.inspector.append(element('h2', 'Inspector'));
    const componentLabel = element('label', 'Component'); this.componentSelect.id = 'component-select'; componentLabel.htmlFor = this.componentSelect.id;
    this.componentSelect.addEventListener('change', () => this.select(this.componentSelect.value));
    this.inspector.append(componentLabel, this.componentSelect, this.inspectorHeading, this.replay.inspector, this.inspectorFormHost, this.inspectorNotes);
    workbench.append(this.parameters, central, this.inspector); main.append(intro, workbench, this.results.node);
    const footer = element('footer', 'pSim uses deterministic model assumptions. No target-system traffic is generated.');
    this.root.append(header, main, footer);
  }
  private renderModel(): void {
    const model = this.draft.model;
    if (!model.components.some(component => component.id === this.selected)) this.selected = model.components[0].id;
    this.workload = Math.min(this.workload, model.workloads.length - 1);
    this.workloadSelect.replaceChildren(); model.workloads.forEach((workload, index) => { const option = element('option', workload.id); option.value = String(index); this.workloadSelect.append(option); }); this.workloadSelect.value = String(this.workload);
    this.componentSelect.replaceChildren(); for (const component of [...model.components].sort((a, b) => a.id < b.id ? -1 : 1)) { const option = element('option', `${component.label} (${kindLabels[component.kind]})`); option.value = component.id; this.componentSelect.append(option); }
    this.flowSelect.replaceChildren(); const all = element('option', 'All flows'); all.value = ''; this.flowSelect.append(all);
    for (const flow of model.flows) { const option = element('option', flow.id); option.value = flow.id; this.flowSelect.append(option); }
    this.graph?.dispose(); this.previewEnabled = false;
    this.graph = new GraphView(model, id => this.select(id), status => this.flowUpdate(status)); this.diagram.replaceChildren(this.graph.node); this.graph.select(this.selected);
    this.sourceNotes.replaceChildren();
    const sources = element('ul');
    for (const source of model.sources.slice(0, 50)) sources.append(element('li', source.kind === 'repository' ? `${source.repoAlias}/${source.path} · lines ${source.startLine ?? '?'}–${source.endLine ?? '?'} · revision ${source.revision ?? 'unavailable'} · SHA-256 ${source.contentHash}` : `${source.kind}: ${source.statement}`));
    const limitations = element('ul'); for (const text of model.limitations.slice(0, 50)) limitations.append(element('li', text));
    this.sourceNotes.append(element('h3', 'Sources'), sources, element('h3', 'Limitations'), limitations);
    if (model.sources.length > 50 || model.limitations.length > 50) this.sourceNotes.append(element('p', 'The first 50 items are shown. Exported JSON retains all items.'));
    this.renderMetadata(); this.renderParameters(); this.renderInspector(); this.updateControls();
  }
  private renderMetadata(): void {
    const model = this.draft.model; this.title.textContent = model.title;
    document.title = `${model.title} | pSim`;
    this.metadata.textContent = `Model v${model.modelVersion} · ${model.review.status === 'approved' ? 'Approved model' : 'UNREVIEWED'} · Seed ${model.simulation.seed}`;
    this.metadata.dataset['review'] = model.review.status;
    this.hashes.textContent = `Model SHA-256: ${this.draft.hash}\nJSON SHA-256: ${fileHash(this.currentText)}\nSchema ${model.schemaVersion} · Engine ${model.engine.version} · Math ${model.engine.mathVersion}`;
  }
  private apply(changes: Change[]): { ok: boolean; message?: string; paths?: string[] } {
    const result = this.draft.apply(changes);
    if (!result.ok) return { ok: false, message: result.diagnostics[0]?.message ?? 'Invalid model.', paths: result.diagnostics.map(item => item.path) };
    if (result.changed) {
      this.currentText = canonicalJson(result.model); this.result = undefined; this.results.clear(); this.renderMetadata(); this.renderInspectorNotes(); this.controller.configure(result.model);
      this.graph.snapshot({ atUs: 0, httpSucceeded: 0, e2eSucceeded: 0, queuedCopies: 0, inFlightCopies: 0, components: result.model.components.map(component => ({ componentId: component.id, active: 0, queued: 0 })) });
      this.announce('Changes applied. The model is UNREVIEWED.');
    }
    return { ok: true };
  }
  private dirtyChanged(): void {
    if (this.pending()) this.announce('Changes pending. Apply or discard them before Run or export.');
    else if (this.notice.textContent?.startsWith('Changes pending.')) this.announce('The current validated model is ready.');
    this.updateControls();
  }
  private renderParameters(): void {
    const model = this.draft.model;
    const form = new ParameterForm('Simulation parameters', changes => this.apply(changes), () => { this.renderParameters(); this.dirtyChanged(); }, () => this.dirtyChanged(), path => valueAt(this.draft.original, path));
    for (const key of ['seed', 'durationMs', 'drainMs', 'sampleIntervalMs'] as const) form.numeric(`/simulation/${key}`, model.simulation[key]);
    form.traffic(`/workloads/${this.workload}/traffic`, model.workloads[this.workload]!.traffic, model.simulation.durationMs);
    for (const [key, value] of Object.entries(model.simulation.budgets)) form.numeric(`/simulation/budgets/${key}`, value);
    form.note('All workloads run together. Reset unlocks parameters after a run.');
    this.parameterForm = form; this.parameterFormHost.replaceChildren(form.node); form.lock(this.hasRun);
  }
  private select(id: string): void {
    if (this.componentForm?.dirty) { this.componentSelect.value = this.selected; this.graph.select(this.selected); this.announce('Apply or discard component changes before selecting another node.'); return; }
    this.selected = id; this.graph.select(id); this.renderInspector(); this.replay.update(this.graph.particles.status.reducedMotion ? undefined : this.graph.particles.status.frame, id, this.graph.connectedEdges(id));
  }
  private renderInspector(): void {
    const model = this.draft.model; const index = model.components.findIndex(component => component.id === this.selected); const component = model.components[index]!;
    this.componentSelect.value = component.id; this.inspectorHeading.textContent = `${component.label} — ${kindLabels[component.kind]}`;
    const form = new ParameterForm('Component parameters', changes => this.apply(changes), () => { this.renderInspector(); this.dirtyChanged(); }, () => this.dirtyChanged(), path => valueAt(this.draft.original, path));
    for (const [key, value] of Object.entries(component.config)) {
      const path = `/components/${index}/config/${key}`;
      if (component.kind === 'message-consumer' && key === 'queueCapacity') form.note('Waiting capacity: 0 (fixed).');
      else if (typeof value === 'number') form.numeric(path, value);
      else if (value && typeof value === 'object' && 'kind' in value) form.distribution(path, value as Distribution, key === 'processing' ? 'Processing' : key === 'routingLatency' ? 'Routing' : 'Publish acknowledgement');
      else form.note(`${key}: ${Array.isArray(value) ? value.join(', ') : String(value)}`);
    }
    if (component.kind === 'cache') form.note('Hit ratio is fixed and independent for every lookup. No cache keys, TTL, eviction, or warm-up are modeled.');
    if (component.kind === 'message-consumer') form.note('Waiting remains at the broker; Consumer waiting capacity must be zero.');
    if (component.kind === 'event-stream') form.note('Simplified partitions and static owners only. Lag means backlog plus in flight, not Kafka offset lag. Replication, commits, and rebalancing are not modeled.');
    this.componentForm = form; this.inspectorFormHost.replaceChildren(form.node); form.lock(this.hasRun);
    this.renderInspectorNotes();
  }
  private renderInspectorNotes(): void {
    const model = this.draft.model; const index = model.components.findIndex(component => component.id === this.selected); const component = model.components[index]!;
    this.inspectorNotes.replaceChildren();
    const handler = model.flows.find(flow => flow.entryComponentId === component.id);
    if (handler) {
      const list = (steps: Step[]): HTMLOListElement => {
        const ordered = element('ol');
        for (const step of steps) {
          const item = element('li', `${step.kind} → ${step.targetId}`);
          if (step.kind === 'cache' && step.missSteps.length) item.append(element('p', 'On cache miss:'), list(step.missSteps));
          ordered.append(item);
        }
        return ordered;
      };
      this.inspectorNotes.append(element('h3', 'Sequential handler steps'), list(handler.steps));
    }
    const prefix = `/components/${index}`;
    const claims = model.claims.filter(claim => claim.path === '' || claim.path === prefix || claim.path.startsWith(`${prefix}/`));
    const evidence = element('ul');
    claims.slice(0, 50).forEach(claim => evidence.append(element('li', `${claim.classification}: ${claim.note} (${claim.sourceIds.join(', ') || 'no source'})`)));
    if (!claims.length) evidence.append(element('li', 'No node-specific evidence is recorded.'));
    this.inspectorNotes.append(element('h3', 'Evidence'), evidence);
    const assumptions = element('ul'); model.assumptions.slice(0, 50).forEach(assumption => assumptions.append(element('li', `${assumption.text} Impact: ${assumption.impact} ${assumption.accepted ? 'Accepted.' : 'Not accepted.'}`)));
    this.inspectorNotes.append(element('h3', 'Assumptions'), assumptions);
    if (claims.length > 50 || model.assumptions.length > 50) this.inspectorNotes.append(element('p', 'The inspector shows the first 50 items. Exported JSON contains the full evidence and assumption lists.'));
  }
  private reset(): void {
    this.importGeneration++; this.importing = false;
    this.previewEnabled = false; this.graph.particles.reset();
    this.hasRun = false; this.result = undefined; this.results.clear(); this.progress.value = 0;
    this.renderParameters(); this.renderInspector(); this.controller.reset(); this.announce('Simulation reset with the current draft and seed.');
  }
  private updateControls(): void {
    const state = this.controller.state;
    this.run.disabled = this.importing || this.pending() || !['ready', 'completed', 'cancelled', 'limit-exceeded', 'stopping'].includes(state);
    this.pause.disabled = state !== 'running'; this.resume.disabled = state !== 'paused'; this.stop.disabled = !['running', 'pausing', 'paused'].includes(state) && this.graph?.particles.status.state !== 'playing';
    this.exportModel.disabled = this.importing || this.pending(); this.exportResults.disabled = !this.result;
    this.importInput.disabled = this.hasRun || this.importing; this.parameterForm?.lock(this.hasRun || this.importing); this.componentForm?.lock(this.hasRun || this.importing);
    this.workloadSelect.disabled = this.hasRun || this.importing;
  }
  private workerUpdate(state: ViewerState, message?: WorkerResponse): void {
    if (this.disposed) return;
    const unfinished = message?.type === 'COMPLETED' && (message.result.http.unfinished > 0 || message.result.e2e.unfinished > 0);
    const label = unfinished && state === 'completed' ? 'Drain ended — unfinished work remains' : stateLabels[state]; if (this.status.textContent !== label) this.status.textContent = label;
    this.status.dataset['state'] = state;
    if (message?.type === 'PROGRESS') this.progress.value = message.fraction;
    if (message?.type === 'SNAPSHOT' || message?.type === 'PAUSED') this.graph.snapshot(message.snapshot);
    if (message?.type === 'COMPLETED' || message?.type === 'CANCELLED') { this.result = message.result; this.results.set(message.result); this.graph.snapshot(message.result.snapshots.at(-1)!); this.progress.value = message.result.status === 'completed' ? 1 : this.progress.value; }
    if (state === 'error') this.announce(message?.type === 'ERROR' ? this.diagnostics(message.diagnostics) : 'A Web Worker could not start. Simulation requires Web Worker support.');
    this.updateControls();
  }
  private visualizationUpdate(receipt: VisualizationReceipt): void {
    if (this.disposed || !this.graph) return;
    if (receipt.status === 'ready') {
      try {
        if (receipt.data.modelHash !== this.draft.hash) throw new Error('Stale replay model.');
        this.graph.particles.load(receipt.data, this.previewEnabled);
        if (!this.previewEnabled) this.graph.particles.stop();
      } catch { this.graph.particles.reset(); this.flowNote.textContent = 'Edge replay unavailable. Final Metrics remain available.'; }
    } else {
      this.graph.particles.reset();
      if (receipt.status === 'receiving') this.flowNote.textContent = 'Preparing sampled edge replay. Final Metrics are ready.';
      if (receipt.status === 'unavailable') this.flowNote.textContent = 'Edge replay unavailable. Final Metrics remain available.';
    }
  }
  private flowUpdate(status: ParticleStatus): void {
    if (this.disposed) return;
    if (status.timeline) {
      this.replay.setData(status.timeline.data);
      const state = this.replay.update(status.reducedMotion ? undefined : status.frame, this.selected, this.graph.connectedEdges(this.selected));
      if (state) this.graph.replay(state);
    } else { this.replay.clear(); this.graph?.clearReplay(); }
    const coverage = status.timeline?.coverage;
    const omitted = coverage ? coverage.gappedCues + coverage.capOmissions + coverage.invalidCues : 0;
    const partial = Boolean(coverage && (coverage.sourceOmittedEvents || omitted || coverage.invalidRoots || status.geometryFaults));
    this.flowNote.dataset['state'] = status.state; this.flowNote.dataset['active'] = String(status.active); this.flowNote.dataset['pooled'] = String(status.pooled);
    this.flowNote.dataset['virtualUs'] = String(status.frame?.timeUs ?? 0); this.flowNote.dataset['presentationMs'] = String(status.frame?.presentationMs ?? 0);
    this.flowNote.dataset['omittedCues'] = String(omitted);
    this.flowNote.textContent = status.reducedMotion ? 'Motion reduced. Final Metrics remain available.' : status.timeline ? `Edge replay ${status.state} · virtual ${((status.frame?.timeUs ?? 0) / 1000).toFixed(1)} ms · ${status.active} active ${status.active === 1 ? 'particle' : 'particles'}. ${partial ? 'Partial display coverage; Metrics include all work.' : 'Observed, sampled event cues.'}` : 'Edge replay starts after calculation.';
    this.updateControls();
  }
  private diagnostics(items: Diagnostic[]): string { return items.slice(0, 3).map(item => `${item.path || '/'}: ${item.message}`).join(' '); }
  private async importModel(): Promise<void> {
    const file = this.importInput.files?.[0]; if (!file || this.hasRun) return;
    const generation = ++this.importGeneration; this.importing = true; this.updateControls();
    try {
      if (file.size > LIMITS.inputBytes) { this.announce('Import rejected: the model exceeds 5 MiB.'); return; }
      const bytes = new Uint8Array(await file.arrayBuffer());
      if (generation !== this.importGeneration || this.hasRun) return;
      const result = this.draft.import(bytes);
      if (!result.ok) { this.announce(`Import rejected. ${this.diagnostics(result.diagnostics)}`); return; }
      this.currentText = new TextDecoder('utf-8', { fatal: true }).decode(bytes); this.hasRun = false; this.result = undefined; this.results.clear(); this.renderModel(); this.controller.configure(result.model);
      this.announce('Model imported. Review its approval status and assumptions before running.'); this.title.focus();
    } catch { this.announce('Import rejected: the file could not be read as UTF-8 JSON.'); }
    finally { if (generation === this.importGeneration) { this.importing = false; this.importInput.value = ''; this.updateControls(); } }
  }
  private exportArchitecture(): void {
    if (this.pending()) return;
    const checked = parseArchitecture(this.currentText);
    if (!checked.ok || canonicalJson(checked.model) !== canonicalJson(this.draft.model) || modelHash(checked.model) !== this.draft.hash) { this.announce('Export blocked: current model integrity check failed.'); return; }
    download('architecture.json', this.currentText);
  }
}

export function startViewer(root: HTMLElement, model: unknown, workerSource: string, integrity?: Integrity): { dispose: () => void } {
  try { return new Viewer(root, model, workerSource, integrity); }
  catch { root.replaceChildren(element('h1', 'pSim'), element('p', 'The embedded model is invalid or its integrity check failed. Simulation is blocked.')); return { dispose() {} }; }
}
