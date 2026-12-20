"""Draw the game's original indexed pixel art. Uses only the standard library."""
from pathlib import Path
from math import sqrt
from random import Random
import struct

from scenery import district

colors = [
    '080e22', '101a36', '1c2a4e', '2b4069', '425c87', '7894b5', 'aac4e2', 'd2e7ff', 'f8ffff',
    '104256', '097276', '10b99e', '44f5bd', 'b4fff0',
    '743556', 'd2644d', 'ffa04a', 'ffdb61', 'fff3b0',
    '711c59', 'ba2968', 'f24983', 'ff91ab',
    '39256b', '6242ac', '9966fa', 'c8adff', '164879', '237ccc', '39d0fa', '95faff',
    '211838', '43335a', '795782', 'b485a4', 'ffe4d4',
    '505675', '838aa8', 'b4b6d2', 'dcdaec', '473234', '94533a', 'd58141', 'f59e50',
    '43306e','231d55','111533','592861','9d305f','df4772','ff8353','ffc06c',
    '3b2148', '70244d', '943659', '31536e', '345084', '769af8','fcc5ee', '06081a',
]
blob = bytearray()
defines = []

class Canvas:
    def __init__(self, w, h, c=0):
        self.w, self.h = w, h
        self.data = bytearray([c]) * (w * h)

    def p(self, x, y, c):
        if 0 <= x < self.w and 0 <= y < self.h:
            self.data[x+y*self.w] = c

    def box(self, x, y, w, h, c):
        for j in range(y, y+h):
            for i in range(x, x+w):
                self.p(i, j, c)

    def line(self, x, y, x2, y2, c, t=1):
        d = max(abs(x2-x), abs(y2-y), 1)
        for i in range(d+1):
            self.box(x+round((x2-x)*i/d), y+round((y2-y)*i/d), t, t, c)

    def disc(self, x, y, r, c, ry=None):
        ry = ry or r
        for dy in range(-ry, ry+1):
            v = round(r*sqrt(max(0, 1-(dy/(ry+0.3))**2)))
            self.box(x-v, y+dy, 2*v+1, 1, c)

    def soft(self, x, y, w, h, c, r=2):
        for j in range(h):
            k = max(0, r-j, r+j+1-h)
            self.box(x+k, y+j, w-k*2, 1, c)

    def paste(self, im, x, y, tint=0):
        for j in range(im.h):
            for i in range(im.w):
                c = im.data[i+j*im.w]
                if c:
                    self.p(x+i, y+j, tint or c)

    def outline(self, im, x, y, thickness=1, c=59):
        for j in range(-thickness, thickness+1):
            for i in range(-thickness, thickness+1):
                if abs(i)+abs(j) <= thickness:
                    self.paste(im, x+i, y+j, c)
        self.paste(im, x, y)

def put(name, data):
    blob.extend(b'\0' * (-len(blob) % 4))
    defines.append(f'#define {name} (graphics + {len(blob)})')
    blob.extend(data)

def rgb(hexcolor):
    return tuple(int(hexcolor[n:n+2], 16) for n in (0,2,4))

