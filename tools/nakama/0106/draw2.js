async function ybDraw2(){const c=document.createElement("canvas");c.width=1080;c.height=1920;const x=c.getContext("2d"),D="hyakumangoku_img/";
  const GO="'Hiragino Sans','Hiragino Kaku Gothic ProN','Noto Sans CJK JP','Noto Sans JP',sans-serif",MIN="'Hiragino Mincho ProN','Yu Mincho','Noto Serif CJK JP',serif";
  const img=u=>new Promise(r=>{const im=new Image();im.onload=()=>r(im);im.onerror=()=>r(null);im.src=D+u});
  const [bg,logo,ume,dar,hs,ub,...P]=await Promise.all(["title_bg.jpg","logo_full.webp?v=1114b","yk/yk_k_ume.webp","yk/yk_y3.webp","yk/yk_hKl.webp","home/umebachi_gold.webp","koma/k_f_wakashu_r2.webp","koma/k_m_wakashu_r1.webp","koma/k_f_warabe_r1.webp","koma/k_m_toshiyori_r2.webp","koma/k_f_inkyo_r1.webp"].map(img));
  const gold=(a,b)=>{const g=x.createLinearGradient(0,a,0,b);g.addColorStop(0,"#fff1c2");g.addColorStop(.5,"#e9c260");g.addColorStop(1,"#a8741f");return g};
  const rr=(X,Y,W,H,R)=>{x.beginPath();x.moveTo(X+R,Y);x.arcTo(X+W,Y,X+W,Y+H,R);x.arcTo(X+W,Y+H,X,Y+H,R);x.arcTo(X,Y+H,X,Y,R);x.arcTo(X,Y,X+W,Y,R);x.closePath()};
  const fit=(t,w,fs,max,f)=>{do{x.font=`${w} ${fs}px ${f}`}while(x.measureText(t).width>max&&(fs-=2)>24);return fs};
  let sd=71;const rnd=()=>(sd=(sd*16807)%2147483647)/2147483647;x.textAlign="center";
  // 雪の夜の金沢城
  x.fillStyle="#0c1630";x.fillRect(0,0,1080,1920);if(bg)x.drawImage(bg,0,0,1080,1920);
  x.globalCompositeOperation="multiply";x.fillStyle="#3b5796";x.fillRect(0,0,1080,1920);x.globalCompositeOperation="saturation";x.fillStyle="rgba(60,90,160,.55)";x.fillRect(0,0,1080,1920);x.globalCompositeOperation="source-over";
  {const g=x.createLinearGradient(0,0,0,620);g.addColorStop(0,"rgba(8,14,38,.92)");g.addColorStop(1,"rgba(8,14,38,0)");x.fillStyle=g;x.fillRect(0,0,1080,620)}
  // 積もった雪
  const snow=(y,a,top,bot)=>{const g=x.createLinearGradient(0,y-60,0,y+360);g.addColorStop(0,top);g.addColorStop(1,bot);x.fillStyle=g;x.beginPath();x.moveTo(0,1920);x.lineTo(0,y);for(let i=0;i<=1080;i+=20)x.lineTo(i,y+Math.sin(i/170+a)*22+Math.sin(i/71+a*2)*8);x.lineTo(1080,1920);x.closePath();x.fill()};
  snow(1210,1,"#a9bde6","#5a76b4");
  snow(1352,3,"#dfe8fb","#3c5591");
  // 大提灯
  const lan=(X,Y,W,H,big)=>{const gl=x.createRadialGradient(X,Y+H/2,W*.1,X,Y+H/2,W*1.25);gl.addColorStop(0,"rgba(255,190,90,.75)");gl.addColorStop(.45,"rgba(255,150,50,.28)");gl.addColorStop(1,"rgba(255,140,40,0)");x.fillStyle=gl;x.fillRect(X-W*1.4,Y-H*.6,W*2.8,H*2.2);
    const bw=W*.5,bh=H*.085;x.strokeStyle="#1b120b";x.lineWidth=big?9:5;x.beginPath();x.moveTo(X,Y-(big?400:200));x.lineTo(X,Y);x.stroke();
    const P0=()=>{x.beginPath();x.moveTo(X-bw/2,Y);x.bezierCurveTo(X-W*.62,Y+H*.12,X-W*.62,Y+H*.88,X-bw/2,Y+H);x.lineTo(X+bw/2,Y+H);x.bezierCurveTo(X+W*.62,Y+H*.88,X+W*.62,Y+H*.12,X+bw/2,Y);x.closePath()};
    P0();const g=x.createRadialGradient(X,Y+H*.52,W*.05,X,Y+H*.5,W*.62);g.addColorStop(0,"#fffbe2");g.addColorStop(.5,"#ffe6a6");g.addColorStop(.85,"#f4ae54");g.addColorStop(1,"#b9601f");x.fillStyle=g;x.fill();
    x.save();P0();x.clip();const n=big?19:13;for(let i=1;i<n;i++){const y=Y+H*i/n,s=(.5-i/n)*H*.05;x.strokeStyle="rgba(140,70,20,.34)";x.lineWidth=big?3:2;x.beginPath();x.moveTo(X-W*.6,y);x.quadraticCurveTo(X,y-s*2,X+W*.6,y);x.stroke();x.strokeStyle="rgba(255,255,240,.3)";x.lineWidth=big?2:1;x.beginPath();x.moveTo(X-W*.6,y+4);x.quadraticCurveTo(X,y+4-s*2,X+W*.6,y+4);x.stroke()}x.restore();
    for(const y of[Y-bh*.55,Y+H-bh*.45]){rr(X-bw/2-10,y,bw+20,bh,8);const k=x.createLinearGradient(X-bw/2,0,X+bw/2,0);k.addColorStop(0,"#120c08");k.addColorStop(.35,"#4a3626");k.addColorStop(.6,"#23170f");k.addColorStop(1,"#0c0806");x.fillStyle=k;x.fill();x.strokeStyle="#c9993f";x.lineWidth=big?4:2;x.stroke()}
    // 提灯の上の雪
    x.fillStyle="#f4f8ff";x.beginPath();x.ellipse(X,Y-bh*.55,bw*.53,big?15:8,0,Math.PI,0);x.fill()};
  const kn=isMuni()?S.muni:S.kouka;
  for(const X of[112,968]){lan(X,330,168,330);const L=[...kn].slice(0,6),fs=Math.min(74,236/L.length);x.fillStyle="#2a1508";x.font=`900 ${fs}px ${MIN}`;L.forEach((h,i)=>x.fillText(h==="ー"?"｜":h,X,495+(i-(L.length-1)/2)*fs*1.06+fs*.36))}
  lan(540,214,600,528,1);
  x.fillStyle="#3a1c0a";fit("いっしょに遊びませんか？",800,46,500,MIN);x.fillText("いっしょに遊びませんか？",540,338);
  x.save();x.shadowColor="rgba(255,240,200,.9)";x.shadowBlur=14;x.fillStyle="#a3160f";x.font=`900 176px ${MIN}`;x.fillText("仲間",540,506);x.font=`900 112px ${MIN}`;x.fillText("募集中！",556,624);x.restore();
  {const w=isMuni()?S.muni:S.kouka+"校下",n=S.name||"名無し";x.fillStyle="#3a1c0a";fit(w+"　"+n,800,42,470,MIN);x.fillText(w+"　"+n,540,690)}
  // リンクの枠
  {const g=x.createLinearGradient(0,775,0,1075);g.addColorStop(0,"rgba(8,14,36,0)");g.addColorStop(.25,"rgba(8,14,36,.66)");g.addColorStop(.8,"rgba(8,14,36,.66)");g.addColorStop(1,"rgba(8,14,36,0)");x.fillStyle=g;x.fillRect(0,775,1080,300)}
  stSlot(x,rr,gold,GO,"タップして参加");
  // 仲間・雪だるま・梅
  if(ume)x.drawImage(ume,-50,1090,350,350*ume.height/ume.width);
  P.forEach((im,i)=>{if(!im)return;const h=[318,330,258,338,304][i],w=h*im.width/im.height,X=[290,430,556,690,832][i];x.fillStyle="rgba(30,50,100,.38)";x.beginPath();x.ellipse(X+10,1456,w*.42,15,0,0,7);x.fill();x.drawImage(im,X-w/2,1466-h,w,h)});
  if(dar){x.fillStyle="rgba(30,50,100,.35)";x.beginPath();x.ellipse(974,1470,80,14,0,0,7);x.fill();x.drawImage(dar,890,1478-206,206*dar.width/dar.height,206)}
  // 灯りの照り返し
  {const g=x.createRadialGradient(540,1400,40,540,1400,560);g.addColorStop(0,"rgba(255,190,100,.24)");g.addColorStop(1,"rgba(255,190,100,0)");x.fillStyle=g;x.fillRect(0,1000,1080,700)}
  // 下のことば
  {const g=x.createLinearGradient(0,1480,0,1920);g.addColorStop(0,"rgba(10,18,46,0)");g.addColorStop(.16,"rgba(10,18,46,.82)");g.addColorStop(1,"rgba(8,13,34,.97)");x.fillStyle=g;x.fillRect(0,1480,1080,440)}
  // 雪
  for(let i=0;i<230;i++){const X=rnd()*1080,Y=rnd()*1540,r=1.4+rnd()*rnd()*8;if(Y>800&&Y<1060&&X>180&&X<900)continue;if(Y>280&&Y<730&&X>270&&X<810&&r>4)continue;x.fillStyle=`rgba(255,255,255,${.35+rnd()*.5})`;x.beginPath();x.arc(X,Y,r,0,7);x.fill()}
  x.save();x.shadowColor="rgba(0,0,0,.8)";x.shadowBlur=12;x.fillStyle="#fff";{const t=isMuni()?"金沢の外からも参加できます":`校下は自由に選べます　迷ったら${kn}へ！`;fit(t,900,50,960,GO);x.fillText(t,540,1572)}
  x.fillStyle="#f0cf74";x.font=`700 38px ${GO}`;x.fillText("クイズ・ミニゲーム・偉人札バトル／無料",540,1634);x.restore();
  if(logo)x.drawImage(logo,540-190,1662,380,216);
  return c.toDataURL("image/png")}
