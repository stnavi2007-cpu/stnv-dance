export default {
 ysui:{clip:['#ysW'],async run(c){await c.skip(1500);await c.ev(()=>{ysNew=()=>{}});await c.snap();c.hold(900);c.spd=.35;
   for(let g=0;g<14;g++){if(await c.ev(()=>MG.k>0))break;const q=await c.ev(()=>{const m=MG,n=m.n;for(let i=0;i<m.path.length;i++){const [r,cc]=m.path[i],dir=(a,b)=>YS_D.findIndex(d=>d[0]===b[0]-a[0]&&d[1]===b[1]-a[1]);const a=i?dir(m.path[i],m.path[i-1]):3,b=i<m.path.length-1?dir(m.path[i],m.path[i+1]):1,k=ysCost(m.g[r*n+cc],a,b);if(k>0)return [r*n+cc,k]}return null});if(!q)break;
    const last=await c.ev(i=>{let left=0;const m=MG,n=m.n;for(let x=0;x<m.path.length;x++){const [r,cc]=m.path[x],dir=(a,b)=>YS_D.findIndex(d=>d[0]===b[0]-a[0]&&d[1]===b[1]-a[1]);left+=Math.max(0,ysCost(m.g[r*n+cc],x?dir(m.path[x],m.path[x-1]):3,x<m.path.length-1?dir(m.path[x],m.path[x+1]):1))}return left===1},0);
    await c.slowTap(await c.at(`#ysB button[data-i="${q[0]}"]`),g&&q[0]===c.li?200:700,1000,500);c.li=q[0]}
   c.hide();c.spd=.8;await c.wait(2600);c.hold(900)}},
 cut:{clip:['#yrC'],async run(c){await c.ev(()=>{MG.sched=[]});await c.skip(700);
   const pos=()=>c.ev(()=>{const e=$('#yrC').getBoundingClientRect(),s=e.width/MG.W,o=MG.it[0];return [e.left+o.x*s,e.top+o.y*s,s]});
   const up=(kg,n,x)=>c.ev(([kg,n,x])=>{const L=(kg?KAGA:NOTKAGA),v=L.find(x=>x[0].startsWith(n));MG.it.push({b:sbNow(),n:v[0],f:VEGF[v[0]],kaga:kg,x0:x,x,y:MG.H+40,vx:0,vy:-Math.sqrt(2*.00042*(MG.H+40-190)),g:.00042,r:34,a:0,va:0})},[kg,n,x]);
   const top=async()=>{c.spd=.5;for(let i=0;i<60;i++){await c.wait(100);if(await c.ev(()=>MG.it.length&&MG.it[0].vy>-.02))break}};
   const badge=async ok=>{const q=await pos();c.marks=[{x:q[0]+44*q[2],y:q[1]-40*q[2],r:20*q[2],ok}];await c.snap()};
   await c.snap();c.hold(300);
   for(const [kg,n,x] of [[true,'加賀れんこん',130],[false,'青首',190],[true,'打木',150]]){await up(kg,n,x);await top();await badge(kg);c.hold(kg?700:1700);
    if(kg){const q=await pos(),a=[q[0]-85,q[1]+42],b=[q[0]+95,q[1]-46];await c.ghost(a,b,9,{pre:700,h:300,end:150});c.marks=[];await c.p.mouse.move(...a);await c.p.mouse.down();for(let k=1;k<=6;k++){await c.p.mouse.move(a[0]+(b[0]-a[0])*k/6,a[1]+(b[1]-a[1])*k/6);await c.skip2(4)}await c.p.mouse.up();c.spd=.3;await c.wait(1500);c.hide();c.spd=.9;await c.wait(700)}
    else{c.marks=[];c.spd=.9;await c.wait(1100)}await c.ev(()=>{MG.it=[]})}
   c.hold(300)}},
 kutani:{clip:['#ktMsg','.ktPlate','#ktPal','#ktGo'],async run(c){await c.wait(1500);for(let i=0;i<40;i++){if(!await c.ev(()=>MG.show))break;await c.skip(100)}await c.wait(400);
   const A=await c.ev(()=>MG.ans.slice());let pen=0;for(const col of [...new Set(A)]){if(col!==pen)await c.tap(await c.at('.ktP',col),300,100);pen=col;for(let i=0;i<A.length;i++)if(A[i]===col)await c.tap(await c.at('.ktC',i),200,0)}
   await c.tap(await c.at('#ktGo'),300,800)}},
 N_flick:{clip:['NT:#stage'],async run(c){await c.skip(500);let n=0,red=0;for(let i=0;i<20&&red<2;i++){const a=await c.ev(()=>[NT._g().cur.ans,NT._root().querySelector('.aw g').getAttribute('fill')==='#ef4444']);if((!a[1]&&n>=2)||(a[1]&&n<2)){await c.ev(()=>NT._g().cur.go());await c.skip(500);await c.p.waitForTimeout(60);continue}n++;if(a[1])red++;
   await c.snap();c.hold(700);const d=[[0,-1],[1,0],[0,1],[-1,0]][a[0]],q=await c.at('NT:.aw');await c.ghost([q[0]-d[0]*75,q[1]-d[1]*75],[q[0]+d[0]*85,q[1]+d[1]*85]);c.hide();await c.ev(()=>NT._g().cur.go());await c.skip(500);await c.p.waitForTimeout(60)}}},
};
