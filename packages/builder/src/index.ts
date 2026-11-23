import { createHash } from 'node:crypto';
import { fileHash, modelHash, parseArchitecture } from '@architecture-simulation/contract';
import assets from './generated/assets';

const digest = (text: string): string => createHash('sha256').update(text, 'utf8').digest('base64');
const escape = (text: string): string => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');

/** Model data is never interpolated into executable code or arbitrary markup. */
export function buildHtml(text: string): string {
  const parsed = parseArchitecture(text);
  if (!parsed.ok) throw new Error('Invalid architecture.');
  const js = assets.js;
  const css = assets.css;
  if (/<\/style/i.test(css) || /<\/script/i.test(js)) throw new Error('Unexpected terminator in trusted assets.');
  const csp = `default-src 'none'; script-src 'sha256-${digest(js)}'; style-src 'sha256-${digest(css)}'; worker-src blob:; connect-src 'none'; img-src data: blob:; object-src 'none'; base-uri 'none'; form-action 'none'`;
  const html = `<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${escape(csp)}"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="no-referrer"><title>Architecture Simulation</title><link rel="icon" href="data:,"><style>${css}</style></head><body><main id="app"></main><noscript>Enable JavaScript to use this offline simulator.</noscript><details class="licenses"><summary>Licenses and notices</summary><pre>${escape(assets.notices)}</pre></details><script id="architecture-simulation-model" type="application/octet-stream" data-file-hash="${fileHash(text)}" data-model-hash="${modelHash(parsed.model)}">${Buffer.from(text, 'utf8').toString('base64')}</script><script>${js}</script></body></html>\n`;
  return html;
}

/** Verify exact embedded bytes, calculation identity, and the fixed asset policy. */
export function verifyHtml(html: string, text: string): void {
  if (html !== buildHtml(text)) throw new Error('HTML does not match the complete trusted template.');
  const payload = /<script id="architecture-simulation-model" type="application\/octet-stream" data-file-hash="([a-f0-9]{64})" data-model-hash="([a-f0-9]{64})">([A-Za-z0-9+/=]*)<\/script>/.exec(html);
  const parsed = parseArchitecture(text);
  if (!payload || !parsed.ok || payload[1] !== fileHash(text) || payload[2] !== modelHash(parsed.model) || Buffer.from(payload[3]!, 'base64').toString('utf8') !== text) throw new Error('HTML model integrity mismatch.');
  const script = /<script>([\s\S]*?)<\/script>/.exec(html)?.[1]; const style = /<style>([\s\S]*?)<\/style>/.exec(html)?.[1];
  if (!script || !style || !html.includes(`sha256-${digest(script)}`) || !html.includes(`sha256-${digest(style)}`) || /unsafe-eval|unsafe-inline|sourceMappingURL|<script[^>]+src=|<link[^>]+href="(?!data:)/i.test(html)) throw new Error('HTML assets or CSP failed verification.');
}
