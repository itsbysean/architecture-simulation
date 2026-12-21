import { button, element } from './dom';
export const formatMetric = (value: number | null, suffix = '', empty = 'No samples'): string => value === null ? empty : `${Number(value.toFixed(3))}${suffix}`;
export type MetricRow = [string, string];
export function metricGrid(rows: MetricRow[], className = 'metric-grid'): HTMLDListElement {
  const node = element('dl', undefined, className);
  for (const [label, value] of rows) { const cell = element('div'); cell.dataset['metric'] = label; cell.append(element('dt', label), element('dd', value)); node.append(cell); }
  return node;
}
/** Format only the visible page. The source stays canonical and unchanged. */
export function metricTable<T>(title: string, headings: string[], rows: readonly T[], project: (row: T) => (string | number)[]): HTMLElement {
  const wrapper = element('div', undefined, 'table-scroll'); const node = element('table'); const caption = element('caption', title); node.append(caption);
  const head = element('thead'), heading = element('tr');
  for (const text of headings) { const cell = element('th', text); cell.scope = 'col'; heading.append(cell); } head.append(heading); node.append(head);
  const body = element('tbody'); node.append(body); wrapper.append(node); let page = 0;
  // Listeners belong to these detached-or-mounted table nodes, not a long-lived signal.
  const previous = button('Previous rows', () => { page--; draw(); }), next = button('Next rows', () => { page++; draw(); });
  const draw = (): void => {
    body.replaceChildren();
    for (const row of rows.slice(page * 200, (page + 1) * 200)) { const tr = element('tr'); project(row).forEach((value, index) => { const cell = element(index === 0 ? 'th' : 'td', String(value)); if (index === 0) (cell as HTMLTableCellElement).scope = 'row'; tr.append(cell); }); body.append(tr); }
    caption.textContent = `${title}${rows.length > 200 ? ` — rows ${page * 200 + 1}–${Math.min(rows.length, (page + 1) * 200)} of ${rows.length}` : ''}`;
    previous.disabled = page === 0; next.disabled = (page + 1) * 200 >= rows.length;
  };
  if (rows.length > 200) { const controls = element('div', undefined, 'table-pages'); controls.append(previous, next); wrapper.append(controls); }
  draw(); return wrapper;
}
export function disclosure(label: string, ...children: Node[]): HTMLDetailsElement { const node = element('details'); node.append(element('summary', label), ...children); return node; }

/** Mount labeled rows once. A replay tick only changes the values that moved. */
export function liveMetrics<K extends string>(labels: Record<K, string>, className: string) {
  const node = element('dl', undefined, 'live-metrics ' + className);
  const fields = new Map<K, HTMLElement>();
  for (const key of Object.keys(labels) as K[]) {
    const row = element('div');
    const value = element('dd', '—');
    row.dataset['counter'] = key;
    row.append(element('dt', labels[key]), value);
    node.append(row);
    fields.set(key, value);
  }
  return {
    node,
    update(values?: Record<K, string | number>): void {
      for (const [key, field] of fields) {
        const text = String(values?.[key] ?? '—');
        if (field.textContent !== text) field.textContent = text;
      }
    }
  };
}
