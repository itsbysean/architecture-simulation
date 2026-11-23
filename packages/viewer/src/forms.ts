import type { Distribution, Traffic } from '@architecture-simulation/contract';
import { button, element } from './dom';
import { distributionAs, trafficAs } from './model';

export interface Change { path: string; value: unknown }
let nextId = 0;
const names: Record<string, string> = {
  durationMs: 'Duration (ms)', drainMs: 'Drain (ms)', sampleIntervalMs: 'Sample interval (ms)', seed: 'Seed', replicas: 'Replicas', concurrency: 'Concurrency', queueCapacity: 'Waiting capacity',
  capacity: 'Backlog capacity', capacityPerPartition: 'Capacity per partition', capacityPerSubscription: 'Capacity per subscription', partitions: 'Partitions', hitRatio: 'Hit ratio', failureProbability: 'Failure probability',
  valueMs: 'Fixed time (ms)', minMs: 'Minimum time (ms)', maxMs: 'Maximum time (ms)', meanMs: 'Arithmetic mean (ms)', stddevMs: 'Arithmetic standard deviation (ms)', rps: 'Rate (requests/s)', startRps: 'Start rate (requests/s)', endRps: 'End rate (requests/s)', baseRps: 'Base rate (requests/s)', peakRps: 'Peak rate (requests/s)', startMs: 'Spike start (ms)', endMs: 'Spike end (ms)', maxEvents: 'Event budget', maxActiveRoots: 'Active-root budget', maxMessages: 'Live-message budget'
};
function constraints(key: string): { min: number; max: number; integer: boolean } {
  if (key === 'seed') return { min: 0, max: 4294967295, integer: true };
  if (key === 'replicas') return { min: 1, max: 128, integer: true };
  if (key === 'concurrency') return { min: 1, max: 4096, integer: true };
  if (key === 'partitions') return { min: 1, max: 256, integer: true };
  if (key === 'hitRatio' || key === 'failureProbability') return { min: 0, max: 1, integer: false };
  if (key === 'sampleIntervalMs') return { min: 100, max: 10000, integer: false };
  if (key === 'maxEvents') return { min: 1, max: 5000000, integer: true };
  if (key === 'maxActiveRoots') return { min: 1, max: 200000, integer: true };
  if (key === 'maxMessages') return { min: 1, max: 500000, integer: true };
  if (key.endsWith('Ms')) return { min: key === 'durationMs' ? 1 : 0, max: 3600000, integer: false };
  if (key.endsWith('Rps') || key === 'rps') return { min: 0, max: 100000, integer: false };
  return { min: key === 'queueCapacity' ? 0 : 1, max: 100000, integer: true };
}

