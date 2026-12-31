"""Re-import the original .38 Special, Dot Sight and JTH SCAR Reflex GLBs.

Run python3 tools/release/armory/pack.py <source-directory> with Pillow, NumPy
and SciPy. Regular builds read the preprocessed gear.bin directly.
"""
import io
import json
from pathlib import Path
import struct
import sys
import zipfile

import numpy as np
from PIL import Image
from scipy.sparse import csr_matrix, csgraph
from scipy.spatial.transform import Rotation


def read(directory, name):
    """Read the packed position, normal, UV and index arrays in these GLBs."""
    path = next(directory.rglob(name + '.glb'))
    glb = path.read_bytes()
    end = 20 + struct.unpack('<I', glb[12:16])[0]
    obj = json.loads(glb[20:end])
    data = memoryview(glb)[end + 8:]
    parts = []

    def view(i):
        v = obj['bufferViews'][i]
        offset = v.get('byteOffset', 0)
        return data[offset:offset + v['byteLength']]

    def attr(i):
        a = obj['accessors'][i]
        dtype = {5123: '<u2', 5125: '<u4', 5126: '<f4'}[a['componentType']]
        width = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}[a['type']]
        values = np.frombuffer(view(a['bufferView']), dtype=dtype, count=a['count'] * width,
                               offset=a.get('byteOffset', 0))
        return values.reshape(a['count'], width)

    def parse(i, transform):
        node = obj['nodes'][i]
        if 'matrix' in node:
            matrix = np.array(node['matrix']).reshape(4, 4).T
        else:
            matrix = np.eye(4)
            matrix[:3, 3] = node.get('translation', [0] * 3)
            rotation = Rotation.from_quat(node.get('rotation', [0, 0, 0, 1]))
            matrix[:3, :3] = rotation.as_matrix() * node.get('scale', [1] * 3)
        matrix = transform @ matrix
        if 'mesh' in node:
            for p in obj['meshes'][node['mesh']]['primitives']:
                pos, nor, uv = [attr(p['attributes'][k]) for k in ('POSITION', 'NORMAL', 'TEXCOORD_0')]
                pos = pos @ matrix[:3, :3].T + matrix[:3, 3]
                nor = nor @ np.linalg.inv(matrix[:3, :3])
                nor /= np.linalg.norm(nor, axis=1, keepdims=True)
                parts.append((pos, nor, uv, attr(p['indices']).reshape(-1, 3), p['material']))
        for child in node.get('children', []):
            parse(child, matrix)

    for i in obj['scenes'][0]['nodes']:
        parse(i, np.eye(4))
    image = Image.open(io.BytesIO(view(obj['images'][0]['bufferView'])))
    return parts, image, obj['asset']['extras']


def combine(parts):
    pos, nor, uv, faces, _ = zip(*parts)
    offsets = np.cumsum([0] + [len(x) for x in pos])
    triangles = np.concatenate([indices + start for indices, start in zip(faces, offsets)])
    return np.concatenate(pos), np.concatenate(nor), np.concatenate(uv), triangles


def labels(pos, triangles):
    # Components share seam positions in world space. Weld only to identify
    # connected shells, keeping all original UVs and normals for rendering.
    _, index = np.unique(pos.round(4), axis=0, return_inverse=True)
    index = index.reshape(-1)
    u, w, t = index[triangles].T
    a, b = np.r_[u, w, t], np.r_[w, t, u]
    graph = csr_matrix((np.ones(len(a)), (a, b)), shape=(index.max() + 1,) * 2)
    _, component = csgraph.connected_components(graph, directed=False)
    return component[index]


def export(out, key, parts, image, credit):
    table = {'source': credit, 'meshes': []}

    def write(path, data):
        out.writestr(zipfile.ZipInfo(key + '/' + path), data,
                     compress_type=zipfile.ZIP_DEFLATED, compresslevel=9)

    def mesh(name, pos, nor, uv, tri):
        # Store each coordinate channel contiguously for compression. All
        # original triangles are retained, within the CPU vertex limit.
        unique, index = np.unique(tri, return_inverse=True)
        assert len(unique) <= 8192
        packed = np.column_stack((pos, nor, uv))[unique].T.copy().astype('<f4')
        write(name, packed.tobytes() + index.astype('<u2').tobytes())
        table['meshes'].append([name, len(unique)])

    v, n, uv, tri = combine(parts)
    if key == 'revolver':
        control = labels(v, tri)[tri[:, 0]]
        # The barrel points along -Z. Align the rear notch and front blade.
        rot = Rotation.from_rotvec([.0204, 0, 0]).as_matrix()
        v = v @ rot.T * .001 + [0, .026, -.043]
        n = n @ rot.T
        table.update(front=v[:, 2].min(), aim=.0616, axis=[0, .0262, -.043])
        groups = {'Cylinder': [0, 7, 9, 11, 12], 'Hammer': [8], 'Trigger': [10]}
        used = np.zeros(len(tri), dtype=bool)
        for name, ids in groups.items():
            part = np.isin(control, ids)
            used |= part
            mesh(name, v, n, uv, tri[part])
        mesh('Frame', v, n, uv, tri[~used])
    else:
        # Seat the rail on the player slide and align to the glass center.
        scale = .205 if key == 'optic' else .94
        lens = next(part[0] for part in parts if part[-1] == 1)
        center = (lens.min(0) + lens.max(0)) * .5
        offset = np.array([center[0] * scale, .054 - v[:, 1].min() * scale, .024 + v[:, 2].min() * scale])
        table['aim'] = offset[1] + center[1] * scale
        for i, name in enumerate(['Housing', 'Lens']):
            v, n, uv, tri = combine([p for p in parts if p[-1] == i])
            mesh(name, v * [-scale, scale, -scale] + offset, n * [-1, 1, -1], uv, tri)

    webp = io.BytesIO()
    image.convert('RGB').save(webp, 'WEBP', quality=96, method=5)
    write('paint.webp', webp.getvalue())
    write('manifest', json.dumps(table))
    print(key, table, len(webp.getvalue()))


if __name__ == '__main__':
    source = Path(sys.argv[1])
    with zipfile.ZipFile(Path(__file__).with_name('gear.bin'), 'w') as out:
        export(out, 'optic', *read(source, 'dot_sight'))
        export(out, 'reflex', *read(source, 'fixed_jth_scar_reflex_sight_attachment'))
        export(out, 'revolver', *read(source, '38_special_revolver'))
