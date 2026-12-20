"""Pixel art authored on the GBA grid. Produces indexed ROM data, no asset dependencies."""
import math
# Core interface colors, then scene swatches. Slot zero is transparent on sprites.
palette = ("000000 09121d 0e1927 182739 24384a 40596a 829baa b0c2cd eff6f7 ffffff "
           "65e4c4 36ad9f 1c4548 f6cd85 f88c51 ff827e 703f53 b8a6fc 739ffc 83ccfc "
           "243b63 485579 f7bba0 934563 734056 312740 ffe4c7 934531 995b40 c98d6f "
           "302334 201e2e 22374b 426478 66629a").split()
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
def city():
    # Keep the central field clear for the wordmark and menu.
    begin(240,160,2)
    for x,y in [(32,44),(74,30),(159,51),(197,21),(52,18),(179,29)]:
        dot(x,y,6)
    for x,y in [(83,47),(152,19)]:
        box(x-2,y,5,1,5)
        box(x,y-2,1,5,5)
        dot(x,y,8)
    for i,(x,w,h) in enumerate([(0,16,42),(16,10,29),(26,13,19),(39,16,10),(55,8,4),
                                 (173,14,7),(187,9,17),(196,15,13),(211,14,31),(225,15,47)]):
        light=5 if i%3 else 11
        box(x,160-h,w,56,3)
        box(x+2,158-h,w-5,2,3)
        if h>30:
            box(x+5,149-h,1,11,4)
            dot(x+5,149-h,light)
        for j in range(3,h,6):
            box(x+3,160-h+j,2,2,light if (i+j)%5==0 else 4)
    for x,w,h in [(0,11,16),(12,13,21),(25,22,6),(184,27,5),(211,16,14),(228,12,27)]:
        box(x,160-h,w,30,1)
        box(x+3,163-h,w-6,1,4)
    emit("horizon")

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
    begin(214,21)
    # A single flat, tightly spaced wordmark with a quiet two-color split.
    x=0
    for ch in "SIGNAL FORGE":
        if ch==" ":
            x+=8
            continue
        for j,row in enumerate(letters[ch]):
            for i,v in enumerate(row):
                if v=='1':box(x+3*i,3*j,3,3,8 if x<109 else 10)
        x+=len(row)*3+2
    emit("logo")

def bot():
    # A smaller, two-tone version of the office companion.
    begin(46,42)
    line(23,11,28,2,6)
    disc(28,3,2,10)
    bevel(2,16,42,11,2,11)
    bevel(5,9,36,25,6,7)
    bevel(5,8,36,24,6,8)
    bevel(9,13,28,16,4,1)
    for x in (16,27):
        bevel(x,17,4,7,1,10)
    box(20,25,6,1,5)
    box(15,34,16,3,5)
    box(18,37,10,2,10)
    emit("mascot")

def lab():
    # Window view behind the desks. Keep a low horizon so actors stand out.
    begin(240,44,3)
    for y,c in enumerate(["1b3044","1e384b","244357","2b5164","36606d","496f76"]):
        box(0,y*5,240,5,rgb(c))
    disc(166,15,7,rgb("b1d9cd"))
    for x,y,w in [(6,9,18),(79,15,30),(154,18,18),(184,12,21)]:
        box(x,y,w,1,33)
    for i in range(22):
        x=i*11
        h=5+(i*13)%10
        box(x,31-h,10,h,4)
        if i%3==2:box(x+2,28-h,5,4,4)
        if i%4==0:box(x+3,34-h,2,2,6)
    box(0,29,240,15,3)
    for x in (25,88,149,212):
        box(x,0,2,30,3)
    box(0,30,240,2,1)
    box(0,35,240,9,4)
    box(0,40,240,4,3)
    emit("studio")

city();logo();bot();lab()
assert len(palette)<=256
def color(h):
    r,g,b=[int(h[k:k+2],16)//8 for k in (0,2,4)]
    return r|(g<<5)|(b<<10)
print('const unsigned short colors[256]={'+','.join(str(color(h)) for h in palette)+'};')
