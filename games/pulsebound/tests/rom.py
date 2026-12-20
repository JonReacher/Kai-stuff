"""Headless smoke and play tests through mGBA's libretro interface."""
import ctypes as c
from pathlib import Path
import os
import subprocess

from PIL import Image

lib = c.CDLL(os.environ.get('MGBA_CORE', '/usr/lib/x86_64-linux-gnu/libretro/mgba_libretro.so'))
button = 0
frame = None
callbacks = []
pixel_format = 0

def callback(name, ret, *args):
    def register(func):
        wrapped = c.CFUNCTYPE(ret, *args)(func)
        callbacks.append(wrapped)
        getattr(lib, 'retro_set_'+name)(wrapped)
        return func
    return register

@callback('environment', c.c_bool, c.c_uint, c.c_void_p)
def environment(cmd, data):
    global pixel_format
    if cmd&255==36:
        global ram
        descriptors=c.c_void_p.from_address(data).value
        for i in range(c.c_uint.from_address(data+8).value):
            d=(c.c_size_t*8).from_address(descriptors+64*i)
            if d[3]==0x02000000: ram=d[1]
    if cmd == 10:
        pixel_format = c.c_int.from_address(data).value
        return True
    return False

@callback('video_refresh', None, c.c_void_p, c.c_uint, c.c_uint, c.c_size_t)
def video(data, w, h, pitch):
    global frame
    if data:
        frame = c.string_at(data, pitch*h), w, h, pitch

@callback('input_state', c.c_int16, c.c_uint, c.c_uint, c.c_uint, c.c_uint)
def state(port, device, index, i):
    return int(port==0 and bool(button & (1<<i)))

callback('input_poll',None)(lambda:None)
callback('audio_sample',None,c.c_int16,c.c_int16)(lambda *args:None)
callback('audio_sample_batch',c.c_size_t,c.c_void_p,c.c_size_t)(lambda _,n:n)

class Game(c.Structure):
    _fields_=[('path',c.c_char_p),('data',c.c_char_p),('size',c.c_size_t),('meta',c.c_char_p)]

def boot():
    global ram, names, rom
    rom=Path('Pulsebound.gba').read_bytes()
    assert sum(rom[160:190])+25 & 255 == 0 and rom[178]==150
    assert len(rom)==1<<(len(rom)-1).bit_length()
    lib.retro_init()
    assert lib.retro_load_game(c.byref(Game(b'Pulsebound.gba',rom,len(rom),None)))
    lib.retro_get_memory_data.restype=c.c_void_p
    symbols=subprocess.check_output(['nm','build/game.elf'],text=True)
    names={s[2]:int(s[0],16)-0x02000000 for line in symbols.splitlines() if len(s:=line.split())==3 and s[1]=='b'}
    run(20)

def read(key, offset=0):
    return c.c_int.from_address(ram+names[key]+offset).value

def snap(name):
    data,w,h,pitch=frame
    img=Image.frombytes('RGB',(w,h),data,'raw',['BGR;15','BGRX','BGR;16'][pixel_format],pitch)
    img.resize((w*3,h*3),Image.Resampling.NEAREST).save('build/'+name+'.png')

B,SELECT,START,UP,DOWN,LEFT,RIGHT,A,L,R=[1<<i for i in [0,2,3,4,5,6,7,8,10,11]]

def run(n, key=0):
    global button
    button=key
    for i in range(n):
        lib.retro_run()

def tap(key):
    run(5,key)
    run(5)


def steer():
    x,y=read("px")>>8,read("py")>>8
    targets=[]
    for i in range(32):
        u,v,_,_,hp,_,kind,_,_= (c.c_int*9).from_address(ram+names["nodes"]+i*36)
        if not hp or kind==5:
            continue
        dx,dy=(u>>8)-x,(v>>8)-y
        rank=(dx*dx+dy*dy)*(2 if kind==1 else 1)
        targets.append((-1 if kind==6 else rank,dx,dy))
    key=A if read("charge")==14 else 0
    if targets:
        _,dx,dy=min(targets)
        if abs(dx)>3: key|=RIGHT if dx>0 else LEFT
        if abs(dy)>3: key|=DOWN if dy>0 else UP
    run(2,key)

def campaign():
    for level in range(5):
        assert read('screen')==1 and read('sector')==level
        core=False
        for i in range(2000):
            steer()
            if i==96: snap(f"stage{level}")
            if read('screen')==4:
                break
            if not core and read('coreUp'):
                run(5)
                snap(f"core{level}")
                core=True
        run(20)
        snap(f"result{level}")
        print(level+1,"ticks",read("ticks"),"kills",read("kills"),"cleared",read("cleared"),"bits",read('bits'),"perks",[read('perks',4*i) for i in range(6)])
        assert read("cleared")
        if level==4:
            assert read("wins")==1 and read("sector")==0
            break
        tap(DOWN)
        tap(A)
        assert read("screen")==3
        tap(A)
        tap(RIGHT)
        tap(A)
        tap(DOWN)
        tap(A)
        tap(LEFT)
        tap(A)
        tap(START)

if __name__ == '__main__':
    boot()
    assert read("frame")>0
    assert read("screen")==0 and read("bits")==0
    snap('title-rom')
    tap(A)
    campaign()

    # The emulator must restore the same cartridge save on power cycle.
    saved=[read(k) for k in ('bits','best','sector','wins','perks')]
    lib.retro_reset()
    run(30)
    assert read('screen')==0
    assert [read(k) for k in ('bits','best','sector','wins','perks')]==saved
    tap(SELECT)
    assert read("screen")==5
    tap(A)
    snap("guide-rom")
    tap(B)
    tap(START)
    start=read("ticks")
    run(120)
    assert read("ticks")-start in (59,60,61)
    tap(START)
    time_left=read("timer")
    run(60)
    assert read("screen")==2 and read("timer")==time_left
    tap(B)
    assert read("screen")==1
    run(1900)
    assert read("screen")==4 and not read("cleared")
    assert read("bits")>saved[0]
    snap("timeout-rom")
    lib.retro_unload_game()
    lib.retro_deinit()
    print("mGBA campaign, SRAM, pause, timer and timeout passed")
