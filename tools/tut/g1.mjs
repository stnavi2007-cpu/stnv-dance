export default {
 ysui:{clip:['#ysW'],async run(c){await c.skip(300);await c.ev(()=>{ysNew=()=>{}});await c.wait(400);
   for(let g=0;g<14;g++){if(await c.ev(()=>MG.k>0))break;const q=await c.ev(()=>{const m=MG,n=m.n;for(let i=0;i<m.path.length;i++){const [r,cc]=m.path[i],dir=(a,b)=>YS_D.findIndex(d=>d[0]===b[0]-a[0]&&d[1]===b[1]-a[1]);const a=i?dir(m.path[i],m.path[i-1]):3,b=i<m.path.length-1?dir(m.path[i],m.path[i+1]):1,k=ysCost(m.g[r*n+cc],a,b);if(k>0)return [r*n+cc,k]}return null});if(!q)break;
    for(let k=0;k<q[1];k++)await c.tap(await c.at(`#ysB button[data-i="${q[0]}"]`),k?0:250,k?0:0)}
   c.hide();await c.wait(2200)}},
 cut:{clip:['#yrC'],async run(c){await c.skip(700);let n=0;for(let t=0;t<60&&n<4;t++){const q=await c.ev(()=>{const r=$('#yrC').getBoundingClientRect(),s=r.width/MG.W;return MG.it.map(o=>({k:o.kaga??o.k??o.good,x:r.left+o.x*s,y:r.top+o.y*s,vy:o.vy,vx:o.vx,cut:o.cut||o.dead}))});const o=q.find(o=>o.k&&!o.cut&&o.y<430&&o.y>200&&o.x>70&&o.x<330);
    if(o){n++;await c.drag([[o.x-70,o.y+35],[o.x,o.y],[o.x+75,o.y-40]],200,100,300)}else await c.wait(100)}await c.wait(500)}},
 kutani:{clip:['#ktMsg','.ktPlate','#ktPal','#ktGo'],async run(c){await c.wait(1500);for(let i=0;i<40;i++){if(!await c.ev(()=>MG.show))break;await c.skip(100)}await c.wait(400);
   const A=await c.ev(()=>MG.ans.slice());let pen=0;for(const col of [...new Set(A)]){if(col!==pen)await c.tap(await c.at('.ktP',col),300,100);pen=col;for(let i=0;i<A.length;i++)if(A[i]===col)await c.tap(await c.at('.ktC',i),200,0)}
   await c.tap(await c.at('#ktGo'),300,800)}},
 N_flick:{clip:['NT:#stage'],async run(c){await c.wait(300);let red=0;for(let i=0;i<14;i++){const a=await c.ev(()=>[NT._g().cur.ans,NT._root().querySelector('.aw g').getAttribute('fill')==='#ef4444']);
   if(i<5&&i>1){await c.ev(()=>NT._g().cur.go());await c.skip(400);await c.p.waitForTimeout(80);continue}
   const d=[[0,-1],[1,0],[0,1],[-1,0]][a[0]],q=await c.at('NT:.aw');await c.drag([[q[0]-d[0]*50,q[1]-d[1]*50],[q[0]+d[0]*60,q[1]+d[1]*60]],300,300,350);if(a[1]&&++red>=2)break}}},
};
