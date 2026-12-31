"""Optional restaurant light bake. Uses the packaged geometry (no source GLB).

python3 tools/release/restaurant/lighting.py
Requires numpy, scipy, Pillow and embreex. A normal build reads lighting.bin.
"""
from io import BytesIO
import json
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from embreex.mesh_construction import TriangleMesh
from embreex.rtcore_scene import EmbreeScene

HERE = Path(__file__).resolve().parent
# Aligned to the entrance light in the supplied map. Door leaves swing and
# window glass transmits light, so neither can be an opaque static blocker.
SUN = np.float32([-.775, .581, .249])
GROUND = {3, 4, 5, 16, 22}
LUMINOUS = {7, 52, 66, 73, 76}
STEPS = 20  # texels / metre on the site, covering both car parks
WIDTH, HEIGHT = 768, 1280


def load(archive):
    metadata = json.loads(archive.read('scene.json'))
    data = archive.read('mesh.bin')
    for material, door, offset, n, count in metadata['meshes']:
        p = np.frombuffer(data, '<f', n*3, offset).reshape(-1, 3)
        normal = np.frombuffer(data, '<f', n*3, offset+12*n).reshape(-1, 3)
        uv = np.frombuffer(data, '<f', n*2, offset+24*n).reshape(-1, 2)
        idx = np.frombuffer(data, '<H', count, offset+32*n).reshape(-1, 3)
        yield material, door, p, normal, uv, idx


def scene(triangles):
    model = EmbreeScene()
    TriangleMesh(model, np.concatenate(triangles))
    return model


def distance(model, p, direction):
    vectors = np.ascontiguousarray(np.broadcast_to(direction, p.shape), dtype=np.float32)
    return model.run(p, vectors, query='DISTANCE')


def exposure(model, p, n, samples):
    # Cosine-weighted hemisphere about each surface. Measure contact shadow
    # independently of long-distance directional visibility through windows.
    o = p + n * .021
    u = np.cross(n, np.eye(3, dtype=np.float32)[np.argmin(abs(n), axis=1)])
    u /= np.maximum(.0001, np.linalg.norm(u, axis=1, keepdims=True))
    v = np.cross(n, u)
    ao = np.zeros(len(o), np.float32)
    for i in range(samples):
        a = i * 2.399963229728653
        r = np.sqrt((i+.5) / samples)
        d = (u*np.float32(r*np.cos(a)) + v*np.float32(r*np.sin(a))
             + n*np.float32(np.sqrt(1-r*r)))
        ao += np.maximum(0, 1-distance(model, o, d)/1.25)
    sun = np.zeros_like(ao)
    for x, z in [(0, 0), (.023, 0), (-.023, 0), (0, .023), (0, -.023)]:
        sun += (distance(model, o, SUN + np.float32([x, 0, z])) > 45)
    return ao/samples, sun*.2


def fixture_positions(meshes):
    # Aggregate the luminous triangles into pools at ceiling height.
    lamps = []
    for mid, _, p, _, _, idx in meshes:
        if mid not in (52, 66, 73):
            continue
        for x, _, z in p[idx].mean(axis=1):
            if not any((x-a)**2 + (z-b)**2 < 2.25 for a, b in lamps):
                lamps.append((x, z))
    return lamps


def glow(x, z, lamps):
    amount = np.zeros_like(x)
    for a, b in lamps:
        amount += np.maximum(0, 1-((x-a)**2 + (z-b)**2)*.092)**3
    return np.minimum(amount, 1.2)


def inside(x, z):
    return (x > -15.55) & (x < 1.4) & (z > -10.6) & (z < 21.25)


def flatten_panels(parts, light):
    # The software renderer shades each triangle with its mean vertex
    # colour. Share one lighting value across each large coplanar patch
    # so a wall's triangulation doesn't show up as diagonal streaks.
    offset = 0
    for mid, _, p, normal, _, faces in parts:
        colors = light[offset:offset+len(p)]
        offset += len(p)
        a, b, c = p[faces].transpose(1, 0, 2)
        area = np.linalg.norm(np.cross(b-a, c-a), axis=1)*.5
        large = faces[area > .018]
        if not len(large):
            continue
        u, v = large.flatten(), np.roll(large, 1, axis=1).flatten()
        flat = np.sum(normal[u]*normal[v], axis=1) > .999
        graph = coo_matrix((np.ones(flat.sum()), (u[flat], v[flat])), shape=(len(p), len(p)))
        count, ids = connected_components(graph, directed=False)
        weight = np.bincount(faces.flatten(), np.repeat(area, 3), minlength=len(p)) + 1e-6
        sums = np.bincount(ids, weight, minlength=count)
        for ch in range(3):
            avg = np.bincount(ids, weight*colors[:, ch], minlength=count) / sums
            colors[:, ch] = avg[ids]
        # Separate UV islands split the front wall into many flat patches.
        # Its overhang is shaded continuously in the WebGL material.
        if mid == 15:
            colors[(p[:, 0] < -15.5) & (normal[:, 0] < -.8)] = [.78, .69, .645]
        if mid == 19:
            colors[normal[:, 1] < -.8] = [.315, .36, .465]


