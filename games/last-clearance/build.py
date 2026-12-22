"""Install the Sector 09 extension into the exact 0.1 cartridge."""
from pathlib import Path
import hashlib
import os
import struct
import subprocess
import sys

ROOT = Path(__file__).resolve().parent
os.chdir(ROOT)
ROM = 0x08000000
BASE_SHA = '3f4fd7bb12aadd99addaa8dddda84f2fbe67405be5f2bc2be2f1a59776f8198a'
image = bytearray(Path('base/LastClearance-0.1.gba').read_bytes())
if hashlib.sha256(image).hexdigest() != BASE_SHA:
    sys.exit('Unsupported base ROM. Expected the unmodified 0.1 demo.')
Path('build').mkdir(exist_ok=True)
prefix = os.getenv('CROSS_COMPILE','arm-none-eabi-')
elf = 'build/extension.elf'
subprocess.run([prefix+'gcc','-mcpu=arm7tdmi','-mthumb','-mthumb-interwork',
    '-std=c11','-Os','-ffreestanding','-fno-builtin','-fno-common','-fno-unwind-tables',
    '-Wall','-Wextra','-Werror','-nostdlib','-Wl,-T,src/extension.ld',
    *sorted(Path('src').glob('*.c')),'-lgcc','-o',elf],check=True)
subprocess.run([prefix+'objcopy','-O','binary',elf,'build/extension.bin'],check=True)
nm = subprocess.check_output([prefix+'nm','-n',elf],text=True)
symbols = {s[2]:int(s[0],16)-ROM for s in map(str.split,nm.splitlines()) if len(s)==3}
image.extend(Path('build/extension.bin').read_bytes())
touched=set()

def patch(pc,*parts):
    """Thumb-1 halfwords, BL to a linked symbol or local B to an original offset."""
    for part in parts:
        if isinstance(part,str):
            delta=symbols[part]-pc-4
            assert delta%2==0 and -(1<<22)<=delta<1<<22
            ops=[0xf000|((delta>>12)&2047),0xf800|((delta>>1)&2047)]
        elif isinstance(part,tuple):
            delta=part[0]-pc-4
            assert delta%2==0 and -2048<=delta<2048
            ops=[0xe000|((delta>>1)&2047)]
        else:
            ops=[part]
        for op in ops:
            assert pc not in touched and 0xc0<=pc<0x438c
            touched.add(pc)
            struct.pack_into('<H',image,pc,op)
            pc+=2

# The 0.1 main loop owns all controls and wait states. r11 is the Booth pointer,
# r10 the watch or paper color, r9 the face / menu count, r6 the active tab.
patch(0x29da,'roster')
patch(0x2a44,'roster_input',0x465b,0x6a1b,0x469a,0x2800,0xd000,(0x2a66,),(0x2582,))
patch(0x2b38,'start_watch')
patch(0x0c68,'clock_minutes')
patch(0x0bee,'clear_booth',(0x0c06,))
patch(0x36d6,'open_guide')
patch(0x2ea6,'noon',(0x2bac,))
# Replace only the shuffle and generated fields. Keep native portraits/timers.
# r0 -> r9, [sp+8] = watch. Continue at native paper setup.
patch(0x2bba,'new_file',0x4681,0x465b,0x6a1b,0x9302,(0x2cd0,))
patch(0x2dfc,'show_tab',(0x30a4,))
patch(0x2d32,'speech',(0x2d58,))
patch(0x36e8,'blood_test',(0x36f6,))
# After scoring, r6 still holds the player's decision.
patch(0x3b98,0x0030,'show_call',(0x3e2e,))
# Preserve chat art, choices, replies and original pool. Provide one record at
# sp+16 with zero index, after replaying the 68-byte stack allocation.
patch(0x0e76,0xb091,'conversation',0x9004,0x2100,(0x0e8a,))
patch(0x0e9e,0x9b04)
for site in (0x0ecc,0x1156,0x2cdc,0x32e6,0x35aa,0x36fe,0x3718,0x3b44,0x3e12,0x40b8):
    patch(site,'booth_scene')
for site in (0x3d70,0x3ff6,0x4180):
    patch(site,'finish_watch')
patch(0x22cc,'save_profile')  # live replacement, never a drill
assert len(image)<=262144
image.extend(b'\xff'*(262144-len(image)))
assert (sum(image[0xa0:0xbe])+0x19)&255==0
Path('LastClearance.gba').write_bytes(image)
print(f'0.1 base + {len(touched)*2} patched bytes + {Path("build/extension.bin").stat().st_size} byte extension')
