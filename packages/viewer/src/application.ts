import type { Architecture } from '@architecture-simulation/contract';
import { svg } from './dom';
import type { FlowPoint } from './flow-timeline';
import { NODE_HEIGHT, NODE_WIDTH } from './graph-geometry';

type Application = NonNullable<NonNullable<Architecture['view']>['applications']>[number];
const pitch = 164;
const header = 52;
const compactHeight = 66;

// Reserve the expanded footprint even when folded so unrelated nodes never jump.
export function arrangeApplications(model: Architecture, positions: Map<string, FlowPoint>): void {
  const apps = model.view?.applications ?? [];
  if (!apps.length) return;
  const fixed = new Set(model.view!.positions.map(p => p.componentId));
  const members = new Set(apps.flatMap(app => app.componentIds));
  const reserved: { x: number; top: number; bottom: number }[] = [];
  function place(id: string, count: number): FlowPoint {
    const { x, y } = positions.get(id)!;
    const above = count > 1 ? header : 0;
    const below = (count - 1) * pitch + NODE_HEIGHT + 12;
    let top = y;
    for (const r of reserved.slice().sort((a, b) => a.bottom - b.bottom)) {
      if (Math.abs(x - r.x) < NODE_WIDTH + 36 && top - above < r.bottom + 16 && top + below > r.top - 16)
        top = r.bottom + 16 + above;
    }
    reserved.push({ x, top: top - above, bottom: top + below });
    return { x, y: top };
  }
  for (const { componentIds } of apps) {
    const anchor = componentIds.find(id => fixed.has(id)) ?? componentIds[0]!;
    const { x, y } = place(anchor, componentIds.length);
    componentIds.forEach((id, row) => positions.set(id, { x, y: y + row * pitch }));
  }
  for (const id of positions.keys()) if (!members.has(id)) positions.set(id, place(id, 1));
}

export function applicationPanel(app: Application, positions: Map<string, FlowPoint>, signal: AbortSignal,
  change: (id: string, y: number, height: number) => void, redraw: () => void) {
  const { x, y } = positions.get(app.componentIds[0]!)!;
  const panel = svg('g', { class: 'application', transform: `translate(${x - 14},${y - header})` });
  const sheet = svg('rect', { width: 244, rx: 16, class: 'app-sheet' });
  const shadow = svg('rect', { width: 244, rx: 16, y: 4, class: 'app-shadow' });
  const toggle = svg('g', { role: 'button', tabindex: 0, class: 'app-toggle', 'aria-expanded': 'true' });
  const label = svg('text', { x: 38, y: 28, class: 'app-name', translate: 'no' },
    [...app.label].length > 14 ? [...app.label].slice(0, 13).join('') + '…' : app.label);
  const replicas = svg('text', { x: 198, y: 28, 'text-anchor': 'end', class: 'app-replicas' });
  const arrow = svg('path', { d: 'M211 25l6 -6 6 6' });
  const title = svg('title', { translate: 'no' }, app.label);
  toggle.append(title, svg('rect', { width: 244, height: 44, rx: 14 }),
    svg('path', { d: 'M15 14h7l4 4h4v13H15z M15 20h15' }), label, replicas, arrow);
  panel.append(shadow, sheet, toggle);
  // Measure after attachment so long names in any script leave room for the count.
  queueMicrotask(() => {
    if (signal.aborted) return;
    while (label.getComputedTextLength() > 112 && [...label.textContent!].length > 2)
      label.textContent = [...label.textContent!].slice(0, -2).join('') + '…';
  });
  let expanded = true;
  function resize(): number {
    const h = header + (app.componentIds.length - 1) * (expanded ? pitch : 76) + (expanded ? NODE_HEIGHT : compactHeight) + 14;
    for (const rect of [shadow, sheet]) rect.setAttribute('height', String(h));
    return h;
  }
  function fold(): void {
    expanded = !expanded;
    toggle.setAttribute('aria-expanded', String(expanded));
    arrow.setAttribute('d', expanded ? 'M211 25l6 -6 6 6' : 'M211 20l6 6 6 -6');
    resize();
    app.componentIds.forEach((id, i) => change(id, y + i * (expanded ? pitch : 76), expanded ? NODE_HEIGHT : compactHeight));
    redraw();
  }
  toggle.addEventListener('click', fold, { signal });
  toggle.addEventListener('keydown', event => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      if (!event.repeat) fold();
    }
  }, { signal });
  return { panel, corners: [{ x: x - 14, y: y - header }, { x: x + 230, y: y - header + resize() + 4 }] };
}
