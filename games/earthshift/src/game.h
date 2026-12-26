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
    KEYCAP,
    DETENT,
    THREAD,
    RATCHET,
    SCAN,
    COUPLE,
    METAL_STEP,
    PULL,
    RELAY_CHATTER,
    PULSE,
    RESTORE,
    SLIP,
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
float sens = 1, volume = .8f, analog = 1, bobScale = .65f;
int fov = 68, renderLimit = 0;
float baseFocal() {
    return 1.f / tanf(fov * PI / 360);
}
struct Input {
    float x, z, dx, dy, turn, tilt, mx, my;
    bool use, accept, stats, back, next, prev, minus, plus, flash, kit, preset, full, click, move;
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
    COVER,
    CASSETTE,
    FITTING,
    PLUG,
    TUNE,
    COMMISSION,
    TERM0,
    TERM1,
    TERM2,
    GATE0,
    GATE1,
    GATE2,
#ifdef __wasm__
    EGRESS,
    INGRESS,
    FUSE,
    GROUND,
    BEACON,
#endif
    NTASK
};
struct Job {
    V p;
    float range, radius, seconds;
};
Job jobs[NTASK] = {{{-.34, .04, 3.48}, 3.05, .46, .81},      {{.43, .04, 4.46}, 3.05, .45, .82},
                   {{-.51, .04, 5.39}, 3.05, .5, .9},        {{-2.49, 1.43, 4.22}, 1.22, .235, 0},
                   {{-2.49, 1.43, 4.78}, 1.22, .235, 0},     {{-2.49, 1.43, 5.34}, 1.22, .235, 0},
                   {{-2.38, 1.52, 11.87}, 1.48, .36, 1.55},  {{-2.38, 1.52, 12.64}, 1.48, .36, 1.55},
                   {{-2.38, 1.52, 13.41}, 1.48, .36, 1.55},  {{2.26, 1.41, 11.1}, 1.20, .54, 1.9},
                   {{1.87, 1.374, 21.204}, 1.22, .38, .53},  {{-2.167, .858, 19.15}, 1.31, .26, 1.35},
                   {{-2.167, .858, 20.97}, 1.31, .26, 1.35}, {{0, 1.078, 29.23}, 1.27, .25, 1.7},
                   {{-2.14, 1.49, 12.64}, 1.14, .34, 1.32},  {{-2.14, .75, 12.64}, 1.16, .205, 1.42},
                   {{2.215, 1.41, 12.61}, 1.22, .25, 1.38},  {{-2.37, 1.03, 15.22}, 1.22, .255, .58},
                   {{2.21, 1.31, 19.15}, 1.24, .24, .28},    {{-1.99, 1.25, 25.98}, 1.24, .25, .92},
                   {{2.39, 1.47, 7.39}, 1.40, .54, 0},       {{2.39, 1.47, 15.39}, 1.40, .54, 0},
                   {{2.39, 1.47, 23.39}, 1.40, .54, 0},      {{1.525, 1.37, 7.39}, 1.29, .23, 0},
                   {{1.525, 1.37, 15.39}, 1.29, .23, 0},     {{1.525, 1.37, 23.39}, 1.29, .23, 0}
#ifdef __wasm__
                   , {{0, 1.32, .396}, 1.23, .25, 0},         {{1.75, 1.35, -.543}, 1.23, .25, 0},
                   {{2.62, 1.27, -12.802}, 1.19, .234, 1.33}, {{2, 1.27, -12.843}, 1.19, .234, 1.54},
                   {{1.38, 1.27, -12.792}, 1.23, .23, .47}
#endif
};
bool consoleKey(int i) {
    return i >= TERM0 && i <= TERM2;
}
bool hatch(int i) {
    return i >= GATE0 && i <= GATE2;
}
bool serviceTool(int i) {
#ifdef __wasm__
    if (i == FUSE || i == GROUND)
        return true;
#endif
    return i == COVER || i == FITTING;
}
constexpr int channelCount = 6, carrier = 4;
const char *channels[channelCount] = {"141.2", "141.8", "142.4", "143.0", "143.6", "144.2"};
enum Item { EMPTY, SCANNER, VACUUM, BRUSH, ARC, DRIVER, WRENCH };
const char *itemName[] = {"EMPTY", "SCANNER", "VACUUM", "BRUSH", "ARC-9", "DRIVER", "WRENCH"};
constexpr int cols = 3, slots = 6;
struct Kit {
    Item cell[slots] = {SCANNER, VACUUM, BRUSH, ARC, DRIVER, WRENCH};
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
#ifdef __wasm__
    if (task == FUSE || task == GROUND)
        return task == FUSE ? DRIVER : WRENCH;
#endif
    if (task >= DUST1 && task <= DUST3)
        return VACUUM;
    if (task >= FILTER1 && task <= FILTER3)
        return BRUSH;
    if (task == COVER)
        return DRIVER;
    if (task == FITTING)
        return WRENCH;
    return EMPTY;
}
// Anchors also define the bounds used for the ARC receiver's ray test.
// All three displays face towards the entrance of their bay.
struct Device {
    V center;
    float halfW, halfH;
    const char *name;
};
const Device devices[] = {{{2.39, 1.61, 7.434}, .53, .395, "TERM 01"},
                          {{-2.37, 1.57, 15.356}, .59, .34, "ROUTER 02"},
                          {{1.87, 1.973, 21.563}, .55, .33, "DISH 03"}};
