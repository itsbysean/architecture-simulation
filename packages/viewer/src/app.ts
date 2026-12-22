import { localize } from './localize';
import { canonicalJson, fileHash, LIMITS, modelHash, parseArchitecture } from '@architecture-simulation/contract';
import type { Diagnostic, Distribution, SimulationResult, Step } from '@architecture-simulation/contract';
import { WorkerController } from './controller';
import { button, download, element } from './dom';
import { componentField, ParameterForm } from './forms';
import type { Change } from './forms';
import { GraphView, kindLabels, connections } from './graph';
import { DraftModel, valueAt } from './model';
import { ResultsView } from './results-view';
import type { ViewerState, WorkerResponse } from './protocol';
import type { VisualizationReceipt } from './visualization-transport';
import type { ParticleStatus } from './particle-renderer';
import { PLAYBACK_SPEEDS } from './particle-renderer';
import type { PlaybackSpeed } from './particle-renderer';
import { ReplayView } from './replay-view';
import { firstSignal } from './run-summary';
import { StudioWorkspace } from './workspace';
import { componentIcon } from './icons';
import { InspectorView } from './inspector-view';
import { disclosure, liveMetrics } from './metric-ui';
import { playbackAction } from './playback-presentation';

export interface Integrity { text: string; fileHash: string; modelHash: string }
const stateLabels: Record<ViewerState, string> = { loading: 'Starting Worker…', ready: 'Ready', running: 'Running', pausing: 'Pausing…', paused: 'Paused', stopping: 'Stopping…', completed: 'Completed', cancelled: 'Cancelled — partial results', 'limit-exceeded': 'Limit reached — partial results', error: 'Worker error — simulation unavailable' };

function assumptionItem({ text, impact, accepted }: { text: string; impact: string; accepted: boolean }): HTMLElement {
  const item = element('li');
  const description = element('span', text);
  const effect = element('span', impact);
  description.translate = effect.translate = false;
  item.append(description, ' Impact: ', effect, accepted ? ' Accepted.' : ' Not accepted.');
  return item;
}

export class Viewer {
  private readonly interactions = new AbortController();
  private readonly workspace = new StudioWorkspace();
  private readonly explorer = element('ul', undefined, 'component-explorer');
  private readonly approval = element('span', '', 'approval-badge');
  private readonly version = element('span', '', 'toolbar-version');
  private readonly clocks = liveMetrics({
    virtual: 'Virtual time', saved: 'Saved state', ordinal: 'Saved event ordinal',
    elapsed: 'Playback elapsed', total: 'Playback duration', speed: 'Speed', active: 'Active particles'
  }, 'playback-time');
  private readonly timeRange = element('p', '', 'hint');
  private readonly playbackBadge = element('span', 'Replay not prepared', 'playback-badge');
  private readonly assumptionsNotes = element('ul');
  private readonly workloadRow = element('div');
  private readonly navViews = new Map<string, HTMLElement>();
  private readonly navButtons = new Map<string, HTMLButtonElement>();
  private navigation = 'Overview';
  private readonly draft: DraftModel;
  private readonly controller: WorkerController;
  private graph!: GraphView;
  private readonly results = new ResultsView(() => this.exportResults.click());
  private readonly inspectorView = new InspectorView();
  private readonly componentConfiguration = element('details');
  private readonly inspectorTechnical = element('details');
  private readonly inspectorEvidence = element('details');
  private readonly contextual = this.control('Play', () => { const action = this.contextual.dataset['action']; (action === 'pause' ? this.pause : action === 'resume' ? this.resume : this.play).click(); });
  private readonly replay = new ReplayView(id => this.selectEdge(id));
  private readonly zoomLevel = element('output', '100%', 'zoom-level');
  private readonly edgeSelection = element('p', '', 'edge-selection');
  private result: SimulationResult | undefined;
  private selected: string;
  private workload = 0;
  private hasRun = false;
  private disposed = false;
  private replayIntent: 'play' | 'pause' | 'ready' | 'stop' = 'ready';
  private importing = false;
  private importGeneration = 0;
  private currentText: string;
  private readonly originalText: string;
  private readonly status = element('p', 'Starting Worker…', 'run-state');
  private readonly notice = element('p', '', 'notice');
  private readonly title = element('h2');
  private readonly modelName = element('p', '', 'model-fullname');
  private readonly metadata = element('p', '', 'model-metadata');
  private readonly hashes = element('code');
  private readonly sourceNotes = element('div');
  private readonly progress = element('progress');
  private readonly parameters = element('section', undefined, 'parameters-panel');
  private readonly inspector = element('aside', undefined, 'inspector-panel');
  private readonly diagram = element('div', undefined, 'diagram-scroll');
  private readonly flowNote = element('p', 'Edge replay starts after calculation.', 'flow-note');
  private readonly playbackState = element('p', 'Replay not prepared.', 'playback-state');
  private readonly playbackProgress = element('progress', undefined, 'playback-progress');
  private readonly quickTraffic = element('div', undefined, 'quick-traffic');
  private readonly clientLegend = element('p', 'Client combines all HTTP workloads. Its rate follows the configured traffic. Awaiting, Succeeded and Failed use saved HTTP counts. Final HTTP p95 covers successful responses over the run.', 'diagram-legend');
  private readonly rate = element('input');
  private readonly rateLabel = element('label');
  private readonly rateValue = element('output');
  private readonly resetRun = this.control('Reset', () => { this.reset(); this.rate.focus({ preventScroll: true }); });
  private readonly signal = this.control('', () => {
    const id = this.signal.dataset['component'];
    if (id) { this.select(id); this.graph.reveal(id); this.workspace.reveal('inspector'); }
  }, 'run-signal');
  private readonly speedSelect = element('select');
  private readonly motionSelect = element('select');
  private readonly motionPreference = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : undefined;
  private readonly visibilityListener = (): void => { if (!this.disposed) this.graph?.particles.visibilityChanged(); };
  private readonly motionListener = (): void => { if (!this.disposed) this.graph?.particles.policyChanged(); };
  private readonly workloadSelect = element('select');
  private readonly componentSelect = element('select');
  private readonly parameterFormHost = element('div');
  private readonly inspectorFormHost = element('div');
  private readonly inspectorHeading = element('h3');
  private readonly inspectorNotes = element('div');
  private parameterForm: ParameterForm | undefined;
  private componentForm: ParameterForm | undefined;
  private readonly importInput = element('input');
  private readonly exportModel = this.control('Export architecture JSON', () => this.exportArchitecture());
  private readonly exportResults = this.control('Export results JSON', () => { if (this.result) download('results.json', canonicalJson(this.result)); });
  private readonly run = this.control('Run', () => {
    if (this.disposed || this.pending()) return;
    this.graph.particles.reset(); this.replayIntent = 'play';
    this.hasRun = true; this.result = undefined; this.clearResults(); this.inspectorView.setResult(undefined); this.controller.run();
    if (!this.contextual.hidden && !this.contextual.disabled) this.contextual.focus({ preventScroll: true });
  }, 'primary');
  private readonly play = this.control('Play', () => { this.replayIntent = 'play'; this.graph.particles.play(); });
  private readonly pause = this.control('Pause', () => { this.replayIntent = 'pause'; this.controller.pause(); this.graph.particles.pause(); this.updatePlaybackState(this.graph.particles.status); this.updateControls(); });
  private readonly resume = this.control('Resume', () => { this.replayIntent = 'play'; this.controller.resume(); this.graph.particles.play(); this.updatePlaybackState(this.graph.particles.status); this.updateControls(); });
  private readonly resetPlayback = this.control('Reset playback', () => { this.replayIntent = 'ready'; this.graph.particles.rewind(); });
  private readonly showResults = this.control('Show results', () => { this.replayIntent = 'ready'; this.graph.particles.showResults(); this.workspace.reveal('results'); });
  private readonly stop = this.control('Stop', () => { this.replayIntent = 'stop'; this.graph.particles.stop(); this.controller.cancel(); });

