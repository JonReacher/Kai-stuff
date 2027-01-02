"""Optional importer for the source GLBs and ZIPs supplied for LOCKDOWN.

Run python3 tools/release/armory/models.py /path/to/originals. The ordinary
release build uses the per-weapon packages checked into models/ instead.
"""
import hashlib
import io
import json
from pathlib import Path
import struct
import sys
import zipfile

import numpy as np
from PIL import Image
from scipy.spatial.transform import Rotation

SOURCES = {
    'g17': 'glock_17_gen_5.glb',
    'g19': 'glock-19-gen-6.zip',
    'fn509': 'fn-509_with_tactical_kit.glb',
    'custom9': 'pistol_9mm_custom.glb',
    'm1911': 'colt_1911.glb',
    'deagle': 'desert-eagle.zip',
    'mp7': 'hk_mp7_a1.glb',
    'ar15': 'ar-15_slr.glb',
    'ak74': 'ak-74m.zip',
    'benelli': 'shotgun_benelli_m4.glb'
}


def read(folder, key):
    file = Path(folder) / SOURCES[key]
    if file.suffix == '.zip':
        with zipfile.ZipFile(file) as z:
            [model] = [n for n in z.namelist() if n.lower().endswith('.glb')]
            content = z.read(model)
    else:
        content = file.read_bytes()
    # The custom assembly's mesh indices refer to this exact supplied GLB.
    if key == 'custom9' and hashlib.sha256(content).hexdigest() != '271dff2fd7205b5cd83d0f6d89595c8c46cf92e929f301e10d3e10dae2a7f116':
        raise ValueError('Check the custom pistol part indices and attachment transforms before reimporting')
    if key == 'm1911' and hashlib.sha256(content).hexdigest() != 'a46ef13ecdb57ab6c8a0075db0d348f3b91ac5d1312d6723c6cf387cbdf09398':
        raise ValueError('Check the Colt 1911 component groups before reimporting')
    if key == 'mp7' and hashlib.sha256(content).hexdigest() != '726ad0c19c5a09c894bddaeabf826a2539a63a65e8240b3f41f7c797b7455419':
        raise ValueError('Check the MP7 A1 mesh groups before reimporting')
    magic, version, size, length = struct.unpack_from('<4sIII', content)
    assert magic == b'glTF' and version == 2 and len(content) == size
    scene = json.loads(content[20:20+length])
    data = memoryview(content)[28+length:]

    def view(index):
        buf = scene['bufferViews'][index]
        offset = buf.get('byteOffset', 0)
        return data[offset:offset+buf['byteLength']]

    def attr(index):
        a = scene['accessors'][index]
        dtype = np.dtype({5121:'u1',5123:'<u2',5125:'<u4',5126:'<f4'}[a['componentType']])
        width = dict(SCALAR=1,VEC2=2,VEC3=3,VEC4=4)[a['type']]
        buf = a['bufferView']
        stride = scene['bufferViews'][buf].get('byteStride', width*dtype.itemsize)
        return np.ndarray((a['count'],width),dtype,view(buf),a.get('byteOffset',0),
                          strides=(stride,dtype.itemsize))

    parts = []

    def visit(index, parent):
        node = scene['nodes'][index]
        if 'matrix' in node:
            mat = np.array(node['matrix']).reshape(4,4).T
        else:
            mat = np.eye(4)
            mat[:3,3] = node.get('translation', [0,0,0])
            mat[:3,:3] = Rotation.from_quat(node.get('rotation', [0,0,0,1])).as_matrix()
            mat[:3,:3] *= node.get('scale', [1,1,1])
        mat = parent @ mat
        if 'mesh' in node:
            for prim in scene['meshes'][node['mesh']]['primitives']:
                a = prim['attributes']
                pos = attr(a['POSITION']) @ mat[:3,:3].T + mat[:3,3]
                nor = attr(a['NORMAL']) @ np.linalg.inv(mat[:3,:3])
                nor /= np.maximum(1e-12,np.linalg.norm(nor,axis=1,keepdims=True))
                uv = attr(a['TEXCOORD_0']).copy() if 'TEXCOORD_0' in a else np.zeros((len(pos),2))
                tri = attr(prim['indices']).astype(np.int32).reshape(-1,3) if 'indices' in prim else np.arange(len(pos)).reshape(-1,3)
                if np.linalg.det(mat[:3,:3]) < 0:
                    tri = tri[:,::-1].copy()
                parts.append(dict(mesh=node['mesh'], node=index, name=node.get('name',''),
                                  pos=pos, nor=nor, uv=uv, tri=tri, mat=prim['material'], group='Frame'))
        for child in node.get('children', []):
            visit(child,mat)

    for index in scene['scenes'][scene.get('scene',0)]['nodes']:
        visit(index, np.eye(4))
    return parts, scene, view


