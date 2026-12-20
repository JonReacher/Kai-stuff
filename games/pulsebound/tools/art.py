"""Paint the 240x160 backdrops, lettering and sprites directly on the cartridge grid."""
from math import sin, cos, sqrt, pi
from pathlib import Path
import random
from PIL import Image, ImageDraw, ImageFilter, ImageChops

out = Path("build")
out.mkdir(exist_ok=True)
rng = random.Random(233)
roll = rng.randrange
pick = rng.choice
# Index 0 is transparent in sprites. Backgrounds are always opaque.
colors = dict(
    CLEAR='000000', INK='09091b', DARK='10102a', PANEL='19163a', EDGE='393069',
    SLATE='5a5490', MIST='a69dd5', PALE='d8d4ff', WHITE='fffbff',
    PINE='124454', JADE='16846a', LEAF='4fca48', LIME='adff36', GLOW='edff9c',
    PLUM='41207c', GRAPE='6938bf', IRIS='9860fc', LILAC='d19aff',
    ROSE='ff5690', RED='be2a62', WINE='631b52', BLUSH='ffabbe',
    OCHRE='a14740', AMBER='ff952f', GOLD='ffdc4c', CREAM='fff6b3',
    NAVY='15406a', OCEAN='196dbc', AZURE='4aa2fc', CYAN='59ecff', ICE='baffff')
def color(h):
    if isinstance(h,int): return h
    if h in colors: return list(colors).index(h)
    if h not in colors.values(): colors['C'+str(len(colors))] = h
    return list(colors.values()).index(h)

def surface(w=240,h=160,base=0):
    global im, d
    im=Image.new('L',(w,h),color(base))
    d=ImageDraw.Draw(im)
    return im

def pix(x,y,c): d.point((int(x),int(y)), color(c))
def ln(x,y,X,Y,c): d.line((int(x),int(y),int(X),int(Y)),color(c))
def box(x,y,X,Y,c): d.rectangle((x,y,X,Y),color(c))
def poly(c,*p): d.polygon(p,color(c))
def star(x,y,r,c,f):
    ln(x-r+1,y,x+r-1,y,c)
    ln(x,y-r,x,y+r,c)
    pix(x,y,f)

def gradient(steps,n):
    for (a,h),(b,k) in zip(steps,steps[1:]):
        if n<=b:
            f=max(0,(n-a)/(b-a))
            return color(''.join(f'{int(v*(1-f)+u*f):02x}' for v,u in zip(bytes.fromhex(h),bytes.fromhex(k))))
    return color(steps[-1][1])

