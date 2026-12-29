const assert=require('node:assert/strict'),fs=require('node:fs'),http=require('node:http'),path=require('node:path'),os=require('node:os');
const {chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const root=path.resolve(__dirname,'..'),out=process.env.PENCIL_ARTIFACTS||path.join(os.tmpdir(),'hissan-operand-speech');
fs.mkdirSync(out,{recursive:true});
const server=http.createServer((req,res)=>{const f=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(!f.startsWith(root+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile())return res.writeHead(404).end();res.writeHead(200,{'Content-Type':f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.js')?'text/javascript; charset=utf-8':'application/octet-stream'});fs.createReadStream(f).pipe(res)});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port,b=await chromium.launch({headless:true,channel:'chrome'});
try{
 for(const width of [1366,390,320]){
  const p=await b.newPage({viewport:{width,height:width===1366?768:844},hasTouch:width<400,isMobile:width<400});const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.fulfill({status:200,contentType:'application/json',body:'{}'}));
  await p.addInitScript(()=>{let pending=[];window.speechLog=[];window.refLog=[];window.speechFailure=false;window.speechDelay=5;
    Object.defineProperty(window,'speechSynthesis',{value:{cancel(){for(const t of pending)clearTimeout(t);pending=[];},getVoices(){return[]},speak(u){const timer=setTimeout(()=>{
      const ring=document.querySelector('[data-pencil-reference]:not([data-pencil-reference=""])'),role=ring?.getAttribute('data-pencil-reference')||'',mark=role?document.querySelector('[data-ink-ref="'+role+'"]'):null,box=mark?.getBBox();
      const ink=[...document.querySelectorAll('[data-pencil-layer] > path')].filter(n=>n.style.strokeDashoffset).reduce((sum,n)=>sum+Math.max(0,n.getTotalLength()-parseFloat(n.style.strokeDashoffset)),0);
      speechLog.push({text:u.text,role,visible:!!ring,at:performance.now(),x:box?+ring.getAttribute('cx'):null,y:box?+ring.getAttribute('cy'):null,ex:box?box.x+box.width/2:null,ey:box?box.y+box.height/2:null,ink});
      if(speechFailure){u.onerror?.({error:'audio-busy'});return;}
      u.onstart?.({});pending.push(setTimeout(()=>u.onend?.({}),60));
    },speechDelay);pending.push(timer);}},configurable:true});
    const observe=()=>new MutationObserver(()=>{const ring=document.querySelector('[data-pencil-reference]:not([data-pencil-reference=""])');if(!ring||ring.style.visibility!=='visible')return;const role=ring.getAttribute('data-pencil-reference'),mark=document.querySelector('[data-ink-ref="'+role+'"]');if(!mark)return;const box=mark.getBBox(),last=refLog.at(-1);if(!last||last.role!==role)refLog.push({role,x:+ring.getAttribute('cx'),y:+ring.getAttribute('cy'),ex:box.x+box.width/2,ey:box.y+box.height/2});}).observe(document.documentElement,{subtree:true,attributes:true,attributeFilter:['data-pencil-reference','cx','cy']});
    if(document.documentElement)observe();else document.addEventListener('DOMContentLoaded',observe,{once:true});
  });
  const click=async sel=>width<400?p.locator(sel).tap():p.locator(sel).click();
  const wait=()=>p.waitForFunction(()=>!animBusy,null,{timeout:45000});
  const roles=async()=>p.evaluate(()=>speechLog.filter(x=>x.role).map(x=>x.role));
  const verifySpeech=async expected=>{
    assert.deepEqual(await roles(),expected);
    const ok=await p.evaluate(()=>speechLog.filter(x=>x.role).every(x=>Math.abs(x.x-x.ex)<.5&&Math.abs(x.y-x.ey)<.5));
    assert(ok,'speech-start ring touches exact displayed mark');
  };
  await p.goto(base+'/hikizan_hissan.html',{waitUntil:'domcontentloaded'});
  await p.evaluate(()=>{setTimingMode('hissan-first');setSeqGap(0);});
  if(width===1366){
    const n=await p.evaluate(()=>{
      const saved=[numA,numB,SUB_NOTATION,CASCADE_MODE,calcMethod];let n=0;
      for(const sub of ['bridge','top10','small1'])for(const cascade of ['sequential','collective'])for(const a of [12,20,32,45,55,99,100,101,105,305,901,1000])for(const b of [1,7,8,10,17,20,40,47,99,100,208,499,999]){
        if(b>=a)continue;numA=a;numB=b;SUB_NOTATION=sub;calcMethod=sub==='bridge'?'bridge':'normal';CASCADE_MODE=cascade;const states=buildSteps(),h=states.at(-1).h;
        if(h.iAns+10*h.jAns+100*h.hAns+1000*h.sAns!==a-b)throw Error('bad result '+[a,b,sub,cascade]);
        for(const st of states){
          if(st.h.showBridgeAnsI&&st.h.bridgeAnsIVal!==10-b%10)throw Error('incorrect bridge I');
          if(st.h.showBridgeAnsJ&&st.h.bridgeAnsJVal!==10-Math.floor(b%100/10))throw Error('incorrect bridge J');
          const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');drawHissan(svg,st.h);
          for(const [k,flag] of [['I','showBridgeLineI'],['J','showBridgeLineJ']])if(st.h[flag]&&!svg.querySelector(':scope > path[data-bridge-column="'+k+'"][data-ink-writing]'))throw Error('bridge path missing');
        }n++;
      }[numA,numB,SUB_NOTATION,CASCADE_MODE,calcMethod]=saved;return n;
    });console.log('Subtraction state and arithmetic combinations:',n);
  }
  const subStep=async(a,b,sub,cascade,target)=>p.evaluate(({a,b,sub,cascade,target})=>{
    SUB_NOTATION=sub;CASCADE_MODE=cascade;calcMethod=sub==='bridge'?'bridge':'normal';setProblem(a,b);
    const index=steps.findIndex(s=>target==='lineI'?s.h.bridgeLineIPop:target==='lineJ'?s.h.bridgeLineJPop:target===s.anim);
    if(index<1)throw Error('missing '+target);stepIdx=index-1;updateUI(true);speechLog.length=0;refLog.length=0;
  },{a,b,sub,cascade,target});
  await subStep(32,17,'bridge','sequential','lineI');
  await click('#btn-next');await p.waitForFunction(()=>{const shape=document.querySelector('#hissan-svg > path[data-bridge-column="I"]');if(!shape)return false;const p=[...document.querySelectorAll('[data-pencil-layer] > path')].find(n=>n.getAttribute('d')===shape.getAttribute('d'));return p&&parseFloat(p.style.strokeDashoffset)>0&&parseFloat(p.style.strokeDashoffset)<p.getTotalLength();});
  await p.screenshot({path:path.join(out,'bridge-ink-'+width+'.png')});
  await wait();assert.equal(await p.locator('#hissan-svg > path[data-bridge-column="I"]').count(),1);
  assert.deepEqual(await p.evaluate(()=>refLog.map(x=>x.role)),['borrow:I','b:I']);await verifySpeech(['borrow:I','b:I']);
  await p.evaluate(()=>{speechLog.length=0;refLog.length=0;});await click('#btn-next');await wait();await verifySpeech(['borrow:I','b:I']);
  await click('#btn-next');await wait();await p.evaluate(()=>{speechLog.length=0;refLog.length=0;});
  await click('#btn-next');await wait();await verifySpeech(['a:I','bridgeAns:I']);
  await p.screenshot({path:path.join(out,'bridge-result-'+width+'.png')});
  await click('#btn-prev');await p.evaluate(()=>{speechLog.length=0;refLog.length=0;});await click('#btn-next');await wait();await verifySpeech(['a:I','bridgeAns:I']);
  if(width===1366){
    await subStep(125,47,'bridge','sequential','lineJ');await click('#btn-next');await wait();assert.deepEqual(await p.evaluate(()=>refLog.map(x=>x.role)),['borrow:J','b:J']);
    await p.evaluate(()=>{speechLog.length=0;refLog.length=0;});await click('#btn-next');await wait();await verifySpeech(['borrow:J','b:J']);
    await subStep(1000,40,'bridge','collective','lineJ');await click('#btn-next');await wait();assert.equal(await p.locator('[data-ink-ref="borrow:J"]').textContent(),'10');assert.deepEqual(await p.evaluate(()=>refLog.map(x=>x.role)),['borrow:J','b:J']);
    await subStep(1000,999,'bridge','collective','annihilate-juu-cascade');await click('#btn-next');await wait();await verifySpeech(['adjusted:J','b:J']);
  }
  await click('#pencil-mode');await subStep(32,17,'bridge','sequential','lineI');await click('#btn-next');await wait();assert.equal(await p.locator('[data-pencil-layer]').count(),0);assert.equal(await p.locator('path[data-bridge-column="I"]').count(),1);
  await p.goto(base+'/tashizan_hissan.html',{waitUntil:'domcontentloaded'});await p.evaluate(()=>{setTimingMode('hissan-first');setSeqGap(0);setCarryWriteMode('split');setCarryPosMode('top');setProblem(99,8);stepIdx=steps.findIndex(s=>s.anim==='juu-calc')-1;updateUI(true);speechLog.length=0;refLog.length=0;});
  await click('#btn-next');await wait();await verifySpeech(['carry:J','a:J']); // B tens is a genuinely blank cell, not an unrelated 8.
  assert(await p.evaluate(()=>speechLog.some(e=>e.text==='じゅう'&&e.ink<.01)),'result utterance starts before the first writing stroke');
  await p.evaluate(()=>{setProblem(99,8);stepIdx=steps.findIndex(s=>s.hissanSplit?.idSuffix==='I')-1;updateUI(true);});
  assert.equal(await p.locator('#hissan-svg text[data-ink-temporary]').count(),1);
  assert.equal(await p.locator('#hs-ansI-ones').textContent(),'7');
  await click('#btn-next');await p.waitForSelector('[data-pencil-eraser]',{state:'visible'});
  const retained=await p.evaluate(()=>{const n=document.querySelector('[data-ink-ref="answer:I"]');return n?.textContent==='7'&&n.style.visibility!=='hidden';});
  assert(retained,'the normal 7 is never erased or hidden');
  await p.screenshot({path:path.join(out,'erase-one-'+width+'.png')});await wait();
  assert.equal(await p.locator('#hs-carryJ').textContent(),'1');assert.equal(await p.locator('[data-ink-ref="answer:I"]').textContent(),'7');
  if(width===1366){
    await p.evaluate(()=>{speechFailure=true;setProblem(35,12);stepIdx=steps.findIndex(s=>s.anim==='ichi-calc')-1;updateUI(true);speechLog.length=0;});
    await click('#btn-next');await wait();assert.equal(await p.locator('[data-ink-ref="answer:I"]').textContent(),'7');
    await p.evaluate(()=>{speechFailure=false;speechDelay=300;setProblem(35,12);stepIdx=steps.findIndex(s=>s.anim==='ichi-calc')-1;updateUI(true);speechLog.length=0;});
    await click('#btn-next');await p.waitForSelector('[data-pencil-layer]',{state:'attached'});await click('#btn-voice');await wait();
    const n=await p.evaluate(()=>speechLog.length);await p.waitForTimeout(400);assert.equal(await p.evaluate(()=>speechLog.length),n);
    assert.equal(await p.locator('[data-ink-ref="answer:I"]').textContent(),'7');
  }
  assert.deepEqual(errors,[]);console.log('Stroke, semantic references and speech start passed',width);await p.close();
 }
}finally{await b.close();server.close()}})().catch(e=>{console.error(e);server.close();process.exitCode=1});