struct Receiver {
    bool fixed[3] = {};
    int target = -1, hit = -1;
    V end;
    float cool = 0, flash = 0, ack = 0;
} arc;
// Joint targets are evaluated continuously, independent of an input edge.
// The weight of each target follows its proximity to the body and gaze.
struct Body {
    float reach[NTASK] = {}, travel[3] = {}, depth[3] = {};
    float total = 0;
    int engaged = -1;
} body;
struct State {
    V pos, vel;
    float yaw, pitch, move, step, tool, pct[NTASK], power[4], door[3], noticeT, shift, holdTime, valveSet;
    int choice, aim;
    int runningTask, lastBay;
    bool hadUse, working, valveHeld, crouching, runningFast;
    float focus, low, roll, lateral, turnSpeed, tiltSpeed, nextNoise, lampDip, signal;
    int page[3], channel, key, nextKey, service;
    float keyTime[3], boot[3], slide[3], dial, contact, shutter, exposure;
    bool screenAim;
    bool dragging, leverHeld, valveReverse;
    float haptic, hapticFine;
    const char *notice;
} g;
#ifdef __wasm__
namespace eva {
bool outside = false;
float cycle = 0, flight = 0, shutter = 0;
bool operating();
void pilot();
bool localUse(bool tap);
void reset();
void beginCycle();
void walk(V);
void footprint(V);
}
namespace survey {
int target();
void report(int);
void readings(char *,char *,char *);
}
#endif
int bay(float z) {
    return int(clamp(floorf(z / 8), 0, 3));
}
int here() {
#ifdef __wasm__
    if (eva::outside)
        return 0;
#endif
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
bool linked() {
    return done(PLUG) && arc.fixed[1] && arc.fixed[0];
}
bool restored(int r) {
    if (r < 3 && !arc.fixed[r])
        return false;
    if (!r)
        return cleaned(DUST1) == 3 && amps() == 24;
    if (r == 1)
        return cleaned(FILTER1) == 3 && done(VALVE) && done(CASSETTE) && done(FITTING) && linked();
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
bool localTask(int i) {
#ifdef __wasm__
    if (eva::outside || i >= INGRESS)
        return eva::outside && i >= INGRESS;
#endif
    return bay(jobs[i].p.z) == here();
}
bool enabled(int i) {
#ifdef __wasm__
    if (i == EGRESS || i == INGRESS)
        return done(START) && !eva::cycle;
    if (i == GROUND)
        return eva::shutter >= 1 && !done(i);
    if (i == BEACON)
        return done(GROUND) && g.pct[i] == 0;
#endif
    if (i >= SIX && i <= FOURTEEN)
        return !restored(0);
    if (i == GARDEN || i == RADIO)
        return done(RELAY) && done(TUNE) && arc.fixed[2] && g.pct[GARDEN] == 0 && g.pct[RADIO] == 0;
    if (i == RELAY)
        return g.pct[RELAY] == 0;
    if (i == START)
        return g.choice != 0 && done(COMMISSION) && g.pct[START] == 0;
    if (consoleKey(i))
        return true;
    if (hatch(i))
        return restored(i - GATE0) && !done(i);
    if (i == FILTER2)
        return done(COVER) && g.shutter >= 1 && !done(i);
    if (i == CASSETTE)
        return cleaned(FILTER1) == 3 && g.pct[i] == 0;
    if (i == PLUG || i == COMMISSION)
        return g.pct[i] == 0;
    if (i == TUNE)
        return done(RELAY) && arc.fixed[2] && !done(TUNE);
    return !done(i);
}
void announce(const char *text, float time = 3.1f) {
    g.notice = text;
    g.noticeT = time;
}
void cancelWork() {
    g.working = g.valveHeld = false;
    g.runningTask = -1;
    g.dragging = g.leverHeld = false;
    if (!done(RELAY))
        g.pct[RELAY] = 0;
    body.engaged = -1;

    g.hadUse = true;
}
void change(Mode m) {
    mode = m;
    selection = 0;
    captureMouse(m == PLAY);
    cancelWork();
    if (m == TITLE) {
        arc = {};
        kit = {};
        focal = baseFocal();
    }
}
void newShift() {
#ifdef __wasm__
    eva::reset();
#endif
    g = {};
    body = {};
    arc = {};
    g.pos = {0, 1.61f, 1.18f};
    g.pitch = -.145;
    g.aim = -1;
    change(PLAY);
    kit = {};
    g.nextNoise = 7.8f;
    g.lastBay = 0;
    g.service = -1;
    g.exposure = 1;
    focal = baseFocal();
    torch = false;
}
void movePlayer(V step) {
#ifdef __wasm__
    if (eva::outside)
        return eva::walk(step);
#endif
    // Tangential movement at cabinets and in the bulkhead throat is retained.
    V p = g.pos;
    auto side = [&](float z) {
        float edge = lo(fmodf(z, 8.f), 8 - fmodf(z, 8.f));
        if (edge < .56f)
            return .78f;
        if (fmodf(z, 8) > 6.64f)
            return 2.16f;
        if (edge < 1.31f)
            return 1.82f;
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
    if (fabsf(p.z - 11.1f) < .82f && p.x > 1.60f)
        p.x = 1.60f;
    if (fabsf(p.z - 4.78f) < 1.08f && p.x < -1.83f)
        p.x = -1.83f;
    if (p.z > 18.45f && p.z < 21.7f && p.x < -1.72f)
        p.x = -1.72f;
    if (p.z > 10.84f && p.z < 14.33f)
        p.x = hi(-1.74f, p.x);
    if (p.z > 12.06f && p.z < 13.25f)
        p.x = lo(1.84f, p.x);
    if (p.z > 18.23f && p.z < 20.1f)
        p.x = lo(1.77f, p.x);
    if (p.z > 24.93f && p.z < 30.81f)
        p.x = clamp(p.x, -1.64f, 1.78f);
    if (p.z > 6.05f && p.z < 7.4f)
        p.x = hi(-1.76f, p.x);
    if (p.z > 14.55f && p.z < 15.5f)
        p.x = hi(-2.08f, p.x);
    g.pos = p;
}
bool breaker(int i) {
    return i >= SIX && i <= FOURTEEN;
}
V switchFace(int t);
V buttonFace(int t);
V leverHandle();
V spinner();
V surfaceNormal(int t) {
#ifdef __wasm__
    if (t == EGRESS || t >= FUSE)
        return Z;
#endif
    return breaker(t) || t == GARDEN || t == RADIO || t == COVER || t == CASSETTE || t == COMMISSION ? X
           : t == VALVE || t == FITTING || t == TUNE                                                 ? -X
                                                                                                     : -Z;
}
float slideOut(int t) {
    float p = g.pct[t];
    return t == CASSETTE ? .227f * sinf(PI * p) : t == PLUG ? -.126f * smooth(p) : 0;
}
float keyX(int key) {
    return (key - 1) * .306f;
}
V fixture(int t) {
#ifdef __wasm__
    if (t == BEACON)
        return jobs[t].p - Z * (.042f * sinf(g.pct[t] * PI));
#endif
    if (consoleKey(t))
        return jobs[t].p + X * keyX(g.keyTime[t - TERM0] > 0 ? g.key : g.nextKey) - Y * .285f +
               Z * (g.keyTime[t - TERM0] > .10f ? .017f : 0);
    if (hatch(t))
        return jobs[t].p + Z * (.04f * g.slide[t - GATE0]);
    if (t == COMMISSION)
        return jobs[t].p - Y * (.23f * smooth(g.pct[t]));
    if (t >= COVER)
        return jobs[t].p + surfaceNormal(t) * slideOut(t);
    if (breaker(t))
        return switchFace(t);
    if (t == RELAY)
        return leverHandle();
    if (t == VALVE)
        return jobs[t].p - X * .19f;
    return buttonFace(t);
}
// A shoulder can move a little further forward than the helmet. Standing
// and crouching use the same test and the actual moving panel coordinates.
bool inReach(int t, bool retaining = false) {
    V point = fixture(t), d = point - eye;
    float facing = d.unit().dot(forward);
    if (d.dot(surfaceNormal(t)) > -.095f || facing < (retaining ? .50f : .65f))
        return false;
    V shoulder = eye - Y * .224f + right * .156f + forward * .083f;
    float range = retaining ? 1.105f : .975f;
    if (t == VALVE) {
        if ((point - shoulder).len() > (retaining ? .966f : .89f))
            return false;
        return (spinner() - shoulder).len() < 1.125f;
    }
    return (point - shoulder).len() < range;
}
int findAim() {
    int best = -1;
    float score = 2;
    for (int i = 0; i < NTASK; i++) {
        auto &q = jobs[i];
        if (!localTask(i) || !enabled(i))
            continue;
        if (consoleKey(i)) {
            if (forward.z < .08f)
                continue;
            V spot = eye + forward * ((q.p.z - eye.z) / forward.z) - q.p;
            if (fabsf(spot.x) > .54f || spot.y < -.40f || spot.y > .52f)
                continue;
            g.screenAim = spot.y > -.19f;
            if (g.keyTime[i - TERM0] <= 0)
                g.nextKey = g.screenAim ? (g.page[i - TERM0] + 1) % 3
                                        : int(clamp(floorf(spot.x / .306f + 1.5f), 0, 2));
        }
        bool manual = needed(i) == EMPTY || serviceTool(i);
        if (manual && !inReach(i))
            continue;
        V d = (consoleKey(i) ? q.p : manual ? fixture(i) : q.p) - eye;
        if (consoleKey(i)) {
            best = i;
            score = 0;
            continue;
        }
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
    if (i == COVER || i == CASSETTE || i == COMMISSION)
        play(COUPLE);
    if (i == VALVE)
        g.valveSet = g.pct[i];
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
// The controller and the animated hardware share these motion curves.
float breakerTravel(int t) {
    return body.travel[t - SIX];
}
float pressDepth(int t) {
    return body.depth[t - GARDEN];
}
float valveSetting() {
    return done(VALVE) ? g.valveSet : g.pct[VALVE];
}
float valveAngle() {
    return .12f + valveSetting() * 2.49f;
}
V spinner() {
    return jobs[VALVE].p - X * .247f + (Y * cosf(valveAngle()) - Z * sinf(valveAngle())) * .39f;
}
V leverHandle() {
    float angle = .71f - 1.42f * smooth(g.pct[RELAY]);
    return V{1.87f, 1.15f, 21.458f} + (Y * sinf(angle) - Z * cosf(angle)) * .343f;
}
V buttonFace(int t) {
    if (t == START)
        return {0, 1.078f, 29.219f + .052f * pressDepth(t)};
    return {-2.158f - .052f * pressDepth(t), .858f, jobs[t].p.z};
}
V switchFace(int t) {
    return {-2.300f, 1.337f + breakerTravel(t) * .197f, jobs[t].p.z};
}
void mechanisms() {
    for (int i = 0; i < 3; i++) {
        g.keyTime[i] = hi(0, g.keyTime[i] - dt);
        g.boot[i] = hi(0, g.boot[i] - dt);
        g.slide[i] = clamp(g.slide[i] + dt * (body.engaged == GATE0 + i ? 12 : -6));
    }
    if (done(COVER) && g.contact < .32f)
        g.shutter = clamp(g.shutter + dt * 3.5f);
    g.dial += (g.channel - g.dial) * (1 - expf(-dt * 13));
    for (int t = RELAY; t <= COMMISSION; t++) {
        if (serviceTool(t) || t == TUNE || (t == RELAY && g.leverHeld))
            continue;
        if (g.pct[t] <= 0 || done(t))
            continue;
        g.pct[t] = lo(1.f, g.pct[t] + dt / jobs[t].seconds);
        if (done(t))
            complete(t);
    }
}
void turnValve();
void touch(int a) {
    body.engaged = a;
    pulse(.18, .23);
#ifdef __wasm__
    if (a == EGRESS || a == INGRESS) {
        eva::beginCycle();
        return;
    }
#endif
    if (consoleKey(a)) {
        int r = a - TERM0;
        g.page[r] = g.key = g.nextKey;
        g.keyTime[r] = .32f;
        play(KEYCAP);
        return;
    }
    if (hatch(a)) {
        g.pct[a] = 1;
        play(SLIDE);
        play(LATCH);
        pulse(.48, .18);
        return;
    }
    if (a == TUNE) {
        g.channel = (g.channel + 1) % channelCount;
        if (g.channel == carrier)
            complete(a);
        play(DETENT);
        return;
    }
    play(breaker(a) ? SWITCH : a == VALVE ? DETENT : a == RELAY ? PULL : a == PLUG ? COUPLE : KEYCAP);
    if (breaker(a))
        g.pct[a] = 1 - g.pct[a];
    if (a == RELAY) {
        g.leverHeld = true;
        g.dragging = false;
    }
    if (a >= RELAY) {
        g.pct[a] = .001f;
        play(LATCH);
    }
    if (a == VALVE) {
        g.valveHeld = true;
        g.dragging = false;
        g.holdTime = 0;
        turnValve();
    }
}
// The handle follows a held stroke. A tap advances one notch. A partial
// setting stays on the manifold so a second stroke can fine-tune it.
void turnValve() {
    if (!inReach(VALVE, true)) {
        g.valveHeld = false;
        body.engaged = -1;
        return;
    }
    float &p = g.pct[VALVE];
    float old = p;
    if (!in.use) {
        if (!g.dragging && g.holdTime < .21f)
            p = clamp(p + (g.valveReverse ? -.13f : .13f), 0, .999f);
        if (p >= .55f && p <= .79f)
            complete(VALVE);
        else
            g.valveReverse = p > .79f;
        g.valveHeld = false;
    } else {
        g.holdTime += dt;
        if (g.dragging)
            p = clamp(p + in.dx * .0035f + in.turn * dt * .72f, 0, .999f);
        else
            p = clamp(p + (g.valveReverse ? -1 : 1) * dt / jobs[VALVE].seconds, 0, .999f);
        g.working = true;
        if (p >= .55f && p <= .79f)
            pulse(.14, .18);
    }
    if (int(p * 13) != int(old * 13))
        play(DETENT);
}
void pullLever() {
    float &p = g.pct[RELAY];
    if (!inReach(RELAY, true)) {
        p = 0;
        g.leverHeld = false;
        body.engaged = -1;
    } else if (!in.use) {
        if (g.dragging && p < .78f) {
            p = 0;
            play(LATCH);
        }
        g.leverHeld = false;
    } else {
        p = clamp(p + (g.dragging ? in.dy * .005f + in.tilt * dt : dt / jobs[RELAY].seconds), .001f, 1);
        if (done(RELAY)) {
            complete(RELAY);
            g.leverHeld = false;
        }
    }
}
void updateBody(bool locked) {
    for (int i = 0; i < 3; i++) {
        float &x = body.travel[i], &y = body.depth[i];
        x += clamp(g.pct[SIX + i] - x, -dt * 5.8f, dt * 5.8f);
        float progress = g.pct[GARDEN + i];
        bool down = progress > 0 && (progress < .15f || (in.use && body.engaged == GARDEN + i));
        y += clamp(float(down) - y, -dt * 9, dt * 12);
    }
    int e = body.engaged;
    if (e >= 0) {
        // Let go freely on a turn, a step back, or a change of equipment.
        bool moving = consoleKey(e) ? g.keyTime[e - TERM0] > 0
                      : hatch(e)    ? g.slide[e - GATE0] < .99f
                      : e == TUNE   ? fabsf(g.channel - g.dial) > .02f
                      : e >= COVER  ? (g.pct[e] > 0 && !done(e))
                      : breaker(e)  ? fabsf(g.pct[e] - breakerTravel(e)) > .001f
                      : e == RELAY  ? !done(e) && g.pct[e] > 0
                      : e == VALVE  ? g.valveHeld
                                    : pressDepth(e) > 0;
        if (locked || !inReach(e, true) || (!moving && !in.use))
            body.engaged = -1;
    }
    int target = body.engaged >= 0 ? body.engaged : g.aim;
    if (consoleKey(target) && g.screenAim && body.engaged < 0)
        target = -1;
    if (locked || needed(target) != EMPTY || arc.target >= 0)
        target = -1;
    float old = body.total;
    body.total = 0;
    for (int t = SIX; t < NTASK; t++) {
        if (needed(t) != EMPTY)
            continue;
        float &w = body.reach[t];
        float gain = 1 - expf(-dt * (body.engaged >= 0 ? 35.f : 17.f));
        w += (float(t == target) - w) * gain;
        if (w < .0005f)
            w = 0;
        body.total += w;
    }
    int job = g.runningTask;
    if (job >= 0)
        g.service = job;
    g.contact = clamp(g.contact + dt * (job >= 0 ? 6 : -5));
    if (old < .18f && body.total >= .18f)
        play(SLIP);
}
// Exact rectangle intersection keeps the receiver from repairing an off-axis
// device through the back of the panel or through a closed bulkhead.
int acquire() {
#ifdef __wasm__
    if (eva::outside)
        return -1;
#endif
    int r = here();
    if (r >= 3 || kit.shown != ARC || kit.chosen != ARC || kit.open || g.valveHeld || forward.z < .035f)
        return -1;
    auto &p = devices[r];
    float dist = (p.center.z - eye.z) / forward.z;
    if (dist < 0 || dist > 8.5f)
        return -1;
    V diff = eye + forward * dist - p.center;
    return fabsf(diff.x) < p.halfW && fabsf(diff.y) < p.halfH ? r : -1;
}
void fire() {
    if (arc.cool > 0 || g.tool < .85f)
        return;
    arc.hit = arc.target;
    arc.flash = .205f;
    arc.cool = .41f;
    arc.end = eye + forward * 2.8f;
    if (arc.hit >= 0) {
        float dist = (devices[arc.hit].center.z - eye.z) / forward.z;
        arc.end = eye + forward * (dist - .018f);
        if (!arc.fixed[arc.hit]) {
            arc.fixed[arc.hit] = true;
            g.boot[arc.hit] = 1.38f;
            arc.ack = 1.55f;
            play(RESTORE);
            g.lampDip = .34f;
        }
    }
    play(PULSE);
    pulse(.43, .58);
}
void interact() {
    int a = g.aim;
    bool tap = in.click || (in.use && !g.hadUse);
    g.working = false;
    if (g.runningTask >= 0 && a != g.runningTask)
        cancelWork();
#ifdef __wasm__
    if(eva::outside && eva::localUse(tap)) {
        g.hadUse=in.use;
        return;
    }
#endif
    if (g.leverHeld)
        pullLever();
    else if (g.valveHeld)
        turnValve();
    else if (tap) {
#ifdef __wasm__
        int specimen = survey::target();
        if (specimen >= 0 && kit.shown == SCANNER && kit.chosen == SCANNER && g.tool > .83f)
            survey::report(specimen);
        else
#endif
        if (kit.chosen == ARC && kit.shown == ARC && (arc.target >= 0 || a < 0 || needed(a) != EMPTY))
            fire();
        else if (a >= 0) {
            if (needed(a) == EMPTY)
                touch(a);
            else if (!ready(a)) {
                play(ERROR_BEEP);
                pulse(0, .18);
                announce(needed(a) == DRIVER   ? "PH2 CAPTIVE"
                         : needed(a) == WRENCH ? "19 MM UNION"
                         : needed(a) == VACUUM ? "LUNAR DUST"
                                               : "FILTER BLOCKED");
            } else if (g.runningTask == a)
                cancelWork();
            else
                g.runningTask = a;
        }
    }
    if (g.runningTask >= 0) {
        int t = g.runningTask;
        g.working = true;
        if (serviceTool(t)) {
            if (g.pct[t] == 0)
                play(needed(t) == DRIVER ? THREAD : RATCHET);
            if (int(g.pct[t] * 4) != int((g.pct[t] + dt / jobs[t].seconds) * 4))
                play(needed(t) == DRIVER ? THREAD : RATCHET);
        }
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

    g.lampDip = hi(0, g.lampDip - dt);
    if (here() != g.lastBay) {
        g.lastBay = here();
        g.nextNoise = 2.4f + here() * .68f;
    }
    if (g.nextNoise <= 0 && !g.working) {
        if (here() < 3 && !arc.fixed[here()]) {
            g.lampDip = .24f;
            play(RELAY_CHATTER);
        }
        g.nextNoise = 16.f + 4.f * sinf(g.signal);
    }
    float target =
        1.13f - .14f * g.power[here()] - .11f * float(torch) - .09f * float(here() == 3 && forward.z > .6);
    g.exposure += (target - g.exposure) * (1 - expf(-dt * 2));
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
            if (i < 3 && done(GATE0 + i))
                g.door[i] = lo(1, g.door[i] + dt * .55f);
        }
    if (!done(START))
        g.shift += dt;
    g.noticeT = hi(0, g.noticeT - dt);
    if (in.flash) {
        torch = !torch;
        play(TICK);
    }
#ifdef __wasm__
    if (eva::outside && eva::operating()) {
        eva::pilot();
        return;
    }
#endif
    bool wasOpen = kit.open;
    arc.cool = hi(0, arc.cool - dt);
    arc.flash = hi(0, arc.flash - dt);
    arc.ack = hi(0, arc.ack - dt);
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
    // Only the direction of travel is consumed while dragging. Walking
    // and the perpendicular look axis remain available.
    if (g.valveHeld && in.use) {
        if (fabsf(in.dx) > 1 || fabsf(in.turn) > .15f)
            g.dragging = true;
        if (g.dragging)
            dx = 0;
    } else if (g.leverHeld && in.use) {
        if (fabsf(in.dy) > 1 || fabsf(in.tilt) > .15f)
            g.dragging = true;
        if (g.dragging)
            dy = 0;
    }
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
#ifdef __wasm__
    if (eva::outside)
        pace *= 1.14f;
#endif
    if (g.crouching)
        pace = 1.23f;
    g.vel = mix(g.vel, target * (pace * (1 - .56 * g.focus)),
                1 - expf(-dt * (target.len() > .1f ? 7.9f : 12.7f)));
    V prev = g.pos;
    movePlayer(g.vel * dt);
    float meters = (g.pos - prev).len(), step = g.step;
    g.step += meters;
#ifdef __wasm__
    // Longer bounds in one-sixth gravity. The same phase drives the
    // gloves, stride, suit contact and the actual track left on the dust.
    if (eva::outside)
        g.step -= meters * .29f;
#endif
    if (int(step / .83f) != int(g.step / .83f)) {
        play(STEP);
#ifdef __wasm__
        if (eva::outside)
            eva::footprint(strafe);
        else
#endif
        if (fabsf(g.pos.z - 8 * roundf(g.pos.z / 8)) < .47f)
            play(METAL_STEP);
        pulse(.085, 0);
    }
    g.move += (clamp(meters / (dt * 2.5f)) - g.move) * (1 - expf(-dt * 10));
    ambience(meters);
    float weight = bobScale * (1 - .8f * g.focus) * (1 - kit.lift);
    float phase = g.step * (PI / .83f);
    float lean =
        clamp(-.009f * g.turnSpeed - .012f * g.vel.dot(strafe) + .009f * g.move * sinf(phase), -.065, .065);
    g.roll += (lean * weight - g.roll) * (1 - expf(-dt * 7));
    float bob = .025f * sinf(phase * 2) * g.move + .005f * sinf(g.signal * 1.71f);
#ifdef __wasm__
    if (eva::outside) {
        float lift = fmodf(g.step / .83f, 1.f);
        bob = .32f * bob + .28f * lift * (1 - lift) * g.move;
    }
#endif
    float sway = .027f * sinf(phase) * g.move - .006f * g.turnSpeed;
    focal = kit.lift > .01f ? 1.57f : baseFocal() * (1 + .31f * g.focus);
    camera(g.pos - Y * (.495 * g.low) + (Y * bob + strafe * sway) * weight, g.yaw,
           g.pitch + weight * (bob * .16f + .005f * g.tiltSpeed));
    V base = right;
    right = base * cosf(g.roll) + up * sinf(g.roll);
    up = forward.cross(right);
    int old = stage();
    g.aim = locked ? -1 : g.leverHeld ? RELAY : g.valveHeld ? VALVE : findAim();
    int oldTarget = arc.target;
    arc.target = acquire();
    if (arc.target >= 0 && arc.fixed[arc.target] && consoleKey(g.aim))
        arc.target = -1;
    if (arc.target >= 0 && arc.target != oldTarget && !arc.fixed[arc.target])
        play(SCAN);
    if (locked)
        g.hadUse = in.use;
    else
        interact();
    mechanisms();
    updateBody(locked);
    if (stage() > old && old < 3) {
        play(POWER);
        pulse(.52, .18);
        g.lampDip = .82;
    }
}
