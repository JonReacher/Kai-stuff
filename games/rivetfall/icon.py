# Draw our three broken beams directly into an ICO resource (no dependencies).
import struct
w=64
pixels=bytearray()
for y in reversed(range(w)):
    for x in range(w):
        a=x+(y-32)//3
        gold=(11<=a<21 and 12<=y<52) or (25<=a<35 and 12<=y<33) or (39<=a<49 and 12<=y<52) or (25<=a<35 and 40<=y<52)
        pixels+=bytes((52,182,255,255) if gold else (37,30,21,255))
bits=struct.pack('<IiiHHIIIIII',40,w,w*2,1,32,0,len(pixels),0,0,0,0)+pixels+bytes(w*w//8)
open('rivet.ico','wb').write(struct.pack('<HHHBBBBHHII',0,1,1,w,w,0,0,1,32,len(bits),22)+bits)