def props(meshes, model, lamps):
    # A per-vertex light bake for the furniture, trim, cars and service
    # counter. Limit local contrast on coarse faces (CPU shades flat).
    parts = [m for m in meshes if m[0] not in GROUND | LUMINOUS | {26} and m[1] < 0]
    p = np.concatenate([m[2] for m in parts])
    n = np.concatenate([m[3] for m in parts])
    ao, sun = exposure(model, p, n, 32)
    x, y, z = p.T
    up = (.5 + n[:, 1]*.5).clip(0, 1)
    shop = inside(x, z) & (y < 3.38)
    key = np.maximum(0, n @ SUN)
    sky = (np.array([.245, .29, .39]) + up[:, None]*[.21, .24, .27])
    bounce = np.array([.38, .36, .34]) + up[:, None]*[.13, .14, .15]
    lamp = glow(x, z, lamps)*shop
    wall = np.isin(np.repeat([m[0] for m in parts], [len(m[2]) for m in parts]),
                   [1, 2, 8, 10, 11, 12, 15, 19, 20, 21, 23, 68, 69, 70, 99])
    ao[wall] *= .44
    strength = 1 - .77*ao
    light = np.where(shop[:, None], bounce, sky)
    light += (lamp*(.7+.3*up))[:, None]*[.33, .195, .085]
    light += (key*sun)[:, None]*[1.01, .69, .385]
    light *= strength[:, None]
    flatten_panels(parts, light)
    return np.clip(np.rint(160*light), 0, 255).astype('uint8').tobytes()


def ground(meshes, model, lamps):
    pavement = scene([p[i] for mid, _, p, _, _, i in meshes if mid in GROUND])
    rows = []
    for top in range(0, HEIGHT, 128):
        j, i = np.mgrid[top:top+128, :WIDTH].reshape(2, -1).astype(np.float32)
        x, z = (i+.5)/STEPS-29, (j+.5)/STEPS-28
        p = np.stack([x, np.ones_like(x)*.12, z], axis=1)
        p[:, 1] -= np.minimum(.35, distance(pavement, p, [0, -1, 0]))
        n = np.zeros_like(p)
        n[:, 1] = 1
        ao, sun = exposure(model, p, n, 32)
        base = np.where(inside(x, z)[:, None], [.36, .35, .34], [.37, .45, .57])
        base += glow(x, z, lamps)[:, None]*[.44, .28, .14]
        base += sun[:, None]*[.67, .445, .22]
        rows.append((base*(1-.83*ao[:, None])).reshape(-1, WIDTH, 3))
    return gaussian_filter(np.concatenate(rows), (.77, .77, 0))


def tiles(meshes, archive, light):
    # The CPU path has a single texture slot. Resample the original tiled
    # albedo with the floor illumination using its actual UV frame once.
    _, _, p, _, uv, _ = next(m for m in meshes if m[0] == 22)
    a = p.copy()
    a[:, 1] = 1
    frame = np.linalg.lstsq(a, uv, rcond=None)[0]
    assert np.max(abs(a@frame-uv)) < .001
    image = np.asarray(Image.open(BytesIO(archive.read('21.webp'))).convert('RGB'))
    result = np.empty((2048, 1024, 3), dtype=np.uint8)
    for row in range(0, len(result), 128):
        j, i = np.mgrid[row:row+128, :1024].astype(np.float32)
        x, z = (i+.5)*18/1024-16, (j+.5)*34/2048-12
        u, v = (np.stack([x, np.ones_like(x), z], axis=2) @ frame).transpose(2, 0, 1)
        for c in range(3):
            albedo = map_coordinates(image[:, :, c], (v*512-.5, u*512-.5), order=1, mode='grid-wrap')
            shade = map_coordinates(light[:, :, c], ((z+28)*STEPS-.5, (x+29)*STEPS-.5), order=1)
            result[row:row+128, :, c] = np.clip(albedo*shade**.46, 0, 255)
    return result


def write():
    with ZipFile(HERE/'restaurant.bin') as archive:
        meshes = list(load(archive))
        model = scene([p[i] for mid, door, p, _, _, i in meshes if door < 0 and mid not in (26, 99)])
        lamps = fixture_positions(meshes)
        colors = props(meshes, model, lamps)
        light = ground(meshes, model, lamps)
        floor = tiles(meshes, archive, light)
    with ZipFile(HERE/'lighting.bin', 'w') as dst:
        dst.writestr(ZipInfo('light.rgb'), colors, compress_type=ZIP_DEFLATED)
        for name, pixels in [('ground.webp', np.clip(light*160, 0, 255).astype('uint8')),
                             ('tiles.webp', floor)]:
            buffer = BytesIO()
            Image.fromarray(pixels).save(buffer, 'WEBP', quality=94, method=6)
            dst.writestr(ZipInfo(name), buffer.getvalue())


if __name__ == '__main__':
    write()