/** A local form stage. Only explicit Apply submits the changes to the shared validator. */
export class ParameterForm {
  readonly node = element('form');
  readonly fields = element('fieldset');
  private readonly content = element('div');
  private readonly error = element('p', '', 'field-error');
  private readonly actions = element('div', undefined, 'form-actions');
  private readonly changes = new Map<string, unknown>();
  private readonly controls = new Map<string, HTMLInputElement>();
  dirty = false;
  constructor(title: string, private readonly apply: (changes: Change[]) => { ok: boolean; message?: string; paths?: string[] }, private readonly discard: () => void, private readonly changed: () => void, private readonly original: (path: string) => unknown) {
    const legend = element('legend', title); this.fields.append(legend, this.content, this.error, this.actions); this.node.append(this.fields);
    this.node.noValidate = true; this.node.setAttribute('aria-label', title); this.error.id = `form-error-${++nextId}`; this.error.setAttribute('aria-live', 'polite');
    this.actions.append(button('Discard changes', discard), element('button', 'Apply changes'));
    (this.actions.lastChild as HTMLButtonElement).type = 'submit';
    this.node.addEventListener('submit', event => {
      event.preventDefault();
      const result = this.apply([...this.changes].map(([path, value]) => ({ path, value })));
      if (result.ok) { this.error.textContent = ''; this.dirty = false; this.changed(); }
      else {
        this.error.textContent = `${result.message ?? 'Invalid values.'} Changes were not applied; the previous valid model is kept.`;
        for (const [path, control] of this.controls) if (result.paths?.some(errorPath => errorPath === path || errorPath.startsWith(`${path}/`) || path.startsWith(`${errorPath}/`))) control.setAttribute('aria-invalid', 'true');
        const first = [...this.controls.values()].find(control => control.isConnected && control.getAttribute('aria-invalid') === 'true'); first?.focus();
      }
    });
  }
  private edit(path: string, value: unknown): void {
    this.error.textContent = ''; for (const control of this.controls.values()) control.removeAttribute('aria-invalid');
    this.changes.set(path, value);
    if (!this.dirty) { this.dirty = true; this.changed(); }
  }
  numeric(path: string, value: number, parent: HTMLElement = this.content, onValue?: (value: number) => void): HTMLInputElement {
    const key = path.split('/').at(-1)!; const bounds = constraints(key); const id = `parameter-${++nextId}`;
    const row = element('div', undefined, 'parameter'); const label = element('label', names[key] ?? key); label.htmlFor = id;
    const input = element('input'); input.id = id; input.name = path; input.type = 'number'; input.required = true; input.value = Number.isFinite(value) ? String(value) : '';
    input.min = String(bounds.min); input.max = String(bounds.max); input.step = bounds.integer ? '1' : 'any';
    const original = this.original(path); const hint = element('small', `${bounds.min}–${bounds.max}${bounds.integer ? ', integer' : ''}. Original: ${original === undefined ? 'new parameter' : String(original)}`);
    hint.id = `${id}-hint`; input.setAttribute('aria-describedby', `${hint.id} ${this.error.id}`);
    this.controls.set(path, input);
    input.addEventListener('input', () => { input.removeAttribute('aria-invalid'); this.error.textContent = ''; if (onValue) onValue(input.valueAsNumber); else this.edit(path, input.valueAsNumber); });
    row.append(label, hint, input); parent.append(row); return input;
  }
  distribution(path: string, initial: Distribution, label: string): void {
    let current = structuredClone(initial);
    const section = element('fieldset'); section.append(element('legend', `${label} distribution`));
    const options = element('div', undefined, 'choices'); const parameters = element('div'); const groupName = `distribution-${++nextId}`;
    const render = (): void => {
      parameters.replaceChildren();
      for (const [key, value] of Object.entries(current)) if (typeof value === 'number') this.numeric(`${path}/${key}`, value, parameters, updated => {
        (current as unknown as Record<string, unknown>)[key] = updated; this.edit(path, structuredClone(current));
      });
    };
    for (const kind of ['fixed', 'uniform', 'lognormal'] as const) {
      const id = `${groupName}-${kind}`; const input = element('input'); input.type = 'radio'; input.name = groupName; input.id = id; input.value = kind; input.checked = current.kind === kind;
      const text = element('label', kind); text.htmlFor = id;
      input.addEventListener('change', () => { current = distributionAs(kind, current); this.edit(path, structuredClone(current)); render(); });
      options.append(input, text);
    }
    section.append(options, parameters, element('small', 'Positive time is at least 1µs when sampled. Only Fixed LB routing permits zero. Lognormal caps can change the realized mean.'));
    this.content.append(section); render();
  }
  traffic(path: string, initial: Traffic, durationMs: number): void {
    let current = structuredClone(initial);
    const section = element('fieldset'); section.append(element('legend', 'Traffic schedule'));
    const options = element('div', undefined, 'choices'); const parameters = element('div'); const group = `traffic-${++nextId}`;
    const render = (): void => {
      parameters.replaceChildren();
      for (const [key, value] of Object.entries(current)) if (typeof value === 'number') this.numeric(`${path}/${key}`, value, parameters, updated => { (current as unknown as Record<string, unknown>)[key] = updated; this.edit(path, structuredClone(current)); });
    };
    for (const kind of ['constant', 'ramp', 'spike'] as const) {
      const input = element('input'); input.type = 'radio'; input.name = group; input.id = `${group}-${kind}`; input.checked = current.kind === kind;
      const label = element('label', kind); label.htmlFor = input.id;
      input.addEventListener('change', () => { current = trafficAs(kind, current, durationMs); this.edit(path, structuredClone(current)); render(); }); options.append(input, label);
    }
    section.append(options, parameters, element('small', 'Arrivals use a deterministic rate schedule. Spike start < end ≤ duration. All workloads run together.')); this.content.append(section); render();
  }
  note(text: string): void { this.content.append(element('p', text, 'hint')); }
  lock(locked: boolean): void { this.fields.disabled = locked; }
}
