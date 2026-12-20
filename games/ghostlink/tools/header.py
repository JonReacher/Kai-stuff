"""Finish a homebrew Game Pak header and pad to a power-of-two size."""
import sys
from pathlib import Path

path = Path(sys.argv[1])
rom = bytearray(path.read_bytes())
# Fixed 156-byte boot sequence required by the AGB BIOS.
fixed = bytes.fromhex("""
24ffae51699aa2213d84820a84e409ad11248b98c0817f21a352be199309ce20
10464a4af82731ec58c7e83382e3cebf85f4df94ce4b09c194568ac01372a7fc
9f844d73a3ca9a615897a327fc039876231dc7610304ae56bf38840040a70efd
ff52fe036f9530f197fbc08560d68025a963be03014e38e2f9a234ffbb3e0344
780090cb88113a9465c07c6387f03cafd625e48b380aac7221d4f807
""")
assert len(fixed) == 156 and rom[3] == 0xEA
rom[4:160] = fixed
rom[160:178] = b'GHOSTLINK   AGLK00'
rom[178] = 0x96
rom[189] = (-25 - sum(rom[160:189])) & 255
rom += b'\xff' * ((1 << (len(rom) - 1).bit_length()) - len(rom))
path.write_bytes(rom)
print(f'{path}  {len(rom) // 1024} KiB')
