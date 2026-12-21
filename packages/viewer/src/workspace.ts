import { button, element } from './dom';

export type PanelId = 'sidebar' | 'inspector' | 'results';
export type WorkspaceMode = 'desktop' | 'compact' | 'narrow';
export const PANEL_LIMITS = {
  sidebar: { initial: 208, min: 192, max: 304 },
  inspector: { initial: 280, min: 264, max: 384 },
  results: { initial: 176, min: 144, max: 360 }
} as const;
export interface PanelPreference { size: number; collapsed: boolean }
export type WorkspacePreferences = Record<PanelId, PanelPreference>;
export const workspaceDefaults = (): WorkspacePreferences => Object.fromEntries(Object.entries(PANEL_LIMITS).map(([id, limit]) => [id, { size: limit.initial, collapsed: false }])) as WorkspacePreferences;
const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));
export function workspaceLayout(width: number, height: number, toolbar: number, preferences: WorkspacePreferences, compactSidebar = false, canvasMinimum = 448) {
  const mode: WorkspaceMode = width >= 1200 && height >= 680 ? 'desktop' : width >= 900 ? 'compact' : 'narrow';
  const sidebarCollapsed = preferences.sidebar.collapsed || mode === 'narrow' || mode === 'compact' && !compactSidebar;
  const inspectorCollapsed = preferences.inspector.collapsed || mode !== 'desktop';
  const inspectorWanted = inspectorCollapsed ? 48 : clamp(preferences.inspector.size, 264, 384);
  // 24px outer padding + two 12px column gaps; include the Canvas's two border pixels.
  const sidebarMax = Math.min(304, Math.max(192, width - 48 - inspectorWanted - 562));
  const sidebar = sidebarCollapsed ? 48 : clamp(preferences.sidebar.size, 192, sidebarMax);
  const inspectorMax = Math.min(384, Math.max(264, width - 48 - sidebar - 562));
  const inspector = inspectorCollapsed ? 48 : clamp(preferences.inspector.size, 264, inspectorMax);
  // Short/narrow layouts reflow instead of clipping controls or making results inaccessible.
  const flow = width < 900 || height < 680 || height < toolbar + 36 + canvasMinimum + 144;
  const resultsMax = flow ? 360 : Math.min(360, Math.max(144, height - toolbar - 36 - canvasMinimum));
  const results = preferences.results.collapsed ? 48 : clamp(preferences.results.size, 144, resultsMax);
  return { mode, flow, canvasMinimum, sizes: { sidebar, inspector, results }, maxima: { sidebar: sidebarMax, inspector: inspectorMax, results: resultsMax }, collapsed: { sidebar: sidebarCollapsed, inspector: inspectorCollapsed, results: preferences.results.collapsed } };
}
export function resizeKeyDelta(id: PanelId, key: string, shift: boolean): number | undefined {
  const direction = id === 'results' ? key === 'ArrowUp' ? 1 : key === 'ArrowDown' ? -1 : undefined
    : key === 'ArrowRight' ? id === 'sidebar' ? 1 : -1 : key === 'ArrowLeft' ? id === 'sidebar' ? -1 : 1 : undefined;
  return direction === undefined ? undefined : direction * (shift ? 32 : 8);
}
interface Pane {
  slot: HTMLElement; node: HTMLElement; body: HTMLElement; toggle: HTMLButtonElement;
  rail: HTMLButtonElement; handle: HTMLElement; name: string;
}

/** View-only layout owner. It has no simulation, playback, metric or model reference. */
export class StudioWorkspace {
  readonly node = element('div', undefined, 'studio-workspace');
  readonly toolbar = element('header', undefined, 'app-header');
  readonly canvas = element('section', undefined, 'diagram-panel studio-panel');
  readonly center = element('div', undefined, 'studio-center');
  readonly launchers = element('div', undefined, 'panel-launchers');
  private readonly events = new AbortController();
  private readonly preferences = workspaceDefaults();
  private readonly panes: Record<PanelId, Pane>;
  private readonly outcome = element('span', undefined, 'run-outcome');
  private readonly drawer = element('dialog', undefined, 'studio-drawer');
  private observer?: ResizeObserver;
  private measurement: ReturnType<typeof setTimeout> | undefined;
  private disposed = false;
  private compactSidebar = false;
  private layout = workspaceLayout(1280, 720, 60, this.preferences);
  private modalPanel: PanelId | undefined;
  private drag: { id: PanelId; pointerId: number; start: number; size: number } | undefined;
  private readonly resized = (): void => this.measure();
  // Do not resize observed ancestors during ResizeObserver delivery. One bounded
  // task coalesces notifications; it is not a second animation clock.
  private readonly observed = (): void => {
    if (this.disposed || this.measurement !== undefined) return;
    this.measurement = setTimeout(() => { this.measurement = undefined; this.measure(); }, 0);
  };
  readonly sidebarLauncher: HTMLButtonElement;
  readonly inspectorLauncher: HTMLButtonElement;

