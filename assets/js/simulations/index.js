import { el } from '../ui.js';
import { anchorPosition, asyncIO, amdahl } from './columns.js';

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

function calculator(node, fields, calculate) {
  const controls = fields.map(([label,type,value,settings]) => {
    const input = type === 'select' ? el('select',{'aria-label':label},settings.map(v => el('option',{value:v},v))) : el('input',{type,value,'aria-label':label,...settings});
    input.value = value;
    node.append(el('label',{},label,' ',input));
    return input;
  });
  const output = el('pre',{role:'status'});
  const refresh = () => { output.textContent = calculate(...controls.map(c=>c.value)); };
  node.append(output); node.addEventListener('input',refresh); refresh();
}
function amat(node) {calculator(node,[['ヒット率 (%)','range','95',{min:0,max:100}],['追加コスト (ns)','range','100',{min:20,max:200,step:10}]],(h,p)=>'ヒット率 '+h+'% / 追加 '+p+'ns\nAMAT = '+(1+(1-h/100)*p).toFixed(2)+' ns');}
function typedMemory(node){calculator(node,[['データ件数','number','1000000',{min:0,max:10000000}],['型','select','Float64Array',['Uint8Array','Uint16Array','Int32Array','Float32Array','Float64Array']]],(n,t)=>((Math.max(0,Number(n))*({Uint8Array:1,Uint16Array:2,Int32Array:4,Float32Array:4,Float64Array:8})[t])/1048576).toFixed(2)+' MiB');}
function matrixMemory(node){calculator(node,[['行列の辺','number','1000',{min:0,max:10000}]],n=>Number(n)**2+' 要素 / '+(Number(n)**2*8/1e6).toFixed(2)+' MB');}
function complexity(node){calculator(node,[['入力件数 (10の指数)','range','4',{min:1,max:6}],['1処理の時間 (ns)','select','100',['10','100','1000']]],(e,p)=>{const n=10**Number(e);return 'n = '+n+'\n'+[['O(1)',1],['O(log n)',Math.ceil(Math.log2(n))],['O(n)',n],['O(n log n)',Math.ceil(n*Math.log2(n))],['O(n²)',n*n]].map(([k,v])=>k+': '+v.toLocaleString()+' 回 / '+(v*p/1e9).toPrecision(4)+' 秒').join('\n');});}
function mapCost(node){calculator(node,[['データ件数','number','10000',{min:1}],['検索回数','number','100',{min:1}]],(n,q)=>'配列: '+(Number(n)*Number(q)).toLocaleString()+' 回\nMap構築＋検索: '+(Number(n)+Number(q)).toLocaleString()+' 回（単純化モデル）');}
function cache(node){let lines=[],hits=0,miss=0;const out=el('pre',{role:'status'});const refresh=(s='未アクセス')=>{out.textContent=s+'\nキャッシュ: '+lines.map(l=>Array.from({length:4},(_,i)=>l*4+i).join(', ')).join(' | ')+'\nHit '+hits+' / Miss '+miss;};node.append(...Array.from({length:16},(_,i)=>el('button',{type:'button',onclick:()=>{const l=Math.floor(i/4),h=lines.includes(l);if(h)hits++;else miss++;lines=[l,...lines.filter(v=>v!==l)].slice(0,2);refresh(i+' → '+(h?'ヒット':'ミス'));}},String(i))),el('button',{type:'button',onclick:()=>{lines=[];hits=miss=0;refresh();}},'リセット'),out);refresh();}
function arrayInsert(node){let inserted=false;const out=el('pre',{role:'status'});const refresh=()=>{out.textContent=inserted?'[A, X, B, C, D] / 3要素移動':'[A, B, C, D]';};node.append(el('button',{type:'button',onclick:()=>{inserted=!inserted;refresh();}},'Xを挿入 / リセット'),out);refresh();}
function hash(node){let keys=[17,26,35];const input=el('input',{type:'number',min:0,max:99999999,value:49,'aria-label':'キー'}),out=el('pre',{role:'status'});const refresh=(message='')=>{out.textContent=message+'\n'+Array.from({length:8},(_,i)=>i+': '+keys.filter(k=>k%8===i).join(' → ')).join('\n');};node.append(input,el('button',{type:'button',onclick:()=>{const k=input.valueAsNumber;if(!Number.isInteger(k)||k<0||k>99999999||keys.length>=16)return;if(keys.includes(k)){refresh('登録済み');return;}const collision=keys.some(v=>v%8===k%8);keys.push(k);refresh(collision?'衝突: チェインに追加':'追加');}},'登録'),el('button',{type:'button',onclick:()=>{keys=[17,26,35];refresh();}},'リセット'),out);refresh();}
function bst(node){calculator(node,[['検索値','select','60',['20','30','40','50','60','70','80','65']]],s=>{const v=Number(s),tree=[50,30,70,20,40,60,80],path=[];let i=0;while(i<tree.length){const t=tree[i];path.push(t);if(t===v)break;i=v<t?i*2+1:i*2+2;}return path.join(' → ')+' / '+path.length+' 回 / '+(path.at(-1)===v?'発見':'なし');});}
function steps(node,frames){let i=0;const out=el('pre',{role:'status'});const refresh=()=>{out.textContent=frames[i]+'\n'+(i+1)+' / '+frames.length;};node.append(el('button',{type:'button',onclick:()=>{i=Math.max(0,i-1);refresh();}},'戻る'),el('button',{type:'button',onclick:()=>{i=Math.min(frames.length-1,i+1);refresh();}},'次へ'),el('button',{type:'button',onclick:()=>{i=0;refresh();}},'リセット'),out);refresh();}
function maxSearch(node){const a=[12,45,8,91,32];steps(node,a.map((v,i)=>'確認: '+v+' / 最大: '+Math.max(...a.slice(0,i+1))));}
function binarySearch(node){const a=[3,7,12,18,24,31,38,42,49,55,63,71,78,84,92,99];const mode=el('select',{'aria-label':'探索方法'},['binary','linear'].map(v=>el('option',{value:v},v==='binary'?'二分探索':'線形探索'))),target=el('select',{'aria-label':'探索値'},[...a,100].map(v=>el('option',{value:v},String(v))));target.value='92';const holder=el('div',{});const refresh=()=>{const t=Number(target.value),f=[];if(mode.value==='linear'){for(const v of a){f.push('比較: '+v+(v===t?' 発見':''));if(v===t)break;}}else{let l=0,r=a.length-1;while(l<=r){let m=Math.floor((l+r)/2);f.push('候補: '+a.slice(l,r+1).join(', ')+' / 比較: '+a[m]+(a[m]===t?' 発見':''));if(a[m]===t)break;if(a[m]<t)l=m+1;else r=m-1;}}if(!a.includes(t))f.push('対象なし');holder.replaceChildren();steps(holder,f);};node.append(mode,target,holder);mode.addEventListener('change',refresh);target.addEventListener('change',refresh);refresh();}
function bubbleSort(node){const a=[5,2,8,1,4,7],f=[];for(let i=0;i<a.length-1;i++){let changed=false;for(let j=0;j<a.length-1-i;j++){f.push(a.join(', ')+' / 比較 '+a[j]+' と '+a[j+1]);if(a[j]>a[j+1]){[a[j],a[j+1]]=[a[j+1],a[j]];changed=true;f.push(a.join(', ')+' / 交換');}}if(!changed)break;}f.push(a.join(', ')+' / 完了');steps(node,f);}


