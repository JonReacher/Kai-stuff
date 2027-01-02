"""Convert the supplied Maple Lantern House GLB to the standalone game's mesh stream.

Usage: python tools/release/house/pack.py maple_lantern_house.glb
Requires NumPy and Pillow. The two GLB root rotations cancel; coordinates are metres.
"""
import io
import json
from pathlib import Path
import struct
import sys
import zipfile

import numpy as np
from PIL import Image


def load(path):
    with open(path, 'rb') as source:
        magic, version, _, size, _ = struct.unpack('<4s4I', source.read(20))
        assert magic == b'glTF' and version == 2
        scene = json.loads(source.read(size))
        source.read(8)
        data = source.read()

    def read(index):
        a = scene['accessors'][index]
        view = scene['bufferViews'][a['bufferView']]
        n = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}[a['type']]
        dt = np.dtype({5126: '<f4', 5123: '<u2', 5125: '<u4'}[a['componentType']])
        return np.ndarray((a['count'], n), dt, data,
                          view.get('byteOffset', 0) + a.get('byteOffset', 0),
                          strides=(view.get('byteStride', n * dt.itemsize), dt.itemsize))

    def texture(index):
        image = scene['images'][scene['textures'][index]['source']]
        view = scene['bufferViews'][image['bufferView']]
        offset = view.get('byteOffset', 0)
        return Image.open(io.BytesIO(data[offset:offset + view['byteLength']]))

    return scene, read, texture


def batches(triangles, pos):
    """The software renderer holds up to 8192 transformed vertices per draw."""
    used, faces = np.unique(triangles, return_inverse=True)
    if len(used) <= 8192:
        yield used, faces
        return
    centers = pos[triangles].mean(axis=1)
    axis = np.ptp(centers, axis=0).argmax()
    for chunk in np.array_split(triangles[centers[:, axis].argsort()], 2):
        yield from batches(chunk, pos)


def pack(path):
    scene, read, texture = load(path)
    materials, meshes, files = [], [], {}
    mesh = bytearray()
    # Hinge, closed leaf vector. Reuse the original raised panel for the
    # framed bedroom and bathroom openings. Keep wide archways unobstructed.
    doors = [[.992, 0, 3.85, 1.055, 0], [-1.942, 0, -3.88, .702, 0],
             [-.538, 0, -3.88, -.702, 0], [.18, 3.02, 1.18, 0, 1.01],
             [-2.5, 3.02, -1.55, 0, .85]]
    for mat in scene['materials']:
        pbr = mat['pbrMetallicRoughness']
        tex = pbr.get('baseColorTexture', {}).get('index')
        materials.append([tex, mat.get('alphaCutoff', 0), pbr.get('baseColorFactor', [1])[0]])
        if tex is None or f'{tex}.webp' in files:
            continue
        image = texture(tex)
        # Keep the interior atlases sharp. Budget less space for distant foliage.
        size = 2048 if tex < 12 else 1024 if tex in (13, 19, 28, 34) else 512
        image.thumbnail((size, size), Image.Resampling.LANCZOS)
        out = io.BytesIO()
        image.save(out, 'WEBP', quality=88 if tex < 12 else 79, method=4)
        files[f'{tex}.webp'] = out.getvalue()

    for obj in scene['meshes']:
        prim, = obj['primitives']
        material = prim['material']
        pos, normal, uv = [read(prim['attributes'][key]) for key in ('POSITION', 'NORMAL', 'TEXCOORD_0')]
        triangles = read(prim['indices']).reshape(-1, 3)
        # The end caps and ribs of the two porch roofs pierce the bedroom
        # and landing. Terminate them within the wall above the window trim.
        if material in (5, 6):
            pos = pos.copy()
            x, y, z = pos.T
            porch = (z > 3.2) & (z < 3.31) & (y > 6.38) & (y < 6.46)
            z[porch] += .56
            ends = (z > 3.2) & (z < 5.1) & (y > 3.38) & (y < 6.46)
            x[ends & (abs(x + 3.53) < .05)] -= .115
            x[ends & (abs(x - .115) < .05)] += .1
            z[ends & (y < 3.45) & (z < 3.3)] += .6
        # Each open door is part of a larger unlit atlas. Cut out complete
        # triangles, including trim and the two brass handles at the back.
        x, y, z = pos[triangles].mean(axis=1).T
        group = np.full(len(x), -1)
        if material == 1:
            group[(x > .96) & (x < 1.03) & (z > 2.91) & (z < 3.845) & (y < 2.05)] = 0
        if material in (5, 7):
            for i in (1, 2):
                group[(abs(x - doors[i][0]) < .065) & (z > -4.59) & (z < -3.85)
                      & (y > .03) & (y < 2.18)] = i
        # Rear French doors contain smoked inserts on the veranda atlas.
        # Separate the inserts from the structural stiles and rails.
        batches_by_door = []
        for door in sorted(set(group.tolist()) | ({3, 4} if material == 1 else set())):
            mask = group == (door if door < 3 else 0)
            if material == 5 and door > 0:
                pane = (abs(pos[triangles, 0] - doors[door][0]) < .006).all(axis=1)
                batches_by_door.append((door, 3, triangles[mask & pane]))
                mask &= ~pane
            batches_by_door.append((door, material, triangles[mask]))
        for door, finish, selected in batches_by_door:
            for used, faces in batches(selected, pos):
                vertices, normals = pos[used].copy(), normal[used].copy()
                if door >= 0:
                    origin = doors[door if door < 3 else 0]
                    vertices -= origin[:3]
                    if door >= 3:
                        vertices[:, 0] *= -1
                        vertices[:, 2] *= -1
                        normals[:, [0, 2]] *= -1
                    else:
                        sign = 1 if door == 2 else -1
                        for a in (vertices, normals):
                            a[:, [0, 2]] = sign * a[:, [2, 0]] * [1, -1]
                    axis = 0 if door < 3 else 2
                    vertices[:, axis] *= abs(doors[door][3+axis//2]) / np.abs(vertices[:, axis]).max()
                    if door >= 3:
                        vertices[:, 1] *= 2.21 / 2.048
                # Per-channel quantization keeps sub-millimetre interior detail.
                attr = np.column_stack([vertices, uv[used]])
                low = attr.min(axis=0)
                step = np.maximum(np.ptp(attr, axis=0), 1e-7) / 65535
                meshes.append([finish, int(door), len(mesh), len(used), faces.size, low.tolist(), step.tolist()])
                mesh.extend(np.rint((attr-low)/step).astype('<u2').tobytes())
                mesh.extend(np.rint(normals*127).astype('i1').tobytes())
                if len(mesh) % 2:
                    mesh.append(0)
                mesh.extend(faces.astype('<u2').tobytes())
    metadata = dict(credit=scene['asset']['extras'], changes='Optimized for LOCKDOWN with hinged doors, interactive glass and fitted porch roofs.',
                    materials=materials, doors=doors, meshes=meshes)
    files['scene.json'] = json.dumps(metadata, separators=(',', ':')).encode()
    files['mesh.bin'] = mesh
    with zipfile.ZipFile(Path(__file__).with_name('house.bin'), 'w') as out:
        for name, data in files.items():
            out.writestr(zipfile.ZipInfo(name), data, zipfile.ZIP_DEFLATED, compresslevel=9)


if __name__ == '__main__':
    pack(sys.argv[1])
