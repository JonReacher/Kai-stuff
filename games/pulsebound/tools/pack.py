"""Package the game, including a download of the matching cartridge, for file:// use."""
from base64 import b64encode
from pathlib import Path

page = Path("web/template.html").read_text()
for name, path in [('WASM', 'build/game.wasm'), ('ROM', 'Pulsebound.gba')]:
    page = page.replace(f'__{name}__', b64encode(Path(path).read_bytes()).decode())
Path('Pulsebound.html').write_text(page)
