import sys
from PIL import Image
K=sys.argv[2:];L=[Image.open(f'see_{k}.png') for k in K];W=2400
L=[i.resize((W,i.height*W//i.width)) for i in L];o=Image.new('RGB',(W,sum(i.height+6 for i in L)));y=0
for i in L:o.paste(i,(0,y));y+=i.height+6
o.save(sys.argv[1]);print(o.size)
