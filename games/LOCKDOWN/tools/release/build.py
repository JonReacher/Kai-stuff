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
    checked(source, '4efe449a8f9eebc02e4890785dc7b78d38d0da764b05d8a2bbcf101f0aa0a680', 'Vite output')
    header, body = source.split(opening, 1)
    _, footer = body.split(closing, 1)
    module = gzip.decompress((here / '053c0f8.js.gz').read_bytes())
    uploaded = header + opening + module + closing + footer
    checked(uploaded, '0f3a8ee03e38a67715f355b006a09fd5ef10673e1a2b214d51b5066015a21120', 'Uploaded game')
    (work / 'uploaded.html').write_bytes(uploaded)
    wasm = re.search(rb'application/wasm;base64,([A-Za-z0-9+/=]+)', module)[1]
    (work / 'fast.wasm').write_bytes(base64.b64decode(wasm, validate=True))
    run('node', 'node_modules/wabt/bin/wasm2wat', work / 'fast.wasm', '--generate-names', '-o', work / 'fast.wat')
    run(sys.executable, here / 'band.py')
    run('node', here / 'first.mjs', work / 'uploaded.html')
    run(sys.executable, here / 'smooth/raster.py')
    run(sys.executable, here / 'smooth/build.py')
    result = (work / 'after.html').read_bytes()
    checked(result, '2780e4504369cf579fc7df3d799ce3f3892754923ba9aa04f7ced7530e17d9a6', 'Optimized release')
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
    (work / 'after.html').replace('Lockdown.html')
    print('Verified Lockdown.html and updated the hosted module.')


if __name__ == '__main__':
    main()
