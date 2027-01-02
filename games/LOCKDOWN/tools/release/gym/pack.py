"""Extract the single-storey footprint and original court from 16RA Gym.glb."""
import io
import json
from pathlib import Path
import struct
import sys
import zipfile

from PIL import Image

source = Path(sys.argv[1]).read_bytes()
length = struct.unpack_from('<I', source, 12)[0]
model = json.loads(source[20:20+length])
nodes = {node['name']: node for node in model['nodes']}
binary = memoryview(source)[28+length:]


def rectangle(name):
    # The building is axis-aligned. Ignore the ring hierarchy, old door
    # placeholders, duplicate floor planes, stair treads and upper deck.
    node = nodes[name]
    assert 'rotation' not in node and 'matrix' not in node
    primitive = model['meshes'][node['mesh']]['primitives'][0]
    bounds = model['accessors'][primitive['attributes']['POSITION']]
    return [round(node['translation'][axis]+bounds[side][axis]*node['scale'][axis], 3)
            for side in ('min', 'max') for axis in (0, 2)]


# Preserve the court walls, both banks of changing rooms, training suites
# and service wing. The layout code joins gaps and replaces missing walls.
walls = {i: rectangle(f'Cube.{i:03}' if i else 'Cube')
         for i in [*range(17), 18, 20, 21, 29, 30, 31, 32, 58, 62, 63, 64,
                   68, 76, 77, 102, 104, 105, 106, 107, 108, 118, 120, 121, 122, 137]}
data = dict(walls=walls, court=rectangle('Gym floor'), doors=[])
image = next(i for i in model['images'] if i['name'] == 'Gym floor')
view = model['bufferViews'][image['bufferView']]
offset = view.get('byteOffset', 0)
court = Image.open(io.BytesIO(binary[offset:offset+view['byteLength']]))
buf = io.BytesIO()
court.convert('RGB').resize((2048, 1224), Image.Resampling.LANCZOS).save(buf, 'WEBP', quality=91)
with zipfile.ZipFile(Path(__file__).with_name('gym.bin'), 'w') as pack:
    for name, content in [('scene.json', json.dumps(data).encode()), ('0.webp', buf.getvalue())]:
        pack.writestr(zipfile.ZipInfo(name), content, compress_type=zipfile.ZIP_DEFLATED)
