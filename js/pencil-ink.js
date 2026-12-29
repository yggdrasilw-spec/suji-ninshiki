/* Shared SVG writing layer. Arithmetic rendering remains the sole source of truth. */
(function(){'use strict';
const NS='http://www.w3.org/2000/svg',motion=matchMedia('(prefers-reduced-motion: reduce)');
const digits={...window.HissanDigitStrokes,'＋':['M54 22V87','M22 54H87'],'+':['M54 22V87','M22 54H87'],'－':['M22 54H87'],'−':['M22 54H87'],'-':['M22 54H87'],'×':['M28 28L81 81','M81 28L28 81'],'＝':['M25 43H84','M25 68H84'],'=':['M25 43H84','M25 68H84'],'✕':['M27 26L82 83','M82 26L27 83'],'.':['M54 81L54 83'],'．':['M54 81L54 83']};
const penMarkup='<g transform="rotate(34)"><path d="M0 0L-6 -15V-58Q-6 -62 -2 -62H2Q6 -62 6 -58V-15Z" fill="#ffcc4b" stroke="#493921" stroke-width="1.4"/><path d="M-5 -15L0 0L5 -15Z" fill="#ffe2b4"/><path d="M-2 -6L0 0L2 -6Z" fill="#1e293b"/><path d="M3 -16V-51" stroke="#dc8123" stroke-width="3"/><path d="M-5 -52H5" stroke="#577283" stroke-width="6"/><path d="M-5 -58H5" stroke="#ee8075" stroke-width="5"/></g>';
const eraseMarkup='<path d="M-15 1V-7L-10-16H16L20-10V-2L15 4H-11Z" fill="#fdf9f0" stroke="#475569" stroke-width="1.3" stroke-linejoin="round"/><path d="M-11 3V-6L-6-14H9L5-6V3Z" fill="#43898c"/><path d="M-8-4H3" stroke="#e0f2ee" stroke-width="1.5" stroke-linecap="round"/><path d="M-13 1H15" stroke="#ae9d8c" stroke-width="1" opacity=".55"/>';
function el(tag,attrs={}){const n=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);return n;}
function setting(key, fallback){try{return localStorage.getItem(key)??fallback}catch{return fallback}}
function save(key,v){try{localStorage.setItem(key,v)}catch{}}
function marks(svg){return [...svg.querySelectorAll(':scope > text, :scope > line, :scope > circle, :scope > path')].filter(n=>{
 if(n.hasAttribute('data-ink-ignore'))return false;
 if(n.localName==='text')return /^[0-9＋+－−×＝=✕.．-]+$/.test(n.textContent.trim());
 if(n.localName==='circle')return n.hasAttribute('data-ink-point');
 if(n.localName==='path')return n.hasAttribute('data-ink-writing');
 return +n.getAttribute('stroke-width')>=1.5 && !n.hasAttribute('stroke-dasharray');
});}
function location(n){const attrs=n.localName==='text'?['x','y','font-size']:n.localName==='line'?['x1','y1','x2','y2']:n.localName==='path'?['d']:['cx','cy','r'];return n.localName+':'+attrs.map(k=>n.getAttribute(k)).join(':');}
function key(n){return location(n)+':'+(n.localName==='text'?n.textContent.trim():'');}
function snapshot(svg){return marks(svg).map(n=>({key:key(n),loc:location(n),node:n.cloneNode(true),kind:n.localName}));}
function make({button,soundButton,storageKey,quiet=()=>false}){
 let session=null, enabled=setting(storageKey,'on')!=='off',sound=setting(storageKey+'-sound','on')!=='off';
 let ctx,loading,loadingDone=false,buffers={},sources=new Set();
 function sync(){button.textContent=motion.matches?'すぐ表示（動き軽減）':enabled?'✏ えんぴつ ON':'✏ えんぴつ OFF';button.setAttribute('aria-pressed',String(enabled&&!motion.matches));button.disabled=motion.matches;
 if(soundButton){soundButton.textContent='筆記の効果音 '+(sound?'ON':'OFF');soundButton.setAttribute('aria-pressed',String(sound));}}
 function stopSound(){for(const src of sources){try{src.stop()}catch{}}sources.clear()}
 function unlock(e){if(!e.isTrusted||!sound||!enabled||motion.matches)return;try{ctx??=new (window.AudioContext||window.webkitAudioContext)();if(ctx.state==='suspended')ctx.resume().catch(()=>{});loading??=Promise.all(Object.entries(window.HissanRecordingClips||{}).map(async ([k,b])=>{try{buffers[k]=await ctx.decodeAudioData(Uint8Array.from(atob(b),c=>c.charCodeAt(0)).buffer)}catch{}})).finally(()=>{loadingDone=true});}catch{}}
 for(const e of ['pointerdown','keydown','click'])document.addEventListener(e,unlock,true);
 function play(kind,ms){if(!sound||!enabled||motion.matches||document.hidden||ctx?.state!=='running')return;const b=buffers[kind==='write'&&ms>=270?'writeLong':kind];if(!b)return;try{const src=ctx.createBufferSource(),g=ctx.createGain();src.buffer=b;g.gain.value=(quiet()?.025:.085)*(kind==='point'?.6:1);if(kind!=='point')src.playbackRate.value=b.duration/(ms/1000);src.connect(g).connect(ctx.destination);sources.add(src);src.onended=()=>{sources.delete(src);src.disconnect();g.disconnect()};src.start();if(kind!=='point')src.stop(ctx.currentTime+ms/1000)}catch{}}
 function finish(notify=true,complete=false){const a=session;session=null;stopSound();if(!a)return;cancelAnimationFrame(a.raf);a.layer.remove();a.hidden.forEach(([n,v])=>{n.style.visibility=v});if(complete)a.narration?.finish?.();else a.narration?.cancel?.();if(notify)a.done?.();}
 button.addEventListener('click',()=>{enabled=!enabled;save(storageKey,enabled?'on':'off');sync();if(!enabled)finish(true)});
 soundButton?.addEventListener('click',()=>{sound=!sound;save(storageKey+'-sound',sound?'on':'off');sync();if(!sound)stopSound()});
 motion.addEventListener('change',()=>{sync();if(motion.matches)finish(true)});document.addEventListener('visibilitychange',()=>{if(document.hidden)finish(true)});sync();
 function animate(svg, before=[], {done,refs=[],autoRefs=true,narration=null}={}){
   finish(false);
   if(!enabled||motion.matches||document.hidden){narration?.cancel?.();done?.();return false}
   const oldKeys=new Set(before.map(x=>x.key)); const current=marks(svg);const changed=current.filter(n=>!oldKeys.has(key(n)));const removedTemporary=before.filter(item=>item.node.hasAttribute('data-ink-temporary')&&!current.some(n=>location(n)===item.loc));if(!changed.length&&!removedTemporary.length&&!refs.length){narration?.finish?.();done?.();return false}
   const layer=el('g',{'data-pencil-layer':'true','aria-hidden':'true','pointer-events':'none'});svg.append(layer);const actions=[],hidden=[];session={layer,hidden,done,raf:0,narration};const me=session;
   function hide(n){hidden.push([n,n.style.visibility]);n.style.visibility='hidden';n.classList.remove('pop-in')}
   function stroke(d,color,w,transform,duration=240){const p=el('path',{d,stroke:color,fill:'none','stroke-width':w,'stroke-linecap':'round','stroke-linejoin':'round',transform});layer.append(p);let l=p.getTotalLength();p.style.strokeDasharray=String(l);p.style.strokeDashoffset=String(l);const m=p.transform.baseVal.consolidate()?.matrix;function pos(f){let q=p.getPointAtLength(l*f);return m?new DOMPoint(q.x,q.y).matrixTransform(m):q}const q=pos(0);actions.push({kind:'write',p,l,pos,duration,x:q.x,y:q.y});}
   function markCenter(n){const b=n.getBBox();return{x:b.x+b.width/2,y:b.y+b.height/2}}
   const refNodes=refs.length?refs:autoRefs?current.filter(n=>n.localName==='text'&&!changed.includes(n)&&Number(n.getAttribute('font-size'))>=26&&changed.some(c=>c.localName==='text'&&Math.abs(+c.getAttribute('x')- +n.getAttribute('x'))<20)).slice(0,3):[];
   for(const [refIndex,n] of refNodes.entries()){if(!n||changed.includes(n))continue;const q=markCenter(n);actions.push({kind:'ref',duration:115,refIndex,node:n,...q});}
   const nowLoc=new Map(current.map(n=>[location(n),n]));
   // Only actual replacements erase; crossed-out borrowers are still on the board and receive a written slash instead.
   const erased=new Set();for(const item of before){const n=nowLoc.get(item.loc);if(item.kind!=='text'||(n?item.key===key(n)||!changed.includes(n):!item.node.hasAttribute('data-ink-temporary')))continue;const clone=item.node;clone.style.visibility='visible';clone.removeAttribute('id');layer.append(clone);const b=clone.getBBox();actions.push({kind:'erase',duration:260,x:b.x+b.width*.1,y:b.y+b.height*.55,clone,dx:b.width*.8});if(n)erased.add(n)}
   // Put the arithmetic operands on paper first, followed by symbol/rule, except for a borrow slash which precedes replacement.
   const ordered=changed.slice().sort((a,b)=>{const aa=a.localName==='line'&&a.getAttribute('y1')!==a.getAttribute('y2')?-1:a.localName==='line'?2:a.localName==='text'&&/[＋+－−×＝=-]/.test(a.textContent)?1:0;const bb=b.localName==='line'&&b.getAttribute('y1')!==b.getAttribute('y2')?-1:b.localName==='line'?2:b.localName==='text'&&/[＋+－−×＝=-]/.test(b.textContent)?1:0;return aa-bb});
   for(const n of ordered){hide(n);const color=n.localName==='text'?(n.getAttribute('fill')||'#193750'):(n.getAttribute('stroke')||n.getAttribute('fill')||'#193750');
     if(n.localName==='text'){const b=n.getBBox(),chars=[...n.textContent.trim()],fs=Number(n.getAttribute('font-size'))||34,scale=fs*.92/109; const dx=b.width/chars.length;chars.forEach((c,i)=>{const cx=b.x+dx*(i+.5),cy=b.y+b.height*.5;for(const d of digits[c]||[])stroke(d,color,8,`translate(${cx-54.5*scale} ${cy-54.5*scale}) scale(${scale})`,digits[c].length===1?270:170)})}
     else if(n.localName==='line'){let d=`M${n.getAttribute('x1')} ${n.getAttribute('y1')}L${n.getAttribute('x2')} ${n.getAttribute('y2')}`;stroke(d,color,n.getAttribute('stroke-width')||2,'',230)}
     else if(n.localName==='path')stroke(n.getAttribute('d'),color,n.getAttribute('stroke-width')||2,'',250);
     else {const q=markCenter(n);actions.push({kind:'dot',duration:100,node:n,...q})}
   }
   if(!actions.length){finish(true,true);return false;}
   const pen=el('g',{'data-pencil-tip':'true'});pen.innerHTML=penMarkup;const eraser=el('g',{'data-pencil-eraser':'true'});eraser.innerHTML=eraseMarkup;const ring=el('circle',{r:7,fill:'none',stroke:'#b45309','stroke-width':1.5});layer.append(ring,pen,eraser);pen.style.visibility='hidden';eraser.style.visibility='hidden';ring.style.visibility='hidden';
   let i=0,old={x:actions[0].x,y:actions[0].y-8},start=performance.now(),contact=0,wrote=false,ready=!narration?.start;
   if(!ready)Promise.resolve().then(()=>narration.start()).catch(()=>{}).finally(()=>{if(session===me){ready=true;start=performance.now();}});
   function tick(now){if(session!==me)return;if(!ready){me.raf=requestAnimationFrame(tick);return;}const a=actions[i];const travel=Math.min(180,55+Math.hypot(a.x-old.x,a.y-old.y)*.65);let t=Math.min(1,(now-start)/travel);if(t>=1&&!contact&&a.kind==='write'&&sound&&ctx&&(!loadingDone||ctx.state!=='running')){a.waitAt??=now;if(now-a.waitAt<250)t=.99}if(t>=1&&!contact){contact=now;
       if(a.kind==='ref'&&narration?.ref){a.waiting=true;Promise.resolve().then(()=>narration.ref(a.refIndex,a.node)).catch(()=>{}).finally(()=>{a.waiting=false;});}
       if((a.kind==='write'||a.kind==='dot')&&!wrote){
         wrote=true;try{const gate=narration?.write?.();if(gate&&typeof gate.then==='function'){
           a.waiting=true;Promise.resolve(gate).catch(()=>{}).finally(()=>{if(session===me){a.waiting=false;contact=performance.now();}});
         }}catch{}
       }
     }
     if(contact&&!a.waiting&&!a.soundStarted){
       a.soundStarted=true;
       if(a.kind==='write'){play('point',80);play('write',a.duration)}else if(a.kind==='erase')play('erase',a.duration);else if(a.kind==='dot')play('point',a.duration);
     }
     let x=old.x+(a.x-old.x)*t,y=old.y+(a.y-old.y)*t;let f=contact&&!a.waiting?Math.min(1,(now-contact)/a.duration):0;
     if(contact&&a.kind==='write'){a.p.style.strokeDashoffset=String(a.l*(1-f));({x,y}=a.pos(f))}
     if(contact&&a.kind==='erase'){x=a.x+a.dx*(.5-.5*Math.cos(f*Math.PI*4));a.clone.style.opacity=String(1-f)}
     if(contact&&a.kind==='dot'&&!a.waiting)a.node.style.visibility='visible';
     ring.style.visibility=contact&&a.kind==='ref'?'visible':'hidden';ring.setAttribute('data-pencil-reference',contact&&a.kind==='ref'?(a.node?.getAttribute('data-ink-ref')||String(a.refIndex)):'');ring.setAttribute('cx',x);ring.setAttribute('cy',y);ring.setAttribute('r',6+f*4);ring.style.opacity=String(1-f);
     pen.style.visibility=a.kind==='erase'?'hidden':'visible';eraser.style.visibility=a.kind==='erase'?'visible':'hidden';pen.setAttribute('transform',`translate(${x} ${y}) scale(.65)`);eraser.setAttribute('transform',`translate(${x} ${y}) scale(.65)`);
     if(f>=1){old={x,y};start=now;contact=0;if(++i===actions.length){finish(true,true);return}}
     me.raf=requestAnimationFrame(tick);
   }me.raf=requestAnimationFrame(tick);return true;
 }
 return {snapshot,animate,finish,enabled:()=>enabled&&!motion.matches,busy:()=>!!session};
}
// Speech cue: explicit operand groups, never a guessed screen position.
let activeCue=null;
function cancelNarration(){activeCue?.cancel();activeCue=null;}
function equationNarration({html,groups,convert,enabled=true,rate=.95,pitch=1.05}){
  if(!enabled||!window.speechSynthesis||!window.SpeechSynthesisUtterance)return null;
  const plain=String(html).replace(/<br\s*\/?>/gi,'。').replace(/<[^>]+>/g,'');
  const m=plain.match(/\d+(?:\s*[＋+－−×÷-]\s*\d+)+\s*[＝=]\s*\d+/)||plain.match(/\d+(?:\s*[＋+－−×÷-]\s*\d+)+/);
  if(!m)return null;
  const ns=[...m[0].matchAll(/\d+/g)];
  const hasResult=/[＝=]/.test(m[0]);
    if(ns.length!==groups.length+(hasResult?1:0))return null;
  const refs=[],segments=[];let waiting='';
  for(let i=0;i<groups.length;i++){
    const part=m[0].slice(ns[i].index,ns[i+1]?.index??m[0].length);
    const nodes=(Array.isArray(groups[i])?groups[i]:[groups[i]]).filter(Boolean);
    if(!nodes.length){waiting+=part;continue;}
    nodes.forEach((n,j)=>{refs.push(n);segments.push(j===0?waiting+part:'');});
    waiting='';
  }
  if(!refs.length)return null;
  const resultLead=waiting,result=hasResult?m[0].slice(ns.at(-1).index):'';
  const prefix=plain.slice(0,m.index),suffix=plain.slice(m.index+m[0].length);
  cancelNarration();let cancelled=false,pending=null,resultTask=null;
  function say(raw){
    const text=convert(raw);
    if(cancelled||!text)return Promise.resolve();
    let signalStart;const started=new Promise(resolve=>{signalStart=resolve;});
    const ended=new Promise(resolve=>{
      let settled=false;const complete=()=>{if(settled)return;settled=true;clearTimeout(timer);clearTimeout(startTimer);signalStart();if(pending===complete)pending=null;resolve();};
      // onstart is preferred; some Japanese voices omit it. Release the
      // writing gate after a bounded delay, never freeze the worksheet.
      const startTimer=setTimeout(signalStart,850);
      const limit=Math.max(2500,Math.min(11000,text.length*240+1000));
      const timer=setTimeout(()=>{try{speechSynthesis.cancel();}catch{}complete();},limit);pending=complete;
      try{const utter=new SpeechSynthesisUtterance(text);utter.lang='ja-JP';utter.rate=rate;utter.pitch=pitch;utter.onstart=signalStart;utter.onend=complete;utter.onerror=complete;speechSynthesis.speak(utter);}catch{complete();}
    });
    ended.started=started;return ended;
  }
  function beginResult(){
    if(!resultTask){let signalStart;const started=new Promise(resolve=>{signalStart=resolve;});
      resultTask=say(resultLead).then(()=>{const t=say(result);(t.started||Promise.resolve()).then(signalStart);return t;});resultTask.started=started;}
    return resultTask;
  }
  const cue={refs,start:()=>say(prefix),ref:i=>say(segments[i]),write:()=>beginResult().started,finish:()=>{if(cancelled)return;beginResult().then(()=>{if(!cancelled)return say(suffix);}).finally(()=>{if(activeCue===cue)activeCue=null;});},cancel:()=>{if(cancelled)return;cancelled=true;try{speechSynthesis.cancel();}catch{}pending?.();if(activeCue===cue)activeCue=null;}};
  activeCue=cue;return cue;
}
window.HissanPencil={create:make,snapshot,equationNarration,cancelNarration};
})();
