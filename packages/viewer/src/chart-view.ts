import { element, svg } from './dom';
import { disclosure, metricTable, formatMetric } from './metric-ui';
export interface TimeValue { timeUs: number; value: number | null }
export interface ChartSeries { label: string; values: TimeValue[] }
const LEFT = 48, TOP = 18, WIDTH = 240, HEIGHT = 104;
/** Null samples break the path. Horizontal holds are display holds, not interpolation. */
export function stepPath(values: readonly TimeValue[], endUs: number, maximum: number): string {
  const x = (t: number): number => LEFT + t / Math.max(1, endUs) * WIDTH;
  const y = (v: number): number => TOP + HEIGHT - v / Math.max(1, maximum) * HEIGHT;
  let path = '', connected = false;
  for (const p of values) { if (p.value === null) { connected = false; continue; } path += connected ? ` H${x(p.timeUs)} V${y(p.value)}` : ` M${x(p.timeUs)},${y(p.value)}`; connected = true; }
  return path.trim();
}
let chartId = 0;
/** Static bounded paths/table. Only the cursor changes at replay notification rate. */
export class StepChart {
  readonly node = element('figure', undefined, 'compact-chart');
  private readonly cursor: SVGLineElement;
  constructor(title: string, series: ChartSeries[], private readonly endUs: number, source: string) {
    const uid = `architecture-simulation-chart-${++chartId}`;
    const plot = svg('svg', { viewBox: '0 0 300 150', role: 'img', 'aria-labelledby': `${uid}-title`, 'aria-describedby': `${uid}-caption` });
    plot.append(svg('title', { id: `${uid}-title` }, title));
    const all = series.flatMap(s => s.values.filter(p => p.value !== null).map(p => p.value!)); const maximum = Math.max(1, ...all);
    for (const value of [...new Set([0, Math.ceil(maximum / 2), maximum])]) { const y = TOP + HEIGHT - value / maximum * HEIGHT; plot.append(svg('path', { d: `M${LEFT},${y}h${WIDTH}`, class: 'chart-grid' }), svg('text', { x: LEFT - 6, y: y + 4, 'text-anchor': 'end' }, formatMetric(value))); }
    plot.append(svg('text', { x: LEFT, y: 11 }, 'Count'), svg('path', { d: `M${LEFT},${TOP}V${TOP + HEIGHT}h${WIDTH}`, class: 'chart-axis' }));
    series.forEach((s, index) => {
      plot.append(svg('path', { d: stepPath(s.values, endUs, maximum), class: `chart-line chart-series-${index % 3}` }));
      // Bounded real sample markers; every sample still contributes to the path/table.
      const stride = Math.max(1, Math.ceil(s.values.length / 256));
      let dots = ''; for (let i = 0; i < s.values.length; i += stride) { const p = s.values[i]!; if (p.value !== null) { const x = LEFT + p.timeUs / Math.max(1, endUs) * WIDTH, y = TOP + HEIGHT - p.value / maximum * HEIGHT; dots += `M${x - 1.5},${y}a1.5,1.5 0 1,0 3,0a1.5,1.5 0 1,0 -3,0 `; } }
      plot.append(svg('path', { d: dots, class: `chart-dots chart-series-${index % 3}` }));
    });
    this.cursor = svg('line', { y1: TOP, y2: TOP + HEIGHT, class: 'chart-cursor', visibility: 'hidden' }); plot.append(this.cursor);
    plot.append(svg('text', { x: LEFT, y: 142 }, '0 ms'), svg('text', { x: LEFT + WIDTH, y: 142, 'text-anchor': 'end' }, `${formatMetric(endUs / 1000)} ms`));
    const caption = element('figcaption', `Full calculated run · ${series.map((s, i) => `${['Solid', 'Dashed', 'Dotted'][i % 3]}: ${s.label}`).join('; ')}. Later points are future to the replay cursor.`); caption.id = `${uid}-caption`;
    this.node.append(plot, caption);
    const values = series[0]?.values ?? [];
    this.node.append(disclosure('Chart sample values', element('p', `${source} Steps hold saved values; intermediate changes are not observed. Markers are bounded to256 per series. No seek control.`, 'hint'), metricTable(`${title} — actual saved samples`, ['Virtual ms', ...series.map(s => s.label)], values, (p) => { const i = values.indexOf(p); return [p.timeUs / 1000, ...series.map(s => s.values[i]?.value ?? 'Unavailable')]; })));
    if (!all.length) this.node.prepend(element('p', 'Saved history unavailable for this selection.', 'hint'));
  }
  setCursor(timeUs?: number): void { this.cursor.setAttribute('visibility', timeUs === undefined ? 'hidden' : 'visible'); if (timeUs !== undefined) { const x = LEFT + Math.max(0, Math.min(this.endUs, timeUs)) / Math.max(1, this.endUs) * WIDTH; this.cursor.setAttribute('x1', String(x)); this.cursor.setAttribute('x2', String(x)); } }
  dispose(): void { this.node.replaceChildren(); }
}

/** The same saved broker series serves Inspector and Results. No inferred history. */
export function brokerHistory(data: import('@architecture-simulation/contract').VisualizationData | undefined, id: string): ChartSeries[] {
  if (!data) return [];
  const frames = [...data.frames]; const last = frames.at(-1);
  if (!last || last.timeUs !== data.final.timeUs || last.ordinal !== data.final.ordinal) frames.push(data.final);
  return [ ['Backlog / reserved copies', 'queuedCopies'], ['In-flight copies', 'inFlightCopies'] ].map(([label, key]) => ({ label: label!, values: frames.map(frame => ({ timeUs: frame.timeUs, value: frame.counters.brokers.find(b => b.componentId === id)?.[key as 'queuedCopies' | 'inFlightCopies'] ?? null })) }));
}
export function componentHistory(result: import('@architecture-simulation/contract').SimulationResult | undefined, id: string): ChartSeries[] {
  if (!result) return [];
  return [ ['In progress', 'active'], ['Component waiting', 'queued'] ].map(([label, key]) => ({ label: label!, values: result.snapshots.map(frame => ({ timeUs: frame.atUs, value: frame.components.find(c => c.componentId === id)?.[key as 'active' | 'queued'] ?? null })) }));
}
