import { el, link, url, match, chapterLabel, chapterLink, paragraph } from './ui.js';
import { chapterState, update } from './progress.js';

const destinations = [['','ホーム','home'],['textbooks/','教科書','textbooks'],['columns/','コラム','columns'],['tests/','テスト','tests']];
export function navigation(page, model, state) {
  const nav = el('nav', { 'aria-label': 'メインナビゲーション' }, destinations.map(([path,label,id]) =>
    link(path,label, { 'aria-current': page === id || (id === 'textbooks' && model.textbooks.some(item => item.id === page)) ||
      (id === 'columns' && model.columns.some(item => item.id === page)) ||
      (id === 'tests' && ['chapter','review','weekly','results'].includes(page)) ? 'page' : null })));
  const roadmap = document.querySelector('#roadmap');
  const drawer = el('button', { class: 'drawer', 'aria-expanded': 'false', 'aria-controls': 'roadmap', onclick: () => {
    drawer.setAttribute('aria-expanded', String(roadmap.classList.toggle('open')));
  } }, '目次');
  const dialog = el('dialog', { id: 'search-dialog', 'aria-labelledby': 'search-title' });
  const results = el('ul', { class: 'search-results' });
  const feedback = paragraph('');
  feedback.setAttribute('role','status');
  const search = el('input', { type: 'search', 'aria-label': '教材の検索語', placeholder: '教材名・キーワード', oninput: () => {
    const term = search.value.trim();
    const matches = term ? [...model.textbooks.filter(item => item.path), ...model.columns].filter(item => match(item,term)) : [];
    feedback.textContent = term ? `${matches.length}件` : '';
    results.replaceChildren(...matches.map(item => el('li', {}, link(item.path, item.chapter ? chapterLabel(item) : item.title), item.status === 'pending' ? '（準備中）' : '')));
  } });
  dialog.append(el('h2', { id: 'search-title' }, 'サイト内検索'), search, feedback, results,
    el('form', { method: 'dialog' }, el('button', {}, '閉じる')));
  document.body.append(dialog);
  const theme = el('button', { onclick: () => update(data => {
    data.theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  }) }, 'テーマ');
  document.querySelector('#header').append(
    link('', [el('img', { src: url('assets/images/logo.svg'), alt: '' }), 'Engineering Academy'], { class: 'brand' }), nav,
    el('div', { class: 'actions' }, drawer, el('button', { id: 'site-search', 'aria-haspopup': 'dialog', 'aria-controls': 'search-dialog', onclick: () => { dialog.showModal(); search.focus(); } }, '検索'), theme));
  document.querySelector('#footer').append(link('https://github.com/Soshi-1114/tech-log','GitHub'), '　', link('tests/results/','学習データの管理'));
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !dialog.open && roadmap.classList.contains('open') && drawer.getClientRects().length) {
      roadmap.classList.remove('open');
      drawer.setAttribute('aria-expanded','false');
      drawer.focus();
    }
  });
  const systemTheme = matchMedia('(prefers-color-scheme: dark)');
  let currentState = state;
  function applyTheme() {
    const mode = currentState.theme ?? (systemTheme.matches ? 'dark' : 'light');
    document.documentElement.dataset.theme = mode;
    theme.textContent = mode === 'dark' ? 'ライト' : 'ダーク';
    theme.setAttribute('aria-label', mode === 'dark' ? 'ライトモードに切り替え' : 'ダークモードに切り替え');
  }
  systemTheme.addEventListener('change', applyTheme);
  return data => {
    currentState = data;
    applyTheme();
    const open = new Map([...roadmap.querySelectorAll('details')].map(item => [item.dataset.id, item.open]));
    const scroll = roadmap.scrollTop;
    const completed = model.textbooks.filter(item => data.chapters[item.id]?.completedAt).length;
    roadmap.replaceChildren(el('div',{class:'roadmap-overview'},el('h2', {}, '学習ロードマップ'),
      paragraph(`${completed} / ${model.textbooks.length}章を完了`, 'muted'),
      el('progress', { value: completed, max: model.textbooks.length, 'aria-label': '学習進捗' })),
      ...model.curriculum.map((group,index) => {
        const chapters = model.textbooks.filter(chapter => chapter.category === group.id);
        return el('details', { 'data-id': group.id, open: open.get(group.id) ?? (index === 0 || chapters.some(chapter => chapter.id === page)) },
          el('summary', {}, group.title),
          el('ul', {}, chapters.map(chapter => {
            const entry = chapterLink(chapter);
            if (chapter.id === page) entry.setAttribute('aria-current','page');
            return el('li', {}, entry, el('small', {}, chapter.status === 'published' ? chapterState(data,chapter).reading : '準備中'));
          })));
      }));
    roadmap.scrollTop = scroll;
  };
}
