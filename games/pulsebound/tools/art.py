"""Build the title and dot grid as indexed bitmaps at the GBA's native scale."""
from pathlib import Path
from random import Random
from math import hypot

# All pixel art uses these flat colors. The extra shades on the title are
# reserved for a faint pool of light around the mark.
colors = dict(
    INK='101014', FIELD='18181c', DOT='29292d', PANEL='222228',
    EDGE='42424a', SLATE='6a6a75', MIST='a6a6b0', PALE='d6d6de', WHITE='fffaf0',
    OXBLOOD='411c25', RED='ad2939', CORAL='ff454e', PEACH='ff8478',
    DEEP='182c36', STEEL='276675', CYAN='4defef', ICE='baffff',
    GOLD='ffcb54', EMBER='29191d', FLARE='431e24', HONEY='392c1d', TEAL='193739'
)
W, H = 240, 160
grid = bytearray([list(colors).index('FIELD')]) * (W*H)
for y in range(8, H, 16):
    for x in range(8, W, 16):
        grid[y*W+x] = list(colors).index('DOT')

title = grid.copy()
def box(x,y,w,h,c):
    ink = bytes([list(colors).index(c)]) * w
    for v in range(y,y+h):
        title[v*W+x:v*W+x+w] = ink

for i in range(1,12):
    colors['HALO'+str(i)] = f'{24+5*i:02x}{24+i:02x}{28+i:02x}'
for y in range(62):
    for x in range(80,161):
        r = hypot(x-120,y-32)
        k = int(11*max(0,1-r/33)**2)
        if k:
            box(x,y,1,1,'HALO'+str(k))
rng = Random(44)
for _ in range(105):
    x,y = rng.randrange(W),rng.randrange(H)
    if abs(x-120)>40 or y>80:
        box(x,y,1,1,rng.choice(['DOT','DOT','EDGE']))

# Custom seven-row block letters, drawn on a two-pixel grid.
letters = {
    'P': (126,99,99,126,96,96,96),
    'U': (99,99,99,99,99,99,62),
    'L': (96,96,96,96,96,96,127),
    'S': (63,96,96,62,3,3,126),
    'E': (127,96,96,124,96,96,127),
    'B': (126,99,99,126,99,99,126),
    'O': (62,99,99,99,99,99,62),
    'N': (99,115,123,111,103,99,99),
    'D': (126,99,99,99,99,99,126),
}
for i,ch in enumerate('PULSEBOUND'):
    x = 37 + i*17
    for j,row in enumerate(letters[ch]):
        for k in range(7):
            if row & (64>>k):
                box(x+2*k,62+j*3,2,3,'WHITE' if i<5 else 'CORAL')

def array(handle,ctype,name,values):
    print(f'static const {ctype} {name}[] __attribute__((aligned(4))) = {{',file=handle)
    for i in range(0,len(values),32):
        print('  '+','.join(map(str,values[i:i+32]))+',',file=handle)
    print('};',file=handle)

with Path('build/art.h').open('w') as f:
    print('enum { '+', '.join(colors)+' };',file=f)
    rgb = [bytes.fromhex(c) for c in colors.values()]
    array(f,'unsigned short','palette',[(r>>3)+(g>>3)*32+(b>>3)*1024 for r,g,b in rgb])
    array(f,'unsigned char','titleArt',title)
    array(f,'unsigned char','fieldArt',grid)
