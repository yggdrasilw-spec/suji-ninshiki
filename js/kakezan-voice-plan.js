/* Each spoken section starts at the named operand; browser Japanese word boundaries are not required. */
(function(root){'use strict';
function plan(model,step,index){
 const out=[],ids=new Set(step.marks.map(q=>q.id)),refs=step.refs.filter(id=>ids.has(id)),a=refs.find(id=>id.startsWith('a:')),b=refs.find(id=>id.startsWith('b:')),carry=refs.find(id=>/^c:/.test(id)),v=step.visual||{};
 function add(text,mark=null,write=false){if(!text||!String(text).trim())return;out.push({text:String(text).trim(),refs:mark&&ids.has(mark)?[mark]:[],write});}
 function splitAt(text,re){const m=re.exec(text);return m?[text.slice(0,m.index),text.slice(m.index)]:null}
 const full=step.text;
 if(index===0){add(full);return out}
 if(index===1){add('はじめに 式の');add(model.A.display+' を 上のだんに 書こう。',null,true);return out}
 if(index===2){add('つぎに 式の');add('× を、長い方の数より １マス左に 書こう。',null,true);return out}
 if(index===3){add('つぎに 式の');add(model.B.display+' を 下のだんに 書こう。右のはしを そろえるよ。',null,true);return out}
 if(index===4){add('式の ＝ の代わりに、数の下に');add('横線を引こう。'+(model.scale?'小数点は最後に考えるよ。':'これで筆算の式ができたよ。'),null,true);return out}
 if(v.kind==='groups'&&a&&b){
  // The shown first factor may be a digit (ordinary) or its place value (decomposed).
  const sentenceEnd=full.indexOf('。'),first=sentenceEnd>=0?full.slice(0,sentenceEnd+1):full,rest=sentenceEnd>=0?full.slice(sentenceEnd+1):'';
  let m=first.match(/^(.+?\s*×\s*)(.+)$/)||first.match(/^(.+?\s+と\s*)(.+)$/);
  if(m){add(m[1],a);add(m[2],b);let tail=rest;if(carry){const cm=tail.match(/^(くり上げた\s*)(\d+[^。]*。)(.*)$/);if(cm){add(cm[1]);add(cm[2],carry);tail=cm[3]}}
    if(tail)add(tail,null,true);else add('この段に 書くよ。',null,true);
    return out;}
 }
 if(v.kind==='groups'&&b&&!a&&v.multiplier===0){
  const m=full.match(/^(.*?に\s*)(0.*?。)(.*)$/);if(m){add(m[1]);add(m[2],b);add(m[3]||'この段に 0 を書くよ。',null,true);return out}
 }
 if(v.kind==='shift'&&b){const pos=full.indexOf('。');if(pos>=0){add(full.slice(0,pos+1),b);add(full.slice(pos+1),null,true);return out}}
 if(v.kind==='sum'){
  const ds=v.ds,cin=v.carry||0,val=ds.reduce((n,x)=>n+x,cin),one=val%10,up=Math.floor(val/10);
  ds.forEach((d,i)=>{const last=i===ds.length-1,mark='p'+i+':'+v.place;add(String(d)+(last?(cin?' と くり上がった':' を たすと '+val+'。'):' と'),mark)});
  if(cin)add(cin+' を たすと '+val+'。','sc:'+v.place);
  add(one+' を 書くよ。'+(up?up+' を 左の位へ くり上げるよ。':''),null,true);return out;
 }
 if(v.kind==='decimal'){
  add('小数点以下は');add(model.A.places+' けた と','dot-a');add(model.B.places+' けた。','dot-b');add('あわせて '+model.scale+' けた。');add('右から '+model.scale+' けた数えたところに 小数点を打つよ。',null,true);return out
 }
 if(v.kind==='partial'&&b){
  const m=full.match(/^(.+?\s*×\s*)(.*)$/);if(m){add(m[1]);add(m[2],b);return out}
 }
 // Descriptive, nonoperand steps keep their existing full narration. Any newly drawn
 // rule or label begins with the relevant clause rather than before the speech starts.
 const line=step.marks.some(q=>q.id==='rule2')&&model.steps[index-1]&&!model.steps[index-1].marks.some(q=>q.id==='rule2');
 if(line){const m=splitAt(full,/下の線を引いて|分けて書いた答えを/);if(m){add(m[0]);add(m[1],null,true);return out}}
 add(full,refs[0]||null,true);
 return out;
}
const api={plan};if(typeof module!=='undefined'&&module.exports){module.exports=api}else root.KakezanVoicePlan=api;
})(typeof window!=='undefined'?window:globalThis);
