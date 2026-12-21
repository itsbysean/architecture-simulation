import { languagePicker, translator, supported } from '../packages/viewer/src/language';
import common from '../packages/viewer/src/messages.json';
import site from './messages.json';

const messages = { ...common, ...site };
const links = [...document.querySelectorAll<HTMLAnchorElement>('a[href^="./"]')];
const navigation = document.querySelector('nav')!;
const paragraphs = [...document.querySelectorAll('p:has(> code)')].map(element => {
  const original = [...element.childNodes];
  const code = [...element.querySelectorAll('code')];
  return { element, original, code, key: original.filter(n => n instanceof Text).map(n => n.textContent).join('') };
});
const texts: [Text, string][] = [];
const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
while (walker.nextNode()) {
  const node = walker.currentNode as Text;
  if (node.data.trim() && !node.parentElement!.closest('script, pre, code, svg, .brand, .footer-brand, p:has(> code)')) texts.push([node, node.data]);
}
const heading = document.title;
const images = [...document.querySelectorAll<HTMLImageElement>('img[alt]:not([alt=""])')].map(image => ({ image, alt: image.alt, src: image.src }));
const buttons = [...document.querySelectorAll<HTMLAnchorElement>('a[aria-label]')].map(link => ({ link, label: link.getAttribute('aria-label')! }));
const picker = languagePicker(lang => {
  const t = translator(messages, lang);
  for (const [node, source] of texts) node.data = t(source);
  for (const { element, original, code, key } of paragraphs) {
    const parts = t(key).split('@');
    if (parts.length === code.length + 1) element.replaceChildren(...parts.flatMap((part, i) => i ? [code[i-1]!, part] : [part]));
    else element.replaceChildren(...original);
  }
  document.title = lang === 'en' ? heading : document.querySelector('h1')!.innerText.replaceAll('\n', ' ') + ' · Architecture Simulation';
  navigation.setAttribute('aria-label', t('Main navigation'));
  for (const { link, label } of buttons) link.setAttribute('aria-label', lang === 'en' ? label : t('Open Simulation') + ' · ' + (link.closest('article')?.querySelector('h2')?.textContent ?? t('Asynchronous Notification — Increased Traffic')));
  for (const { image, alt, src } of images) {
    image.src = lang === 'en' ? src : src.replace(/\.webp$/, '.' + lang + '.webp');
    image.alt = lang === 'en' ? alt : image.closest('article')?.querySelector('.architecture-line')?.textContent ?? t('Asynchronous Notification — Increased Traffic');
  }
  for (const link of links) {
    const url = new URL(link.href);
    if (!url.pathname.endsWith('.html')) continue;
    url.searchParams.set('lang', lang);
    link.href = url.href;
  }
});
document.querySelector('.github-link')!.before(picker);

// Read the rendered text at click time so the clipboard follows language changes.
for (const quote of document.querySelectorAll('blockquote')) {
  const panel = document.createElement('div');
  panel.className = 'prompt-panel';
  const copy = document.createElement('button');
  copy.type = 'button';
  copy.className = 'copy-prompt';
  const status = document.createElement('span');
  status.setAttribute('role', 'status');
  const actions = document.createElement('div');
  actions.className = 'prompt-actions';
  quote.before(panel);
  actions.append(copy, status);
  panel.append(quote, actions);
  let generation = 0;
  const reset = () => {
    generation++;
    copy.textContent = translator(messages, supported(picker.value) ?? 'en')('Copy prompt');
    status.textContent = '';
  };
  reset();
  picker.addEventListener('change', reset);
  copy.addEventListener('click', async () => {
    const t = translator(messages, supported(picker.value) ?? 'en');
    const current = ++generation;
    const content = quote.textContent!.trim();
    try {
      await navigator.clipboard.writeText(content);
      if (current !== generation) return;
      status.textContent = t('Copied');
      window.setTimeout(() => {
        if (current === generation) status.textContent = '';
      }, 2400);
    } catch {
      if (current !== generation) return;
      const range = document.createRange();
      range.selectNodeContents(quote);
      const selection = window.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(range);
      status.textContent = t('Text selected. Use your device’s Copy command.');
    }
  });
}
