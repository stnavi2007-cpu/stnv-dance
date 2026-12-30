import cv2,numpy as np
from scipy.ndimage import gaussian_filter as G, shift
im=cv2.imread('/home/claude/stnv-dance/hyakumangoku_img/title_bg.jpg')[190:1290]
H,W=im.shape[:2]
s=im.copy()
for _ in range(5): s=cv2.bilateralFilter(s,9,24,7)
g=cv2.cvtColor(s,cv2.COLOR_BGR2GRAY).astype(float)/255
loc=G(g,22); gn=.72+(g-loc)*.9
def xd(g,sg,k=1.6,p=19,e=.5,ph=10):
    d=(1+p)*G(g,sg)-p*G(g,sg*k); return np.where(d>=e,1,1+np.tanh(ph*(d-e)))
ln=xd(gn,1.25,p=17,e=.42)
b=(ln<.5).astype(np.uint8);n,l,st,_=cv2.connectedComponentsWithStats(b,connectivity=8)
yy=np.linspace(0,1,H)
mn=np.where(st[:,1]<430,70,24)
keep=np.isin(l,np.where(st[:,4]>=mn)[0])&(l>0)
ink=np.clip((G(keep.astype(float),.8)-.32)/.3,0,1)
ink=np.maximum(ink,np.clip((.17-G(g,2.2))/.05,0,1))
lab=cv2.cvtColor(cv2.medianBlur(s,9),cv2.COLOR_BGR2LAB).astype(float);L=lab[...,0]/255;a=lab[...,1]-128;bb=lab[...,2]-128
P=dict(paper=[240,226,194],wall=[244,234,208],tan=[214,184,134],stone=[176,146,108],roof=[120,142,148],roofd=[78,102,116],green=[120,134,88],greend=[82,100,70],red=[190,72,44],yel=[220,166,72])
col=np.zeros((H,W,3));col[:]=P['paper']
def put(m,k):
    m=cv2.morphologyEx(m.astype(np.uint8),cv2.MORPH_OPEN,np.ones((5,5)));m=cv2.medianBlur(m*255,11)>127;col[m]=P[k]
ch=np.hypot(a,bb)
put((L<.80)&(ch>=9),'tan')
put((L<.52)&(ch>=7),'stone')
YY=np.mgrid[0:H,0:W][0]
put((L<.76)&(ch<10)&(YY>345),'roof'); put((L<.47)&(ch<8)&(YY>345),'roofd')
put((L<.55)&(a<2)&(bb>9),'green'); put((L<.36)&(a<3)&(bb>4),'greend')
put((bb>42)&(L>.45),'yel'); put((a>20)&(L<.62),'red')
put((L>.80)&(ch<20),'wall')
# 空は塗らず、上に藍のぼかし・地平に朱のぼかし
Y,X=np.mgrid[0:H,0:W]
sky=np.clip((250-Y+8*np.sin(X/70))/30,0,1)[...,None]
col=col*(1-sky)+np.array(P['paper'])*sky
ink*=1-np.clip((150-Y)/30,0,1)
rng=np.random.default_rng(3);nz=G(rng.random((H,W)),(1,30));nz=(nz-nz.min())/np.ptp(nz)
col=np.stack([shift(col[...,i],(3,-3),mode='nearest') for i in range(3)],-1)
col=255-(255-col)*(.86+.28*nz)[...,None]
t=(np.clip(1-Y/150,0,1)**1.1*.92)[...,None];col=col*(1-t)+np.array([38,74,104.])*t
t=(np.exp(-((Y-215)/38.)**2)*.42*(1-np.clip((ink),0,1)))[...,None];col=col*(1-t)+np.array([204,92,56.])*t
# 朝日
r=np.hypot(X-300,Y-205);sun=(np.clip(46-r,0,1)*(1-np.clip(ink,0,1)))[...,None];col=col*(1-sun)+np.array([190,52,34.])*sun
spk=G(rng.random((H,W)),1.1);ink*=1-.75*(spk>np.quantile(spk,.985))
out=np.clip(col*(1-ink[...,None])+np.array([34,26,20.])*ink[...,None],0,255)
cv2.imwrite('/tmp/gg/bgart.png',out[...,::-1].astype(np.uint8))
