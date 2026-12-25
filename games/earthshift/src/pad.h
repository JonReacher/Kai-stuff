#pragma once
#include "game.h"
// XInput packet fields isolated from device polling for headless control tests.
struct PadPacket {
    unsigned buttons;
    int lx, ly, rx, ry, lt, rt;
};
struct PadState {
    unsigned previous = 0;
    bool trigger = false, inhibit = false, stickHeld = false;
    void reset(bool gated = true) {
        previous = 0;
        trigger = false;
        inhibit = gated;
        stickHeld = false;
    }
};
V stick(int x, int y, float dead) {
    V v = {x / 32768.f, y / 32768.f, 0};
    return v.unit() * clamp((v.len() - dead) / (1 - dead));
}
bool applyPad(PadState &state, PadPacket pad, Input &out) {
    V l = stick(pad.lx, pad.ly, .16f), r = stick(pad.rx, pad.ry, .13f);
    unsigned b = pad.buttons & ~state.previous;
    state.previous = pad.buttons;
    if (pad.rt < 27)
        state.inhibit = false;
    bool previous = state.trigger;
    state.trigger = !state.inhibit && pad.rt >= (previous ? 28 : 58);
    bool edge = state.trigger && !previous;
    bool menu = mode != PLAY || kit.open;
    out.x += l.x;
    out.z += l.y;
    out.turn += r.x * (.31f + .69f * r.len());
    out.tilt -= r.y * (.31f + .69f * r.len());
    out.focus = hi(out.focus, clamp((pad.lt - 23.f) / 222.f));
    out.use |= state.trigger;
    out.accept |= (b & 0x1000) || (edge && mode != PLAY);
    out.pause |= b & 0x10;
    out.kit |= b & 0x20;
    out.flash |= b & 0x8000;
    out.crouch |= b & 0x80;
    out.runToggle |= b & 0x40;
    if (b & 0x2000) {
        if (menu)
            out.back = true;
        else
            out.stow = true;
    }
    if (b & 0x4000) {
        if (kit.open)
            out.swap = true;
        else
            out.scan = true;
    }
    if (!menu) {
        out.cycle += (!!(b & 0x200)) - (!!(b & 0x100));
        if (b & 1)
            out.scan = true;
        if (b & 2)
            out.stow = true;
        if (b & 4)
            out.cycle = -1;
        if (b & 8)
            out.cycle = 1;
    } else {
        if (l.len() > .57f && !state.stickHeld) {
            b |= fabsf(l.y) > fabsf(l.x) ? (l.y > 0 ? 1 : 2) : (l.x > 0 ? 8 : 4);
            state.stickHeld = true;
        }
        out.prev |= b & 1;
        out.next |= b & 2;
        out.minus |= b & 4;
        out.plus |= b & 8;
    }
    if (l.len() < .26f)
        state.stickHeld = false;
    return b || l.len() > .02f || r.len() > .02f || out.focus > 0 || edge;
}
V rumble() {
    if (mode != PLAY || !vibration)
        return {};
    float motor = g.working ? .08f : 0;
    return {clamp(g.haptic + motor), clamp(g.hapticFine + motor * (1 + .45 * sinf(clockS * 39))), 0};
}