def sky():
    steps=[(0,'0d0d30'),(26,'26175f'),(57,'502191'),(80,'a837c5'),(101,'f75c99'),(116,'ffab85')]
    for y in range(160):
        c=gradient(steps, y//3*3)
        ln(0,y,239,y,c)
        if y%3==0:
            for x in range((y//3)%2,240,2): pix(x,y,gradient(steps,y//3*3-3))
    # Shredded ribbons of nebula and thin bands of cloud
    for x0,y0,length,cs in [(7,54,90,['492087','602597','7533a9']),
                           (48,31,70,['351c73','402183','542997']),
                           (143,52,84,['522193','7226b4','9439c1'])]:
        for i in range(480):
            x=x0+roll(-length,length)
            v=rng.gauss(0,6)
            y=y0-x*.27+v+sin(x*.09)*2
            c=cs[0 if abs(v)>4 else roll(3)]
            ln(x,y,x+roll(1,8),y-1,c)
    for i in range(260):
        x=roll(240)
        y=roll(68,115)
        ln(x,y,x+roll(1,24),y,gradient(steps, y+roll(-3,4)*3))
    for i in range(345):
        x,y=roll(240),roll(103)
        pix(x,y,pick(['IRIS','GRAPE','LILAC','IRIS','GRAPE','PALE']))
    for x,y in [(28,15),(65,33),(147,15),(153,45),(41,77),(230,62),(75,7),(9,45),(176,8)]:
        star(x,y,2,'LILAC','WHITE')
    for x,y in [(15,34),(48,16),(163,28),(69,43),(202,77)]:
        ln(x,y,x+19,y-9,'GRAPE')
        ln(x,y,x+11,y-5,'IRIS')
        ln(x,y,x+4,y-2,'PALE')
        pix(x,y,'WHITE')

def planet(cx,cy,r):
    # Ring plane is tilted across the light side of the moon.
    def rings(side):
        for y in range(-28,29):
            for x in range(-55,56):
                u,v=.93*x-.37*y,.37*x+.93*y
                if (v>0)!=side: continue
                a=sqrt(u*u+v*v*35)
                if a<33 or a>54 or (45<a<48): continue
                c='8749dc' if a<37 or a>51 else 'e182ff' if a<41 else 'fcbbff'
                if not side and x<0: c='8b4ad7'
                if a<34 or a>53: c='6a3bb9'
                pix(cx+x,cy+y,c)
    rings(False)
    pal=['301978','452199','6027ba','8339da','ac53fc','e080ff','ffb8ff','ffe1ff']
    for y in range(-r,r+1):
        for x in range(-r,r+1):
            a=sqrt(y*y+x*x)/r
            if a>1: continue
            z=sqrt(1-a*a)
            v=(-.7*x-.62*y)/r-.16*z
            t=int((y+x*.28+6*z+1.8*sin(x/11)))
            band=sin(t*.73)+.45*sin(t*1.9)
            level=3.1+3.7*v+.7*band+((x+y)%2)*.28
            if a>.94 and v>0: level+=1.2
            if a>.97: level=7 if v>.06 else 3
            pix(cx+x,cy+y,pal[min(7,max(0,int(level)))])
    rings(True)

def mountains(base,tint,highlight,amplitude):
    points=[(x,base+roll(-9,10)-int(amplitude*abs(x-120)/120)) for x in range(-4,253,8)]
    poly(tint,*points,(250,159),(-4,159))
    for (x,y),(u,v) in zip(points,points[1:]):
        if y>v:
            poly(highlight,(x,y),(u,v),(u-2,v+6),(u-4,v+5),(x-3,y+4))
            for i in range(5):
                k=roll(8)
                ln(x+k,y+(v-y)*k//8,x+k-2,y+(v-y)*k//8+3,tint)

def skyline():
    for layer,(floor,wall,rim,windows) in enumerate([
        (124,'8732aa','d253ac',['ff9295','df58bf']),
        (136,'42227e','7d35ad',['ed61d7','9953df','7b3fbc']),
        (151,'211653','47228a',['IRIS','GRAPE','ROSE'])]):
        for x in range(-4,240,5):
            h=roll(5,21)+int(.12*abs(x-120))
            w=roll(3,9)
            y=floor-h
            if roll(8)==0:
                ln(x+2,y-7,x+2,y,wall)
                pix(x+2,y-7,'BLUSH')
                box(x+1,y-2,x+3,y,wall)
            box(x,y,x+w,floor,wall)
            ln(x,y,x+w,y,rim)
            ln(x+w,y,x+w,floor,rim)
            for j in range(y+2,floor,3):
                for i in range(x+1,x+w,2):
                    if roll(3)==0: pix(i,j,pick(windows))
    # Relay spires
    for x,y in [(28,85),(42,98),(196,93),(218,82),(65,108),(170,107)]:
        ln(x,y-12,x,y,'25174f')
        ln(x+2,y-5,x+2,y,'25174f')
        pix(x,y-12,'WHITE')
        box(x-2,y,x+3,132,'25174f')
        box(x-3,y+6,x+4,132,'25174f')
        ln(x+3,y,x+3,y+25,'ab44e0')
        ln(x+1,y+2,x+1,y+13,'IRIS')
        for j in range(y+16,y+28,3): ln(x-2,j,x+1,j,'8040e6')

def shore(side):
    def stone(c,*pts):
        poly(c,*[(239-x if side else x,y) for x,y in pts])
    # Teeth of volcanic rock, separated into lit facets
    for x,y,w in [(-5,98,18),(6,115,21),(26,129,15),(37,132,22),(53,141,17),(62,146,24),(81,151,24),(99,156,24)]:
        if side: y+=roll(-8,5)
        stone('INK',(x-2,y),(x+w,y+4),(x+w+10,159),(x-4,159))
        for i in range(10):
            u=x+roll(w)
            v=y+roll(-5,6)
            a=roll(4,13)
            stone('131034',(u,v),(u+a-3,v+1),(u+a,v+6),(u,v+13))
            stone('2b1a63',(u,v),(u+a-3,v+1),(u+2,v+4),(u-2,v+2))
            stone('58319a',(u,v),(u+a-3,v+1),(u+1,v+1))
        for i in range(7):
            u=x+roll(w)
            v=y+roll(5,16)
            stone('INK',(u-3,v+6),(u,v),(u+6,v-1),(u+8,v+6))
    for x,y,w,h in [(4,108,7,23),(13,120,4,11),(19,124,6,19),(42,141,4,10),(50,144,3,6),(26,130,3,9)]:
        if side: y+=4
        a=x+w
        stone('INK',(x-2,y),(a-1,y-h),(a+2,y-h-1),(a+4,y),(x,y+3))
        stone('GRAPE',(x,y),(a,y-h),(a+2,y-h+5),(a,y+2))
        stone('IRIS',(x,y),(a,y-h),(a+2,y-h+5),(a-2,y-h+7))
        stone('LILAC',(a-2,y-h+7),(a,y-h),(a+1,y-h+4))

def logo():
    # Beveled, oblique block alphabet with a four-pixel extrusion
    global im,d
    mask=surface(190,29)
    for i,ch in enumerate("PULSEBOUND"):
        x=1+i*18+(4 if i>=5 else 0)
        if ch in 'PBDO':
            poly(255,(x,1),(x+12,1),(x+15,4),(x+15,19),(x+12,22),(x,22))
            if ch=='O':
                poly(0,(x,1),(x+2,1),(x,3))
                poly(0,(x,22),(x+2,22),(x,20))
            if ch=='P':
                box(x+5,15,x+15,22,0)
                poly(0,(x+13,14),(x+15,12),(x+15,14))
                box(x+5,6,x+10,9,0)
            elif ch=='B':
                box(x+5,6,x+10,9,0)
                box(x+5,14,x+10,17,0)
                poly(0,(x+15,9),(x+13,11),(x+15,13))
            else: box(x+5,6,x+10,17,0)
        if ch=='U':
            poly(255,(x,1),(x+4,1),(x+4,17),(x+10,17),(x+10,1),(x+15,1),(x+15,19),(x+12,22),(x+3,22),(x,19))
        if ch=='L':
            box(x,1,x+4,22,255)
            box(x,18,x+15,22,255)
        if ch=='S':
            poly(255,(x+3,1),(x+15,1),(x+15,5),(x+5,5),(x+5,9),(x+12,9),(x+15,12),(x+15,19),(x+12,22),(x,22),(x,18),(x+10,18),(x+10,14),(x+3,14),(x,11),(x,4))
        if ch=='E':
            box(x,1,x+4,22,255)
            box(x,1,x+15,5,255)
            box(x,9,x+12,13,255)
            box(x,18,x+15,22,255)
        if ch=='N':
            box(x,1,x+4,22,255)
            box(x+11,1,x+15,22,255)
            poly(255,(x+4,1),(x+12,13),(x+11,22),(x+3,10))
    mask=mask.transform(mask.size,Image.Transform.AFFINE,(1,.206,-5,0,1,0))
    result=surface(*mask.size)
    outline=mask.filter(ImageFilter.MaxFilter(5))
    for y,c in [(5,'INK'),(4,'INK'),(3,'INK'),(2,'INK'),(1,'INK'),(0,'INK')]:
        result.paste(color(c),(0,y,190,y+29),outline)
    for y,c in [(4,'PLUM'),(3,'GRAPE'),(2,'IRIS'),(1,'INK')]:
        result.paste(color(c),(0,y,190,y+29),mask)
    for y in range(1,23):
        for x in range(190):
            if not mask.getpixel((x,y)):continue
            k=0 if x<95 else 1
            shade=('WHITE','LIME') if y<12 else ('d0d5ff','95ef31') if y<19 else ('b2b6fb','84e12e')
            if mask.getpixel((x,y-1))==0: shade=('WHITE','GLOW')
            if mask.getpixel((x,y+1))==0: shade=('9094dc','LEAF')
            pix(x,y,shade[k])
    return result

def cube():
    gem=surface(45,45)
    poly('INK',(22,0),(42,10),(42,32),(22,44),(2,32),(2,10))
    poly('LIME',(22,2),(40,11),(22,21),(4,11))
    poly('LEAF',(4,12),(21,22),(21,41),(4,31))
    poly('JADE',(40,12),(23,22),(23,41),(40,31))
    poly('PINE',(28,25),(40,18),(40,31),(28,38))
    poly('JADE',(15,23),(21,26),(21,41),(15,37))
    # Nested faces, bright traces and dark cutouts
    for i,c in [(13,'PINE'),(10,'JADE'),(8,'LIME'),(5,'GLOW')]:
        poly(c,(22,11-i//2),(22+i,11),(22,11+i//2),(22-i,11))
    for sign in (1,-1):
        def face(c,x0,y0,x1,y1):
            poly(c,*[(22+sign*x,21+y-(x+1)//2) for x,y in [(x0,y0),(x1,y0),(x1,y1),(x0,y1)]])
        face('PINE' if sign<0 else 'INK',4,4,15,16)
        face('LIME' if sign<0 else 'LEAF',6,6,13,14)
        face('JADE' if sign<0 else 'PINE',7,7,12,12)
        face('WHITE' if sign<0 else 'LIME',8,8,11,11)
        for x in [5,14]:
            face('INK',x,0,x,2)
            face('PINE',x,17,x,19)
        ln(22,2,22+sign*18,11,'GLOW')
        ln(22,21,22+sign*18,11,'WHITE')
        ln(22+sign*18,11,22+sign*18,31,'LIME')
        ln(22,41,22+sign*18,31,'LIME')
    ln(22,21,22,41,'GLOW')
    star(22,21,2,'WHITE','WHITE')
    star(5,11,3,'GLOW','WHITE')
    return gem

title=surface()
sky()
planet(211,26,23)
mountains(112,'aa3ab6','ff83ad',28)
mountains(126,'6022a1','ae4cde',39)
skyline()
box(0,149,239,159,'INK')
shore(0)
shore(1)
brand=logo()
title.paste(brand,(25,57),brand.point(lambda v: 255 if v else 0))
gem=cube()

def arena(stage):
    # A different orbit for each sector. Keep the horizon and lit edge
    # of the planet well below the combat palette in brightness.
    cool,hot,cx,cy,radius,tilt=[
        ('080b23','7149cc',29,144,58,-.4),
        ('060f23','209cc5',217,23,45,.25),
        ('0b0c24','bd56bb',12,65,29,.48),
        ('130a25','e85872',195,144,70,.37),
        ('091126','63af93',139,65,49,-.2)
    ][stage]
    ramp=[gradient([(0,cool),(21,hot)],i) for i in range(15)]
    bg=surface()
    for y in range(160):
        for x in range(240):
            k=max(0,3-((x-120)**2+(y-80)**2)//4200)
            if (x-8)%16==0 or (y-8)%16==0: k+=1
            if (x-8)%16==0 and (y-8)%16==0: k+=2
            u,v=x-cx,y-cy
            t=sqrt(u*u+v*v)/radius
            if t<1:
                band=sin(int(v+tilt*u+7*sqrt(1-t*t))*.32)
                k=int(1+2*t+1.8*band+((x+y)%2)*.6)
                if stage==4: k=0
                if t>.89: k=4
                if t>.95: k=6
                if t>.98: k=9
            elif t<1.11: k+=2
            if stage:
                a,b=u+v*tilt,v-u*tilt
                dist=sqrt(a*a+b*b*15)/radius
                if 1.4<dist<1.62 and (t>=1 or b>0): k=5 if dist<1.53 else 7
            pix(x,y,ramp[max(k,0)])
    for i in range(125):
        x,y=roll(240),roll(160)
        if (x-cx)**2+(y-cy)**2>radius*radius:
            pix(x,y,ramp[roll(5,13)])
    for x,y in [(22,47),(106,119),(67,104),(160,24),(211,96)]:
        star(x,y,2,ramp[8],ramp[14])
    return bg

fields=[(name,arena(i)) for i,name in enumerate(['field','reef','belt','peak','rift'])]
assert len(colors)<=256

def image_preview(img,name):
    p=img.copy()
    p.putpalette(bytes.fromhex(''.join(colors.values())))
    p.resize((img.width*4,img.height*4),Image.Resampling.NEAREST).save(out/name)

def array(f,t,name,values):
    print(f'static const {t} {name}[] __attribute__((aligned(4))) = {{',file=f)
    for i in range(0,len(values),32):
        print('  '+','.join(map(str,values[i:i+32]))+',',file=f)
    print('};',file=f)

with (out/'art.h').open('w') as f:
    print('enum { '+', '.join(colors)+' };',file=f)
    rgb=[tuple(bytes.fromhex(c)) for c in colors.values()]
    array(f,'unsigned short','palette',[(r>>3)+(g>>3)*32+(b>>3)*1024 for r,g,b in rgb])
    for name,img in [('title',title),('gem',gem),*fields]:
        array(f,'unsigned char',name+'Art',list(img.tobytes()))
preview=title.copy()
preview.paste(gem,(98,7),gem.point(lambda v: 255 if v else 0))
image_preview(preview,'title.png')
