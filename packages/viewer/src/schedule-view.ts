import type { Architecture, SimulationResult } from '@architecture-simulation/contract';
import { svg } from './dom';
import type { FlowPoint } from './flow-timeline';
import type { ReplayState } from './replay-state';

type Schedule = NonNullable<Architecture['schedules']>[number];

const triggerText = ({ trigger }: Schedule): string => trigger.kind === 'fixed-interval' ? `Every ${trigger.intervalMs} ms` : `Delay ${trigger.delayMs} ms`;
const write = (node: Element, value: string): void => { if (node.textContent !== value) node.textContent = value; };

/** Display-only trigger source of one schedule. Its counts are never sampled particles. */
export class ScheduleView {
  readonly node = svg('g', { class: 'schedule', role: 'img' });
  private readonly rule = svg('text', { x: 62, y: 48, class: 'client-rate' });
  private readonly values = ['Unfinished', 'Succeeded', 'Failed'].map((label, i) => {
    const x = [39, 112, 180][i]!;
    return { label, value: svg('text', { x, y: 103, 'text-anchor': 'middle', class: 'client-count' }), caption: svg('text', { x, y: 86, 'text-anchor': 'middle' }, label) };
  });
  private readonly triggers = svg('text', { x: 108, y: 126, 'text-anchor': 'middle' });
  private result: SimulationResult | undefined;

  constructor(private readonly id: string, position: FlowPoint) {
    this.node.setAttribute('transform', `translate(${position.x} ${position.y})`);
    this.node.dataset['scheduleId'] = id;
    const clock = svg('g', { class: 'schedule-clock', 'aria-hidden': 'true' });
    clock.append(svg('circle', { cx: 31, cy: 33, r: 22 }), svg('path', { d: 'M31 20V33L41 39' }));
    this.node.append(svg('rect', { class: 'schedule-surface', width: 216, height: 136, rx: 12 }), clock,
      svg('text', { x: 62, y: 28, class: 'node-label', translate: 'no' }, [...id].length > 16 ? [...id].slice(0, 15).join('') + '…' : id), this.rule,
      svg('rect', { x: 5, y: 68, width: 206, height: 68, rx: 9, class: 'client-panel' }),
      ...this.values.flatMap(v => [v.caption, v.value]), this.triggers);
  }

  setResult(model: Architecture, result?: SimulationResult): void {
    this.result = result;
    this.update(model);
  }

  update(model: Architecture, state?: ReplayState): void {
    const schedule = model.schedules?.find(item => item.id === this.id);
    if (!schedule) return;
    const saved = state?.aggregate?.counters.schedules?.find(item => item.scheduleId === this.id);
    const final = state ? undefined : this.result?.schedules?.find(item => item.scheduleId === this.id);
    const totals = saved ? [saved.waiting + saved.active + saved.denied, saved.succeeded, saved.failed]
      : [final?.unfinished, final?.succeeded, final?.failed];
    const counts = saved ?? final;
    write(this.rule, triggerText(schedule));
    this.values.forEach(({ value }, i) => write(value, String(totals[i] ?? '—')));
    write(this.triggers, `Skipped ${counts?.skipped ?? '—'} · Rejected ${counts?.rejected ?? '—'}`);
    const label = this.values.map(v => v.label + ' ' + v.value.textContent).join(', ');
    this.node.setAttribute('aria-label', `Scheduled job ${this.id}, ${this.rule.textContent}, target ${schedule.targetId}. ${label}. Triggered ${counts?.triggered ?? '—'}. ${this.triggers.textContent}`);
  }
}
