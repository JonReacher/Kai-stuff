"""Minimal headless libretro driver for testing the actual cartridge."""
import ctypes as c
import os
from pathlib import Path
from struct import unpack_from

class Info(c.Structure):
    _fields_ = [('path', c.c_char_p), ('data', c.c_void_p),
                ('size', c.c_size_t), ('meta', c.c_char_p)]

class Console:
    buttons = 'BYsSudlrAXLR'  # s Select, S Start
    def __init__(self, filename, core=None):
        core = core or os.getenv('MGBA_CORE','mgba_libretro.so')
        self.lib = lib = c.CDLL(core)
        self.held = 0
        self.time = 0
        self.format = 0
        self.callbacks = []
        def register(name, fn, result, *args):
            cb = c.CFUNCTYPE(result, *args)(fn)
            self.callbacks.append(cb)
            getattr(lib, 'retro_set_'+name)(cb)
        u,p,b,i=c.c_uint,c.c_void_p,c.c_bool,c.c_int16
        register('environment', self.environment, b, u,p)
        register('video_refresh', self.video, None,p,u,u,c.c_size_t)
        register('audio_sample', lambda *args:None,None,i,i)
        register('audio_sample_batch',lambda data,n:n,c.c_size_t,p,c.c_size_t)
        register('input_poll',lambda:None,None)
        register('input_state', lambda port,dev,index,key: int(port==0 and dev==1 and
                 key<16 and bool(self.held & 1<<key)),i,u,u,u,u)
        lib.retro_init()
        lib.retro_get_memory_data.restype=p
        lib.retro_get_memory_size.restype=c.c_size_t
        lib.retro_load_game.restype=b
        rom=Path(filename).resolve()
        self.data=c.create_string_buffer(rom.read_bytes())
        self.info=Info(bytes(rom), c.addressof(self.data),rom.stat().st_size,None)
        assert lib.retro_load_game(c.byref(self.info))
        self.ram=lib.retro_get_memory_data(2) or self.ewram
        self.save=lib.retro_get_memory_data(0)
        self.run(30)

    def environment(self, cmd, data):
        # RETRO_ENVIRONMENT_SET_MEMORY_MAPS on a 64-bit libretro host
        if cmd==65572:
            assert c.sizeof(c.c_void_p)==8
            entries,count=(c.c_size_t*2).from_address(data)
            for i in range(count&65535):
                flags,ptr,off,start,select,disconnect,size,addr=(c.c_size_t*8).from_address(entries+i*64)
                if start==0x02000000: self.ewram=ptr+off
                if start==0x03000000: self.iwram=ptr+off
            return True
        if cmd==10:
            self.format=c.c_int.from_address(data).value
            return True
        if cmd in (9,31):
            c.c_char_p.from_address(data).value=b'.'
            return True
        return False

    def video(self, data, w,h,pitch):
        if data:
            self.frame=(c.string_at(data,h*pitch),w,h,pitch)

    def image(self, name):
        from PIL import Image
        raw,w,h,pitch=self.frame
        mode=['BGR;15','BGRX','BGR;16'][self.format]
        im=Image.frombytes('RGB',(w,h),raw,'raw',mode,pitch)
        im.resize((w*3,h*3),Image.Resampling.NEAREST).save(name+'.png')

    def run(self, frames, button=''):
        self.held=sum(1<<self.buttons.index(k) for k in button)
        for _ in range(frames):
            self.lib.retro_run()
            self.time+=1

    def press(self, keys, wait=15):
        for key in keys:
            self.run(2,key)
            self.run(wait)

    def state(self):
        return unpack_from('<38i',c.string_at(self.ram,152))

    def reset(self):
        self.lib.retro_reset()
        self.run(30)

    def close(self):
        self.lib.retro_unload_game()
        self.lib.retro_deinit()

if __name__=='__main__':
    import sys
    m=Console(sys.argv[1])
    print(m.format,hex(m.ram),hex(m.save))
    for j,keys in enumerate(['']+sys.argv[2:]):
        if keys.isdecimal(): m.run(int(keys))
        else: m.press(keys)
        m.image('shot%d'%j)
        print(j,m.state()[:18],m.state()[30:])
    m.close()
