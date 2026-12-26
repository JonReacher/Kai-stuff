#pragma once
#include "light.h"
#include "game.h"

const V nickel = rgb(0x8eabbc), ink = rgb(0x10191f), black = rgb(0x060b11), iron = rgb(0x33424a),
        steel = rgb(0x65737a), enamel = rgb(0xbbc7cc), white = rgb(0xe2e9eb), cobalt = rgb(0x397da1),
        stripe = rgb(0x9dbcca), mint = rgb(0x65ffca), amber = rgb(0xefae62), ice = rgb(0xadf3ff),
        porcelain = rgb(0xd2e5ed), navy = rgb(0x122530);
Batch shells[4], doors[3][2], extension[2], greenery;
const char *labels[] = {"SERVICE DOCK", "AIR PLANT", "OPERATIONS", "EXPANSION"};
const char *number[] = {"01", "02", "03", "04"};
// A local coordinate frame for signs and cabinets. Depth increases toward the aisle.
struct Rack {
    V o, a, b;
    Rack(V p, V r) : o(p), a(r), b(Y.cross(r)) {}
    V pt(float x, float y, float d) { return o + a * x + Y * y + b * d; }
    void slab(float x, float y, float d, float w, float h, float l, V c, int m = 0) {
        solid(pt(x, y, d), a * w, Y * h, b * l, c, m);
    }
    void face(float x, float y, float d, float w, float h, V c, int m = 0) {
        plane(pt(x, y, d), a * w, Y * h, c, m);
    }
    void sign(float x, float y, float d, const char *str, float size, V c, int font = 2, int m = 9,
              float gap = 0) {
        letters(pt(x, y, d), a, Y, str, c, font, size, gap, .5, m);
    }
    void dial(float x, float y, float d, float rad, float length, V c, int m = 0, int steps = 16) {
        rod(pt(x, y, d), pt(x, y, d + length), rad, c, m, steps);
    }
    void screws(float x, float y, float d, float w, float h) {
        for (int i : signs)
            for (int j : signs)
                dial(x + i * w / 2, y + j * h / 2, d, .017, .01, steel, 0, 6);
    }
    void panel(float x, float y, float d, float w, float h, V c) {
        slab(x, y, d, w, h, .09, ink);
        casting(pt(x, y, d + .046), a * (w - .038), Y * (h - .04), b * .035, .012, c);
        if (w > .82f && h > .85f)
            face(x, y, d + .064f, w - .065f, h - .067f, c, 13);
        screws(x, y, d + .066, w - .115, h - .12);
    }
    void vents(float x, float y, float d, float w, float h) {
        slab(x, y, d, w, h, .035, black);
        face(x, y, d + .02, w - .04, h - .045, steel, 2);
    }
    void monitor(float x, float y, float d, float w, float h, V color, const char *text) {
        casting(pt(x, y, d), a * (w + .16), Y * (h + .16), b * .15, .032, steel);
        slab(x, y, d + .08, w + .115, h + .112, .1, ink);
        slab(x, y, d + .134, w + .05, h + .05, .045, black);
        face(x, y, d + .159, w, h, color * .082, 10);
        if (!text)
            return;
        sign(x, y + .135 * h, d + .17, text, lo(w * .101f, h * .23f), color, 1, 4);
        for (int k = 0; k < 25; k++) {
            float z = (k - 12) * w / 29.f, v = .042f + .09f * rnd();
            face(x + z, y - h * .253f, d + .164, w / 39, h * v, color * (k > 18 ? .27f : .83f), 3);
        }
        face(x, y - .052 * h, d + .165, w * .85, .006, color * .71, 3);
        for (int j = 0; j < 3; j++)
            face(x + (j - 1) * w * .23, y - .38 * h, d + .166, w * .19, .005, color * .47, 3);
    }
    void keys(float x, float y, float d, int n) {
        slab(x, y, d, n * .085 + .06, .125, .04, ink);
        for (int i = 0; i < n; i++)
            slab(x + (i - (n - 1) * .5) * .085, y, d + .03, .06, .056, .036,
                 i == 0   ? amber
                 : i == 1 ? mint
                          : enamel,
                 i < 2 ? 3 : 0);
    }
};
void cable(V start, V end, float slack, float r, V c) {
    V a = start;
    for (int i = 1; i <= 15; i++) {
        float t = i / 15.f;
        V b = mix(start, end, t) - Y * (slack * 4 * t * (1 - t));
        rod(a, b, r, c, 0, 6);
        a = b;
    }
}
void crate(V p, float w, float h, float l, V color) {
    casting(p, X * w, Y * h, Z * l, .045, color);
    box(p + Y * h * .28, w + .026, .055, l + .026, ink);
    for (int i : signs) {
        box(p + X * (i * w * .35), .061, h + .045, l + .045, iron);
        for (int j : signs)
            box(p + X * (w * .445 * i) + Z * (l * .447 * j), w * .12, h + .02, l * .138, ink);
        box(p + Z * (l * .504 * i), w * .3, .09, .02, black);
    }
    Rack r(p - Z * (l * .51), X);
    r.face(0, -.14 * h, .015, .32, .076, enamel);
    r.sign(0, -.14 * h - .017, .018, "LRS   /   094", .048, ink, 1);
}
void window(V p, V a, float w, float h) {
    Rack r(p, a);
    r.slab(0, 0, -.092, w + .26, h + .26, .17, ink);
    r.face(0, 0, .031, w, h, white, 8);
    for (int s : signs) {
        r.slab(0, s * h * .51, .083, w + .28, .129, .19, steel);
        r.slab(s * w * .51, 0, .086, .15, h, .19, iron);
        r.slab(0, s * h * .483, .1, w, .038, .12, black);
        r.slab(s * w * .49, 0, .06, .047, h, .14, black);
        r.face(0, s * h * .449, .046, w * .94, .011, ice * .49, 3);
        for (int t : signs) {
            auto q = r.pt(t * (w * .5 - .086), s * (h * .5 - .086), .12);
            solid(q, (a * t - Y * s) * .26, (a * t + Y * s) * .109, r.b * .16, iron);
        }
    }
}
void doorPanel(int d, int s) {
    float z = (d + 1) * 8 - .001f;
    box({s * .567f, 1.34f, z}, 1.13, 2.68, .28, iron);
    for (int f : signs) {
        Rack r({s * .567f, 0, z + f * .14f}, X * (-f));
        r.panel(0, 1.3, .008, 1.064, 2.54, enamel);
        r.slab(0, 1.44, .083, 1.05, .25, .035, cobalt);
        r.slab(s * f * .477, 1.3, .096, .086, 2.57, .08, ink);
        r.slab(0, .316, .09, .942, .38, .043, steel);
        r.vents(0, .315, .116, .68, .18);
        r.slab(0, 1.95, .096, .746, .333, .07, iron);
        r.slab(0, 1.95, .14, .661, .25, .04, black);
        r.face(0, 1.95, .163, .61, .19, navy, 2);
        r.face(0, .86, .099, .65, .036, cobalt);
        r.sign(0, .921, .094, "LRS   /   09", .083, ink, 1);
        r.sign(0, 1.38, .131, number[d + 1], .196, enamel, 2, 9, .01);
    }
}
void portal(int i) {
    float z = i * 8;
    box({0, 3.123f, z}, 6.9, .994, .412, iron);
    for (int s : signs) {
        box({s * 2.32f, 1.4f, z}, 2.4, 2.8, .37, ink);
        box({s * 1.136f, 1.35f, z}, .17, 2.7, .65, steel);
    }
    for (int f : signs) {
        Rack r({0, 0, z + f * .207f}, X * (-f));
        int room = f == 1 ? i - 1 : i;
        r.slab(0, 2.847, .088, 3.09, .431, .18, black);
        r.sign(.12, 2.768, .194, labels[room], .21, white, 0, 4, .022);
        r.sign(-1.266, 2.758, .194, number[room], .276, ice, 2, 4);
        r.slab(0, 2.59, .112, 2.27, .07, .16, black);
        r.face(0, 2.575, .194, 1.75, .027, porcelain, 3);
        for (int s : signs) {
            r.panel(2.28 * s, 1.54, .057, 1.96, 2.96, steel);
            r.slab(1.348 * s, 1.33, .094, .217, 2.69, .215, ink);
            r.slab(1.351 * s, 1.33, .21, .079, 2.57, .014, stripe, 5);
            r.slab(1.19 * s, 1.25, .191, .06, 2.42, .08, iron);
            r.slab(1.69 * s, 1.61, .08, .38, .71, .134, ink);
            r.vents(2.37 * s, .491, .142, 1.32, .6);
            if (s < 0 || f == 1)
                r.sign(s * 2.36, 1.217, .139, number[room], 1.16, enamel, 2, 9);
            if (s < 0 || f == 1)
                r.sign(s * 2.23, 1.06, .139, "LUNAR RELAY", .092, ink, 1, 9, .018);
            for (int j = 0; j < 3; j++)
                r.slab(s * (2.91 + j * .13), 1.9, .16, .065, 2.18, .083, j ? ink : cobalt);
            for (int j = 0; j < 5; j++)
                r.face(s * 1.693, 1.425 + j * .064, .155, .194, .025, steel);
        }
    }
    box({0, .015f, z}, 2.2, .045, .6, steel);
}
void wall(int s, float z, int i, int room) {
    V a = Z * (-s);
    Rack r({3.34f * s, 0, z}, a);
    r.panel(0, 1.64, 0, 1.96, 3.06, (i + room) % 2 ? enamel : steel);
    r.slab(0, 1.62, .073, 2, .213, .027, room == 1 ? navy : cobalt);
    r.slab(0, .25, .1, 1.99, .41, .18, iron);
    r.vents(0, .34, .215, 1.8, .2);
    for (int j = 0; j < 3; j++) {
        V q = r.pt(0, 2.78 + j * .154, .164);
        rod(q - Z, q + Z, .064, j == 1 ? cobalt : iron);
        for (float t : farSides)
            rod(q + Z * t, q + Z * (t + .055), .077, steel);
    }
    r.slab(0, .134, .24, 1.91, .13, .12, black);
    r.face(0, .134, .304, 1.34, .03, room == 1 ? mint : porcelain, 3);
    // Rib frame and angled shoulders
    r.slab(-.96 * s, 1.49, .155, .115, 3.06, .23, ink);
    solid(r.pt(-.96 * s, 2.956, .659), a * .15, (Y + r.b) * .89, (Y - r.b) * .155, iron);
    r.slab(-.96 * s, 3.348, 2.052, .16, .193, 2.72, ink);
    if (i == 1 || i == 2) {
        V q = r.pt(0, 2.585, .348);
        solid(q, a * 1.37, (Y + r.b) * .12, (Y - r.b) * .121, ink);
        plane(q + (r.b - Y) * .065, a * 1.229, (r.b + Y) * .067, (s == -1) == (room != 1) ? porcelain : ice,
              3);
    }
}
void locker(Rack r, int k) {
    for (int i : signs) {
        float a = i * .431f;
        r.panel(a, 1.274, .01, .838, 2.438, k ? cobalt : enamel);
        r.vents(a, 2.183, .084, .607, .223);
        r.slab(a + .234, 1.26, .121, .074, .331, .107, ink);
        r.face(a, 1.904, .084, .42, .172, black);
        r.sign(a, 1.86, .088, i == 1 ? "B / 17" : "B / 16", .105, white, 1, 9);
        for (int j = 0; j < 4; j++)
            r.face(a, .354 + .053 * j, .084, .48, .027, iron);
    }
}
void shell(int r) {
    float z = 8 * r;
    seed = 62321 + r;
    box({0, -.09f, z + 4}, 6.87, .14, 8, black);
    box({0, 3.546f, z + 4}, 6.87, .107, 8, iron);
    for (int j = 0; j < 8; j++) {
        for (int i = -3; i < 4; i++) {
            float x = i * .94f, k = z + j + .5f;
            plane({x, 0, k}, X * .928, Z * .988, (abs(i) == 2 ? iron : steel) * (.93f + rnd() * .19f), 1);
            if (abs(i) == 1) {
                plane({x * .849f, .004f, k}, X * .058, Z * .99, r == 1 ? ice : stripe, 11);
                if (j % 2 == 0)
                    plane({x * .948f, .005f, k}, X * .05, Z * .24, enamel, 11);
            }
            plane({x, 3.478f, k}, X * .912, Z * .963, (i % 2 ? iron : steel), 0);
        }
        if (j == 1 || j == 5) {
            box({0, 3.285f, z + j + 1}, 1.254, .238, 1.56, ink);
            box({0, 3.161f, z + j + 1}, 1.061, .031, 1.397, steel);
            for (int t = -2; t <= 2; t++) {
                box({t * .196f, 3.132f, z + j + 1}, .123, .044, 1.3, r == 1 ? mint : white, 16);
            }
            for (int i : signs)
                box({0, 3.09f, z + j + 1 + i * .476f}, 1.106, .045, .044, iron);
        }
    }
    for (int s : signs) {
        for (int j = 0; j < 4; j++)
            wall(s, z + j * 2 + 1, j, r);
        for (int j = 0; j < 4; j++) {
            V q = {s * (1.52f + j * .19f), 3.26f, z};
            rod(q, q + Z * 8, .082, j == 1 ? cobalt : j == 3 ? steel : iron);
            for (int i = 0; i < 4; i++)
                rod(q + Z * (i * 2 + .4), q + Z * (i * 2 + .47), .094, black);
        }
        cable({s * 2.64f, 3.05f, z + .82f}, {s * 2.65f, 3.08f, z + 6.83f}, .579, .033, black);
        cable({s * 2.6f, 3.06f, z + 1.08f}, {s * 2.59f, 3.08f, z + 6.79f}, .412, .021, cobalt);
    }
    if (r == 0) {
        Rack rear({0, 0, .02}, -X);
        rear.slab(0, 1.74, 0, 6.77, 3.5, .23, iron);
        rear.panel(0, 1.66, .118, 3.13, 2.78, enamel);
        rear.slab(0, 1.51, .205, 3.12, .264, .04, cobalt);
        rear.sign(0, 1.92, .2, "L R S   /   0 9", .404, iron, 0);
#ifdef __wasm__
        rear.sign(0, 1.562, .231, "TRANSFER  LOCK", .078, white, 1);
#else
        rear.sign(0, 1.16, .2, "TRANSFER LOCK    /    SEALED", .154, ink, 1);
#endif
        for (int s : signs)
            rear.vents(2.36 * s, 1.8, .21, 1.25, 2.4);
    }
    if (r < 3)
        portal(r + 1);
    else {
        box({0, 1.72f, 32}, 6.82, 3.55, .17, iron);
        window({0, 1.856f, 31.82f}, X, 5.72, 2.347);
        for (int s : signs) {
            box({s * 1.92f, 1.9f, 31.605f}, .114, 2.45, .23, ink);
            box({s * 2.82f, 1.9f, 31.57f}, .094, 2.76, .23, steel);
        }
        box({0, .582f, 31.52f}, 6.33, .213, .53, enamel);
    }
}
void dock() {
    Rack p({-2.718f, 0, 4.78f}, Z);
    p.slab(0, 1.25, -.241, 2.69, 2.48, .731, iron);
    p.panel(0, 1.32, .114, 2.54, 2.259, enamel);
    p.slab(0, 2.179, .196, 2.35, .33, .093, ink);
    p.sign(0, 2.118, .251, "01    /    POWER BUS", .182, porcelain, 0, 4, .009);
    p.vents(0, .423, .197, 2.24, .307);
    for (int j = -1; j < 2; j++) {
        p.panel(j * .56, 1.34, .19, .535, 1.049, iron);
        p.slab(j * .56, 1.42, .263, .15, .441, .029, black);
        p.sign(j * .56, 1.023, .27, j < 0 ? "6 A" : j == 0 ? "10 A" : "14 A", .161, white, 2, 4);
    }

    for (int j : signs)
        p.slab(j * 1.086, 1.331, .21, .105, 1.364, .09, cobalt, 5);
    locker(Rack({-2.855f, 0, 1.57}, Z), 1);
    locker(Rack({2.85, 0, 6.23}, -Z), 0);
    window({3.06, 1.689, 3.224}, -Z, 3.11, 1.557);
    for (int i = 0; i < 3; i++)
        crate({2.678f, .371f, 2.52f + i * .882f}, .854, .68, .8, i == 1 ? cobalt : steel);
    crate({-2.477f, .402f, 6.498}, .835, .753, .804, cobalt);
    crate({-2.59f, 1.084f, 6.606}, .782, .55, .704, steel);
    for (int i = 0; i < 9; i++) {
        float z = 2.34f + i * .376f;
        float x = .161f * sinf(z * 2) + (i % 2 ? -.168f : .173f);
        for (int j = 0; j < 5; j++)
            plane({x, .008f, z + j * .044f}, X * .109, Z * .028, rgb(0x302c29), 11);
    }
}
void air() {
    Rack a({-2.56, 0, 12.64}, Z);
    a.slab(0, 1.317, -.293, 3.124, 2.546, .886, iron);
    a.panel(0, 1.505, .137, 2.97, 1.927, enamel);
    a.slab(0, 2.272, .204, 2.705, .26, .056, ink);
    a.sign(0, 2.218, .237, "PARTICULATE INTAKE", .15, mint, 0, 4, .013);
    for (int j = -1; j <= 1; j++) {
        a.panel(j * .77, 1.503, .224, .747, 1.128, iron);
        a.vents(j * .77, 1.5, .31, .657, .929);
        a.vents(j * .77, .738, .234, .643, .188);
    }
    Rack r({2.65, 0, 11.1}, -Z);
    r.slab(0, 1.264, -.248, 2.26, 2.51, .732, navy);
    r.panel(0, 1.43, .114, 2.017, 1.937, steel);
    r.sign(0, 2.134, .19, "PRESSURE   /   02", .161, porcelain, 0, 4);
    r.dial(0, 1.41, .177, .529, .067, ink);
    r.dial(0, 1.41, .25, .342, .056, iron);
    r.dial(0, 1.41, .3, .086, .18, steel);
    for (int s : signs) {
        for (int j = 0; j < 3; j++) {
            float z = s == 1 ? 13.54f + j * .63f : 9.44f + j * .61f;
            V q = {s * 2.799f, .12f, z};
            rod(q, q + Y * 2.34, .282, j ? steel : enamel, 0, 20);
            for (float h : bands)
                rod(q + Y * h, q + Y * (h + .115), .31, h == 1.86f ? cobalt : ink);
            rod(q + Y * 2.34, q + Y * 2.7, .068, cobalt);
            rod(q + Y * 2.7, q + Y * 2.7 + X * (s * .515), .068, cobalt);
            Rack w(q - X * (s * .291), -Z * s);
            w.sign(0, 1.27, .014, "O2", .24, white, 2, 9);
        }
        r.dial(s * .698, 1.728, .204, .163, .07, ink);
        r.dial(s * .698, 1.728, .279, .134, .023, enamel);
        for (int i = 0; i <= 22; i++) {
            float angle = -.79f + i * .214f;
            V d = r.a * cosf(angle) + Y * sinf(angle);
            V ctr = r.pt(s * .698, 1.728, .306);
            rod(ctr + d * (i % 5 ? .106 : .092), ctr + d * .125, .003, i > 18 ? cobalt : ink, 0, 5);
        }
        r.dial(s * .698, 1.728, .31, .016, .015, ink);
        r.vents(s * .693, 1.071, .208, .282, .48);
    }
}
void ops() {
    window({3.04, 1.66, 19.14}, -Z, 3.73, 1.68);
    Rack t({1.87, 0, 21.79}, X);
    t.slab(0, .798, -.36, 1.218, 1.556, .95, iron);
    t.panel(0, 1.082, .139, 1.121, .928, enamel);
    t.vents(0, .383, .131, .92, .41);
    t.slab(0, 1.153, .219, .816, .633, .082, ink);
    t.screws(0, 1.153, .27, .744, .545);
    t.slab(0, 1.153, .263, .556, .565, .025, black);
    for (int k : signs) {
        t.slab(k * .308, 1.15, .273, .053, .409, .038, stripe, 5);
        t.slab(k * .216, 1.15, .304, .062, .237, .148, iron);
    }
    t.sign(0, .677, .219, "BUS ISOLATOR", .088, ink, 1);
    t.monitor(0, 1.973, .041, .972, .538, ice, "ANTENNA");
    for (int j = 0; j < 2; j++) {
        Rack p({-2.601f, 0, 19.15f + 1.82f * j}, Z);
        p.slab(0, 1.185, -.224, 1.797, 2.343, .765, steel);
        p.panel(0, 1.502, .181, 1.69, 1.631, iron);
        p.sign(0, 2.119, .25, j ? "OBSERVATORY" : "GLASSHOUSE", .202, enamel, 2, 4, .018);
        p.monitor(0, 1.542, .249, 1.2, .697, j ? ice : mint, j ? "04-B   /   RF" : "04-A   /   BIO");
        p.slab(0, .851, .261, 1.282, .46, .102, ink);
        p.screws(0, .851, .318, 1.18, .358);
        p.vents(-.414, .854, .319, .292, .252);
        p.vents(0, .409, .197, 1.4, .31);
    }
    locker(Rack({-2.81f, 0, 17.27}, Z), 0);
    crate({-2.58, .384, 22.362}, .787, .723, .781, cobalt);
}
void expansion(bool radio) {
    for (int s : signs) {
        for (int i = 0; i < 3; i++) {
            Rack r({2.755f * s, 0, 25.98f + 1.82f * i}, -Z * s);
            r.slab(0, .4, -.067, 1.769, .734, 1.038, iron);
            r.vents(0, .429, .455, 1.58, .383);
            if (!radio) {
                r.slab(0, .814, 0, 1.735, .249, 1.044, enamel);
                r.slab(0, .967, 0, 1.6, .071, .952, rgb(0x1f2c34));
                r.slab(0, 2.431, 0, 1.71, .169, .971, steel);
                for (int j : signs)
                    r.slab(j * .83, 1.62, .407, .045, 1.61, .045, iron);
            } else {
                r.slab(0, 1.58, -.065, 1.782, 1.71, 1.016, ink);
                r.panel(0, 1.583, .47, 1.686, 1.65, steel);
                if (s == -1 && i == 0)
                    continue;
#ifdef __wasm__
                r.monitor(0, 1.783, .55, 1.298, .726, ice, nullptr);
#else
                r.monitor(0, 1.783, .55, 1.298, .726, i == 1 ? mint : ice,
                          i == 0   ? "RECEIVER"
                          : i == 1 ? "LUNAR TIME"
                                   : "TRACKING");
#endif
                r.keys(-.34, 1.132, .551, 7);
                for (int j = 0; j < 3; j++)
                    r.dial(.231 + j * .168, 1.112, .551, .068, .076, ink);
            }
        }
    }
    Rack desk({0, 0, 29.83}, X);
    desk.slab(0, .603, 0, 1.626, 1.164, .558, iron);
    desk.slab(0, 1.106, .042, 1.837, .14, .836, enamel);
    desk.vents(0, .532, .283, 1.342, .612);
    desk.monitor(0, 1.45, .157, 1.267, .469, radio ? ice : mint, radio ? "LINK  /  04-B" : "GROW  /  04-A");
    desk.slab(0, 1.066, .448, .687, .335, .078, ink);
    desk.screws(0, 1.066, .492, .6, .254);
}
void foliage() {
    seed = 875;
    for (int s : signs)
        for (int j = 0; j < 3; j++) {
            V q = {2.755f * s, 1.f, 25.98f + 1.82f * j};
            for (int k = 0; k < 9; k++) {
                V p = q + X * ((rnd() - .5) * .64) + Z * ((rnd() - .5) * 1.2);
                float h = .29f + rnd() * .85f;
                V crown = p + Y * h + X * (rnd() * .25 - .14);
                rod(p, crown, .012, rgb(0x456032), 0, 6);
                for (int i = 0; i < 10; i++) {
                    float angle = k * 3 + i * 2.41f;
                    V a = X * cosf(angle) + Z * sinf(angle), b = a.cross(Y);
                    V base = mix(p, crown, .24 + .075 * i), mid = base + a * (.123 + rnd() * .12) + Y * .126,
                      tip = mid + a * .143 - Y * .083;
                    V col = mix(rgb(0x246835), rgb(0x79c79b), rnd());
                    for (int t : signs)
                        quad(base, mid + b * (.098 * t) - Y * .045, tip, mid, (Y + b * (.43 * t)).unit(),
                             col);
                }
            }
        }
}
#include "maintenance.h"
#include "outfit.h"
#ifdef __wasm__
namespace survey {
void build();
void render();
}
#endif
void buildStation() {
    for (int i = 0; i < 4; i++) {
        shell(i);
        if (!i)
            dock();
        if (i == 1)
            air();
        if (i == 2)
            ops();
        serviceHardware(i);
        habitation(i);
#ifdef __wasm__
        lighting::capture();
#endif
        upload(shells[i], false, true);
        if (i < 3)
            for (int d = 0; d < 2; d++) {
                doorPanel(i, 2 * d - 1);
                upload(doors[i][d]);
            }
    }
    for (int i = 0; i < 2; i++) {
        expansion(i);
        upload(extension[i], false, true);
    }
#ifdef __wasm__
    survey::build();
    lighting::finish();
#else
    foliage();
    upload(greenery, false, true);
#endif
}
void animated(int r) {
    if (r == 0) {
        Rack p({-2.718, 0, 4.78}, Z);
        for (int j = 0; j < 3; j++) {
            float k = breakerTravel(j + SIX), x = (j - 1) * .56f;
            casting(p.pt(x, 1.337 + k * .197, .343), p.a * .305, Y * .149, p.b * .138, .025,
                    k ? mint : cobalt);
            for (int t : signs) {
                p.dial(x + t * .142, 1.337 + k * .197, .289, .029, .098, black);
                p.dial(x + t * .143, 1.337 + k * .197, .389, .02, .008, steel, 0, 6);
            }
            for (int t = -3; t <= 3; t++)
                p.face(x + t * .03, 1.337 + k * .197 + .034, .414, .012, .013, black);
            p.face(x, 1.337 + k * .197, .418, .19, .022, white, 3);
            p.face(x, 1.729, .268, .267, .059, k ? mint : amber, 3);
            V q = jobs[j].p;
            seed = j + 8712;
            for (int i = 0; i < 34; i++) {
                float dx = rnd() - .5, dz = rnd() - .5, l = .25 + rnd() * .36;
                if (i < g.pct[j] * 34)
                    continue;
                plane(q + X * dx + Z * (dz * .86) - Y * (.025 - i * .00037), X * l, Z * (l * .78),
                      i % 3 ? rgb(0x666e77) : rgb(0x363d45), 6);
            }
        }
    } else if (r == 1) {
        if (here() == 1)
            fans();
        for (int j = FILTER1; j <= FILTER3; j++) {
            float h = 1 - g.pct[j];
            if (h > 0)
                plane(jobs[j].p + X * .176 + Y * ((h - 1) * .465), Z * .708, Y * (.984 * h), rgb(0x9ca6b0),
                      6);
        }
        V q = jobs[VALVE].p - X * .11;
        ring(q, Z, Y, .39, .046, cobalt, 0, 32);
        V knob = spinner();
        rod(knob + X * .143, knob - X * .084, .021, steel, 0, 14);
        rod(knob + X * .067, knob - X * .069, .041, stripe, 0, 16);
        for (int j = -3; j <= 3; j++)
            rod(knob + X * (.017 * j), knob + X * (.017 * j + .006), .042, iron, 0, 14);
        rod(knob - X * .075, knob - X * .088, .046, cobalt, 0, 16);
        rod(q - X * .046, q + X * .053, .117, ink, 0, 24);
        rod(q - X * .058, q - X * .046, .077, steel, 0, 24);
        rod(q - X * .081, q - X * .058, .044, stripe, 0, 6);
        for (int i = 0; i < 4; i++) {
            float a = i * PI / 2 + -valveAngle();
            rod(q, q + (Y * cosf(a) + Z * sinf(a)) * .396, .033, i ? cobalt : porcelain);
        }
    } else if (r == 2) {
        Rack t({1.87, 0, 21.79}, X);
        float angle = .71f - 1.42f * smooth(g.pct[RELAY]);
        V hub = t.pt(0, 1.15, .332), axis = Y * sinf(angle) + t.b * cosf(angle);
        V grip = leverHandle(), normal = axis.cross(X);
        rod(hub - X * .266, hub + X * .266, .079, steel, 0, 20);
        for (int k : signs) {
            V o = X * (k * .148);
            rod(hub + X * (k * .266), hub + X * (k * .277), .048, iron, 0, 6);
            casting(hub + o + axis * .163, X * .049, normal * .088, axis * .29, .008, enamel);
            rod(grip + X * (k * .159), grip + X * (k * .189), .067, ink, 0, 16);
            rod(grip + X * (k * .189), grip + X * (k * .204), .052, steel, 0, 12);
        }
        rod(grip - X * .159, grip + X * .159, .058, cobalt, 0, 24);
        for (int i = -6; i <= 6; i++) {
            V p = grip + X * (i * .022);
            rod(p - X * .0035, p + X * .0035, .059, ink, 0, 16);
        }
    } else if (g.choice) {
        draw(extension[g.choice - 1]);
#ifdef __wasm__
        survey::render();
#else
        if (g.choice == 1)
            draw(greenery);
        for (int s : signs)
            for (int i = 0; i < 3; i++) {
                V q = {2.762f * s, 2.322f, 25.98f + 1.82f * i};
                if (g.choice == 1)
                    box(q, .77, .062, 1.571, mix(navy, porcelain, g.power[3]), 3);
                else {
                    if (s == -1 && i == 0)
                        continue;
                    V a = q - X * (s * .655) - Y * .613;
                    for (int j = -10; j <= 10; j++) {
                        float h = .025 + (done(START) ? .19 : .025) * (.5 + .5 * sinf(clockS * 6 + j * .43));
                        box(a + Z * (j * .051) - Y * (.19 - h * .5), .025, h, .037, ice, 3);
                    }
                }
            }
#endif
    }
}
#include "gloves.h"
#include "equipment.h"
#include "panels.h"
// The shell owns its exit frame, so include the pressure throat on both
// sides. Test against the camera planes after zoom, roll and aspect changes.
bool bayInView(int index) {
    V center = V{0, 1.75f, index * 8.f + 4.f} - eye;
    auto outside = [&](V plane) {
        float radius = 3.8f * fabsf(plane.x) + 2.1f * fabsf(plane.y) + 4.7f * fabsf(plane.z);
        return plane.dot(center) + radius < 0;
    };
    for (int sign : signs)
        if (outside(forward + right * (sign * focal / aspect)) || outside(forward + up * (sign * focal)))
            return false;
    return true;
}
// Both door leaves share the same travel in the depth and color passes.
void drawHatch(int i, bool depthOnly) {
    float t = smooth(g.door[i]);
    if (t >= 1)
        return;
    for (int j = 0; j < 2; j++) {
        uniform("eye", eye - X * ((j * 2 - 1) * 1.11f * t));
        draw(doors[i][j], depthOnly, 0, depthOnly);
    }
    uniform("eye", eye);
}
#ifdef __wasm__
extern bool webPhoto;
void webDetails(int room);
void webPrint(int room);
#endif
void renderWorld() {
    beginWorld();
    liveGeometry = true;
    int room = bay(eye.z);
    int last = stage();
    for (int i = 0; i < 3; i++)
        if (g.door[i] <= 0) {
            last = i;
            break;
        }
    bool visible[4] = {};
#ifdef __wasm__
    visibility::view.prepare(eye, forward, right, up, focal / aspect, focal);
#endif
    use(depthP);
    viewUniforms();
    glColorMask(0, 0, 0, 0);
    // Resolve walls and equipment before the expensive metal and lighting pass.
    // Draw nearby bays first so the doorways occlude distant bays.
    for (int delta = 0; delta < 4; delta++) {
        for (int k : signs) {
            int i = room + k * delta;
            if (i < 0 || i > last || i >= 4 || visible[i])
                continue;
            if (i != room && !bayInView(i))
                continue;
            visible[i] = true;
#ifdef __wasm__
            filterRoom(shells[i]);
            if (i == 3 && g.choice) {
                filterRoom(extension[g.choice - 1]);
            }
#endif
            draw(shells[i], true, 0, true);
            if (i == 3 && g.choice)
                draw(extension[g.choice - 1], true, 0, true);
            if (i < 3)
                drawHatch(i, true);
        }
    }
    glColorMask(1, 1, 1, 1);
    glDepthFunc(515);
    // Separate the solid pass from the cutouts so early depth rejection
    // can skip shading occluded surfaces on compatibility drivers.
    worldUniforms(quality ? solidP : solidEcoP, g.power, torch, g.choice);
    for (int i = 0; i < 4; i++)
        if (visible[i])
            draw(shells[i], true);
    worldUniforms(quality ? worldP : ecoP, g.power, torch, g.choice);
    for (int i = 0; i < 4; i++) {
        if (!visible[i])
            continue;
        draw(shells[i], false, shells[i].solid);
        // Through two pressure throats only the far wall and its exit
        // are legible. Don't stream remote fingersized moving parts.
        if (abs(room - i) < 2 || i == 3) {
            animated(i);
            instruments(i);
        }
        if (i < 3) {
            drawHatch(i, false);
            for (int f : signs)
                for (int k : signs) {
                    V p = {k * 1.69f, 1.814f, 8.f * (i + 1) + f * .37f};
                    box(p, .24, .088, .028, restored(i) ? mint : amber, 3);
                }
        }
    }
#ifdef __wasm__
    webDetails(room);
#endif
    flushWorld(false);
#ifdef __wasm__
    webPrint(room);
#endif
    glDepthFunc(513);
#ifdef __wasm__
    // Hands and carried equipment are only clipped to the camera, not the hatches.
    visibility::view.insideStation = false;
    if (!webPhoto)
#endif
    {
        uni("closeUp", 1);
        suit::begin();
        carryTool();
        if (mode == PLAY)
            suit::drawBody();
        flushWorld(true);
    }
#ifdef __wasm__
    visibility::view.active = false;
#endif
    liveGeometry = false;
}
