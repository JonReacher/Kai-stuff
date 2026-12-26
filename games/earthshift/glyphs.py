"""Optional. Rebuild the bundled type atlas with Pillow and local OFL fonts."""
from PIL import Image, ImageDraw, ImageFont
from pathlib import Path
import struct,sys
base=Path(sys.argv[1] if len(sys.argv)>1 else '/usr/share/fonts/truetype/artifacts')
fonts=['inter/Inter_700Bold','dm-mono/DMMono_400Regular','barlow-condensed/BarlowCondensed_700Bold','barlow-condensed/BarlowCondensed_400Regular']
a=Image.new('L',(1024,1024))
d=ImageDraw.Draw(a)
x=y=h=0
data=bytearray()
for i,b in enumerate(fonts):
    f=ImageFont.truetype(str(base/(b+'.ttf')), [44,36,76,54][i])
    for c in map(chr,range(32,127)):
        l,t,r,u=f.getbbox(c,anchor='ls')
        w=r-l+6
        ht=u-t+6
        if x+w>1024: y+=h;x=h=0
        assert y+ht<=1024
        d.text((x+3-l,y+3-t),c,fill=255,font=f,anchor='ls')
        data.extend(struct.pack('<7h',x+2,y+2,w-4,ht-4,l-1,t-1,round(f.getlength(c)*16)))
        x+=w
        h=max(h,ht)
# Zero runs and literals. The atlas is mostly empty gutters.
p=a.tobytes()
i=0
while i<len(p):
    if p[i]==0:
        j=i+1
        while j<len(p) and p[j]==0 and j-i<255:j+=1
        data+=bytes((0,j-i))
        i=j
    else:
        data.append(p[i])
        i+=1
print(len(data),y+h)
Path("assets/type.bin").write_bytes(data)
