"""Landmarks for the six 240 x 44 district panoramas."""
from random import Random
from math import sin


def rooftop(im, rng):
    b, l = im.box, im.line
    # Pole, crossbeams, ceramic insulators, several sagging cables.
    for x, y in [(137, 17), (217, 4)]:
        b(x, y, 3, 42, 0)
        b(x, y, 1, 31, 47)
        for k in (3, 9):
            b(x-7, y+k, 17, 2, 0)
            for dx in (-6, -2, 5, 8):
                b(x+dx, y+k-2, 1, 2, 0)
                b(x+dx, y+k-2, 1, 1, 22)
    for x in range(130, 240):
        t = (x-131)/80
        for y, sag in [(19, 33), (25, 44)]:
            im.p(x, int(y-13*t+sag*t*(1-t)) if x < 212 else y-13+(x-212)//4, 0)
    b(198, 37, 48, 8, 0)
    b(224, 27, 11, 10, 1)
    b(224, 27, 11, 1, 22)
    for y in (30, 32, 34):
        b(226, y, 6, 1, 4)
    for x, y in [(160, 9), (151, 5), (166, 5)]:
        l(x-2, y, x, y+1, 45)
        l(x, y+1, x+2, y-1, 45)


def market(im, rng):
    b, s, p = im.box, im.soft, im.p
    # Roof eaves, shop signs, open stalls and fabric awnings.
    for x, y, w, c in [(110, 12, 32, 28), (139, 22, 28, 21),
                       (164, 13, 28, 20), (190, 18, 25, 25), (214, 7, 28, 21)]:
        b(x, y, w, 44, 0)
        b(x+2, y+4, w-4, 21, 14)
        b(x+4, y+5, w-8, 17, 50)
        for j in range(x+5, x+w-6, 4):
            b(j, y+6, 3, 8, 51)
            b(j, y+14, 2, 5, 40)
        b(x+1, y+21, w-2, 2, 16)
        b(x, y+23, w, 3, 47)
        for j in range(4):
            b(x-j, y+j, w+2*j, 1, 44 if j < 3 else 1)
        for j in range(x, x+w-3, 5):
            s(j, y+4, 4, 5, c, 1)
        b(x-2, y+2, w+4, 1, 26)
    for x, y, c in [(133, 8, 29), (187, 7, 21), (213, 17, 12)]:
        s(x, y, 10, 24, 0)
        s(x+1, y+1, 8, 22, c, 1)
        b(x+2, y+2, 6, 20, 23)
        for j in range(y+4, y+20, 6):
            b(x+3, j, 4, 1, c)
            b(x+4, j+1, 1, 4, c)
            b(x+3, j+2, 3, 1, 8)
    for x in range(116, 240):
        y = round(10 - ((x-175)/17)**2)
        p(x, y, 0)
        if x%13 == 0:
            b(x-1, y, 3, 12, 0)
            s(x-3, y+2, 7, 9, 20)
            s(x-2, y+3, 5, 7, 16, 1)
            b(x-1, y+3, 2, 6, 18)


def rail(im, rng):
    b, l = im.box, im.line
    # A streamlined elevated train in front of stepped blue mountains.
    for i in range(117, 240):
        y = round(19+4*sin(i*0.14)+2*sin(i*0.36))
        b(i, y, 1, 20, 56)
        b(i, y, 1, 2, 57)
    for i in range(111, 243, 20):
        l(i, 31, i+10, 42, 27, 2)
        l(i+10, 42, i+20, 31, 27, 2)
        b(i, 31, 2, 14, 1)
    b(110, 29, 130, 4, 0)
    b(110, 30, 130, 1, 28)
    for i in (142, 212):
        b(i, 6, 2, 24, 0)
        b(i-4, 7, 12, 1, 0)
        l(i, 11, i+4, 7, 0)
    b(109, 7, 131, 1, 1)
    b(109, 13, 131, 1, 1)
    for i in (161, 203):
        l(i, 17, i+5, 13, 1)
        l(i+5, 13, i+11, 17, 1)
    for i in (124, 162, 200):
        b(i, 17, 37, 12, 0)
        b(i+1, 17, 35, 10, 7)
        b(i+2, 17, 33, 1, 8)
        b(i+1, 23, 35, 2, 21)
        for x in range(i+4, i+34, 5):
            b(x, 19, 4, 3, 27)
            b(x, 19, 2, 2, 28)
    for j in range(9):
        b(228, 18+j, 4+j, 1, 21 if j in (5, 6) else 7)
    l(232, 18, 239, 25, 0)
    l(230, 19, 233, 22, 1, 2)


def harbor(im, rng):
    b, l = im.box, im.line
    for x in range(110, 240):
        b(x, 21, 1, 20, 45)
        if x%9 < 4:
            b(x, 21, 1, 4, 44)
        if 146 < x < 185:
            b(x, 21, 1, 2, 49)
    # Silhouettes of container cranes on the wharf.
    for x, y in ((200, 2), (224, 8), (136, 9)):
        b(x-1, y, 3, 23, 0)
        b(x-17, y+6, 26, 2, 0)
        l(x, y, x-17, y+6, 0)
        l(x, y, x+8, y+6, 0)
        l(x-6, 26, x, y+9, 0, 2)
        b(x-12, y+8, 1, 6, 1)
        b(x-13, y+13, 3, 2, 1)
        b(x-2, y+7, 7, 4, 0)
        b(x-1, y+7, 3, 1, 17)
        im.p(x, y, 21)
    b(110, 25, 130, 19, 23)
    for y in range(25, 44):
        for _ in range(18):
            x = rng.randrange(117, 240)
            c = rng.choice((17, 50, 21, 49)) if abs(x-157) < 14 else rng.choice((25, 24, 44, 45))
            b(x, y, rng.randrange(1, 8), 1, c)
    for j in range(5):
        b(166+j, 29+j, 45-2*j, 1, 0)
    for x in range(174, 196, 6):
        b(x, 25, 5, 4, 47 if x%4 else 20)
    b(196, 21, 7, 9, 1)
    b(198, 23, 4, 1, 17)
    b(201, 16, 1, 6, 0)
    b(213, 37, 34, 7, 0)
    for x in (218, 227, 236):
        b(x, 33, 2, 4, 1)


def radio(im, rng):
    b, l, d = im.box, im.line, im.disc
    # Mountain ridge, pines, a crescent and the radio mast.
    d(186, 13, 10, 58)
    d(190, 10, 9, 23)
    for x in range(115, 240):
        h = round(26+6*sin(x*.11)+3*sin(x*.3))
        b(x, h, 1, 24, 24)
        b(x, h, 1, 1, 26)
        h = round(32+5*sin(x*.22))
        b(x, h, 1, 20, 45)
    for x in list(range(124, 164, 3))+list(range(202, 242, 3)):
        y = rng.randint(16, 31)
        b(x, y, 1, 30, 0)
        for k in range(1, 5):
            b(x-k, y+k*3, k*2, 7, 0)
    for k in (-1, 1):
        l(164, 6, 164+k*8, 38, 0, 2)
        l(164, 10, 164+k*22, 40, 1)
    for j in range(4):
        w = j+2
        y = 13+5*j
        b(164-w, y, 2*w+1, 1, 21)
        l(164-w, y, 165+w, y+5, 0)
        l(164+w, y, 163-w, y+5, 0)
    b(164, 1, 1, 10, 1)
    b(163, 2, 3, 2, 22)
    b(151, 35, 43, 9, 0)
    b(180, 30, 12, 7, 0)
    b(183, 32, 6, 1, 17)


def arcade(im, rng):
    b, l, s = im.box, im.line, im.soft
    # A neon marquee above a row of arcade machines.
    b(112, 0, 128, 44, 45)
    for y in range(0, 43, 4):
        b(112, y, 128, 1, 23)
    for x in range(122, 240, 18):
        b(x, 2, 2, 11, 24)
    for x, c in [(130, 25), (151, 29), (172, 21), (193, 12), (214, 25), (235, 21)]:
        b(x, 16, 20, 28, 0)
        b(x, 17, 20, 4, c)
        b(x+2, 18, 15, 1, 8)
        b(x+2, 23, 15, 10, 3)
        b(x+3, 24, 13, 7, 27)
        b(x+4, 29, 10, 1, c)
        b(x+6, 26, 2, 2, 8)
        b(x, 34, 19, 2, c)
        b(x+5, 32, 2, 3, 21)
        b(x+11, 33, 3, 1, 17)
        b(x+3, 37, 13, 7, 2)
        b(x+8, 38, 3, 4, 20)
    s(151, 1, 76, 15, 24, 4)
    s(152, 2, 74, 13, 21, 4)
    s(153, 3, 72, 11, 0, 4)
    for dx in (0, 61):
        for k in range(3):
            l(159+dx-k, 6+k, 159+dx-k, 10-k, 29)
    letters = ['0e111f1111','1e111e1211','0f1010100f','0e111f1111','1e1111111e','1f101e101f']
    for j, rows in enumerate(letters):
        for y, row in enumerate(bytes.fromhex(rows)):
            for k in range(5):
                if row & (16>>k):
                    b(166+j*8+k, 6+y, 2, 1, 13 if y < 3 else 12)


def district(im, index):
    draw = [rooftop, market, rail, harbor, radio, arcade][index]
    draw(im, Random(902+index))
    # Dither the boundary where the landscape meets the navigation text.
    for y in range(44):
        x = 119-y//3
        im.box(0, y, x, 1, 46 if y < 18 else 1)
        for i in range(22):
            if (i*7 + y*13) % 23 > i:
                im.p(x+i, y, 46 if y < 18 else 1)
    return im.data
