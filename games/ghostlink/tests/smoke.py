"""Headless Game Pak test through the mGBA libretro core."""
import ctypes as c
import os
from pathlib import Path
from PIL import Image

core = c.CDLL(os.environ.get('MGBA_CORE', 'mgba_libretro.so'))
buttons = {'A':8, 'B':0, 'START':3, 'SELECT':2, 'DOWN':5, 'UP':4, 'LEFT':6, 'RIGHT':7, 'L':10, 'R':11}
keys = 0
image = None
audio_frames = 0
u = c.c_uint
ptr = c.c_void_p

class Rom(c.Structure):
    _fields_ = [('path', c.c_char_p), ('data',ptr), ('size', c.c_size_t), ('meta',c.c_char_p)]

@c.CFUNCTYPE(c.c_bool, u, ptr)
def environment(cmd, data):
    if cmd == 10:  # RETRO_ENVIRONMENT_SET_PIXEL_FORMAT
        return c.cast(data, c.POINTER(u))[0] == 2  # RGB565
    return False

@c.CFUNCTYPE(None, ptr, u, u, c.c_size_t)
def video(data, w, h, pitch):
    global image
    if data:
        image = Image.frombytes('RGB', (w,h), c.string_at(data,pitch*h), 'raw', 'BGR;16', pitch)

@c.CFUNCTYPE(c.c_size_t, ptr, c.c_size_t)
def audio(data, frames):
    global audio_frames
    audio_frames += frames
    return frames

@c.CFUNCTYPE(None)
def poll():
    pass

@c.CFUNCTYPE(c.c_int16, u,u,u,u)
def button(port, device, index, key):
    return int(bool(keys & (1<<key))) if port == 0 and device == 1 and key < 16 else 0

def run(n):
    for _ in range(n):
        core.retro_run()

def tap(key):
    global keys
    keys = 1 << buttons[key]
    run(3)
    keys = 0
    run(7)

def snap(name):
    assert image is not None and image.size == (240,160)
    assert len(image.getcolors(65536)) > 4
    image.resize((960,640), Image.Resampling.NEAREST).save(f'build/{name}.png')

def load():
    core.retro_set_environment(environment)
    core.retro_set_video_refresh(video)
    core.retro_set_audio_sample_batch(audio)
    core.retro_set_input_poll(poll)
    core.retro_set_input_state(button)
    core.retro_init()
    core.retro_load_game.restype = c.c_bool
    core.retro_get_memory_data.restype = ptr
    core.retro_get_memory_size.restype = c.c_size_t
    path = Path('Ghostlink.gba').absolute()
    data = path.read_bytes()
    assert (sum(data[0xa0:0xbe])+25)&255 == 0
    assert core.retro_load_game(c.byref(Rom(bytes(path),c.cast(c.c_char_p(data),ptr),len(data),None)))


def word(data, offset):
    return int.from_bytes(data[offset:offset+4], 'little')

def save():
    # Read only the Game Pak's SRAM. All gameplay goes through the joypad.
    assert core.retro_get_memory_size(0) == 32768
    sram = c.string_at(core.retro_get_memory_data(0), 2048)
    records = [sram[:1024],sram[1024:]]
    return max((r for r in records if r[:4]==b'GGL1'), key=lambda r:word(r,4))[12:]

def rotate(m):
    return (m<<1 & 15) | m>>3

def solve(i):
    # Save header + 24 processes, then the suspended board in game.h.
    data = save()
    assert data[26] == i and data[29] == 1, (i, data[:32])
    board = data[30+24*13:]
    target, w, h, _, cursor = board[:5]
    assert target == i and 12 <= w*h <= 35
    n = 0
    for j in range(w*h):
        current, solution = board[10+j],board[45+j]
        if current == solution:
            continue
        while cursor//w != j//w:
            tap('DOWN' if j>cursor else 'UP')
            cursor += w if j>cursor else -w
        while cursor != j:
            tap('RIGHT' if j>cursor else 'LEFT')
            cursor += 1 if j>cursor else -1
        if rotate(solution) == current:
            tap('B')
        else:
            tap('A')
            if rotate(current) != solution: tap('A')
        n += 1
        if i == 0 and n == 4: snap('rotate')
        if i == 23 and n == 15: snap('late')
    run(8)
    data = save()
    assert word(data,4) == word(data,8) == (2<<i)-1 and data[29]==0, (i,data[:32])

def campaign():
    load()
    run(80)
    snap('title')
    tap('START')
    snap('intro')
    tap('A')
    snap('net')
    for i in range(24):
        if i%4 == 0:
            snap(f'zone{i//4+1}')
        if i == 21:
            snap('wii')
        tap('A')
        if i == 0:
            snap('hack')
            tap('A')
            tap('START')
            snap('pause')
            saved = save()
            assert saved[29] == 1
            core.retro_reset()
            run(70)
            snap('continue')
            tap('START')
            tap('B')
            tap('START')
            tap('B')
            assert save()[26:30] == saved[26:30]
            assert save()[342+8] == 2
        solve(i)
        if i == 0: snap('result')
        tap('A')
        if i == 0:
            tap('A')
            snap('code')
            tap('RIGHT')
            assert save()[30] == 1
            tap('LEFT')
            for key in ['DOWN','DOWN','LEFT','DOWN','LEFT','DOWN']+['RIGHT']*3:
                tap(key)
            tap('R')
            snap('lab')
            tap('A')
            assert word(save(),16) == 1
            tap('R')
            snap('rig')
            tap('DOWN')
            tap('A')
            assert save()[23] == 1
            tap('UP')
            tap('START')
            tap('DOWN')
            tap('A')
            snap('guide')
            for page in range(6):
                tap('RIGHT')
                snap(f'guide{page+1}')
            tap('B')
            tap('B')
            tap('B')
        if i == 23:
            snap('ending')
            tap('A')
            break
        if i%4 == 3:
            tap('L')
            tap('A')
            assert save()[22] == i//4+1
        else:
            tap('DOWN')
    assert save()[28] == 1 and audio_frames>0
    core.retro_reset()
    run(60)
    tap('START')
    snap('complete')
    tap('START')
    assert word(save(),4) == 0xffffff and save()[28] == 1
    core.retro_unload_game()
    core.retro_deinit()
    print('mGBA passed 24 links, 24 stars, script edits, upgrades and two resets.')

if __name__ == '__main__':
    campaign()
