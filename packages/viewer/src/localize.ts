import { languagePicker, translator } from './language';
import messages from './messages.json';

// Preserve model-authored prose, identifiers, code and the original input values.
const raw = '[translate=no],pre,code,#model-title,.model-fullname,.explorer-item span,.graph-card .node-label,.graph-card > title,#workload-select,.model-source,tbody th[scope=row]';
const attributes = ['aria-label', 'aria-description', 'aria-valuetext', 'title', 'placeholder'];
export function localize(root: HTMLElement, signal: AbortSignal): HTMLSelectElement {
  let translate = (s: string): string => s;
  const originals = new WeakMap<Node, { source: string; display: string }>();

  function render(node: Node): void {
    const current = node.nodeValue;
    if (!current || (!originals.has(node) && !/[A-Za-z]/.test(current))) return;
    const previous = originals.get(node);
    const source = previous?.display === current ? previous.source : current;
    const owner = node instanceof Attr ? node.ownerElement : node.parentElement;
    let display = translate(source);
    // Only the type and projection are interface labels. The name can itself be a UI word.
    const graph = owner?.matches('.graph-node') && node instanceof Attr && node.name === 'aria-label';
    if (graph || owner?.matches('#component-select option, [data-explorer-id], .inspector-component span')) {
      const heading = owner?.matches('.inspector-component span');
      const split = source.lastIndexOf(heading ? ' — ' : ' (');
      const prefix = graph ? source.indexOf(': ') : -1;
      if (split >= 0) {
        const start = split + (heading ? 3 : 2);
        const end = heading ? source.length : source.length - 1;
        display = (prefix < 0 ? '' : translate(source.slice(0, prefix))) +
          source.slice(Math.max(0, prefix), start) + translate(source.slice(start, end)) + source.slice(end);
      }
    }
    if (display !== source) originals.set(node, { source, display });
    else originals.delete(node);
    if (display !== current) node.nodeValue = display;
  }

  function visit(node: Node): void {
    if (node instanceof Text) {
      if (!node.parentElement?.closest(raw)) render(node);
    } else if (node instanceof Element && !node.closest(raw)) {
      for (const name of attributes) {
        const attr = node.getAttributeNode(name);
        if (attr) render(attr);
      }
      for (const child of node.childNodes) visit(child);
    }
  }

  // Studio updates individual counters and mounts panels on demand. Translate only new
  // text and accessible names, leaving the active worker, controls and replay intact.
  const observer = new MutationObserver(records => {
    for (const record of records) {
      if (!root.contains(record.target)) continue;
      if (record.type === 'childList') {
        for (const node of record.addedNodes) visit(node);
      } else if (record.type === 'attributes' && record.target instanceof Element) {
        const attr = record.target.getAttributeNode(record.attributeName!);
        if (attr && !record.target.closest(raw)) render(attr);
      } else if (record.type === 'characterData') visit(record.target);
    }
  });
  signal.addEventListener('abort', () => observer.disconnect(), { once: true });
  return languagePicker(language => {
    observer.disconnect();
    translate = translator(messages, language);
    visit(root);
    if (language !== 'en') observer.observe(root, { subtree: true, childList: true, characterData: true, attributeFilter: attributes });
  });
}
