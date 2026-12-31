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
    checked(source, '3344140cb8677eb66d6380e85f7361c4473796da843639c61bc4d222dc286ac7', 'Vite output')
    header, body = source.split(opening, 1)
    _, footer = body.split(closing, 1)
    module = gzip.decompress((here / '053c0f8.js.gz').read_bytes())
    uploaded = header + opening + module + closing + footer
    checked(uploaded, '10b6665b0300c367c918ee9a8f1d6cde7c489bd9fa19d9d49aedccd603c63e36', 'Uploaded game')
    (work / 'uploaded.html').write_bytes(uploaded)
    wasm = re.search(rb'application/wasm;base64,([A-Za-z0-9+/=]+)', module)[1]
    (work / 'fast.wasm').write_bytes(base64.b64decode(wasm, validate=True))
    run('node', 'node_modules/wabt/bin/wasm2wat', work / 'fast.wasm', '--generate-names', '-o', work / 'fast.wat')
    run(sys.executable, here / 'band.py')
    run('node', here / 'first.mjs', work / 'uploaded.html')
    run(sys.executable, here / 'smooth/raster.py')
    run(sys.executable, here / 'smooth/build.py')
    result = (work / 'after.html').read_bytes()
    checked(result, 'a706944616514f13eac665a267de4b002ab11c99bd14d55db4ea60798f085ea5', 'Optimized release')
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
