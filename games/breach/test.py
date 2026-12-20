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
    global ram, names
    rom=Path('Breach.gba').read_bytes()
    assert sum(rom[160:190])+25 & 255 == 0 and rom[178]==150
    assert len(rom)==1<<(len(rom)-1).bit_length()
    lib.retro_init()
    assert lib.retro_load_game(c.byref(Game(b'Breach.gba',rom,len(rom),None)))
    lib.retro_get_memory_data.restype=c.c_void_p
    symbols=subprocess.check_output([os.environ.get('PREFIX','arm-none-eabi-')+'nm','build/breach.elf'],text=True)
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


def walk_campaign():
    # Solve each level through controller input only. Read the map and actor
    # positions from emulated work RAM to plan a route, never write game state.
    from collections import deque
    for level in range(20):
        assert read('screen')==3 and read('level')==level
        tap(A)
        assert read('screen')==4
        if level==0:
            snap('entry')
            tap(START)
            snap('map')
            tap(START)
        for step in range(240):
            if read('screen')!=4:
                break
            x,y=read('hero'),read('hero',4)
            here=x//16+22*(y//16)
            cells=c.string_at(ram+names['area'],308)
            goals=set()
            if not read('caseTaken'):
                goals.add(read('caseAt'))
            else:
                for i in range(read('total')):
                    if read('people',44*i+12)<=2:
                        goals.add(read('people',44*i)//16+22*(read('people',44*i+4)//16))
            if here in goals:
                tap(B)
                continue
            visited={here}
            queue=deque([(here,0)])
            while queue:
                current,first=queue.popleft()
                if current in goals:
                    break
                for delta in (1,-1,22,-22):
                    nxt=current+delta
                    if nxt not in visited and cells[nxt] not in b'#0123456789':
                        queue.append((nxt,first or delta))
                        visited.add(nxt)
            else:
                raise AssertionError((level,here,goals))
            key={1:RIGHT,-1:LEFT,22:DOWN,-22:UP}[first]
            # Approach tile center and shout / interact twice along the way.
            for _ in range(2):
                run(3,key|B)
                run(5,key)
                if read("screen")!=4: break
            if level in (0,6,16) and step==14:
                snap('patrol'+str(level))
        snap('result')
        print('File',level+1, 'score', read('points'), 'HP',read('hp'), 'steps',step, flush=True)
        assert read('screen')==7 and not read('failed') and read('remaining')==0
        assert read('caseTaken') and not read('shots')
        if not level:
            snap('report')
        tap(A)
    assert read('screen')==8
    snap('end')

def verify_controls():
    # Hard reset should preserve the SRAM scores and the last unlocked case.
    lib.retro_reset()
    run(24)
    assert read('unlocked')==19 and read('screen')==0
    tap(A)
    assert read('level')==19
    tap(DOWN)
    tap(A)
    tap(A)
    assert read('level')==0 and read('screen')==4
    tap(R|LEFT)
    assert read('hold')
    tap(R|LEFT)
    assert not read('hold')
    tap(R|RIGHT)
    assert read('cover')
    tap(R|RIGHT)
    assert not read('cover')
    run(16,UP)
    run(80,RIGHT)
    run(4)
    run(8,R)
    snap('orders')
    run(1,R|DOWN)
    run(8)
    assert read('mirrorTime')>0
    snap('mirror')
    tap(R|UP)
    assert read('bangs')==2 and read('mirrorTime')==0
    run(60,RIGHT)
    run(460)
    assert read('hp')==0 and read('failed') and read('screen')==7
    tap(A)
    tap(A)
    assert read('hp')==5
    tap(SELECT)
    assert read('gun')
    tap(SELECT)
    run(95,UP)
    run(32,RIGHT)
    run(10,UP)
    tap(A)
    assert read('failed') and read('screen')==7 and read('hp')==5
    tap(B)
    tap(DOWN)
    tap(A)
    tap(A)
    tap(A)
    assert read('mode')==1 and read('screen')==4
    tap(START)
    tap(SELECT)
    for key in (DOWN,DOWN,A,A):
        tap(key)
    assert read('mode')==2 and read('hp')==3 and read('bangs')==1
    print('Reset, save, orders, casualties, retry, instant ops and ironman passed.')

def academy_tests():
    lib.retro_reset()
    run(24)
    tap(UP)
    tap(A)
    assert read('screen')==9
    tap(DOWN)
    tap(A)
    snap('practice')
    for _ in range(32):
        run(4,RIGHT|B)
        run(4,RIGHT)
        if read('screen')!=4:
            break
    assert read('screen')==7 and read('points')==100
    tap(B)
    tap(DOWN)
    tap(A)
    assert read('screen')==10
    snap('editor')
    # Move the case to the cursor, erase it and check launch is blocked.
    for _ in range(5):
        tap(R)
    tap(A)
    tap(B)
    tap(START)
    assert read('screen')==10 and read('messageTime')
    tap(A)
    tap(SELECT)
    lib.retro_reset()
    run(24)
    for key in (UP,A,UP,A,START,A):
        tap(key)
    assert read('mode')==4 and read('screen')==4 and read('caseAt')==11*22+3
    print('Practice, editor validation, draft persistence and custom deployment passed.')

def equipment_tests():
    lib.retro_reset()
    run(24)
    for key in (A,DOWN,A,A):
        tap(key)
    assert read('level')==0 and read('screen')==4
    run(16,UP)
    run(80,RIGHT)
    run(4)
    tap(B)
    run(44,RIGHT)
    # The suspect patrols before the door opens. Strafe to match their row.
    offset=read("people",44*3+4)-read("hero",4)
    run(abs(offset),L|(UP if offset<0 else DOWN))
    run(3)
    snap('contact')
    tap(A)
    assert read('shots')==1 and read('people',44*3+12)==2
    run(20)
    tap(A)
    assert read('failed') and read('screen')==7
    tap(A)
    tap(A)
    tap(SELECT)
    run(105,A)
    assert read('reload')>0
    run(65)
    assert read('rounds',4)==12
    print('Beanbag, surrendered suspect protection and auto reload passed.')

if __name__=='__main__':
    boot()
    snap('title')
    tap(A)
    snap('files')
    tap(A)
    snap('brief')
    walk_campaign()
    verify_controls()
    academy_tests()
    equipment_tests()
    lib.retro_unload_game()
    lib.retro_deinit()