function roundRobin(node) {
  const quantum = el('input',{type:'range',min:1,max:5,step:1,value:2,'aria-label':'時間量子 (ms)'});
  const output = el('pre',{role:'status'});
  function refresh() {
    const q=Number(quantum.value), queue=[{id:'A',left:5},{id:'B',left:3},{id:'C',left:1}], frames=[],done={},first={};
    let time=0;
    while(queue.length){const task=queue.shift(),duration=Math.min(q,task.left);first[task.id]??=time;frames.push({id:task.id,start:time,end:time+duration});time+=duration;task.left-=duration;if(task.left)queue.push(task);else done[task.id]=time;}
    const switches=frames.filter((f,i)=>i>0&&f.id!==frames[i-1].id).length;
    output.textContent='量子 '+q+' ms\n'+frames.map(f=>f.id+' '+f.start+'–'+f.end+' ms').join('\n')+'\n切替回数: '+switches+'\n'+['A','B','C'].map(k=>k+': 初回 '+first[k]+' ms / 完了 '+done[k]+' ms').join('\n');
  }
  node.append(el('label',{},'時間量子 ',quantum),el('button',{type:'button',onclick:()=>{quantum.value=2;refresh();}},'リセット'),output);
  quantum.addEventListener('input',refresh);refresh();
}

function pageTranslation(node) {
  const input=el('input',{type:'range',min:0,max:32767,step:1,value:12579,'aria-label':'仮想アドレス'});
  const out=el('pre',{role:'status'}), table=new Map([[0,5],[1,7],[3,10],[4,2],[6,1]]);
  const hex=n=>'0x'+n.toString(16).toUpperCase();
  function refresh(){const a=Number(input.value),p=Math.floor(a/4096),o=a%4096,f=table.get(p);out.textContent='仮想アドレス: '+hex(a)+'\nページ番号: '+p+' / オフセット: '+hex(o)+'\n'+(f===undefined?'未配置：ページフォルト':'物理フレーム: '+f+' / 物理アドレス: '+hex(f*4096+o));}
  node.append(el('label',{},'仮想アドレス ',input),el('button',{type:'button',onclick:()=>{input.value=12579;refresh();}},'リセット'),out);
  input.addEventListener('input',refresh);refresh();
}

const components = {"page-translation":pageTranslation,"round-robin":roundRobin, "anchor-position":anchorPosition, "async-io":asyncIO, amdahl, bases,rounding,unicode,stack:sequence,queue:sequence,amat,cache,"typed-memory":typedMemory,"array-insert":arrayInsert,hash,bst,"max-search":maxSearch,complexity,"binary-search":binarySearch,"bubble-sort":bubbleSort,"map-cost":mapCost,"matrix-memory":matrixMemory};
export function mountSimulations(container) {
  for (const node of container.querySelectorAll('[data-simulation]')) components[node.dataset.simulation]?.(node);
}
