import cv2,numpy as np
from PIL import Image,ImageDraw
from scipy.ndimage import gaussian_filter as G
W,H=675,495;S=2;w,h=W*S,H*S
INK=(34,26,20)
Y,X=np.mgrid[0:h,0:w].astype(float);cx,cy=w/2,h*1.02
# 青海波（藍）
R=112;c=np.zeros((h,w,3));c[:]=[44,86,112]
for row in range(-1,int(h/(R/2))+4):
    y0=row*R/2;off=R if row%2 else 0
    for col in range(-1,int(w/(2*R))+2):
        x0=col*2*R+off;q=np.hypot(X-x0,Y-y0);m=q<R
        if not m.any():continue
        b=np.floor(q/(R/4.0)).astype(int);cc=np.where(((b%2)==1)[...,None],np.array([226,216,186.]),np.array([44,86,112.]))
        ed=(np.abs(q/(R/4.0)-np.round(q/(R/4.0)))*(R/4.0)<2.2)[...,None];cc=np.where(ed,np.array([30,46,58.]),cc);c[m]=cc[m]
t=np.clip(1-Y/(h*.75),0,1)[...,None];c=c*(1-t*.55)+np.array([30,60,84.])*t*.55
rng=np.random.default_rng(5);n=G(rng.random((h,w)),(1,40));n=(n-n.min())/np.ptp(n);c=255-(255-c)*(.86+.28*n)[...,None]
o=Image.fromarray(np.clip(c,0,255).astype(np.uint8)).convert('RGBA');d=ImageDraw.Draw(o)
# すやり霞（下）
def kasumi(y,x0,x1,th,f):
    for q,cc in((5,INK),(0,f)):d.rounded_rectangle((x0-q,y-q,x1+q,y+th+q),radius=th//2+q,fill=cc+(255,))
def phone(n,pw,ang,px,py):
    s=Image.open(n+'.png').convert('RGB');ph=int(pw*s.height/s.width);s=s.resize((pw,ph),Image.LANCZOS)
    a=np.asarray(s).astype(float);a=np.clip((a-14)*1.22+10,0,255);s=Image.fromarray(a.astype(np.uint8))
    m=24;P=Image.new('RGBA',(pw+2*m+16,ph+2*m+16),(0,0,0,0));e=ImageDraw.Draw(P);e.rounded_rectangle((0,0,P.width-1,P.height-1),66,fill=INK+(255,));e.rounded_rectangle((8,8,P.width-9,P.height-9),58,fill=(226,190,104,255));e.rounded_rectangle((16,16,P.width-17,P.height-17),52,fill=(24,18,14,255))
    k=Image.new('L',s.size,0);ImageDraw.Draw(k).rounded_rectangle((0,0,pw-1,ph-1),36,fill=255);P.paste(s,(m+8,m+8),k)
    P=P.rotate(ang,expand=True,resample=Image.BICUBIC);sh=Image.new('RGBA',P.size,(34,26,20,120));sh.putalpha(P.getchannel('A').point(lambda v:v*120//255));o.alpha_composite(sh,(px+16,py+18));o.alpha_composite(P,(px,py))
phone('q',500,7,40,70);phone('f',500,-7,680,60)
kasumi(h-92,-60,430,58,(240,226,194));kasumi(h-46,-60,w+60,80,(240,226,194));kasumi(h-104,w-400,w+60,60,(240,226,194))
# 小判（石のほうび）
def koban(x,y,s,ang):
    k=Image.new('RGBA',(s,int(s*1.55)),(0,0,0,0));e=ImageDraw.Draw(k);b=k.size
    e.ellipse((0,0,b[0]-1,b[1]-1),fill=INK+(255,));e.ellipse((6,6,b[0]-7,b[1]-7),fill=(236,184,66,255));e.ellipse((14,14,b[0]-15,b[1]-15),outline=(170,112,30,255),width=4)
    for i in range(4,12):e.line((b[0]*.26,b[1]*i/16,b[0]*.74,b[1]*i/16),fill=(170,112,30,255),width=4)
    k=k.rotate(ang,expand=True,resample=Image.BICUBIC);o.alpha_composite(k,(x,y))
for q in((608,668,74,-58),(690,640,74,-20),(640,560,74,28),(596,760,74,80),(706,752,74,64),(652,800,74,-75)):koban(*q)
o.convert('RGB').resize((W,H),Image.LANCZOS).save('art2.png')
