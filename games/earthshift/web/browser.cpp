// Browser host for the real station. JS owns the display, menus and input
// devices. No game state is advanced by a menu or a hidden tab.
#include "../src/station.h"
#include "../src/checkpoint.h"
#include "../src/pad.h"
#include "../src/audio.h"
#include "expedition.h"
#include "terrain.h"
#include "drive.h"
#include "journey.h"
#include "surface.h"
#include "keepsake.h"
#include "survey.h"
#include "cabin.h"

PLATFORM(void, panic, const char *)
void fail(const char *message) {
    panic(message);
    __builtin_trap();
}
void captureMouse(bool enabled) {
    mouseLock = enabled;
}
void toggleFull() {
}

bool webPhoto = false;
void webDetails(int room) {
    if (!room) {
        eva::dock();
        keepsakes::paper();
    }
}
void webPrint(int room) {
    if (!room)
        keepsakes::face();
    cabin::air(room);
}

namespace browser {
PadState pad;
bool &photo = webPhoto;
int photoZoom = 0;
MixState sound;

EXPOSE(init) int initialize() {
    initRenderer();
    buildStation();
    if (!targets.enabled)
        fail("Framebuffer unavailable");
    return sizeof(MixState);
}
EXPOSE(config)
void configure(int preset, int limit, float sensitivity, int angle, float bob, float tape, bool motor) {
    if (quality != preset || renderLimit != limit) {
        resolution = {};
        validHistory = false;
    }
    quality = preset;
    renderLimit = limit;
    sens = sensitivity;
    fov = angle;
    analog = tape;
    bobScale = bob;
    reduced = bobScale < .3f;
    vibration = motor;
    volume = 1;
}
bool acceptable() {
    if (!checkpoint.valid())
        return false;
    auto has = [](int i) { return (checkpoint.tasks & (1u << i)) != 0; };
    auto fixed = [](int r) { return (checkpoint.links & (1u << r)) != 0; };
    if (has(GATE0) &&
        (!fixed(0) || has(SIX) || !has(TEN) || !has(FOURTEEN) || !has(DUST1) || !has(DUST2) || !has(DUST3)))
        return false;
    if (has(FILTER2) && !has(COVER))
        return false;
    if (has(CASSETTE) && !(has(FILTER1) && has(FILTER2) && has(FILTER3)))
        return false;
    if (has(GATE1) &&
        (!has(GATE0) || !fixed(1) || !has(PLUG) || !has(CASSETTE) || !has(FITTING) || !has(VALVE)))
        return false;
    if ((has(GARDEN) || has(RADIO)) && !(has(GATE1) && has(RELAY) && has(TUNE) && fixed(2)))
        return false;
    if (has(GATE2) && !(has(GARDEN) || has(RADIO)))
        return false;
    if (has(COMMISSION) && !has(GATE2))
        return false;
    if (has(START) && !has(COMMISSION))
        return false;
    if (has(INGRESS) || (has(EGRESS) && checkpoint.room != 0))
        return false;
    if ((has(EGRESS) || has(FUSE)) && !has(START))
        return false;
    if ((has(GROUND) && !has(FUSE)) || (has(BEACON) && !has(GROUND)))
        return false;
    return true;
}
EXPOSE(start) void start(bool resume, float elapsed) {
    photo = false;
    photoZoom = 0;
    eva::arrival::saluted = -10;
    if (resume && acceptable()) {
        checkpoint.resume();
        eva::resume(elapsed);
    } else
        newShift();
    survey::record = 0;
    pad.reset();
    validHistory = false;
    pending = 0;
}
EXPOSE(pause) void pause(bool on) {
    change(on ? PAUSE : PLAY);
    pad.reset();
    validHistory = false;
}
EXPOSE(setPhoto) void setPhoto(bool enabled, int zoom) {
    if (enabled != photo) {
        cancelWork();
        play(LATCH);
        validHistory = false;
    }
    photo = enabled;
    photoZoom = zoom;
}

// Use the game's own checkpoint format. The browser validates both the
// binary length and task dependencies before accepting storage data.
EXPOSE(checkpointSize) int checkpointSize() {
    return sizeof(Checkpoint);
}
EXPOSE(save) Checkpoint *save() {
    checkpoint.store();
    return &checkpoint;
}
EXPOSE(checkpointBuffer) Checkpoint *checkpointBuffer() {
    return &checkpoint;
}
EXPOSE(checkpointRoom) int checkpointRoom() {
    return acceptable() ? checkpoint.room : -1;
}
EXPOSE(checkpointChoice) int checkpointChoice() {
    return checkpoint.tasks & (1u << GARDEN) ? 1 : checkpoint.tasks & (1u << RADIO) ? 2 : 0;
}

EXPOSE(sound) MixState *audioState() {
    sound = gather(true);
    sound.exterior = eva::outside;
    sound.effort = mode == PLAY ? g.move : 0;
    if (eva::cycle && mode == PLAY) {
        float transfer = smooth((eva::cycle - .18f) / .62f);
        sound.exterior = eva::leaving ? transfer : 1 - transfer;
        sound.pressureCycle = sq(sinf(PI * eva::cycle));
    }
    if (eva::outside) {
        sound.bus = sound.pump = sound.fan = sound.leak = sound.radio = sound.buzz = 0;
        sound.echoPan = 0;
        sound.gain *= .77f;
        if (mode == PLAY && eva::car.riding) {
            sound.drive = clamp(fabsf(eva::car.speed) / 9.2f);
            sound.travel = eva::car.rumble;
        }
    }
    return &sound;
}
EXPOSE(beep) void beep(int id) {
    if (id >= 0 && id < NSOUNDS)
        play(Sound(id));
}

EXPOSE(input)
void input(float x, float z, float dx, float dy, float turn, float tilt, int flags, int slot, int cycle) {
    in = {};
    in.x = x;
    in.z = z;
    in.dx = dx;
    in.dy = dy;
    in.turn = turn;
    in.tilt = tilt;
    in.quick = slot;
    in.cycle = cycle;
    in.use = flags & 1;
    in.click = flags & 2;
    in.focus = flags & 4 ? 1 : 0;
    in.fast = flags & 8;
    in.crouch = flags & 16;
    in.scan = flags & 32;
    in.stow = flags & 64;
    in.flash = flags & 128;
    in.kit = flags & 256;
    in.swap = flags & 512;
    in.prev = flags & 1024;
    in.next = flags & 2048;
    in.minus = flags & 4096;
    in.plus = flags & 8192;
    in.accept = flags & 16384;
    in.back = flags & 32768;
}
EXPOSE(gamepad) void gamepad(unsigned buttons, int lx, int ly, int rx, int ry, int lt, int rt) {
    applyPad(pad, {buttons, lx, ly, rx, ry, lt, rt}, in);
}

// Respect wall-clock movement even when the GPU misses a refresh. Split
// long frames so contact, collision and tool release remain predictable.
EXPOSE(step) void step(float elapsed) {
    float interval = clamp(elapsed, .0001f, .15f);
    if (elapsed > interval && mode == PLAY && done(BEACON))
        eva::advanceFlight(lo(1.f, elapsed) - interval);
    int parts = int(ceilf(interval * 60.f));
    dt = interval / parts;
    in.dx /= parts;
    in.dy /= parts;
    if (photo) {
        in.use = in.click = in.kit = in.scan = in.swap = in.stow = false;
        in.quick = in.cycle = 0;
        in.focus = 0;
        in.dx /= 1 + photoZoom * .65f;
        in.dy /= 1 + photoZoom * .65f;
        in.turn /= 1 + photoZoom * .65f;
        in.tilt /= 1 + photoZoom * .65f;
    }
    for (int i = 0; i < parts; ++i) {
        if (mode == PLAY)
            eva::tick();
        update();
        if (photo)
            focal = baseFocal() * (1 + photoZoom * .65f);
        // Consume each key edge once. The mouse delta and held buttons
        // remain active in every simulation substep.
        in.click = in.kit = in.crouch = in.scan = in.stow = in.flash = in.swap = false;
        in.accept = in.plus = in.minus = in.next = in.prev = in.runToggle = in.back = false;
        in.quick = in.cycle = 0;
    }
}
EXPOSE(draw) int drawFrame(int w, int h, float ms) {
    W = w;
    H = h;
    resolution.sample(ms);
    if (eva::outside)
        eva::render();
    else
        renderWorld();
    post();
    return rh;
}

// Long exposure for a single still. Preserve the governor and the player's
// preset. A slow exposure should not lower the gameplay resolution.
EXPOSE(expose) int expose(int w, int h) {
    int preset = quality, limit = renderLimit;
    float signal = analog;
    Resolution prior = resolution;
    quality = 2;
    renderLimit = 6;
    analog = lo(.047f, analog);
    resolution.cap = 1080;
    validHistory = false;
    int result = drawFrame(w, h, 0);
    quality = preset;
    renderLimit = limit;
    analog = signal;
    resolution = prior;
    validHistory = false;
    return result;
}

// Like the first survey team, put the camera on a low rock and step
// into the frame. This exposure must not move the walking camera.
EXPOSE(crewPhoto) int crewPhoto(int w, int h) {
    if (eva::arrival::visit() != 2)
        return 0;
    auto oldEye = eye, oldForward = forward, oldUp = up, oldRight = right;
    float prior = focal;
    photo = eva::arrival::portrait = true;
    camera(eva::welcome + V{-.86f, .78f, 3.21f}, PI - .262f, .113f);
    focal = 2.18f;
    int result = expose(w, h);
    eye = oldEye;
    forward = oldForward;
    up = oldUp;
    right = oldRight;
    focal = prior;
    photo = eva::arrival::portrait = false;
    return result;
}

#include "instruments.h"
} // namespace browser
