import type { Architecture } from '@architecture-simulation/contract';
import { paperModel } from './paper-models.mjs';

type Kind = Architecture['components'][number]['kind'];
const templates = new Map<Kind, SVGSVGElement>();

export function componentIcon(kind: Kind): SVGSVGElement {
  let template = templates.get(kind);
  if (!template) {
    // Only bundled artwork enters the parser. Labels and counts stay in text nodes.
    const doc = new DOMParser().parseFromString(paperModel(kind), 'image/svg+xml');
    if (!(doc.documentElement instanceof SVGSVGElement)) throw new Error('Invalid paper model');
    template = document.importNode(doc.documentElement, true);
    template.setAttribute('class', 'kind-icon');
    template.setAttribute('data-kind', kind);
    templates.set(kind, template);
  }
  return template.cloneNode(true) as SVGSVGElement;
}
