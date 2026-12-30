#!/usr/bin/env python3
# 百万石クエストの版の番号を1つ上げる（上げる前に毎回動かす）：Ver.01-〈hyakumangoku.html の更新回数〉・日本時間の日付
import re,subprocess,datetime,sys,os
R="stnavi2007-cpu/stnv-dance";P=os.path.join(os.path.dirname(os.path.abspath(__file__)),"..","hyakumangoku.html")
h=subprocess.run(["gh","api","-i",f"repos/{R}/commits?path=hyakumangoku.html&per_page=1"],capture_output=True,text=True,check=True).stdout
n=int(re.search(r'[?&]page=(\d+)[^>]*>; rel="last"',h).group(1))+1
d=datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=9)));s=open(P,encoding="utf8").read()
s,c=re.subn(r'const HQ_VER="[^"]*"',f'const HQ_VER="01-{n}・{d.month}/{d.day}"',s);assert c==1
open(P,"w",encoding="utf8").write(s);print(f"Ver.01-{n}・{d.month}/{d.day}")
