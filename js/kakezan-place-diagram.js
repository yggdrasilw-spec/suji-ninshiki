/* 位取り表の数字カードと同じ一/十/百/千の配色で、かけ算のまとまりを示す。
   面積・長方形の長さではなく、カードの枚数と10枚→上の位1枚の交換を扱う。 */
(function(root){'use strict';
const palette=[['#fce4ec','#d81b60','#b3154e'],['#fff6bf','#c99b00','#8e7200'],['#cfeaf6','#287ba3','#236a8a'],['#ededed','#6f767d','#4f555b']];
const powLabel=e=>e>=0?'1'+'0'.repeat(e):'0.'+'0'.repeat(-e-1)+'1';
function amount(raw,scale){const s=String(raw).padStart(scale+1,'0');return scale?(s.slice(0,-scale)+'.'+s.slice(-scale)).replace(/\.?0+$/,'')||'0':s}
function state(model,step){
 const {A,B,scale}=model,v=step.visual||{},phase=v.kind;
 const operand=A.digits.map((count,i)=>({count,i,exp:i-A.places})).reverse();
 const rows=B.digits.map((count,j)=>({j,count,groupExp:j-B.places,raw:A.value*count*10**j,multiplier:amount(count*10**j,B.places),value:amount(A.value*count*10**j,scale)}));
 const bRef=step.refs.find(s=>s.startsWith('b:')),aRef=step.refs.find(s=>s.startsWith('a:')),j=bRef?Number(bRef.split(':')[1]):null,i=aRef?Number(aRef.split(':')[1]):null;
 const groups=j!==null?rows[j]:null;
 let exchange=null;
 if(phase==='groups'&&groups&&i!==null){
  const exp=i+j-scale,raw=v.d*v.multiplier,carry=v.carry||0,units=raw+carry,upper=Math.floor(units/10),rest=units%10;
  const partIndex=model.expanded?j*A.digits.length+i:j;
  const written=step.marks.some(q=>q.id==='p'+partIndex+':'+(i+j));
  const carryOut=step.marks.some(q=>q.id==='c:'+j+':'+(i+1));
  exchange={exp,raw,carry,units,upper,rest,written,carryOut,activeCount:A.digits[i],rawValue:amount(raw*10**(i+j),scale),value:amount(units*10**(i+j),scale),partIndex};
 }
 if(phase==='sum'){
  const exp=v.place-scale,raw=v.ds.reduce((a,x)=>a+x,0),carry=v.carry||0,units=raw+carry;exchange={exp,raw,carry,units,upper:Math.floor(units/10),rest:units%10,written:true,carryOut:Math.floor(units/10)>0};
 }
 return {phase,operand,rows,i,j,groups,exchange,scale,expanded:Boolean(model.expanded),total:model.total,finalText:model.finalText};
}
function render(container,model,step){
 const d=state(model,step),v=step.visual;if(!v)return false;
 const doc=container.ownerDocument;
 const make=(tag,cls,text)=>{const el=doc.createElement(tag);if(cls)el.className=cls;if(text!==undefined)el.textContent=text;return el};
 const note=t=>make('p','diagram-note',t),title=t=>make('h3','diagram-subtitle',t);
 const block=make('section','place-diagram');block.setAttribute('aria-label','位取りカードの図解');block.dataset.diagramPhase=d.phase;container.append(block);
 const card=(exp,cls='')=>{const c=make('span','place-card '+cls,powLabel(exp));const color=palette[((exp%4)+4)%4];c.style.setProperty('--pc-bg',color[0]);c.style.setProperty('--pc-border',color[1]);c.style.setProperty('--pc-ink',color[2]);c.dataset.cardExp=String(exp);return c};
 const makeCards=(exp,n,cls='')=>{const row=make('div','place-cards');for(let k=0;k<n;k++)row.append(card(exp,cls));return row};
 const operandCards=(shift=0,active=null,compact=false)=>{
  const field=make('div','place-cards');for(const p of d.operand){if(!p.count)continue;const exp=p.exp+shift,classes=active===null?'':p.i===active?'current-card':'other-card';
  if(compact&&active!==null&&p.i!==active){const c=card(exp,classes+' aggregate');c.textContent=powLabel(exp)+' × '+p.count+'枚';c.dataset.cardCount=String(p.count);field.append(c)}else for(let k=0;k<p.count;k++)field.append(card(exp,classes))}
  if(!field.children.length)field.append(make('span','zero-card','0枚'));return field;
 };
 const groupName=e=>e===0?'1組分':e>0?powLabel(e)+'組分':'1組を'+powLabel(-e)+'等分した1つ分';
 function showGroups(g,active){
  if(g.count===0){block.append(title(g.multiplier+'倍・0組分'),note('0組分なので、カードは1枚もないよ。'),make('div','diagram-result','0'));return}
  if(g.groupExp<0){const start=make('div','diagram-origin');start.append(title('もとの1組分：'+model.A.display),operandCards(),note('1組分を '+powLabel(-g.groupExp)+' 等分したうちの '+g.count+' つ分を集めるよ。'));block.append(start)}
  const label=g.groupExp===0?'同じ '+model.A.display+' を '+g.count+'組分':groupName(g.groupExp)+'を '+g.count+'つ分';
  block.append(title(label));if(g.groupExp>0)block.append(note(g.multiplier+'組は、'+powLabel(g.groupExp)+'組分のまとまりが '+g.count+'つ。'));
  const groups=make('div','diagram-groups');const countTotal=d.operand.reduce((n,p)=>n+p.count,0)*g.count,compact=countTotal>120;
  for(let k=0;k<g.count;k++){const box=make('div','diagram-group');box.dataset.groupIndex=String(k);box.append(make('div','diagram-group-label',g.groupExp<0?'1つ分':groupName(g.groupExp)),operandCards(g.groupExp,active,compact));groups.append(box)}
  block.append(groups);if(active!==null)block.append(note('黄色のふちのカードが 今かけている位。ほかの位は 次に計算するよ。'));
 }
 function showExchange(ex,kind){
  const section=make('div','diagram-exchange');section.append(title(kind==='sum'?'同じ位のカードを集める':'今の位のカードを集める'));
  if(ex.carry){const c=make('div','diagram-incoming');c.append(note('前の位からのくり上がり '+ex.carry+'枚'),makeCards(ex.exp,ex.carry,'carry-card'));section.append(c)}
  const packWrap=make('div','diagram-packs');for(let n=0;n<ex.upper;n++){const pack=make('div','diagram-pack');const cards=makeCards(ex.exp,10,'pack-card');[...cards.children].forEach((c,i)=>{c.style.setProperty('--gather-x',(2-i%5)*11+'px');c.style.setProperty('--gather-y',((i<5)?7:-7)+'px')});pack.append(make('span','diagram-pack-label','10枚'),cards);packWrap.append(pack)}
  if(ex.rest){const rem=make('div','diagram-remainder');rem.append(make('span','diagram-pack-label',ex.rest+'枚'),makeCards(ex.exp,ex.rest));packWrap.append(rem)}
  if(!ex.units)packWrap.append(make('span','zero-card','0枚'));
  section.append(note(powLabel(ex.exp)+' のカード '+ex.raw+'枚'+(ex.carry?' ＋ くり上がり '+ex.carry+'枚':'')+(ex.carry?' ＝ '+ex.units+'枚':'')),packWrap);
  if(ex.upper){const exchange=make('div','diagram-conversion');exchange.append(make('span','diagram-exchange-arrow','↓ 10枚を 上の位1枚に 交換'),makeCards(ex.exp+1,ex.upper,ex.carryOut?'carry-card':'result-card'));section.append(exchange)}
  const result=make('div','diagram-output');const current=make('div','diagram-output-part');current.append(make('span','diagram-output-label','この位に書く数：'+ex.rest),makeCards(ex.exp,ex.rest,'result-card'));result.append(current);
  if(ex.upper){const upper=make('div','diagram-output-part '+(ex.carryOut?'diagram-carry':'diagram-upper'));upper.append(make('span','diagram-output-label',ex.carryOut?'左となりの小さな補助計算：'+ex.upper:'上の位に書く数：'+ex.upper),makeCards(ex.exp+1,ex.upper,ex.carryOut?'carry-card':'result-card'));result.append(upper)}
  section.append(note('交換したカードと 残ったカードを、筆算の数字にするよ。'),result);
  if(ex.upper){const replay=make('button','diagram-replay','↻ 交換をもう一度見る');replay.type='button';replay.addEventListener('click',()=>{section.classList.remove('diagram-animate');void section.offsetWidth;section.classList.add('diagram-animate')});section.append(replay);section.classList.add('diagram-animate')}
  block.append(section);
 }
 if(d.phase==='place'){block.append(title('1組分：'+model.A.display),operandCards(),note('これが '+model.B.display+'倍 になると、いくつになるかな。かける数を位ごとに分けて見るよ。'));return true}
 if(d.phase==='shift'&&d.groups){showGroups(d.groups,null);block.append(note('筆算では '+v.j+'けた 左へずらすよ。'));return true}
 if(d.phase==='groups'&&d.groups){showGroups(d.groups,d.i);if(d.exchange&&d.exchange.written)showExchange(d.exchange,'multiply');if(d.scale)block.append(note('図のカードは実際の量。筆算では小数点を打つ前の数字で計算し、最後に点を打つよ。'));return true}
 if(d.phase==='sum'&&d.exchange){block.append(title('段ごとの答えから 同じ位を集める'));const list=make('div','diagram-sum-rows');v.ds.forEach((n,i)=>{const row=make('div','diagram-sum-row');row.append(make('span','diagram-group-label',(i+1)+'段目：'+n+'枚'),makeCards(d.exchange.exp,n));list.append(row)});block.append(list);showExchange(d.exchange,'sum');if(d.scale)block.append(note('図のカードは実際の量。筆算の数字には最後に小数点を打つよ。'));return true}
 if(d.phase==='partial'){
  block.append(title(v.answer?'それぞれの段を足すと':'この段までの計算'));
  const rows=make('div','diagram-row-totals');let list;
  if(d.expanded&&!v.answer)list=v.partials.map((x,k)=>({label:(k+1)+'段目',value:amount(x,d.scale)}));
  else {const shown=v.answer?d.rows.length:v.partials.length;list=d.rows.slice(0,shown).map(r=>({label:model.A.display+' × '+r.multiplier,value:r.value}))}
  for(const r of list){const row=make('div','diagram-row-total');row.append(make('span','diagram-group-label',r.label),make('span','diagram-result',r.value));rows.append(row)}block.append(rows);
  if(v.answer)block.append(make('div','diagram-grand-total',list.map(r=>r.value).join(' ＋ ')+' ＝ '+model.finalText));if(d.scale)block.append(note('図の量にはすでに小数点があるよ。筆算では最後に小数点を打つよ。'));
  return true;
 }
 if(d.phase==='decimal'){block.append(title('カードで表す量は 同じ'),make('div','diagram-result',model.finalText),note('小数点以下のけた数 '+model.A.places+'＋'+model.B.places+'＝'+model.scale+'。筆算の '+model.total+' に、小数点を打って実際の量にするよ。'));return true}
 block.remove();return false;
}
const api={powLabel,amount,state,render};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.KakezanPlaceDiagram=api;
})(typeof window!=='undefined'?window:globalThis);