def simplify(p, key):
    import meshoptimizer as mo
    # meshoptimizer 0.2.30a0 omits this entry point's ctypes signature.
    from ctypes import c_void_p as ptr, c_size_t as size, c_float, c_uint
    native = mo.simplifier.lib.meshopt_simplifyWithAttributes
    native.argtypes = [ptr,ptr,size,ptr,size,size,ptr,size,ptr,size,ptr,size,c_float,c_uint,ptr]
    native.restype = size
    pos = np.ascontiguousarray(p['pos'], np.float32)
    indices = np.ascontiguousarray(p['tri'].ravel(), np.uint32)
    # Preserve the iron sight silhouette. Elsewhere constrain both positional
    # deviation and shading/texture interpolation during edge collapse.
    if len(indices) > 2400 and (not p.get('sight') or key=='ak74') and key not in ('fn509','benelli','custom9','m1911'):
        attrs = np.ascontiguousarray(np.column_stack((p['nor'], p['uv'])), np.float32)
        weights = np.array([.016,.016,.016,.03,.03],np.float32)
        target = .45 if key == 'ar15' else .1
        result = np.empty_like(indices)
        error = min(.008, (.00004 if p.get('sight') else .00013) / max(.01, np.ptp(pos, axis=0).max()))
        count = mo.simplify_with_attributes(result,indices,pos,attrs,weights,
            target_index_count=int(target*len(indices)),target_error=error)
        if count:
            indices = result[:count]
    out = np.empty_like(indices)
    mo.optimize_vertex_cache(out,indices,vertex_count=len(pos))
    return out.reshape(-1,3)


