import {createRequire} from 'module';const r=createRequire('/tmp/hs/');let pw;try{pw=r('playwright')}catch{pw=r('playwright-core')}
const b=await pw.chromium.launch();const p=await b.newPage({viewport:{width:358,height:560},deviceScaleFactor:3});await p.goto('file:///tmp/gg2/ggb.html');await p.waitForTimeout(700);
for(const k of['ink','shu']){await p.evaluate(k=>document.body.className=k,k);await p.screenshot({path:`m_${k}.png`})}
await b.close()
