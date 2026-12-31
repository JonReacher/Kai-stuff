"""Rig D-Try's display assemblies in the common LOCKDOWN grip frame.

The GLB contains two assembled examples and loose duplicate parts. Keep one
stock pistol and its moving components. The alternate sight, light, and
suppressors are aligned here once, never by sampling the mesh in a frame.
"""
import numpy as np


def configure(key, parts):
    assert key == 'custom9' and len(parts) == 254
    source = {p['mesh']: p for p in parts}
    result = []
    origin = np.array([0, .073, .217])
    # The second display assembly faces the opposite direction.
    reverse = np.diag([-1., 1., -1.])
    second = [-.0000124, .0690203, .0552132]

    def take(indices, group, rotation=np.eye(3), offset=(0, 0, 0)):
        rotation = np.asarray(rotation)
        for index in indices:
            p = source[index]
            p['pos'] = p['pos'] @ rotation.T + offset - origin
            p['nor'] = p['nor'] @ rotation.T
            p['group'] = group
            result.append(p)

    slide = {0, 6, 7, 9, 12, 13, 18}
    for mesh in range(23):
        group = 'Slide' if mesh in slide else 'Trigger' if mesh in (16,17) else 'Frame'
        take([mesh], group)
    take(range(167,171), 'Magazine')
    # The loose cartridge sits between the feed lips of the animated magazine.
    take([195], 'Magazine', [[1,0,0],[0,0,1],[0,-1,0]], [.00378,.7248,.216])

    # Retain both factory mounting options. The transparent lens uses a
    # dedicated material and the in-game illuminated point replaces SPOT.
    take(range(179,186), 'bridge')
    take(range(196,204), 'bridge')
    take(range(69,86), 'bridge')
    take([86], 'bridge/Lens')
    take([194, *range(109,126)], 'micro', reverse, second)
    take([126], 'micro/Lens', reverse, second)
    take(range(129,140), 'flood')
    take(range(159,167), 'compact', reverse, second)
    take([223,224], 'longcan')
    take([229,230], 'shortcan', reverse, [.00002,.10959,.072])
    # The loose, rail-mounted unit is displayed vertically in the source.
    take(range(212,223), 'shroud', [[0,0,1],[-1,0,0],[0,-1,0]], [.690205,.05519,.1468])

    def front(group):
        return round(min(float(p['pos'][:,2].min()) for p in result if p['group'] == group), 7)

    fittings = {
        'bridge': dict(aim=.07864),
        'micro': dict(aim=.07749),
        'flood': {}, 'compact': {},
        **{name:dict(front=front(name)) for name in ('shortcan','longcan','shroud')}
    }
    return result, dict(aim=.05806, front=front('Frame'), bore=.044025, fittings=fittings)
