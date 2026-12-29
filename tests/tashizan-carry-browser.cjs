const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http'),os=require('node:os');
const {chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const root=path.resolve(__dirname,'..'),artifacts=process.env.PENCIL_ARTIFACTS||path.join(os.tmpdir(),'tashizan-carry');
fs.mkdirSync(artifacts,{recursive:true});
const server=http.createServer((req,res)=>{const file=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())return res.writeHead(404).end();res.writeHead(200,{'Content-Type':file.endsWith('.html')?'text/html; charset=utf-8':file.endsWith('.js')?'text/javascript; charset=utf-8':'application/octet-stream'});fs.createReadStream(file).pipe(res)});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
 const b=await chromium.launch({headless:true,channel:'chrome'});try{
 for(const width of [1366,390]){
  const p=await b.newPage({viewport:{width,height:width===1366?768:844},hasTouch:width<400,isMobile:width<400});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.fulfill({status:200,contentType:'application/json',body:'{}'}));
  await p.goto(base+'/tashizan_hissan.html',{waitUntil:'domcontentloaded'});
  const click=async selector=>width<400?p.locator(selector).tap():p.locator(selector).click();
  await p.evaluate(()=>{voiceOn=false;setSeqGap(0);setTimingMode('hissan-first');});
  if(width===1366){
   const n=await p.evaluate(()=>{
     const saved=[numA,numB,CARRY_WRITE_MODE,CARRY_POS_MODE];let tested=0;
     for(const mode of ['split','direct'])for(const pos of ['top','ans-sub'])for(const a of [0,1,9,10,55,90,99,100,101,500,909,999])for(const b of [0,1,8,9,10,99,100,109,999]){
       CARRY_WRITE_MODE=mode;CARRY_POS_MODE=pos;numA=a;numB=b;
       const states=buildSteps(),h=states.at(-1).h;
       const v=['I','J','H','S'].reduce((n,k,i)=>n+(h['showAns'+k]?h[k.toLowerCase()+'Ans']*10**i:0),0);
       if(v!==a+b||h.showAnsI!==true||h.showAnsJ!==(a+b>=10))throw Error('result '+[mode,a,b,v]);
       const expectedCarries=[(a%10+b%10)>=10,(Math.floor(a%100/10)+Math.floor(b%100/10)+Math.floor((a%10+b%10)/10))>=10,a+b>=1000];
       const keys=['I','J','H'],carryKeys=['J','H','S'];
       for(let j=0;j<keys.length;j++){
         const k=keys[j],carry=carryKeys[j];
         if(mode==='direct'){
           if(states.some(s=>s.h['showAns'+k+'Temp']))throw Error('temporary writing in direct '+k);
           const idx=states.findIndex(s=>s.h['showCarry'+carry]);
           if(expectedCarries[j]&&(idx<0||states[idx].h['showAns'+k]||!states[idx+1].h['showAns'+k]))throw Error('carry order '+[k,a,b,idx]);
         }else if(expectedCarries[j]&&!states.some(s=>s.hissanSplit?.idSuffix===k))throw Error('missing legacy split '+k);
       }
       const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');drawHissan(svg,h);
       if(svg.querySelector('text[data-ink-temporary]'))throw Error('temporary at finish');
       tested++;
     }
     [numA,numB,CARRY_WRITE_MODE,CARRY_POS_MODE]=saved;return tested;
   });console.log('Arithmetic and carry states:',n);
  }
  // Real settings via tap/click, including persistence.
  await click('.settings-open-btn');await click('#carry-write-direct');assert.equal(await p.locator('#carry-write-direct').getAttribute('aria-pressed'),'true');await click('.modal-close-btn');
  await p.waitForFunction(()=>document.getElementById('settings-modal').style.display==='none');
  await p.evaluate(()=>{setProblem(99,8);const i=steps.findIndex(s=>s.h.showCarryJ);stepIdx=i-1;updateUI(true);});
  assert.equal(await p.locator('#hissan-svg [data-ink-temporary]').count(),0);
  await click('#btn-next');await p.waitForSelector('[data-pencil-layer]');assert.equal(await p.locator('#hissan-svg #hs-carryJ').count(),1);assert.equal(await p.locator('#hissan-svg [id^="hs-ansI"]').count(),0);
  await p.waitForFunction(()=>!animBusy,null,{timeout:30000});
  assert(await p.evaluate(()=>document.querySelector('#mark-layer > g').getBoundingClientRect().top>=document.querySelector('.input-area').getBoundingClientRect().bottom),'carry mark is below controls');
  await p.screenshot({path:path.join(artifacts,'direct-carry-'+width+'.png')});
  await click('#btn-next');await p.waitForSelector('[data-pencil-layer]');await p.waitForFunction(()=>!animBusy,null,{timeout:30000});
  await click('#btn-prev');assert.equal(await p.evaluate(()=>steps[stepIdx].h.showAnsI),false);assert.equal(await p.locator('[data-pencil-layer]').count(),0);
  await click('#btn-next');await p.waitForFunction(()=>!animBusy,null,{timeout:30000});
  // Legacy pencil mode: eraser removes the written temporary 2-digit total, never a sliding text.
  await p.evaluate(()=>{setCarryWriteMode('split');setCarryPosMode('ans-sub');setProblem(999,999);const i=steps.findIndex(s=>s.hissanSplit?.idSuffix==='H');stepIdx=i-1;updateUI(true);});
  assert.equal(await p.locator('#hissan-svg text[data-ink-temporary]').count(),2);
  await click('#btn-next');await p.waitForSelector('[data-pencil-layer] [data-pencil-eraser]',{state:'visible',timeout:10000});
  await p.screenshot({path:path.join(artifacts,'legacy-eraser-'+width+'.png')});await p.waitForFunction(()=>!animBusy,null,{timeout:30000});
  assert.equal(await p.locator('#hissan-svg text[data-ink-temporary]').count(),0);
  assert.equal(await p.evaluate(()=>steps[stepIdx].h.showAnsS),true);
  // Instant mode retains original movement, no pencil layer.
  await click('#pencil-mode');await p.evaluate(()=>{setProblem(99,8);const i=steps.findIndex(s=>s.hissanSplit?.idSuffix==='I');stepIdx=i-1;updateUI(true);});
  await click('#btn-next');assert.equal(await p.locator('[data-pencil-layer]').count(),0);await p.waitForFunction(()=>!animBusy,null,{timeout:30000});
  if(width===1366){
   // Direct highest carry + answer-position setting, card mode.
   await p.evaluate(()=>{setCarryWriteMode('direct');setDisplayMode('card');setProblem(999,999);stepIdx=steps.findIndex(s=>s.h.showCarryS)-1;updateUI(true);});
   await click('#btn-next');await p.waitForFunction(()=>!animBusy,null,{timeout:30000});
   assert.equal(await p.locator('#hs-carryS').count(),1);
   assert.equal(await p.evaluate(()=>steps[stepIdx].h.showAnsS),false);
   assert.equal(await p.evaluate(()=>steps[stepIdx].t.markS.show),true);
   await click('#btn-next');await p.waitForFunction(()=>!animBusy,null,{timeout:30000});
   assert.equal(await p.evaluate(()=>steps[stepIdx].h.showAnsH),true);
   await click('#btn-next');await p.waitForFunction(()=>!animBusy,null,{timeout:30000});
   assert.equal(await p.evaluate(()=>steps[stepIdx].h.showAnsS),true);
   await p.evaluate(()=>{setCarryWriteMode('split');setDisplayMode('tile');});
  }
  // Start a new problem and reject unsupported fractional input.
  await p.locator('#inp-a').fill('0');await p.locator('#inp-b').fill('0');await click('.gen-btn');assert.equal(await p.evaluate(()=>numA+numB),0);
  await p.locator('#inp-a').fill('1.5');await click('.gen-btn');assert.equal(await p.locator('#err-msg').isVisible(),true);assert.equal(await p.evaluate(()=>numA+numB),0);
  assert.equal(await p.evaluate(()=>toSpeechText('1けた・2けた・1つの位・10以上')),'ひとけた・ふたけた・ひとつのくらい・じゅういじょう');
  await p.reload({waitUntil:'domcontentloaded'});assert.equal(await p.evaluate(()=>CARRY_WRITE_MODE),'split');assert.equal(await p.evaluate(()=>CARRY_POS_MODE),'ans-sub');assert.equal(await p.locator('#pencil-mode').getAttribute('aria-pressed'),'false');
  assert.deepEqual(errors,[]);console.log('Browser carry mode passed:',width);await p.close();
 }
 }finally{await b.close();server.close()}
})().catch(e=>{console.error(e);server.close();process.exitCode=1});
