export const root = new URL('../../', import.meta.url);
export const url = path => new URL(path, root).href;
export function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value == null || value === false) continue;
    if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else node.setAttribute(key, value === true ? '' : value);
  }
  node.append(...children.flat(Infinity).filter(value => value != null));
  return node;
}
export const link = (path, label, attrs = {}) => el('a', { href: url(path), ...attrs }, label);
export const paragraph = (text, cls = '') => el('p', { class: cls }, text);
export const formatDate = value => value ? new Intl.DateTimeFormat('ja-JP', { dateStyle: 'medium' }).format(new Date(value)) : '—';
export const chapterLabel = chapter => chapter.title === `第${chapter.chapter}章` ? chapter.title : `第${chapter.chapter}章 ${chapter.title}`;
export const chapterLink = chapter => chapter.path ? link(chapter.path, chapterLabel(chapter)) : el('span', {}, chapterLabel(chapter));
export function panel(title, ...content) { return el('section', { class: 'panel' }, el('h2', {}, title), ...content); }
export function select(label, choices) {
  const input = el('select', { 'aria-label': label }, choices.map(([value, name]) => el('option', { value }, name)));
  return input;
}
export function match(item, needle) {
  const text = [item.title, item.description, ...item.tags ?? [], ...item.keywords ?? []].join(' ').normalize('NFKC').toLowerCase();
  return needle.normalize('NFKC').toLowerCase().trim().split(/\s+/).every(word => text.includes(word));
}
export async function copy(text, button) {
  try { await navigator.clipboard.writeText(text); button.textContent = 'コピーしました'; }
  catch { button.textContent = 'コピーできませんでした'; }
}
