"""Original pixel graphics. Emit tile-major GBA assets and BGR555 palettes."""
from PIL import Image, ImageDraw
from random import Random

# Each group of 16 doubles as a UI palette. Entries 1 and 2 ink the font.
palette = [
    '070f1c e7f3ec 091324 0e1d32 142841 203955 305273 427192 6297ad 97bfc4 050a13 132331 192d40 274154 3a5a70 537387',
    '101c24 ffcb50 091324 583527 8b512a bf7331 ed9c38 ffe693 241b21 392b2c 543837 76504a 97665a b67c60 f5ab74 ffdba0',
    '051726 51e4dc 091324 103044 135469 187689 25a6ac 84ffed 0a2930 104849 276965 3e9080 599473 83c98b caf89a d9ffbf',
    '240f20 ff6162 091324 3b162b 5e1a32 8d2437 c73041 f5444b ff8973 ffbb95 411c43 732b5a a54469 ce5580 f28c9d ffcaba',
    '10152c 081526 ffca4b 192444 243962 284e8c 2e66bb 368afa 68baff a8e5ff 24203d 352957 493c73 6155a3 9081ce c3c3fb',
    '13191f 88a5b8 091324 1c252e 27323d 35434d 465661 586b71 728384 929b91 a8aba0 c4c1ad dcd9bc 171c23 232a32 313944',
    '091324 06131f 52dfd6 3b2a28 49352e 5a4032 705039 845d42 9b714f b7906b 291e28 382331 542b39 783842 944445 b0594d',
    '080f19 081526 e7f3ec 101932 142443 173259 1a426e 195789 2771a0 4498bd 70b9cd 173951 164b60 15607a 248298 64c2c6',
    '080d15 99f690 091324 121e28 1c313c 28414a 36535a 48666d 58787e 779598 143332 1d5147 2b7158 3c956c 57b377 74db90',
    '010711 ff9367 091324 0a1121 0c1529 101e34 142741 193353 1e4267 24567e 35709a 4999bd 691b2a 922638 d23c49 ff6465',
]
rgb = [tuple(bytes.fromhex(c)) for row in palette for c in row.split()]

def emit(name, values, kind='u8'):
    print(f'static const {kind} {name}[] __attribute__((aligned(4))) = {{')
    for i in range(0, len(values), 32):
        print(','.join(map(str, values[i:i+32])) + ',')
    print('};')

def tiles(im):
    return [p for y in range(0, im.height, 8) for x in range(0, im.width, 8)
            for p in im.crop((x,y,x+8,y+8)).tobytes()]

def canvas(w, h, color=0):
    global im, draw
    im = Image.new('P', (w,h), color)
    im.putpalette(bytes(v for c in rgb for v in c))
    draw = ImageDraw.Draw(im)

def box(x,y,w,h,c):
    draw.rectangle((x,y,x+w-1,y+h-1),c)

def line(x,y,u,v,c):
    draw.line((x,y,u,v),c)

def poly(c,*xy):
    draw.polygon(xy, c)

def dot(x,y,c):
    draw.point((x,y), c)

# Five columns, top bit first on the screen (bit 0).
alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.:/!?-+><[]$#%*(),='
glyphs = """
7e0909097e 7f49494936 3e41414122 7f4141221c 7f49494941 7f09090901
3e4149497a 7f0808087f 00417f4100 2040413f01 7f08142241 7f40404040
7f020c027f 7f0408107f 3e4141413e 7f09090906 3e4151215e 7f09192946
2649494932 01017f0101 3f4040403f 1f2040201f 7f2018207f 6314081463
0304780403 6151494543 3e5149453e 00427f4000 6251494946 2241494936
1814127f10 2745454539 3e49494930 0161190503 3649494936 064949493e
0060600000 0036360000 6010080403 00005f0000 0201510906 0808080808
08083e0808 0041221408 0814224100 007f414100 0041417f00 244a7f5224
147f147f14 2313086462 14083e0814 001c224100 0041221c00 0040300000 1414141414
""".split()
font = dict(zip(alphabet,map(bytes.fromhex,glyphs),strict=True))