# Six skies, from violet dusk through dawn. The skyline on the title screen
# has additional layers, antennae, power cables and a striped setting sun.
skies = [
    ('171549','562675','f44c78','ff9d62'),
    ('261549','a63282','fb687f','ffc382'),
    ('163077','358ddd','39ccdd','7df2df'),
    ('1b1550','603680','e86458','ffcc58'),
    ('100e38','35216d','7c4bba','f7aaff'),
    ('095178','158999','50dba2','fff8b3'),
]
def skyline(district, title=False):
    h = 160 if title else 44
    out = Canvas(240,h)
    box, line, p = out.box, out.line, out.p
    rand = Random(503+district)
    pick = rand.randrange
    scheme = [rgb(c) for c in skies[district]]
    base = len(colors)
    for j in range(22):
        k, f = divmod(j, 7)
        col = [(x*(7-f)+y*f)//7 for x,y in zip(scheme[k], scheme[min(k+1,3)])]
        colors.append('%02x%02x%02x' % tuple(col))
    horizon = 88 if title else 39
    for y in range(h):
        box(0,y,240,1,base+min(y*22//horizon,21))
    for _ in range(105 if title else 40):
        x, y = pick(240), pick(horizon*2//3)
        p(x,y,rand.choice([22,58,57,57,26]))
    x = 120 if title else [179,165,198,157,-50,-50][district]
    r = 40 if title else 13
    cy = 51 if title else [20,23,12,19,23,23][district]
    for y in range(-r,r+1):
        half = round(sqrt(r*r-y*y))
        if district != 2 and y>0 and y%max(4,r//5)<1+y//13:
            continue
        box(x-half,cy+y,1+half*2,1,13 if district==2 else 18 if y<-r//2 else 17 if y<-r//5 else 51 if y<0 else 50 if y<r//3 else 49)
    for _ in range(24 if title else 10):
        x,y = pick(240),pick(horizon//3,horizon-1)
        c = base+min(21,y*22//horizon+2)
        box(x-12,y,pick(9,35),1,c)
        box(x-4,y-1,pick(3,13),1,c)
    for layer in range(3 if title or district in (0,1) else 0):
        x = -4
        while x<240:
            w = pick(8,21) if title else pick(5,14)
            y = (pick(52,78)+10*layer+min(x+2,240-x)//6 if title else pick(14,32)+layer*5)
            wall, edge, glass = [(47,48,[49,54,50]),(45,44,[24,56,49,16]),(46,23,[56,4,21,29,16])][layer]
            box(x,y,w,h-y,wall)
            box(x,y,w,1,edge)
            box(x,y,2,h-y,edge)
            if pick(3)==0:
                box(x+2,y-3,w-4,3,wall)
                box(x+3,y-6,1,6,wall)
                p(x+3,y-6,21)
            for yy in range(y+3,h,4 if title else 3):
                for xx in range(x+3,x+w-1,4 if title else 3):
                    if pick(5)<2:
                        box(xx,yy,2,2 if title else 1,rand.choice(glass))
            if layer>0 and pick(3)==0:
                box(x+w-2,y+1,1,pick(3,16),rand.choice([21,50,29]))
            x += w+pick(3)
    if title:
        for x,y,w in [(0,50,21),(214,42,26),(39,74,15),(180,69,16),(22,104,29),(193,116,24)]:
            box(x,y,w,160,1)
            box(x+1,y+2,w-4,160,45)
            box(x+4,y-4,w-10,5,1)
            box(x+w//2,y-19,1,19,1)
            box(x+w//2-2,y-10,5,2,1)
            box(x+w//2,y-20,1,2,22)
            box(x,y,w,1,25)
            for yy in range(y+5,160,5):
                for xx in range(x+3,x+w-4,5):
                    box(xx,yy,3,2,rand.choice([45,45,24,44,21,16,28]))
            box(x+2,y+4,1,21,21)
            box(x+3,y+4,1,21,22)
        for x,side in [(13,1),(227,-1)]:
            for j in [0,5]:
                for i in range(82):
                    p(x+side*i,26+j+i-(i*i//120),0)
            box(x-1,23,3,51,0)
            box(x-6,26,13,2,0)
            box(x-4,32,9,1,0)
            box(x-1,20,3,3,20)
            p(x,21,22)
        for x in range(0,240,3):
            box(x, pick(132,145), 3,30,0)
        box(0,147,240,13,0)
        for x in (11,43,63,181,212,224):
            box(x,139,1,6,1)
    return out

def mascot():
    im = Canvas(82,65)
    b, d, l, s = im.box, im.disc, im.line, im.soft
    # The coiled headset lead and its little jack.
    for c,t in [(59,5),(24,3),(26,1)]:
        for a in range(32):
            x = 44+a
            y = 32+round(15*(1-(a/16-1)**2))
            im.box(x-t//2,y-t//2,t,t,c)
    s(70,25,10,11,59,2)
    b(72,25,6,9,21); b(73,26,2,5,22)
    b(74,18,3,7,17); b(74,19,1,4,18); b(74,22,3,1,15)
    # Headband.
    d(38,25,24,59,24); d(38,25,22,24,22); d(38,25,19,59,19)
    b(30,3,13,1,26)
    # A loose, scalloped sheet.
    for c,o in [(59,2),(28,0),(11,-1),(12,-3)]:
        d(38,29,20+o,c,20+o)
        s(18-o,27,41+o*2,19+o,c,3)
        for x,y,r in [(19,46,7),(28,51,8),(42,52,7),(54,49,6)]:
            d(x,y,r+o,c)
    s(20,12,36,33,13,11); s(22,12,31,26,8,9)
    b(28,10,17,2,13)
    # Navy face and teal LEDs.
    s(24,19,32,20,11,6); s(25,18,32,20,1,6); s(27,20,28,15,59,4)
    b(31,20,17,1,3)
    for x in [32,46]:
        s(x,24,5,9,10,1); s(x+1,24,3,8,12,1); b(x+1,24,3,3,13)
        b(x-3,32,3,1,21)
    b(40,32,4,1,12); b(39,31,1,1,12); b(44,31,1,1,12)
    # Headphone cups and ear pads.
    for x in [12,57]:
        s(x-1,21,10,21,59,3); s(x,23,8,17,20,2)
        s(x+1,23,6,13,21,2); b(x+2,23,4,2,22)
        b(x+2,27,1,7,58); b(x+5,28,1,6,19)
    # Controller and hands.
    s(25,40,35,18,59,4); s(27,41,31,14,15,3); s(27,41,31,11,17,3)
    b(30,41,25,1,18); b(34,43,3,8,1); b(31,46,9,3,1)
    b(35,44,1,2,5); b(32,47,2,1,5)
    d(48,48,2,20); d(53,45,2,20); b(47,47,2,1,22); b(52,44,2,1,22)
    for x in [24,59]:
        d(x,50,6,59,6); d(x,50,5,12,5); d(x,49,4,8,4)
    return im

# Lettering drawn in a 10-row grid, extruded and sheared for the title.
def logo():
    glyph = {
        'G':[126,255,231,224,239,239,231,231,255,126],
        'H':[231,231,231,231,255,255,231,231,231,231],
        'O':[126,255,231,231,231,231,231,231,255,126],
        'S':[127,255,224,224,254,127,7,7,255,254],
        'T':[255,255,60,60,60,60,60,60,60,60],
        'L':[224,224,224,224,224,224,224,224,255,255],
        'I':[7]*10,
        'N':[231,247,247,255,255,255,239,239,231,231],
        'K':[231,231,238,252,248,252,254,238,231,231],
    }
    im = Canvas(226,30)
    x = 0
    for i,ch in enumerate("GHOSTLINK"):
        w = 3 if ch=='I' else 8
        for y,bits in enumerate(glyph[ch]):
            for j in range(w):
                if not bits & (1<<(w-1-j)): continue
                for a in range(3):
                    yy = y*3+a
                    white = [8,8,8,8,8,7,7,7,6,6]
                    green = [13,12,12,12,12,11,11,11,11,10]
                    c = (white if i<5 else green)[y]
                    im.box(x+j*3+(29-yy)//4, yy,3,1,c)
        x+=w*3+2
    out = Canvas(240,42)
    x = (240-x-6)//2
    for y,c in [(9,59),(8,59),(7,24),(6,23),(5,23),(4,23),(3,59)]:
        out.outline(im,x,y,2,c)
    # A fine specular edge along the top of each letter.
    for j in range(im.h):
        for i in range(im.w):
            off = j*im.w+i
            if im.data[off] and (j==0 or not im.data[off-im.w]):
                im.data[off] = 8
    out.paste(im,x,3)
    return out

# Palette index zero is transparent for sprites.
title = skyline(0,True)
title.paste(logo(),0,71)
put("CITY",title.data)
put("SKIES", b"".join(district(skyline(z), z) for z in range(6)))
put("GHOST",mascot().data)

def scanner():
    """Backlight and a concentric scanner dial behind the console portrait."""
    im = Canvas(100,56,1)
    for y in range(56):
        for x in range(100):
            r = round(sqrt((x-50)**2+(y-27)**2))
            color = 1 if r>46 else 2 if r>36 else 3 if r>23 else 27
            if r in (22, 31):
                color = 4 if r==22 else 56
            elif x%6==2 and y%6==3:
                color = 4 if r<35 else 3
            im.p(x,y,color)
    im.disc(50,50,29,1,3)
    im.disc(50,50,25,10,2)
    im.disc(50,49,25,9,2)
    im.disc(50,49,21,1,2)
    return im.data


put("SCANNER",scanner())


def hardware(i):
    im = Canvas(80,52)
    b, s, d, l = im.box, im.soft, im.disc, im.line
    def case(x,y,w,h,c,shade,highlight,r=3):
        s(x,y,w,h,shade,r)
        s(x,y,w,h-3,c,r)
        b(x+r,y,w-r*2,1,highlight)
        b(x+1,y+r,1,h-2*r-2,highlight)
    def screen(x,y,w,h,bezel=1,glass=27,shine=28):
        s(x,y,w,h,bezel,1)
        b(x+2,y+2,w-4,h-4,glass)
        b(x+2,y+h-3,w-4,1,shine)
        for j in range(h-5):
            b(x+4+(h-j)//2,y+2+j,3,1,shine)
            b(x+9+(h-j)//2,y+2+j,1,1,shine)
    def pad(x,y,t=2):
        b(x-4,y-1,9,3,t); b(x-1,y-4,3,9,t)
        b(x-3,y-1,2,1,5); b(x-1,y-3,1,3,5)
    def buttons(x,y,c=20,r=2):
        for dx,dy in [(0,0),(6,-3)]:
            d(x+dx,y+dy+1,r,31); d(x+dx,y+dy,r,c); b(x+dx-1,y+dy-1,2,1,22)
    def quad(x,y,cols):
        for dx,dy,col in zip([-3,0,3,0],[0,-3,0,3],cols):
            d(x+dx,y+dy,1,col)
    def vents(x,y,n,w=1,h=5):
        for k in range(n): b(x+k*(w+1),y,w,h,1)
    def lead(x,y,x1,y1):
        for k in range(x1-x+1):
            b(x+k,round(y+(y1-y)*k/(x1-x)+7*(1-(2*k/(x1-x)-1)**2)),2,2,59)
    if i in [0,4,8]:
        c,sh,hi = [(39,37,8),(38,36,7),(25,24,26)][i//4]
        if i==4:
            case(24,5,32,43,c,sh,hi,3)
            screen(26,7,28,21,2,55,6)
        else:
            case(23,2,34,48,c,sh,hi,4)
            screen(26,6,28,22,36 if i==0 else 1,11 if i==8 else 10,13 if i==8 else 12)
        b(27,14,1,2,21); b(30,29,8,1,sh)
        pad(31,35); buttons(44,36,20 if i==0 else 2)
        for x in [35,41]: l(x,43,x+3,42,36)
        for x in [48,50,52]: l(x,41,x+1,44,sh)
        if not i: b(28,7,15,1,20); b(30,4,4,1,37)
    elif i in [1,5]:
        case(3,12,55,27,36,1,37)
        s(5,12,50,18,2,2); vents(8,13,23,1,8)
        b(6,23,49,5,4); b(20,23,21,5,0); b(22,25,17,1,36)
        for x in [9,14,45,50]: b(x,22,2,5,38); b(x,22,2,2,8)
        b(4,30,53,6,41 if i==1 else 36)
        b(4,30,53,1,42 if i==1 else 8); b(6,34,41,1,40 if i==1 else 4)
        if i==5:
            for j,col in enumerate([21,16,17,12,29]):
                b(32+3*j,30,3,5,col)
        lead(38,38,64,32)
        case(53,28,23,14,3,1,36); d(58,32,2,21); d(66,34,6,1,4)
        b(64,18,5,17,0); b(65,18,1,12,36); s(63,16,7,5,2,2); b(64,17,4,1,37)
    elif i in [2,6]:
        case(7,6,56,30,39 if i==2 else 3,37 if i==2 else 1,8 if i==2 else 36,2)
        b(7,21,56,3,1); b(13,9,44,10,38 if i==2 else 1)
        b(13,10,44,8,39 if i==2 else 2); b(26,16,15,2,37 if i==2 else 0)
        b(45,6,12,30,2); vents(46,6,6,1,12)
        b(10,27,3,2,21); b(15,27,6,3,36); b(22,27,6,3,36)
        if i==6: b(7,21,56,2,21); b(14,9,23,2,21)
        lead(22,36,48,31); case(37,29,35,17,39,37,8,1)
        b(39,31,31,12,1); pad(45,37,36); b(51,37,7,2,37)
        d(62,38,2,21); d(68,38,2,21)
    elif i in [3,7,12,19,20]:
        y = 12 if i==20 else 8
        h = 26 if i==20 else 37
        c,sh,hi = {7:(2,1,36),12:(25,23,26),19:(2,36,6),20:(38,36,8)}.get(i,(4,1,36))
        case(3,y,74,h,c,sh,hi,10 if i in [12,19] else 6)
        if i==12:
            b(15,7,50,2,c); b(14,41,52,4,0)
            s(18,6,44,39,c,5); b(23,6,34,1,26); b(25,43,30,2,24)
            for x in [10,58]: b(x,8,12,3,38)
        screen(20,y+3,40,h-8,1,27,28); pad(12,24)
        if i==19:
            quad(68,24,[7,6,6,6])
            b(9,32,8,7,2); d(13,35,3,36)
            b(24,38,32,2,36)
        else: buttons(64,26,37 if i in [12,20] else 21)
        if i!=20:
            if i!=19:
                vents(63,33,5,1,4); b(10,34,5,2,37); b(10,37,5,1,37)
            b(20,14,1,2,12)
        if i==7:
            for k,col in enumerate([21,17,12]): b(7,13+k,9,1,col)
        if i==3:
            b(9,13,5,2,16); b(65,13,5,2,16)
            b(20,10,40,1,36)
            for k in range(3): b(64,30+3*k,7,1,2)
            for k in range(5): b(24+k*7,38,4,1,16)
    elif i in [9,13,14,15]:
        c,sh,hi = (4,1,36) if i==13 else (38,36,7) if i==14 else (39,37,8)
        case(11,6,53,34,c,sh,hi,6 if i==13 else 3)
        b(12,29,51,2,sh)
        if i in [9,13]:
            s(20,9,36,12,sh,5); s(21,10,34,10,c,5)
            b(25,13,25,4,sh); b(26,14,23,2,1)
            if i==9:
                for x in [18,49]: b(x,22,7,5,24); b(x,22,7,2,25)
                b(29,21,16,6,37); b(30,22,14,1,7)
                b(17,32,17,5,1); b(38,32,17,5,1)
            else:
                s(27,20,20,7,1,2); b(29,22,16,2,4)
                for x in [18,29,40,51]: d(x,33,3,0); b(x-1,33,3,1,36)
                b(37,26,2,2,21)
        else:
            d(37,18,18,sh,11); d(37,17,17,c,10)
            d(15,24,3,sh,2); d(59,24,3,sh,2)
            d(15,23,3,7,2); d(59,23,3,7,2)
            if i==15: d(37,17,4,16,3); d(37,17,2,39,1)
            else:
                b(36,13,3,8,21); b(39,14,2,4,20); b(33,19,3,2,17)
                b(39,19,4,2,11); vents(12,9,3,1,10); vents(57,9,3,1,10)
            for x in ([18,29,40,51] if i==15 else [17,39]): b(x,32,9 if i==15 else 18,5,3)
        lead(23,37,50,35)
        s(41,33,34,12,sh,4)
        for x in [47,68]:
            d(x,40,7,sh); d(x,39,6,c)
        b(48,34,19,9,c); pad(48,39)
        quad(67,39,[24,25,21,12]); b(56,39,4,1,36)
        if i==13: s(55,39,6,11,sh,2); d(58,40,3,37)
    elif i in [10,11]:
        case(5,8,57,31,3,1,36,6)
        d(31,22,21,1,13); d(31,21,19,2,11)
        b(14,18,35,6,0); b(16,19,31,1,36)
        b(8,29,7,4,20); b(54,26,4,2,21)
        if i==11:
            b(23,9,21,11,36); b(24,10,19,8,1); b(28,12,12,2,21)
        else: b(22,25,18,1,37); b(23,26,15,1,36)
        lead(15,35,50,34)
        s(39,29,37,13,1,5)
        for x in [46,69]: d(x,39,7,2)
        s(42,30,31,9,3,4); pad(47,36,1)
        for k in range(3): d(61+4*k,37-k,2,21 if i==11 else 1)
        if i==11: b(52,37,12,11,36); vents(54,39,3,2,7)
    elif i==17:
        s(31,2,26,12,24,4); s(34,4,20,8,0,3)
        case(18,8,45,37,24,23,26,3)
        b(20,9,41,15,25); d(40,16,15,1,7)
        d(40,15,12,2,5); b(34,15,13,1,36)
        b(20,25,41,12,37); b(20,25,41,1,7)
        for x in [25,35,45,55]: d(x,31,4,1); d(x,31,2,3)
        b(24,39,13,2,1); b(43,39,13,2,1)
    elif i==21:
        s(18,39,40,10,36,3); b(19,40,38,4,37)
        b(27,5,23,39,38); b(27,5,9,39,8)
        for k in range(16): l(36+k,5-k//4,36+k,43-k//4,39 if k<2 else 38)
        b(30,11,3,25,29); b(31,12,1,23,1); b(29,7,2,2,12)
        case(57,15,10,32,39,37,8,2); pad(62,22); d(62,29,2,8)
        b(59,37,6,1,37); b(59,40,3,1,29)
    else:
        c,sh,hi = {16:(28,27,29),18:(38,36,8),22:(8,38,7),23:(21,19,22)}[i]
        x = 22 if i==16 else 13
        w = 80-2*x
        case(x,2,w,25,c,sh,hi,3); case(x,25,w,25,c,sh,hi,3)
        screen(x+4 if i!=18 else 23,4,w-8 if i!=18 else 34,19)
        b(x+5,25,w-10,2,sh); pad(x+7,36)
        if i==16: buttons(46,38,38); b(36,41,9,2,36)
        else:
            screen(26,28,28,18,36,28,29); quad(60,36,[36]*4)
            if i==23: d(20,32,3,38); pad(20,41)
            b(59,44,4,1,36); b(65,28,1,3,12)
            for xx in [17,61]: vents(xx,12,2,1,3)
    # Add a narrow rim light to the upper left edges of dark hardware.
    rim = {1: 4, 2: 55, 3: 5, 4: 6, 24: 25, 25: 26, 36: 37, 38: 7}
    for y in range(1,51):
        for x in range(1,79):
            pos = 80*y+x
            col = im.data[pos]
            if col in rim and not (im.data[pos-1] and im.data[pos-80]):
                im.p(x, y, rim[col])
    framed=Canvas(80,52)
    framed.outline(im,0,0)
    return framed.data

put('HARDWARE',b''.join(hardware(i) for i in range(24)))

# 5x7 terminal typeface. Each horizontal row occupies five bits.
glyphs = {
'A':'0e11111f111111','B':'1e11111e11111e','C':'0f10101010100f','D':'1e11111111111e',
'E':'1f10101e10101f','F':'1f10101e101010','G':'0f10101711110f','H':'1111111f111111',
'I':'0e04040404040e','J':'0702020212120c','K':'11121418141211','L':'1010101010101f',
'M':'111b1515111111','N':'11191915131311','O':'0e11111111110e','P':'1e11111e101010',
'Q':'0e11111115120d','R':'1e11111e141211','S':'0f10100e01011e','T':'1f040404040404',
'U':'1111111111110e','V':'11111111110a04','W':'1111111515150a','X':'11110a040a1111',
'Y':'11110a04040404','Z':'1f01020408101f','0':'0e11131519110e','1':'040c040404040e',
'2':'1e01010e10101f','3':'1e01010e01011e','4':'02060a121f0202','5':'1f10101e01011e',
'6':'0e10101e11110e','7':'1f010204080808','8':'0e11110e11110e','9':'0e11110f01010e',
'.':'00000000000c0c',',':'00000000000c08',':':'000c0c000c0c00','!':'04040404040004',
'$':'040f140e051e04','?':'0e110102040004','-':'0000001f000000','+':'0004041f040400',
'/':'01010204081010','>':'00080402040800','<':'00020408040200','=':'00001f001f0000',
"'":'04040800000000','*':'0004150e150400','%':'18190204081303','|':'04040404040404',
'(':'02040808080402',')':'08040202020408','#':'0a0a1f0a1f0a0a','_':'0000000000001f',
}
put('FONT',b''.join(bytes.fromhex(glyphs.get(chr(c),'00'*7)) for c in range(32,96)))
assert len(colors)<=256
put('PAL', b''.join(struct.pack('<H',(r>>3)|((g>>3)<<5)|((b>>3)<<10)) for r,g,b in map(rgb,colors+['000000']*(256-len(colors)))))
Path('build/graphics.bin').write_bytes(blob)
Path('build/assets.h').write_text('extern const unsigned char graphics[];\n'+'\n'.join(defines)+'\n')
