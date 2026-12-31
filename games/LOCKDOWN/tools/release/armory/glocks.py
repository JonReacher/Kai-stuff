"""Bind the two supplied Glock models to LOCKDOWN's first-person hand rig."""
import numpy as np


def configure(id, parts):
    if id == "g17":
        # Skip chamber contents, the 17 enclosed cartridges and small internal
        # springs, pins and liners. Keep the slide's extractor and cover.
        keep = {0, 4, 5, 7, 9, 11, 12, 13, 14, 20, 21, 23, 24, 27, 28, 30, 33,
                86, 90, 91, 93, 94, 97, 98, 105, 106, 107, 109}
        slide = {86, 90, 91, 93, 94, 97, 98}
        magazine = {20, 21, 23, 24, 27}
        trigger = {106, 107}
        sight = {90, 91, 93, 94}
        # Front blade and rear notch have a 0.7 mm elevation difference.
        slope = .0042
        height, grip = .044, .140
        meta = dict(aim=.05736, front=-grip, bore=.044,
                    mount=[.05345, -.005], base=[-.0822, .030])
    elif id == "g19":
        keep = {0, 1, 2, 3, 4, 5, 7, 9, 10, 12, 13, 16, 17, 22, 23, 24, 27, 28, 30,
                31, 33, 36, 37, 38, 39}
        slide = {31, 33, 36, 37, 38, 39}
        magazine = {22, 23, 24, 27}
        trigger = {13, 17}
        sight = {36, 37}
        slope = .00031
        height, grip = .032, .127
        meta = dict(aim=.05703, front=-grip, bore=.0431,
                    mount=[.053, -.004], base=[-.0705, .026])
    else:
        raise ValueError(id)

    # Both GLBs have -X as forward. Keep metric scale. Rotate the entire
    # model by the sight-line elevation so the rear and front surfaces align.
    c = 1 / np.hypot(1, slope)
    s = c * slope
    rotation = np.array([[0, 0, -1], [-s, c, 0], [c, s, 0]])
    result = []
    for part in parts:
        mesh = part["mesh"]
        if mesh not in keep:
            continue
        part["pos"] = part["pos"] @ rotation.T + [0, height, -grip]
        part["nor"] = part["nor"] @ rotation.T
        part["group"] = ("Slide" if mesh in slide else "Magazine" if mesh in magazine
                         else "Trigger" if mesh in trigger else "Frame")
        if mesh in sight:
            part["sight"] = True
        result.append(part)
    return result, meta
