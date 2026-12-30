import {createRequire} from 'module';const r=createRequire('/tmp/hs/');let pw;try{pw=r('playwright')}catch{pw=r('playwright-core')}
const b=await pw.chromium.launch();const p=await b.newPage({viewport:{width:358,height:500},deviceScaleFactor:3});await p.goto('file:///tmp/gg/gg.html');await p.waitForTimeout(700);
for(const k of['ink','shu']){await p.evaluate(k=>document.body.className=k,k);await p.screenshot({path:`l_${k}.png`})}
await p.setViewportSize({width:300,height:800});await p.goto('file:///tmp/gg/nb.html');await p.waitForTimeout(700);await p.screenshot({path:'nb.png'});await b.close()
