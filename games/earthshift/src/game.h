#pragma once
#include "engine.h"
enum Sound {
    TICK,
    STEP,
    SWITCH,
    POWER,
    SLIDE,
    CLICK,
    FINISH,
    ERROR_BEEP,
    LATCH,
    KNOCK,
    RELAY_CHATTER,
    NSOUNDS
};
void play(Sound s);
void captureMouse(bool on);
void toggleFull();
enum Mode { TITLE, PLAY, PAUSE };
Mode mode = TITLE;
bool running = true, muted = false, mouseLock = false, controller = false, torch = false, reduced = false,
     vibration = true;
int selection = 0;
float sens = 1;
struct Input {
    float x, z, dx, dy, turn, tilt, mx, my;
    bool use, accept, back, next, prev, minus, plus, flash, kit, preset, full, click, move;
    bool scan, stow, swap, crouch, fast, runToggle, pause;
    int cycle, quick;
    float focus;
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
Job jobs[NTASK] = {{{-.34, .04, 3.48}, 3.55, .46, .81},      {{.43, .04, 4.46}, 3.55, .45, .82},
                   {{-.51, .04, 5.39}, 3.55, .5, .9},        {{-2.49, 1.43, 4.22}, 2.65, .235, 0},
                   {{-2.49, 1.43, 4.78}, 2.65, .235, 0},     {{-2.49, 1.43, 5.34}, 2.65, .235, 0},
                   {{-2.38, 1.52, 11.87}, 2.85, .36, 1.24},  {{-2.38, 1.52, 12.64}, 2.85, .36, 1.24},
                   {{-2.38, 1.52, 13.41}, 2.85, .36, 1.24},  {{2.26, 1.41, 11.1}, 2.7, .54, 1.9},
                   {{1.87, 1.374, 21.204}, 2.8, .38, .53},   {{-2.167, .858, 19.15}, 2.88, .26, 1.35},
                   {{-2.167, .858, 20.97}, 2.88, .26, 1.35}, {{0, 1.078, 29.23}, 2.65, .25, 1.7}};
enum Item { EMPTY, SCANNER, VACUUM, BRUSH };
const char *itemName[] = {"EMPTY", "SCANNER", "VACUUM", "BRUSH"};
constexpr int cols = 3, slots = 6;
struct Kit {
    Item cell[slots] = {SCANNER, VACUUM, BRUSH, EMPTY, EMPTY, EMPTY};
    Item chosen = EMPTY, shown = EMPTY;
    int cursor = 0, carry = -1;
    bool open = false;
    float lift = 0, px = 0, py = 0;
    int index(Item item) const {
        for (int i = 0; i < slots; i++)
            if (cell[i] == item)
                return i;
        return -1;
    }
} kit;
Item needed(int task) {
    if (task >= DUST1 && task <= DUST3)
        return VACUUM;
    if (task >= FILTER1 && task <= FILTER3)
        return BRUSH;
    return EMPTY;
}
struct State {
    V pos, vel;
    float yaw, pitch, move, step, tool, pct[NTASK], power[4], door[3], noticeT, shift, holdTime;
    int choice, aim;
    int runningTask, lastBay;
    bool hadUse, working, valveHeld, valveLatch, crouching, runningFast;
    float focus, low, roll, lateral, turnSpeed, tiltSpeed, unease, nextNoise, silence, lampDip, signal;
    int echoes;
    float haptic, hapticFine;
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
        return done(RELAY) && g.pct[GARDEN] == 0 && g.pct[RADIO] == 0;
    if (i == RELAY)
        return g.pct[RELAY] == 0;
    if (i == START)
        return g.choice != 0 && g.pct[START] == 0;
    return !done(i);
}
void announce(const char *text, float time = 3.1f) {
    g.notice = text;
    g.noticeT = time;
}
void cancelWork() {
    g.working = g.valveHeld = g.valveLatch = false;
    g.runningTask = -1;
    if (!done(VALVE))
        g.pct[VALVE] = 0;

    g.hadUse = true;
}
void change(Mode m) {
    mode = m;
    selection = 0;
    captureMouse(m == PLAY);
    cancelWork();
    if (m == TITLE) {
        kit = {};
        focal = 1.66f;
    }
}
void newShift() {
    g = {};
    g.pos = {0, 1.61f, 1.18f};
    g.pitch = -.145;
    g.aim = -1;
    change(PLAY);
    kit = {};
    g.nextNoise = 7.8f;
    g.lastBay = 0;
    focal = 1.66f;
    torch = false;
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
    // The lever pedestal projects out past the recessed cabinets.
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

void pulse(float weight, float click) {
    g.haptic = hi(g.haptic, weight);
    g.hapticFine = hi(g.hapticFine, click);
}
void selectTool(Item t) {
    if (t != EMPTY && kit.index(t) < 0)
        return;
    cancelWork();
    kit.chosen = t;
    if (t != EMPTY)
        kit.cursor = kit.index(t);
    kit.open = false;
    kit.carry = -1;
    play(LATCH);
    pulse(.12, .22);
}
void pointSlot(int i) {
    kit.cursor = (i + slots) % slots;
    kit.px = kit.cursor % 3 - 1;
    kit.py = kit.cursor / 3 - .5f;
}
void kitInput() {
    if (in.kit || (kit.open && (in.back || in.stow))) {
        cancelWork();
        play(LATCH);
        if (kit.open && kit.carry >= 0 && !in.kit) {
            kit.carry = -1;
            return;
        }
        kit.open = !kit.open;
        kit.carry = -1;
        pointSlot(kit.cursor);
        pulse(.15, .1);
        return;
    }
    if (kit.open) {
        int old = kit.cursor;
        // Relative travel in case-cell units. An LED on the active bay follows the pointer.
        kit.px = clamp(kit.px + in.dx * .006f, -1.42f, 1.42f);
        kit.py = clamp(kit.py + in.dy * .007f, -.92f, .92f);
        kit.cursor = int(kit.px + 1.5f) + 3 * int(kit.py + 1);
        if (in.plus || in.minus)
            pointSlot((kit.cursor / 3) * 3 + (kit.cursor % 3 + (in.plus ? 1 : 2)) % 3);
        if (in.next || in.prev)
            pointSlot(kit.cursor + 3);
        if (in.quick)
            pointSlot(in.quick - 1);
        if (old != kit.cursor) {
            play(TICK);
            pulse(0, .08);
        }
        bool choose = in.click || in.accept || (in.use && !g.hadUse);
        if (kit.carry >= 0 && (choose || in.swap)) {
            Item temp = kit.cell[kit.cursor];
            kit.cell[kit.cursor] = kit.cell[kit.carry];
            kit.cell[kit.carry] = temp;
            kit.carry = -1;
            play(LATCH);
            pulse(.16, .22);
        } else if (in.swap && kit.cell[kit.cursor] != EMPTY) {
            kit.carry = kit.cursor;
            play(SWITCH);
        } else if (choose)
            selectTool(kit.cell[kit.cursor]);
        g.hadUse = in.use;
        return;
    }
    if (in.stow)
        selectTool(EMPTY);
    else if (in.scan)
        selectTool(kit.chosen == SCANNER ? EMPTY : SCANNER);
    else if (in.quick)
        selectTool(kit.cell[in.quick - 1]);
    else if (in.cycle) {
        int id = kit.index(kit.chosen);
        if (kit.chosen == EMPTY)
            id = in.cycle > 0 ? -1 : 0;
        for (int i = 0; i < slots; i++) {
            id = (id + slots + in.cycle) % slots;
            if (kit.cell[id] != EMPTY) {
                selectTool(kit.cell[id]);
                break;
            }
        }
    }
}
void animateKit() {
    bool lower = kit.chosen == EMPTY || kit.open || kit.lift > .01f || kit.chosen != kit.shown;
    g.tool = clamp(g.tool + dt * (lower ? -6.f : 5.f));
    if (g.tool == 0)
        kit.shown = kit.open ? EMPTY : kit.chosen;
    if (!kit.open || g.tool == 0)
        kit.lift = clamp(kit.lift + dt * (kit.open ? 4.3f : -5.f));
}
bool ready(int a) {
    Item req = needed(a);
    return req == EMPTY || (kit.shown == req && kit.chosen == req && g.tool > .85f);
}
void complete(int i) {
    g.pct[i] = 1;
    play(CLICK);
    pulse(.27, .37);
    if (i == GARDEN || i == RADIO)
        g.choice = i == GARDEN ? 1 : 2;
    if (i == RELAY) {
        play(POWER);
        play(SWITCH);
        pulse(.47, .22);
    }
    if (i == START) {
        play(FINISH);
        pulse(.47, .15);
    }
}
// A thrown lever or a depressed button powers a local mechanism. It continues
// running while the operator turns away, swaps tools, or opens the case.
bool latchedControl(int t) {
    return t >= RELAY && t <= START;
}
void mechanisms() {
    for (int t = RELAY; t <= START; t++) {
        if (g.pct[t] <= 0 || done(t))
            continue;
        g.pct[t] = lo(1.f, g.pct[t] + dt / jobs[t].seconds);
        if (done(t))
            complete(t);
    }
}
void interact() {
    int a = g.aim;
    bool tap = in.use && !g.hadUse;
    g.working = false;
    if (g.runningTask >= 0 && a != g.runningTask)
        cancelWork();
    if (g.valveHeld) {
        // A quick click latches the valve. A second click or a deliberate release sets it.
        bool released = !in.use && g.hadUse;
        if (released && g.holdTime < .14f)
            g.valveLatch = true;
        if (a != VALVE || tap || (released && !g.valveLatch)) {
            if (a == VALVE && g.pct[VALVE] >= .55f && g.pct[VALVE] <= .79f)
                complete(VALVE);
            else {
                g.pct[VALVE] = 0;
                play(ERROR_BEEP);
                announce("PRESSURE RESET", 2);
            }
            g.valveHeld = g.valveLatch = false;
        } else {
            g.holdTime += dt;
            g.pct[VALVE] = lo(.999f, 1 - fabsf(fmodf(g.holdTime / jobs[VALVE].seconds, 2.f) - 1));
            g.working = true;
            if (g.pct[VALVE] >= .55f && g.pct[VALVE] <= .79f)
                pulse(.14, .18);
        }
    } else if (tap && a >= 0) {
        if (latchedControl(a)) {
            g.pct[a] = .001f;
            play(SWITCH);
            play(LATCH);
            pulse(.31, .39);
        } else if (!ready(a)) {
            play(ERROR_BEEP);
            pulse(0, .18);
            announce(needed(a) == VACUUM ? "LUNAR DUST" : "FILTER BLOCKED");
        } else if (a >= SIX && a <= FOURTEEN) {
            g.pct[a] = 1 - g.pct[a];
            play(SWITCH);
            pulse(.31, .27);
        } else if (a == VALVE) {
            g.holdTime = 0;
            g.valveHeld = true;
            play(SWITCH);
        } else if (g.runningTask == a) {
            cancelWork();
        } else
            g.runningTask = a;
    }
    if (g.runningTask >= 0) {
        int t = g.runningTask;
        g.working = true;
        g.pct[t] += dt / jobs[t].seconds;
        if (done(t)) {
            complete(t);
            g.working = false;
            g.runningTask = -1;
        }
    }
    g.hadUse = in.use;
}
void ambience(float meters) {
    g.signal += dt;
    if (g.nextNoise > 0)
        g.nextNoise -= dt;
    g.unease = hi(0, g.unease - dt);
    g.lampDip = hi(0, g.lampDip - dt);
    if (here() != g.lastBay) {
        g.lastBay = here();
        g.nextNoise = 2.4f + here() * .68f;
    }
    if (meters > dt * .30f) {
        g.silence = 0;
        g.echoes = 0;
    } else
        g.silence += dt;
    if (g.nextNoise <= 0 && !g.working) {
        // Sound and conflicting instrument readings only. No entity is spawned.
        g.unease = 4.3f;
        g.lampDip = 1.24f;
        g.echoes = 2;
        g.silence = 0;
        play(RELAY_CHATTER);
        g.nextNoise = 14.f + 5.f * sinf(g.signal * 1.62f);
    }
    if (g.echoes && g.silence > (g.echoes == 2 ? .67f : 1.29f)) {
        play(KNOCK);
        g.echoes--;
    }
}
void update() {
    clockS += dt;
    g.haptic = hi(0, g.haptic - dt * 1.6);
    g.hapticFine = hi(0, g.hapticFine - dt * 2.3);
    if (mode == TITLE) {
        camera({-1.21f, 1.51f, 2.28f}, 1.09f + .037f * sinf(clockS * .17f),
               -.074f + .013f * cosf(clockS * .22f));
        return;
    }
    if (mode != PLAY)
        return;
    for (int i = 0; i < 4; i++)
        if (restored(i)) {
            g.power[i] = lo(1, g.power[i] + dt * .7f);
            if (i < 3)
                g.door[i] = lo(1, g.door[i] + dt * .55f);
        }
    if (!done(START))
        g.shift += dt;
    g.noticeT = hi(0, g.noticeT - dt);
    if (in.flash) {
        torch = !torch;
        play(TICK);
    }
    bool wasOpen = kit.open;
    kitInput();
    animateKit();
    bool locked = kit.open || wasOpen || kit.lift > .02f;
    if (!locked && in.crouch)
        g.crouching = !g.crouching;
    if (!locked && in.runToggle)
        g.runningFast = !g.runningFast;
    if (in.z < .2f || g.crouching || locked)
        g.runningFast = false;
    g.low += (float(g.crouching) - g.low) * (1 - expf(-dt * 9));
    g.focus += ((locked ? 0.f : in.focus) - g.focus) * (1 - expf(-dt * 13));
    float speed = sens * (1 - .53f * g.focus);
    float dx = locked ? 0 : speed * (in.dx * .00235f + in.turn * 2.62f * dt);
    float dy = locked ? 0 : speed * (in.dy * .00235f + in.tilt * 1.96f * dt);
    g.yaw += dx;
    float last = g.pitch;
    g.pitch = clamp(g.pitch - dy, -1.46, 1.44);
    float k = 1 - expf(-dt * 21);
    g.turnSpeed += (clamp(dx / dt, -6, 6) - g.turnSpeed) * k;
    g.tiltSpeed += (clamp((g.pitch - last) / dt, -5, 5) - g.tiltSpeed) * k;
    V strafe = X * cosf(g.yaw) - Z * sinf(g.yaw), f = Z * cosf(g.yaw) + X * sinf(g.yaw);
    V target = locked ? V{} : f * in.z + strafe * in.x;
    if (target.len() > 1)
        target = target.unit();
    float pace = (in.fast || g.runningFast) ? 3.48f : 2.42f;
    if (g.crouching)
        pace = 1.23f;
    g.vel = mix(g.vel, target * (pace * (1 - .56 * g.focus)),
                1 - expf(-dt * (target.len() > .1f ? 7.9f : 12.7f)));
    V prev = g.pos;
    movePlayer(g.vel * dt);
    float meters = (g.pos - prev).len(), step = g.step;
    g.step += meters;
    if (int(step / .83f) != int(g.step / .83f)) {
        play(STEP);
        pulse(.085, 0);
    }
    g.move += (clamp(meters / (dt * 2.5f)) - g.move) * (1 - expf(-dt * 10));
    ambience(meters);
    float weight = (reduced ? .13f : 1.f) * (1 - .8f * g.focus) * (1 - kit.lift);
    float phase = g.step * (PI / .83f);
    float lean =
        clamp(-.009f * g.turnSpeed - .012f * g.vel.dot(strafe) + .009f * g.move * sinf(phase), -.065, .065);
    g.roll += (lean * weight - g.roll) * (1 - expf(-dt * 7));
    float bob = .025f * sinf(phase * 2) * g.move + .005f * sinf(g.signal * 1.71f);
    float sway = .027f * sinf(phase) * g.move - .006f * g.turnSpeed;
    focal = 1.66f + .53f * g.focus;
    camera(g.pos - Y * (.495 * g.low) + (Y * bob + strafe * sway) * weight, g.yaw,
           g.pitch + weight * (bob * .16f + .005f * g.tiltSpeed));
    V base = right;
    right = base * cosf(g.roll) + up * sinf(g.roll);
    up = forward.cross(right);
    int old = stage();
    g.aim = locked ? -1 : findAim();
    if (locked)
        g.hadUse = in.use;
    else
        interact();
    mechanisms();
    if (stage() > old && old < 3) {
        play(SLIDE);
        play(POWER);
        pulse(.52, .18);
        g.lampDip = .82;
    }
}
