"""Build the checked-in scene pack from gm_mcdonalds.glb using NumPy and Pillow.

Gm_mcdonalds by CHANO, CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/).
https://sketchfab.com/3d-models/gm-mcdonalds-fd96c0f20e994e7da4b5a44d62a9ef92
Adapted for LOCKDOWN: extract hinged doors, identify clear panes, subdivide
large meshes for CPU rendering and losslessly repack textures and geometry.
"""
import argparse
import hashlib
import io
import json
from pathlib import Path
import struct
import zipfile

import numpy as np
from PIL import Image

SOURCE = 'b93804f1fa8984486a19f77a334effdfb6ae211224fa6456f2c3797386099716'
PIVOTS = [
    (-15.5443, 0, -.770321), (-15.5443, 0, 1.7795), (-1.571325, 0, 1.06555),
    (-10.2662, 0, 4.25282), (-13.3515, 0, 14.172), (-10.5975, 0, 14.172),
    (-1.1888, 0, 16.925),
]


def doors(material, triangles):
    """Split all pieces of each leaf together. The source groups them by finish."""
    result = np.full(len(triangles), -1)
    lo, hi = triangles.min(1), triangles.max(1)

    def inside(x1, x2, z1, z2, height=2.46):
        return ((lo >= [x1, 0, z1]) & (hi <= [x2, height, z2])).all(1)

    if material in (0, 6, 26, 30):
        double = inside(-15.60, -15.49, -.772, 1.782, 2.531)
        lintel = (lo[:, 1] > 2.528) & (hi[:, 2] - lo[:, 2] > 1.4)
        result[double & ~lintel] = triangles[double & ~lintel, :, 2].mean(1) >= .504589
        result[inside(-1.624, -1.518, -.211, 1.067, 2.531)] = 2
    if material in (26, 28, 9, 92):
        result[inside(-10.40, -10.14, 4.25, 5.51)] = 3
    if material in (0, 27, 28):
        result[inside(-13.39, -13.32, 14.17, 15.43)] = 4
        result[inside(-10.63, -10.57, 14.17, 15.43)] = 5
    if material in (0, 92):
        result[inside(-1.2, .07, 16.8, 17.05)] = 6
    return result


def chunks(pos, faces):
    """Keep nearby triangles in the same frustum bounds, notably parked cars."""
    ids, index = np.unique(faces.ravel(), return_inverse=True)
    if len(ids) > 2400:
        centers = pos[faces].mean(1)
        axis = np.ptp(centers, axis=0).argmax()
        if len(ids) > 8192 or np.ptp(centers[:, axis]) > 6:
            order = np.argsort(centers[:, axis], kind='stable')
            margin = len(order) // 5
            gaps = np.diff(centers[order, axis])
            cut = gaps[margin:-margin].argmax() + margin + 1
            if gaps[cut-1] < .4:
                cut = len(order) // 2
            for batch in (order[:cut], order[cut:]):
                yield from chunks(pos, faces[batch])
            return
    yield ids, index.astype('<u2')


def pack(source, destination):
    raw = source.read_bytes()
    if hashlib.sha256(raw).hexdigest() != SOURCE:
        raise ValueError('The source GLB changed. Check door placement and transforms.')
    size = struct.unpack_from('<I', raw, 12)[0]
    gltf = json.loads(raw[20:20 + size])
    binary = memoryview(raw)[28 + size:]

    def view(i):
        v = gltf['bufferViews'][i]
        start = v.get('byteOffset', 0)
        return binary[start:start + v['byteLength']]

    def read(i):
        a = gltf['accessors'][i]
        dtype = {5126: '<f4', 5125: '<u4', 5123: '<u2'}[a['componentType']]
        width = {'VEC2': 2, 'VEC3': 3, 'SCALAR': 1}[a['type']]
        return np.frombuffer(view(a['bufferView']), dtype, count=a['count'] * width,
                             offset=a.get('byteOffset', 0)).reshape(-1, width)

    def world(i):
        # The sole GLB root transform rotates the Source Z-up map into Y-up.
        xyz = read(i)[:, [0, 2, 1]]
        xyz[:, 2] *= -1
        return xyz

    data = bytearray()
    meshes = []
    for mesh in gltf['meshes']:
        p = mesh['primitives'][0]
        mat = p['material']
        a = p['attributes']
        pos, normal, uv = world(a['POSITION']), world(a['NORMAL']), read(a['TEXCOORD_0'])
        faces = read(p['indices']).reshape(-1, 3)
        parts = doors(mat, pos[faces])
        for part in np.unique(parts):
            for ids, index in chunks(pos, faces[parts == part]):
                # Typed views into one buffer, aligned even after an odd triangle count.
                data.extend(bytes(-len(data) % 4))
                meshes.append([mat, int(part), len(data), len(ids), len(index)])
                for attr in (pos, normal, uv):
                    data.extend(attr[ids].tobytes())
                data.extend(index.tobytes())
    assert max(m[3] for m in meshes) <= 8192
    assert sum(m[4] for m in meshes) == 490245
    assert set(m[1] for m in meshes) == set(range(-1, len(PIVOTS)))
    print(len(meshes), 'meshes,', max(m[3] for m in meshes), 'vertices max')
    for part in range(len(PIVOTS)):
        print('door', part, [(m[0], m[4] // 3) for m in meshes if m[1] == part])

    materials = [m['pbrMetallicRoughness']['baseColorTexture']['index'] for m in gltf['materials']]
    metadata = dict(pivots=PIVOTS, meshes=meshes, materials=materials, credit=gltf['asset']['extras'])
    with zipfile.ZipFile(destination, 'w') as archive:
        def write(name, blob, compression=zipfile.ZIP_DEFLATED):
            archive.writestr(zipfile.ZipInfo(name), blob, compress_type=compression)

        write('scene.json', json.dumps(metadata, separators=(',', ':')))
        write('mesh.bin', data)
        for i, texture in enumerate(gltf['textures']):
            # Glass uses a clear material instead of the original opaque panel.
            if i == materials[26]:
                continue
            image = gltf['images'][texture['source']]
            png = view(image['bufferView'])
            original = Image.open(io.BytesIO(png)).convert('RGB')
            stream = io.BytesIO()
            original.save(stream, format='WEBP', lossless=True, method=4)
            webp = stream.getvalue()
            if len(webp) < len(png):
                write(str(i) + '.webp', webp, zipfile.ZIP_STORED)
            else:
                write(str(i) + '.png', png, zipfile.ZIP_STORED)
    print(destination, destination.stat().st_size, 'bytes')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', type=Path)
    parser.add_argument('--output', type=Path, default=Path(__file__).with_name('restaurant.bin'))
    args = parser.parse_args()
    pack(args.source, args.output)
