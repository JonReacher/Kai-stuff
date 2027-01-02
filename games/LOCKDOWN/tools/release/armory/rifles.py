"""Register the supplied long-gun assets to the player view rig."""
import numpy as np
from scipy.sparse import coo_matrix, csgraph


def benelli_parts(parts):
    # The Benelli GLB stores almost the entire model in a single mesh.
    # Find its disconnected shells in the original world space, welding
    # duplicated seam positions only for this test. Retain the actual UVs.
    for part in parts:
        if part['mesh'] != 0:
            yield part
            continue
        vertices, inverse = np.unique(part['pos'].round(4), axis=0, return_inverse=True)
        tri = part['tri']
        a, b, c = inverse.reshape(-1)[tri].T
        edges = np.r_[a,b,c], np.r_[b,c,a]
        graph = coo_matrix((np.ones(len(a)*3),edges),shape=(len(vertices),)*2)
        count, labels = csgraph.connected_components(graph, directed=False)
        assert count == 43
        shell = labels[a]
        bolt = np.isin(shell, [19,20,22,23])
        trigger = shell == 11
        sights = np.isin(shell,[8,13,14,16,34,35,37,38,39,40,41])
        for group, mask in [('Slide',bolt), ('Trigger',trigger), ('Frame',sights),
                            ('Frame',~(bolt | trigger | sights))]:
            ids, indices = np.unique(tri[mask].ravel(),return_inverse=True)
            yield dict(part, group=group, sight=mask is sights, tri=indices.reshape(-1,3),
                       **{key:part[key][ids] for key in ['pos','nor','uv']})


def configure(id, parts):
    # Local coordinates in metres, muzzle facing -Z. Convert the GLB's
    # presentation pose back to the authored axes and level the sight line.
    if id == 'ar15':
        # Exclude flashlight and mounting hardware, display rounds, both
        # suppressor variants and the angled foregrip. Keep factory irons.
        parts = [p for p in parts if p['mat'] not in {8,9,10,16,17,19,20,21}]
        for p in parts:
            if p['mat'] == 1:
                p['group'] = 'Slide'
            elif p['mat'] == 15:
                p['group'] = 'Magazine'
            elif p['mesh'] == 44:
                p['group'] = 'Trigger'
            if p['mat'] == 11:
                p['sight'] = True
            if p['mesh'] == 80:
                # The small aperture projects to a single pixel in Auto.
                # Open only the inner loop, retaining the ring's silhouette
                # and the original centerline through the front post.
                center = np.array([-.0000105,.059014])
                offset = p['pos'][:,:2] - center
                radius = np.linalg.norm(offset, axis=1)
                rim = radius < .001
                assert rim.sum() == 50
                p['pos'][rim,:2] = center + offset[rim] * (.0028/radius[rim,None])
        axes = np.diag([-1,1,-1])
        scale, slope, height, grip = 1, .0003, .062, .041
        # The view rig seats the optional sight on a short riser.
        meta = dict(aim=.12115, bore=.06216, mount=[.100,-.113],
                    support=[0,.032,-.286])
    elif id == 'mp7':
        # Drop the display suppressor, wired light and EOTech. Keep the
        # folded sights, side rails and vertical grip on the stock model.
        parts = [p for p in parts if 2 <= p['mesh'] <= 17 or p['mesh'] >= 46]
        for p in parts:
            mesh = p['mesh']
            p['pos'][:,2] -= .0976
            if mesh == 54:
                p['group'] = 'Slide'
            elif mesh == 57:
                p['group'] = 'Magazine'
            elif mesh in (52,70):
                p['group'] = 'Trigger'
            if mesh in (64,87):
                p['sight'] = True
            if mesh == 87:
                # Set the blade just below the shoulders of the rear notch.
                y = p['pos'][:,1]
                y[:] -= .55 * np.maximum(0, y-.815)
        axes = np.array([[0,0,-1],[0,1,0],[1,0,0]])
        scale, slope, height, grip = .35, 0, -.201, -.045
        meta = dict(aim=.0868, bore=.0256, mount=[.0685,-.01],
                    base=[-.177,-.016], support=[0,-.026,-.138])
    elif id == 'ak74':
        # The source includes 30 fully modelled rounds, chamber contents,
        # enclosed springs, internal parts and a cleaning kit inside the stock.
        hidden = {1,8,9,16,18,23,26,29,32,33,35,36,37,38,39,40,41,42,48,
                  53,54,55,56,57,63,70,71,72,73,81,82}
        parts = [p for p in parts if p['mesh'] not in hidden]
        for p in parts:
            mesh = p['mesh']
            if mesh in (31,34):
                p['group'] = 'Slide'
            elif mesh in (51,52):
                p['group'] = 'Magazine'
            elif mesh == 83:
                p['group'] = 'Trigger'
            if mesh in (3,4,5,60,61,65,66):
                p['sight'] = True
        axes = np.array([[0,0,-1],[0,1,0],[1,0,0]])
        scale, slope, height, grip = 1, .0058, .051, -.178
        meta = dict(aim=.10145, bore=.0538, mount=[.0863,-.071],
                    support=[0,.017,-.307])
    elif id == 'benelli':
        parts = list(benelli_parts(parts))
        # Undo the root display tilt. In model space the barrel follows +X
        # and the top rail faces +Z. Scale to 1.01 m from stock to muzzle.
        original = np.array([[.975687623,.215614438,.039295383],
                             [.077941954,-.173786864,-.981694043],
                             [-.20483838,.960889459,-.186367095]])
        axes = np.array([[0,-1,0],[0,0,1],[-1,0,0]]) @ original
        scale, slope, height, grip = .27275, -.00062, 0, -.187
        meta = dict(aim=.09118, bore=.0625, mount=[.0873,-.162],
                    support=[0,.012,-.339])
    else:
        raise ValueError(id)

    c = 1 / np.hypot(1,slope)
    s = c * slope
    rotation = np.array([[1,0,0],[0,c,-s],[0,s,c]]) @ axes
    for p in parts:
        p['pos'] = p['pos'] @ rotation.T * scale + [0,height,grip]
        p['nor'] = p['nor'] @ rotation.T
    meta['front'] = float(min(p['pos'][:,2].min() for p in parts))
    meta['long'] = True
    return parts, meta