  constructor(private readonly root: HTMLElement, input: unknown, workerSource: string, integrity?: Integrity) {
    if (integrity) {
      const parsed = parseArchitecture(integrity.text);
      if (!parsed.ok || fileHash(integrity.text) !== integrity.fileHash || modelHash(parsed.model) !== integrity.modelHash || canonicalJson(parsed.model) !== canonicalJson(input)) throw new Error('Embedded model integrity check failed.');
    }
    this.draft = new DraftModel(input); this.selected = this.draft.model.components[0].id;
    this.originalText = integrity?.text ?? canonicalJson(this.draft.original); this.currentText = this.originalText;
    this.controller = new WorkerController(workerSource, (state, message) => this.workerUpdate(state, message), undefined, receipt => this.visualizationUpdate(receipt));
    this.build(); this.clearResults(); this.renderModel();
    this.workspace.toolbar.querySelector('.run-controls')!.before(localize(root, this.interactions.signal));
    this.workspace.mount();
    document.addEventListener('visibilitychange', this.visibilityListener); this.motionPreference?.addEventListener('change', this.motionListener);
    this.controller.configure(this.draft.model);
  }
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true; this.importGeneration++;
    document.removeEventListener('visibilitychange', this.visibilityListener); this.motionPreference?.removeEventListener('change', this.motionListener);
    this.workspace.dispose(); this.interactions.abort();
    this.graph.dispose(); this.controller.dispose(); this.replay.dispose(); this.inspectorView.dispose(); this.results.dispose();
    for (const key of Object.keys(this.flowNote.dataset)) delete this.flowNote.dataset[key];
    this.flowNote.dataset['state'] = 'disposed'; this.flowNote.textContent = 'Replay ended.';
    this.playbackState.dataset['state'] = 'disposed'; this.playbackState.textContent = 'Playback disposed.'; this.playbackProgress.value = 0; this.clocks.update();
    this.root.querySelectorAll<HTMLButtonElement | HTMLInputElement | HTMLSelectElement>('button,input,select').forEach(control => { control.disabled = true; });
  }
  private pending(): boolean { return Boolean(this.parameterForm?.dirty || this.componentForm?.dirty); }
  private control(text: string, action: () => void, className?: string): HTMLButtonElement {
    const control = button(text, () => {
      if (this.disposed) return;
      action();
      const menu = control.closest<HTMLDetailsElement>('.toolbar-menu');
      if (menu?.open) { menu.open = false; menu.querySelector('summary')?.focus(); }
    }, className, this.interactions.signal);
    return control;
  }
  private announce(text: string): void { this.notice.dataset['pending'] = String(text.startsWith('Changes pending.')); if (this.notice.textContent !== text) this.notice.textContent = text; }
  private build(): void {
    const licenses = this.root.querySelector('.licenses') ?? document.querySelector('body > .licenses');
    this.root.replaceChildren();
    if (this.root.tagName !== 'MAIN') this.root.setAttribute('role', 'main');
    const skip = element('a', 'Skip to Architecture', 'skip-link'); skip.href = '#diagram-title';
    const header = this.workspace.toolbar; header.setAttribute('role', 'group'); header.setAttribute('aria-label', 'Simulation toolbar');
    const brand = element('h1', 'Architecture Simulation Studio', 'product-brand');
    this.title.id = 'model-title'; this.title.tabIndex = -1;
    const modelHeading = element('div', undefined, 'model-heading'); modelHeading.append(this.title, this.version);
    const controls = element('div', undefined, 'run-controls');
    this.run.id = 'run'; this.pause.id = 'pause'; this.resume.id = 'resume'; this.stop.id = 'stop';
    this.play.id = 'play'; this.resetPlayback.id = 'reset-playback'; this.showResults.id = 'show-results';
    const reset = this.control('Reset Simulation', () => this.reset()); reset.id = 'reset';
    const restore = this.control('Restore Original Model', () => { this.importGeneration++; this.importing = false; this.draft.restore(); this.currentText = this.originalText; this.hasRun = false; this.result = undefined; this.clearResults(); this.inspectorView.setResult(undefined); this.renderModel(); this.controller.configure(this.draft.model); this.announce('Original model restored.'); });
    const speedLabel = element('label', 'Speed'); speedLabel.htmlFor = 'playback-speed'; this.speedSelect.id = speedLabel.htmlFor; this.speedSelect.setAttribute('aria-label', 'Playback speed');
    for (const speed of PLAYBACK_SPEEDS) { const option = element('option', `${speed}×`); option.value = String(speed); this.speedSelect.append(option); } this.speedSelect.value = '1';
    this.speedSelect.addEventListener('change', () => this.graph.particles.setSpeed(Number(this.speedSelect.value) as PlaybackSpeed), { signal: this.interactions.signal });
    const speedField = element('div', undefined, 'toolbar-speed'); speedField.append(speedLabel, this.speedSelect);
    this.contextual.id = 'playback-action'; this.contextual.dataset['action'] = 'play';
    this.resetRun.id = 'reset-run';
    this.contextual.classList.add('primary');
    controls.append(this.run, this.contextual, this.resetRun, speedField, this.showResults);
    const exports = element('details', undefined, 'toolbar-menu'); exports.append(element('summary', 'Export'));
    const exportBody = element('div', undefined, 'menu-body'); exportBody.append(this.exportModel, this.exportResults); exports.append(exportBody);
    this.exportModel.id = 'export-model'; this.exportResults.id = 'export-results';
    const more = element('details', undefined, 'toolbar-menu'); more.append(element('summary', 'More'));
    const moreBody = element('div', undefined, 'menu-body'); more.append(moreBody);
    const importLabel = element('label', 'Import architecture JSON'); this.importInput.type = 'file'; this.importInput.id = 'import-model'; this.importInput.name = 'architecture'; this.importInput.accept = '.json,application/json'; importLabel.htmlFor = this.importInput.id;
    this.importInput.addEventListener('change', () => { void this.importModel(); }, { signal: this.interactions.signal });
    const motionLabel = element('label', 'Motion'); motionLabel.htmlFor = 'playback-motion'; this.motionSelect.id = motionLabel.htmlFor;
    for (const [value, text] of [['system', 'Use system preference'], ['off', 'Off — static final state']]) { const option = element('option', text); option.value = value!; this.motionSelect.append(option); }
    this.motionSelect.addEventListener('change', () => this.graph.particles.setMotionOff(this.motionSelect.value === 'off'), { signal: this.interactions.signal });
    if (licenses) moreBody.append(licenses);
    const motionHelp = element('p', 'OS reduced motion always takes priority. Off also disables movement. Turning motion back on requires explicit Replay.', 'hint'); motionHelp.id = 'motion-help'; this.motionSelect.setAttribute('aria-describedby', motionHelp.id);
    moreBody.append(this.stop, this.resetPlayback, reset, restore, importLabel, this.importInput, motionLabel, this.motionSelect, motionHelp, element('p', 'Architecture Simulation uses deterministic model assumptions. No target-system traffic is generated.', 'hint'));
    // Native disclosures retain all controls without adding a menu framework or another state store.
    for (const menu of [exports, more, this.results.sectionMenu]) menu.addEventListener('toggle', () => { if (menu.open) for (const other of [exports, more, this.results.sectionMenu]) if (other !== menu) other.open = false; }, { signal: this.interactions.signal });
    this.root.addEventListener('click', event => {
      if (!(event.target instanceof Node)) return;
      for (const menu of [exports, more, this.results.sectionMenu]) if (menu.open && !menu.contains(event.target)) { const focusInside = menu.contains(document.activeElement); menu.open = false; if (focusInside) menu.querySelector('summary')?.focus({ preventScroll: true }); }
    }, { signal: this.interactions.signal });
    for (const menu of [exports, more, this.results.sectionMenu]) {
      menu.addEventListener('keydown', event => { if (event.key === 'Escape' && menu.open) { event.preventDefault(); event.stopPropagation(); menu.open = false; menu.querySelector('summary')?.focus(); } }, { signal: this.interactions.signal });
    }
    this.notice.setAttribute('role', 'status');
    header.append(brand, modelHeading, this.approval, controls, exports, more, this.workspace.launchers, this.notice);

    const left = this.workspace.body('sidebar');
    const navigation = element('nav', undefined, 'simulation-navigation'); navigation.setAttribute('aria-label', 'Simulation');
    const overview = element('section', undefined, 'model-overview'); overview.append(element('h3', 'Model'), this.metadata);
    const modelDetails = element('details'); modelDetails.append(element('summary', 'Model details'), this.modelName, element('p', 'Results simulate supplied assumptions. They are not measurements or performance guarantees.', 'hint'));
    const integrity = element('details'); integrity.append(element('summary', 'Model hashes and versions'), this.hashes, element('p', 'Approval metadata comes from the model file; it is not a cryptographic signature.', 'hint')); modelDetails.append(integrity); overview.append(modelDetails);
    const assumptions = element('section'); const notes = element('details'); notes.append(element('summary', 'Sources and model limitations'), this.sourceNotes); assumptions.append(element('h3', 'Assumptions'), this.assumptionsNotes, notes);
    for (const [name, view] of [['Overview', overview], ['Traffic & Workload', this.parameters], ['Configuration', this.parameters], ['Assumptions', assumptions]] as const) {
      const navButton = this.control(name, () => this.navigate(name)); navButton.setAttribute('aria-controls', name === 'Overview' ? 'simulation-overview' : name === 'Assumptions' ? 'simulation-assumptions' : 'simulation-parameters');
      navigation.append(navButton); this.navButtons.set(name, navButton); this.navViews.set(name, view);
    }
    overview.id = 'simulation-overview'; assumptions.id = 'simulation-assumptions'; this.parameters.id = 'simulation-parameters';
    const workloadLabel = element('label', 'Request flow'); this.workloadSelect.id = 'workload-select'; workloadLabel.htmlFor = this.workloadSelect.id;
    this.workloadSelect.addEventListener('change', () => {
      if (this.parameterForm?.dirty) { this.workloadSelect.value = String(this.workload); this.announce('Apply or discard traffic changes before switching workloads.'); return; }
      this.workload = Number(this.workloadSelect.value); this.renderParameters();
    }, { signal: this.interactions.signal });
    this.workloadRow.append(workloadLabel, this.workloadSelect); this.parameters.append(this.workloadRow, this.parameterFormHost);
    const components = element('section'); components.append(element('h3', 'Components'), this.explorer);
    this.explorer.addEventListener('click', event => {
      const target = event.target instanceof Element ? event.target.closest<HTMLButtonElement>('button[data-explorer-id]') : null;
      if (!target || !this.explorer.contains(target) || this.disposed) return;
      this.select(target.dataset['explorerId']!); this.graph.reveal(this.selected); this.workspace.reveal('inspector');
    }, { signal: this.interactions.signal });
    left.append(navigation, this.parameters, assumptions, components, overview);

    const central = this.workspace.canvas; const diagramTitle = element('h2', 'Architecture'); diagramTitle.id = 'diagram-title'; diagramTitle.tabIndex = -1;
    this.status.id = 'run-state'; this.status.setAttribute('role', 'status');
    this.progress.max = 1; this.progress.value = 0; this.progress.setAttribute('aria-label', 'Simulation progress');
    const canvasHeading = element('div', undefined, 'canvas-heading'); canvasHeading.append(diagramTitle, this.status, this.progress);
    const canvasBar = element('div', undefined, 'canvas-bar');
    const details = element('details', undefined, 'canvas-disclosure'); details.append(element('summary', 'Playback details'));
    const detailBody = element('div', undefined, 'menu-body playback-details');
    const help = element('p', 'Run calculates. Play/Replay and Reset playback reuse the prepared data. Final Metrics are ready after calculation; Show results completes only the replay and shows final component state. Fast playback can pass cues between frames. No sampled movement does not mean idle.', 'hint'); help.id = 'playback-help';
    for (const control of [this.contextual, this.resetPlayback, this.showResults, this.speedSelect]) control.setAttribute('aria-describedby', help.id);
    this.playbackState.id = 'playback-state'; this.playbackBadge.setAttribute('role', 'status');
    this.clocks.node.id = 'playback-time'; this.playbackProgress.id = 'playback-progress'; this.playbackProgress.max = 1; this.playbackProgress.value = 0; this.playbackProgress.setAttribute('aria-label', 'Playback progress');
    this.flowNote.id = 'flow-replay';
    const guide = element('details');
    guide.append(element('summary', 'How to read playback'), this.timeRange, help,
      element('p', 'Solid lines show synchronous calls or publish acknowledgements. Dashed lines show asynchronous delivery. × N total counts failures so far. Select a line to inspect it.', 'diagram-legend'),
      this.clientLegend,
      element('p', 'Filled arrows show requests and publishes. Hollow arrows show responses and acknowledgements. Diamonds: async delivery. X: failed return. Movement is stretched for display, not latency. Node counts use the saved aggregate time above. Red flags mark full capacity or local waiting. Counts below each shape show saved state; cumulative outcomes are labelled separately. Metrics remain final calculation values. Stop ends the preview.', 'diagram-legend'));
    detailBody.append(this.playbackState, this.playbackProgress, this.clocks.node, this.flowNote, this.replay.summary, guide);
    details.append(detailBody);
    const camera = element('div', undefined, 'canvas-camera');
    this.zoomLevel.setAttribute('aria-label', 'Canvas zoom');
    camera.append(this.control('Fit', () => this.graph.fit()), this.control('−', () => this.graph.zoom(.8)), this.zoomLevel, this.control('+', () => this.graph.zoom(1.25)), this.control('100%', () => this.graph.actualSize()));
    camera.querySelectorAll('button')[1]!.setAttribute('aria-label', 'Zoom out'); camera.querySelectorAll('button')[2]!.setAttribute('aria-label', 'Zoom in');
    camera.querySelectorAll('button')[0]!.setAttribute('aria-label', 'Fit to view'); camera.querySelectorAll('button')[3]!.setAttribute('aria-label', 'Actual size 100%');
    this.rate.type = 'range'; this.rate.id = 'quick-rate'; this.rate.min = '0'; this.rate.step = 'any';
    this.rateLabel.htmlFor = this.rate.id; this.rateValue.htmlFor.add(this.rate.id);
    this.rate.addEventListener('input', () => this.displayRate(), { signal: this.interactions.signal });
    this.rate.addEventListener('change', () => this.commitRate(), { signal: this.interactions.signal });
    this.quickTraffic.append(this.rateLabel, this.rate, this.rateValue);
    this.signal.hidden = true;
    canvasHeading.append(this.quickTraffic, camera);
    canvasBar.append(this.playbackBadge, this.signal, details);
    this.diagram.setAttribute('aria-labelledby', diagramTitle.id); this.diagram.tabIndex = 0; this.diagram.setAttribute('role', 'group');
    central.append(canvasHeading, canvasBar, this.diagram);

    const componentLabel = element('label', 'Component'); this.componentSelect.id = 'component-select'; componentLabel.htmlFor = this.componentSelect.id;
    this.componentSelect.addEventListener('change', () => this.select(this.componentSelect.value), { signal: this.interactions.signal });
    this.componentConfiguration.className = 'inspector-configuration'; this.componentConfiguration.append(element('summary', 'Configuration'), this.inspectorFormHost);
    this.inspectorTechnical.className = 'inspector-technical'; this.inspectorTechnical.append(element('summary', 'Detailed counters and sampled events'), this.edgeSelection, this.replay.inspector);
    this.inspectorEvidence.append(element('summary', 'Sources and assumptions'), this.inspectorNotes);
    this.inspector.append(disclosure('Select component', componentLabel, this.componentSelect), this.inspectorHeading, this.inspectorView.node, this.componentConfiguration, this.inspectorTechnical, this.inspectorEvidence);
    this.workspace.body('inspector').append(this.inspector);
    this.workspace.header('results').insertBefore(this.results.controls, this.workspace.header('results').lastElementChild);
    this.workspace.body('results').append(this.results.node);
    this.root.append(skip, this.workspace.node); this.navigate('Overview');
  }
  private navigate(name: string): void {
    if (this.disposed) return;
    this.navigation = name;
    for (const view of new Set(this.navViews.values())) view.hidden = true;
    this.navViews.get(name)!.hidden = false;
    for (const [key, control] of this.navButtons) { if (key === name) control.setAttribute('aria-current', 'page'); else control.removeAttribute('aria-current'); }
    this.parameterFormHost.dataset['view'] = name === 'Traffic & Workload' ? 'traffic' : 'configuration';
    this.workloadRow.hidden = name !== 'Traffic & Workload' || !this.draft.model.workloads.length;
  }
  private renderExplorer(): void {
    this.explorer.replaceChildren();
    for (const component of [...this.draft.model.components].sort((a, b) => a.id < b.id ? -1 : 1)) {
      const row = element('li'); const control = element('button', undefined, `explorer-item kind-${component.kind}`); control.type = 'button';
      control.dataset['explorerId'] = component.id; control.setAttribute('aria-label', `${component.label} (${kindLabels[component.kind]})`);
      control.append(componentIcon(component.kind), element('span', component.label)); row.append(control); this.explorer.append(row);
    }
    this.updateExplorer();
  }
  private updateExplorer(): void {
    for (const item of this.explorer.querySelectorAll<HTMLButtonElement>('button')) item.setAttribute('aria-pressed', String(item.dataset['explorerId'] === this.selected));
  }
  private renderModel(): void {
    const model = this.draft.model;
    if (!model.components.some(component => component.id === this.selected)) this.selected = model.components[0].id;
    this.workload = Math.max(0, Math.min(this.workload, model.workloads.length - 1));
    this.quickTraffic.hidden = !model.workloads.length;
    this.clientLegend.hidden = !model.workloads.length;
    this.workloadRow.hidden = this.navigation !== 'Traffic & Workload' || !model.workloads.length;
    this.workloadSelect.replaceChildren(); model.workloads.forEach((workload, index) => { const option = element('option', workload.id); option.value = String(index); this.workloadSelect.append(option); }); this.workloadSelect.value = String(this.workload);
    this.componentSelect.replaceChildren(); for (const component of [...model.components].sort((a, b) => a.id < b.id ? -1 : 1)) { const option = element('option', `${component.label} (${kindLabels[component.kind]})`); option.value = component.id; this.componentSelect.append(option); }
    this.inspectorView.configure(model);
    this.graph?.dispose(); this.edgeSelection.textContent = ''; this.replayIntent = 'ready';
    this.graph = new GraphView(model, id => { this.select(id); this.workspace.inspectSelection(); }, status => this.flowUpdate(status), (id, from) => { if (this.selectEdge(id, from) && id) this.workspace.inspectSelection(); }); this.diagram.replaceChildren(this.graph.node); this.graph.mount(this.diagram, scale => { this.zoomLevel.textContent = `${Math.round(scale * 1000) / 10}%`; }); this.graph.select(this.selected);
    if (this.diagram.clientWidth >= 620 && model.components.length <= 12) this.graph.fit();
    if (this.graph.overlaps) this.announce('Supplied positions overlap larger cards. Use Explorer and Inspector; positions are preserved.');
    this.graph.particles.setSpeed(Number(this.speedSelect.value) as PlaybackSpeed); this.graph.particles.setMotionOff(this.motionSelect.value === 'off');
    this.sourceNotes.replaceChildren();
    const sources = element('ul', undefined, 'model-source');
    for (const source of model.sources.slice(0, 50)) sources.append(element('li', source.kind === 'repository' ? `${source.repoAlias}/${source.path} · lines ${source.startLine ?? '?'}–${source.endLine ?? '?'} · revision ${source.revision ?? 'unavailable'} · SHA-256 ${source.contentHash}` : `${source.kind}: ${source.statement}`));
    const limitations = element('ul', undefined, 'model-source'); for (const text of model.limitations.slice(0, 50)) limitations.append(element('li', text));
    this.sourceNotes.append(element('h3', 'Sources'), sources, element('h3', 'Limitations'), limitations);
    if (model.sources.length > 50 || model.limitations.length > 50) this.sourceNotes.append(element('p', 'The first 50 items are shown. Exported JSON retains all items.'));
    this.assumptionsNotes.replaceChildren();
    for (const assumption of model.assumptions.slice(0, 50)) this.assumptionsNotes.append(assumptionItem(assumption));
    if (model.assumptions.length > 50) this.assumptionsNotes.append(element('li', 'The first 50 assumptions are shown. Exported JSON retains all items.'));
    this.renderExplorer(); this.renderMetadata(); this.renderParameters(); this.renderInspector(); this.updateControls();
  }
  private renderMetadata(): void {
    const model = this.draft.model; this.title.textContent = model.title; this.modelName.textContent = model.title;
    document.title = `${model.title} | Architecture Simulation Studio`;
    this.metadata.textContent = `Model v${model.modelVersion} · ${model.workloads.length ? 'Traffic' : 'Duration'} ${model.simulation.durationMs} ms`;
    this.metadata.dataset['review'] = model.review.status;
    this.approval.textContent = model.review.status === 'approved' ? '✓ Approved model' : '○ Draft · UNREVIEWED';
    this.approval.dataset['review'] = model.review.status; this.version.textContent = `v${model.modelVersion}`;
    this.hashes.textContent = `Model SHA-256: ${this.draft.hash}\nJSON SHA-256: ${fileHash(this.currentText)}\nSchema ${model.schemaVersion} · Engine ${model.engine.version} · Math ${model.engine.mathVersion}`;
  }
  private apply(changes: Change[]): { ok: boolean; message?: string; paths?: string[] } {
    if (this.disposed) return { ok: false, message: 'Viewer disposed.' };
    const result = this.draft.apply(changes);
    if (!result.ok) return { ok: false, message: result.diagnostics[0]?.message ?? 'Invalid model.', paths: result.diagnostics.map(item => item.path) };
    if (result.changed) {
      this.syncRate(); this.currentText = canonicalJson(result.model); this.result = undefined; this.clearResults(); this.inspectorView.setResult(undefined); this.renderMetadata(); this.renderInspectorNotes(); this.controller.configure(result.model);
      this.graph.updatePresentationModel(result.model); this.inspectorView.configure(result.model); this.refreshInspectorSelection();
      this.announce('Changes applied. The model is UNREVIEWED.');
    }
    return { ok: true };
  }
  private dirtyChanged(): void {
    if (this.disposed) return;
    if (this.pending()) this.announce('Changes pending. Apply or discard them before Run or export.');
    else if (this.notice.dataset['pending'] === 'true') this.announce('The current validated model is ready.');
    this.updateControls();
  }
  private displayRate(): void {
    const rate = Number(this.rate.value);
    this.rateValue.value = `${rate} req/s`;
    this.rate.setAttribute('aria-valuetext', `${rate} requests per second`);
  }
  private syncRate(): void {
    const workload = this.draft.model.workloads[this.workload];
    if (!workload) return;
    const traffic = workload.traffic;
    const key = traffic.kind === 'constant' ? 'rps' : traffic.kind === 'ramp' ? 'endRps' : 'peakRps';
    const value = traffic.kind === 'constant' ? traffic.rps : traffic.kind === 'ramp' ? traffic.endRps : traffic.peakRps;
    const label = traffic.kind === 'constant' ? 'Traffic' : traffic.kind === 'ramp' ? 'End rate' : 'Peak rate';
    this.rateLabel.textContent = this.draft.model.workloads.length > 1 ? `${label} · ${workload.id}` : label;
    this.rate.dataset['path'] = `/workloads/${this.workload}/traffic/${key}`;
    this.rate.max = String(Math.min(100000, Math.max(10, 2 ** Math.ceil(Math.log2(Math.max(1, value))) * 2)));
    this.rate.step = Number.isInteger(value) ? '1' : 'any';
    this.rate.value = String(value);
    this.displayRate();
  }
  private commitRate(): void {
    if (this.hasRun || this.importing || this.pending()) { this.syncRate(); return; }
    const ceiling = this.rate.max;
    const result = this.apply([{ path: this.rate.dataset['path']!, value: Number(this.rate.value) }]);
    if (!result.ok) { this.announce(result.message ?? 'Invalid rate.'); this.syncRate(); return; }
    this.renderParameters();
    this.rate.max = ceiling;
  }
  private renderParameters(): void {
    if (this.disposed) return;
    const model = this.draft.model;
    this.syncRate();
    const form = new ParameterForm('Simulation parameters', changes => this.apply(changes), () => { this.renderParameters(); this.dirtyChanged(); }, () => this.dirtyChanged(), path => valueAt(this.draft.original, path));
    for (const key of ['durationMs', 'drainMs'] as const) form.numeric(`/simulation/${key}`, model.simulation[key]).closest('.parameter')!.setAttribute('data-parameter-group', 'configuration');
    const workload = model.workloads[this.workload];
    if (workload) {
      form.traffic(`/workloads/${this.workload}/traffic`, workload.traffic, model.simulation.durationMs);
      form.fields.querySelector('fieldset')!.setAttribute('data-parameter-group', 'traffic');
    } else {
      form.note('This model has no HTTP workload. Select a job target to edit its schedule.');
      form.content.lastElementChild!.setAttribute('data-parameter-group', 'traffic');
    }
    const advanced = element('details');
    advanced.dataset['parameterGroup'] = 'configuration';
    advanced.append(element('summary', 'Advanced settings'));
    form.content.append(advanced);
    form.numeric('/simulation/seed', model.simulation.seed, advanced);
    advanced.append(element('small', 'Keep this number to repeat the same random timings and outcomes.'));
    form.numeric('/simulation/sampleIntervalMs', model.simulation.sampleIntervalMs, advanced);
    for (const [key, value] of Object.entries(model.simulation.budgets)) form.numeric(`/simulation/budgets/${key}`, value, advanced);
    form.note(model.schedules ? 'All workloads and schedules run together. Reset unlocks parameters after a run.' : 'All workloads run together. Reset unlocks parameters after a run.');
    this.parameterForm = form; this.parameterFormHost.replaceChildren(form.node); form.lock(this.hasRun);
  }
  private select(id: string): void {
    if (this.disposed) return;
    if (this.componentForm?.dirty) { this.componentConfiguration.open = true; this.componentSelect.value = this.selected; this.announce('Apply or discard component changes before selecting another node.'); return; }
    this.edgeSelection.textContent = ''; this.selected = id; this.graph.select(id); this.renderInspector(); this.inspectorView.update(this.replay.update(this.graph.particles.status.frame, id, this.graph.connectedEdges(id)));
  }
  private selectEdge(id: string, from?: string): boolean {
    if (this.disposed) return false;
    if (!id) { this.graph.selectEdge(''); this.refreshInspectorSelection(); return true; }
    if (this.componentForm?.dirty) { this.componentConfiguration.open = true; this.announce('Apply or discard component changes before selecting an edge.'); return false; }
    const edge = connections(this.draft.model).find(edge => edge.visualizationId === id); if (!edge || from && from !== edge.from) return false;
    if (edge.from !== this.selected) this.select(edge.from);
    this.graph.selectEdge(id); this.replay.inspectEdge(id); this.refreshInspectorSelection(); return true;
  }
  private refreshInspectorSelection(): void {
    const model = this.draft.model, c = model.components.find(c => c.id === this.selected)!;
    const edge = connections(model).find(edge => edge.visualizationId === this.graph.selectedEdgeId);
    if (edge) {
      this.inspectorHeading.textContent = `${model.components.find(c => c.id === edge.from)!.label} → ${model.components.find(c => c.id === edge.to)!.label}`;
      this.edgeSelection.textContent = `${edge.from} → ${edge.to} · ${edge.async ? 'Asynchronous delivery' : 'Synchronous ' + edge.label} · ${edge.visualizationId}. ${edge.async ? 'Message-copy completion is separate from HTTP completion.' : 'Response/ack returns on the same path.'}`;
    } else { this.edgeSelection.textContent = ''; this.inspectorHeading.replaceChildren(componentIcon(c.kind), element('span', `${c.label} — ${kindLabels[c.kind]}`)); }
    this.inspectorHeading.className = `inspector-component kind-${c.kind}`;
    this.componentConfiguration.querySelector('summary')!.textContent = edge ? 'Source component configuration' : 'Configuration';
    this.inspectorView.select(this.selected, edge); this.inspectorView.update(this.replay.update(this.graph.particles.status.frame, this.selected, this.graph.connectedEdges(this.selected)));
  }
  private renderInspector(): void {
    if (this.disposed) return;
    const model = this.draft.model; const index = model.components.findIndex(component => component.id === this.selected); const component = model.components[index]!;
    this.updateExplorer(); this.componentSelect.value = component.id; this.inspectorHeading.replaceChildren(componentIcon(component.kind), element('span', `${component.label} — ${kindLabels[component.kind]}`)); this.inspectorHeading.className = `inspector-component kind-${component.kind}`;
    const form = new ParameterForm('Component parameters', changes => this.apply(changes), () => { this.renderInspector(); this.dirtyChanged(); }, () => this.dirtyChanged(), path => valueAt(this.draft.original, path));
    const scheduleIndex = model.schedules?.findIndex(schedule => schedule.targetId === component.id) ?? -1;
    const schedule = model.schedules?.[scheduleIndex];
    for (const [key, value] of Object.entries(component.config)) {
      const path = `/components/${index}/config/${key}`;
      if (component.kind === 'message-consumer' && key === 'queueCapacity') form.note('Messages wait at the broker until a consumer is free.');
      else if (schedule && key === 'queueCapacity') form.note('Waiting job runs stay in the schedule. This Processor has no waiting queue.');
      else if (typeof value === 'number') form.numeric(path, value, form.content, undefined, componentField(component.kind, key));
      else if (value && typeof value === 'object' && 'kind' in value) form.distribution(path, value as Distribution, key === 'processing' ? 'Processing time' : key === 'routingLatency' ? 'Routing time' : 'Time to confirm a publish');
      else if (key === 'preset') form.note('Kafka (simplified)');
      else if (key === 'partitioning') form.note(value === 'key-hash' ? 'Choose the partition by message key.' : 'Send messages to each partition in turn.');
      else if (key === 'targetFlowIds' && Array.isArray(value)) {
        form.note('Target flows');
        form.content.append(element('code', value.join(', ')));
      }
    }
    if (schedule) {
      const { trigger, overlap, execution } = schedule, path = `/schedules/${scheduleIndex}`;
      const name = element('code', schedule.id); name.translate = false;
      form.note('Scheduled job'); form.content.append(name);
      form.note(trigger.kind === 'fixed-interval' ? 'Triggers at a fixed interval.' : 'Triggers after the previous run completes.');
      form.note(execution === 'per-instance' ? 'Each instance triggers its own runs.' : 'One run starts for all instances.');
      if (overlap) form.note(overlap.policy === 'skip' ? 'A trigger is skipped while a run is active.' : overlap.policy === 'wait' ? 'A new run waits while a run is active.' : 'Runs can overlap up to the concurrency limit.');
      form.numeric(`${path}/trigger/initialDelayMs`, trigger.initialDelayMs);
      if (trigger.kind === 'fixed-interval') form.numeric(`${path}/trigger/intervalMs`, trigger.intervalMs);
      else form.numeric(`${path}/trigger/delayMs`, trigger.delayMs);
      if (overlap && overlap.policy !== 'skip') form.numeric(`${path}/overlap/maxPending`, overlap.maxPending, form.content, undefined, undefined, overlap.policy === 'wait' ? 1 : 0);
    }
    if (component.kind === 'cache') form.note('Hit ratio is fixed and independent for every lookup. No cache keys, TTL, eviction, or warm-up are modeled.');
    if (component.kind === 'event-stream') form.note('Simplified partitions and static owners only. Lag means backlog plus in flight, not Kafka offset lag. Replication, commits, and rebalancing are not modeled.');
    this.componentForm = form; this.inspectorFormHost.replaceChildren(form.node); form.lock(this.hasRun);
    this.renderInspectorNotes(); this.refreshInspectorSelection();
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
    const scheduleIndex = model.schedules?.findIndex(schedule => schedule.targetId === component.id) ?? -1;
    const prefixes = [`/components/${index}`, ...scheduleIndex < 0 ? [] : [`/schedules/${scheduleIndex}`]];
    const claims = model.claims.filter(claim => claim.path === '' || prefixes.some(prefix => claim.path === prefix || claim.path.startsWith(`${prefix}/`)));
    const evidence = element('ul');
    claims.slice(0, 50).forEach(claim => evidence.append(element('li', `${claim.classification}: ${claim.note} (${claim.sourceIds.join(', ') || 'no source'})`)));
    if (!claims.length) evidence.append(element('li', 'No node-specific evidence is recorded.'));
    this.inspectorNotes.append(element('h3', 'Evidence'), evidence);
    const assumptions = element('ul'); model.assumptions.slice(0, 50).forEach(assumption => assumptions.append(assumptionItem(assumption)));
    this.inspectorNotes.append(element('h3', 'Assumptions'), assumptions);
    if (claims.length > 50 || model.assumptions.length > 50) this.inspectorNotes.append(element('p', 'The inspector shows the first 50 items. Exported JSON contains the full evidence and assumption lists.'));
  }
  private reset(): void {
    this.importGeneration++; this.importing = false;
    this.replayIntent = 'ready'; this.graph.particles.reset();
    this.hasRun = false; this.result = undefined; this.clearResults(); this.inspectorView.setResult(undefined); this.progress.value = 0;
    this.renderParameters(); this.renderInspector(); this.controller.reset(); this.announce('Simulation reset.');
  }
  private clearResults(): void {
    this.results.clear();
    this.graph?.setResult(this.draft.model);
    this.signal.hidden = true;
    this.graph?.highlightSignal();
    this.workspace.summarizeResults('Run to see outcomes');
  }
  private summarize(result: SimulationResult): void {
    const { succeeded, failed, unfinished } = result.e2e;
    const prefix = result.status === 'completed' ? 'Final' : 'Partial';
    // Job totals include background work, like the E2E totals. A denied trigger stays unfinished.
    const jobs = (result.schedules ?? []).reduce((sum, job) => ({ succeeded: sum.succeeded + job.e2e.succeeded, failed: sum.failed + job.e2e.failed, unfinished: sum.unfinished + job.triggered - job.skipped - job.rejected - job.e2e.succeeded - job.e2e.failed }), { succeeded: 0, failed: 0, unfinished: 0 });
    const jobText = `${jobs.succeeded} succeeded · ${jobs.failed} failed · ${jobs.unfinished} unfinished`;
    this.workspace.summarizeResults(!result.schedules ? `${prefix} E2E · ${succeeded} succeeded · ${failed} failed · ${unfinished} unfinished`
      : !this.draft.model.workloads.length ? `${prefix} jobs · ${jobText}`
      : `${prefix} E2E · ${succeeded} succeeded · ${failed} failed · ${unfinished} unfinished · Jobs: ${jobs.failed} failed · ${jobs.unfinished} unfinished`);
    const signal = firstSignal(result, this.draft.model.schedules);
    this.graph.highlightSignal(signal?.id);
    this.signal.hidden = !signal;
    if (signal) {
      const label = this.draft.model.components.find(c => c.id === signal.id)?.label ?? signal.id;
      this.signal.dataset['component'] = signal.id;
      this.signal.textContent = `${prefix} · ${label} · ${signal.reason}`;
    }
  }
  private updateControls(): void {
    if (this.disposed) return;
    const state = this.controller.state;
    const replay = this.graph?.particles.status;
    const receiving = this.controller.visualization.status === 'receiving';
    this.run.disabled = this.importing || this.pending() || !['ready', 'completed', 'cancelled', 'limit-exceeded', 'stopping'].includes(state);
    this.play.disabled = !replay?.timeline || !['ready', 'stopped', 'completed'].includes(replay.state) || replay.hidden && !replay.reducedMotion && !replay.motionOff;
    this.play.textContent = replay && ['completed', 'stopped'].includes(replay.state) ? 'Replay' : 'Play';
    this.pause.disabled = state !== 'running' && replay?.state !== 'playing' && !(receiving && this.replayIntent === 'play');
    this.resume.disabled = Boolean(replay?.hidden) || !(state === 'paused' || replay?.state === 'paused' || receiving && this.replayIntent === 'pause');
    this.resetPlayback.disabled = !replay?.timeline;
    this.showResults.disabled = !this.result || !replay?.timeline || replay.state === 'completed';
    this.stop.disabled = !['running', 'pausing', 'paused'].includes(state) && !receiving && !['playing', 'paused'].includes(replay?.state ?? 'empty');
    this.exportModel.disabled = this.importing || this.pending(); this.exportResults.disabled = !this.result;
    this.importInput.disabled = this.hasRun || this.importing; this.parameterForm?.lock(this.hasRun || this.importing); this.componentForm?.lock(this.hasRun || this.importing);
    this.workloadSelect.disabled = this.hasRun || this.importing;
    const contextual = playbackAction(state, receiving, this.replayIntent, replay?.state);
    this.contextual.dataset['action'] = contextual.action; this.contextual.textContent = contextual.label;
    this.contextual.disabled = (contextual.action === 'play' ? this.play : contextual.action === 'pause' ? this.pause : this.resume).disabled;
    this.rate.disabled = this.importing || this.pending() || this.hasRun;
    this.resetRun.hidden = !this.hasRun;
    const active = contextual.action !== 'play';
    this.run.hidden = active;
    this.contextual.hidden = !active && this.contextual.disabled;
    this.contextual.classList.toggle('primary', active);
    this.showResults.hidden = this.showResults.disabled;
    this.stop.textContent = ['running', 'pausing', 'paused', 'stopping'].includes(state) ? 'Stop calculation' : receiving ? 'Stop replay preparation' : 'Stop playback';
  }
  private workerUpdate(state: ViewerState, message?: WorkerResponse): void {
    if (this.disposed) return;
    const unfinished = message?.type === 'COMPLETED' && (message.result.http.unfinished > 0 || message.result.e2e.unfinished > 0 || Boolean(message.result.schedules?.some(job => job.unfinished > 0 || job.e2e.unfinished > 0)));
    const label = unfinished && state === 'completed' ? 'Time limit reached with unfinished work' : stateLabels[state]; if (this.status.textContent !== label) this.status.textContent = label;
    this.status.dataset['state'] = state;
    if (message?.type === 'PROGRESS') this.progress.value = message.fraction;
    if (message?.type === 'SNAPSHOT' || message?.type === 'PAUSED') this.graph.snapshot(message.snapshot);
    if (message?.type === 'COMPLETED' || message?.type === 'CANCELLED') { this.result = message.result; this.graph.setResult(this.draft.model, message.result); this.summarize(message.result); this.results.set(message.result, { title: this.draft.model.title, version: this.draft.model.modelVersion }); this.inspectorView.setResult(message.result); this.graph.snapshot(message.result.snapshots.at(-1)!); this.progress.value = message.result.status === 'completed' ? 1 : this.progress.value; }
    if (state === 'error') this.announce(message?.type === 'ERROR' ? this.diagnostics(message.diagnostics) : 'A Web Worker could not start. Simulation requires Web Worker support.');
    // The controller immediately delivers the receiving state in the same task.
    // Keep keyboard focus on Pause while the worker hands off the result.
    if ((message?.type === 'COMPLETED' || message?.type === 'CANCELLED') && message.visualizationPending) return;
    this.updatePlaybackState(this.graph.particles.status);
    this.updateControls();
  }
  private visualizationUpdate(receipt: VisualizationReceipt): void {
    if (this.disposed || !this.graph) return;
    const retainFocus = document.activeElement === this.contextual;
    if (receipt.status === 'ready') {
      try {
        if (receipt.data.modelHash !== this.draft.hash) throw new Error('Stale replay model.');
        const simulation = this.draft.model.simulation;
        this.timeRange.textContent = `Virtual range ends at ${(receipt.data.final.timeUs / 1000).toFixed(3)} ms. Arrivals last ${simulation.durationMs} ms, with ${simulation.drainMs} ms allowed for draining. Playback duration is shown at 1×.`;
        this.graph.particles.load(receipt.data, false);
        if (this.replayIntent === 'play') this.graph.particles.play();
        else if (this.replayIntent === 'pause') this.graph.particles.pause();
        else if (this.replayIntent === 'stop') this.graph.particles.stop();
      } catch { this.graph.particles.reset(); this.flowNote.textContent = 'Edge replay unavailable. Final Metrics remain available.'; }
    } else {
      this.timeRange.textContent = '';
      this.graph.particles.reset();
      if (receipt.status === 'receiving') this.flowNote.textContent = 'Preparing sampled edge replay. Final Metrics are ready.';
      if (receipt.status === 'unavailable') { this.flowNote.textContent = 'Edge replay unavailable. Final Metrics remain available.'; if (this.result) this.graph.snapshot(this.result.snapshots.at(-1)!); }
    }
    this.updatePlaybackState(this.graph.particles.status);
    if (retainFocus) (this.contextual.hidden ? this.run : this.contextual).focus({ preventScroll: true });
  }
  private flowUpdate(status: ParticleStatus): void {
    if (this.disposed) return;
    if (status.timeline) {
      this.replay.setData(status.timeline.data); this.inspectorView.setData(status.timeline.data); this.results.setVisualization(status.timeline.data); this.results.setCursor(status.frame?.timeUs);
      if (this.graph.selectedEdgeId) this.replay.inspectEdge(this.graph.selectedEdgeId);
      const state = this.replay.update(status.frame, this.selected, this.graph.connectedEdges(this.selected));
      if (state) { this.graph.replay(state); this.inspectorView.update(state); }
    } else { this.replay.clear(); this.graph?.clearReplay(); this.inspectorView.setData(undefined); this.inspectorView.update(undefined); this.results.setCursor(undefined); }
    const coverage = status.timeline?.coverage;
    const omitted = coverage ? coverage.gappedCues + coverage.capOmissions + coverage.invalidCues : 0;
    const partial = Boolean(coverage && (coverage.sourceOmittedEvents || omitted || coverage.invalidRoots || status.geometryFaults));
    this.flowNote.dataset['state'] = status.state; this.flowNote.dataset['active'] = String(status.active); this.flowNote.dataset['pooled'] = String(status.pooled);
    this.flowNote.dataset['virtualUs'] = String(status.frame?.timeUs ?? 0); this.flowNote.dataset['presentationMs'] = String(status.frame?.presentationMs ?? 0);
    this.flowNote.dataset['omittedCues'] = String(omitted);
    this.flowNote.dataset['speed'] = String(status.speed); this.flowNote.dataset['pauseReason'] = status.pauseReason ?? ''; this.flowNote.dataset['completionReason'] = status.completionReason ?? ''; this.flowNote.dataset['durationMs'] = String(status.timeline?.durationMs ?? 0);
    const note = status.reducedMotion ? 'Motion reduced. Final metrics remain available.' : status.motionOff ? 'Motion off. Final metrics remain available.'
      : status.timeline ? (partial ? 'Partial display coverage; Metrics include all work.' : 'Observed, sampled event cues.') : 'Edge replay starts after calculation.';
    if (this.flowNote.textContent !== note) this.flowNote.textContent = note;
    this.updatePlaybackState(status);
    this.updateControls();
  }
  private updatePlaybackState(status: ParticleStatus): void {
    const data = status.timeline?.data;
    const text = !data ? this.controller.visualization.status === 'receiving' ? `Preparing replay${this.replayIntent === 'pause' ? ' — paused by user' : ''}. Final Metrics are ready.` : ['running', 'pausing', 'paused'].includes(this.controller.state) ? 'Waiting for calculation. Replay controls will use its completed data.' : 'Replay not prepared.' : status.state === 'paused' ? status.pauseReason === 'visibility' ? 'Playback paused after the tab was hidden. Use Resume when visible; it will not auto-resume.' : 'Playback paused by user.' : status.state === 'completed' ? 'Playback completed. Exact final state shown.' : `Playback ${status.state}.`;
    if (this.playbackState.textContent !== text) this.playbackState.textContent = text;
    this.status.hidden = this.controller.state === 'completed' && (this.controller.visualization.status === 'receiving' || Boolean(data && status.state !== 'completed'));
    this.progress.hidden = this.controller.state !== 'running';
    this.playbackBadge.hidden = !data && this.controller.visualization.status !== 'receiving' && this.controller.visualization.status !== 'unavailable';
    const badge = data && status.state === 'completed' && (status.reducedMotion || status.motionOff) ? `${status.reducedMotion ? 'Motion reduced' : 'Motion off'} · final`
      : this.controller.visualization.status === 'unavailable' ? 'Replay unavailable; final Metrics available'
      : status.state === 'paused' && status.pauseReason === 'visibility' ? 'Paused · tab hidden; Resume manually'
      : data ? `Playback ${status.state}` : this.controller.visualization.status === 'receiving' ? 'Preparing replay' : 'Replay not prepared';
    if (this.playbackBadge.textContent !== badge) this.playbackBadge.textContent = badge;
    this.clocks.node.hidden = !data;
    if (data && status.timeline) {
      const saved = this.replay.aggregate;
      this.clocks.update({
        virtual: `${((status.frame?.timeUs ?? 0) / 1000).toFixed(3)} ms`,
        saved: saved ? `${(saved.timeUs / 1000).toFixed(3)} ms` : '—',
        ordinal: saved?.ordinal ?? '—', active: status.active, speed: `${status.speed}×`,
        elapsed: `${((status.frame?.presentationMs ?? 0) / 1000).toFixed(2)} s`,
        total: `${(status.timeline.durationMs / 1000).toFixed(2)} s`
      });
    }
    this.playbackState.dataset['state'] = data ? status.state : this.controller.visualization.status === 'receiving' ? 'preparing' : 'empty';
    this.playbackProgress.value = status.state === 'completed' && data ? 1 : status.timeline?.durationMs ? (status.frame?.presentationMs ?? 0) / status.timeline.durationMs : 0;
  }
  private diagnostics(items: Diagnostic[]): string { return items.slice(0, 3).map(item => `${item.path || '/'}: ${item.message}`).join(' '); }
  private async importModel(): Promise<void> {
    if (this.disposed) return;
    const file = this.importInput.files?.[0]; if (!file || this.hasRun) return;
    const generation = ++this.importGeneration; this.importing = true; this.updateControls();
    try {
      if (file.size > LIMITS.inputBytes) { this.announce('Import rejected: the model exceeds 5 MiB.'); return; }
      const bytes = new Uint8Array(await file.arrayBuffer());
      if (generation !== this.importGeneration || this.hasRun) return;
      const result = this.draft.import(bytes);
      if (!result.ok) { this.announce(`Import rejected. ${this.diagnostics(result.diagnostics)}`); return; }
      this.currentText = new TextDecoder('utf-8', { fatal: true }).decode(bytes); this.hasRun = false; this.result = undefined; this.clearResults(); this.inspectorView.setResult(undefined); this.renderModel(); this.controller.configure(result.model);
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
  catch { root.replaceChildren(element('h1', 'Architecture Simulation'), element('p', 'The embedded model is invalid or its integrity check failed. Simulation is blocked.')); return { dispose() {} }; }
}
