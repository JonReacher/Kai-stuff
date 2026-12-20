"""Original 1:1 bitmap type and six hardware icons. No external assets."""
from pathlib import Path
import struct

# Index zero doubles as transparency in the hardware glyphs.
colors = [
    '0c100f','19211e','35443e','63756c','96a89d','dbe6da','f4f8e8',
    'b1ed70','567d43','ffbd67','fa8977','253629','86c9b4',
    '41484b','737d76','adae9e','e0ddca','9ba56b','505c35','a54861',
    '585181','9483bb','bab2d9','638ca1','91b9c7','335768','693642',
    'bc5357','ef9384','314552','182c32','778898','464851'
]
data = bytearray()
defines = ['extern const unsigned char graphics[];']

def add(name, content):
    data.extend(bytes(-len(data)%4))
    defines.append(f'#define {name} (graphics + {len(data)})')
    data.extend(content)

def handheld(id):
    # 36 x 24. Keep each silhouette recognizable at native GBA scale.
    pixels = bytearray(36*24)

    def rect(x,y,w,h,c):
        assert x>=0 and x+w<=36 and y>=0 and y+h<=24
        for j in range(h):
            pixels[(y+j)*36+x:(y+j)*36+x+w] = bytes([c])*w

    def shell(x,y,w,h,base,top,shade):
        rect(x+1,y,w-2,h,shade)
        rect(x,y+1,w,h-2,shade)
        rect(x,y+1,w-1,h-3,base)
        rect(x+1,y,w-2,1,top)
        rect(x+1,y+h-2,w-3,1,base)
        rect(x,y+1,1,h-4,top)

    def screen(x,y,w,h,dark=25,light=23):
        rect(x,y,w,h,1)
        rect(x+1,y+1,w-2,h-2,dark)
        for k in range(h-2):
            rect(x+2+(h-k)//2,y+1+k,2,1,light)
        rect(x+1,y+h-2,w-2,1,light)

    def pad(x,y,c):
        rect(x-2,y,5,1,c)
        rect(x,y-2,1,5,c)

    if id in (1,2):
        x=11 if id==1 else 12
        y=1 if id==1 else 2
        w=14 if id==1 else 13
        shell(x,y,w,23-y,*((15,16,14) if id==1 else (21,22,20)))
        screen(x+1,y+2,w-2,9,*( (18,17) if id==1 else (25,24) ))
        rect(x+1,y+5,1,1,10)
        pad(x+3,y+14,1)
        rect(x+8,y+14,2,2,19 if id==1 else 1)
        rect(x+10,y+12,2,2,19 if id==1 else 1)
        rect(x+5,y+17,2,1,13)
        rect(x+8,y+17,2,1,13)
        if id==1:
            for i in range(3): rect(20+i,20-i,1,2,14)
            rect(23,22,1,1,0)
    elif id==3:
        shell(2,5,32,15,21,22,20)
        shell(8,3,20,18,21,22,20)
        rect(4,4,5,2,15)
        rect(27,4,5,2,15)
        screen(9,5,18,13)
        pad(5,11,1)
        rect(28,11,2,2,15)
        rect(30,9,2,2,15)
        rect(4,15,3,1,20)
        rect(4,17,3,1,20)
        for j in range(3): rect(28+2*j,14,1,3,20)
    else:
        body,edge,side = [(15,16,14),(29,31,13),(27,28,26)][id-4]
        w=30 if id==4 else 28
        x=18-w//2
        shell(x+1,1,w-2,11,body,edge,side)
        shell(x,12,w,11,body,edge,side)
        screen(9 if id==6 else 11,2,18 if id==6 else 14,9)
        screen(11,13,14,8)
        rect(x+4,11,w-8,1,side)
        rect(x+2,11,2,1,edge)
        rect(x+w-4,11,2,1,edge)
        keys=5 if id==5 else 1
        if id==6:
            rect(6,13,3,3,15)
            pad(7,18,keys)
        else:
            pad(7,17,keys)
        for dx,dy in [(-2,0),(0,-2),(2,0),(0,2)]: rect(28+dx,16+dy,1,1,keys)
        rect(28,19,2,1,side)
        rect(31,13,1,1,7)
        if id==5: rect(17,1,2,1,1)
        if id==4:
            for xx in (7,9,26,28): rect(xx,5,1,3,14)
    return pixels

add('DEVICES', b''.join(handheld(i) for i in range(1,7)))
glyphs = {
'A':'0e11111f111111','B':'1e11111e11111e','C':'0f10101010100f','D':'1e11111111111e',
'E':'1f10101e10101f','F':'1f10101e101010','G':'0f10101711110f','H':'1111111f111111',
'I':'0e04040404040e','J':'0702020212120c','K':'11121418141211','L':'1010101010101f',
'M':'111b1515111111','N':'11191915131311','O':'0e11111111110e','P':'1e11111e101010',
'Q':'0e11111115120d','R':'1e11111e141211','S':'0f10100e01011e','T':'1f040404040404',
'U':'1111111111110e','V':'11111111110a04','W':'1111111515150a','X':'11110a040a1111',
'Y':'11110a04040404','Z':'1f01020408101f','0':'0e11111111110e','1':'040c040404040e',
'2':'1e01010e10101f','3':'1e01010e01011e','4':'02060a121f0202','5':'1f10101e01011e',
'6':'0e10101e11110e','7':'1f010204080808','8':'0e11110e11110e','9':'0e11110f01010e',
'.':'00000000000c0c',',':'00000000000c08',':':'000c0c000c0c00','!':'04040404040004',
'$':'040f140e051e04','?':'0e110102040004','-':'0000001f000000','+':'0004041f040400',
'/':'01010204081010','>':'00100804081000','<':'00010204020100','=':'00001f001f0000',
"'":'04040800000000','*':'0004150e150400','%':'18190204081303','|':'04040404040404',
'(':'02040808080402',')':'08040202020408','#':'0a0a1f0a1f0a0a','_':'0000000000001f',
}
glyphs.update({
    'a':'00000e010f110f','b':'10101e1111111e','c':'00000f1010100f','d':'01010f1111110f',
    'e':'00000e111f100e','f':'0609081e080808','g':'000f11110f010e','h':'10101e11111111',
    'i':'04000c0404040e','j':'0200060202120c','k':'10101214181412','l':'0c04040404040e',
    'm':'00001a15151515','n':'00001e11111111','o':'00000e1111110e','p':'001e11111e1010',
    'q':'000f11110f0101','r':'00001619101010','s':'00000f100e011e','t':'08081e08080906',
    'u':'0000111111110f','v':'00001111110a04','w':'0000111115150a','x':'0000110a040a11',
    'y':'001111110f010e','z':'00001f0204081f','[':'0e08080808080e',']':'0e02020202020e',
    '~':'0000000d120000','@':'0e11171517100e','^':'040a1100000000','&':'0c12140815120d',
})
add('FONT',b''.join(bytes.fromhex(glyphs.get(chr(c),'00'*7)) for c in range(32,127)))

def agb_color(c):
    r,g,b=bytes.fromhex(c)
    return struct.pack('<H',(r>>3)|((g>>3)<<5)|((b>>3)<<10))

add('PAL', b''.join(agb_color(c) for c in colors+['000000']*(256-len(colors))))
Path('build/graphics.bin').write_bytes(data)
Path('build/assets.h').write_text('\n'.join(defines)+'\n')
