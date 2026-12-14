import { el, link, paragraph, chapterLink, chapterLabel, formatDate, copy } from './ui.js';
import { chapterState, update } from './progress.js';
import { mountSimulations } from './simulations/index.js?v=columns-1';

export function article(main, item, model, snapshot) {
  const chapter = Boolean(item.chapter);
  const listing = chapter ? 'textbooks/' : 'columns/';
  const series = chapter ? model.textbooks : model.columns.filter(entry => entry.status === 'published' && entry.path)
    .sort((a, b) => a.id.localeCompare(b.id));
  const index = series.indexOf(item);
  const neighbor = (entry, label) => chapter ? chapterLink(entry) : link(entry.path, `${label}${entry.title}`);
  const template = document.querySelector('#article-body');
  const content = el('article',{class:'article'},el('h1',{},chapter ? chapterLabel(item) : item.title));
  const nav = el('nav',{class:'article-nav','aria-label':'教材ナビゲーション'});
  if (index > 0 && series[index - 1]?.path) nav.append(neighbor(series[index - 1], '前のコラム　'));
  nav.append(link(listing,'一覧へ戻る'));
  if (index >= 0 && series[index + 1]?.path) nav.append(neighbor(series[index + 1], '次のコラム　'));
  main.replaceChildren(content,nav);
  if (item.status !== 'published' || !template) {
    content.append(el('span',{class:'tag'},'準備中'),paragraph('教材本文の取り込みをお待ちください。'));
    return;
  }
  const status = paragraph('','muted');
  const meter = el('progress',{value:0,max:100,'aria-label':'読了進捗'});
  const title = chapter ? '学習完了' : 'ブックマーク';
  const toggle = el('button',{onclick:() => update(state => {
    const now = new Date().toISOString();
    if (chapter) {
      const entry = state.chapters[item.id] ??= { viewedAt:now };
      if (entry.completedAt) delete entry.completedAt;
      else entry.completedAt = now;
    } else {
      const entry = state.columns[item.id] ??= { viewedAt:now };
      entry.bookmarked = !entry.bookmarked;
    }
  })}, title);
  const dates = item.scheduledAt ? [
    `配信予定日 ${item.scheduledAt}`,
    item.regeneratedAt && `再生成日 ${item.regeneratedAt}`,
    item.createdAt && `新規作成日 ${item.createdAt}`,
    `公開日 ${item.publishedAt}`
  ].filter(Boolean).join(' ／ ') : formatDate(item.publishedAt);
  content.append(paragraph(`${dates} ／ ${item.readingMinutes ?? '—'}分${item.difficulty != null ? ` ／ 難易度 ${item.difficulty}` : ''}`,'muted'),
    status,meter,template.content.cloneNode(true),toggle);
  if (item.quizId && model.quizzes.some(quiz => quiz.id === item.quizId)) {
    const quizLink = () => link(`tests/chapter/?quiz=${encodeURIComponent(item.quizId)}`,'理解度テストへ');
    nav.append(quizLink());
    if (!chapter) content.querySelector('#check')?.append(quizLink());
  }
  for (const related of item.relatedChapters ?? []) {
    const match = model.textbooks.find(entry => entry.id === related && entry.path);
    if (match) nav.append(chapterLink(match));
  }
  for (const pre of content.querySelectorAll('pre')) {
    const text = (pre.querySelector('code') ?? pre).textContent;
    const button = el('button',{type:'button',onclick:() => copy(text,button)},'コードをコピー');
    pre.before(button);
  }
  for (const table of content.querySelectorAll('table')) {
    const wrapper = el('div',{class:'scroll-table',tabindex:'0',role:'region','aria-label':'比較表'});
    table.before(wrapper);
    wrapper.append(table);
  }
  mountSimulations(content);
  const goals = [...content.querySelectorAll('input[data-goal]')];
  for (const goal of goals) goal.addEventListener('change',() => {
    const checked = goal.checked;
    update(state => {
      const entries = chapter ? state.chapters : state.columns;
      const entry = entries[item.id] ??= { viewedAt:new Date().toISOString() };
      (entry.goals ??= {})[goal.dataset.goal] = checked;
    });
  });
  const sections = [...content.querySelectorAll('section[id]')];
  const toc = document.querySelector('#toc');
  const tocLinks = sections.map(section => el('a',{href:`#${section.id}`},section.querySelector('h2,h3')?.textContent ?? section.id));
  if (sections.length) {
    toc.hidden = false;
    toc.append(el('h2',{},'ページ内目次'),el('ul',{},tocLinks.map(entry => el('li',{},entry))));
    const mobile = el('details',{class:'mobile-toc'},el('summary',{},'ページ内目次'),
      el('ul',{},tocLinks.map(entry => el('li',{},entry.cloneNode(true)))));
    meter.after(mobile);
  }
  const saved = chapter ? snapshot().chapters[item.id]?.section : snapshot().columns[item.id]?.section;
  let active = saved;
  function viewport() {
    const top = document.querySelector('header').getBoundingClientRect().bottom;
    const boundary = Math.max(90,top + 55);
    const index = sections.findLastIndex(section => section.getBoundingClientRect().top <= boundary);
    for (const [i, entry] of tocLinks.entries()) {
      if (i === index) entry.setAttribute('aria-current','location');
      else entry.removeAttribute('aria-current');
    }
    const bounds = content.getBoundingClientRect();
    const distance = Math.max(1,bounds.height - innerHeight + boundary);
    meter.value = Math.min(100,Math.max(0,(boundary - bounds.top) / distance * 100));
    const section = sections[index]?.id;
    if (section && section !== active) {
      active = section;
      update(state => {
        const entries = chapter ? state.chapters : state.columns;
        if (entries[item.id]) entries[item.id].section = section;
      });
    }
  }
  update(state => {
    const at = new Date().toISOString();
    const entries = chapter ? state.chapters : state.columns;
    (entries[item.id] ??= {}).viewedAt = at;
    state.lastPage = { id:item.id, at };
  });
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  requestAnimationFrame(() => {
    const target = location.hash ? sections.find(section => `#${section.id}` === location.hash) : sections.find(section => section.id === saved);
    target?.scrollIntoView();
    viewport();
    addEventListener('scroll',viewport,{passive:true});
    addEventListener('resize',viewport);
  });
  function refresh() {
    const state = snapshot();
    const entry = chapter ? state.chapters[item.id] : state.columns[item.id];
    const selected = Boolean(chapter ? entry?.completedAt : entry?.bookmarked);
    const mastery = chapter ? chapterState(state,item) : null;
    status.textContent = chapter ? `${mastery.reading} ／ ${mastery.mastery}` : '既読';
    toggle.textContent = selected ? chapter ? '学習完了を取り消す' : 'ブックマークを解除' : title;
    toggle.setAttribute('aria-pressed',String(selected));
    for (const goal of goals) goal.checked = Boolean(entry?.goals?.[goal.dataset.goal]);
  }
  refresh();
  return refresh;
}
