#pragma once
#include "models.h"

// Mare / 94. Both levels of detail share the same mounting points and
// silhouette. The terminal, supplied by the game, goes at the empty origin.
namespace field_models {
using namespace lunar_models;
using lunar_models::Profile;
const V mast = {2.94f, 0, -1.76f}, post = {-2.53f, 0, -.83f};
const V chalk = rgb(0xddd7c4), zinc = rgb(0x7c8181), dust = rgb(0x817968), brass = rgb(0xce9536),
        harness = rgb(0x49382b), orange = rgb(0xc9582e);
const V enamelBand[] = {rgb(0xaf4425), rgb(0x214f72), rgb(0x1b6467)};
const char *const siteLabel[] = {"BRIGHT RIM", "SPLIT PEAK", "KEEL BASIN"};
const char *const serial[] = {"01", "02", "03"};
const char *const logDay[] = {"MARE 1994    /    DAY 01", "MARE 1994    /    DAY 09",
                              "MARE 1994    /    DAY 19"};

// A hand-painted greeting. A little white glove waves at the Earth.
void greeting(Rack r) {
    r.face(0, -.079f, .004f, .551f, .237f, navy);
    r.o = r.o - Y * .037f;
    for (int i = 0; i < 13; i++) {
        float x = .251f * sinf(7.63f * i), y = .103f * cosf(3.51f * i) - .046f;
        r.face(x, y, .006f, i % 3 ? .005f : .01f, .006f, snow);
    }
    r.dial(-.134f, .013f, .007f, .064f, .002f, azure, 14, 18);
    r.dial(-.116f, .013f, .01f, .051f, .002f, lapis, 14, 16);
    for (int i = 0; i < 3; i++)
        r.face(-.154f + .007f * i, .042f - .024f * i, .014f, .058f, .009f, i == 1 ? frost : snow);
    // White cuff, visor-gold band and individually painted fingers.
    r.face(.101f, -.112f, .01f, .108f, .081f, snow);
    r.face(.101f, -.131f, .013f, .114f, .023f, hazard);
    r.dial(.1f, -.05f, .011f, .067f, .005f, ceramic, 14, 12);
    for (int i = 0; i < 4; i++) {
        float x = .057f + .029f * i, dx = (i - 1.5f) * .012f, dy = .054f - .011f * sq(i - 1);
        V a = r.pt(x, -.036f, .013f), b = r.pt(x + dx, dy, .013f);
        plane((a + b) * .5f, b - a, (b - a).cross(r.b).unit() * .025f, snow);
        r.dial(x + dx, dy, .012f, .0125f, .004f, snow, 14, 6);
    }
    plane(r.pt(.034f, -.052f, .015f), r.a * .071f - Y * .053f, r.a * .02f + Y * .027f, ceramic);
    for (int k : signs)
        for (int i = 0; i < 2; i++)
            plane(r.pt(.098f + k * (.116f + i * .029f), .029f, .016f), r.a * .017f + Y * (.01f * k),
                  Y * .046f - r.a * (.022f * k), hazard);
}

// The dropped combination spanner has acquired two retaining clips.
void spanner(Rack r) {
    V a = (r.a + Y * .215f).unit(), h = a.cross(r.b);
    V center = r.pt(0, -.071f, .031f);
    auto at = [&](float x, float y) { return center + a * x + h * y; };
    solid(center, a * .411f, h * .038f, r.b * .019f, frost, 14);
    plane(center + r.b * .012f, a * .297f, h * .019f, zinc, 14);
    letters(center + r.b * .014f - h * .007f, a, h, "24", graphite, 1, .02f, 0, .5f, 9);
    // Open jaw at the left and broached ring end at the right.
    for (int k : signs) {
        solid(at(-.204f, .023f * k), a * .049f - h * (k * .041f), h * .026f + a * (k * .021f), r.b * .026f,
              alloy, 14);
        solid(at(-.242f, .037f * k), a * .054f, h * .027f, r.b * .026f, frost, 14);
        V p = at(k * .11f, 0);
        solid(p, a * .053f, h * .081f, r.b * .031f, graphite, 14);
        solid(p + r.b * .018f, a * .021f, h * .073f, r.b * .016f, brass, 14);
    }
    V p = at(.226f, 0), d = r.b * .012f;
    sleeve(p - d, p + d, .049f, .049f, alloy, 14, 10);
    sleeve(p + d, p + d * .99f, .049f, .027f, frost, 14, 10);
    sleeve(p + d, p - d, .027f, .027f, zinc, 14, 10);
}
void stone(bool far) {
    // One broad face took the plaque. The bevels on the other five
    // sides are natural fractures. A level top holds the camera.
    auto point = [](int i, int level) {
        const float y[] = {-.088f, .354f, .981f, 1.409f, 1.603f};
        const float r[] = {.401f, .389f, .361f, .311f, .249f};
        float a = i * PI * .25f + .086f * sinf(1.31f * i + .32f * level);
        float k = r[level] * (.946f + .052f * cosf(i * 1.91f + .239f * level));
        V u = V{.581f, 0, .814f};
        return post + u * lo(k * cosf(a), .131f) +
               Y * (y[level] + (level && level < 4 ? .136f * sinf(i * 2.51f + level) : 0)) +
               Y.cross(u) * (k * sinf(a));
    };
    for (int i = 0; i < 8; i++) {
        int j = (i + 1) & 7;
        for (int level = 0; level < 4; level++)
            skin(point(i, level), point(j, level), point(j, level + 1), point(i, level + 1),
                 rgb(0x928d8a) * (.92f + .113f * cosf(i + level)), 20);
    }
    for (int i = 1; i < 7; i += 2)
        skin(point(0, 4), point(i, 4), point(i + 1, 4), point(i + 2, 4), rgb(0x878081), 20);
    // A 70 mm film magazine, self-timer and coated lens face the array.
    Rack c(post + Y * 1.722f + V{-.067f, 0, -.058f}, V{-.374f, 0, .927f}.unit());
    c.slab(0, 0, 0, .272f, .225f, .234f, graphite);
    c.slab(0, -.108f, 0, .221f, .022f, .223f, rubber);
    if (far) {
        c.dial(0, .019f, .104f, .086f, .18f, alloy, 14, 6);
        return;
    }
    c.slab(0, 0, -.082f, .286f, .236f, .088f, ceramic);
    c.slab(0, 0, .09f, .291f, .223f, .052f, alloy);
    c.slab(0, .121f, .03f, .156f, .057f, .143f, ink);
    c.slab(0, .15f, .04f, .135f, .026f, .106f, ceramic);
    c.slab(.131f, 0, .033f, .057f, .172f, .116f, rubber);
    c.slab(-.148f, -.006f, .005f, .027f, .159f, .117f, black);
    c.slab(-.164f, .014f, .006f, .009f, .073f, .094f, brass);
    c.dial(-.109f, .078f, .114f, .013f, .013f, scarlet, 14, 8);
    c.dial(-.014f, .004f, .11f, .089f, .043f, graphite, 14, 12);
    c.dial(-.014f, .004f, .153f, .079f, .103f, graphite, 14, 16);
    c.dial(-.014f, .004f, .166f, .084f, .017f, ceramic, 14, 16);
    c.dial(-.014f, .004f, .22f, .083f, .013f, brass, 14, 16);
    V rear = c.pt(-.014f, .004f, .252f), lip = rear + c.b * .052f;
    sleeve(rear, lip, .078f, .091f, rubber, 14, 16);
    sleeve(lip, lip - c.b * .007f, .091f, .081f, zinc, 14, 16);
    sleeve(lip - c.b * .007f, rear, .081f, .062f, rubber, 14, 16);
    c.dial(-.014f, .004f, .254f, .065f, .007f, ink, 14, 16);
    c.dial(-.014f, .004f, .261f, .046f, .004f, glass, 18, 16);
    c.dial(-.014f, .004f, .265f, .018f, .002f, rubber, 14, 8);
    c.face(-.033f, .026f, .268f, .018f, .006f, ice, 14);
    c.face(.107f, .078f, .119f, .041f, .016f, ink, 14);
    c.slab(.13f, .1f, .041f, .032f, .021f, .039f, orange);
    c.slab(0, .132f, .106f, .104f, .028f, .018f, glass, 18);
    // The magazine's side lever and folding advance crank.
    V knob = c.pt(-.172f, .03f, .011f);
    rod(knob + c.a * .011f, knob - c.a * .02f, .036f, graphite, 14, 10);
    c.slab(-.195f, .007f, .011f, .013f, .089f, .02f, zinc);
    rod(c.pt(-.197f, -.03f, .011f), c.pt(-.22f, -.03f, .011f), .014f, graphite, 14, 8);
    Rack back(c.pt(0, 0, -.126f), -c.a);
    back.face(0, 0, .001f, .234f, .139f, lapis);
    back.sign(0, .01f, .004f, "70 MM", .069f, snow);
    back.sign(0, -.042f, .004f, "MARE / 94", .031f, chalk, 1);
}

void marker(int i, bool far) {
    bool photo = i == 2;
    V c = enamelBand[i];
    if (photo)
        stone(far);
    else {
        rod(post - Y * .085f, post + Y * .19f, .337f, zinc, 14, far ? 6 : 12);
        sleeve(post + Y * .17f, post + Y * .524f, .291f, .109f, chalk, 14, 8);
        rod(post + Y * .507f, post + Y * 2.313f, .074f, alloy, 14, far ? 5 : 8);
        rod(post + Y * 2.089f, post + Y * 2.35f, .098f, c, 14, far ? 6 : 10);
        if (!far) {
            for (int k = 0; k < 3; k++)
                tube(post + Y * (.524f + .141f * k), post + Y * (.617f + .141f * k), .078f,
                     k == 1 ? chalk : c);
            rod(post + Y * 2.198f, post + Y * 2.258f, .102f, snow, 14, 8);
            rod(post + Y * .196f, post + Y * .253f, .279f, graphite, 14, 8);
            rod(post + Y * .484f, post + Y * .547f, .132f, zinc, 14, 8);
        }
    }
    V normal = V{.581f, 0, .814f}.unit();
    Rack r(post + Y * (photo ? 1.171f : 1.462f) + normal * .196f, -Y.cross(normal));
    r.slab(0, 0, -.066f, .663f, .748f, .09f, zinc);
    if (far) {
        r.face(0, .216f, -.019f, .64f, .259f, c);
        return;
    }
    bezel(r, 0, 0, -.023f, .669f, .756f, .032f, .014f, .023f, zinc, chalk);
    r.face(0, .236f, .003f, .625f, .209f, c);
    r.sign(-.244f, .188f, .006f, serial[i], .119f, snow, 2);
    r.face(-.16f, .234f, .005f, .004f, .139f, ceramic);
    r.sign(.073f, .207f, .006f, siteLabel[i], .095f, snow);
    r.sign(0, .079f, .005f, logDay[i], .038f, graphite, 1);
    r.face(0, .052f, .005f, .562f, .005f, brass);
    if (i == 0)
        greeting(r);
    if (i == 1) {
        r.face(0, -.073f, .005f, .584f, .22f, lapis);
        spanner(r);
    }
    if (photo) {
        Rack print(r.pt(-.112f, -.13f, .013f), r.a);
        keepsake(print);
        r.sign(.163f, -.058f, .006f, "SELF", .066f, graphite);
        r.sign(.163f, -.119f, .006f, "TIMER", .066f, graphite);
        r.sign(.163f, -.199f, .006f, "TAKE 01", .037f, c, 1);
    } else {
        r.sign(0, -.271f, .008f, i ? "TETHER TO SUIT" : "HI, SIS!", .065f, c, 1, 9, .003f);
    }
    for (int k : signs)
        for (int j : signs)
            r.dial(.291f * k, .319f * j, .004f, .012f, .009f, brass, 14, 6);
    if (!photo) {
        Rack back(r.pt(0, 0, -.112f), -r.a);
        back.face(0, 0, .002f, .567f, .551f, c);
        back.sign(-.182f, -.047f, .006f, serial[i], .163f, snow);
        back.sign(.181f, -.047f, .007f, "94", .164f, chalk);
        for (int k : signs)
            back.slab(0, k * .312f, .031f, .424f, .041f, .075f, alloy);
    }
}
void pedestal(int i, bool far) {
    auto p = [](float h) { return mast + Y * h; };
    V tint = enamelBand[i];
    rod(p(-.087f), p(.147f), .558f, zinc, 14, far ? 8 : 16);
    sleeve(p(.144f), p(.427f), .444f, .336f, alloy, 14, far ? 8 : 12);
    rod(p(.417f), p(.524f), .455f, graphite, 14, far ? 8 : 12);
    box(p(1.093f), .712f, 1.158f, .642f, chalk);
    box(p(1.437f), .726f, .244f, .656f, tint);
    rod(p(1.639f), p(1.817f), .478f, alloy, 14, far ? 8 : 12);
    if (far)
        return;
    for (int j = 0; j < 8; j++) {
        V b = p(.146f) + (X * cosf(j * PI * .25f) + Z * sinf(j * PI * .25f)) * .489f;
        rod(b, b + Y * .038f, .038f, graphite, 14, 6);
    }
    // Closed RF equipment cabinet. Bands on older housings have lost
    // flecks of paint, exposing the primer at hand level.
    Rack r(mast + Z * .321f, -X);
    bezel(r, 0, .961f, .001f, .634f, .609f, .046f, .021f, .042f, zinc, graphite);
    r.face(0, .974f, .046f, .513f, .473f, frost);
    r.sign(0, 1.059f, .05f, "RECEIVER", .08f, graphite);
    r.sign(0, .965f, .05f, i == 0 ? "TURNSTILE" : i == 1 ? "REFLECTOR" : "LOOP ARRAY", .06f, tint, 1);
    r.face(0, .854f, .05f, .351f, .093f, brass, 5);
    r.sign(0, 1.394f, .011f, siteLabel[i], .112f, snow);
    for (int j = 0; j < 12; j++) {
        float x = .325f * cosf(5.912f * j), y = 1.436f + .112f * sinf(7.231f * j);
        r.face(x, y, .012f, .012f + .009f * sinf(1.77f * j), .007f, j % 3 ? dust : ceramic);
    }
    for (int s : signs) {
        Rack side(mast + X * (s * .356f), Z * s);
        side.slab(0, 1.074f, .014f, .507f, .369f, .068f, graphite);
        for (int j = -2; j <= 2; j++)
            side.slab(0, 1.073f + j * .061f, .05f, .469f, .028f, .043f, zinc);
        side.slab(0, .705f, .014f, .443f, .241f, .062f, gold, 17);
        side.sign(0, 1.351f, .011f, serial[i], .236f, chalk);
        r.slab(s * .257f, .96f, .053f, .039f, .117f, .049f, alloy);
        tube(r.pt(.344f * s, .476f, -.027f), r.pt(.344f * s, 1.67f, -.027f), .031f, dust, 6);
    }
    // Armoured feed comes up from a buried conduit behind the cast foot.
    V low = mast - Z * .482f + Y * .156f, high = mast - Z * .42f + Y * 1.173f;
    tube(low, high, .042f, harness, 6);
    conduit(high, high + Y * .204f, p(1.366f) - Z * .291f, .041f, harness);
    tube(p(1.72f), p(1.766f), .486f, dust, 12);
}
// Bright Rim. Two vertically stacked, crossed pairs of folded fan
// elements. Each tapers from the centre feed to a broad outer blade.
void turnstile(bool far) {
    auto at = [](float h) { return mast + Y * h; };
    const int bays = 6;
    auto truss = [&](int j, int k) {
        float t = 2 * PI * j / 3 + .22f;
        return at(1.78f + k * .789f) + (X * cosf(t) + Z * sinf(t)) * (.371f - .027f * k);
    };
    for (int j = 0; j < 3; j++) {
        V bottom = truss(j, 0);
        tube(bottom, truss(j, bays), far ? .061f : .052f, snow, far ? 4 : 8);
        if (!far)
            rod(bottom, bottom + Y * .219f, .083f, graphite, 14, 8);
        for (int k = 1; k <= bays; k++) {
            V a = truss(j, k), b = truss((j + 1) % 3, k);
            int odd = k % 2;
            V c = truss((j + odd) % 3, k - 1);
            tube(odd ? a : b, c, far ? .042f : .028f, k == 2 || k == 5 ? orange : frost, far ? 3 : 6);
            if (!far) {
                tube(a, b, .033f, alloy, 6);
                if (k == 2 || k == 5) {
                    V p = truss(j, k - 1);
                    tube(mix(a, p, .18f), mix(a, p, .943f), .056f, orange);
                }
            }
        }
    }
    sleeve(at(1.801f), at(6.617f), .124f, .076f, graphite, 14, far ? 4 : 10);
    rod(at(6.391f), at(6.613f), .306f, orange, 14, far ? 6 : 12);
    rod(at(6.546f), at(9.55f), .125f, chalk, 14, far ? 6 : 10);
    for (int tier = 0; tier < 2; tier++) {
        V o = at(tier ? 9.174f : 6.957f);
        rod(o - Y * .256f, o + Y * .256f, .223f, graphite, 14, far ? 6 : 12);
        if (!far)
            tube(o - Y * .145f, o + Y * .145f, .235f, orange, 12);
        for (int j = 0; j < 4; j++) {
            float t = PI * .5f * j + .311f;
            V a = X * cosf(t) + Z * sinf(t), p = o + a * .252f, q = o + a * 2.549f;
            V outer = q - a * .154f, inner = mix(p, q, .67f);
            tube(o, q, far ? .067f : .049f, alloy, far ? 4 : 6);
            tube(outer - Y * .439f, outer + Y * .439f, far ? .069f : .052f, chalk, far ? 4 : 6);
            for (int s : signs) {
                V b = outer + Y * (.418f * s);
                tube(p, b, far ? .049f : .033f, chalk, far ? 3 : 6);
                if (!far)
                    tube(p, mix(p, b, .116f), .047f, brass, 6);
            }
            if (!far) {
                tube(inner - Y * .294f, inner + Y * .294f, .026f, alloy, 6);
                rod(o + a * .157f, p + a * .207f, .114f, ceramic, 14, 8);
                rod(outer - a * .092f, q, .083f, orange, 14, 6);
                tube(outer - Y * .339f, outer + Y * .339f, .056f, orange, 6);
            }
        }
    }
    sleeve(at(9.55f), at(10.613f), .084f, .041f, frost, 14, far ? 5 : 8);
    rod(at(10.592f), at(10.846f), .093f, orange, 14, far ? 5 : 8);
    if (!far) {
        tube(at(10.697f), at(10.759f), .096f, chalk);
        V p = at(2.783f) + Z * .191f;
        box(p, .24f, .375f, .127f, gold, 17);
        box(p - Z * .096f, .264f, .402f, .079f, graphite);
        for (int s : signs)
            box(p + Y * (s * .121f), .259f, .043f, .156f, alloy);
        for (int k : signs) {
            V b = p + X * (.084f * k);
            conduit(b, b + X * (.103f * k) - Y * .397f, at(1.79f) + X * (.139f * k) + Z * .164f, .022f,
                    harness);
        }
    }
}
// The dent pulls in a single panel near the lower lip, with the rest
// of the pressed parabola keeping its optical figure.
void ding(V a, V b, V c, V d, V axis, V tint) {
    auto point = [&](float u, float v, float depth) {
        return mix(mix(a, b, u), mix(d, c, u), v) + axis * depth;
    };
    // Uneven creases taper towards the leading edge of the impact.
    V edge[] = {a, mix(a, b, .5f), b, mix(b, c, .5f), c, mix(c, d, .5f), d, mix(d, a, .5f)};
    const float u[] = {.19f, .353f, .72f, .854f, .769f, .602f, .38f, .147f};
    const float v[] = {.362f, .311f, .377f, .514f, .612f, .664f, .583f, .488f};
    V outer[8], inner[8];
    for (int i = 0; i < 8; i++) {
        outer[i] = point(u[i], v[i], 0);
        inner[i] = point(.381f + u[i] * .346f, .329f + v[i] * .297f, .067f + .02f * sinf(i * 1.96f));
    }
    for (int i = 0; i < 8; i++) {
        int j = (i + 1) % 8;
        skin(edge[i], edge[j], outer[j], outer[i], tint);
        skin(outer[i], outer[j], inner[j], inner[i], i == 7 ? zinc : i == 4 ? alloy : frost);
    }
    skin(inner[0], inner[1], inner[2], inner[3], zinc);
    skin(inner[0], inner[3], inner[4], inner[7], dust);
    skin(inner[4], inner[5], inner[6], inner[7], alloy);
    // A scrape leads into the chipped enamel.
    for (int t : signs) {
        V d = axis * (t * .005f);
        skin(point(.08f, .249f, 0) + d, point(.459f, .356f, 0) + d, point(.414f, .38f, 0) + d,
             point(.071f, .257f, 0) + d, zinc);
    }
}
void reflector(bool far) {
    auto at = [](float y) { return mast + Y * y; };
    V axis = V{.396f, .547f, .753f}.unit(), u = Y.cross(axis).unit(), v = axis.cross(u);
    V hub = at(5.157f), vertex = hub + axis * .47f;
    float radius = 3.31f;
    int n = far ? 16 : 24;
    auto radial = [&](float t) { return u * cosf(t) + v * sinf(t); };
    auto point = [&](V dir, float r) { return vertex + (dir * r + axis * (.301f * r * r)) * radius; };
    // Elevation yoke, azimuth ring and reduction gear.
    sleeve(at(1.79f), at(3.772f), .399f, .241f, chalk, 14, far ? 8 : 12);
    rod(at(3.733f), at(4.007f), .357f, lapis, 14, far ? 8 : 16);
    rod(hub - u * .789f, hub + u * .789f, .286f, graphite, 14, far ? 8 : 16);
    for (int s : signs) {
        V rail = u * s, p = hub + rail * .643f;
        V a = at(3.916f) + rail * .167f, b = hub + rail * .618f;
        solid((a + b) * .5f, rail * .233f, b - a, Y.cross(rail) * .33f, alloy);
        rod(p - rail * .082f, p + rail * .213f, .324f, frost, 14, far ? 8 : 12);
        if (!far) {
            rod(p + rail * .201f, p + rail * .252f, .216f, lapis, 14, 12);
            rod(p + rail * .247f, p + rail * .283f, .104f, brass, 14, 8);
            V foot = at(3.555f) + rail * .161f;
            V end = point(-v, .487f) + rail * .332f + axis * .012f;
            tube(foot, end, .062f, zinc);
            tube(foot, mix(foot, end, .611f), .096f, orange, 10);
            tube(mix(foot, end, .524f), mix(foot, end, .611f), .102f, graphite);
        }
    }
    if (!far) {
        for (int j = 0; j < 4; j++)
            rod(at(3.489f + .108f * j), at(3.532f + .108f * j), .315f, graphite, 14, 12);
        conduit(at(3.897f) - Z * .36f, hub - Z * 1.09f, hub - u * .447f, .061f, harness);
        rod(at(2.051f), at(2.211f), .389f, lapis, 14, 12);
    }
    rod(hub - axis * .266f, vertex + axis * .051f, .491f, graphite, 14, far ? 8 : 16);
    const float steps[] = {.136f, .371f, .594f, .786f, .889f, 1};
    for (int j = 0; j < n; j++) {
        V a = radial(j * 2 * PI / n), b = radial((j + 1) * 2 * PI / n);
        V tint = j % 3 == 1 ? chalk : snow;
        for (int k = far ? 1 : 0; k < 5; k++) {
            float start = far && k == 1 ? steps[0] : steps[k], r = steps[k + 1];
            V p = point(a, start), q = point(a, r), t = point(b, r), s = point(b, start);
            if (!far && j == 17 && k == 4)
                ding(p, q, t, s, axis, tint);
            else
                skin(p, q, t, s, tint);
        }
        V p = point(a, 1), q = point(b, 1);
        skin(p, q, q - axis * .101f, p - axis * .101f, j == 17 ? orange : (j % 4 == 0 ? brass : lapis));
        if (!far) {
            V lift = axis * .009f;
            skin(p + lift, q + lift, point(b, .977f) + lift, point(a, .977f) + lift, j % 4 ? frost : brass);
            if (j % 2 == 0) {
                V foot = hub + axis * .029f, corner = point(a, .622f) - axis * .393f;
                V upper = point(a, .928f) - axis * .007f;
                V next = point(radial((j + 2) * 2 * PI / n), .622f) - axis * .393f;
                tube(foot, corner, .053f, alloy, 6);
                tube(corner, upper, .044f, alloy, 6);
                rod(upper - axis * .048f, upper + axis * .025f, .077f, zinc, 14, 8);
                tube(corner, next, .041f, zinc, 6);
                tube(corner, point(a, .593f), .033f, alloy, 6);
            }
        }
    }
    // Three legs carry the horn to the focus. The waveguide returns
    // along the lower of the two visible struts.
    V focus = vertex + axis * (radius / .301f * .25f);
    for (int j = 0; j < 3; j++) {
        V dir = radial((.5f + 2 * j / 3.f) * PI), p = point(dir, .822f), q = focus + dir * .203f;
        tube(p, q, .049f, graphite, far ? 4 : 8);
        if (!far) {
            tube(p, mix(p, q, .11f), .073f, brass, 8);
            tube(mix(p, q, .831f), q, .066f, chalk);
            if (j == 2)
                tube(p - axis * .049f, q - axis * .092f, .025f, harness, 6);
        }
    }
    rod(focus - axis * .365f, focus + axis * .336f, .235f, gold, 17, far ? 6 : 12);
    rod(focus - axis * .417f, focus - axis * .311f, .298f, rubber, 14, far ? 6 : 12);
    rod(focus + axis * .302f, focus + axis * .39f, .258f, ceramic, 14, far ? 6 : 12);
}
// Keel Basin. A train of successively smaller folded loops rides a
// lightweight spar. The insulator splits each loop at the feed.
void loopArray(bool far) {
    auto at = [](float y) { return mast + Y * y; };
    V along = V{-.8f, .265f, .551f}.unit(), side = Y.cross(along).unit(), up = along.cross(side);
    V hub = at(5.482f);
    V rail = hub + up * .324f;
    sleeve(at(1.801f), at(4.689f), .334f, .217f, ceramic, 14, far ? 6 : 12);
    rod(at(4.592f), at(4.938f), .396f, enamelBand[2], 14, far ? 6 : 12);
    rod(hub - side * .553f, hub + side * .553f, .305f, graphite, 14, far ? 8 : 12);
    for (int s : signs) {
        V a = at(4.764f) + side * (s * .21f), b = hub + side * (s * .394f);
        solid((a + b) * .5f, b - a, side * .156f, side.cross(Y) * .376f, alloy);
        tube(b, rail + along * (s * 1.61f), .064f, alloy, far ? 4 : 8);
        if (!far) {
            rod(b + side * (s * .14f), b + side * (s * .179f), .18f, brass, 14, 10);
            tube(b, rail - along * (s * 1.61f), .052f, alloy, 6);
        }
    }
    rod(rail - along * 3.962f, rail + along * 3.962f, .114f, chalk, 14, far ? 6 : 10);
    tube(hub, rail, .249f, zinc, far ? 6 : 10);
    if (!far) {
        for (int k = 0; k < 3; k++)
            rod(at(2.018f + k * .244f), at(2.197f + k * .244f), .336f - k * .008f,
                k == 1 ? chalk : enamelBand[2], 14, 12);
        V a = rail - along * 3.417f, b = rail + along * 3.417f;
        tube(a + side * .127f, b + side * .127f, .027f, harness, 6);
        rod(a - along * .564f, a, .193f, graphite, 14, 10);
        rod(a - along * .408f, a - along * .225f, .197f, brass, 14, 10);
        rod(b, b + along * .555f, .158f, orange, 14, 10);
        conduit(at(4.604f) - side * .333f, hub - side * .933f, rail + along * .849f, .041f, harness);
    }
    constexpr int n = 10;
    for (int i = 0; i < 7; i++) {
        V center = rail + along * ((i - 3) * 1.13f);
        float radius = 1.362f - i * .113f;
        V tint = i == 0 || i == 6 ? brass : snow;
        V depth = along * .044f;
        auto spoke = [&](int j) {
            float a = j * 2 * PI / n;
            return up * cosf(a) + side * sinf(a);
        };
        for (int j = 0; j < n; j++) {
            V p = spoke(j), q = spoke(j + 1);
            V a = center + p * radius, b = center + q * radius;
            V c = b - q * .071f, d = a - p * .071f;
            skin(a - depth, b - depth, b + depth, a + depth, tint);
            skin(a + depth, b + depth, c + depth, d + depth, tint);
            skin(a - depth, b - depth, c - depth, d - depth, tint);
            if (!far) {
                skin(d - depth, c - depth, c + depth, d + depth, i % 2 ? zinc : alloy);
            }
        }
        V p = center - up * (radius - .024f);
        tube(p, center + up * (radius - .024f), far ? .049f : .038f, alloy, far ? 4 : 6);
        tube(center - depth * 3, center + depth * 3, .149f, enamelBand[2], far ? 4 : 8);
        if (!far) {
            solid(p, side * .229f, up * .144f, along * .144f, i == 1 ? orange : graphite);
            tube(p, p + up * .143f, .061f, brass, 6);
            if (i == 1)
                tube(p + along * .049f, center + along * .049f, .019f, harness, 6);
        }
    }
}
void model(int i, bool far) {
    marker(i, far);
    pedestal(i, far);
    if (i == 0)
        turnstile(far);
    else if (i == 1)
        reflector(far);
    else
        loopArray(far);
}
void outpost(int i) {
    model(i, false);
}
void distant(int i) {
    model(i, true);
}
} // namespace field_models
