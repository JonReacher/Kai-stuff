#pragma once
#include "field_models.h"
namespace eva {
Batch towers[3], smallTowers[3];
struct VisibleStation {
    Batch *model;
    int id;
} visibleStation[3];
int stationCount;
void deckHardware(int i) {
    Rack r(faceCenter(i), faceSide(i));
    V cream = rgb(0xe3d7c2), orange = rgb(0xd86128), grey = rgb(0x435263);
    V root = sites[i];
    rod(root - Y * .125f, root + Y * .085f, .65f, steel, 14, 16);
    rod(root + Y * .07f, root + Y * .765f, .45f, grey, 14, 16);
    rod(root + Y * .26f, root + Y * .715f, .46f, cream, 14, 16);
    rod(root + Y * .505f, root + Y * .655f, .47f, orange, 14, 16);
    r.slab(0, -.058f, -.468f, 1.212f, 1.35f, .62f, grey, 14);
    r.slab(0, -.10f, -.286f, 1.29f, 1.29f, .4f, cream);
    r.panel(0, -.037f, -.117f, 1.305f, 1.172f, grey);
    r.panel(0, .025f, -.092f, 1.041f, .814f, steel);
    r.face(0, .033f, -.023f, .976f, .741f, navy, 3);
    r.face(0, .039f, -.019f, .94f, .69f, rgb(0x071c1c), 3);
    r.slab(0, .64, -.318, 1.395, .045, .883, cream, 14);
    r.face(0, .647, .125, 1.359, .023, orange);
    r.slab(0, .485, -.043, 1.123, .089, .028, ink);
    r.sign(-.167, .462, -.023, "M A R E   /   9 4", .044, cream, 1);
    r.sign(.429, .461, -.023, routeTag(i), .052, white, 2);
    r.slab(0, -.487, -.042, .517, .097, .017, ink);
    r.sign(0, -.514, -.031, "PLAYBACK", .059, cream, 2, 9, .011f);
    for (int side : signs) {
        r.slab(.646 * side, -.02, -.041, .028, 1.282, .072, orange);
        r.dial(side * .441, -.471, -.056, .113, .047, black, 14, 24);
        r.dial(side * .441, -.471, -.009, .079, .125, rgb(0x3d3430), 14, 24);
        for (int j = -5; j <= 5; j++) {
            float a = j * .36f;
            V d = r.a * sinf(a) + Y * cosf(a);
            plane(r.pt(.441f * side, -.471f, -.002f) + d * .096f, d * .017, r.b.cross(d) * .009, cream, 3);
        }
        r.sign(side * .441, -.309f, -.016f, side < 0 ? (i == 2 ? "AZ" : "X") : (i == 2 ? "R" : "Y"), .04,
               cream, 1);
        for (int j = -5; j <= 5; j++)
            r.slab(.567f * side, .1 + j * .037, -.042, .074, .017, .027, black);
        r.dial(.563 * side, -.244, -.051, .041, .034, ink, 0, 12);
        r.dial(.563 * side, -.244, -.017, .028, .008, ice, 3, 12);
        for (int j : signs)
            r.dial(.621f * side, j * .515, -.029, .018, .016, white, 14, 8);
        V a = r.pt(.648f * side, .335f, -.32), b = r.pt(.648f * side, -.212f, -.32);
        V v = r.a * (.116f * side);
        rod(a, a + v, .024, orange, 14, 8);
        rod(b, b + v, .024, orange, 14, 8);
        rod(a + v, b + v, .031, cream, 14, 12);
    }
    // A stamped route number is readable from the reverse approach.
    Rack back(root + Y * 1.316f - r.b * .347f, -r.a);
    back.face(0, 0, 0, 1.11f, 1.06f, cream);
    back.sign(0, -.12, .008, routeTag(i), .48, ink, 2);
    back.sign(0, -.343, .009, "RECEIVER", .105, ink, 1);
    back.face(0, .421, .005, 1.11f, .094f, orange);
}
void makeStations() {
    for (int i = 0; i < 3; i++) {
        field_models::outpost(i);
        for (int j = 0; j < count; ++j)
            verts[j].p = verts[j].p + sites[i];
        deckHardware(i);
        upload(towers[i]);
        field_models::distant(i);
        for (int j = 0; j < count; ++j)
            verts[j].p = verts[j].p + sites[i];
        box(sites[i] + Y * 1.043f, 1.25f, 1.885f, 1.16f, enamel);
        upload(smallTowers[i]);
    }
}
void selectStations() {
    stationCount = 0;
    for (int i = 0; i < 3; i++) {
        V p = sites[i];
        if (!visibility::view.visible({p - V{8, 1, 8}, p + V{11, 13, 8}}))
            continue;
        Batch *model = (eye - p).len() < (quality ? 74 : 51) ? &towers[i] : &smallTowers[i];
        visibleStation[stationCount++] = {model, i};
    }
}
void drawStations(bool labels) {
    for (int i = 0; i < stationCount; i++) {
        Batch &b = *visibleStation[i].model;
        draw(b, !labels, labels ? b.solid : 0);
    }
}
void recoveryPanel(int i) {
    if ((sites[i] - eye).len() > 16.f)
        return;
    V lateral = faceSide(i);
    Rack r(faceCenter(i), lateral);
    bool complete = contacts & (1 << i);
    auto &unit = receivers[i];
    float received = 1 - clamp(unit.error(i) * .732f);
    V main = complete ? mint : ice, faint = main * .217f, mark = complete ? mint : amber;
    auto rect = [&](float x, float y, float w, float h, V c, float depth = .006f) {
        r.face(x, y, depth, w, h, c, 3);
    };
    auto line = [&](V a, V b, float w, V c, float depth = .007f) {
        V p = r.pt(a.x, a.y, depth), q = r.pt(b.x, b.y, depth);
        plane((p + q) * .5f, q - p, r.b.cross(q - p).unit() * w, c, 3);
    };
    auto circle = [&](V o, float radius, V c, float thickness) {
        V prev = o + Y * radius;
        for (int j = 1; j <= 24; ++j) {
            float a = j * PI / 12;
            V curr = o + (X * sinf(a) + Y * cosf(a)) * radius;
            line(prev, curr, thickness, c, .012f);
            prev = curr;
        }
    };
    const char *names[] = {"BRIGHT RIM", "SPLIT PEAK", "KEEL BASIN"};
    r.sign(-.157, .282, .009, names[i], .057, main, 2, 4, .003f);
    r.sign(.287, .286, .009, complete ? "ONLINE" : active == i ? "TUNING" : "READY", .038, mark, 1, 4);
    rect(0, .252, .855, .003, main);
    rect(.114, -.007, .003, .45, main * .467f);
    // Phosphor grid etched into the face of the analogue scope.
    V center = {-.145f, .006f, 0};
    for (int j = -4; j <= 4; j++) {
        float d = .054f * j;
        rect(center.x, center.y + d, .435, .002, faint, .002);
        rect(center.x + d, center.y, .002, .435, faint, .002);
    }
    V target = center + unit.target(i) * .176f;
    V dot = center + unit.mark(i) * .176f;
    if (i == 2) {
        circle(center, unit.b * .176f, faint * 1.61f, .0031f);
        line(center, dot, .004, mark * .53f);
    } else {
        V a = i == 0 ? X : X + Y, b = i == 0 ? Y : Y - X;
        line(center - a * .199f, center + a * .199f, .0035f, main * .52f);
        line(center - b * .199f, center + b * .199f, .0035f, main * .52f);
    }
    for (int s : signs) {
        line(target + X * (s * .052f), target + X * (s * .027f), .005, main, .009);
        line(target + Y * (s * .052f), target + Y * (s * .027f), .005, main, .009);
    }
    circle(target, .022f, main, .004f);
    if (complete)
        dot = target;
    rect(dot.x, dot.y, .028, .012, mark, .014);
    rect(dot.x, dot.y, .012, .028, mark, .014);
    r.sign(.29, .162, .012, "SIGNAL", .038, main, 1, 4);
    for (int j = 0; j < 12; j++)
        rect(.177f + j * .0205f, .112, .014, .048, j < received * 12 ? (j > 9 ? mint : main) : faint);
    float phase = clockS * 4.4f;
    for (int j = 0; j < 42; j++) {
        float wave = sinf(phase + j * .246f) * cosf(.57f * phase - j * .654f);
        rect(.153 + j * .0065f, -.006, .005, .006 + .096 * sq(wave) * (.26 + .74 * received), main);
    }
    r.sign(.289, -.124, .012, complete ? "TAPE" : "LOCK", .04, mark, 1, 4);
    if (complete)
        r.sign(.288, -.192, .012, "PLAY", .054, mint, 2, 4, .005);
    else {
        rect(.288, -.171, .234, .025, faint);
        if (active == i && alignment > 0)
            rect(.171 + .117f * alignment, -.171, .234f * alignment, .025, mint, .011);
    }
    for (int side : signs) {
        float angle = side < 0 ? (i == 2 ? unit.a : unit.a * 1.86f) : unit.b * 1.86f;
        V v = Y * cosf(angle) + r.a * sinf(angle), axis = r.b.cross(v);
        V c = r.pt(side * .441f, -.471f, .126f);
        rod(c - r.b * .026f, c + r.b * .015f, .076f, steel, 14, 20);
        plane(c + r.b * .016f + v * .039f, v * .049f, axis * .016f, amber, 3);
        for (int j = 0; j < 12; j++) {
            V d = v * cosf(j * PI / 6) + axis * sinf(j * PI / 6);
            rod(c - r.b * .099f + d * .079, c + d * .079, .008f, iron, 0, 5);
        }
    }
}
void screens() {
    for (int j = 0; j < stationCount; j++)
        recoveryPanel(visibleStation[j].id);
}
void tuningHands() {
    Rack r(faceCenter(active), faceSide(active));
    for (int side : signs) {
        float angle = .24f * (side < 0 ? receivers[active].a : receivers[active].b);
        V across = r.a * cosf(angle) - Y * sinf(angle);
        V along = Y * cosf(angle) + r.a * sinf(angle);
        V center = r.pt(side * .441f, -.476f, .092f);
        auto grip = suit::handlePose(center, r.b, across * side, along, .076f, 1.12f, .72f);
        suit::draw(suit::blend(suit::relaxed(side), grip, smooth(ease)), side);
    }
}
} // namespace eva
