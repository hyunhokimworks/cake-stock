# 알파 마스크에서 가장 큰 덩어리만 남기고(떨어진 조각·글자 제거), 테두리 여백 맞춰 저장
from PIL import Image
import sys
from collections import deque
src,dst=sys.argv[1],sys.argv[2]
im=Image.open(src).convert('RGBA'); W,H=im.size
from PIL import ImageDraw
er=[float(v) for v in sys.argv[3:]]
if er:
  a0=im.getchannel('A'); dr=ImageDraw.Draw(a0)
  for i in range(0,len(er),4): dr.rectangle([er[i]*W,er[i+1]*H,er[i+2]*W,er[i+3]*H],fill=0)
  im.putalpha(a0)
s=4; small=im.getchannel('A').resize((W//s,H//s)); w,h=small.size; px=small.load()
seen=[[0]*w for _ in range(h)]; best=[];
for y in range(h):
  for x in range(w):
    if px[x,y]>100 and not seen[y][x]:
      comp=[]; q=deque([(x,y)]); seen[y][x]=1
      while q:
        cx,cy=q.popleft(); comp.append((cx,cy))
        for nx,ny in ((cx+1,cy),(cx-1,cy),(cx,cy+1),(cx,cy-1)):
          if 0<=nx<w and 0<=ny<h and not seen[ny][nx] and px[nx,ny]>100: seen[ny][nx]=1; q.append((nx,ny))
      if len(comp)>len(best): best=comp
keep=Image.new('L',(w,h),0); kp=keep.load()
for x,y in best: kp[x,y]=255
from PIL import ImageFilter
keep=keep.filter(ImageFilter.MaxFilter(5)).resize((W,H))
a=Image.composite(im.getchannel('A'),Image.new('L',(W,H),0),keep)
im.putalpha(a); bb=im.getbbox(); im=im.crop(bb)
# 정사각 캔버스 중앙, 여백 6%
side=int(max(im.size)*1.12); can=Image.new('RGBA',(side,side),(0,0,0,0))
can.paste(im,((side-im.size[0])//2,(side-im.size[1])//2),im)
can=can.resize((560,560),Image.LANCZOS); can.save(dst,optimize=True)
