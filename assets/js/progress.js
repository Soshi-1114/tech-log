const key = 'tech-log:learning';
const fresh = () => ({ version: 1, chapters: {}, columns: {}, attempts: [], lastPage: null, theme: null });
const record = value => value && typeof value === 'object' && !Array.isArray(value);
const date = value => typeof value === 'string' && Number.isFinite(Date.parse(value));
const id = value => typeof value === 'string' && /^[a-z0-9][a-z0-9-]*$/.test(value) && !['constructor','prototype'].includes(value);
const map = (value, check) => record(value) && Object.entries(value).every(([name, entry]) => id(name) && check(entry));
export function validate(value) {
  if (!record(value) || value.version !== 1 ||
      !map(value.chapters, entry => record(entry) && date(entry.viewedAt) &&
        (!entry.completedAt || date(entry.completedAt)) && (entry.section == null || id(entry.section)) &&
        map(entry.goals ?? {}, item => typeof item === 'boolean')) ||
      !map(value.columns, entry => record(entry) && (!entry.viewedAt || date(entry.viewedAt)) &&
        (entry.bookmarked == null || typeof entry.bookmarked === 'boolean') &&
        (entry.section == null || id(entry.section)) &&
        map(entry.goals ?? {}, item => typeof item === 'boolean')) ||
      !Array.isArray(value.attempts) || !value.attempts.every(attempt =>
        record(attempt) && typeof attempt.id === 'string' && id(attempt.quizId) &&
        ['chapter','review','weekly'].includes(attempt.mode) && date(attempt.at) &&
        typeof attempt.score === 'number' && attempt.score >= 0 && attempt.score <= 100 &&
        Array.isArray(attempt.items) && attempt.items.length > 0 && attempt.items.every(item =>
          record(item) && id(item.id) && id(item.chapterId) && typeof item.topic === 'string' &&
          typeof item.prompt === 'string' && typeof item.explanation === 'string' &&
          typeof item.earned === 'number' && item.earned >= 0 && item.earned <= 1 &&
          Array.isArray(item.answer) && item.answer.every(text => typeof text === 'string') &&
          Array.isArray(item.model) && item.model.every(text => typeof text === 'string') &&
          typeof item.rubric === 'string')) ||
      !(value.lastPage === null || record(value.lastPage) && id(value.lastPage.id) && date(value.lastPage.at)) ||
      ![null,'light','dark'].includes(value.theme)) throw new Error('バックアップの形式またはバージョンを確認してください。');
  return value;
}
let memory = fresh();
let storageFailed = false;
let damaged = false;
let damagedRaw = null;
export const storageStatus = () => ({ storageFailed, damaged });
export function read() {
  if (storageFailed) return memory;
  let raw;
  try { raw = localStorage.getItem(key); } catch { storageFailed = true; return memory; }
  try {
    memory = raw === null ? fresh() : validate(JSON.parse(raw));
    damaged = false;
  } catch {
    damaged = true;
    damagedRaw = raw;
  }
  return memory;
}
function write(data) {
  memory = data;
  if (!storageFailed && !damaged) {
    try { localStorage.setItem(key, JSON.stringify(data)); } catch { storageFailed = true; }
  }
  window.dispatchEvent(new Event('learningchange'));
}
function exclusive(run) {
  return navigator.locks ? navigator.locks.request(key, run) : Promise.resolve().then(run);
}
export function update(change) {
  return exclusive(() => {
    const data = read();
    change(data);
    write(data);
  });
}
export function restore(data) {
  return exclusive(() => {
    validate(data);
    damaged = false;
    damagedRaw = null;
    write(data);
  });
}
export function reset() { return restore({ ...fresh(), theme: read().theme }); }
export function backup() {
  const data = read();
  return damaged ? damagedRaw : JSON.stringify(data, null, 2);
}
window.addEventListener('storage', event => {
  if (event.key === key || event.key === null) {
    read();
    window.dispatchEvent(new Event('learningchange'));
  }
});
export function latestAttempt(state, chapter) {
  return [...state.attempts].reverse().find(item => item.mode === 'chapter' && item.quizId === chapter.quizId);
}
export function chapterState(state, chapter) {
  const entry = state.chapters[chapter.id];
  const score = latestAttempt(state, chapter)?.score;
  return {
    reading: entry?.completedAt ? '閲覧完了' : entry ? '学習中' : '未学習',
    mastery: score == null ? 'テスト未受験' : score >= 70 ? '基準到達' : '要復習',
    score
  };
}
export function reviewItems(state) {
  const latest = new Map();
  for (const attempt of state.attempts) for (const item of attempt.items) {
    latest.set(item.id, { ...item, due: new Date(Date.parse(attempt.at) + 86400000).toISOString() });
  }
  return [...latest.values()].filter(item => item.earned < 1);
}
