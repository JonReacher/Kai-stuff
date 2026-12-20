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
    # Inspect only SRAM. Input always goes through the emulated joypad.
    assert core.retro_get_memory_size(0) == 32768
    sram = c.string_at(core.retro_get_memory_data(0), 6144)
    assert sram[:4096] == reserved
    records = [sram[4096:5120], sram[5120:6144]]
    return max((r for r in records if r[:4] == b'GLN2'), key=lambda r: word(r, 4))[12:]


def press(*sequence):
    for key in sequence:
        tap(key)


def checkpoint():
    tap('START')
    data = save()
    tap('B')
    return data


def play():
    global reserved
    load()
    run(80)
    reserved = c.string_at(core.retro_get_memory_data(0), 4096)
    snap('network')
    tap('A')
    assert save()[61] == 1
    press('A', 'A')
    run(135)
    assert save()[60] == 3 and word(save(), 0) == 51 and word(save(), 4) == 6
    snap('terminal')

    # Change the first guard and launch farm on four home threads.
    tap('R')
    snap('editor')
    press('RIGHT', 'RIGHT', 'A', 'UP', 'A')
    assert save()[76] == 45
    press('START', 'UP', 'RIGHT', 'RIGHT', 'RIGHT', 'A')
    assert save()[156:160] == bytes([0, 1, 0, 4]) and save()[163] == 1
    run(1100)
    data = checkpoint()
    assert word(data, 0) >= 600 and word(data, 4) >= 36, (word(data, 0), word(data, 4))
    # Connect to GBC and run another copy from GB, since home is full.
    press('B', 'B', 'DOWN', 'A', 'A', 'R', 'START', 'A')
    assert save()[60:62] == bytes([7, 2])
    assert save()[172:176] == bytes([1, 2, 0, 1]) and save()[179] == 1
    run(350)
    # Reach GBA through GB. Launch on GBC and monitor all three jobs.
    press('B', 'B', 'UP', 'RIGHT', 'A', 'A', 'R', 'START', 'UP', 'RIGHT', 'A')
    run(400)
    data = checkpoint()
    assert data[60:62] == bytes([15, 3])
    assert data[188:192] == bytes([2, 3, 0, 2]) and data[195] == 1
    assert min(word(data, i) for i in [148, 164, 180]) > 0
    snap('jobs')
    # Reboot with the same SRAM, verify the editor, processes and earnings.
    core.retro_reset()
    run(80)
    tap('SELECT')
    run(370)
    restored = checkpoint()
    assert restored[60:62] == bytes([15, 3]) and restored[76] == 45
    assert restored[163:196:16] == bytes([1, 1, 1])
    assert word(restored, 0) > word(data, 0)
    tap('L')
    assert save()[163:196:16] == bytes([0, 1, 1])
    press('B', 'L', 'A')
    assert save()[69] == 1
    if os.environ.get('FULL_RUN'):
        playthrough()
    assert audio_frames > 0
    print('mGBA passed: three hosts, live edit, jobs, SRAM reboot, stop and RAM purchase.')
    core.retro_unload_game()
    core.retro_deinit()


def playthrough():
    # The upgraded home machine has room for two four-thread farms.
    press('DOWN', 'A', 'B')
    for target, xp, path in [(4, 144, ['DOWN']), (5, 1000, ['UP', 'RIGHT']), (6, 5200, ['DOWN'])]:
        for _ in range(60):
            if word(checkpoint(), 4) >= xp:
                break
            run(360)
        data = save()
        print('xp', word(data, 4), 'money', word(data, 0), 'seconds', word(data, 36), flush=True)
        assert word(data, 4) >= xp
        press('B', *path, 'A', 'A')
        assert save()[61] == target and save()[60] == (1 << (target + 1)) - 1
        press('R', 'START', 'UP', 'RIGHT', 'RIGHT', 'RIGHT', 'A')
        run(310)
        press('B', 'L', 'A', 'B')
    assert save()[60] == 127
    tap('B')
    snap('rooted')
    tap('SELECT')
    snap('alljobs')
    print('mGBA passed: root access on all six handhelds.')


if __name__ == '__main__':
    play()
