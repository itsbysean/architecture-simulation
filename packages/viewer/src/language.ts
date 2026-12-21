export const languages = { en: 'English', ko: '한국어', ja: '日本語', 'zh-CN': '简体中文' };
type Language = keyof typeof languages;
const key = 'architecture-simulation.language';
export type Messages = Record<string, string[]>;

export function supported(tag?: string | null): Language | undefined {
  const code = tag?.toLowerCase();
  if (!code) return;
  if (/^zh(?:$|-(?:cn|sg|hans)(?:-|$))/.test(code)) return 'zh-CN';
  const base = code.split('-')[0];
  if (base === 'en' || base === 'ko' || base === 'ja') return base;
}

export function preferred(): Language {
  const linked = supported(new URL(location.href).searchParams.get('lang'));
  if (linked) return linked;
  try {
    const saved = supported(localStorage.getItem(key));
    if (saved) return saved;
  } catch { /* Local files and private windows can deny storage. */ }
  return navigator.languages.map(supported).find(Boolean) ?? supported(navigator.language) ?? 'en';
}

export function languagePicker(onChange: (language: Language) => void): HTMLSelectElement {
  const picker = document.createElement('select');
  picker.className = 'language-picker';
  picker.translate = false;
  const apply = (language: Language): void => {
    document.documentElement.lang = language;
    picker.value = language;
    picker.setAttribute('aria-label', { en: 'Language', ko: '언어', ja: '言語', 'zh-CN': '语言' }[language]);
    onChange(language);
  };
  for (const [value, label] of Object.entries(languages)) {
    const option = new Option(label, value);
    option.lang = value;
    picker.add(option);
  }
  picker.addEventListener('change', () => {
    const choice = supported(picker.value) ?? 'en';
    try { localStorage.setItem(key, choice); } catch { /* The current document still works offline. */ }
    const url = new URL(location.href);
    if (url.searchParams.has('lang')) {
      url.searchParams.set('lang', choice);
      try { history.replaceState(history.state, '', url); } catch { /* Restricted file origins. */ }
    }
    apply(choice);
  });
  apply(preferred());
  return picker;
}

// Match fixed UI templates using their literal separators. Never interpret values as markup.
function fields(parts: string[], source: string): string[] | undefined {
  if (!source.startsWith(parts[0]!) || !source.endsWith(parts.at(-1)!)) return;
  const values: string[] = [];
  let offset = parts[0]!.length;
  for (let i = 1; i < parts.length; i++) {
    const token = parts[i]!;
    const end = i === parts.length - 1 ? source.length - token.length : source.indexOf(token, offset);
    if (end < offset) return;
    values.push(source.slice(offset, end));
    offset = end + token.length;
  }
  return values;
}

export function translator(messages: Messages, language: Language) {
  const index = { en: -1, ko: 0, ja: 1, 'zh-CN': 2 }[language];
  const exact = (s: string): string => Object.hasOwn(messages, s) ? messages[s]![index] ?? s : s;
  const patterns = Object.keys(messages).filter(k => k.includes('{}')).sort((a,b) => b.length - a.length)
    .map(k => ({ parts: k.split('{}'), translation: exact(k) }));
  return (source: string): string => {
    if (language === 'en') return source;
    const key = source.trim();
    if (!key || !/[a-z]/i.test(key)) return source;
    let value = exact(key);
    if (key === value) {
      for (const { parts, translation } of patterns) {
        const args = fields(parts, key);
        if (!args) continue;
        let i = 0;
        value = translation.replaceAll('{}', () => exact(args[i++] ?? ''));
        break;
      }
    }
    return source.replace(key, () => value);
  };
}
