import { el, paragraph, url } from './ui.js';
import { read, storageStatus } from './progress.js';
import { navigation } from './navigation.js';
import { home, textbooks, columns } from './catalog.js?v=columns-1';
import { article } from './article.js?v=columns-1';
import { tests, historyPage } from './quiz.js?v=columns-1';

const page = document.body.dataset.page;
const main = document.querySelector('#main');
try {
  const datasets = ['curriculum','textbooks','columns','quizzes'];
  const entries = await Promise.all(datasets.map(async name => {
    const response = await fetch(url(`data/${name}.json`), { cache: 'no-cache' });
    if (!response.ok) throw new Error(`${name}: ${response.status}`);
    return [name,await response.json()];
  }));
  const model = Object.fromEntries(entries);
  let state = read();
  const snapshot = () => state;
  const warning = paragraph('','notice');
  warning.setAttribute('role','status');
  document.querySelector('#header').after(warning);
  function warn() {
    const status = storageStatus();
    warning.hidden = !status.storageFailed && !status.damaged;
    warning.textContent = status.damaged ? '学習データを読み込めません。学習データの管理から復元できます。' :
      'このブラウザでは学習データを保存できません。ページを閉じる前にバックアップしてください。';
  }
  const refreshNav = navigation(page,model,state);
  refreshNav(state);
  warn();
  let refresh;
  if (page === 'home') { refresh = () => home(main,model,state); refresh(); }
  else if (page === 'textbooks') refresh = textbooks(main,model,snapshot);
  else if (page === 'columns') refresh = columns(main,model,snapshot);
  else if (page === 'results') refresh = historyPage(main,model,snapshot);
  else if (['tests','chapter','review','weekly'].includes(page)) tests(main,model,snapshot,page);
  else {
    const item = [...model.textbooks,...model.columns].find(entry => entry.id === page);
    if (item) refresh = article(main,item,model,snapshot);
    else if (page === 'template') main.append(document.querySelector('#article-body').content.cloneNode(true));
    else main.append(paragraph('教材が見つかりませんでした。'));
  }
  addEventListener('learningchange',() => {
    state = read();
    refreshNav(state);
    refresh?.();
    warn();
  });
} catch (error) {
  console.error(error);
  main.append(el('p',{role:'alert',class:'notice'},'教材データを読み込めませんでした。HTTPで開き直してください。'));
}
