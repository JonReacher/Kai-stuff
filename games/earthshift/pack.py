"""Embed the data for an offline build. Generated files stay in build/."""
from pathlib import Path
import sys
out=Path('build')
out.mkdir(exist_ok=True)
if 'test' in sys.argv:
    from PIL import Image
    for name in ('mare','relay','hardware'):
        (out/(name+'.rgb')).write_bytes(Image.open('assets/'+name+'.jpg').convert('RGB').tobytes())
with (out/'embedded.h').open('w') as f:
    for key,asset in [('face','assets/type.bin'),('amb','assets/deck.s8'),('sky','assets/mare.jpg'),('backdrop','assets/relay.jpg'),('material','assets/hardware.jpg')]:
        data=Path(asset).read_bytes()
        print('static const unsigned char '+key+'Data[] =',file=f)
        for i in range(0,len(data),1024):
            print('"'+''.join('\\x%02x'%v for v in data[i:i+1024])+'"',file=f)
        print(';',file=f)
# A small Win32 icon matching the striped crescent on the shift screen.
import struct
n=64
data=bytearray(struct.pack('<IiiHH6I',40,n,n*2,1,32,0,n*n*4,0,0,0,0))
for y in reversed(range(n)):
    for x in range(n):
        lit=0
        for j in range(4):
            for i in range(4):
                u,v=x+i/4-32,y+j/4-32
                lit+=u*u+v*v<25**2 and (u-14)**2+(v-11)**2>15**2 and (v<0 or v%5<3.3)
        data+=bytes(round(a+(b-a)*lit/16) for a,b in zip((19,14,6,255),(85,159,255,255)))
data.extend(bytes(n*n//8))

# A standard .res file containing RT_ICON and its RT_GROUP_ICON directory.
def entry(kind, num, body):
    header=struct.pack('<IIHHHHIHHII',len(body),32,65535,kind,65535,num,0,0x1030 if kind else 0,0,0,0)
    return header+body+bytes(-len(body)%4)
group=struct.pack('<HHHBBBBHHIH',0,1,1,n,n,0,0,1,32,len(data),1)
(out/'app.res').write_bytes(entry(0,0,b'')+entry(3,1,data)+entry(14,1,group))
