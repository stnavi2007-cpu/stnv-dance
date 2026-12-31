import fs from 'fs';import {createRequire} from 'module';const r=createRequire('/tmp/hs/');let pw;try{pw=r('playwright')}catch{pw=r('playwright-core')}
export const DPR=2;
export async function browser(){return pw.chromium.launch()}
export async function rec(b,key,spec){const p=await(await b.newContext({viewport:{width:402,height:760},deviceScaleFactor:DPR})).newPage();p.on('pageerror',e=>console.log('ERR',key,e.message));await p.route(/hmq-server|kanazawa-marutto/,q=>q.abort());
 await p.clock.install({time:new Date('2026-12-31T10:00:00+09:00')});await p.goto('http://127.0.0.1:9751/hyakumangoku_test_b6eada0d.html');
 const run=async(ms,step=50)=>{for(let t=0;t<ms;t+=step){await p.clock.runFor(step)}};for(let i=0;i<10;i++){await run(300,100);await p.waitForTimeout(120)}
 await p.evaluate(()=>{document.getElementById('op-stage')?.remove();S.name='見本';S.age=20;S.kouka='米丸';S.lock=SEASON_ID;S.trialDay=S.start=today();S.nwTg=1;S.ykNw=1;S.rlv=3;dayRec().kwP=1;dayRec().sbPop=1;save();home();document.querySelector('#ipop')?.remove();document.body.classList.remove('ipon');const st=document.createElement('style');st.textContent='.toast,#toast,#tstTag,.tstB,.tag.test{display:none!important}';st.textContent+='body::after{display:none!important}';document.head.appendChild(st)});
 await p.evaluate(({key,lv})=>{window.__seed=7;const R=()=>{let a=window.__seed=window.__seed+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};Math.random=R;
  if(key.startsWith('F_')){TST_LV=lv||1;tstFushin(key.slice(2))}else if(key.startsWith('N_'))NT.play(key.slice(2),'prac');else tstMini(key)},{key,lv:spec.lv});
 for(let i=0;i<4;i++){await run(200,100);await p.waitForTimeout(150)}
 await p.evaluate(()=>[...document.querySelectorAll('#ipop .ipok,button')].find(b=>b.offsetParent&&/^(はじめる|始める|スタート)$/.test(b.textContent.trim()))?.click());
 for(let i=0;i<60;i++){await run(100,50);await p.waitForTimeout(40);if(i>3&&await p.evaluate(k=>k.startsWith('N_')?!!(typeof NT!=='undefined'&&NT.busy&&NT.busy()):!document.querySelector('.mgGo')&&!MG_HOLD,key).catch(()=>false))break}
 await p.waitForTimeout(300);
 const F=[];let fx=300,fy=600,vis=0,dn=0;fs.mkdirSync(`fr/${key}`,{recursive:true});for(const f of fs.readdirSync(`fr/${key}`))fs.unlinkSync(`fr/${key}/${f}`);
 const C={p,F,key,
  async snap(ms=100,o={}){const n=String(F.length).padStart(3,'0');await p.screenshot({path:`fr/${key}/${n}.png`});F.push({n,x:fx,y:fy,v:vis,d:dn,ms,...o})},
  async wait(ms,o={}){for(let t=0;t<ms;t+=100){await p.clock.runFor(100);await C.snap(100,o)}},
  async skip(ms){await run(ms)},
  async at(sel,i=0,ox=.5,oy=.5){return p.evaluate(([s,i,ox,oy])=>{const R=s.startsWith('NT:')?NT._root():document,e=R.querySelectorAll(s.replace('NT:',''))[i],q=e.getBoundingClientRect();return [q.left+q.width*ox,q.top+q.height*oy]},[sel,i,ox,oy])},
  async move(q,ms=300){const [x,y]=q,x0=vis?fx:x+60,y0=vis?fy:y+90;vis=1;const n=Math.max(1,Math.round(ms/100));for(let k=1;k<=n;k++){const u=k/n,e=u<.5?2*u*u:1-(2-2*u)**2/2;fx=x0+(x-x0)*e;fy=y0+(y-y0)*e;if(dn)await p.mouse.move(fx,fy);await p.clock.runFor(100);await C.snap(100)}},
  async tap(q,ms=300,after=200){await C.move(q,ms);dn=1;await p.mouse.move(fx,fy);await p.mouse.down();await C.snap(80);await p.mouse.up();await p.clock.runFor(60);await p.waitForTimeout(30);await C.snap(80);dn=0;await C.wait(after)},
  async drag(pts,ms=600,pre=250,after=200){await C.move(pts[0],pre);dn=1;await p.mouse.move(fx,fy);await p.mouse.down();await C.snap(80);const L=[];let tot=0;for(let i=1;i<pts.length;i++){const d=Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]);L.push(d);tot+=d}for(let i=1;i<pts.length;i++){const n=Math.max(1,Math.round(ms*L[i-1]/tot/100));const a=pts[i-1],b=pts[i];for(let k=1;k<=n;k++){for(let s=1;s<=3;s++){const u=(k-1+s/3)/n;fx=a[0]+(b[0]-a[0])*u;fy=a[1]+(b[1]-a[1])*u;await p.mouse.move(fx,fy);await p.clock.runFor(33)}await C.snap(100)}}await p.mouse.up();await p.clock.runFor(60);dn=0;await C.snap(80);await C.wait(after)},
  hide(){vis=0},ev(f,a){return p.evaluate(f,a)}};
 const clip=await spec.run(C);await p.waitForTimeout(50);
 const box=await p.evaluate(s=>{let l=1e9,t=1e9,r=0,b=0;for(const q0 of s){const R=q0.startsWith('NT:')?NT._root():document,e=R.querySelector(q0.replace('NT:',''));if(!e)continue;const q=e.getBoundingClientRect();l=Math.min(l,q.left);t=Math.min(t,q.top);r=Math.max(r,q.right);b=Math.max(b,q.bottom)}return [l,t,r,b]},spec.clip);
 fs.writeFileSync(`fr/${key}/meta.json`,JSON.stringify({box,pad:spec.pad||0,F,trim:spec.trim}));console.log(key,F.length,'枚',(F.reduce((a,f)=>a+f.ms,0)/1000).toFixed(1)+'秒',box.map(Math.round));await p.context().close()}
