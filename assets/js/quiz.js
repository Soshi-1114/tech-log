import { el, link, panel, paragraph, chapterLink, formatDate, copy } from './ui.js';
import { backup, restore, reset, reviewItems, storageStatus, update } from './progress.js';

const modes = {chapter:'理解度テスト',review:'追加復習テスト',weekly:'週間復習テスト'};
const evaluation = score => score >= 90 ? '十分な理解' : score >= 70 ? '概ね理解' : score >= 50 ? '部分的な復習が必要' : '再学習推奨';
const quizPath = (mode,id) => `tests/${mode}/${mode === 'chapter' ? `?quiz=${encodeURIComponent(id)}` : ''}`;

// Preserve code and identifier case. Only canonical Unicode and spacing are normalized.
const normalizeAnswer = value => value.normalize('NFC').trim().replace(/\s+/gu,' ');
export function acceptsWrittenAnswer(question, answer) {
  const normalized = normalizeAnswer(answer);
  return normalized.length > 0 && Array.isArray(question.acceptedAnswers) &&
    question.acceptedAnswers.some(candidate => typeof candidate === 'string' && normalizeAnswer(candidate) === normalized);
}

export function scoreAnswers(questions, answers, self) {
  return questions.map((question,index) => {
    const answer = answers[index];
    const expected = question.type === 'written' ? [question.model] : question.correct.map(id => question.options.find(option => option.id === id).label);
    const earned = question.type === 'written' ? (acceptsWrittenAnswer(question,answer[0]) ? 1 : self[index]) :
      Number(answer.length === question.correct.length && question.correct.every(id => answer.includes(id)));
    return {
      id:question.id, chapterId:question.chapterId, topic:question.topic,
      prompt:question.prompt, explanation:question.explanation, earned,
      answer:question.type === 'written' ? answer : answer.map(id => question.options.find(option => option.id === id).label),
      model:expected, rubric:question.rubric ?? ''
    };
  });
}
function result(attempt, model, previous) {
  const correct = attempt.items.filter(item => item.earned === 1).length;
  const change = previous ? ` ／ 前回 ${previous.score}点（${attempt.score - previous.score >= 0 ? '+' : ''}${attempt.score - previous.score}点）` : '';
  const weak = [...new Set(attempt.items.filter(item => item.earned < 1).map(item => item.topic))];
  return el('section',{class:'quiz-result'},el('h2',{},`${attempt.score}点 / 100点`),
    paragraph(`${evaluation(attempt.score)} ／ 正答率 ${Math.round(correct / attempt.items.length * 100)}% ${change}`),
    paragraph(`苦手分野　${weak.join('、') || 'なし'}`),
    ...attempt.items.map((item,index) => {
      const chapter = model.textbooks.find(chapter => chapter.id === item.chapterId);
      const column = model.columns.find(column => column.id === item.chapterId && column.status === 'published');
      return el('details',{class:'group'},el('summary',{},`問${index + 1}　${item.earned === 1 ? '正解' : item.earned === 0 ? '不正解' : '部分点'}　${item.prompt}`),
        paragraph(`回答　${item.answer.join('、') || '未回答'}`),paragraph(`模範解答　${item.model.join('、')}`),
        item.rubric ? paragraph(`採点基準　${item.rubric}`) : null,paragraph(item.explanation),chapter?.path ? chapterLink(chapter) : column?.path ? link(column.path,column.title) : null);
    }),el('p',{},link(quizPath(attempt.mode,attempt.quizId),'再受験する'),'　',link('tests/results/','学習履歴')));
}
function session(main, model, snapshot, mode, quizId, questions) {
  const form = el('form',{class:'quiz'});
  const stage = el('div',{class:'quiz-feedback','aria-live':'polite'});
  const fields = questions.map((question,index) => {
    const promptId = `quiz-prompt-${index + 1}`;
    const field = el('fieldset',{'aria-describedby':promptId},
      el('legend',{},`問 ${index + 1}`),
      el('p',{class:'quiz-prompt',id:promptId},question.prompt));
    if (question.code) field.append(el('pre',{},el('code',{},question.code)));
    if (question.type === 'written') {
      field.append(el('label',{class:'quiz-text-answer'},'回答',
        el('textarea',{name:question.id,required:true,'aria-describedby':promptId})));
    } else for (const option of question.options) {
      field.append(el('label',{class:'quiz-option'},el('input',{type:question.type === 'multiple' ? 'checkbox' : 'radio',name:question.id,value:option.id,
        required:question.type !== 'multiple'}),el('span',{},option.label)));
    }
    form.append(field);
    return field;
  });
  form.append(el('button',{type:'submit',class:'primary'},'回答を提出する'));
  const message = paragraph('');
  message.setAttribute('role','alert');
  form.append(message);
  form.addEventListener('submit',event => {
    event.preventDefault();
    const values = new FormData(form);
    const answers = questions.map(question => values.getAll(question.id).map(value => value.trim()));
    const missing = answers.findIndex(answer => !answer.length || !answer[0]);
    if (missing >= 0) {
      message.textContent = `問${missing + 1}に回答してください。`;
      fields[missing].querySelector('input,textarea').focus();
      return;
    }
    for (const field of fields) field.disabled = true;
    form.querySelector('button').disabled = true;
    async function finish(self) {
      const items = scoreAnswers(questions,answers,self);
      const score = Math.round(items.reduce((sum,item) => sum + item.earned,0) / items.length * 100);
      const attempt = { id:globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`,quizId,mode,at:new Date().toISOString(),score,items };
      let previous;
      await update(data => {
        previous = [...data.attempts].reverse().find(item => item.mode === mode && item.quizId === quizId);
        data.attempts.push(attempt);
      });
      stage.replaceChildren(result(attempt,model,previous));
      stage.tabIndex = -1;
      stage.focus();
    }
    const written = questions.flatMap((question,index) =>
      question.type === 'written' && !acceptsWrittenAnswer(question,answers[index][0]) ? [{question,index}] : []);
    if (!written.length) { finish([]); return; }
    const assessment = el('form',{class:'quiz'},el('h2',{},'記述問題の自己採点'));
    assessment.append(...written.map(({question,index}) => {
      const prompt = `次の記述回答を採点基準に沿って採点し、改善点を示してください。\n問題: ${question.prompt}\n回答: ${answers[index][0]}\n模範解答: ${question.model}\n採点基準: ${question.rubric}`;
      const button = el('button',{type:'button',onclick:() => copy(prompt,button)},'採点用プロンプトをコピー');
      const promptId = `assessment-prompt-${index + 1}`;
      return el('fieldset',{'aria-describedby':promptId},el('legend',{},`問 ${index + 1}`),
        el('p',{class:'quiz-prompt',id:promptId},question.prompt),paragraph(`自分の回答　${answers[index][0]}`),
        paragraph(`模範解答　${question.model}`),paragraph(`採点基準　${question.rubric}`),button,
        ...[['1','正解'],['0.5','部分点'],['0','不正解']].map(([value,label]) =>
          el('label',{class:'quiz-option'},el('input',{type:'radio',name:String(index),value,required:true}),el('span',{},label))));
    }),el('button',{type:'submit',class:'primary'},'採点を確定する'));
    assessment.addEventListener('submit',event => {
      event.preventDefault();
      const values = new FormData(assessment);
      assessment.querySelector('[type=submit]').disabled = true;
      finish(Object.fromEntries(written.map(({index}) => [index,Number(values.get(String(index)))])));
    });
    stage.append(assessment);
    assessment.querySelector('button').focus();
  });
  main.append(form,stage);
}
export function tests(main, model, snapshot, page) {
  const quizzes = model.quizzes.filter(quiz => [...model.textbooks,...model.columns].some(item => item.quizId === quiz.id && item.status === 'published'));
  main.replaceChildren(el('h1',{},modes[page] ?? 'テスト'));
  if (page === 'tests') {
    main.append(el('div',{class:'cards'},Object.entries(modes).map(([mode,label]) =>
      panel(label,link(`tests/${mode}/`,'テストを見る'))),panel('学習履歴',link('tests/results/','結果・バックアップを見る'))));
    return;
  }
  if (page === 'chapter') {
    const id = new URLSearchParams(location.search).get('quiz');
    const quiz = quizzes.find(item => item.id === id);
    if (quiz) {
      main.append(el('div',{class:'quiz-intro'},el('h2',{},quiz.title),
        paragraph(`${quiz.questions.length}問・100点満点`,'muted')));
      session(main,model,snapshot,page,quiz.id,quiz.questions.map(question => ({...question,chapterId:quiz.chapterId})));
    } else main.append(quizzes.length ? el('ul',{class:'quiz-list'},quizzes.map(item => el('li',{},link(quizPath(page,item.id),item.title)))) :
      paragraph('公開済みの理解度テストはありません。','notice'));
    return;
  }
  const data = snapshot();
  const now = new Date();
  const monday = new Date(now);
  monday.setHours(0,0,0,0);
  monday.setDate(monday.getDate() - (monday.getDay() + 6) % 7);
  const weak = new Set(reviewItems(data).map(item => item.id));
  const questions = quizzes.flatMap(quiz => quiz.questions
    .filter(question => page === 'review' ? weak.has(question.id) : [data.chapters[quiz.chapterId]?.viewedAt,data.chapters[quiz.chapterId]?.completedAt,data.columns[quiz.chapterId]?.viewedAt]
      .some(value => value && new Date(value) >= monday) || data.attempts.some(attempt =>
        new Date(attempt.at) >= monday && attempt.items.some(item => item.chapterId === quiz.chapterId)))
    .map(question => ({...question,chapterId:quiz.chapterId}))).slice(0,page === 'weekly' ? 10 : undefined);
  if (questions.length) session(main,model,snapshot,page,`${page}-session`,questions);
  else main.append(paragraph(page === 'review' ? '復習対象の問題はありません。' : '今週学んだ章に対応するテストはまだありません。','notice'));
}
export function historyPage(main, model, snapshot) {
  const history = el('section',{});
  const storage = el('p',{role:'status',class:'notice',hidden:true});
  const feedback = el('p',{role:'status'});
  const picker = el('input',{type:'file',accept:'.json,application/json','aria-label':'復元するバックアップ'});
  const save = el('button',{onclick:() => {
    const object = URL.createObjectURL(new Blob([backup()],{type:'application/json'}));
    el('a',{href:object,download:`tech-log-backup-${new Date().toISOString().slice(0,10)}.json`}).click();
    setTimeout(() => URL.revokeObjectURL(object),1000);
  }},'JSONをダウンロード');
  const load = el('button',{onclick:async () => {
    if (!picker.files[0]) { feedback.textContent = 'バックアップファイルを選択してください。'; return; }
    try {
      const data = JSON.parse(await picker.files[0].text());
      if (!confirm('この端末の学習データをバックアップの内容で置き換えますか？')) return;
      await restore(data);
      feedback.textContent = '復元しました。';
      picker.value = '';
    } catch { feedback.textContent = '復元できませんでした。JSONの形式とバージョンを確認してください。'; }
  }},'復元する');
  main.replaceChildren(el('h1',{},'テスト結果・学習履歴'),history,
    panel('学習データの管理',paragraph('学習データはブラウザと端末ごとに保存されます。ブラウザデータを削除すると失われます。'),
      storage,el('div',{class:'filters'},save,picker,load),
      el('button',{onclick:async () => { if (confirm('この端末の学習履歴を消去しますか？')) { await reset(); feedback.textContent = '学習履歴をリセットしました。'; } }},'学習履歴をリセット'),
      feedback));
  function refresh() {
    const data = snapshot();
    const status = storageStatus();
    storage.hidden = !(status.storageFailed || status.damaged);
    storage.textContent = status.damaged ? '保存データを読み込めません。バックアップから復元するか、学習履歴をリセットしてください。' :
      'ブラウザに保存できません。ページを閉じる前にJSONで保存してください。';
    const attempts = data.attempts;
    history.replaceChildren(el('h2',{},'受験履歴'),attempts.length ?
      [...attempts].reverse().map((attempt,index) => {
        const previous = attempts.slice(0,attempts.length - index - 1).findLast(item => item.mode === attempt.mode && item.quizId === attempt.quizId);
        return el('details',{class:'group quiz-history'},el('summary',{},`${formatDate(attempt.at)}　${modes[attempt.mode]}　${attempt.score}点`),result(attempt,model,previous));
      }) : paragraph('テストの受験履歴はありません。','muted'),
      el('h2',{},'復習予定'),...reviewItems(data).map(item => paragraph(`${formatDate(item.due)}　${item.topic} ／ ${item.prompt}`)));
  }
  refresh();
  return refresh;
}
