import type { Architecture } from '@architecture-simulation/contract';
import { svg } from './dom';
import { CLIENT_ID, type FlowPoint } from './flow-timeline';
import { NODE_HEIGHT, NODE_WIDTH, FOLDER_HEADER as header, COMPACT_HEIGHT as compactHeight } from './graph-geometry';

type Application = NonNullable<NonNullable<Architecture['view']>['applications']>[number];
const categories = {
  'http-service': 'Application', 'message-consumer': 'Application', processor: 'Application',
  db: 'Database', nosql: 'Database', cache: 'Cache', queue: 'Messaging', 'event-stream': 'Messaging',
  pubsub: 'Messaging', 'object-storage': 'Storage', 'load-balancer': 'Network', 'external-service': 'External system'
} as const;
type Folder = Pick<Application, 'label'> & { componentIds: [string, ...string[]]; category: typeof categories[keyof typeof categories] | 'Traffic source'; explicit?: boolean };

export function deploymentFolders(model: Architecture): Folder[] {
  const apps = model.view?.applications ?? [];
  const members = new Set(apps.flatMap(app => app.componentIds));
  const folders: Folder[] = model.workloads.length ? [{ category: 'Traffic source', label: 'Traffic source', componentIds: [CLIENT_ID] }] : [];
  for (const app of apps) folders.push({ ...app, category: 'Application', explicit: true });
  for (const c of model.components) {
    if (!members.has(c.id)) folders.push({ category: categories[c.kind], label: categories[c.kind], componentIds: [c.id] });
  }
  return folders;
}

const pitch = 164;

// Reserve the expanded footprint even when folded so unrelated nodes never jump.
export function arrangeApplications(model: Architecture, positions: Map<string, FlowPoint>): void {
  const apps = model.view?.applications ?? [];
  const fixed = new Set(model.view?.positions.map(p => p.componentId));
  const members = new Set(apps.flatMap(app => app.componentIds));
  const reserved: { x: number; top: number; bottom: number }[] = [];
  function place(id: string, count: number): FlowPoint {
    const { x, y } = positions.get(id)!;
    const above = header;
    const below = (count - 1) * pitch + NODE_HEIGHT + 18;
    let top = y;
    for (const r of reserved.slice().sort((a, b) => a.bottom - b.bottom)) {
      if (Math.abs(x - r.x) < NODE_WIDTH + 36 && top - above < r.bottom + 16 && top + below > r.top - 16)
        top = r.bottom + 16 + above;
    }
    reserved.push({ x, top: top - above, bottom: top + below });
    return { x, y: top };
  }
  for (const { componentIds } of apps) {
    const pinned = componentIds.find(id => fixed.has(id));
    const anchor = pinned ?? componentIds[0]!;
    // Automatic rows follow component IDs. Start at the highest member so no row above the app stays empty.
    if (!pinned) positions.set(anchor, { x: positions.get(anchor)!.x, y: Math.min(...componentIds.map(id => positions.get(id)!)
      .filter(p => p.x === positions.get(anchor)!.x).map(p => p.y)) });
    const { x, y } = place(anchor, componentIds.length);
    componentIds.forEach((id, row) => positions.set(id, { x, y: y + row * pitch }));
  }
  const singles = [...positions.keys()].filter(id => !members.has(id));
  singles.sort((a, b) => Number(fixed.has(b)) - Number(fixed.has(a)) || positions.get(a)!.y - positions.get(b)!.y);
  for (const id of singles) positions.set(id, place(id, 1));
}

export function applicationPanel(app: Folder, positions: Map<string, FlowPoint>, signal: AbortSignal,
  change: (id: string, y: number, height: number) => void, redraw: () => void) {
  const { x, y } = positions.get(app.componentIds[0]!)!;
  const panel = svg('g', { class: 'application', 'data-category': app.category, 'data-anchor': app.componentIds[0]!, transform: `translate(${x - 14},${y - header})` });
  const sheet = svg('rect', { width: 244, rx: 16, class: 'app-sheet' });
  const shadow = svg('rect', { width: 244, rx: 16, y: 4, class: 'app-shadow' });
  const toggle = svg('g', { role: 'button', tabindex: 0, class: 'app-toggle', 'aria-expanded': 'true' });
  const label = svg('text', { x: 38, y: 28, class: 'app-name', translate: 'no' },
    app.explicit && [...app.label].length > 14 ? [...app.label].slice(0, 13).join('') + '…' : app.label);
  if (!app.explicit) label.removeAttribute('translate');
  const replicas = svg('text', { x: 198, y: 28, 'text-anchor': 'end', class: 'app-replicas' });
  const arrow = svg('path', { d: 'M211 25l6 -6 6 6' });
  const title = svg('title', { translate: 'no' }, app.label);
  if (!app.explicit) title.removeAttribute('translate');
  toggle.append(title, svg('rect', { width: 244, height: 44, rx: 14 }),
    svg('path', { d: 'M15 14h7l4 4h4v13H15z M15 20h15' }), label, replicas, arrow);
  panel.append(shadow, sheet, toggle);
  // Measure after attachment so long names in any script leave room for the count.
  queueMicrotask(() => {
    if (signal.aborted || !app.explicit) return;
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
