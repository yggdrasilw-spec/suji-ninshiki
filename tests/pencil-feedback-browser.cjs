const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const fs=require('node:fs'), path=require('node:path'), assert=require('node:assert/strict'),http=require('node:http');
const root=path.resolve(__dirname,'..'), ids=[['tashizan_hissan.html','28'],['hikizan_hissan.html','29'],['kakezan_hissan_setsumei.html','195']];
const modulePath=process.env.FEEDBACK_MODULE;
if(!modulePath) throw Error('FEEDBACK_MODULE must specify an unmodified deployed copy of feedback.mjs');
const endpoint='https://yggdrasilw-spec.github.io/sonohoka/edu-feedback/v1/';
const server=http.createServer((req,res)=>{const p=path.join(root,new URL(req.url,'http://localhost').pathname);fs.readFile(p,(e,data)=>{if(e)return res.writeHead(404).end();res.setHeader('Content-Type',p.endsWith('.html')?'text/html; charset=utf-8':'text/javascript; charset=utf-8');res.end(data)})});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port+'/';const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--no-first-run']});try{
 for(const [file,id] of ids)for(const width of [1366,390]){const page=await browser.newPage({viewport:{width,height:768},hasTouch:width<400});
 await page.route(endpoint+'feedback.mjs*',r=>r.fulfill({path:modulePath,contentType:'text/javascript',headers:{'Access-Control-Allow-Origin':'*'}}));
 await page.route(endpoint+'transport.mjs*',r=>r.abort()); // no Firebase write, no history access
 await page.goto(base+file,{waitUntil:'domcontentloaded'});assert.equal(await page.locator('[data-edu-feedback="edu-app-'+id+'"]').count(),1);
 const trigger=page.getByRole('button',{name:'先生向け ご意見'});await trigger.click({timeout:10000});assert(await page.locator('html[data-edu-feedback-active]').count());assert(await page.locator('dialog[open]').isVisible());
 await page.getByRole('button',{name:'閉じる',exact:true}).click();await page.waitForFunction(()=>!document.documentElement.hasAttribute('data-edu-feedback-active'));console.log(file,width,id,'feedback dialog opens and closes');await page.close();}
 }finally{await browser.close();server.close()}})().catch(e=>{console.error(e);server.close();process.exitCode=1});
