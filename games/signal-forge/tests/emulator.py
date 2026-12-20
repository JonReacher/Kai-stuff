"""Run against an mGBA libretro core. Save RGB565 screenshots for inspection."""
import ctypes as c
from pathlib import Path
import sys
from PIL import Image

class Info(c.Structure):
    _fields_ = [('path',c.c_char_p), ('data',c.c_void_p), ('size',c.c_size_t), ('meta',c.c_char_p)]

lib = c.CDLL(sys.argv[1])
keys={'a':8,'b':0,'select':2,'start':3,'right':7,'left':6,'up':4,'down':5,'r':11,'l':10}
button = None
samples = 0

@c.CFUNCTYPE(c.c_bool,c.c_uint,c.c_void_p)
def environment(cmd, data):
    return cmd==10

@c.CFUNCTYPE(None,c.c_void_p,c.c_uint,c.c_uint,c.c_size_t)
def video(p,w,h,stride):
    global frame
    if p:
        frame = Image.frombytes('RGB',(w,h),c.string_at(p,h*stride),'raw','BGR;16',stride,1)

@c.CFUNCTYPE(c.c_size_t,c.c_void_p,c.c_size_t)
def audio(p,n):
    global samples
    if any(c.string_at(p,n*4)): samples+=n
    return n

@c.CFUNCTYPE(None)
def poll():
    pass

@c.CFUNCTYPE(c.c_short,c.c_uint,c.c_uint,c.c_uint,c.c_uint)
def state(port,device,index,key):
    return int(key==keys.get(button))

lib.retro_set_environment(environment)
lib.retro_set_video_refresh(video)
lib.retro_set_audio_sample_batch(audio)
lib.retro_set_input_poll(poll)
lib.retro_set_input_state(state)
lib.retro_init()
rom = Path('build/SignalForge.gba').read_bytes()
assert not (sum(rom[160:190])+25)&255
buf = c.create_string_buffer(rom)
info=Info(b'SignalForge.gba',c.addressof(buf),len(rom),None)
lib.retro_load_game.restype=c.c_bool
assert lib.retro_load_game(c.byref(info))
lib.retro_get_memory_data.restype=c.c_void_p

def run(n):
    for _ in range(n):lib.retro_run()

def press(k):
    global button
    assert k in keys
    button=k
    run(1)
    button=None
    run(10)

def snap(name):
    assert frame.size==(240,160) and len(frame.getcolors())>=6
    print(name, len(frame.getcolors()),'colors')
    frame.save('build/'+name+'.png')

def sequence(spec):
    for k in spec.split():
        if k.endswith('.sav'):
            data=Path(k).read_bytes()
            assert len(data)==32768
            c.memmove(lib.retro_get_memory_data(0),data,len(data))
            lib.retro_reset()
        elif k.startswith('+'):run(int(k[1:]))
        elif k.startswith('.'):snap(k[1:])
        else:press(k)

if len(sys.argv)>2:
    sequence(' '.join(sys.argv[2:]))
else:
    sequence('+90 .title a .founder a .name start .office a .models a .design a +180 .training select .research a right .rank b +1300 .launched start down .pause a .guide b b')
    run(500)
    size=lib.retro_get_memory_size(0)
    print('SRAM bytes',size,'audio samples',samples)
    assert size==32768 and samples
    saved=c.string_at(lib.retro_get_memory_data(0),size)
    assert saved.count(b'EMBER AI')==2
    # Second record has 30 seconds elapsed and includes the first model.
    assert int.from_bytes(saved[32:36], 'little')==30
    lib.retro_reset()
    sequence('+90 .reload a +30 .resume')
    # Verify that the top company bar survived the reset.
    assert frame.crop((0,0,240,14)).tobytes()==Image.open('build/launched.png').crop((0,0,240,14)).tobytes()
lib.retro_unload_game()
lib.retro_deinit()
