import { el, link, paragraph, panel, select, chapterLink, formatDate, match } from './ui.js';
import { chapterState, latestAttempt, reviewItems, update } from './progress.js';

const groupName = (model, id) => model.curriculum.find(group => group.id === id)?.title ?? id;
const latest = entries => entries.filter(entry => entry.status === 'published')
  .sort((a,b) => (b.publishedAt ?? '').localeCompare(a.publishedAt ?? '')).slice(0,3);
const emptyList = (entries, message) => entries.length ? el('ul', {}, entries.map(entry => el('li', {}, entry))) : paragraph(message,'muted');
const stat = (label,value) => el('div',{class:'stat'},el('small',{},label),el('strong',{},value));
export function home(main, model, state) {
  const total = model.textbooks.length;
  const completed = model.textbooks.filter(chapter => state.chapters[chapter.id]?.completedAt).length;
  const scores = model.textbooks.map(chapter => latestAttempt(state,chapter)?.score).filter(score => score != null);
  const previous = model.textbooks.filter(chapter => chapter.status === 'published' && state.chapters[chapter.id])
    .sort((a,b) => state.chapters[b.id].viewedAt.localeCompare(state.chapters[a.id].viewedAt))[0];
  const next = previous ?? model.textbooks.find(chapter => chapter.status === 'published');
  const history = [
    ...model.textbooks.filter(item => state.chapters[item.id]).map(item => ({ label:chapterLink(item), at:state.chapters[item.id].viewedAt })),
    ...model.columns.filter(item => state.columns[item.id]?.viewedAt).map(item => ({ label:link(item.path,item.title), at:state.columns[item.id].viewedAt })),
    ...state.attempts.map(item => ({ label:link('tests/results/',`テスト受験（${item.score}点）`), at:item.at }))
  ].sort((a,b) => b.at.localeCompare(a.at)).slice(0,5);
  const reviews = reviewItems(state);
  main.replaceChildren(
    el('section',{class:'hero'},el('h1',{},'学習ダッシュボード'),
      paragraph('ソフトウェアエンジニアのための12分野・60章。教科書で学び、テストで理解を確かめましょう。'),
      link(next?.path ?? 'textbooks/',next ? '学習を続ける' : 'ロードマップを見る',{class:'primary'}),
      paragraph(previous ? [ '最後に閲覧　', chapterLink(previous) ] : '最後に閲覧した教科書はありません。','muted')),
    el('div',{class:'stats'},stat('学習進捗率',`${Math.floor(completed / total * 100)}%`),stat('学習済み章数',`${completed} / ${total}`),
      stat('理解度テスト平均（各章の最新得点）',scores.length ? `${Math.round(scores.reduce((sum,score) => sum + score,0) / scores.length)}点` : '未受験')),
    el('section',{},el('h2',{},'分野別の学習状況'),el('div',{class:'groups'},model.curriculum.map(group => {
      const chapters = model.textbooks.filter(chapter => chapter.category === group.id);
      const count = chapters.filter(chapter => state.chapters[chapter.id]?.completedAt).length;
      return el('div',{class:'card'},link(`textbooks/?category=${group.id}`,group.title),
        el('progress',{value:count,max:chapters.length,'aria-label':group.title}),el('small',{},`${count} / ${chapters.length}章`));
    }))),
    el('div',{class:'dashboard'},
      panel('最新の教科書',emptyList(latest(model.textbooks).map(chapterLink),'公開済みの教科書はありません。')),
      panel('最新の技術動向コラム',emptyList(latest(model.columns).map(item => link(item.path,item.title)),'公開済みのコラムはありません。')),
      panel('復習が必要なテスト', reviews.length ? link('tests/review/',`${reviews.length}問を復習する`) : paragraph('復習対象の問題はありません。','muted')),
      panel('最近の学習履歴',emptyList(history.map(item => [item.label,'　',formatDate(item.at)]),'学習履歴はまだありません。'))));
}
export function textbooks(main, model, snapshot) {
  const category = select('分野',[['','すべての分野'],...model.curriculum.map(item => [item.id,item.title])]);
  category.value = new URLSearchParams(location.search).get('category') ?? '';
  if (category.selectedIndex < 0) category.value = '';
  const status = select('学習状態',[['','すべての学習状態'],...['未学習','学習中','閲覧完了','テスト未受験','要復習','基準到達'].map(x => [x,x])]);
  const cards = el('div',{class:'cards'});
  function refresh() {
    const state = snapshot();
    const chapters = model.textbooks.filter(item => {
      const current = chapterState(state,item);
      return (!category.value || category.value === item.category) &&
        (!status.value || [current.reading,current.mastery].includes(status.value));
    });
    cards.replaceChildren(...chapters.map(chapter => {
      const state = chapterState(snapshot(),chapter);
      return el('article',{class:'card'},el('small',{},groupName(model,chapter.category)),
        el('h3',{},chapterLink(chapter)),chapter.description ? paragraph(chapter.description) : null,
        el('span',{class:'tag'},chapter.status === 'published' ? '公開済み' : '準備中'),
        paragraph(`読了 ${chapter.readingMinutes ? chapter.readingMinutes + '分' : '—'} ／ 難易度 ${chapter.difficulty ?? '—'} ／ 配信 ${formatDate(chapter.publishedAt)}`,'muted'),
        el('small',{},`${state.reading} ／ ${state.mastery}${state.score == null ? '' : `（${state.score}点）`}`));
    }));
    if (!chapters.length) cards.append(paragraph('条件に一致する章がありません。','muted'));
  }
  category.addEventListener('change',refresh);
  status.addEventListener('change',refresh);
  main.replaceChildren(el('h1',{},'教科書'),paragraph('第1期の学習ロードマップ'),el('div',{class:'filters'},category,status),cards);
  refresh();
  return refresh;
}
const categories = 'AI・LLM|AI駆動開発|フロントエンド|Web技術|バックエンド|データベース|プログラミング言語|インフラ・クラウド|セキュリティ|ソフトウェア設計|コンピュータサイエンス'.split('|');
export function columns(main, model, snapshot) {
  const category = select('技術分野',[['','すべての技術分野'],...categories.map(item => [item,item])]);
  const query = el('input',{type:'search','aria-label':'コラムのキーワード',placeholder:'キーワードで検索'});
  const cards = el('div',{class:'cards'});
  function refresh() {
    const state = snapshot();
    const items = model.columns.filter(item => item.status === 'published' &&
      (!category.value || item.category === category.value) && match(item,query.value))
      .sort((a,b) => b.publishedAt.localeCompare(a.publishedAt));
    cards.replaceChildren(...items.map(item => {
      const entry = state.columns[item.id];
      return el('article',{class:'card'},el('small',{},`${item.id}　${item.category}`),el('h3',{},link(item.path,item.title)),
        paragraph(item.description),el('small',{},`${formatDate(item.publishedAt)} ／ ${item.readingMinutes}分 ／ ${entry?.viewedAt ? '既読' : '未読'}`),
        el('div',{},el('button',{'aria-pressed':String(Boolean(entry?.bookmarked)),onclick:() => update(data => {
          const column = data.columns[item.id] ??= {};
          column.bookmarked = !column.bookmarked;
        })},entry?.bookmarked ? 'ブックマーク済み' : 'ブックマーク')));
    }));
    if (!items.length) cards.append(paragraph(model.columns.length ? '条件に一致するコラムがありません。' : '公開済みのコラムはありません。','muted'));
  }
  category.addEventListener('change',refresh);
  query.addEventListener('input',refresh);
  main.replaceChildren(el('h1',{},'技術動向コラム'),el('div',{class:'filters'},category,query),cards);
  refresh();
  return refresh;
}
