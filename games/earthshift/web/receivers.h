#pragma once
// A two-axis alignment head at each original survey station. All three
// instruments have the same controls but a different mechanical linkage.
namespace eva {
V faceNormal(int i) {
    V p = sites[i];
    return V{-p.x, 0, -p.z}.unit();
}
V faceSide(int i) {
    return faceNormal(i).cross(Y);
}
V faceCenter(int i) {
    return sites[i] + faceNormal(i) * .435f + Y * 1.386f;
}
struct Receiver {
    float a, b;
    V mark(int i) const {
        if (i == 0)
            return {a, b, 0}; // straight slides
        if (i == 1)
            return {(a - b) * .635f, (a + b) * .635f, 0}; // rotation of the two lead screws
        return {b * sinf(a), b * cosf(a), 0};             // radial arm
    }
    V target(int i) const { return i == 2 ? V{-.53f, .43f, 0} : V{}; }
    float error(int i) const { return (mark(i) - target(i)).len(); }
    void move(int i, float x, float y) {
        if (i == 2) {
            a = remainderf(a + x * 2.2f, 2 * PI);
            b = clamp(b + y, .05f, .989f);
        } else {
            a = clamp(a + x, -.96f, .96f);
            b = clamp(b + y, -.96f, .96f);
        }
    }
};
Receiver receivers[3];
int active = -1, replay, replaySite, contacts, destination;
float alignment, release, ease, dial;
void resetReceivers() {
    contacts = destination = replay = 0;
    active = replaySite = -1;
    alignment = release = ease = dial = 0;
    receivers[0] = {.75f, -.54f};
    receivers[1] = {-.73f, .55f};
    receivers[2] = {1.17f, .36f};
}
int receiverTarget() {
    if (!outside || active >= 0 || !rangeOpen() || operating() || kit.open || webPhoto || cycle)
        return -1;
    for (int i = 0; i < 3; i++) {
        V d = faceCenter(i) - eye, n = faceNormal(i);
        float facing = n.dot(forward);
        if (facing > -.22f)
            continue;
        float t = n.dot(d) / facing;
        if (t <= 0 || t > 2.6f)
            continue;
        V off = d - forward * t;
        if (fabsf(off.y) < .628f && fabsf(off.dot(faceSide(i))) < .725f)
            return i;
    }
    return -1;
}
void tune(int i) {
    if (contacts & (1 << i)) {
        ++replay;
        replaySite = i;
        play(KEYCAP);
        return;
    }
    active = destination = i;
    alignment = release = ease = dial = 0;
    cancelWork();
    g.vel = {};
    g.move = g.roll = g.turnSpeed = g.tiltSpeed = g.lateral = g.focus = g.contact = 0;
    g.low = 0;
    g.crouching = false;
    kit.chosen = kit.shown = EMPTY;
    g.tool = 0;
    g.aim = arc.target = arc.hit = -1;
    g.service = -1;
    play(LATCH);
    pulse(.12, .09);
}
void align() {
    int i = active;
    auto &unit = receivers[i];
    bool tap = in.click || (in.use && !g.hadUse) || in.stow || in.back || in.kit;
    g.hadUse = in.use;
    if (!release && tap && ease > .51f)
        release = .001f;
    if (release > 0) {
        release += dt;
        if (!alignment || release > .7f || !(contacts & (1 << i)))
            ease = hi(0, ease - dt * 2.85f);
    } else {
        ease = lo(1, ease + dt * 2.6f);
        if (ease > .7f) {
            float scale = (in.focus > .5f ? .32f : 1.f) * (i == 2 ? .68f : .93f);
            float dx = clamp(in.x + in.turn, -1, 1) * dt * scale + in.dx * .0033f * scale;
            float dy = clamp(in.z - in.tilt, -1, 1) * dt * scale - in.dy * .0033f * scale;
            unit.move(i, dx, dy);
            dial += fabsf(dx) + fabsf(dy);
            if (dial > .126f) {
                dial = 0;
                play(TICK);
                pulse(.014f, .079f);
            }
            if (unit.error(i) < .117f)
                alignment = lo(1, alignment + dt * 1.67f);
            else
                alignment = hi(0, alignment - dt * 4);
            if (alignment >= 1) {
                contacts |= 1 << i;
                play(RESTORE);
                play(COUPLE);
                pulse(.24f, .36f);
                release = .001f;
                destination = 3;
                for (int k = 1; k <= 3; k++) {
                    int index = (i + k) % 3;
                    if (!(contacts & (1 << index))) {
                        destination = index;
                        break;
                    }
                }
            }
        }
    }
    // Approach the actual screen. The VU meter, crosshairs and both
    // gloved hands stay in world space. Leaving restores free look.
    float focus = smooth(ease);
    V n = faceNormal(i);
    V p = faceCenter(i) + n * .945f + Y * .083f;
    float turn = atan2f(-n.x, -n.z);
    float angle = g.yaw + remainderf(turn - g.yaw, 2 * PI) * focus;
    camera(mix(g.pos, p, focus), angle, g.pitch + (-.083f - g.pitch) * focus);
    float zoom = 1.82f * lo(1.f, aspect / 1.5f);
    focal = baseFocal() + (zoom - baseFocal()) * focus;
    if (ease <= 0) {
        play(LATCH);
        active = -1;
        alignment = release = 0;
        g.hadUse = true;
    }
}
} // namespace eva
