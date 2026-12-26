#pragma once
#include "models.h"

// LARK's pressure garment. All vertices and joint centers use the same
// standing model space, in metres. +Z is forward and +X is the left arm.
// To pose a part, rotate about its joint, then apply the parent's transform.
namespace crewSuit {
using namespace lunar_models;
using lunar_models::Profile;
enum Part {
    BODY,
    HELMET,
    R_UPPER,
    R_FORE,
    R_HAND,
    L_UPPER,
    L_FORE,
    L_HAND,
    R_THIGH,
    R_SHIN,
    R_BOOT,
    L_THIGH,
    L_SHIN,
    L_BOOT,
    PARTS
};
const int parent[PARTS] = {-1,     BODY, BODY,    R_UPPER, R_FORE, BODY,    L_UPPER,
                           L_FORE, BODY, R_THIGH, R_SHIN,  BODY,   L_THIGH, L_SHIN};
const V joint[PARTS] = {{0, .946f, 0},           {0, 1.508f, .014f},     {-.285f, 1.398f, 0},
                        {-.334f, 1.077f, .016f}, {-.356f, .814f, .063f}, {.285f, 1.398f, 0},
                        {.334f, 1.077f, .016f},  {.356f, .814f, .063f},  {-.122f, .946f, 0},
                        {-.133f, .513f, .022f},  {-.141f, .145f, 0},     {.122f, .946f, 0},
                        {.133f, .513f, .022f},   {.141f, .145f, 0}};
const V cloth = rgb(0xe9e6dc), twill = rgb(0xcdd3cf), shade = rgb(0x9ba3a7), weave = rgb(0x67757c),
        sole = rgb(0x39444b), thread = rgb(0xf3f3ec);
struct Trim {
    V band;
    const char *number, *service;
    bool waveLeft;
    Trim(bool engineer)
        : band(engineer ? rgb(0x176290) : rgb(0xd64a23)), number(engineer ? "09" : "07"),
          service(engineer ? "RELAY" : "LARK"), waveLeft(engineer) {}
};
void tri(Vertex a, Vertex b, Vertex c) {
    if (count + 3 > MAXV)
        fail("Suit vertex limit");
    verts[count++] = a;
    verts[count++] = b;
    verts[count++] = c;
}

// Inflated cross sections with staggered creases where the cloth gathers.
// A cut defines the color of the strip immediately below it.
struct Cut {
    float y, w, d, forward = 0, crease = 0;
    V tint = {};
};
template <int N>
void garment(V a, V b, const Cut (&cuts)[N], int n = 14, float fullness = .05f, float phase = 0) {
    V p[N][20];
    for (int i = 0; i < N; i++) {
        auto q = cuts[i];
        V mid = mix(a, b, clamp((q.y - a.y) / (b.y - a.y)));
        mid.y = q.y;
        mid.z += q.forward;
        for (int j = 0; j < n; j++) {
            float t = 2 * PI * j / n, c = cosf(t), s = sinf(t);
            float fold = q.crease * (sinf(2 * t + phase + i * .63f) + .42f * cosf(3 * t - i * .42f));
            p[i][j] = mid + V{c * (q.w * (1 + fullness * s * s) + fold), fold * .59f,
                              s * (q.d * (1 + fullness * c * c) + fold)};
        }
    }
    V normal[N][20];
    for (int i = 0; i < N; i++)
        for (int j = 0; j < n; j++) {
            V around = p[i][(j + 1) % n] - p[i][(j + n - 1) % n];
            V down = p[i < N - 1 ? i + 1 : i][j] - p[i ? i - 1 : 0][j];
            normal[i][j] = around.cross(down).unit();
        }
    for (int i = 1; i < N; i++)
        for (int j = 0; j < n; j++) {
            int k = (j + 1) % n;
            V tint = cuts[i - 1].tint;
            if (!tint.x)
                tint = cloth;
            curvedQuad(p[i - 1][j], p[i - 1][k], p[i][k], p[i][j], normal[i - 1][j], normal[i - 1][k],
                       normal[i][k], normal[i][j], tint, 15, j + 1, n);
        }
    for (int r : signs) {
        int i = r < 0 ? 0 : N - 1;
        V tint = cuts[i].tint;
        if (!tint.x)
            tint = cloth;
        for (int j = 2; j < n; j++)
            tri({p[i][0], -Y * r, tint, {0, 0, 15}}, {p[i][j - 1], -Y * r, tint, {1, 0, 15}},
                {p[i][j], -Y * r, tint, {0, 1, 15}});
    }
}
// A gold solar filter sits inside three replaceable retaining rings.
// UV covers the whole window, with V down. Normals follow the analytic
// bubble rather than the cylindrical hull, so a reflected horizon flows
// continuously across the two diagonals of every facet.
Vertex visor(float angle, float radial) {
    float c = cosf(angle), s = sinf(angle);
    float u = radial * c * (1 + .201f * s * s), v = radial * s * (1 + .241f * c * c);
    float depth = sqrtf(1 - .924f * u * u - .721f * v * v + .405f * u * u * v * v);
    V p = {.182f * u, 1.718f + .136f * v, .061f + .199f * depth};
    V n = {.199f * u * (.924f - .405f * v * v) / .182f, .199f * v * (.721f - .405f * u * u) / .136f, depth};
    return {p, n.unit(), rgb(0xb4772b), {.5f + .5f * u, .5f - .5f * v, 24}};
}
void bubble(const Trim &trim) {
    struct Rim {
        float w, h, y, z, bend;
        V color;
    };
    const Rim section[] = {
        {.009f, .009f, 1.73f, -.207f, 0, ceramic},  {.095f, .098f, 1.73f, -.19f, 0, ceramic},
        {.157f, .164f, 1.727f, -.146f, 0, ceramic}, {.197f, .198f, 1.725f, -.077f, 0, cloth},
        {.209f, .21f, 1.725f, -.03f, .08f, cloth},  {.211f, .215f, 1.724f, .011f, .21f, cloth},
        {.211f, .207f, 1.724f, .061f, .44f, cloth}, {.207f, .192f, 1.725f, .12f, .76f, snow},
        {.2f, .17f, 1.722f, .155f, 1, alloy},       {.198f, .162f, 1.72f, .166f, 1, graphite},
        {.194f, .157f, 1.72f, .174f, 1, frost},     {.19f, .15f, 1.719f, .179f, 1, snow},
        {.184f, .142f, 1.718f, .18f, 1, rubber},    {.182f, .136f, 1.718f, .166f, 1, rubber}};
    constexpr int n = 28, k = sizeof(section) / sizeof(section[0]);
    V p[k][n], normal[k][n];
    for (int j = 0; j < n; j++) {
        V l = visor(j * 2 * PI / n, 1).p;
        float u = l.x / .182f, v = (l.y - 1.718f) / .136f;
        for (int i = 0; i < k; i++) {
            auto r = section[i];
            p[i][j] = {u * r.w, r.y + v * r.h, r.z + r.bend * (l.z - .166f)};
        }
    }
    for (int i = 0; i < k; i++)
        for (int j = 0; j < n; j++) {
            int a = i == 0 ? 0 : i == 9 ? i : i - 1, b = i == k - 1 ? i : i + 1;
            V edge = p[i][(j + 1) % n] - p[i][(j + n - 1) % n], slope = p[b][j] - p[a][j];
            normal[i][j] = edge.cross(slope).unit();
        }
    constexpr float rows[] = {.15f, .3f, .46f, .627f, .764f, .873f, .953f, 1};
    for (int j = 0; j < n; j++) {
        int q = (j + 1) % n;
        for (int i = 0; i < k - 1; i++) {
            V color = section[i].color;
            if ((j == 6 || j == 7) && i < 7)
                color = trim.band;
            curvedQuad(p[i][j], p[i][q], p[i + 1][q], p[i + 1][j], normal[i][j], normal[i][q],
                       normal[i + 1][q], normal[i + 1][j], color, 14, j + 1, n);
        }
        float a = 2 * PI * j / n, b = 2 * PI * q / n;
        Vertex prev = visor(a, 0), next = prev;
        for (float r : rows) {
            Vertex x = visor(a, r), y = visor(b, r);
            tri(prev, x, y);
            if (r > rows[0])
                tri(prev, y, next);
            prev = x;
            next = y;
        }
    }
    plane({0, 1.73f, -.2069f}, X * .023f, Y * .023f, ceramic, 14);
}
void helmet(const Trim &trim) {
    bubble(trim);
    // Shield pivots, graphite catches and a flush pair of work lights.
    for (int s : signs) {
        Rack cheek(X * (.197f * s), Z * s);
        float x = .022f * s;
        cheek.dial(x, 1.723f, -.012f, .104f, .037f, graphite, 14, 14);
        cheek.dial(x, 1.723f, .022f, .088f, .016f, ceramic, 14, 14);
        cheek.dial(x, 1.723f, .038f, .055f, .009f, trim.band, 14, 12);
        cheek.dial(x, 1.723f, .046f, .025f, .008f, alloy, 14, 6);
        bezel(cheek, s * .067f, 1.616f, -.048f, .099f, .088f, .014f, .007f, .061f, alloy, twill);
        cheek.slab(s * .067f, 1.616f, .012f, .063f, .042f, .008f, alloy);
        cheek.slab(s * .071f, 1.616f, .018f, .046f, .023f, .012f, graphite);
        for (int j : signs)
            cheek.dial(x, 1.723f + j * .071f, .036f, .008f, .006f, alloy, 14, 6);
        V p = {.194f * s, 1.818f, .064f};
        Rack lamp(p, -X);
        lamp.slab(0, 0, -.027f, .064f, .082f, .102f, graphite);
        bezel(lamp, 0, 0, .019f, .071f, .082f, .011f, .004f, .014f, alloy, snow);
        lamp.dial(0, .007f, .032f, .026f, .008f, ink, 14, 10);
        lamp.dial(0, .007f, .04f, .019f, .004f, whiteLamp, 3, 10);
        lamp.face(0, -.025f, .035f, .027f, .009f, amberLamp, 3);
    }
    // Positive locking collar is round so the helmet can turn freely.
    V p = joint[HELMET];
    rod(p - Y * .029f, p + Y * .046f, .163f, graphite, 14, 20);
    tube(p + Y * .019f, p + Y * .038f, .17f, alloy, 20);
    tube(p + Y * .039f, p + Y * .051f, .172f, ceramic, 20);
}
// The embroidered fleet mark matches the two wings on the lander.
void insignia(Rack r, float y, float d, float scale, const Trim &trim) {
    auto p = [&](float x, float h) { return r.pt(x * scale, y + h * scale, d); };
    skin(p(-.44f, -.15f), p(-.038f, .123f), p(.427f, .197f), p(-.027f, .038f), lapis, 15);
    skin(p(-.23f, -.157f), p(-.014f, .01f), p(.247f, .092f), p(.006f, -.043f), trim.band, 15);
}

// Life support is carried close to the spine. The little waist manifold
// and its hoses travel with the chest, clear of the moving sleeves.
void pack(const Trim &trim) {
    Rack r({0, 0, -.169f}, X);
    r.slab(0, 1.274f, -.009f, .414f, .578f, .118f, graphite, 14);
    auto caseRim = [&](float d, float w, float h) { return Profile(r.pt(0, 1.277f, d), X, Y, w, h, .044f); };
    auto inner = caseRim(-.026f, .397f, .586f), top = caseRim(.013f, .432f, .642f),
         rim = caseRim(.188f, .432f, .642f), back = caseRim(.214f, .388f, .593f);
    lid(inner, weave);
    join(inner, top, alloy);
    join(top, rim, ceramic);
    join(rim, back, shade);
    lid(back, twill);
    r.slab(0, 1.443f, .223f, .352f, .204f, .038f, graphite);
    r.face(0, 1.443f, .244f, .331f, .186f, trim.band);
    r.sign(0, 1.374f, .247f, trim.number, .194f, snow, 2, 9, .012f);
    bezel(r, 0, 1.209f, .216f, .348f, .167f, .019f, .008f, .024f, alloy, graphite);
    for (int j = -2; j <= 2; j++)
        r.slab(0, 1.209f + .029f * j, .244f, .296f, .013f, .021f, shade);
    r.slab(0, 1.041f, .219f, .326f, .083f, .019f, ceramic);
    r.face(0, 1.041f, .232f, .217f, .043f, hazard, 5);
    for (int s : signs) {
        Rack side(X * (s * .214f) - Z * .28f, Z * s);
        side.slab(0, 1.43f, 0, .163f, .065f, .009f, trim.band);
        insignia(side, 1.513f, .006f, .143f, trim);
        side.slab(0, 1.243f, .006f, .124f, .22f, .017f, alloy);
        side.slab(0, 1.246f, .018f, .101f, .186f, .019f, gold, 17);
        for (int j : signs)
            side.slab(0, 1.249f + .066f * j, .031f, .124f, .019f, .012f, graphite);
        r.slab(.173f * s, 1.063f, .211f, .034f, .092f, .036f, graphite);
        r.slab(.128f * s, 1.577f, .117f, .029f, .092f, .053f, alloy);
    }
    r.slab(0, 1.619f, .117f, .28f, .027f, .046f, weave);
    V a = r.pt(-.184f, 1.567f, .138f);
    rod(a, a + Y * .095f, .022f, graphite, 14, 8);
    rod(a + Y * .077f, a + Y * .291f, .008f, alloy, 14, 6);
    rod(a + Y * .273f, a + Y * .303f, .011f, trim.band, 14, 6);
}
void hose(int s) {
    V out = X * s;
    Rack r({s * .101f, 1.122f, .137f}, -X);
    r.dial(0, 0, -.027f, .061f, .066f, graphite, 14, 12);
    r.dial(0, 0, .038f, .049f, .024f, alloy, 14, 10);
    r.dial(0, 0, .059f, .039f, .026f, s < 0 ? azure : scarlet, 14, 10);
    r.dial(0, 0, .081f, .031f, .027f, ceramic, 14, 8);
    // Fit a single continuous sweep to both cubic bends. The two
    // outside clips take strain off the pressure couplings.
    V p = r.pt(0, 0, .1f), q = {.229f * s, .997f, .088f}, end = {.21f * s, 1.115f, -.247f};
    auto cubic = [](V a, V b, V c, V d, float t) {
        V e = mix(b, c, t);
        return mix(mix(mix(a, b, t), e, t), mix(e, mix(c, d, t), t), t);
    };
    suit::Loop path[19];
    for (int j = 0; j < 19; j++) {
        float t = j / 9.f;
        V tangent = Y * .021f - Z * .148f;
        V v = j <= 9 ? cubic(p, p + Z * .086f, q - tangent, q, t)
                     : cubic(q, q + tangent, end + out * .062f, end, t - 1);
        path[j] = {v, .021f, .021f};
    }
    suit::loft(path, Y, weave, 8);
    for (int j = 1; j < 6; j++)
        tube(path[j].p, mix(path[j].p, path[j + 1].p, .283f), .0228f, sole, 8);
    tube(path[12].p, path[13].p, .024f, alloy, 8);
    tube(path[13].p, path[14].p, .024f, graphite, 8);
    rod(end - out * .03f, end + out * .046f, .044f, graphite, 14, 8);
    tube(end + out * .016f, end + out * .046f, .046f, alloy, 8);
}

void controlBox(const Trim &trim) {
    Rack r({0, 1.315f, .157f}, -X);
    bezel(r, 0, 0, -.032f, .338f, .237f, .043f, .015f, .083f, shade, graphite);
    bezel(r, 0, 0, .051f, .291f, .195f, .029f, .009f, .013f, alloy, ceramic);
    r.face(0, .052f, .067f, .237f, .053f, lapis);
    r.sign(-.035f, .034f, .07f, trim.service, .05f, snow, 2, 9, .003f);
    r.face(.084f, .052f, .069f, .07f, .054f, trim.band);
    r.sign(.084f, .034f, .071f, trim.number, .051f, snow);
    r.dial(-.074f, -.031f, .065f, .042f, .009f, graphite, 14, 14);
    r.dial(-.074f, -.031f, .074f, .032f, .005f, snow, 14, 14);
    for (int j = -3; j <= 3; j++) {
        float a = j * .69f;
        V d = r.a * sinf(a) + Y * cosf(a);
        plane(r.pt(-.074f, -.031f, .08f) + d * .026f, d * .007f, d.cross(r.b) * .002f,
              j == 3 ? scarlet : graphite, 14);
    }
    plane(r.pt(-.069f, -.022f, .082f), r.a * .012f + Y * .024f, r.a * .004f - Y * .002f, graphite, 14);
    r.slab(.044f, -.008f, .068f, .132f, .028f, .011f, graphite);
    for (int j = -2; j <= 2; j++)
        r.face(.044f + j * .023f, -.008f, .075f, .014f, .011f, j == 2 ? amberLamp : mint, 3);
    for (int j : signs)
        for (int k : signs)
            r.dial(j * .126f, k * .071f, .063f, .006f, .005f, weave, 14, 6);
    for (int j = -1; j <= 1; j++)
        r.dial(.044f + .047f * j, -.052f, .064f, .016f, .022f, j == 1 ? scarlet : alloy, 14, 8);
}

void torso(const Trim &trim) {
    garment(joint[HELMET], joint[BODY],
            {{1.515f, .169f, .157f},
             {1.492f, .214f, .169f, 0, .003f},
             {1.452f, .251f, .182f},
             {1.391f, .257f, .184f, .001f, .004f},
             {1.332f, .237f, .18f},
             {1.269f, .232f, .161f, .004f, .002f},
             {1.203f, .228f, .161f, .005f},
             {1.184f, .224f, .151f, .005f, .003f, twill},
             {1.168f, .209f, .145f, .004f, .002f},
             {1.129f, .207f, .151f, .003f},
             {1.067f, .204f, .155f, .002f, .006f},
             {1.049f, .211f, .153f, .003f, .004f, weave},
             {1.036f, .206f, .149f, .003f, 0, graphite},
             {.992f, .214f, .154f, .003f, 0, weave},
             {.983f, .211f, .152f},
             {.955f, .224f, .159f, -.007f, .004f},
             {.902f, .212f, .161f, -.012f, .005f, twill},
             {.869f, .157f, .131f, -.008f, .003f, twill},
             {.843f, .072f, .091f, -.011f}},
            18, .166f);
    V p = joint[HELMET];
    rod(p - Y * .039f, p - Y * .011f, .187f, weave, 14, 20);
    rod(p - Y * .018f, p + Y * .002f, .192f, alloy, 14, 20);
    tube(p - Y * .015f, p - Y * .004f, .193f, snow, 20);
    // Over-shoulder webbing, latch plates and the waist buckle.
    for (int s : signs) {
        V u = X * (.169f * s);
        V b = u + V{.016f * s, 1.356f, .16f};
        V points[] = {u + V{.016f * s, 1.441f, -.163f},
                      u + V{.02f * s, 1.494f, -.103f},
                      u + V{.02f * s, 1.497f, .056f},
                      u + V{.018f * s, 1.462f, .159f},
                      b,
                      u + V{-.006f * s, 1.178f, .148f}};
        for (int i = 1; i < 6; i++) {
            V a = points[i - 1], d = points[i];
            V lift = X.cross(d - a).unit() * -.0015f;
            V w = X * .024f;
            skin(a - w, a + w, d + w, d - w, weave, 15);
            w = X * .016f;
            skin(a - w + lift, a + w + lift, d + w + lift, d - w + lift, twill, 15);
        }
        bezel(Rack(b, -X), 0, 0, -.023f, .081f, .092f, .014f, .008f, .037f, weave, graphite);
        box(b + Z * .016f, .058f, .041f, .012f, alloy);
        box(b + Z * .024f, .029f, .022f, .007f, trim.band);
        hose(s);
    }
    box({0, 1.014f, .16f}, .119f, .068f, .042f, alloy);
    box({0, 1.014f, .183f}, .071f, .051f, .013f, graphite);
    box({0, 1.014f, .193f}, .052f, .032f, .011f, hazard);
    controlBox(trim);
    pack(trim);
}
void upperArm(int s, const Trim &trim) {
    V a = joint[s < 0 ? R_UPPER : L_UPPER], b = joint[s < 0 ? R_FORE : L_FORE];
    garment(a, b,
            {{1.514f, .036f, .044f},
             {1.497f, .076f, .089f},
             {1.464f, .098f, .111f, .004f, .003f},
             {1.423f, .11f, .119f, .002f, .004f},
             {1.367f, .111f, .118f, 0, .004f},
             {1.346f, .112f, .117f, 0, .002f, twill},
             {1.335f, .108f, .113f},
             {1.313f, .106f, .113f, 0, .002f, trim.band},
             {1.259f, .101f, .108f},
             {1.246f, .101f, .109f, 0, 0, trim.band},
             {1.233f, .099f, .106f},
             {1.205f, .104f, .102f, .001f, .004f},
             {1.19f, .092f, .091f, 0, -.005f, twill},
             {1.168f, .101f, .107f, .002f, .008f},
             {1.147f, .09f, .091f, 0, .002f, shade},
             {1.126f, .092f, .099f, 0, .005f, shade},
             {1.106f, .079f, .078f, 0, .002f, weave},
             {1.066f, .084f, .084f, -.004f, .001f, weave},
             {1.029f, .069f, .068f, 0, 0, weave},
             {.997f, .026f, .028f}},
            14, .047f, s * .571f);
    // Woven unit patch and the recessed arm bearing.
    Rack r({s * .398f, 1.405f, .001f}, Z * s);
    bezel(r, 0, 0, -.026f, .123f, .111f, .015f, .007f, .034f, shade, lapis, 15);
    r.face(0, .031f, .01f, .092f, .014f, trim.band, 15);
    r.sign(0, -.032f, .012f, trim.number, .073f, snow, 2);
    r.dial(0, -.331f, .002f, .045f, .011f, sole, 14, 10);
    r.dial(0, -.331f, .013f, .032f, .009f, twill, 14, 10);
}

void forearm(int s, const Trim &trim) {
    V a = joint[s < 0 ? R_FORE : L_FORE], b = joint[s < 0 ? R_HAND : L_HAND];
    garment(a, b,
            {{1.148f, .027f, .031f, 0, 0, weave},
             {1.126f, .061f, .066f, 0, 0, weave},
             {1.098f, .079f, .083f, 0, 0, weave},
             {1.063f, .084f, .089f, .003f, .003f, shade},
             {1.047f, .088f, .094f, 0, -.003f, twill},
             {1.035f, .079f, .079f},
             {1.022f, .091f, .089f, .001f, .004f},
             {1.006f, .084f, .084f, .003f, -.005f, twill},
             {.986f, .093f, .095f, .002f, .004f},
             {.957f, .088f, .092f, .002f, .003f},
             {.934f, .083f, .087f, -.002f, -.004f},
             {.906f, .08f, .081f, 0, .002f},
             {.884f, .076f, .075f, 0, .004f, twill},
             {.857f, .068f, .073f},
             {.843f, .061f, .062f}},
            14, .049f, -s * .421f);
    V axis = (a - b).unit();
    rod(b + axis * .046f, b + axis * .022f, .074f, alloy, 14, 14);
    rod(b + axis * .023f, b - axis * .006f, .072f, trim.band, 14, 14);
    rod(b - axis * .004f, b - axis * .017f, .067f, graphite, 14, 14);
    for (int j : signs)
        box(b + axis * .011f + X * (.069f * j), .019f, .03f, .034f, twill);
    if (s > 0) {
        // Check-list sleeve on the left forearm.
        Rack card({.429f, .959f, .034f}, Z);
        bezel(card, 0, 0, -.046f, .138f, .15f, .021f, .012f, .052f, shade, ceramic, 15);
        card.face(0, .042f, .008f, .097f, .023f, trim.band);
        for (int i = 0; i < 5; i++)
            card.face(-.004f, .014f - .014f * i, .008f, i == 2 ? .064f : .088f, .004f, graphite);
    }
}
void glove(int s, const Trim &trim) {
    // U runs across the knuckles toward the thumb. V points from the
    // back of the hand through the palm. W runs along the fingers.
    V wrist = joint[s < 0 ? R_HAND : L_HAND];
    V u = Z, v = -X * s;
    auto p = [&](float a, float b, float c) { return wrist + u * a + v * b - Y * c; };
    suit::loft({{p(0, 0, -.007f), .052f, .051f},
                {p(0, 0, .024f), .061f, .048f},
                {p(0, 0, .048f), .066f, .041f},
                {p(.001f, 0, .084f), .066f, .035f},
                {p(.002f, 0, .108f), .061f, .029f},
                {p(0, 0, .12f), .046f, .016f},
                {p(0, 0, .124f), .005f, .003f}},
               u, thread, 12);
    // Open palm for the greeting. The free hand hangs with a relaxed curl.
    bool open = (s > 0) == trim.waveLeft;
    for (int i = 0; i < 5; i++) {
        bool thumb = i == 4;
        float x = .0465f - .031f * i, spread = open ? 1.351f : 1.109f;
        float k = i == 0 ? .984f : i == 1 ? 1.054f : i == 2 ? .948f : .794f;
        float bent = open ? .092f + .048f * i : .519f + .085f * i;
        float start = i == 3 ? .091f : .101f;
        V a = p(x, 0, start), b = p(x * spread, .004f * bent, start + .046f * k);
        V c = p(x * (spread + .057f), .029f * bent, start + .074f * k - .006f * bent);
        V d = p(x * (spread + .098f), .072f * bent, start + .102f * k - .047f * bent);
        float r = i == 3 ? .014f : .0162f;
        if (thumb) {
            a = p(.031f, .014f, .039f);
            b = p(.067f, .031f, .074f);
            c = p(.088f, .044f, .099f);
            d = open ? p(.11f, .047f, .119f) : p(.069f, .063f, .134f);
            r = .0195f;
        }
        V axis = (d - c).unit(), guide = thumb ? -Y : u;
        suit::loft({{a - (b - a) * .46f, r * .76f, r * .82f},
                    {a, r, r * .98f},
                    {mix(a, b, .75f), r, r},
                    {b, r * .875f, r * .878f},
                    {mix(b, c, .44f), r * .965f, r * .948f},
                    {c, r * .817f, r * .863f}},
                   guide, thread, 7);
        suit::loft({{c - axis * .004f, r * .844f, r * .863f},
                    {c + axis * .004f, r * .922f, r * .943f},
                    {d, r * .874f, r * .823f},
                    {d + axis * r * .639f, r * .526f, r * .472f},
                    {d + axis * r * .824f, .001f, .001f}},
                   guide, weave, 7);
    }
    suit::loft({{p(0, .039f, .031f), .027f, .004f},
                {p(-.007f, .036f, .047f), .046f, .01f},
                {p(-.009f, .031f, .081f), .046f, .011f},
                {p(0, .028f, .102f), .046f, .008f},
                {p(0, .022f, .11f), .031f, .005f}},
               u, shade, 8);
    Rack patch(p(0, -.041f, .063f), u * s);
    bezel(patch, 0, 0, -.012f, .092f, .057f, .008f, .004f, .019f, shade, twill, 15);
    patch.face(0, 0, .009f, .071f, .016f, trim.band, 15);
}
void thigh(int s, const Trim &trim) {
    V a = joint[s < 0 ? R_THIGH : L_THIGH], b = joint[s < 0 ? R_SHIN : L_SHIN];
    garment(a, b, {{1.037f, .046f, .066f, 0, 0, weave},       {1.015f, .077f, .108f, 0, 0, twill},
                   {.986f, .104f, .134f, -.003f, .003f},      {.948f, .115f, .146f, -.006f, .004f},
                   {.91f, .117f, .145f, -.007f, .007f},       {.883f, .114f, .134f, -.005f, .005f, twill},
                   {.865f, .121f, .137f, -.002f, .002f},      {.84f, .117f, .134f, .003f, .003f},
                   {.801f, .115f, .13f, .004f, .003f},        {.779f, .115f, .129f, .005f, .001f},
                   {.735f, .113f, .125f, .007f, .005f},       {.689f, .106f, .118f, .009f, -.003f},
                   {.654f, .114f, .116f, .008f, .007f},       {.629f, .102f, .109f, .003f, .006f, twill},
                   {.608f, .108f, .116f, .001f, .004f},       {.59f, .095f, .096f, .001f, -.003f, shade},
                   {.566f, .104f, .11f, .001f, .006f, twill}, {.549f, .095f, .095f, 0, 0, weave},
                   {.515f, .096f, .106f, 0, 0, weave},        {.471f, .082f, .093f, 0, 0, weave},
                   {.436f, .043f, .052f, 0, 0, weave}},
            14, .07f, .64f * s);
    // Bellows pocket angles towards the outside of the thigh.
    V normal = V{s * .376f, 0, .926f}.unit();
    Rack r({.13f * s, .744f, .019f}, normal.cross(Y));
    r.slab(0, 0, .117f, .181f, .202f, .061f, twill, 15);
    bezel(r, 0, -.019f, .145f, .18f, .156f, .024f, .011f, .012f, shade, cloth, 15);
    bezel(r, 0, .058f, .147f, .191f, .089f, .018f, .008f, .018f, shade, thread, 15);
    r.slab(0, .019f, .172f, .041f, .053f, .017f, weave);
    r.face(0, .011f, .182f, .031f, .021f, trim.band, 15);
    for (int k : signs)
        r.face(k * .071f, -.043f, .159f, .004f, .073f, twill, 15);
    if (s < 0) {
        r.face(0, -.052f, .16f, .094f, .049f, lapis, 15);
        r.sign(0, -.066f, .163f, trim.number, .042f, snow);
    } else
        insignia(r, -.048f, .16f, .132f, trim);
}
void shin(int s, const Trim &trim) {
    V a = joint[s < 0 ? R_SHIN : L_SHIN], b = joint[s < 0 ? R_BOOT : L_BOOT];
    garment(a, b,
            {{.6f, .039f, .054f, 0, 0, weave},
             {.566f, .083f, .093f, 0, 0, weave},
             {.519f, .103f, .108f, .004f, 0, sole},
             {.482f, .103f, .107f, 0, 0, weave},
             {.457f, .092f, .095f, 0, 0, shade},
             {.439f, .104f, .114f, -.005f, .004f},
             {.414f, .101f, .113f, -.006f, .005f, twill},
             {.396f, .096f, .103f, -.007f, .004f},
             {.38f, .1f, .112f, -.013f, .004f},
             {.362f, .099f, .116f, -.013f, 0, trim.band},
             {.314f, .097f, .11f, -.014f},
             {.293f, .096f, .108f, -.012f, .002f},
             {.263f, .099f, .109f, -.008f, .007f},
             {.238f, .093f, .099f, -.003f, .004f, twill},
             {.222f, .099f, .109f, -.002f, -.005f},
             {.203f, .089f, .095f, -.002f, .003f, shade},
             {.184f, .09f, .097f, 0, .002f, weave},
             {.143f, .085f, .092f, 0, 0, weave},
             {.106f, .069f, .071f, 0, 0, weave}},
            14, .043f, .831f * s);
    // The kneepad stays with the lower leg as the knee flexes.
    Rack r(a, -X);
    bezel(r, 0, -.018f, .053f, .196f, .206f, .047f, .018f, .056f, shade, weave);
    bezel(r, 0, -.014f, .106f, .16f, .163f, .034f, .021f, .027f, alloy, twill);
    for (int j = -1; j <= 1; j++)
        r.slab(0, .028f * j - .017f, .135f, .113f - .012f * abs(j), .014f, .012f, shade, 14);
    Rack pivot(a + X * (s * .089f), Z * s);
    pivot.dial(0, 0, -.006f, .067f, .026f, sole, 14, 12);
    pivot.dial(0, 0, .02f, .053f, .011f, alloy, 14, 10);
    pivot.dial(0, 0, .031f, .031f, .013f, twill, 14, 8);
    pivot.slab(0, -.181f, .006f, .042f, .071f, .014f, shade);
    pivot.face(0, -.181f, .015f, .023f, .044f, ceramic, 14);
}
void boot(int s, const Trim &trim) {
    V p = joint[s < 0 ? R_BOOT : L_BOOT];
    garment(p, p - Y,
            {{.216f, .071f, .078f, 0, 0, twill},
             {.201f, .094f, .099f, 0, .002f, shade},
             {.187f, .098f, .105f, 0, .001f, cloth},
             {.157f, .099f, .107f, .006f, .004f},
             {.144f, .093f, .107f, .007f, -.003f, twill},
             {.123f, .099f, .122f, .016f, .004f},
             {.107f, .103f, .166f, .049f, .003f},
             {.09f, .108f, .18f, .058f, .002f, twill},
             {.066f, .11f, .184f, .057f, 0, shade},
             {.059f, .112f, .188f, .058f, 0, sole},
             {.046f, .112f, .188f, .058f, 0, weave},
             {.034f, .11f, .189f, .058f, 0, sole},
             {.013f, .103f, .185f, .058f, 0, sole}},
            16, .251f, .424f * s);
    float x = p.x;
    for (int j = -3; j <= 3; j++)
        box({x, .009f, .057f + .049f * j}, abs(j) == 3 ? .153f : .189f, .018f, .034f, graphite, 14);
    // Three padded straps follow the curve of the overshoe.
    for (int j = 0; j < 3; j++) {
        V o = {x, .15f - .016f * j, .109f + .043f * j};
        V w = X * (.088f - .009f * j);
        suit::loft({{o - w - Y * .059f, .012f, .005f},
                    {o - w * .83f - Y * .016f, .012f, .007f},
                    {o - w * .52f - Y * .004f, .012f, .007f},
                    {o, .012f, .007f},
                    {o + w * .52f - Y * .004f, .012f, .007f},
                    {o + w * .83f - Y * .016f, .012f, .007f},
                    {o + w - Y * .059f, .012f, .005f}},
                   Z, shade, 5);
    }
    Rack side({x + .097f * s, .156f, 0}, Z * s);
    side.slab(0, 0, 0, .097f, .063f, .026f, weave);
    side.slab(0, 0, .017f, .064f, .041f, .014f, alloy);
    side.face(0, 0, .025f, .039f, .017f, trim.band);
}
void make(int part, bool engineer = false) {
    Trim trim(engineer);
    int arm = part < L_UPPER ? -1 : 1, leg = part < L_THIGH ? -1 : 1;
    switch (part) {
    case BODY:
        torso(trim);
        break;
    case HELMET:
        helmet(trim);
        break;
    case R_UPPER:
    case L_UPPER:
        upperArm(arm, trim);
        break;
    case R_FORE:
    case L_FORE:
        forearm(arm, trim);
        break;
    case R_HAND:
    case L_HAND:
        glove(arm, trim);
        break;
    case R_THIGH:
    case L_THIGH:
        thigh(leg, trim);
        break;
    case R_SHIN:
    case L_SHIN:
        shin(leg, trim);
        break;
    case R_BOOT:
    case L_BOOT:
        boot(leg, trim);
        break;
    }
}
} // namespace crewSuit
