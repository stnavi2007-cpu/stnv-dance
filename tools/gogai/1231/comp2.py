import cv2,numpy as np
from scipy.ndimage import gaussian_filter as G,map_coordinates as M
W,H=1074,1680;rng=np.random.default_rng(11)
def N(s,q=1):
    n=G(rng.standard_normal((H,W)),s);return n/n.std()*q
# 和紙
p=np.ones((H,W,3))*np.array([235,217,178.])
p+=(N(130,7)+N(28,3)+N(1.0,2.6))[...,None]*[1,1.05,1.25]
f=np.zeros((H,W),np.uint8)
for _ in range(900):
    x,y=rng.integers(0,W),rng.integers(0,H);a=rng.uniform(0,6.3);L=rng.uniform(15,70);c=rng.uniform(-.8,.8)
    t=np.linspace(0,1,12);pts=np.stack([x+L*t*np.cos(a+c*t),y+L*t*np.sin(a+c*t)],1).astype(np.int32)
    cv2.polylines(f,[pts],False,int(rng.integers(70,200)),1,cv2.LINE_AA)
p+=(G(f/255.,.6)*np.where(N(60)>0,16,-26))[...,None]
Y,X=np.mgrid[0:H,0:W].astype(float)
e=np.minimum.reduce([X,Y,W-X,H-Y])+N(40,16);p-=(np.exp(-np.clip(e,0,None)/75.)*46)[...,None]*[.7,1,1.35]
# しみ・折り目
for q,ax in((W/2+4,X),(H*.505,Y)):
    d=ax-q+N(60,2.0);p+=(np.exp(-((d-3)/3.)**2)*13-np.exp(-((d+2)/2.4)**2)*24)[...,None]
# 刷り：ふちのゆらぎ・かすれ
def pr(name,ch,amp,worn):
    im=cv2.imread(name).astype(float);v=1-im[...,ch]/255
    dx,dy=N(3.2,amp),N(3.2,amp);v=M(v,[Y+dy,X+dx],order=1,mode='nearest');v=np.clip((G(v,.9)-.36)/.28,0,1)
    k=G(rng.standard_normal((H,W)),(1.0,7));k/=k.std();k2=N(1.5);z=N(70)
    wear=np.clip((k+.8*k2+.75*z-worn)/.7,0,1);return v*(1-.8*wear)*(0.93+.05*np.clip(N(50),-1,1))
ink=pr('m_ink.png',1,.62,2.55);shu=pr('m_shu.png',1,.7,2.5)
# 絵
art=cv2.imread('art2.png')[...,::-1].astype(float);x0,y0,x1,y1=79,82,746,569
aw,ah=x1-x0,y1-y0;s=ah/art.shape[0];a=cv2.resize(art,None,fx=s,fy=s,interpolation=cv2.INTER_AREA);ox=(a.shape[1]-aw)
a=a[:, max(0,ox):][:ah,:aw]
if a.shape[1]<aw: a=cv2.resize(a,(aw,ah))
o=p.copy();al=(.93-.25*np.clip(N(1.4)-1.9,0,1))[y0:y1,x0:x1,None]
o[y0:y1,x0:x1]=o[y0:y1,x0:x1]*(1-al)+(a*o[y0:y1,x0:x1]/np.array([242,228,200.]))*al
o=o*(1-shu[...,None]*.93)+np.array([176,42,28.])*shu[...,None]*.93
o=o*(1-ink[...,None]*.95)+np.array([33,25,20.])*ink[...,None]*.95
# 耳つき（ちぎれた紙のふち）
d=np.minimum.reduce([X,Y,W-1-X,H-1-Y])+N(14,3.2)+N(3,1.6);A=np.clip((d-10)/3.,0,1)
edge=np.clip(1-(d-10)/9.,0,1)*A;o=o+edge[...,None]*16
im=np.dstack([np.clip(o,0,255)[...,::-1],A*255]).astype(np.uint8);cv2.imwrite('base2.png',im)
