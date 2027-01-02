# 号外「対戦 はじまる」の絵：左に自分、右に きょうの相手5人。まん中に「対」
import cv2,numpy as np
from PIL import Image,ImageDraw,ImageFont
from scipy.ndimage import gaussian_filter as G
R='/home/claude/stnv-dance/hyakumangoku_img/koma/';S=2;W,H=675*S,495*S;INK=(34,26,20)
src=open('/home/claude/stnv-dance/tools/gogai/1231/pic.py').read();ns={'cv2':cv2,'np':np,'G':G,'Image':Image,'R':R};exec(src[src.index('def fig('):src.index("for n,h,X,Y,m in")],ns);fig=ns['fig']
Y,X=np.mgrid[0:H,0:W].astype(float)
def sg(R0,a,b,ln):
    c=np.zeros((H,W,3));c[:]=a
    for row in range(-1,int(H/(R0/2))+4):
        y0=row*R0/2;off=R0 if row%2 else 0
        for col in range(-1,int(W/(2*R0))+2):
            x0=col*2*R0+off;q=np.hypot(X-x0,Y-y0);m=q<R0
            if not m.any():continue
            k=np.floor(q/(R0/4.)).astype(int);cc=np.where(((k%2)==1)[...,None],np.array(b,float),np.array(a,float))
            ed=(np.abs(q/(R0/4.)-np.round(q/(R0/4.)))*(R0/4.)<2.2)[...,None];cc=np.where(ed,np.array(ln,float),cc);c[m]=cc[m]
    return c
ai=sg(112,[44,86,112],[226,216,186],[30,46,58]);sh=sg(112,[186,66,44],[236,206,160],[110,34,22])
# ななめに 藍と朱で分ける
bx=lambda y:590-(y-H/2)*.30
L=(X<bx(Y));o=np.where(L[...,None],ai,sh)
t=np.clip(1-Y/(H*.9),0,1)[...,None];o=o*(1-t*.35)+np.array([30,40,50.])*t*.35
o=Image.fromarray(np.clip(o,0,255).astype(np.uint8)).convert('RGBA');d=ImageDraw.Draw(o)
p=[(bx(0)-16,-5),(bx(0)+16,-5),(bx(H)+16,H+5),(bx(H)-16,H+5)];d.polygon(p,fill=INK+(255,));p=[(bx(0)-8,-5),(bx(0)+8,-5),(bx(H)+8,H+5),(bx(H)-8,H+5)];d.polygon(p,fill=(240,226,194,255))
# 地面のかすみ
def kas(y,x0,x1,th):
    for q,c in((5,INK),(0,(240,226,194))):d.rounded_rectangle((x0-q,y-q,x1+q,y+th+q),radius=th//2+q,fill=c+(255,))
def put(n,h,x,y,m=0):
    f=fig(n,min(h,520))  # 大きくする人は520で描いてから引きのばす（目・口がつぶれないように）
    if h>520:f=f.resize((int(f.width*h/520),h),Image.LANCZOS)
    if m:f=f.transpose(Image.FLIP_LEFT_RIGHT)
    a=np.asarray(f.getchannel('A'));k=cv2.dilate(np.pad(a,14),np.ones((13,13),np.uint8));z=Image.new('RGBA',(k.shape[1],k.shape[0]),(244,232,202,255));z.putalpha(Image.fromarray(k));o.alpha_composite(z,(max(0,x-z.width//2),max(0,y-h-14)));o.alpha_composite(f,(max(0,x-f.width//2),max(0,y-h)))
# 奥の列 → 手前の列
put('k_m_sonen_r3',520,1000,H-210,1);put('k_f_wakashu_r2',470,800,H-215);put('k_m_inkyo_r2',470,1212,H-215,1)
put('k_f_sonen_r1',560,905,H-52);put('k_m_wakashu_r1',570,1130,H-52,1)
put('k_m_wakashu_r2',800,240,H-36)
kas(H-62,-60,W+60,120)
# 「対」の丸
cx,cy,r=int(bx(H*.40))-8,int(H*.38),128
for q,c in((r+10,INK),(r,(240,226,194)),(r-12,(176,42,28))):d.ellipse((cx-q,cy-q,cx+q,cy+q),fill=c+(255,))
F=ImageFont.truetype('/tmp/gg2/yb.ttf',172);d.text((cx,cy-2),'対',font=F,fill=(244,232,202,255),anchor='mm',stroke_width=5,stroke_fill=(244,232,202,255))
o.convert('RGB').resize((W//S,H//S),Image.LANCZOS).save('/tmp/gg2/art2.png')
