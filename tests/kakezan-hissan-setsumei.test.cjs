const assert=require('node:assert/strict');const {parse,build,decimalString}=require('../js/kakezan-hissan-setsumei.js');let count=0;
function check(a,b){const m=build(a,b),a0=parse(a),b0=parse(b),expected=a0.value*b0.value;assert.equal(m.total,expected);assert.equal(m.finalText,decimalString(expected,a0.places+b0.places));const last=m.steps.at(-1),prefix=b0.digits.length>1?'sum:':'p0:',values=last.marks.filter(q=>q.id.startsWith(prefix));let fromBoard=values.reduce((s,q)=>s+Number(q.text)*10**Number(q.id.slice(prefix.length)),0);assert.equal(fromBoard,expected,`${a} × ${b}`);assert.equal(last.marks.some(q=>q.id==='dot-out'),a0.places+b0.places>0);const cols=new Set();for(const q of values){assert(!cols.has(q.id),`${a} × ${b}: duplicate ${q.id}`);cols.add(q.id)};for(let i=0;i<b0.digits.length;i++){const p=last.marks.filter(q=>q.id.startsWith(`p${i}:`));assert.equal(p.reduce((s,q)=>s+Number(q.text)*10**Number(q.id.slice(q.id.indexOf(':')+1)),0),a0.value*b0.digits[i]*10**i)}count++}
for(let a=0;a<100;a++)for(let b=0;b<100;b++)check(String(a),String(b));for(const a of ['9999','1000','306','512','0.0001','0.03','1.2','99.99','0.0','9.999'])for(const b of ['9999','1000','304','0','0.0001','0.5','0.0','3.4','0.01','99.99'])check(a,b);for(const bad of ['', '.', '-1','1.2.3','12345','0.00001','123.45'])assert.throws(()=>parse(bad));assert.equal(parse('１２．３').display,'12.3');console.log(`${count} exact-model and reconstructed-board combinations pass`);

const {buildExpanded}=require('../js/kakezan-hissan-setsumei.js');
const preparation=['prepare','write-multiplicand','write-symbol','write-multiplier','rule'];
const totalSteps=['add-partials','add-col-0','add-col-1','add-col-2','finish'];
const reviewCases=[
  [build,'5',[
    'multiply-row-0-col-0','multiply-row-0-col-1','finish'
  ]],
  [build,'35',[
    'multiply-row-0-col-0','multiply-row-0-col-1','partial-row-0',
    'align-row-1','multiply-row-1-col-0','multiply-row-1-col-1','partial-row-1',...totalSteps
  ]],
  [buildExpanded,'35',[
    'multiply-row-0-col-0','align-row-0-col-1','multiply-row-0-col-1',
    'align-row-1-col-0','multiply-row-1-col-0','align-row-1-col-1','multiply-row-1-col-1',...totalSteps
  ]]
];
for(const [buildModel,b,expected] of reviewCases){
  const ids=buildModel('24',b).steps.map(step=>step.reviewId);
  assert.deepEqual(ids,[...preparation,...expected]);
  assert.equal(new Set(ids).size,ids.length);
  assert.deepEqual(buildModel('25',b).steps.map(step=>step.reviewId),ids);
}
assert(build('24','105').steps.some(step=>step.reviewId==='zero-row-1'));
assert(buildExpanded('0.03','0.5').steps.some(step=>step.reviewId==='decimal-point'));
console.log('3 deterministic teacher review sequences pass; zero and decimal steps are identified');
