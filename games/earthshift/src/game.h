#pragma once
#include "engine.h"
enum Sound { TICK, STEP, SWITCH, POWER, SLIDE, CLICK, FINISH, ERROR_BEEP };
void play(Sound s);
void captureMouse(bool on);
void toggleFull();
enum Mode { TITLE, PLAY, PAUSE, RECEIPT };
Mode mode = TITLE;
bool running = true, muted = false, mouseLock = false, controller = false, guide = true, torch = false;
int selection = 0;
float sens = 1;
struct Input {
    float x, z, dx, dy, turn, tilt, mx, my;
    bool use, accept, back, next, prev, minus, plus, flash, help, preset, full, click, move;
} in;
enum Task {
    DUST1,
    DUST2,
    DUST3,
    SIX,
    TEN,
    FOURTEEN,
    FILTER1,
    FILTER2,
    FILTER3,
    VALVE,
    RELAY,
    GARDEN,
    RADIO,
    START,
    NTASK
};
struct Job {
    V p;
    float range, radius, seconds;
};
Job jobs[NTASK] = {{{-.34, .04, 3.48}, 3.55, .46, .81},     {{.43, .04, 4.46}, 3.55, .45, .82},
                   {{-.51, .04, 5.39}, 3.55, .5, .9},       {{-2.49, 1.43, 4.22}, 2.65, .235, 0},
                   {{-2.49, 1.43, 4.78}, 2.65, .235, 0},    {{-2.49, 1.43, 5.34}, 2.65, .235, 0},
                   {{-2.38, 1.52, 11.87}, 2.85, .36, 1.24}, {{-2.38, 1.52, 12.64}, 2.85, .36, 1.24},
                   {{-2.38, 1.52, 13.41}, 2.85, .36, 1.24}, {{2.26, 1.41, 11.1}, 2.7, .54, 1.9},
                   {{1.85, 1.23, 21.55}, 2.8, .47, 1.7},    {{-2.36, 1.42, 19.15}, 2.75, .66, 1.75},
                   {{-2.36, 1.42, 20.97}, 2.75, .66, 1.75}, {{0, 1.2, 29.6}, 2.65, .65, 2.1}};
const char *rooms[] = {"Service dock", "Air plant", "Operations", "Glasshouse", "Observatory"};
const char *action[] = {"Vacuum lunar dust",         "Vacuum lunar dust",   "Vacuum lunar dust",
                        "Toggle 6 A breaker",        "Toggle 10 A breaker", "Toggle 14 A breaker",
                        "Brush intake screen",       "Brush intake screen", "Brush intake screen",
                        "Release in the green band", "Reseat antenna fuse", "Install glasshouse",
                        "Install observatory",       "Start grow lamps",    "Acquire Earth signal"};