def letters(x,y,s,c,step=6,bold=False):
    for i,ch in enumerate(s):
        for u,bits in enumerate(font.get(ch,[])):
            for v in range(7):
                if bits & (1<<v):
                    box(x+step*i+u,y+v,1+bold,1,c)

def ui():
    data = []
    for i in range(256):
        canvas(8,8,2 if i>=128 else 0)
        ch = chr(i&127)
        letters(1,0,ch,1,bold=True)
        if ch=='%':
            box(0,0,8,8,2)
            box(0,0,7,7,1)
        if ch=='~':
            box(0,0,8,8,1)
        if ch=='_':
            box(0,3,8,1,1)
        if ch=='@':
            for j,w in enumerate([2,3,4,5,4,3,2]):
                box(2,j,w,1,1)
        if ch=='^':
            for j,w in enumerate([2,4,6,8,6,4,2]):
                box(4-w//2,j,w,1,1)
        if ch=='|':
            box(0,0,1,8,1)
        if ch=='&':
            for j in [1,3,5]:
                box(1,j,6,1,1)
        a = im.tobytes()
        data.extend(lo+hi*16 for lo,hi in zip(a[::2],a[1::2]))
    emit('font_tiles',data)

def title():
    rng = Random(58)
    canvas(240,160,144)
    for y in range(112):
        box(0,y,240,1,147+y//14)
    for i in range(65):
        x,y=rng.randrange(240),rng.randrange(5,108)
        line(x,y,x-2,y+5,148+y//14)
    for layer,c in enumerate([150,148,146,144]):
        x=-4
        while x<200:
            h=rng.randrange(19,60)+15*(3-layer)
            w=rng.randrange(9,27)
            y=122-h
            box(x,y,w,h,c)
            box(x+3,y-3,w//2,4,c)
            line(x+4,y,x+4,y-11,c)
            dot(x+4,y-12,157)
            for j in range(y+3,120,5):
                for i in range(x+2,x+w-2,4):
                    if rng.randrange(5)<2:
                        box(i,j,2,2,rng.choice([c+1,c+2,153,124,154,28]))
            x+=w+1
    for y in range(115,160):
        for j in range(12):
            x=rng.randrange(200)
            box(x,y,rng.randrange(1,14),1,rng.choice([147,149,151,124,156,148]))
    # Roof of a cruiser and a split light bar in the rain.
    poly(10,0,91,29,83,102,83,145,119,142,160,0,160)
    poly(5,0,93,30,85,95,85,112,91)
    poly(3,0,96,99,93,124,121,0,122)
    for x in range(5,105,11):
        line(x,98,x-18,120,4)
    for x,colors in [(10,[156,157,158,159,56]),(57,[68,69,70,71,72])]:
        for j,c in enumerate(colors):
            box(x+j*3-6,74+j,55-6*j,13-j*2,c)
        box(x+5,80,31,2,1)
        box(x-10,80,65,1,colors[-1])
        for i in range(x+1,x+47,7):
            line(i,77,i,85,colors[2])
    box(0,87,109,2,10)
    # Silhouette, rim light, helmet, goggles, balaclava and radio.
    poly(144,87,159,113,127,139,111,124,93,129,68,121,60,124,44,
         137,38,153,18,173,9,195,7,220,13,239,31,239,159)
    poly(6,134,52,147,28,165,16,186,10,208,13,227,22,239,39,239,64,179,71)
    poly(7,137,47,152,25,171,15,192,11,212,15,182,14,161,23,154,34)
    poly(8,138,46,148,30,167,18,157,27,147,43)
    poly(5,158,48,171,22,195,14,213,16,225,26,211,23,201,41,187,50)
    poly(4,180,49,204,25,219,23,234,34,239,46,239,72,175,69)
    poly(3,140,49,181,43,182,50,150,58)
    poly(144,128,52,239,38,239,56,136,68)
    line(130,52,239,38,8)
    line(176,49,238,41,5)
    line(176,56,238,48,4)
    box(144,33,16,16,10)
    box(146,34,12,12,5)
    box(148,35,7,7,3)
    box(150,36,4,2,7)
    poly(3,129,68,184,67,201,92,182,113,147,115,126,96)
    poly(4,127,79,156,73,182,75,162,88,153,112,133,103)
    poly(6,127,79,139,74,146,78,139,94,152,112,134,103,123,92)
    poly(5,124,87,144,78,155,80,136,89,137,98,129,95)
    for i in range(4):
        line(127+i,90+3*i,138+i,88+3*i,3)
    line(124,87,129,81,72)
    line(124,88,129,98,7)
    poly(144,120,53,167,45,186,52,179,75,153,82,141,73,133,79,121,76,117,61)
    poly(7,122,54,167,47,183,52,172,51,126,58,120,64)
    poly(28,126,58,170,51,179,55,174,71,154,77,140,70,127,74,121,70)
    poly(19,127,59,169,52,177,56,173,69,154,75,140,68,127,72,122,69)
    poly(20,127,60,163,54,144,64,127,70,123,68)
    poly(21,128,60,147,57,134,65,125,67)
    poly(22,128,60,138,58,126,65)
    poly(20,155,73,162,57,170,54,165,70)
    line(124,61,167,54,23)
    line(142,68,174,64,21)
    line(150,71,167,68,20)
    box(128,60,5,2,1)
    # Ear defender and microphone.
    poly(144,184,55,194,49,208,49,219,60,216,82,204,92,190,90,181,76)
    poly(5,187,57,196,52,207,52,215,62,213,80,204,88,192,87,184,76)
    poly(3,193,59,205,56,213,63,210,80,203,85,193,83,188,73)
    line(185,72,189,57,8)
    box(196,63,10,13,4)
    box(197,64,7,2,6)
    for j,c in enumerate([6,10,10]):
        line(194,77+j,170,98+j,c)
        line(170,98+j,143,98+j,c)
    box(137,96,14,7,10)
    box(138,96,11,2,5)
    poly(4,173,105,207,94,224,77,239,73,239,159,91,159,117,132)
    poly(6,106,148,119,128,143,113,181,104,205,95,179,111,136,124)
    poly(7,119,128,142,114,181,104,142,117)
    poly(3,134,131,174,113,201,101,224,83,239,82,239,159,127,159)
    poly(5,169,125,202,107,224,90,239,87,239,102,199,117,168,143)
    poly(6,189,129,213,112,239,104,239,110,214,116)
    poly(10,178,144,212,119,239,113,239,159,169,159)
    poly(4,177,151,214,123,239,117,239,159,180,159)
    for j in range(5):
        line(207+j*6,132-j*2,214+j*6,150-j*2,3)
    box(190,133,48,16,10)
    box(191,134,46,14,3)
    letters(193,137,'POLICE',17,7,True)
    # Antenna and shoulder radio.
    line(119,87,128,129,8)
    for i in range(3):
        line(120+i,87,129+i,129,10)
    box(129,121,25,30,10)
    box(130,122,23,28,5)
    box(132,125,19,24,3)
    box(134,127,5,2,33)
    for j in range(5):
        box(134,133+j*3,15,1,10)
    # Custom stencil wordmark on a shadowed field.
    for y in range(15,68):
        for x in range(120):
            if rng.randrange(14)>max(0,abs(y-40)-17)+max(0,x-108):
                dot(x,y,144 if y%2 else 147)
    letters(10,14,'METRO PD',33,7,True)
    box(70,17,49,1,37)
    for i,ch in enumerate('BREACH'):
        rows = {
            'B':['11110','11001','11001','11110','11001','11001','11110'],
            'R':['11110','11001','11001','11110','11100','11010','11001'],
            'E':['11111','11000','11000','11110','11000','11000','11111'],
            'A':['01110','11001','11001','11111','11001','11001','11001'],
            'C':['01111','11000','11000','11000','11000','11000','01111'],
            'H':['11001','11001','11001','11111','11001','11001','11001'],
        }[ch]
        for y in range(28):
            for x in range(15):
                if rows[y//4][x//3]=='1':
                    dot(7+i*18+x+(27-y)//5,25+y,1 if y<17 else 9 if y<26 else 8)
    for _ in range(52):
        dot(rng.randrange(10,114),rng.randrange(25,53),147)
    letters(8,57,'METRO TACTICAL UNIT',17)
    # Bottom fade under the live menu.
    for y in range(94,160):
        for x in range(121):
            if x<105 or (x+y)%2:
                dot(x,y,144 if y%2 else 147)
    emit('splash',tiles(im))

emit('colors',[r//8+((g//8)<<5)+((b//8)<<10) for r,g,b in rgb],'u16')
ui()
title()

def terrain():
    data = []
    def save():
        data.extend(tiles(im))
    # Four variations of each floor, with contact shadows under the walls.
    for style,base in enumerate([101,86,85,5,108,133]):
        for shadow in range(4):
            rng=Random(style)
            canvas(16,16,base)
            if style==0:
                for j in range(0,16,4):
                    box(0,j,16,1,base-1)
                    box((j*2+3)%16,j,1,4,base-1)
            elif style in (1,5):
                box(0,0,8,8,base-1)
                box(8,8,8,8,base-1)
                for j in [0,8]:
                    box(0,j,16,1,base-2)
                    box(j,0,1,16,base-2)
            elif style==2:
                box(0,0,16,1,base-1)
                box(0,0,1,16,base-1)
                dot(2,2,base+1)
                dot(14,14,base-1)
            else:
                for i in range(0,16,8):
                    for j in range(0,16,8):
                        line(i,j+4,i+4,j,base-1)
                        line(i+4,j,i+8,j+4,base-1)
            for _ in range(14):
                dot(rng.randrange(16),rng.randrange(16),base+rng.choice([-1,1]))
            if shadow&1:
                box(0,0,16,3,base-2)
                box(0,0,16,1,base-3)
            if shadow&2:
                box(0,0,2,16,base-2)
            save()
    for joins in range(16):
        canvas(16,16,10)
        x,y=0 if joins&1 else 1,0 if joins&2 else 1
        w,h=(16 if joins&4 else 15)-x,(16 if joins&8 else 12)-y
        box(x,y,w,h,84)
        box(x,y,w,1,87 if y else 84)
        box(x,y,1,h,86 if x else 84)
        box(4,4,8,4,83)
        if joins&1: box(0,4,6,4,83)
        if joins&4: box(8,4,8,4,83)
        if joins&2: box(4,0,8,8,83)
        if joins&8: box(4,7,8,9,83)
        else:
            box(x,11,w,1,89)
            box(x,12,w,3,85)
            box(x,14,w,1,4)
            box(2,12,1,3,83)
        save()
    # Door is gold with hazard stripes, open door has a metal sill.
    for opened in (False,True):
        for vertical in (False,True):
            canvas(16,16,83)
            if opened:
                box(1,0,14,16,86)
                for j in range(2,16,3):
                    box(2,j,12,1,85)
            else:
                box(0,1,16,13,10)
                box(1,2,14,9,20)
                box(1,2,14,1,23)
                box(1,11,14,2,19)
                for j in [1,7,13]:
                    line(j,10,j+3,4,22)
                    line(j+1,10,j+4,4,22)
                box(11,7,4,3,10)
                box(12,7,2,1,1)
            if vertical:
                im.paste(im.transpose(Image.Transpose.ROTATE_90))
            save()
    for prop in range(10):
        canvas(16,16,83)
        box(0,0,16,15,10)
        if prop==0: # crate
            box(1,1,14,13,103)
            box(3,3,10,8,101)
            for j in range(2):
                line(2+j,2,12+j,11,104)
                line(12+j,2,2+j,11,104)
            box(1,1,14,1,105)
            box(1,12,14,1,100)
            box(7,2,2,11,84)
        if prop==1: # bed
            box(1,0,14,14,100)
            box(2,1,12,12,90)
            box(4,1,8,3,1)
            box(2,5,12,7,38)
            box(2,5,12,1,33)
            box(3,7,1,4,37)
            box(2,12,12,2,36)
        if prop==2: # desk
            box(0,0,16,13,102)
            box(0,1,16,1,105)
            box(11,5,4,5,91)
            box(2,3,8,6,85)
            box(1,2,9,6,10)
            box(2,3,7,4,36)
            box(3,4,4,1,33)
            box(2,10,7,2,89)
        if prop==3: # couch
            box(0,1,16,12,42)
            for j in [2,8]:
                box(j,4,5,7,44)
                box(j,5,5,1,45)
            box(0,0,16,4,43)
            box(0,0,16,1,45)
            for j in [0,14]:
                box(j,4,2,9,43)
                box(j,4,2,1,45)
        if prop==4: # store shelf
            box(0,1,16,13,85)
            for j in [1,7]:
                box(0,j+4,16,1,90)
                for i,c in enumerate([22,54,39,72,55]):
                    box(i*3+1,j+1,2,3,c)
                    box(i*3+1,j,2,1,91)
        if prop==5: # plant
            box(4,6,9,8,104)
            for i,j in [(3,4),(11,3),(9,9),(4,9),(7,6)]:
                box(i-2,j-2,6,5,139)
                box(i-1,j-2,4,3,141)
                dot(i,j-2,143)
        if prop==6: # bank safe
            box(0,0,16,13,86)
            box(0,0,16,1,89)
            box(2,2,12,10,84)
            box(3,3,10,8,85)
            box(4,6,5,2,90)
            box(6,5,1,4,91)
            box(11,5,1,2,17)
        if prop==7: # bar
            box(0,0,16,13,75)
            box(0,1,16,1,61)
            box(0,9,16,1,62)
            for i in (3,10):
                box(i,3,3,5,59)
                box(i+1,2,1,2,1)
                box(i,5,3,1,23)
        if prop==8: # forklift hazard stripes
            box(0,1,16,11,85)
            for i in range(-5,16,7):
                for j in range(3):
                    line(i+j,11,i+j+5,2,22)
        if prop==9: # blue lockers
            box(0,0,16,13,5)
            for i in (0,8):
                box(i,0,7,11,6)
                box(i,0,7,1,8)
                for j in (2,4,6):
                    box(i+1,j,5,1,4)
                dot(i+5,9,23)
        save()
    # A bordered rug, scattered receipts, entry light and grating variants.
    for j in range(3):
        for i in range(3):
            canvas(16,16,108)
            for u in range(0,16,4):
                for v in range(0,16,4):
                    dot(u,v,109)
                    dot(u+2,v+2,107)
            for u in (0,1,2,4):
                c=[100,104,109,103,104][u]
                if i!=1: box(u if i==0 else 15-u,0,1,16,c)
                if j!=1: box(0,u if not j else 15-u,16,1,c)
            if i==j==1:
                poly(103,7,0,15,7,7,15,0,7)
                poly(109,7,2,13,7,7,13,2,7)
                poly(107,7,4,11,7,7,11,4,7)
                box(7,7,2,2,104)
            save()
    for variant in range(4):
        for style in range(6):
            canvas(16,16)
            base=style*4*256
            for i in range(4):
                im.paste(Image.frombytes('P',(8,8),bytes(data[base+i*64:base+(i+1)*64])),(8*(i%2),8*(i//2)))
            if variant==0:
                for x,y in ((6,1),(2,5)):
                    box(x,y+1,6,8,83)
                    box(x,y,6,8,89)
                    box(x+1,y+1,4,1,86)
                    box(x+1,y+3,3,1,87)
                    box(x+1,y+5,4,1,87)
                box(12,11,2,3,87)
            if variant==1:
                for j in range(16):
                    for i in range(16):
                        if (i+j)%2 and i<j//2+4:
                            dot(i,j,160+j//4)
                        if (i+j)%2 and 15-i<j//2+4:
                            dot(i,j,164+j//4)
                for y in (4,9):
                    line(4,y+3,7,y,9)
                    line(7,y,10,y+3,9)
            if variant==2:
                box(2,2,12,12,84)
                box(2,2,12,1,88)
                for y in range(4,13,2):
                    box(3,y,10,1,10)
                for x in (4,11):
                    box(x,3,1,10,86)
            if variant==3:
                for y in range(16):
                    for x in range(16):
                        if x+y in (8,9,10,15,16,17,22,23,24) and (x+y*2)%3:
                            dot(x,y,8 if style in (2,3,5) else 104)
            save()
    # Alpha mask for the field of vision (tile 348).
    canvas(8,8,144)
    save()
    emit('map_tiles',data)

def actors():
    data=[]
    def save():
        data.extend(tiles(im))
    for kind,(shade,mid,light) in enumerate([(69,71,72),(5,6,8),(53,55,56),(19,22,23),(42,44,45)]):
        for facing in range(4): # right, down, left, up
            for step in range(2):
                canvas(16,16)
                box(2,12,12,3,10)
                box(4,6,8,9,10)
                box(4,13-step,3,2,4)
                box(9,13+step,3,2,4)
                box(2,6,12,6,10)
                box(3,6,10,5,shade)
                box(3,7,2,3,mid)
                box(11,7,2,3,mid)
                box(5,8,6,4,3 if kind<2 else mid)
                if kind<2: box(6,10,4,1,17 if kind==0 else 9)
                box(4,1,8,7,10)
                box(3,3,10,4,10)
                box(5,0,6,1,10)
                box(5,1,6,6,shade if kind<3 else 26)
                box(4,3,8,3,shade if kind<3 else 30)
                box(5,1,6,1,light if kind<3 else 28)
                box(4,2,6,2,mid if kind<3 else 27)
                side=facing in [0,2]
                if facing!=3:
                    x=7 if side else 5
                    box(x,4,6,3,10 if kind<3 else 30)
                    box(x,4,5,1,23 if kind==0 else 72 if kind==1 else 56 if kind==2 else 31)
                    if kind>=3:
                        dot(x+1,5,10)
                        dot(x+4,5,10)
                if kind<3:
                    if side:
                        box(6,8,10,3,10)
                        box(9,8,6,1,87)
                        box(5,8,4,3,mid)
                        box(11,10,2,1,30)
                    elif facing==1:
                        box(7,9,3,6,10)
                        box(8,9,1,5,87)
                    else:
                        box(11,1,2,8,10)
                        box(11,2,1,5,87)
                elif kind==4:
                    for i in [1,13]:
                        box(i,4,2,5,mid)
                        box(i,2,2,3,31)
                if facing==2:
                    im.paste(im.transpose(Image.Transpose.FLIP_LEFT_RIGHT))
                save()
    for symbol in 'v!?+*eotsx':
        canvas(16,16)
        if symbol=='v':
            for j in range(4):
                box(4+j,4+j,8-2*j,2,10)
                box(4+j,4+j,8-2*j,1,33)
        elif symbol in '!?+':
            box(4,1,8,10,10)
            letters(5,2,symbol,{'!':49,'?':17,'+':33}[symbol],6,True)
        elif symbol=='*':
            for j in range(4):
                line(1,1+j,14,14-j,22)
                line(14,1+j,1,14-j,22)
            box(5,5,6,6,23)
            box(6,6,4,4,1)
        elif symbol=='e':
            box(2,4,12,10,10)
            box(5,2,6,2,10)
            box(3,5,10,7,17)
            box(3,7,10,2,19)
            box(7,7,2,2,1)
        elif symbol=='o':
            for x in [3,9]:
                draw.ellipse((x-1,5,x+4,10),outline=10)
                draw.ellipse((x,5,x+4,9),outline=33)
            box(7,7,3,1,33)
        elif symbol=='t':
            for i in (1,11):
                box(i,7,4,1,33)
                box(7,i,1,4,33)
            dot(7,7,1)
        elif symbol=='s':
            box(3,6,10,6,10)
            box(4,6,8,4,54)
            box(6,4,4,3,10)
        elif symbol=='x':
            box(6,6,4,4,49)
            box(7,7,2,2,1)
        save()
    for stage in range(4):
        canvas(16,16)
        box(3,0,10,12,10)
        letters(5,1,'!',49 if stage<3 else 1,6,True)
        box(4,9,8,2,51)
        box(4,9,2*(stage+1),2,17 if stage<2 else 49)
        save()
    emit('sprites',data)

terrain()
actors()
