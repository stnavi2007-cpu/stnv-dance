import cv2,numpy as np
from PIL import Image,ImageDraw
from scipy.ndimage import gaussian_filter as G
R='/home/claude/stnv-dance/hyakumangoku_img/koma/'
W,H=669,750  # 絵の枠 223x250 の3倍
b=Image.open('bgart.png').convert('RGB');s=H*1.02/b.height;b=b.resize((int(b.width*s),int(b.height*s)),Image.LANCZOS)
x=(b.width-W)//2+20;o=b.crop((x,0,x+W,H)).convert('RGBA')
# 手前の地面
d=ImageDraw.Draw(o);pts=[(0,H)]+[(i,H-92+8*np.sin(i/60)) for i in range(0,W+10,10)]+[(W,H)]
d.polygon(pts,fill=(222,196,146,255));d.line(pts[1:-1],fill=(34,26,20,255),width=4)
nb=Image.open('nb.png').convert('RGBA').resize((96,256),Image.LANCZOS)
for X in(12,W-12-96):
    d.rectangle((X-7,H-624,X-1,H-50),fill=(34,26,20,255));d.rectangle((X-7,H-618,X+98,H-612),fill=(34,26,20,255));o.alpha_composite(nb,(X,H-610));d.rectangle((X,H-610,X+96,H-354),outline=(34,26,20,255),width=4)
def fig(n,h):
    im=Image.open(R+n+'.webp').convert('RGBA');im=im.crop(im.getbbox());s=h/im.height;im=im.resize((int(im.width*s),h),Image.LANCZOS)
    a=np.asarray(im).astype(float);A=G(a[...,3],.8)/255;A=np.clip((A-.4)/.25,0,1);c=a[...,:3].astype(np.uint8)
    for _ in range(4):c=cv2.bilateralFilter(c,9,30,7)
    g=cv2.cvtColor(c,cv2.COLOR_RGB2GRAY).astype(float)/255
    hs=cv2.cvtColor(c,cv2.COLOR_RGB2HSV).astype(float);hs[...,1]=np.clip(hs[...,1]*1.35,0,255);q=np.array([70,120,170,222,244.]);v=np.clip(hs[...,2]*1.35+18,0,255);hs[...,2]=q[np.abs(v[...,None]-q).argmin(-1)]
    c2=cv2.cvtColor(hs.astype(np.uint8),cv2.COLOR_HSV2RGB).astype(float)*np.array([1.0,.97,.86])
    ln=np.clip((G(g,4)-G(g,1.0)-.022)/.035,0,1);ed=np.clip((G(A,.6)-G(A,3.2))*0,0,1)
    hd=np.ones_like(ln);hd[int(h*.045):int(h*.165)]=.30;ln=ln*hd
    k=cv2.erode(A,np.ones((5,5)));ed=np.clip(A-k,0,1);ink=np.clip(np.maximum(ln*A,ed),0,1)[...,None]
    c2=c2*(1-ink)+np.array([34,26,20.])*ink
    return Image.fromarray(np.dstack([np.clip(c2,0,255),A*255]).astype(np.uint8))
for n,h,X,Y,m in(('k_f_wakashu_r2',312,232,40,0),('k_m_inkyo_r2',318,452,40,1),('k_m_wakashu_r2',384,150,16,0),('k_m_toshiyori_r3',386,528,16,1)):
    f=fig(n,h)
    if m:f=f.transpose(Image.FLIP_LEFT_RIGHT)
    o.alpha_composite(f,(X-f.width//2,H-Y-h))
# まん中の果たし状
jo=Image.open('jo.png').convert('RGBA').resize((104,312),Image.LANCZOS);k=Image.new('RGBA',(120,328),(34,26,20,255));k.paste(jo,(5,5));k.paste((214,196,150,255),(5,317,109,323));k=k.crop((0,0,114,322)).rotate(4,expand=True,resample=Image.BICUBIC)
o.alpha_composite(k,(W//2-k.width//2,150))
o.convert('RGB').save('art.png')