def build(folder,key):
    import importlib
    parts, scene, view = read(folder,key)
    config = 'glocks' if key in ('g17','g19') else 'sidearms' if key in ('deagle','fn509','m1911') else 'rifles'
    if key == 'custom9':
        config = 'custom9'
    parts, meta = importlib.import_module(config).configure(key,parts)
    batches, materials, combined, textures = [], {}, {}, {}
    output = Path(__file__).parent / 'models'
    output.mkdir(exist_ok=True)
    archive = output / (key+'.bin')

    def texture(ref, size, occlusion=None):
        if not ref:
            return None
        source = scene['textures'][ref['index']]['source']
        name = str(source)+'.webp'
        textures[name] = (source, max(size,textures.get(name,(0,0))[1]), occlusion)
        return name

    def material(index):
        mat = scene['materials'][index]
        pbr = mat.get('pbrMetallicRoughness',{})
        spec = mat.get('extensions',{}).get('KHR_materials_pbrSpecularGlossiness',{})
        base = pbr.get('baseColorTexture',spec.get('diffuseTexture'))
        rgb = pbr.get('baseColorFactor',spec.get('diffuseFactor',[1,1,1]))[:3]
        normal = mat.get('normalTexture',{})
        # Budget by the projected area of a part at the closest camera pose.
        size = 2048
        if key in ['g17','deagle'] and index in (1,2):
            size = 1024
        if key == 'ak74':
            size = 2048 if base and base['index'] in [1,4] else 1024
        if key == 'mp7':
            size = 1536 if index == 7 else 1024 if index in (1,8) else 512
        if key == 'ar15':
            size = 1024 if index in [0,3,4,5,6,11,12,13,14,15] else 512
        if key == 'custom9':
            size = {0:2048, 1:1024, 5:512, 8:128}.get(index, 768)
            return dict(rgb=rgb, tex=texture(base,size,mat.get('occlusionTexture')),
                        normal=texture(normal,min(1024,size//2)), factor=.85, rough=.46)
        return dict(rgb=rgb, tex=texture(base,size), normal=texture(normal,min(1024,size)),
                    factor=normal.get('scale',1),rough=pbr.get('roughnessFactor',.56))

    original = 0
    for p in parts:
        if not len(p['tri']):
            continue
        original += len(p['tri'])
        mat = p['mat']
        if mat not in materials:
            materials[mat] = material(mat)
        a = np.column_stack((p['pos'],p['nor'],p['uv'])).astype(np.float32)
        tris = simplify(p,key)
        combined.setdefault((p['group'],list(materials).index(mat)),[]).append((a,tris))

    with zipfile.ZipFile(archive.with_suffix('.tmp'),'w') as z:
        def write(name,data,compress=True):
            z.writestr(zipfile.ZipInfo(name),data,compress_type=zipfile.ZIP_DEFLATED if compress else zipfile.ZIP_STORED)

        def split(group,mat,vertices,triangles):
            used,index = np.unique(triangles.ravel(),return_inverse=True)
            if len(used)>8192:
                mid = len(triangles)//2
                split(group,mat,vertices,triangles[:mid])
                split(group,mat,vertices,triangles[mid:])
                return
            attrs = vertices[used].astype(np.float64)
            lo = attrs.min(0)
            span = attrs.max(0)-lo
            scale = np.where(span>0,span/65535,1.0)
            data = np.rint((attrs-lo)/scale).astype('<u2')
            assert np.isfinite(attrs).all()
            name = 'batch'+str(len(batches))
            write(name, data.T.tobytes()+index.astype('<u2').tobytes())
            batches.append([group,mat,name,len(used),np.column_stack((lo,scale)).tolist()])

        for (group,mat),pieces in combined.items():
            offsets = np.cumsum([0]+[len(a) for a,t in pieces])
            a = np.concatenate([a for a,t in pieces])
            tri = np.concatenate([t+offsets[i] for i,(v,t) in enumerate(pieces)])
            split(group,mat,a,tri)
        print(key,original,'triangles to',sum(len(t) for parts in combined.values() for v,t in parts),
              'triangles in',len(batches),'batches,',sum(b[3] for b in batches),'vertices',meta,flush=True)
        def bitmap(source, size):
            image = Image.open(io.BytesIO(view(scene['images'][source]['bufferView'])))
            image.thumbnail((size,size),Image.Resampling.LANCZOS)
            return image.convert('RGB')

        for name,(source,size,occlusion) in textures.items():
            image = bitmap(source, size)
            # The packed red channel holds ambient occlusion. Bake contact
            # shadows once so the software path also sees the recessed detail.
            if occlusion:
                ao = bitmap(scene['textures'][occlusion['index']]['source'], size).getchannel('R')
                shade = .55 + .45 * np.asarray(ao, np.float32) / 255
                image = Image.fromarray(np.rint(np.asarray(image) * shade[:,:,None]).astype(np.uint8))
            out = io.BytesIO()
            image.save(out,'WEBP',quality=94,method=4)
            write(name,out.getvalue(),False)
        payload = dict(meta=meta, materials=list(materials.values()), batches=batches, credit=scene['asset'].get('extras'))
        write('manifest',json.dumps(payload,separators=(',',':'),default=lambda v: v.tolist()))
    archive.with_suffix('.tmp').replace(archive)
    print(key,archive.stat().st_size,'bytes',flush=True)


if __name__ == '__main__':
    for name in sys.argv[2:] or SOURCES:
        build(sys.argv[1],name)
