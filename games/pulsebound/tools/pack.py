"""Package the game, including a download of the matching cartridge, for file:// use."""
from base64 import b64encode
from pathlib import Path


def wordmark():
    # All the web header needs is this small 6x7 pixel alphabet.
    glyphs = {
        'K': (51,54,60,56,60,54,51), 'A': (30,51,51,63,51,51,51),
        'I': (63,12,12,12,12,12,63), 'R': (62,51,51,62,60,54,51),
        'C': (31,48,48,48,48,48,31), 'D': (62,51,51,51,51,51,62),
        'E': (63,48,48,62,48,48,63),
    }
    commands = []
    x = 0
    for letter in 'KAI ARCADE':
        if letter == ' ':
            x += 3
            continue
        for y,row in enumerate(glyphs[letter],1):
            for i in range(6):
                if row & (32>>i):
                    commands.append(f'M{x+i} {y}h1v1h-1z')
        x += 8
    return ''.join(commands)


page = Path('web/template.html').read_text().replace('__WORDMARK__',wordmark())
for name, path in [('WASM', 'build/game.wasm'), ('ROM', 'Pulsebound.gba')]:
    page = page.replace(f'__{name}__', b64encode(Path(path).read_bytes()).decode())
Path('Pulsebound.html').write_text(page)
