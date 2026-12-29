const assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),{chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright'),artifacts=process.env.PENCIL_ARTIFACTS||'./grid-evidence';fs.mkdirSync(artifacts,{recursive:true});
const server=http.createServer((req,res)=>{const p=path.join(root,decodeURIComponent(new URL(req.url,'http://local').pathname));if(!p.startsWith(root+path.sep)){res.writeHead(403).end();return}fs.readFile(p,(e,b)=>e?res.writeHead(404).end():res.writeHead(200,{'Content-Type':p.endsWith('.html')?'text/html; charset=utf-8':'text/javascript; charset=utf-8'}).end(b))});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const b=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--no-first-run']});let routes=0;try{for(const [width,height] of [[1366,768],[390,844],[320,720]]){const page=await b.newPage({viewport:{width,height},hasTouch:width<400,isMobile:width<400});let errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('http://127.0.0.1:'+server.address().port+'/kakezan_hissan_setsumei.html',{waitUntil:'domcontentloaded'});
const click=async id=>page.locator('#'+id).click(),has=async id=>page.locator('[data-mark-id="'+id+'"]').count(),make=async(a,b)=>{await page.locator('#a').fill(a);await page.locator('#b').fill(b);await click('make')};
await click('pencil-mode');for(const [a,b] of [['24','35'],['3','46'],['306','7'],['48','26'],['0.03','0.5'],['9999','9999']]){
await make(a,b);
for(const id of ['a:0','times','b:0','rule1']){assert.equal(await has(id),0);await click('next');assert.equal(await has(id),1);assert(await page.locator('[data-active-part]').count()===1);}
assert(await page.evaluate(()=>{const board=document.querySelector('#board'),m=board.getScreenCTM();return Math.abs(m.a-m.d)<.001&&document.documentElement.scrollWidth<=innerWidth+2}));
let seenArrow=0,seenTarget=0;
while(!(await page.locator('#next').isDisabled())){await click('next');const arrow=page.locator('[data-multiply-arrow]');if(await arrow.count()){seenArrow++;const from=await arrow.getAttribute('data-from'),to=await arrow.getAttribute('data-to');assert(from.startsWith('b:')&&to.startsWith('a:'));assert(await has(from)&&await has(to));if(a==='24'&&b==='35'&&seenArrow===3){await page.locator('#board').screenshot({path:path.join(artifacts,'grid-arrow-'+width+'.png')});await click('arrow-mode');assert.equal(await arrow.count(),0);await click('arrow-mode');assert.equal(await arrow.count(),1);await click('prev');await click('next');assert.equal(await arrow.count(),1);}}
if(await page.locator('[data-target-for]').count())seenTarget++;assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
}
assert(seenArrow>0&&seenTarget>0);if(a==='24'&&b==='35'){assert.equal(await page.locator('[data-mark-id="c:0:1"]').textContent(),'2');assert.equal(await page.locator('[data-mark-id="c:1:1"]').textContent(),'1');await page.screenshot({path:path.join(artifacts,'grid-final-'+width+'.png'),fullPage:true});}
if(a==='9999')await page.locator('#board').screenshot({path:path.join(artifacts,'grid-max-'+width+'.png')});
assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));routes++;
}

await page.locator('#calculation-mode').selectOption('expanded');
for(const [a,b,expected] of [['24','5','120'],['24','35','840'],['0.03','0.5','0.015'],['9999','9999','99980001']]){
await make(a,b);let count=0;
while(!(await page.locator('#next').isDisabled())){await click('next');assert(++count<100);assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));if(a==='24'&&b==='35'&&(await page.locator('#formula').innerText())==='20 × 30 = 600'){assert((await page.locator('#visual').innerText()).includes('100 のまとまり'));await page.locator('#visual').screenshot({path:path.join(artifacts,'expanded-20x30-'+width+'.png')});}}
assert((await page.locator('#formula').innerText()).endsWith('= '+expected));if(a==='24'&&b==='5'){
assert.equal(await page.locator('.compare-grid').count(),1);assert((await page.locator('.compare-grid').innerText()).includes('4 × 5'));assert((await page.locator('.compare-grid').innerText()).includes('20 × 5'));await page.screenshot({path:path.join(artifacts,'expanded-24x5-'+width+'.png'),fullPage:true});
}
assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));routes++;
}
await page.locator('#calculation-mode').selectOption('normal');
await make('24','35');await page.evaluate(()=>{window.spokenLines=[];speechSynthesis.speak=u=>window.spokenLines.push(u.text);speechSynthesis.cancel=()=>{}});
if(width<741)await page.locator('#audio-settings summary').click();await click('voice');for(let k=0;k<4;k++)await click('next');assert(await page.evaluate(()=>window.spokenLines.some(s=>s.includes('よこせん')&&s.includes('イコール')&&!s.includes('横線'))));await click('voice');if(width<741)await page.locator('#audio-settings summary').click();
await make('24','35');await click('pencil-mode');await click('next');await page.waitForSelector('[data-pencil-layer]');await click('next');assert(await has('times'));assert.equal(await has('b:0'),0);await click('prev');assert.equal(await has('times'),0);await click('replay');await page.waitForSelector('[data-pencil-layer]');await click('skip');assert.equal(await page.locator('[data-pencil-layer]').count(),0);await click('next');await click('pencil-mode');assert.equal(await page.locator('[data-pencil-layer]').count(),0);await click('next');assert(await has('b:0'));assert.equal(await has('rule1'),0);await click('next');assert(await has('rule1'));
assert(await page.locator('[data-edu-feedback="edu-app-195"]').count()===1);assert.deepEqual(errors,[]);await page.close();console.log(width+' passed');}
console.log(routes+' browser problem/viewport checks passed; evidence '+artifacts);
}finally{await b.close();server.close()}})().catch(e=>{console.error(e);server.close();process.exitCode=1});