struct State {
    V pos, vel;
    float yaw, pitch, move, step, tool, pct[NTASK], power[4], door[3], noticeT, shift, holdTime;
    int choice, aim;
    bool hadUse, working, valveHeld;
    const char *notice;
} g;
int bay(float z) {
    return int(clamp(floorf(z / 8), 0, 3));
}
int here() {
    return bay(g.pos.z);
}
int section(int room) {
    return room == 3 && g.choice == 2 ? 4 : room;
}
int amps() {
    return int(6 * g.pct[SIX] + 10 * g.pct[TEN] + 14 * g.pct[FOURTEEN]);
}
bool done(int t) {
    return g.pct[t] >= 1;
}
int cleaned(int first) {
    return int(done(first)) + int(done(first + 1)) + int(done(first + 2));
}
bool restored(int r) {
    if (!r)
        return cleaned(DUST1) == 3 && amps() == 24;
    if (r == 1)
        return cleaned(FILTER1) == 3 && done(VALVE);
    if (r == 2)
        return g.choice != 0;
    return done(START);
}
int stage() {
    int i = 0;
    while (i < 4 && restored(i))
        i++;
    return i;
}
bool enabled(int i) {
    if (i >= SIX && i <= FOURTEEN)
        return !restored(0);
    if (i == GARDEN || i == RADIO)
        return done(RELAY) && g.choice == 0;
    return !done(i);
}
void announce(const char *text, float time = 3.1f) {
    g.notice = text;
    g.noticeT = time;
}
void change(Mode m) {
    mode = m;
    selection = 0;
    captureMouse(m == PLAY);
    g.working = g.valveHeld = false;
    if (!done(VALVE))
        g.pct[VALVE] = 0;
    g.hadUse = true;
}
void newShift() {
    g = {};
    g.pos = {0, 1.61f, 1.18f};
    g.pitch = -.145;
    g.aim = -1;
    change(PLAY);
    guide = true;
    torch = false;
    announce("Docked    /    Restore power and clear the deck", 4);
}
void movePlayer(V step) {
    // Tangential movement at cabinets and in the bulkhead throat is retained.
    V p = g.pos;
    auto side = [&](float z) {
        float edge = lo(fmodf(z, 8.f), 8 - fmodf(z, 8.f));
        if (edge < .59f)
            return .78f;
        if (edge < 1.31f)
            return 1.7f;
        return 1.99f;
    };
    p.x = clamp(p.x + step.x, -side(p.z), side(p.z));
    float z = clamp(p.z + step.z, .7, 30.95);
    if (fabsf(p.x) <= side(z))
        p.z = z;
    for (int i = 0; i < 3; i++)
        if (g.door[i] < .84f)
            p.z = lo(p.z, 7.4f + 8 * i);
    // The fuse stand projects out past the recessed cabinets.
    if (p.z > 20.85f && p.z < 22.73f && p.x > 1.f) {
        if (g.pos.x <= 1.f)
            p.x = g.pos.x;
        else
            p.z = g.pos.z;
    }
    // Keep the final station's console solid without obstructing the window.
    if (p.z > 28.94f && p.z < 30.28f && fabsf(p.x) < 1.12f) {
        if (fabsf(g.pos.x) >= 1.12f)
            p.x = g.pos.x;
        else
            p.z = g.pos.z;
    }
    g.pos = p;
}
int findAim() {
    int best = -1;
    float score = 2;
    for (int i = 0; i < NTASK; i++) {
        auto &q = jobs[i];
        if (!enabled(i) || bay(q.p.z) != here())
            continue;
        V d = q.p - eye;
        float h = d.dot(forward);
        if (h <= 0 || d.len() > q.range)
            continue;
        float r = (d - forward * h).len() / (q.radius + .055f * h);
        if (r < 1 && r < score) {
            best = i;
            score = r;
        }
    }
    return best;
}
void complete(int i) {
    g.pct[i] = 1;
    play(CLICK);
    if (i == RELAY)
        announce("Link restored    /    Choose a module at the two consoles");
    if (i == GARDEN || i == RADIO)
        g.choice = i == GARDEN ? 1 : 2;
    if (i == START) {
        play(FINISH);
        change(RECEIPT);
        g.noticeT = 0;
    }
}
void interact() {
    int a = g.aim, old = stage();
    bool tap = in.use && !g.hadUse;
    g.working = false;
    if (g.valveHeld) {
        if (!in.use || a != VALVE) {
            if (!in.use && a == VALVE && g.pct[VALVE] >= .55f && g.pct[VALVE] <= .79f)
                complete(VALVE);
            else {
                g.pct[VALVE] = 0;
                play(ERROR_BEEP);
                announce("Pressure reset    /    Release in the green band", 2);
            }
            g.valveHeld = false;
        } else {
            g.holdTime += dt;
            g.pct[VALVE] = lo(.999f, 1 - fabsf(fmodf(g.holdTime / jobs[VALVE].seconds, 2.f) - 1));
            g.working = true;
        }
    } else if (a >= 0 && in.use) {
        if (a >= SIX && a <= FOURTEEN) {
            if (tap) {
                g.pct[a] = 1 - g.pct[a];
                play(SWITCH);
                if (amps() > 24)
                    announce("Over target    /    Switch off a breaker", 1.6f);
            }
        } else if (a == VALVE) {
            if (tap) {
                g.holdTime = 0;
                g.valveHeld = true;
                play(SWITCH);
            }
        } else {
            g.working = true;
            g.pct[a] += dt / jobs[a].seconds;
            if (done(a)) {
                complete(a);
                g.working = false;
            }
        }
    }
    for (int i = RELAY; i <= START; i++)
        if (!done(i) && (!in.use || a != i))
            g.pct[i] = 0;
    if (stage() > old && old < 3) {
        const char *notices[] = {"Dock online    /    Air plant unlocked",
                                 "Air circulating    /    Operations unlocked",
                                 "Module docked    /    Access granted"};
        announce(notices[old]);
        play(SLIDE);
        play(POWER);
    }
    g.hadUse = in.use;
}
void update() {
    clockS += dt;
    if (mode == TITLE) {
        camera({-1.21f, 1.51f, 2.28f}, 1.09f + .037f * sinf(clockS * .17f),
               -.074f + .013f * cosf(clockS * .22f));
        return;
    }
    for (int i = 0; i < 4; i++)
        if (restored(i)) {
            g.power[i] = lo(1, g.power[i] + dt * .7f);
            if (i < 3)
                g.door[i] = lo(1, g.door[i] + dt * .55f);
        }
    if (mode != PLAY)
        return;
    if (!done(START))
        g.shift += dt;
    g.noticeT = hi(0, g.noticeT - dt);
    if (in.flash) {
        torch = !torch;
        play(TICK);
    }
    if (in.help)
        guide = !guide;
    g.yaw += sens * (in.dx * .00235f + in.turn * 2.25f * dt);
    g.pitch = clamp(g.pitch - sens * (in.dy * .00235f + in.tilt * 1.75f * dt), -1.46, 1.44);
    V strafe = X * cosf(g.yaw) - Z * sinf(g.yaw), f = Z * cosf(g.yaw) + X * sinf(g.yaw);
    V target = f * in.z + strafe * in.x;
    if (target.len() > 1)
        target = target.unit();
    g.vel = mix(g.vel, target * 2.64f, 1 - expf(-dt * 14));
    V prev = g.pos;
    movePlayer(g.vel * dt);
    float meters = (g.pos - prev).len();
    float step = g.step;
    g.step += meters;
    if (int(step / .87) != int(g.step / .87))
        play(STEP);
    g.move += (clamp(meters / (dt * 2.5f)) - g.move) * clamp(dt * 10);
    camera(g.pos + Y * (.022f * sinf(g.step * 7.22f) * g.move) +
               strafe * (.016f * sinf(g.step * 3.61f) * g.move),
           g.yaw, g.pitch);
    g.aim = findAim();
    interact();
    bool vac = (g.aim >= DUST1 && g.aim <= DUST3) || (g.aim >= FILTER1 && g.aim <= FILTER3);
    g.tool += ((vac ? 1.f : 0.f) - g.tool) * clamp(dt * 12);
}
