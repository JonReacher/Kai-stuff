#!/bin/sh
set -eu
python3 pack.py
python3 -m ziglang c++ -target x86_64-windows-gnu -std=c++17 -O2 -s -fno-exceptions -fno-rtti -nostdlib++ -Wno-c++11-narrowing src/windows.cpp build/app.res -Wl,--subsystem,windows -lopengl32 -lwinmm -lgdi32 -luser32 -lole32 -lwindowscodecs -o build/Earthshift-Remake-Windows.exe
python3 - <<'PY'
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
folder = Path('build')
game = folder / 'Earthshift-Remake-Windows.exe'
archive = folder / 'Earthshift-Windows.zip'
with ZipFile(archive, 'w', ZIP_DEFLATED, compresslevel=9) as out:
    out.write(game, game.name)
    out.write('README.md')
    for notice in sorted(Path('assets').glob('*LICENSE*')):
        out.write(notice, 'licenses/' + notice.name)
with ZipFile(archive) as check:
    assert check.testzip() is None
    assert check.read(game.name) == game.read_bytes()
print(game, archive)
PY
