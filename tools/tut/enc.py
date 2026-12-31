import json,sys,os
from PIL import Image,ImageDraw
D=2;OUT='/home/claude/chk/tut/out/';W=560;MAXH=560
S=4
def hand():
    im=Image.new('RGBA',(80*S,80*S),(0,0,0,0));d=ImageDraw.Draw(im)
    # 指（人さし指をのばした手）: 先端=(26,8)
    def rr(b,r,f):d.rounded_rectangle([v*S for v in b],r*S,fill=f)
    for g,c in((3,(20,14,8,255)),(0,(255,246,232,255))):
        rr((18-g,6-g,34+g,48+g),8+g,c);rr((30-g,28-g,43+g,58+g),7+g,c);rr((40-g,31-g,52+g,60+g),6+g,c);rr((49-g,35-g,60+g,62+g),6+g,c);rr((18-g,38-g,60+g,72+g),13+g,c)
        d.line([(12*S,40*S),(24*S,56*S)],fill=c,width=int((12+2*g)*S));d.ellipse([(12-6-g)*S,(40-6-g)*S,(12+6+g)*S,(40+6+g)*S],fill=c)
    for x in(31,41.5,50.5):d.line([(x*S,36*S),(x*S,50*S)],fill=(120,90,60,255),width=int(1.6*S))
    return im
H0=hand()
def enc(k):
    m=json.load(open(f'fr/{k}/meta.json'));l,t,r,b=m['box'];pd=m['pad'];l=max(0,l-pd);t=max(0,t-pd);r=min(402,r+pd);b=min(760,b+max(pd,22))
    sc=min(m.get('mw',W)/((r-l)*D),MAXH/((b-t)*D));w=round((r-l)*D*sc);h=round((b-t)*D*sc);hs=round(80*D*sc*.95);H=H0.resize((hs,hs),Image.LANCZOS);ims=[];du=[]
    f0,f1=m.get('trim') or (0,len(m['F']))
    for f in m['F'][f0:f1]:
        im=Image.open(f"fr/{k}/{f['n']}.png").convert('RGB').crop((round(l*D),round(t*D),round(r*D),round(b*D))).resize((w,h),Image.LANCZOS).convert('RGBA')
        for a in f.get('m') or []:
            x=(a['x']-l)*D*sc;y=(a['y']-t)*D*sc;q=a['r']*D*sc;o=Image.new('RGBA',im.size,(0,0,0,0));d=ImageDraw.Draw(o);wd=max(5,round(q*.16));c=(40,170,70,255) if a['ok'] else (225,45,35,255)
            if a['ok']:
                d.ellipse((x-q,y-q,x+q,y+q),outline=(255,255,255,255),width=wd+6);d.ellipse((x-q+3,y-q+3,x+q-3,y+q-3),outline=c,width=wd)
            else:
                z=q*.8
                for col,w2 in(((255,255,255,255),wd+8),(c,wd+1)):
                    for s1 in(1,-1):d.line((x-z,y-z*s1,x+z,y+z*s1),fill=col,width=w2)
            im=Image.alpha_composite(im,o)
        if f.get('t'):
            P=[((x-l)*D*sc,(y-t)*D*sc) for x,y in f['t']+[[f['x'],f['y']]]];o=Image.new('RGBA',im.size,(0,0,0,0));d=ImageDraw.Draw(o)
            for col,w2 in(((90,60,10,150),24),((255,214,70,215),15)):
                d.line(P,fill=col,width=w2)
                for q in P:d.ellipse((q[0]-w2/2,q[1]-w2/2,q[0]+w2/2,q[1]+w2/2),fill=col)
            im=Image.alpha_composite(im,o)
        if f['v']:
            x=(f['x']-l)*D*sc;y=(f['y']-t)*D*sc;u=hs/80
            if f['d']:
                o=Image.new('RGBA',im.size,(0,0,0,0));d=ImageDraw.Draw(o);q=26*u;d.ellipse((x-q,y-q,x+q,y+q),fill=(255,214,90,90),outline=(255,236,160,255),width=max(3,round(3*u)));im=Image.alpha_composite(im,o);z=.92
            else:z=1
            hh=H if z==1 else H.resize((round(hs*z),)*2,Image.LANCZOS);im.alpha_composite(hh,(max(-0,round(x-26*u*z)),max(0,round(y-6*u*z)))) if 0<=x-26*u*z<w and 0<=y-6*u*z<h else None
        im=im.convert('RGB')
        if ims and im.tobytes()==ims[-1].tobytes():du[-1]+=f['ms']
        else:ims.append(im);du.append(f['ms'])
    du[-1]+=700
    p=OUT+k+'.webp';ims[0].save(p,save_all=True,append_images=ims[1:],duration=du,loop=0,quality=m.get('q',50),method=4,minimize_size=False,kmax=40)
    n=10;ix=[round(i*(len(ims)-1)/(n-1)) for i in range(n)];s=Image.new('RGB',(330*n,round(330*h/w)))
    for i,j in enumerate(ix):s.paste(ims[j].resize((330,round(330*h/w))),(330*i,0))
    s.save(f'/home/claude/chk/tut/see_{k}.png');print(k,(w,h),len(ims),'コマ',sum(du)/1000,'秒',os.path.getsize(p)//1024,'KB')
for k in sys.argv[1:]:
    try:enc(k)
    except Exception as e:print('NG',k,e)
