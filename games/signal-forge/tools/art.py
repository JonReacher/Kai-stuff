"""Pixel art authored on the GBA grid. Produces indexed ROM data, no asset dependencies."""
import math, random, sys
random.seed(17)
# Core interface colors, then scene swatches. Slot zero is transparent on sprites.
palette = "000000 0b1026 111934 19244a 293862 425586 7486af aabbdd e4f2ff ffffff 41f3d2 1caaa8 116277 ffd166 ff903e f95775 974872 b187ff 628cff 68d5ff 4154a5 633e88 ffab91 b85c84 7e375d 491e4a ffecba 973f33 c46132 e89053 3d253f 2d1c39 194467 338099 8853bb".split()
def rgb(c):
    if c not in palette: palette.append(c)
    return palette.index(c)
def begin(w,h,c=0):
    global pix,W,H
    W,H=w,h
    pix=[[c]*w for _ in range(h)]
def dot(x,y,c):
    if 0<=x<W and 0<=y<H: pix[y][x]=c
def box(x,y,w,h,c):
    for j in range(y,y+h):
        for i in range(x,x+w): dot(i,j,c)
def bevel(x,y,w,h,n,c):
    for j in range(h):
        k=max(n-j,n+j-h+1,0)
        box(x+k,y+j,w-2*k,1,c)
def disc(x,y,r,c):
    for dy in range(-r,r+1):
        dx=round(math.sqrt(r*r-dy*dy))
        box(x-dx,y+dy,dx*2+1,1,c)
def line(x,y,X,Y,c):
    n=max(abs(X-x),abs(Y-y),1)
    for i in range(n+1):dot(x+round((X-x)*i/n),y+round((Y-y)*i/n),c)
def emit(name):
    print(f'const unsigned char {name}[{W*H}] __attribute__((aligned(4)))={{')
    for row in pix:print(','.join(map(str,row))+',')
    print('};')
def grad(y0,y1,c,d,step=2):
    a,b=([int(k[i:i+2],16) for i in (0,2,4)] for k in (c,d))
    for y in range(y0,y1):
        f=(y-y0)//step*step/(y1-y0)
        box(0,y,W,1,rgb(''.join('%02x'%round(i*(1-f)+j*f) for i,j in zip(a,b))))
def star(x,y,c):
    box(x-1,y,3,1,c);box(x,y-2,1,5,c);dot(x,y,9)
