#pragma once
#include "crew_suit.h"

// LARK's first passenger. A small analytical rig keeps both feet on known
// ladder rungs without a physics solver. The same articulated suit can pose
// for the two-person field photograph. All positions below are pad-relative.
namespace eva::arrival {
using namespace crewSuit;
Batch flightGear[PARTS], relayGear[PARTS], hatch;
bool portrait;
float saluted = -10.f;
float turn;
constexpr float firstStep = 37.35f, lastStep = 50.52f;

Axes combine(Axes a, Axes b) {
    return {a.transform(b.x), a.transform(b.y), a.transform(b.z)};
}
Axes pitch(float a) {
    float c = cosf(a), s = sinf(a);
    return {X, {0, c, s}, {0, -s, c}};
}
Axes roll(float a) {
    float c = cosf(a), s = sinf(a);
    return {{c, s, 0}, {-s, c, 0}, Z};
}
Axes orient(Axes basis, V bind, V target) {
    V axis = basis.transform(bind.unit()), to = target.unit();
    float cosine = axis.dot(to);
    if (cosine < -.9999f) {
        V pick = fabsf(axis.y) < .81f ? Y : X;
        V n = axis.cross(pick).unit();
        auto flip = [&](V v) { return n * (2.f * n.dot(v)) - v; };
        return {flip(basis.x), flip(basis.y), flip(basis.z)};
    }
    V k = axis.cross(to);
    auto shift = [&](V v) {
        V d = k.cross(v);
        return v + d + k.cross(d) * (1.f / (1.f + cosine));
    };
    return {shift(basis.x), shift(basis.y), shift(basis.z)};
}
Axes interpolate(Axes a, Axes b, float t) {
    V u = mix(a.y, b.y, t).unit(), w = mix(a.z, b.z, t).unit();
    V x = u.cross(w).unit();
    return {x, u, x.cross(u)};
}
struct Placement {
    V base;
    Axes orientation;
    V point(V v) const { return base + orientation.transform(v); }
};
struct Person {
    Placement pieces[PARTS];
    void place(int piece, V pivot, Axes orientation) {
        pieces[piece] = {pivot - orientation.transform(joint[piece]), orientation};
    }
    V pivot(int piece) const { return pieces[parent[piece]].point(joint[piece]); }
    // Two rigid segments, with a pole hint for the bend plane. Return
    // the reachable end of the chain, including at full extension.
    V limb(int part, V goal, V bend, Axes axes) {
        V hip = pivot(part);
        V upper = joint[part + 1] - joint[part], lower = joint[part + 2] - joint[part + 1];
        float a = upper.len(), b = lower.len();
        V d = goal - hip;
        float r = clamp(d.len(), fabsf(a - b) + .001f, a + b - .001f);
        V along = d.unit(), cross = (bend - along * along.dot(bend)).unit();
        float h = (r * r + a * a - b * b) / (2 * r);
        V knee = hip + along * h + cross * sqrtf(hi(.000001f, a * a - h * h));
        V end = hip + along * r;
        Axes above = orient(axes, upper, knee - hip);
        place(part, hip, above);
        place(part + 1, knee, orient(above, lower, end - knee));
        return end;
    }
    void leg(int side, V sole, float yaw, float lift = 0) {
        int part = side < 0 ? R_THIGH : L_THIGH;
        Axes axes = headingAxes(yaw);
        V ankle = limb(part, sole + Y * joint[part + 2].y, axes.z + axes.x * (.13f * side), axes);
        place(part + 2, ankle, combine(headingAxes(yaw + side * .058f), pitch(lift)));
    }
    void arm(int side, V hand, V pole, Axes axes, Axes palm, float weight) {
        int part = side < 0 ? R_UPPER : L_UPPER;
        V wrist = limb(part, hand, pole, axes);
        Axes basis = pieces[part + 1].orientation;
        place(part + 2, wrist, weight > 0 ? interpolate(basis, palm, weight) : basis);
    }
    void rotate(int i, float x, float y, float z) {
        Axes local = combine(roll(z), combine(pitch(x), headingAxes(y)));
        place(i, pivot(i), combine(pieces[parent[i]].orientation, local));
    }
    void render(Batch *garment, bool labels, V origin) const {
        for (int i = 0; i < PARTS; ++i) {
            auto &mesh = garment[i];
            if (labels && mesh.count == mesh.solid)
                continue;
            pose(origin + pieces[i].base, pieces[i].orientation);
            draw(mesh, !labels, labels ? mesh.solid : 0);
        }
    }
};
Person visitor, engineer;
void construct(Batch *gear, bool relay) {
    if (gear[BODY].buf)
        return;
    for (int i = 0; i < PARTS; ++i) {
        crewSuit::make(i, relay);
        upload(gear[i], false, true);
    }
}
void build() {
    lunar_models::pressureDoor();
    upload(hatch, false, true);
    construct(flightGear, false);
}
float wave(float t) {
    return smooth(t / .69f) * (1.f - smooth((t - 2.48f) / .73f));
}
float reply() {
    return clockS - saluted;
}
float greet() {
    return hi(wave(flight - 50.86f), wave(reply() - .37f));
}

void standing(Person &person, V feet, float yaw, float elapsed, float gesture, float gaze,
              bool leftHand = false) {
    float clock = elapsed * 1.76f;
    float breathe = .004f * sinf(clock);
    Axes base = headingAxes(yaw);
    V hips = feet + Y * (.92f + breathe) + base.x * (.016f * cosf(clock * .58f));
    Axes torso = combine(headingAxes(yaw + .17f * gaze), combine(roll(.014f * cosf(clock)), pitch(.049f)));
    person.place(BODY, hips, torso);
    Axes head =
        combine(headingAxes(yaw + gaze + .034f * sinf(clock * .61f)), pitch(.053f + .039f * sinf(clock)));
    person.place(HELMET, person.pivot(HELMET), head);
    for (int side : signs) {
        person.leg(side, feet + base.x * (side * .176f) + base.z * (.062f * side), yaw);
        bool ready = side == (leftHand ? 1 : -1);
        float q = ready ? gesture : 0;
        float angle = .15f * sinf(elapsed * 5.53f);
        int arm = side < 0 ? R_UPPER : L_UPPER;
        person.rotate(arm, -.094f - .386f * q + .018f * sinf(clock), 0, side * (.047f + 1.083f * q));
        person.rotate(arm + 1, -.17f - 2.05f * q, 0, -side * (1.09f + angle) * q);
        person.rotate(arm + 2, -.12f * q, -side * 1.47f * q, -side * (.09f + 1.33f * angle) * q);
    }
}

// The two boots alternate while the hips travel smoothly. A leg stays
// planted for the other foot's move. Rungs slope away from the cabin.
float descend(float steps, int side, float &airborne) {
    float depth = 0;
    airborne = 0;
    for (int j = side < 0 ? 0 : 1; j < 9; j += 2) {
        float p = clamp(steps - j);
        depth = depth + (lo(8, j + 1) - depth) * smooth(p);
        airborne += sinf(PI * p);
    }
    return depth;
}
void ladder(float t) {
    float emerge = smooth((t - firstStep) / 2.28f);
    float unbend = smooth((t - 38.91f) / 1.16f);
    float steps = clamp((t - 39.88f) * 1.45f, 0, 9);
    float dip = sinf(PI * clamp((t - 46.02f) / .61f));
    float drop = clamp((t - 46.49f) / .96f);
    float settle = sinf(PI * clamp((t - 47.45f) / .55f));
    float pivot = smooth((t - 47.75f) / 2.77f);
    float yaw = PI - (PI + .176f) * pivot;
    float shift = .066f * sinf(steps * PI);
    V boots[2];
    float footYaw[2], lift[2];
    for (int side : signs) {
        float up;
        float n = descend(steps, side, up);
        float rung = .74f + (8 - n) * .282f;
        float z = 1.18f + 1.35f * smooth((t - firstStep + (side < 0 ? .16f : -.11f)) / 1.94f);
        z += n * .0329f + .117f * up;
        float arc = drop * drop;
        float swing = smooth((t - 47.65f - .31f * side) / 2.4f);
        float heel = sinf(PI * swing);
        float hipTurn = PI - (PI + .176f) * swing;
        auto facing = headingAxes(hipTurn);
        V ground = V{0, 0, 3.71f + .94f * swing} + facing.x * (.176f * side) + facing.z * (.062f * side);
        V boot = V{-.156f * side, rung, z};
        boot.y = boot.y * (1 - arc) + .11f * heel;
        boot.z += (3.71f - boot.z) * drop;
        boot.x += (ground.x - boot.x) * drop;
        boot.z += (ground.z - 3.71f) * drop;
        int k = side > 0;
        boots[k] = boot;
        footYaw[k] = hipTurn;
        lift[k] = .138f * up + .161f * sinf(PI * drop);
    }
    Axes facing = headingAxes(yaw);
    V middle = (boots[0] + boots[1]) * .5f;
    float squat = .43f * (1 - unbend) + .096f * dip + .158f * settle;
    float balance = .033f + .182f * unbend * (1 - drop);
    V hip = middle + Y * (.904f - squat - .129f * (steps > 0 && steps < 9 ? sinf(PI * steps / 9) : 0)) -
            facing.z * balance + X * shift;
    float lean = .856f - .716f * unbend + .102f * settle - .091f * pivot;
    Axes body = combine(facing, combine(roll(.68f * shift), pitch(lean)));
    visitor.place(BODY, hip, body);
    visitor.place(HELMET, visitor.pivot(HELMET),
                  combine(headingAxes(yaw - .14f * emerge), pitch(lean * .59f + .18f * (1 - pivot))));
    for (int side : signs) {
        int k = side > 0;
        visitor.leg(side, boots[k], footYaw[k], lift[k]);
        float travel;
        float movement = descend(steps + .56f, -side, travel);
        float y = lo(3.31f, 4.126f - .28f * movement);
        float z = 2.39f + .117f * (2.97f - y);
        V rail{-.417f * side, y + .016f, z + .099f + .054f * travel};
        float stretch = smooth((t - 37.34f) / 1.62f) * (1 - smooth((t - 46.1f) / .64f));
        V free = hip + facing.transform(
                           {side * (.39f + .179f * sinf(PI * drop)), .015f + .26f * sinf(PI * drop), .24f});
        V pole = facing.transform({.6f * side, -1, -.32f});
        visitor.arm(side, mix(free, rail, stretch), pole, facing, combine(facing, pitch(-1.38f)), stretch);
    }
}

void updatePose() {
    if (portrait) {
        construct(relayGear, true);
        standing(visitor, {-.55f, 0, 4.70f}, -.12f, 3.26f, 1, -.029f);
        standing(engineer, {.58f, 0, 4.70f}, -.37f, 4.93f, 1, -.087f, true);
    } else if (flight < lastStep) {
        ladder(flight);
    } else {
        V to = eye - welcome;
        float angle = remainderf(atan2f(to.x, to.z) + .176f, PI * 2);
        turn = clamp(angle, -.94f, .94f) * (1 - smooth((fabsf(angle) - 1.65f) / 1.43f));
        standing(visitor, welcome - padCenter, -.176f, clockS, greet(), turn);
    }
}
V hatchPosition() {
    float out = smooth((flight - 36.07f) / .37f) * (1 - smooth((flight - 42.28f) / .42f));
    float slide = smooth((flight - 36.45f) / .89f) * (1 - smooth((flight - 41.32f) / .95f));
    return {1.198f * slide, 0, .316f * out};
}
void drawScene(bool labels, bool shadow, bool suit) {
    V origin = shadow ? V{} : craft();
    pose(origin + hatchPosition());
    draw(hatch, !labels, labels ? hatch.solid : 0);
    if (suit) {
        visitor.render(flightGear, labels, origin);
        if (portrait)
            engineer.render(relayGear, labels, origin);
    }
    pose();
}

EXPOSE(visit) int visit() {
    if (!outside || flight < lastStep || operating() || kit.open || webPhoto || cycle)
        return 0;
    V d = welcome + Y * 1.23f - eye;
    float depth = d.dot(forward);
    if (depth < .19f || depth > 6.3f || eye.z < welcome.z - .34f)
        return 0;
    V delta = d - forward * depth;
    if (fabsf(delta.y) > .72f || sq(delta.x) + sq(delta.z) > .29f)
        return 0;
    return contacts == 7 ? 2 : 1;
}
EXPOSE(salute) void salute() {
    if (!visit() || reply() < 2.9f)
        return;
    cancelWork();
    kit.chosen = kit.shown = EMPTY;
    g.tool = 0;
    pulse(.12f, .086f);
    saluted = clockS;
}
// The engineer's glove opening in response. The palm faces out, so the
// seals and woven reinforcement on the back of the glove are visible.
void greetingHand(float weight) {
    float angle = .29f * sinf(5.28f * reply());
    V along = (up * cosf(angle) + right * sinf(angle) + forward * .089f).unit();
    V across = along.cross(-forward).unit(), out = across.cross(along);
    V wrist = eye + right * (.233f + .024f * sinf(reply() * 5.28f)) + forward * .521f - up * .094f;
    auto at = [&](float x, float y, float z) { return wrist + across * x + out * y + along * z; };
    suit::Pose hand = {wrist, across, out, {}, 1.055f};
    for (int j = 0; j < 4; ++j) {
        float x = .043f - .0285f * j;
        float reach = j == 3 ? .171f : j == 2 ? .195f : j == 1 ? .202f : .194f;
        hand.fingers[j] = {at(x, 0, .102f), at(x * 1.14f, 0, .138f), at(x * 1.24f, -.004f, reach - .026f),
                           at(x * 1.31f, -.013f, reach)};
    }
    hand.fingers[4] = {at(.029f, -.01f, .038f), at(.064f, -.023f, .052f), at(.092f, -.033f, .076f),
                       at(.101f, -.043f, .096f)};
    suit::draw(suit::relaxed(-1), -1);
    suit::draw(suit::blend(suit::relaxed(1), hand, weight), 1);
}
} // namespace eva::arrival
