"""Bundle only the native build, licenses, game code and guides."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED

root = Path(__file__).resolve().parent
assert (root / 'Rivetfall.exe').read_bytes()[:2] == b'MZ'
files = ['Rivetfall.exe', 'README.md', 'ARCHITECTURE.md', 'TESTING.md', 'Makefile',
         'dependencies.sh', 'icon.rc', 'rivet.ico', 'icon.py', 'package.py', '.clang-format']
for folder in ['src', 'assets', 'evidence']:
    files.extend(sorted(str(p.relative_to(root)) for p in (root / folder).iterdir() if p.is_file()))
with ZipFile(root / 'Rivetfall-Windows-x64.zip', 'w', ZIP_DEFLATED, compresslevel=9) as bundle:
    for path in files:
        bundle.write(root / path, 'Rivetfall/' + path)
with ZipFile(root / 'Rivetfall-Windows-x64.zip') as bundle:
    assert bundle.testzip() is None
    print(f'Checked {len(bundle.filelist)} files.')
