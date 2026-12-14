import { el, link, paragraph, panel, select, chapterLink, chapterLabel, formatDate, match } from './ui.js';
import { chapterState, latestAttempt, reviewItems, update } from './progress.js';

const latest = entries => entries.filter(entry => entry.status === 'published')
  .sort((a,b) => (b.publishedAt ?? '').localeCompare(a.publishedAt ?? '')).slice(0,3);
const emptyList = (entries, message) => entries.length ? el('ul', {}, entries.map(entry => el('li', {}, entry))) : paragraph(message,'muted');
const stat = (label,value,detail) => el('div',{class:'stat'},el('dt',{},label),el('dd',{},value),detail);
const listStatus = () => el('p',{class:'list-status muted',role:'status'});
const publication = item => el('span',{class:'tag','data-status':item.status},item.status === 'published' ? '公開済み' : '準備中');
function roadmap(model, state) {
  const legend = [['pending','準備中'],['available','公開済み'],['reading','学習中'],['complete','閲覧完了']];
  return el('section',{class:'subject-section','aria-labelledby':'subject-heading'},
    el('div',{class:'section-heading'},el('h2',{id:'subject-heading'},'分野別の学習状況'),
      link('textbooks/','全章を見る')),
    el('ul',{class:'roadmap-legend','aria-label':'章の状態'},legend.map(([status,label]) =>
      el('li',{},el('span',{class:'legend-dot','data-state':status,'aria-hidden':'true'}),label))),
    el('ol',{class:'groups'},model.curriculum.map(group => {
      const chapters = model.textbooks.filter(chapter => chapter.category === group.id);
      const count = chapters.filter(chapter => state.chapters[chapter.id]?.completedAt).length;
      return el('li',{class:'subject'},
        el('div',{class:'subject-label'},link(`textbooks/?category=${group.id}`,group.title),
          el('small',{'aria-label':`${chapters.length}章中${count}章を閲覧完了`},`${count} / ${chapters.length}`)),
        el('ol',{class:'chapter-cells','aria-label':`${group.title}の章`},chapters.map(chapter => {
          const saved = state.chapters[chapter.id];
          const status = chapter.status !== 'published' ? 'pending' : saved?.completedAt ? 'complete' : saved ? 'reading' : 'available';
          const label = `${chapterLabel(chapter)}（${legend.find(([key]) => key === status)[1]}）`;
          const attrs = {class:'chapter-cell','data-state':status,'aria-label':label,title:label};
          const number = String(chapter.chapter).padStart(2,'0');
          return el('li',{},chapter.path ? link(chapter.path,number,attrs) : el('span',attrs,number));
        })));
    })));
}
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
  const progress = Math.floor(completed / total * 100);
  const search = el('button',{type:'button',class:'hero-search',onclick:() => document.querySelector('#site-search').click()},'教材名・キーワードで検索');
  main.replaceChildren(
    el('section',{class:'hero','aria-labelledby':'home-heading'},el('div',{class:'hero-copy'},el('h1',{id:'home-heading'},'エンジニアの学習ダッシュボード'),
      paragraph('12分野・60章の教科書を読み、テストで理解を確かめる。'),
      el('div',{class:'hero-actions'},
        link(next?.path ?? 'textbooks/',next ? '学習を続ける' : '教科書を見る',{class:'primary'}),search),
      previous ? paragraph(['最後に閲覧した章　',chapterLink(previous)],'hero-recent muted') : null),
      el('dl',{class:'stats','aria-label':'学習の概要'},
        stat('学習進捗率',`${progress}%`,el('progress',{value:completed,max:total,'aria-label':'全章の学習進捗'})),
        stat('学習済み章数',`${completed} / ${total}章`),
        stat('理解度テスト平均',scores.length ? `${Math.round(scores.reduce((sum,score) => sum + score,0) / scores.length)}点` : '未受験',
          scores.length ? el('small',{},'各章の最新得点') : null))),
    roadmap(model,state),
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
  const results = el('div',{class:'chapter-results'});
  const count = listStatus();
  function refresh() {
    const state = snapshot();
    const chapters = model.textbooks.filter(item => {
      const current = chapterState(state,item);
      return (!category.value || category.value === item.category) &&
        (!status.value || [current.reading,current.mastery].includes(status.value));
    });
    count.textContent = `${chapters.length}章を表示`;
    results.replaceChildren(...model.curriculum.flatMap(group => {
      const entries = chapters.filter(item => item.category === group.id);
      if (!entries.length) return [];
      return [el('section',{class:'chapter-group','aria-labelledby':`group-${group.id}`},
        el('h2',{id:`group-${group.id}`},group.title),
        el('ul',{class:'chapter-list'},entries.map(chapter => {
          const current = chapterState(state,chapter);
          return el('li',{class:'chapter-row'},
            el('div',{class:'chapter-copy'},el('h3',{},chapterLink(chapter)),
              chapter.description ? paragraph(chapter.description) : null,
              chapter.status === 'published' ? paragraph(`読了 ${chapter.readingMinutes ? chapter.readingMinutes + '分' : '—'} ／ 難易度 ${chapter.difficulty ?? '—'} ／ 配信 ${formatDate(chapter.publishedAt)}`,'muted') : null),
            el('div',{class:'chapter-status'},publication(chapter),
              el('small',{},`${current.reading} ／ ${current.mastery}${current.score == null ? '' : `（${current.score}点）`}`)));
        })))];
    }));
    if (!chapters.length) results.append(paragraph('条件に一致する章がありません。','notice'));
  }
  category.addEventListener('change',refresh);
  status.addEventListener('change',refresh);
  main.replaceChildren(el('h1',{},'教科書'),paragraph('第1期の学習ロードマップ','page-intro'),
    el('div',{class:'filters'},category,status),count,results);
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
      .sort((a,b) => b.publishedAt.localeCompare(a.publishedAt) || b.id.localeCompare(a.id));
    cards.replaceChildren(...items.map(item => {
      const entry = state.columns[item.id];
      return el('article',{class:'card'},el('small',{},`${item.id}　${item.category}`),el('h3',{},link(item.path,item.title)),
        paragraph(item.description),el('small',{},`${(item.scheduledAt ? `公開 ${item.publishedAt} ／ 予定 ${item.scheduledAt}` : formatDate(item.publishedAt))} ／ ${item.readingMinutes}分 ／ ${entry?.viewedAt ? '既読' : '未読'}`),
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