  constructor() {
    this.preferences.inspector.collapsed = true;
    this.preferences.results.collapsed = true;
    this.panes = { sidebar: this.pane('sidebar', 'Simulation'), inspector: this.pane('inspector', 'Inspector'), results: this.pane('results', 'Results') };
    this.sidebarLauncher = button('Simulation', () => this.reveal('sidebar'), undefined, this.events.signal);
    this.inspectorLauncher = button('Inspector', () => this.reveal('inspector'), undefined, this.events.signal);
    for (const [id, launcher] of [['sidebar', this.sidebarLauncher], ['inspector', this.inspectorLauncher]] as const) {
      launcher.setAttribute('aria-controls', `studio-${id}`); launcher.setAttribute('aria-expanded', 'false');
    }
    this.launchers.append(this.sidebarLauncher, this.inspectorLauncher);
    this.panes.results.slot.prepend(this.outcome);
    this.center.append(this.canvas, this.panes.results.slot);
    this.drawer.id = 'studio-drawer';
    this.drawer.addEventListener('close', () => { if (!this.drawer.open) this.restoreDrawer(); }, { signal: this.events.signal });
    this.node.append(this.toolbar, this.panes.sidebar.slot, this.center, this.panes.inspector.slot, this.drawer);
    this.canvas.setAttribute('aria-labelledby', 'diagram-title');
    this.measure();
  }
  header(id: PanelId): HTMLElement { return this.panes[id].toggle.parentElement!; }
  body(id: PanelId): HTMLElement { return this.panes[id].body; }
  summarizeResults(text: string): void {
    const rail = this.panes.results.rail;
    this.outcome.textContent = text;
    rail.setAttribute('aria-description', text);
  }
  inspectSelection(): void {
    if (!this.layout.collapsed.inspector) return;
    const focus = document.activeElement;
    this.reveal('inspector');
    if (!this.drawer.open && focus instanceof SVGElement) focus.focus({ preventScroll: true });
  }
  mount(): void {
    if (this.disposed || this.observer) return;
    if (typeof ResizeObserver === 'function') {
      this.observer = new ResizeObserver(this.observed); this.observer.observe(this.node); this.observer.observe(this.toolbar);
      for (const child of this.canvas.children) if (!child.classList.contains('diagram-scroll')) this.observer.observe(child);
    } else window.addEventListener('resize', this.resized, { signal: this.events.signal });
    this.measure();
  }
  private pane(id: PanelId, name: string): Pane {
    const slot = element('div', undefined, `studio-slot studio-${id}`);
    const node = element('section', undefined, 'studio-panel'); node.id = `studio-${id}`;
    const heading = element('h2', name); heading.id = `studio-${id}-title`; node.setAttribute('aria-labelledby', heading.id);
    const header = element('div', undefined, 'panel-header');
    const toggle = button('‹', () => this.toggle(id), 'panel-toggle', this.events.signal);
    toggle.setAttribute('aria-controls', `studio-${id}-content`);
    const rail = button(name, () => this.reveal(id), 'panel-rail', this.events.signal); rail.setAttribute('aria-controls', node.id);
    const body = element('div', undefined, 'panel-scroll'); body.id = `studio-${id}-content`; body.tabIndex = 0;
    body.setAttribute('role', 'region'); body.setAttribute('aria-label', `${name} content`);
    const handle = element('div', undefined, `panel-resizer resizer-${id}`); handle.tabIndex = 0; handle.setAttribute('role', 'separator');
    handle.setAttribute('aria-label', `Resize ${name}`); handle.setAttribute('aria-controls', node.id);
    handle.setAttribute('aria-orientation', id === 'results' ? 'horizontal' : 'vertical');
    handle.addEventListener('keydown', event => {
      const delta = resizeKeyDelta(id, event.key, event.shiftKey);
      if (event.key === 'Enter') { event.preventDefault(); this.toggle(id); }
      else if (event.key === 'Home' || event.key === 'End' || delta !== undefined) {
        event.preventDefault(); this.resize(id, event.key === 'Home' ? PANEL_LIMITS[id].min : event.key === 'End' ? this.layout.maxima[id] : this.layout.sizes[id] + delta!);
      }
    }, { signal: this.events.signal });
    handle.addEventListener('dblclick', () => this.resize(id, PANEL_LIMITS[id].initial), { signal: this.events.signal });
    handle.addEventListener('pointerdown', event => {
      if (event.button !== 0 || this.disposed || this.drag) return;
      event.preventDefault(); handle.focus();
      this.drag = { id, pointerId: event.pointerId, start: id === 'results' ? event.clientY : event.clientX, size: this.layout.sizes[id] };
      this.node.dataset['resizing'] = id;
      try { handle.setPointerCapture(event.pointerId); } catch { this.endDrag(); }
    }, { signal: this.events.signal });
    handle.addEventListener('pointermove', event => {
      const drag = this.drag; if (!drag || drag.id !== id || event.pointerId !== drag.pointerId) return;
      const offset = (id === 'results' ? event.clientY : event.clientX) - drag.start;
      this.resize(id, drag.size + offset * (id === 'sidebar' ? 1 : -1));
    }, { signal: this.events.signal });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) handle.addEventListener(type, event => {
      if (event instanceof PointerEvent && this.drag?.pointerId === event.pointerId) this.endDrag();
    }, { signal: this.events.signal });
    header.append(heading, toggle); node.append(header, body); slot.append(node, rail, handle);
    return { slot, node, body, toggle, rail, handle, name };
  }
  private endDrag(): void {
    const drag = this.drag; this.drag = undefined; delete this.node.dataset['resizing'];
    if (drag) { const handle = this.panes[drag.id].handle; if (handle.hasPointerCapture(drag.pointerId)) handle.releasePointerCapture(drag.pointerId); }
  }
  private resize(id: PanelId, value: number): void {
    if (this.disposed) return;
    this.preferences[id].size = clamp(value, PANEL_LIMITS[id].min, this.layout.maxima[id]); this.measure();
  }
  private drawerMode(id: PanelId): boolean { return id !== 'results' && (this.layout.mode === 'narrow' || id === 'inspector' && this.layout.mode !== 'desktop'); }
  reveal(id: PanelId): void {
    if (this.disposed) return;
    if (this.drawerMode(id)) {
      if (this.modalPanel === id && this.drawer.open) return;
      this.closeDrawer();
      const pane = this.panes[id]; const launcher = id === 'sidebar' ? this.sidebarLauncher : this.inspectorLauncher;
      launcher.focus({ preventScroll: true }); this.modalPanel = id;
      pane.node.hidden = false; pane.toggle.textContent = '×'; pane.toggle.setAttribute('aria-label', `Close ${pane.name}`); pane.toggle.autofocus = true;
      this.drawer.setAttribute('aria-label', pane.name); this.drawer.append(pane.node); this.drawer.showModal();
      this.paint(); return;
    }
    if (id === 'sidebar' && this.layout.mode === 'compact') this.compactSidebar = true;
    this.preferences[id].collapsed = false; this.measure(); this.panes[id].toggle.focus({ preventScroll: true });
  }
  private toggle(id: PanelId): void {
    if (this.disposed) return;
    if (this.modalPanel === id) { this.closeDrawer(); return; }
    if (this.layout.collapsed[id]) { this.reveal(id); return; }
    // Move focus before hiding any descendant, including a focused separator.
    this.panes[id].rail.hidden = false; this.panes[id].rail.focus({ preventScroll: true });
    if (id === 'sidebar' && this.layout.mode === 'compact') this.compactSidebar = false;
    else this.preferences[id].collapsed = true;
    this.endDrag(); this.measure();
  }
  private restoreDrawer(): void {
    const id = this.modalPanel; this.modalPanel = undefined;
    if (id) { const pane = this.panes[id]; pane.toggle.autofocus = false; pane.slot.prepend(pane.node); }
    if (!this.disposed) this.paint();
  }
  private closeDrawer(): void {
    if (this.drawer.open) this.drawer.close();
    this.restoreDrawer();
  }
  private measure(): void {
    if (this.disposed) return;
    const rect = this.node.getBoundingClientRect();
    const width = rect.width || window.innerWidth; const height = window.innerHeight;
    const drawing = this.canvas.querySelector('.diagram-scroll');
    const canvasMinimum = drawing ? 360 + this.canvas.getBoundingClientRect().height - drawing.getBoundingClientRect().height : 448;
    const next = workspaceLayout(width, height, this.toolbar.getBoundingClientRect().height || 60, this.preferences, this.compactSidebar, canvasMinimum);
    const focusedPanel = (Object.keys(this.panes) as PanelId[]).find(id => this.panes[id].node.contains(document.activeElement));
    const changedMode = next.mode !== this.layout.mode;
    if (next.mode !== this.layout.mode) { this.endDrag(); this.closeDrawer(); }
    this.layout = next; this.paint();
    // A breakpoint can hide the native dialog's invoker or the focused desktop pane.
    if (changedMode && focusedPanel) {
      const pane = this.panes[focusedPanel];
      const target = this.drawerMode(focusedPanel) ? focusedPanel === 'sidebar' ? this.sidebarLauncher : this.inspectorLauncher
        : this.layout.collapsed[focusedPanel] ? pane.rail : pane.toggle;
      target.focus({ preventScroll: true });
    }
  }
  private paint(): void {
    this.node.dataset['mode'] = this.layout.mode; this.node.dataset['flow'] = String(this.layout.flow);
    const property = (key: string, value: number): void => { const text = `${value}px`; if (this.node.style.getPropertyValue(key) !== text) this.node.style.setProperty(key, text); };
    property('--canvas-minimum', this.layout.canvasMinimum);
    for (const id of ['sidebar', 'inspector', 'results'] as const) {
      const pane = this.panes[id]; const collapsed = this.layout.collapsed[id]; const modal = this.modalPanel === id;
      const size = this.layout.sizes[id];
      property(`--${id}-size`, size);
      pane.slot.dataset['collapsed'] = String(collapsed); pane.node.hidden = collapsed && !modal;
      if (id === 'results') this.outcome.hidden = !collapsed;
      pane.rail.hidden = !collapsed; pane.rail.setAttribute('aria-label', `Expand ${pane.name}`); pane.rail.setAttribute('aria-expanded', String(modal || !collapsed));
      pane.toggle.setAttribute('aria-expanded', String(modal || !collapsed));
      if (!modal) { pane.toggle.textContent = id === 'results' ? '⌄' : id === 'inspector' ? '›' : '‹'; pane.toggle.setAttribute('aria-label', `Collapse ${pane.name}`); }
      pane.handle.hidden = collapsed || this.drawerMode(id);
      pane.handle.setAttribute('aria-valuemin', String(PANEL_LIMITS[id].min)); pane.handle.setAttribute('aria-valuemax', String(this.layout.maxima[id]));
      pane.handle.setAttribute('aria-valuenow', String(size)); pane.handle.setAttribute('aria-valuetext', `${size} pixels`);
    }
    this.sidebarLauncher.hidden = this.layout.mode !== 'narrow'; this.inspectorLauncher.hidden = this.layout.mode === 'desktop';
    this.sidebarLauncher.setAttribute('aria-expanded', String(this.modalPanel === 'sidebar'));
    this.inspectorLauncher.setAttribute('aria-expanded', String(this.modalPanel === 'inspector'));
  }
  dispose(): void {
    if (this.disposed) return;
    this.endDrag(); this.closeDrawer(); this.disposed = true; this.observer?.disconnect(); clearTimeout(this.measurement); this.measurement = undefined; this.events.abort(); this.drawer.remove();
    this.node.dataset['disposed'] = 'true';
  }
}
