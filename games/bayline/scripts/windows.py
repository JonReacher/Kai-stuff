"""Package the standalone game with the official Windows x64 Electron runtime."""
from hashlib import sha256
from pathlib import Path
import shutil
import sys
from urllib.request import urlopen
from zipfile import ZipFile, ZIP_DEFLATED

VERSION = '45.8.2'
CHECKSUM = '995589212d0daceb6e37e828dcc565765c343aba9bf2b7acbc4f912c8b1be3b3'
ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / 'dist'
FILENAME = f'electron-v{VERSION}-win32-x64.zip'
URL = f'https://github.com/electron/electron/releases/download/v{VERSION}/{FILENAME}'
archive = Path(sys.argv[1]) if len(sys.argv) > 1 else DIST / FILENAME
if not archive.exists():
    with urlopen(URL, timeout=120) as src, archive.open('wb') as out:
        shutil.copyfileobj(src, out)
digest = sha256()
with archive.open('rb') as f:
    for block in iter(lambda: f.read(1024 * 1024), b''):
        digest.update(block)
if digest.hexdigest() != CHECKSUM:
    raise SystemExit('Unexpected Electron runtime checksum')

instructions = """Bayline for Windows x64

Extract the entire Bayline folder, then open Bayline.exe.
Keep the folders and libraries next to it. An internet connection is not required.

Drag between stations or tap one and then another. Drag track onto a
station to insert it. Tap a train to manage its carriages or change lines.
Choose How to play on the title screen for a short lesson.

Space pauses or resumes. F toggles triple speed. M toggles sound.
Z undoes the last network edit. F11 toggles fullscreen.
Scroll to zoom. Drag the map to pan. 0 resets the camera.

The game saves locally on this PC. A saved game opens paused.
"""
destination = DIST / 'Bayline-Windows-x64.zip'
with ZipFile(archive) as runtime, ZipFile(destination, 'w', ZIP_DEFLATED, compresslevel=6) as out:
    for name in runtime.namelist():
        if name == 'resources/default_app.asar':
            continue
        renamed = 'Bayline.exe' if name == 'electron.exe' else name
        with runtime.open(name) as source, out.open('Bayline/' + renamed, 'w') as target:
            shutil.copyfileobj(source, target)
    out.writestr('Bayline/Read me.txt', instructions.replace('\n', '\r\n'))
    for file in [ROOT/'desktop'/'main.cjs', ROOT/'desktop'/'package.json', DIST/'index.html']:
        out.write(file, 'Bayline/resources/app/' + file.name)
with ZipFile(destination) as package:
    if package.testzip() is not None:
        raise SystemExit('Archive validation failed')
    if package.read('Bayline/resources/app/index.html') != (DIST/'index.html').read_bytes():
        raise SystemExit('Packaged game did not match the browser build')
print(destination)
