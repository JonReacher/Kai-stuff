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


def minimal_hud(html):
    # The hosted and offline builds share the same verified Vite shell.
    start = html.index(b'<section id="hud"')
    end = html.index(b'</section>', start)
    hud = html[start:end]
    for pattern, replacement in [
        (rb' <div id="location">.*\n', b''),
        (rb' <div id="compass">.*\n', b''),
        (rb'<span id="stance"></span>', b''),
        (rb'<div id="reticle">.*?</div>', b'<div id="aimDot" hidden></div>'),
    ]:
        hud, count = re.subn(pattern, replacement, hud)
        if count != 1:
            raise SystemExit(f'Unexpected HUD markup for {pattern!r}')
    return html[:start] + hud + html[end:]


def main():
    # Refuse to silently discard edits to the older Vite source tree.
    source = (work / 'source.html').read_bytes()
    checked(source, 'efe5ebc3c0bc5bf988a361fe23e1bb1ecfb0b9ddd93302cec3e5140af76653f5', 'Vite output')
    header, body = source.split(opening, 1)
    _, footer = body.split(closing, 1)
    module = gzip.decompress((here / '053c0f8.js.gz').read_bytes())
    uploaded = header + opening + module + closing + footer
    checked(uploaded, '6b00021688a82241278280ebb68e8baca4f7bb4fd5b3c07bd107f181c7fbb940', 'Uploaded game')
    (work / 'uploaded.html').write_bytes(uploaded)
    wasm = re.search(rb'application/wasm;base64,([A-Za-z0-9+/=]+)', module)[1]
    (work / 'fast.wasm').write_bytes(base64.b64decode(wasm, validate=True))
    run('node', 'node_modules/wabt/bin/wasm2wat', work / 'fast.wasm', '--generate-names', '-o', work / 'fast.wat')
    run(sys.executable, here / 'band.py')
    run('node', here / 'first.mjs', work / 'uploaded.html')
    run(sys.executable, here / 'smooth/raster.py')
    run(sys.executable, here / 'smooth/build.py')
    result = (work / 'after.html').read_bytes()
    checked(result, '4566ddbd5109f9debd67372d084470ef3c7a703ebb82eacc31c37d762fc78dde', 'Optimized release')
    (work / 'after.html').replace(work / 'smooth.html')
    run('node', here / 'laptop/build.mjs')
    result = (work / 'laptop.html').read_bytes()
    checked(result, '6a7bb12c7f68f90a4e027bc1fe8a1e62a30e3964274307e315420c197c8ad7fb', 'Laptop release')
    run('node', here / 'incident/build.mjs')
    result = minimal_hud((work / 'incident.html').read_bytes())
    (work / 'incident.html').write_bytes(result)
    checked(result, '499f86da07ad3c37f9013dfa97b4c51a8735026417f1a9f148b5f969652379eb', 'Display collisions, blood and gunfire release')
    # The hosted entry uses the same program and a separate mall.bin.
    script = result.split(opening, 1)[1].split(closing, 1)[0]
    entry, = (dist / 'assets').glob('*.js')
    name = 'index-' + hashlib.sha256(script).hexdigest()[:12] + '.js'
    page = dist / 'index.html'
    html = minimal_hud(page.read_bytes()).decode('utf-8')
    if html.count(entry.name) != 1:
        raise SystemExit('Unexpected Vite entry point')
    # Extract the same packs verified by the offline digest. Keep the hosted
    # menu small and fetch each gun and map only on first use.
    for pack in re.finditer(rb'<script type="text/plain" id="(pack-[a-z0-9]+-[a-f0-9]{12})">([^<]+)</script>', result):
        data = base64.b64decode(pack[2], validate=True)
        pack_name = pack[1].decode('ascii')
        if not pack_name.endswith(hashlib.sha256(data).hexdigest()[:12]):
            raise SystemExit(f'Unexpected {pack_name} content')
        (dist / 'assets' / (pack_name + '.bin')).write_bytes(data)
    entry.write_bytes(script)
    entry.rename(entry.with_name(name))
    page.write_text(html.replace(entry.name, name), encoding='utf-8')
    (work / 'incident.html').replace('Lockdown.html')
    print('Verified Lockdown.html and updated the hosted module.')


if __name__ == '__main__':
    main()
