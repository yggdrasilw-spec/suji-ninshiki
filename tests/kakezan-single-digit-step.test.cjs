const assert=require('node:assert/strict'),{build,buildExpanded}=require('../js/kakezan-hissan-setsumei.js'),{plan}=require('../js/kakezan-voice-plan.js');
let count=0;
for(const a of ['0','1','24','306','9999','0.3','0.03','12.0','0.0'])for(const b of ['0','1','2','5','9','0.3','0.04','0.0001','0.0','10','20','35','5.0','2.00','0.40','304','9999']){
 const m=build(a,b),last=m.steps.at(-1),completions=m.steps.filter(s=>s.title==='この段の答え');assert.equal(completions.length,m.B.digits.length>1?m.B.digits.filter(d=>d!==0).length:0,a+'×'+b);
 assert.equal(last.title,'答えができた');assert.equal(last.formula,m.A.display+' × '+m.B.display+' = '+m.finalText);
 if(m.B.digits.length===1){assert(!m.steps.some(s=>s.text.includes('この段ができたよ')));const before=m.steps.at(-2);assert.equal(before.visual.kind,m.scale?'decimal':'groups');assert(!plan(m,last,m.steps.length-1).some(p=>p.text.includes('この段ができたよ')))}
 const e=buildExpanded(a,b);assert.equal(e.steps.at(-1).formula,last.formula);assert.equal(e.pairs.length,e.A.digits.length*e.B.digits.length);if(e.pairs.length>1)assert(e.steps.some(s=>s.title==='分けた答えを足す'));count++;
}
assert.equal(build('24','5').steps.length,8);assert.equal(build('24','35').steps.length,17);assert.equal(build('0.3','0.4').steps.length,8);console.log(count+' single-digit omission / multi-digit preservation / expanded mode cases passed.');
