"""Rebuild the verified offline game from the uploaded module and Vite shell."""
import base64
import gzip
import hashlib
from pathlib import Path
import re
import subprocess
import sys

here = Path(__file__).resolve().parent
work = Path('.release')
dist = Path('dist')
opening = b'<script type="module">'
closing = b'</script>'


def checked(data, expected, name):
    digest = hashlib.sha256(data).hexdigest()
    if digest != expected:
        raise SystemExit(f'{name} has changed ({digest}). See HANDOFF.md before replacing Lockdown.html.')


def run(*args):
    subprocess.run(args, check=True)


def main():
    # Refuse to silently discard edits to the older Vite source tree.
    source = (work / 'source.html').read_bytes()
    checked(source, 'c590eb85d47985740ff5b1773bd80f79ed817bc79aeed6d4c2c92bf73c901b23', 'Vite output')
    header, body = source.split(opening, 1)
    _, footer = body.split(closing, 1)
    module = gzip.decompress((here / '053c0f8.js.gz').read_bytes())
    uploaded = header + opening + module + closing + footer
    checked(uploaded, '91861a0afd62030e621f74da2f7461198594010c04fc8198e731611c40b46e0b', 'Uploaded game')
    (work / 'uploaded.html').write_bytes(uploaded)
    wasm = re.search(rb'application/wasm;base64,([A-Za-z0-9+/=]+)', module)[1]
    (work / 'fast.wasm').write_bytes(base64.b64decode(wasm, validate=True))
    run('node', 'node_modules/wabt/bin/wasm2wat', work / 'fast.wasm', '--generate-names', '-o', work / 'fast.wat')
    run(sys.executable, here / 'band.py')
    run('node', here / 'first.mjs', work / 'uploaded.html')
    run(sys.executable, here / 'smooth/raster.py')
    run(sys.executable, here / 'smooth/build.py')
    result = (work / 'after.html').read_bytes()
    checked(result, '8e95e805f2c400687734ecfcded6b9113fdabcc0d1ebf4a3e4b8231db392b91c', 'Optimized release')
    (work / 'after.html').replace(work / 'smooth.html')
    run('node', here / 'laptop/build.mjs')
    result = (work / 'laptop.html').read_bytes()
    checked(result, '99d13ebcb93de1a55ccc0e4a87cd23317e7c9ddfc97274badee50c0b4469e815', 'Laptop release')
    # The hosted entry uses the same program and a separate mall.bin.
    script = result.split(opening, 1)[1].split(closing, 1)[0]
    entry, = (dist / 'assets').glob('*.js')
    name = 'index-' + hashlib.sha256(script).hexdigest()[:12] + '.js'
    page = dist / 'index.html'
    html = page.read_text(encoding='utf-8')
    if html.count(entry.name) != 1:
        raise SystemExit('Unexpected Vite entry point')
    entry.write_bytes(script)
    entry.rename(entry.with_name(name))
    page.write_text(html.replace(entry.name, name), encoding='utf-8')
    (work / 'laptop.html').replace('Lockdown.html')
    print('Verified Lockdown.html and updated the hosted module.')


if __name__ == '__main__':
    main()
