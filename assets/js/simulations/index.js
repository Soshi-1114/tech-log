import { el } from '../ui.js';

function bases(node) {
  const base = el('select',{'aria-label':'入力の基数'},[[10,'10進'],[2,'2進'],[16,'16進']].map(([value,label]) => el('option',{value},label)));
  const input = el('input',{'aria-label':'整数',value:'42',maxlength:'100'});
  const output = el('output',{role:'status'});
  const syntax = {2:/^[01]+$/,10:/^\d+$/,16:/^[\da-f]+$/i};
  function refresh() {
    const text = input.value.trim();
    output.textContent = syntax[base.value].test(text) ?
      (() => {
        const value = BigInt(({2:'0b',10:'',16:'0x'})[base.value] + text);
        return `2進 ${value.toString(2)} ／ 10進 ${value} ／ 16進 ${value.toString(16).toUpperCase()}`;
      })() : '選んだ基数の符号なし整数を入力してください。';
  }
  node.append(base,input,output);
  node.addEventListener('input',refresh);
  refresh();
}
function rounding(node) {
  const inputs = ['0.1','0.2'].map((value,index) => el('input',{type:'number',step:'any',value,'aria-label':`加数 ${index + 1}`}));
  const output = el('output',{role:'status'});
  function refresh() {
    const sum = inputs.reduce((total,input) => total + input.valueAsNumber,0);
    output.textContent = Number.isFinite(sum) ? `加算結果 ${sum.toPrecision(17)}` : '有限の数値を入力してください。';
  }
  node.append(...inputs,output);
  node.addEventListener('input',refresh);
  refresh();
}
function unicode(node) {
  const input = el('input',{value:'Aあ😀','aria-label':'変換する文字列',maxlength:'35'});
  const output = el('pre',{role:'status'});
  const hex = (value,length) => value.toString(16).toUpperCase().padStart(length,'0');
  function refresh() {
    output.textContent = [
      'Unicode  ' + [...input.value].map(char => 'U+' + hex(char.codePointAt(0),4)).join(' '),
      'UTF-8    ' + [...new TextEncoder().encode(input.value)].map(byte => hex(byte,2)).join(' '),
      'UTF-16   ' + input.value.split('').map(char => hex(char.charCodeAt(0),4)).join(' ')
    ].join('\n');
  }
  node.append(input,output);
  input.addEventListener('input',refresh);
  refresh();
}
function sequence(node) {
  const queue = node.dataset.simulation === 'queue';
  const values = [];
  const input = el('input',{'aria-label':'追加する値',maxlength:'15'});
  const output = el('output',{role:'status'});
  const form = el('form',{},input,el('button',{type:'submit'},'追加'),
    el('button',{type:'button',onclick:() => {
      const value = queue ? values.shift() : values.pop();
      refresh(value == null ? '空です。' : `取り出した値 ${value}`);
    }},'取り出す'));
  function refresh(message = '') {
    output.textContent = `[${values.join(', ')}] ${message}`;
  }
  form.addEventListener('submit',event => {
    event.preventDefault();
    if (input.value.trim() && values.length < 12) values.push(input.value.trim());
    input.value = '';
    refresh();
  });
  node.append(form,output);
  refresh();
}
const components = {bases,rounding,unicode,stack:sequence,queue:sequence};
export function mountSimulations(container) {
  for (const node of container.querySelectorAll('[data-simulation]')) components[node.dataset.simulation]?.(node);
}
