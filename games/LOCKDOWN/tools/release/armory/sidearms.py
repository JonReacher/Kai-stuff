"""Bind stock FN 509 and Desert Eagle meshes to the player's hand rig."""
import numpy as np


def fn509(parts):
    # The scene displays two copies with different finishes. Mesh 0 is the
    # black pistol alone. Its light, optic, lens and reticle are separate.
    model, = [part for part in parts if part['mesh'] == 0]
    if (len(model['pos']), len(model['tri'])) != (10005, 7553):
        raise ValueError('Check the FN 509 component boundaries for this source')

    # The GLB poses the pistols at an angle. Use the frame side and top
    # normals to recover the authored axes, then level the sight tops.
    x = np.array([-.016748, -.124908, -.992027])
    y = np.array([.131830, .983229, -.126026])
    z = np.cross(x, y)
    axes = np.array([x, y - z*.00038, z + y*.00038])
    pos = (model['pos'] @ axes.T + [.250496, -1.478, 0])/12
    nor = model['nor'] @ axes.T

    # Each connected part is contiguous in the index buffer. Reindex the
    # subsets so moving the slide or magazine leaves the frame untouched.
    groups = [
        ('Frame', [(0, 4153), (5495, 5523), (5819, 7293)]),
        ('Trigger', [(4153, 4353)]),
        ('Slide', [(4353, 5495), (5523, 5583), (5711, 5819)]),
        ('Magazine', [(5583, 5711)]),
        ('Slide', [(7293, 7553)]),  # front blade and rear notch
    ]
    result = []
    for group, spans in groups:
        faces = np.concatenate([model['tri'][a:b] for a, b in spans])
        ids, inv = np.unique(faces, return_inverse=True)
        result.append(dict(model, group=group, pos=pos[ids], nor=nor[ids], uv=model['uv'][ids],
                           tri=inv.reshape(-1, 3).astype(np.int32), sight=spans[0][0] == 7293))
    return result, dict(aim=.059706, front=-.15065, bore=.04397,
                        mount=[.0523, -.005], base=[-.0841, .021])


def deagle(parts):
    # This GLB also models the unseen springs, internal pins and individual
    # rounds. Keep the complete exterior and parts exposed during recoil.
    slide = {6, 17, 45, 75, 76, 77, 78, 79, 80, 81, 85}
    magazine = {31, 36, 38}
    frame = {0, 1, 2, 3, 4, 22, 23, 24, 25, 26, 27, 28, 32, 33, 34, 86, 87, 91}
    # Authored in metres, muzzle along -X. The rear notch is 0.35 mm
    # higher than the front blade, over a 218 mm sight radius.
    slope = .00160
    c = 1/np.hypot(1, slope)
    s = c*slope
    rotation = np.array([[0, 0, -1], [-s, c, 0], [c, s, 0]])
    result = []
    for part in parts:
        mesh = part['mesh']
        if mesh in slide:
            part['group'] = 'Slide'
        elif mesh in magazine:
            part['group'] = 'Magazine'
        elif mesh == 89:
            part['group'] = 'Trigger'
        elif mesh not in frame:
            continue
        if mesh in (23, 45):
            part['sight'] = True
        part['pos'] = part['pos'] @ rotation.T + [0, .048, -.208]
        part['nor'] = part['nor'] @ rotation.T
        result.append(part)
    return result, dict(aim=.06749, front=-.208, bore=.048,
                        mount=[.06085, -.108], base=[-.0899, .001])


def configure(id, parts):
    return {'fn509': fn509, 'deagle': deagle}[id](parts)
