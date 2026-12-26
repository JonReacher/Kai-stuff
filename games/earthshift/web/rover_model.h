#pragma once
#include "models.h"

// PIP 02. +Z is forward. The deck origin is the point on the ground
// midway between the axles. Wheels have their own origin at the spindle.
namespace rover_model {
using namespace lunar_models;
using lunar_models::Profile;
const V screen = {0, 1.043f, .610f};
const V screenUp = {0, .8660254f, .5f}, screenNormal = {0, .5f, -.8660254f};
constexpr float screenWidth = .520f, screenHeight = .190f;
V gripCenter(int s) {
    return {.354f * s, 1.148f, .218f};
}
const V oxide = rgb(0xda6427), basalt = rgb(0x434f5b), titanium = rgb(0x9da5a3), webbing = rgb(0xd98029),
        canvas = rgb(0xb7b8ac), brake = rgb(0xff4429);

V radial(float t) {
    return Y * cosf(t) + Z * sinf(t);
}
void wheel(int side) {
    V out = X * side;
    // Woven metallic tyre. U across the tread, V around the wheel.
    const float x[] = {-.108f, -.15f, -.116f, 0, .116f, .15f, .108f};
    const float radius[] = {.238f, .319f, .368f, .377f, .368f, .319f, .238f};
    const int segments = 20;
    for (int i = 0; i < segments; i++) {
        float v = i / float(segments), w = (i + 1) / float(segments);
        V p = radial(v * 2 * PI), q = radial(w * 2 * PI);
        for (int j = 0; j < 6; j++) {
            V a = out * x[j], b = out * x[j + 1];
            V n = ((p + q).unit() * (x[j + 1] - x[j]) + out * (radius[j] - radius[j + 1])).unit();
            quad(a + p * radius[j], b + p * radius[j + 1], b + q * radius[j + 1], a + q * radius[j], n,
                 j == 0 || j == 5 ? basalt : alloy, 23, j / 6.f, v, (j + 1) / 6.f, w);
        }
    }
    // Light chevron cleats bite into the regolith. Each is a pair of
    // folded strips over the crown with the apex facing forward.
    for (int i = 0; i < 18; i++) {
        float t = i * 2 * PI / 18;
        for (int s : signs) {
            V end = X * (s * .122f);
            V p = radial(t) * .39f, q = radial(t - .142f) * .383f + end;
            for (int k : signs) {
                V a = radial(t + k * .047f) * .373f, b = radial(t - .142f + k * .05f) * .355f + end;
                skin(p, q, b, a, k < 0 ? graphite : titanium);
            }
            V tip = end + radial(t - .142f) * .343f;
            skin(q, radial(t - .092f) * .355f + end, tip, radial(t - .192f) * .355f + end, alloy);
        }
    }
    // Recessed hub motor and six forged spokes.
    rod(-out * .111f, out * .092f, .253f, rubber, 14, 16);
    sleeve(out * .103f, out * .136f, .257f, .221f, frost, 14, 20);
    sleeve(out * .136f, out * .088f, .221f, .209f, basalt, 14, 20);
    sleeve(-out * .104f, -out * .136f, .254f, .208f, alloy, 14, 16);
    sleeve(-out * .136f, -out * .148f, .208f, .104f, graphite, 14, 16);
    for (int i = 0; i < 6; i++) {
        float t = i * PI / 3;
        V p = radial(t), a = radial(t + PI * .5f);
        V b = out * .117f + p * .069f, c = out * .136f + p * .223f;
        skin(b - a * .04f, b + a * .04f, c + a * .024f, c - a * .024f, i == 0 ? hazard : snow);
        for (int k : signs) {
            V l = b + a * (k * .04f), r = c + a * (k * .024f);
            skin(l, r, r - out * .042f, l - out * .031f, alloy);
        }
    }
    rod(out * .083f, out * .13f, .107f, graphite, 14, 12);
    rod(out * .13f, out * .143f, .086f, ceramic, 14, 12);
    rod(out * .143f, out * .15f, .046f, lapis, 14, 6);
    rod(-out * .149f, -out * .129f, .107f, alloy, 14, 10);
}
// A return flange stiffens each folded dust guard. The inner surface
// clears a steered wheel at full compression, 100 mm above nominal.
void fender(V hub, V out) {
    hub = hub + Y * .046f;
    V inside = hub - out * .209f, outside = hub + out * .199f;
    for (int i = 0; i < 8; i++) {
        V p = radial((i - 4) * .257f), q = radial((i - 3) * .257f);
        V a = inside + p * .51f, b = inside + q * .51f, c = outside + q * .51f, d = outside + p * .51f;
        skin(a, b, c, d, (i == 1 || i == 6) ? ceramic : oxide);
        skin(a, b, b - q * .024f, a - p * .024f, graphite);
        skin(d, c, c - q * .029f, d - p * .029f, (i == 1 || i == 6) ? snow : scarlet);
        if (i == 0 || i == 7) {
            V lip = i ? q : p;
            skin(inside + lip * .51f, outside + lip * .51f, outside + lip * .475f, inside + lip * .475f,
                 graphite);
            tube(inside + lip * .504f, outside + lip * .504f, .013f, alloy, 6);
        }
    }
    for (int s : signs) {
        V mount = hub + radial(.394f * s) * .493f;
        tube(mount - out * .393f - Y * .125f, mount - out * .191f, .025f, alloy, 6);
        tube(mount - out * .224f, mount + out * .163f, .013f, graphite, 6);
    }
}
void suspension(int s, int axle) {
    V out = X * s;
    V center = Y * .39f + Z * (1.06f * axle), hub = center + out * .86f, pivot = center + out * .611f;
    tube(pivot - out * .053f, pivot + out * .175f, .088f, basalt, 10);
    for (int j = 0; j < 3; j++) {
        V rib = pivot + out * (.051f + j * .028f);
        tube(rib, rib + out * .012f, .094f, graphite, 8);
    }
    rod(pivot - Y * .124f, pivot + Y * .142f, .052f, alloy, 14, 8);
    // Paired A arms, steering link and inboard gas spring.
    for (int i : signs) {
        V end = pivot + Y * (i * .079f);
        V inner = center + out * .372f + Y * (i * .089f + .014f);
        for (int j : signs)
            tube(inner + Z * (j * .22f), end, i < 0 ? .031f : .026f, i < 0 ? ceramic : alloy, 6);
        tube(end - Z * .046f, end + Z * .046f, .031f, graphite, 6);
    }
    tube(pivot - Z * .046f, center + out * .341f - Z * .181f, .023f, alloy, 6);
    V a = pivot - Y * .052f + Z * .056f, b = center + out * .431f + Y * .382f;
    tube(a, b, .031f, titanium);
    sleeve(mix(a, b, .32f), mix(a, b, .87f), .057f, .059f, hazard, 14, 8);
    for (int i = 0; i < 3; i++) {
        float k = .324f + .186f * i;
        tube(mix(a, b, k), mix(a, b, k + .063f), .062f, graphite);
    }
    fender(hub, out);
}

void deckFrame() {
    for (int s : signs) {
        box({s * .378f, .388f, 0}, .112f, .106f, 2.764f, alloy);
        box({0, .407f, s * 1.064f}, .931f, .13f, .604f, graphite);
        box({0, .472f, s * 1.064f}, .853f, .096f, .772f, alloy);
        box({0, .497f, s * .564f}, 1.096f, .132f, .103f, graphite);
        for (int axle : signs)
            suspension(s, axle);
    }
    box({0, .508f, 0}, 1.052f, .067f, 1.362f, graphite);
    box({0, .551f, .116f}, .863f, .032f, 1.097f, basalt);
    for (int i = 0; i < 6; i++)
        box({0, .571f, .107f + i * .088f}, .797f, .011f, .031f, alloy);
    for (int s : signs) {
        V out = X * s;
        Rack side(out * .515f, Z * s);
        side.slab(0, .471f, -.047f, 1.03f, .23f, .216f, gold, 17);
        side.slab(0, .605f, -.045f, 1.181f, .061f, .233f, snow);
        side.slab(0, .356f, -.045f, 1.148f, .056f, .241f, graphite);
        side.face(0, .606f, .078f, 1.127f, .036f, hazard, 5);
        for (int j : signs) {
            side.slab(j * .393f, .469f, .065f, .062f, .231f, .047f, basalt);
            side.slab(j * .393f, .504f, .092f, .079f, .071f, .018f, frost);
            tube(side.pt(j * .378f, .373f, .027f), side.pt(j * .378f, .305f, .213f), .034f, alloy, 6);
        }
        // Low open steps either side of the single seat.
        side.slab(0, .31f, .149f, .893f, .064f, .162f, alloy);
        side.slab(0, .349f, .16f, .869f, .017f, .156f, graphite);
        side.face(0, .307f, .235f, .848f, .029f, hazard);
        side.slab(0, .459f, .077f, .646f, .147f, .044f, lapis);
        side.sign(0, .422f, .104f, "PIP    /    02", .112f, snow, 2, 9, .006f);
        // Pedal rests for the pressure boots.
        solid({s * .204f, .629f, .407f}, X * .15f, (Z + Y * .477f) * .191f, (Y - Z * .477f) * .053f, alloy);
    }
}
// The instrument panel is raked 30 degrees. The navigation overlay can
// draw at screen + screenNormal*.002, with X and screenUp as its basis.
V panel(float x, float y, float d) {
    return screen + X * x + screenUp * y + screenNormal * d;
}
void panelBlock(float x, float y, float d, float w, float h, float t, V color) {
    solid(panel(x, y, d), X * w, screenUp * h, screenNormal * t, color, 14);
}
void print(float x, float y, float d, const char *message, float size, V color, int font = 1) {
    letters(panel(x, y, d), X, screenUp, message, color, font, size, 0, .5f, 4);
}
void gauge(int s) {
    float x = s * .39f;
    V n = screenNormal;
    auto c = [&](float d) { return panel(x, .006f, d); };
    auto dir = [&](float a) { return X * sinf(a) + screenUp * cosf(a); };
    sleeve(c(-.038f), c(-.008f), .103f, .098f, alloy, 14, 20);
    sleeve(c(-.008f), c(-.0083f), .098f, .087f, frost, 14, 20);
    sleeve(c(-.0083f), c(-.014f), .087f, .08f, graphite, 14, 20);
    rod(c(-.022f), c(-.014f), .081f, rgb(0x0c1620), 3, 16);
    for (int i = 0; i <= 16; i++) {
        V d = dir(-2.24f + i * .28f);
        float l = i % 4 ? .009f : .017f;
        V tint = i < 3 || i > 13 ? rgb(0xff7948) : porcelain;
        plane(c(-.012f) + d * (.075f - l * .5f), d * l, n.cross(d) * (i % 4 ? .0027f : .004f), tint, 3);
    }
    print(x, .033f, -.011f, s < 0 ? "24" : "50", .016f, frost);
    print(x, -.045f, -.011f, s < 0 ? "BUS V" : "TEMP C", .018f, whiteLamp, 2);
    for (int j : signs)
        print(x + j * .046f, -.004f, -.011f, s < 0 ? (j < 0 ? "12" : "36") : (j < 0 ? "0" : "100"), .014f,
              frost);
    V d = dir(s < 0 ? .328f : -.639f);
    plane(c(-.008f) + d * .024f, d * .081f, n.cross(d) * .0048f, rgb(0xff9f48), 3);
    rod(c(-.01f), c(.003f), .012f, alloy, 14, 8);
}
void dashboard() {
    auto rim = [&](float d, float w, float h, float bevel) {
        return Profile(panel(0, 0, d), X, screenUp, w, h, bevel);
    };
    Profile rear = rim(-.207f, .938f, .287f, .042f);
    Profile shell = rim(-.104f, 1.062f, .352f, .067f);
    Profile lower = rim(-.068f, 1.062f, .352f, .067f);
    Profile front = rim(-.04f, 1.024f, .314f, .048f);
    lid(rear, snow);
    join(rear, shell, lapis);
    join(shell, lower, frost);
    join(lower, front, graphite);
    lid(front, rgb(0x19253a));
    auto edge = rim(-.039f, .595f, .244f, .032f), lip = rim(.01f, .564f, .223f, .021f);
    auto seal = rim(.01f, .54f, .21f, .01f), glass = rim(-.001f, .523f, .193f, .002f);
    join(edge, lip, basalt);
    join(lip, seal, alloy);
    join(seal, glass, rubber);
    plane(screen, X * screenWidth, screenUp * screenHeight, rgb(0x071921), 3);
    // Protective sun brow, station ID and a strip of ceramic function keys.
    panelBlock(0, .161f, -.025f, .866f, .019f, .088f, graphite);
    panelBlock(0, .158f, .017f, .876f, .012f, .012f, alloy);
    print(0, .122f, -.036f, "LRS   /   PIP 02", .025f, snow);
    for (int j = -3; j <= 3; j++) {
        float x = j * .076f;
        panelBlock(x, -.133f, -.033f, .059f, .031f, .027f, j == 3 ? oxide : basalt);
        plane(panel(x, -.131f, -.017f), X * .033f, screenUp * .005f, j < 0 ? mint : steel, 3);
    }
    for (int s : signs) {
        gauge(s);
        panelBlock(s * .39f, -.126f, -.031f, .142f, .034f, .026f, graphite);
        for (int j = -2; j <= 2; j++)
            plane(panel(s * .39f + j * .025f, -.126f, -.015f), X * .017f, screenUp * .012f,
                  j > 1 ? iron : (s < 0 ? mint : amberLamp), 3);
        for (int k : signs)
            rod(panel(s * .468f, k * .106f, -.043f), panel(s * .468f, k * .106f, -.03f), .009f, alloy, 14, 6);
        V foot = {.347f * s, .486f, .711f};
        tube(foot, panel(.347f * s, -.103f, -.152f), .053f, alloy);
        tube(foot + Z * .37f, panel(.342f * s, .024f, -.166f), .036f, basalt, 6);
    }
}
void handlebar() {
    // Barrels run along X, 190 mm usable length and 48 mm diameter.
    V root = {0, .55f, .539f}, hub = {0, .839f, .429f};
    rod(root, hub, .079f, graphite, 14, 10);
    rod(hub - X * .219f, hub + X * .219f, .037f, alloy, 14, 8);
    for (int s : signs) {
        V out = X * s, c = gripCenter(s), base = hub + out * .206f, bend = {.236f * s, 1.048f, .318f};
        V hand = c - out * .129f;
        tube(base, bend, .026f, alloy);
        tube(bend, hand, .026f, alloy);
        tube(hand, c, .024f, graphite);
        rod(c - out * .095f, c + out * .095f, .024f, rubber, 14, 10);
        for (int j = -3; j <= 3; j++)
            tube(c + out * (j * .024f - .003f), c + out * (j * .024f + .003f), .025f, basalt);
        rod(c + out * .092f, c + out * .11f, .029f, alloy, 14, 8);
        rod(c - out * .125f, c - out * .092f, .032f, hazard, 14, 8);
        V button = hand - Y * .009f;
        box(button, .058f, .079f, .078f, graphite);
        rod(button + Y * .037f, button + Y * .054f, .019f, s < 0 ? scarlet : hazard, 14, 8);
        plane(button - Z * .041f, X * .032f, Y * .008f, s < 0 ? amberLamp : mint, 3);
        // Bowden cables bend forward to clear both wrists.
        V p = button + Z * .033f;
        conduit(p, p + Z * .217f + out * .062f, base + Z * .012f, .007f, rubber);
    }
}
// A pipit taking flight, stencilled on the forward badge and sample case.
void pip(Rack r, float x, float y, float d, float scale) {
    auto p = [&](float u, float v) { return r.pt(x + u * scale, y + v * scale, d); };
    skin(p(-.96f, .05f), p(.07f, -.39f), p(.48f, -.31f), p(.66f, .01f), ceramic);
    skin(p(-.5f, .78f), p(-.21f, .03f), p(.38f, .03f), p(-.39f, .74f), snow);
    skin(p(.16f, .05f), p(.61f, -.1f), p(.669f, .16f), p(.4f, .242f), snow);
    skin(p(.652f, .175f), p(.641f, -.021f), p(.952f, .022f), p(.946f, .059f), hazard);
    d += .001f;
    skin(p(-.9f, .487f), p(-.061f, -.164f), p(.327f, -.027f), p(-.806f, .47f), hazard);
    d += .001f;
    r.face(x + .5f * scale, y + .113f * scale, d, .078f * scale, .078f * scale, lapis, 14);
}
void headlamp(Rack r, float x) {
    auto p = [&](float d) { return r.pt(x, .758f, d); };
    sleeve(p(-.021f), p(.025f), .123f, .111f, lapis, 14, 16);
    sleeve(p(.025f), p(.035f), .111f, .105f, snow, 14, 16);
    sleeve(p(.035f), p(.0349f), .105f, .092f, alloy, 14, 16);
    sleeve(p(.035f), p(.026f), .092f, .084f, rubber, 14, 16);
    rod(p(.018f), p(.027f), .084f, whiteLamp, 3, 16);
    for (int i = -4; i <= 4; i++) {
        float offset = .018f * i;
        r.face(x + offset, .758f, .029f, .0032f, 2.f * sqrtf(.0068f - offset * offset), nickel, 3);
    }
}
// The bumper rails double as lift points. Two triangular brackets transfer
// loads into the longitudinal members, clear of the steered wheels.
void bumper(int s) {
    V p = Z * (s * 1.563f) + Y * .51f;
    rod(p - X * .489f, p + X * .489f, .036f, alloy, 14, 8);
    for (int a : signs) {
        V mount = p + X * (a * .367f);
        tube(mount, mount - Z * (s * .207f) - Y * .127f, .029f, basalt, 6);
        tube(mount, mount - Z * (s * .203f) + Y * .067f, .025f, alloy, 6);
        tube(p + X * (a * .411f), p + X * (a * .475f), .039f, hazard);
        tube(p + X * (a * .268f), p + X * (a * .306f), .038f, graphite);
    }
}
void nose() {
    auto at = [](float z, float w, float h, float c) { return Profile({0, .746f, z}, X, Y, w, h, c); };
    auto back = at(.703f, .961f, .345f, .069f), aft = at(.764f, 1.024f, .355f, .066f);
    auto fore = at(1.424f, 1.024f, .331f, .062f), face = at(1.468f, .981f, .286f, .045f);
    lid(back, alloy);
    join(back, aft, frost);
    join(aft, fore, ceramic);
    join(fore, face, snow);
    lid(face, basalt);
    box({0, .551f, 1.06f}, .936f, .145f, .759f, gold, 17);
    box({0, .604f, 1.059f}, .979f, .031f, .777f, graphite);
    Rack r(Z * 1.468f, -X);
    bezel(r, 0, .757f, 0, .484f, .237f, .028f, .012f, .013f, alloy, lapis);
    pip(r, -.144f, .769f, .015f, .083f);
    r.sign(.077f, .726f, .016f, "PIP 02", .117f, snow, 2, 9, .002f);
    r.face(.074f, .693f, .016f, .252f, .012f, hazard);
    for (int s : signs) {
        float x = .366f * s;
        headlamp(r, x);
        r.slab(x, .601f, .007f, .151f, .047f, .036f, rubber);
        r.face(x, .601f, .026f, .136f, .031f, amberLamp, 3);
        V p = {.416f * s, .967f, .89f}, q = {.416f * s, .956f, 1.327f};
        tube(p, q, .018f, alloy, 6);
        for (int j : signs) {
            V foot = j < 0 ? p : q;
            tube(foot - Y * .071f, foot + Y * .009f, .018f, alloy, 6);
            box(foot - Y * .05f, .074f, .046f, .061f, lapis);
        }
        Rack side(X * (.512f * s) + Z * 1.097f, Z * s);
        side.face(0, .763f, .002f, .599f, .099f, lapis);
        side.sign(0, .739f, .004f, "LUNAR RELAY   /   09", .069f, snow);
        for (int j : signs)
            side.slab(j * .239f, .634f, .002f, .051f, .106f, .029f, graphite);
    }
    box({0, .922f, 1.13f}, .612f, .026f, .42f, lapis);
    for (int i = -3; i <= 3; i++)
        box({0, .94f, 1.13f + i * .05f}, .562f, .023f, .033f, frost);
    // Flight number and a sealed service cover on the instrument pack.
    panelBlock(0, 0, -.21f, .412f, .201f, .022f, graphite);
    letters(panel(0, .008f, -.223f), -X, screenUp, "L R S     09", snow, 2, .092f, 0, .5f, 9);
    for (int s : signs)
        for (int i = 0; i < 5; i++)
            panelBlock(.347f * s, i * .031f - .061f, -.212f, .146f, .014f, .013f, alloy);
    bumper(1);
}
// Foam bolsters inside stitched fabric covers. Give the front edge a
// broad radius with contrasting piping where the two panels meet.
void pad(V o, V a, V b, float w, float h, float thick, float cut, V c) {
    V n = a.cross(b);
    auto outline = [&](float t, float inset) {
        return Profile(o + n * (t * thick), a, b, w - 2 * inset, h - 2 * inset, cut - inset * .41f);
    };
    auto base = outline(-.5f, .009f), edge = outline(.22f, 0), seam = outline(.29f, 0),
         face = outline(.5f, .017f);
    lid(base, graphite);
    join(base, edge, basalt);
    join(edge, seam, ceramic);
    join(seam, face, c);
    lid(face, c);
}

void seat() {
    const V rise = V{0, 1, -.186f}.unit(), forward = X.cross(rise);
    V center = {0, 1.117f, -.543f};
    // Seat pan, two runners and adjustable neck rest.
    box({0, .653f, -.226f}, .646f, .043f, .53f, alloy);
    pad({0, .716f, -.213f}, X, -Z, .661f, .564f, .102f, .065f, canvas);
    pad(center, X, rise, .649f, .704f, .139f, .091f, canvas);
    pad(center + rise * .464f + forward * .033f, X, rise, .403f, .196f, .143f, .058f, graphite);
    for (int s : signs) {
        V out = X * s;
        box({s * .224f, .597f, -.215f}, .076f, .106f, .496f, basalt);
        auto pt = [&](float x, float y, float z) { return center + out * x + rise * y + forward * z; };
        tube(pt(.103f, .34f, .013f), pt(.103f, .42f, .016f), .019f, alloy, 6);
        tube(pt(.293f, -.446f, -.056f), pt(.284f, .27f, -.052f), .028f, alloy, 6);
        tube(pt(.291f, .103f, -.063f), pt(.501f, .136f, -.19f), .022f, basalt, 6);
        rod(pt(.301f, -.365f, 0), pt(.365f, -.365f, 0), .057f, alloy, 14, 10);
        // Quick-release shoulder straps loop back through the bucket.
        V p = pt(.169f, .344f, .078f), q = pt(.263f, -.332f, .076f);
        V a = out * .036f;
        skin(p - a, p + a, q + a, q - a, webbing, 0);
        V behind = pt(.169f, .361f, -.076f);
        skin(p - a, p + a, behind + a, behind - a, webbing, 0);
        skin(behind - a, behind + a, behind + a - rise * .19f, behind - a - rise * .19f, oxide, 0);
        V buckle = mix(p, q, .249f);
        V up = (p - q).unit(), width = (out + rise * .139f).unit();
        solid(buckle, width * .094f, up * .085f, forward * .023f, graphite);
        solid(buckle + forward * .014f, width * .077f, up * .048f, forward * .016f, alloy);
        V latch = {s * .304f, .824f, -.292f};
        tube(pt(.296f, -.387f, .021f), latch, .023f, rubber, 6);
        box(latch, .076f, .082f, .074f, graphite);
        box(latch + Y * .042f, .053f, .02f, .051f, scarlet);
        pad({.299f * s, .764f, -.189f}, X, -Z, .089f, .448f, .117f, .029f, basalt);
        for (int i = -2; i <= 2; i++)
            plane(pt(.069f, i * .097f, .071f), X * .127f, rise * .003f, alloy, 14);
    }
}

void rollHoop() {
    // Braced roll hoop doubled as a rack for the rescue beacon.
    V top = {0, 1.976f, -.807f};
    tube(top - X * .408f, top + X * .408f, .036f, ceramic);
    tube(top - X * .262f, top + X * .262f, .041f, graphite);
    for (int s : signs) {
        V out = X * s, p = top + out * .524f;
        V a = p - Y * 1.361f + Z * .103f, b = p - Y * .156f, c = top + out * .394f;
        tube(a, b + Y * .011f, .036f, snow);
        tube(b - (c - b) * .102f, c + (c - b) * .084f, .036f, ceramic);
        V d = mix(a, b, .784f);
        tube(d, {s * .469f, .704f, -1.341f}, .028f, alloy);
        for (int i = 0; i < 3; i++) {
            float t = .543f + i * .078f;
            tube(mix(a, b, t), mix(a, b, t + .064f), .039f, i == 1 ? snow : oxide, 8);
        }
        tube(mix(a, b, .743f), mix(a, b, .806f), .046f, basalt);
        box(a, .111f, .139f, .147f, graphite);
        box(c, .072f, .093f, .091f, alloy);
        box(b, .09f, .071f, .093f, basalt);
    }
    box(top + Y * .031f, .287f, .069f, .111f, alloy);
    box(top + Y * .084f, .26f, .045f, .093f, amberLamp, 3);
    box(top + Y * .109f, .273f, .014f, .104f, graphite);
}
// Shock-mounted sample case and two independent draw latches.
void specimenCase() {
    const float x = -.123f;
    auto at = [&](float y, float w, float h) { return Profile({x, y, -1.156f}, X, -Z, w, h, .038f); };
    auto a = at(.831f, .543f, .468f), b = at(.875f, .599f, .519f), c = at(1.101f, .599f, .519f);
    auto d = at(1.125f, .608f, .528f), e = at(1.181f, .608f, .528f), f = at(1.204f, .568f, .501f);
    lid(a, basalt);
    join(a, b, alloy);
    join(b, c, snow);
    join(c, d, rubber);
    join(d, e, lapis);
    join(e, f, frost);
    lid(f, ceramic);
    Rack r({x, 0, -1.416f}, X);
    r.face(0, 1.011f, .003f, .321f, .135f, lapis);
    pip(r, -.093f, 1.017f, .004f, .065f);
    r.sign(.057f, 1.014f, .006f, "LRS 09", .064f, snow);
    r.sign(.054f, .971f, .006f, "SAMPLES", .04f, snow, 1);
    for (int s : signs) {
        r.slab(s * .219f, 1.093f, .009f, .065f, .138f, .038f, graphite);
        r.slab(s * .219f, 1.056f, .034f, .055f, .058f, .014f, alloy);
        r.face(s * .219f, 1.121f, .032f, .044f, .018f, hazard);
        r.slab(s * .186f, 1.207f, -.252f, .036f, .022f, .425f, alloy);
        r.slab(s * .089f, 1.233f, -.249f, .025f, .063f, .031f, alloy);
    }
    r.slab(0, 1.257f, -.249f, .198f, .029f, .036f, basalt);
}
void telemetry() {
    // Mast-mounted parabolic feed has a damped, two-axis mount and an
    // isolated gold thermal blanket around its waveguide electronics.
    V base = {.311f, .851f, -1.182f}, gimbal = base + Y * .767f;
    box(base + Y * .125f, .226f, .254f, .429f, gold, 17);
    box(base + Y * .258f, .239f, .028f, .433f, alloy);
    for (int s : signs)
        box(base + Y * .124f + X * (s * .071f), .025f, .263f, .446f, graphite);
    rod(base + Y * .262f, base + Y * .338f, .107f, lapis, 14, 12);
    sleeve(base + Y * .338f, base + Y * .564f, .074f, .057f, ceramic);
    rod(base + Y * .544f, gimbal, .038f, alloy, 14, 8);
    rod(gimbal - X * .085f, gimbal + X * .085f, .074f, graphite, 14, 12);
    V dir = V{.304f, .706f, -.611f}.unit();
    V vertex = gimbal + dir * .089f;
    tube(gimbal, vertex, .052f, titanium);
    dish(vertex, dir, .303f, 12);
    conduit(gimbal + X * .068f, gimbal + X * .227f - Y * .317f, base + Y * .209f + X * .094f, .012f, rubber);

    // The crew can locate a parked rover from behind a rise using the
    // high-visibility marker on the whip antenna.
    V root = {-.512f, .838f, -.918f};
    V tip = root + V{-.102f, 1.929f, -.228f};
    auto at = [&](float k) { return mix(root, tip, k); };
    box(root, .149f, .142f, .133f, basalt);
    rod(root, at(.092f), .036f, frost, 14, 8);
    sleeve(at(.092f), at(.954f), .015f, .008f, snow, 14, 6);
    tube(at(.718f), at(.743f), .017f, lapis, 6);
    tube(at(.896f), at(.959f), .016f, oxide, 6);
    rod(at(.955f), tip, .024f, brake, 3, 8);
}
void aft() {
    Rack r(-Z * 1.474f, X);
    r.slab(0, .659f, -.392f, .991f, .316f, .765f, gold, 17);
    r.slab(0, .827f, -.387f, 1.054f, .066f, .772f, frost);
    r.slab(0, .682f, -.013f, 1.042f, .304f, .046f, graphite);
    bezel(r, 0, .692f, .012f, .651f, .214f, .027f, .013f, .014f, alloy, lapis);
    r.sign(0, .68f, .03f, "PIP 02", .143f, snow, 2, 9, .006f);
    r.sign(0, .621f, .03f, "LUNAR RELAY     09", .041f, frost, 1);
    for (int s : signs) {
        r.slab(s * .421f, .708f, .014f, .142f, .172f, .062f, basalt);
        r.face(s * .421f, .74f, .048f, .109f, .069f, brake, 3);
        r.face(s * .421f, .669f, .048f, .109f, .03f, amberLamp, 3);
        for (int k : signs)
            r.face(s * .421f + k * .024f, .74f, .051f, .005f, .073f, graphite, 14);
        for (int i = 0; i < 3; i++)
            r.slab(.496f * s, .654f, -.146f - i * .238f, .046f, .307f, .037f, basalt);
        // Raised rib on the rear rail supports the roll bar stay.
        r.slab(s * .486f, .873f, -.295f, .072f, .071f, .481f, alloy);
    }
    bumper(-1);
    specimenCase();
    telemetry();
}
void chassis() {
    deckFrame();
    dashboard();
    handlebar();
    nose();
    seat();
    rollHoop();
    aft();
}
} // namespace rover_model
