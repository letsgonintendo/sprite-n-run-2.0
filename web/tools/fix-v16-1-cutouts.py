from PIL import Image
from collections import deque
import os
def cut(im, tol=34):
    im=im.convert("RGB"); w,h=im.size; px=im.load()
    corners=[px[0,0],px[w-1,0],px[0,h-1],px[w-1,h-1]]
    bg=tuple(sum(c[i] for c in corners)//4 for i in range(3))
    def isbg(x,y):
        r,g,b=px[x,y]
        return max(abs(r-bg[0]),abs(g-bg[1]),abs(b-bg[2]))<tol and max(r,g,b)<52
    seen=[[False]*w for _ in range(h)]; q=deque()
    for x in range(w):
        for y in (0,h-1):
            if isbg(x,y): q.append((x,y)); seen[y][x]=True
    for y in range(h):
        for x in (0,w-1):
            if isbg(x,y) and not seen[y][x]: q.append((x,y)); seen[y][x]=True
    while q:
        x,y=q.popleft()
        for dx,dy in ((1,0),(-1,0),(0,1),(0,-1)):
            nx,ny=x+dx,y+dy
            if 0<=nx<w and 0<=ny<h and not seen[ny][nx] and isbg(nx,ny):
                seen[ny][nx]=True; q.append((nx,ny))
    out=Image.new("RGBA",(w,h))
    for y in range(h):
        for x in range(w):
            r,g,b=px[x,y]
            out.putpixel((x,y),(r,g,b,0 if seen[y][x] else 255))
    return out

# Mori full body -> 144x176, 48 colors
m=Image.open("/home/hatch/workspace/imagine_media/media-generation-full-body-pixel-art-character-0-b851d298-c472-426e-bd5d-8e937960150a.webp").convert("RGB")
m=m.resize((144,176),Image.BOX).quantize(colors=48,method=Image.MEDIANCUT).convert("RGB")
m.save("/tmp/mori-full-144.png")
base="/home/hatch/workspace/star-battle/assets"
os.makedirs("/tmp/cutouts",exist_ok=True)
for f in sorted(os.listdir(base+"/portraits")):
    im=m if f=="mori.png" else Image.open(f"{base}/portraits/{f}")
    cut(im).save(f"/tmp/cutouts/{f}")
# sheet
from PIL import ImageDraw
files=sorted(os.listdir("/tmp/cutouts"))
sheet=Image.new("RGB",(4*160,4*200),(40,40,50)); d=ImageDraw.Draw(sheet)
for i,f in enumerate(files):
    im=Image.open(f"/tmp/cutouts/{f}"); im.thumbnail((150,180))
    x,y=(i%4)*160,(i//4)*200
    for yy in range(y,y+190,10):
        for xx in range(x,x+160,10):
            if ((xx+yy)//10)%2: d.rectangle([xx,yy,xx+9,yy+9],fill=(90,90,100))
    sheet.paste(im,(x+5,y+5),im); d.text((x+5,y+185),f,fill=(255,255,0))
sheet.save("/tmp/cutouts-sheet.png")
print("done")