def city():
    begin(240,160)
    grad(0,45,'282254','9252a0')
    grad(45,100,'9252a0','ff9476')
    grad(100,143,'ff9476','ffe194')
    for i in range(86):
        dot(random.randrange(240),random.randrange(58),random.choice([7,8,17,34]))
    for x,y in [(7,21),(132,11),(81,73),(235,34),(153,49),(199,8)]:star(x,y,26)
    disc(169,96,33,rgb('fc8d82'));disc(169,96,29,13);disc(169,94,26,26)
    for i in range(6):box(140,94+5*i,60,1+i//3,22)
    for i in range(40):
        x,y=random.randrange(255),random.randrange(45,130)
        col=23 if y<80 else 22
        for j in range(3):
            box(x-j*7,y+j*2,random.randrange(12,44),2,col)
        box(x-25,y+6,42,1,22 if y<80 else 13)
    # Port Ember's receding towers and lit windows
    for layer,(base,c,side,lit) in enumerate([(120,16,23,22),(136,21,16,14),(158,3,25,15),(190,1,2,11)]):
        x=-5
        while x<240:
            w=random.randrange(6,16)+layer*3
            y=base-random.randrange(6,35)-int(max(0,abs(x-128)-52)*.32)
            if layer>1:y-=random.randrange(18)
            box(x,y,w,160,c);box(x+w-3,y,3,160,side);box(x+3,y-3,w//2,3,c)
            if random.randrange(3)==0:
                box(x+5,y-13,1,14,c);dot(x+5,y-13,15)
            for j in range(y+3,160,5):
                for k in range(x+2,x+w-3,4):
                    if random.randrange(4)==0:box(k,j,2,2,random.choice([side,lit,13]))
            x+=w+random.randrange(3)
    # Cable, pylons, sky train
    for x in range(240):
        y=125-(x-120)**2//630
        dot(x,y,2);dot(x,y+2,2)
    for x in (12,221):
        box(x,95,3,55,2);box(x-3,98,10,2,2);dot(x+1,94,15)
    box(0,143,240,3,1);box(0,143,240,1,16)
    box(0,146,240,14,1)
    emit('horizon')

letters={
'S':["011111","110000","110000","011110","000011","000011","111110"],
'I':["111","111","111","111","111","111","111"],
'G':["011111","110000","110000","110111","110011","110011","011111"],
'N':["110011","111011","111011","111111","110111","110111","110011"],
'A':["011110","110011","110011","111111","110011","110011","110011"],
'L':["11000","11000","11000","11000","11000","11000","11111"],
'F':["111111","110000","110000","111110","110000","110000","110000"],
'O':["011110","110011","110011","110011","110011","110011","011110"],
'R':["111110","110011","110011","111110","111100","110110","110011"],
'E':["111111","110000","110000","111110","110000","110000","111111"]}
def logo():
    begin(159,84)
    for word,ox,oy,w,cols in [('SIGNAL',9,3,4,[9,8,19,18]),('FORGE',4,41,4,[26,13,14,15])]:
        for dy,r,c in [(6,3,1),(4,2,21),(2,2,1),(0,2,1),(0,0,0)]:
            x=ox
            for ch in word:
                for j,row in enumerate(letters[ch]):
                    for i,v in enumerate(row):
                        if v=='0':continue
                        for u in range(4):
                            yy=j*4+u
                            col=c or cols[0 if yy<2 else 1 if yy<14 else 2 if yy<26 else 3]
                            box(x+i*w-r+(28-yy)//4,oy+yy+dy-r,w+2*r,1+2*r,col)
                x+=len(row)*w+4
    emit('logo')

def bot():
    begin(70,84)
    # Whip antenna and segmented arms.
    line(38,21,46,6,1);line(39,21,47,6,1);line(40,21,48,6,8)
    disc(48,6,5,1);disc(48,6,3,15);box(46,4,2,2,26)
    for x,y in [(8,47),(57,53)]:
        bevel(x-3,y-2,14,19,4,1);bevel(x,y+1,9,12,2,14);box(x+1,y+1,7,3,13)
        box(x+1,y+10,7,2,28);box(x+2,y+14,5,2,6)
    bevel(17,44,36,31,8,1);bevel(20,48,30,24,7,6)
    bevel(21,47,27,21,6,8);bevel(21,48,22,15,4,9)
    bevel(25,54,17,10,2,2);box(27,56,13,5,11);box(27,56,10,3,10)
    box(42,65,3,2,15);box(25,73,20,4,1);box(28,74,14,2,19)
    for x in (28,35,42):box(x,78,2,4-(x==28)*2,10)
    # Head, ear protectors, visor and reflections.
    bevel(6,12,55,44,10,1);bevel(8,14,51,39,9,6)
    bevel(8,14,49,35,8,8);bevel(10,14,42,29,7,9)
    bevel(1,25,10,20,3,1);box(3,29,6,12,14)
    bevel(9,21,42,28,7,1);bevel(11,23,38,23,6,32)
    bevel(12,26,36,20,5,2);bevel(13,29,34,16,4,1)
    line(15,27,24,27,19);line(14,28,19,28,33)
    for x in (19,35):
        bevel(x-1,29,7,11,2,12);bevel(x,29,5,10,2,10);box(x+1,30,3,2,9)
    box(27,40,5,1,11);dot(26,39,10);dot(32,39,10)
    for x in (15,40):box(x,40,3,2,15)
    bevel(50,22,17,26,5,1);bevel(52,24,13,22,4,28)
    bevel(52,24,13,18,4,14);box(54,25,8,3,13)
    bevel(55,29,8,11,2,1);box(57,31,4,7,13)
    box(31,14,8,5,14);box(33,14,6,3,13);box(47,17,3,2,7)
    emit('mascot')
def lab():
    begin(240,66,3)
    # Tall windows overlooking the harbor
    grad(0,22,'464994','f58894')
    grad(22,42,'f58894','ffcc82')
    disc(168,22,10,26)
    for i in range(30):
        x=random.randrange(240);y=random.randrange(10,32)
        box(x,y,random.randrange(6,25),1,22)
    for i in range(2):
        for x in range(-1,240,9):
            y=random.randrange(16,32)+i*10
            c=21 if i==0 else 3
            box(x,y,8,42-y,c);box(x+2,y-2,4,3,c)
            for j in range(y+2,42,4):
                if random.randrange(2):box(x+2,j,3,1,22 if not i else 17)
    for x in range(0,241,40):
        box(x-2,0,4,43,2);box(x+1,0,1,43,20)
        line(x+5,16,x+18,3,17);line(x+5,21,x+22,4,17)
    box(0,0,240,3,2);box(0,3,240,1,4)
    box(0,39,240,3,2);box(0,39,240,1,6);box(0,42,240,24,4)
    box(0,48,240,18,30)
    for y in range(49,66,4):
        box(0,y,240,3,5 if y<55 else 4)
        for x in range((y*7)%21,240,24):box(x,y,1,3,3)
    for x in (35,111,188):
        box(x,0,1,10,1);bevel(x-5,7,11,5,2,1);box(x-4,11,9,2,26)
        box(x-2,13,5,1,13)
    # Cable runs and hanging sign
    for i in range(72):
        dot(168+i,2+i*(72-i)//153,1);dot(168+i,2+i*(72-i)//99,3)
    box(8,10,20,16,1);box(9,11,18,14,3)
    for i in range(3):box(12+i*5,20-i*3,3,2+i*3,10)
    emit('studio')

city();logo();bot();lab()
assert len(palette)<=256
def color(h):
    r,g,b=[int(h[k:k+2],16)//8 for k in (0,2,4)]
    return r|(g<<5)|(b<<10)
print('const unsigned short colors[256]={'+','.join(str(color(h)) for h in palette)+'};')
