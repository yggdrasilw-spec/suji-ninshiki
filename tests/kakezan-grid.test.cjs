const assert=require('node:assert/strict'),{build}=require('../js/kakezan-hissan-setsumei.js');
let checked=0,marks=0;
function check(a,b){const m=build(a,b),{A,B,C,gridX,gridY,x,lineY,partY,carryY}=m;
assert.equal(gridX.at(-1),m.W);assert.equal(gridY.at(-1),m.H);assert(gridX.every((v,i)=>v===i*C));assert(gridY.every((v,i)=>v===i*C));
const count=Math.max(A.rawDigits.length,B.rawDigits.length);const st=m.steps;
assert(st[0].marks.length===0);assert(st[1].marks.every(q=>q.id.startsWith('a:')||q.id==='dot-a'));
assert(st[2].marks.some(q=>q.id==='times'));assert(!st[2].marks.some(q=>q.id.startsWith('b:')));
assert(st[3].marks.some(q=>q.id.startsWith('b:')));assert(!st[3].marks.some(q=>q.id==='rule1'));
assert(st[4].marks.some(q=>q.id==='rule1'));assert(st.slice(0,5).every(q=>q.formula===A.display+' × '+B.display+' ＝'));
const last=st.at(-1).marks,t=last.find(q=>q.id==='times');assert.equal(t.x,x(count));
assert.equal(t.x,x(count-1)-C);
for(const step of st){const occupied=new Set();for(const q of step.marks){
if(q.type==='line'){assert(gridY.includes(q.y1));assert(gridX.includes(q.x1));assert(gridX.includes(q.x2));assert.equal(q.y1,q.y2);assert(q.x1<q.x2);}
if(q.type==='text'){const mini=/^(c:|sc:)/.test(q.id),lower=/^(p\d+:|sum:)/.test(q.id);const row=Math.floor(q.y/C),frac=mini?.29:lower?.90:(q.id==='plus'?.90:.76);assert(Math.abs(q.y-(row+frac)*C)<1e-8);const colCenter=q.x-(mini?C*.24:0);assert(Math.abs((colCenter-C/2)/C-Math.round((colCenter-C/2)/C))<1e-8);assert(q.x>0&&q.x<m.W);const key=colCenter+','+row+','+mini;assert(!occupied.has(key),[a,b,step.title,key,q.id]);occupied.add(key);
if(q.id.startsWith('c:')){const [_,j,i]=q.id.split(':');assert.equal(q.x,x(+j + +i)+C*.24);assert.equal(q.y,carryY(+j));assert(q.y>lineY&&q.y<partY(+j));assert.equal(Math.floor(q.y/C),Math.floor(partY(+j)/C));assert(q.fs<=12);assert(last.some(r=>r.id===q.id&&r.text===q.text),'carry retained');}
if(q.id.startsWith('sc:')){assert.equal(q.y,m.sumCarryY);assert(q.y>m.sumLine);assert.equal(Math.floor(q.y/C), Math.floor((m.sumCarryY+C*.61)/C));assert(q.fs<=12);assert(last.some(r=>r.id===q.id&&r.text===q.text));}
}
marks++
}
if(step.visual?.kind==='groups'&&step.visual.multiplier!==0){assert(step.refs.some(id=>id.startsWith('a:')));assert(step.refs.some(id=>id.startsWith('b:')));assert(step.refs.every(id=>step.marks.some(q=>q.id===id)));}
}
checked++;
}
for(let a=0;a<100;a++)for(let b=0;b<100;b++)check(''+a,''+b);
for(const a of ['9999','1000','306','512','0.0001','0.03','1.2','99.99','0.0','9.999'])for(const b of ['9999','1000','304','0','0.0001','0.5','0.0','3.4','0.01','99.99'])check(a,b);
const e=build('24','35').steps.at(-1).marks;const m=build('24','35');assert.equal(m.H/m.C,5);for(const id of ['c:0:1','c:1:1']){const q=e.find(r=>r.id===id),[_,j,i]=id.split(':'),p=e.find(r=>r.id==='p'+j+':'+(+j + +i));assert.equal(Math.floor(q.x/m.C),Math.floor(p.x/m.C));assert.equal(Math.floor(q.y/m.C),Math.floor(p.y/m.C));assert(q.y<p.y);}assert.equal(e.find(q=>q.id==='c:0:1').text,'2');assert.equal(e.find(q=>q.id==='c:1:1').text,'1');
console.log(checked+' geometry/ordering/carry checks and '+marks+' mark states passed.');
