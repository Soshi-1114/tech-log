import { el } from '../ui.js';

const slider = (label, value, min, max, step = 1) => {
  const input = el('input', { type:'range', value, min, max, step });
  return [el('label', { class:'simulation-control' }, label, input), input];
};

export function anchorPosition(node) {
  const [positionLabel, position] = slider('アンカーの高さ (%)', 45, 5, 78);
  const flip = el('input', { type:'checkbox', checked:true });
  const stage = el('div', { class:'anchor-stage', 'aria-hidden':'true' },
    el('span', { class:'anchor-target' }, 'アンカー'),
    el('span', { class:'anchor-note' }, '補足パネル'));
  const output = el('output', { role:'status' });
  const native = CSS.supports('anchor-name: --demo-anchor') &&
    CSS.supports('position-anchor: --demo-anchor') &&
    CSS.supports('position-area: block-end') && CSS.supports('position-try-fallbacks: flip-block');
  stage.dataset.native = String(native);
  const [target, note] = stage.children;
  function refresh() {
    stage.style.setProperty('--anchor-top', `${position.value}%`);
    stage.dataset.flip = String(flip.checked);
    if (!native) {
      const available = stage.clientHeight - target.offsetTop - target.offsetHeight;
      stage.dataset.above = String(flip.checked && available < note.offsetHeight + 6);
    }
    const anchor = target.getBoundingClientRect();
    const panel = note.getBoundingClientRect();
    const placement = panel.bottom <= anchor.top ? '上' : '下';
    const overflow = panel.bottom > stage.getBoundingClientRect().bottom;
    output.textContent = `${position.value}% ／ ${placement}側${overflow ? '（表示枠からはみ出す）' : ''} ／ ${native ? 'CSSで配置' : '位置関係の再現表示'}`;
  }
  node.append(positionLabel, el('label', {}, flip, ' 下に収まらないときは上を試す'), stage, output);
  node.addEventListener('input', refresh);
  new ResizeObserver(refresh).observe(stage);
  refresh();
}

function bar(label, parts, total) {
  const track = el('div', { class:'simulation-track', 'aria-hidden':'true' });
  for (const [duration, kind] of parts) {
    const segment = el('span', { 'data-part':kind });
    segment.style.width = `${duration / total * 100}%`;
    track.append(segment);
  }
  return el('div', {}, el('span', {}, label), track);
}

export function asyncIO(node) {
  const [requestLabel, requests] = slider('読取り要求数', 8, 1, 16);
  const [depthLabel, depth] = slider('同時発行数の上限', 4, 1, 8);
  const [timeLabel, time] = slider('1要求あたりの待ち時間 (ms)', 10, 5, 50, 5);
  const diagram = el('div', { 'aria-hidden':'true' });
  const output = el('output', { role:'status' });
  function refresh() {
    const count = requests.valueAsNumber;
    const concurrent = depth.valueAsNumber;
    const latency = time.valueAsNumber;
    const batches = Math.ceil(count / concurrent);
    const sync = count * latency;
    const overlapped = batches * latency;
    diagram.replaceChildren(
      bar('同期', Array.from({ length:count }, () => [latency,'io']), sync),
      bar('非同期', Array.from({ length:batches }, () => [latency,'io']), sync));
    output.textContent = `${count}件・同時${concurrent}件・各${latency} ms ／ 同期 ${sync} ms → 非同期 ${overlapped} ms（${batches}組、${(sync / overlapped).toFixed(2)}倍）`;
  }
  node.append(requestLabel, depthLabel, timeLabel, diagram, output);
  node.addEventListener('input', refresh);
  refresh();
}

export function amdahl(node) {
  const [serialLabel, serial] = slider('直列部分 (%)', 20, 0, 100);
  const [workersLabel, workers] = slider('ワーカー数', 4, 1, 32);
  const [overheadLabel, overhead] = slider('追加の調整時間 (ms)', 0, 0, 200, 10);
  const diagram = el('div', { 'aria-hidden':'true' });
  const output = el('output', { role:'status' });
  function refresh() {
    const baseline = 1000;
    const fixed = baseline * serial.valueAsNumber / 100;
    const parallel = baseline - fixed;
    const divided = parallel / workers.valueAsNumber;
    const coordination = workers.valueAsNumber === 1 ? 0 : overhead.valueAsNumber;
    const duration = fixed + divided + coordination;
    const scale = Math.max(baseline, duration);
    diagram.replaceChildren(
      bar('1ワーカー', [[fixed,'serial'], [parallel,'parallel']], scale),
      bar(`${workers.value}ワーカー（調整込み）`, [[fixed,'serial'], [divided,'parallel'], [coordination,'overhead']], scale));
    const limit = fixed ? `${(baseline / fixed).toFixed(2)}倍` : '上限なし';
    output.textContent = `直列 ${serial.value}%・${workers.value}台・追加 ${coordination} ms ／ ${duration.toFixed(1)} ms・${(baseline / duration).toFixed(2)}倍 ／ 理想上限 ${limit}`;
  }
  node.append(serialLabel, workersLabel, overheadLabel, diagram, output);
  node.addEventListener('input', refresh);
  refresh();
}
