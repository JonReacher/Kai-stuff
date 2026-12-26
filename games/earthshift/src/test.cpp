#include "interface.h"
#include "audio.h"
#include "pad.h"
#include <assert.h>
#include <chrono>
extern "C" {
int SDL_Init(unsigned);
int SDL_GL_SetAttribute(int, int);
void *SDL_CreateWindow(const char *, int, int, int, int, unsigned);
void *SDL_GL_CreateContext(void *);
void *SDL_GL_GetProcAddress(const char *);
const char *SDL_GetError();
}
void fail(const char *s) {
    fprintf(stderr, "%s\n", s);
    exit(1);
}
void *loadGL(const char *name) {
    return SDL_GL_GetProcAddress(name);
}
const unsigned char *pixels(int id, int w, int h) {
    const char *names[] = {"build/mare.rgb", "build/relay.rgb", "build/hardware.rgb"};
    size_t size = w * h * 3;
    static B img[1672 * 941 * 3];
    FILE *f = fopen(names[id], "rb");
    if (!f || size > sizeof(img) || fread(img, 1, size, f) != size)
        fail("Run sh check.sh first");
    fclose(f);
    return img;
}
void captureMouse(bool on) {
    mouseLock = on;
}
void toggleFull() {
    full = !full;
}
bool capture;
int fps = 30, frames;
FILE *movie, *sound;
B *buf;
Mixer mixer;
void pixelsOut(FILE *f) {
    glReadPixels(0, 0, W, H, RGB, 5121, buf);
    for (int y = H - 1; y >= 0; y--)
        fwrite(buf + W * y * 3, 1, W * 3, f);
    auto err = glGetError();
    if (err) {
        fprintf(stderr, "GL error %x\n", err);
        exit(1);
    }
}
void save(const char *name) {
    if (capture)
        return;
    render();
    FILE *f = fopen(name, "wb");
    fprintf(f, "P6\n%d %d\n255\n", W, H);
    pixelsOut(f);
    fclose(f);
}
void tick(Input input = {}) {
    in = input;
    controls();
    update();
    int16_t pcm[8192];
    int n = RATE / fps;
    assert(2 * n <= int(sizeof(pcm) / sizeof(*pcm)));
    mixer.buffer(pcm, n, gather(true));
    if (capture) {
        if (frames % 100 == 0) {
            printf("Frame %d\n", frames);
            fflush(stdout);
        }
        render();
        pixelsOut(movie);
        fwrite(pcm, 4, n, sound);
        frames++;
    }
}
void wait(float t) {
    for (int i = 0; i < int(t * fps + .5f); i++)
        tick();
}
void look(V p, float duration) {
    V d = p - g.pos;
    float pitch = atan2f(d.y, sqrtf(d.x * d.x + d.z * d.z));
    float yaw = atan2f(d.x, d.z), x = g.yaw, y = g.pitch;
    int n = int(duration * fps);
    for (int i = 1; i <= n; i++) {
        float t = smooth(float(i) / n);
        Input b = {};
        b.dx = (x + (yaw - x) * t - g.yaw) / .00235f;
        b.dy = (g.pitch - y - (pitch - y) * t) / .00235f;
        tick(b);
    }
}
void walk(float target) {
    look({0, 1.1f, g.pos.z + 5}, .48);
    int t = 0;
    while (g.pos.z < target - .14 && t++ < 12 * fps) {
        Input b = {};
        b.z = 1;
        tick(b);
    }
    assert(t < 12 * fps);
    wait(.26);
}
void aim(int task) {
    look(needed(task) == EMPTY ? fixture(task) : jobs[task].p,
         .38f + fabsf(g.yaw - atan2f(jobs[task].p.x - g.pos.x, jobs[task].p.z - g.pos.z)) * .26f);
    if (g.aim != task) {
        fprintf(stderr, "Aimed at %d got %d from %.2f %.2f\n", task, g.aim, g.pos.x, g.pos.z);
        exit(1);
    }
}
void work(int task, float hold = -1) {
    aim(task);
    if (needed(task) == EMPTY)
        wait(.21);
    int n = hold > 0 ? int(hold * fps) : breaker(task) ? int(.98f * fps) : int(jobs[task].seconds * fps) + 2;
    for (int j = 0; j < n; j++) {
        Input b = {};
        b.use = true;
        tick(b);
        if (j == n / 2 && !capture) {
            if (task == COVER)
                save("build/driver.ppm");
            if (task == FITTING)
                save("build/wrench.ppm");
            if (task == CASSETTE)
                save("build/cassette.ppm");
            if (task == PLUG)
                save("build/connector.ppm");
            if (task == COMMISSION)
                save("build/commission.ppm");
            if (task == GATE0)
                save("build/hatch.ppm");
            if (task == FILTER2)
                save("build/brush.ppm");
            if (task == VALVE)
                save("build/wheel.ppm");
            if (task == DUST1)
                save("build/tool.ppm");
            if (task == TEN)
                save("build/switch.ppm");
        }
    }
    tick();
    assert(!g.valveHeld);
}
void pressTool(Item t) {
    Input b = {};
    if (t == EMPTY)
        b.stow = true;
    else
        b.quick = kit.index(t) + 1;
    tick(b);
    wait(.5);
    assert(kit.chosen == t && kit.shown == t);
}
void repair(int r) {
    assert(!arc.fixed[r] && !restored(r));
    pressTool(ARC);
    look(devices[r].center, .94);
    assert(arc.target == r);
    wait(.42);
    save(r == 0 ? "build/arc-lock.ppm" : r == 1 ? "build/router.ppm" : "build/antenna.ppm");
    Input b = {};
    b.use = true;
    tick(b);
    tick();
    assert(arc.fixed[r] && arc.hit == r && arc.flash > 0 && arc.ack > 0);
    save("build/shot.ppm");
    wait(.92);
    save("build/repaired.ppm");
    pressTool(EMPTY);
}
PadState sim;
void padTick(unsigned buttons = 0, int rt = 0, int lt = 0, int lx = 0, int ly = 0, int rx = 0, int ry = 0) {
    Input b = {};
    if (applyPad(sim, {buttons, lx, ly, rx, ry, lt, rt}, b))
        controller = true;
    tick(b);
}
// Drive a shift using only XInput packets. Correct the stick for angular error, including the dead zone.
void padLook(V target) {
    V d = target - g.pos;
    float yaw = atan2f(d.x, d.z), pitch = atan2f(d.y, sqrtf(sq(d.x) + sq(d.z)));
    auto axis = [](float error) {
        if (fabsf(error) < .003f)
            return 0;
        return int(copysignf(32767.f * clamp(.14f + 3.f * fabsf(error)), error));
    };
    for (int i = 0; i < fps * 5; i++) {
        int x = axis(yaw - g.yaw), y = axis(pitch - g.pitch);
        if (!x && !y)
            break;
        padTick(0, 0, 0, 0, 0, x, y);
    }
    for (int i = 0; i < fps / 4; i++)
        padTick();
}
// Walk from station to station using only the movement inputs, including
// the full XInput deadzone and acceleration path on controller runs.
void approach(float x, float z, bool pad = false) {
    V target = {x, 1.61f, z};
    for (int i = 0; i < fps * 6; i++) {
        V delta = target - g.pos;
        delta.y = 0;
        if (delta.len() < .044f && g.vel.len() < .26f)
            break;
        V direction = delta.unit();
        V strafe = X * cosf(g.yaw) - Z * sinf(g.yaw);
        V forward = Z * cosf(g.yaw) + X * sinf(g.yaw);
        float speed = clamp(delta.len() * 2.32f);
        float dx = direction.dot(strafe), dz = direction.dot(forward);
        if (pad) {
            float mag = 32766 * (.16f + speed * .84f);
            padTick(0, 0, 0, int(dx * mag), int(dz * mag));
        } else {
            Input move = {};
            move.x = dx * speed;
            move.z = dz * speed;
            tick(move);
        }
    }
    for (int i = 0; i < fps / 4; i++)
        if (pad)
            padTick();
        else
            tick();
    if ((target - g.pos).len() > .092f) {
        fprintf(stderr, "Walk stopped %.2f,%.2f expected %.2f,%.2f\n", g.pos.x, g.pos.z, x, z);
        exit(1);
    }
}
void padRoute() {
    checkpoint = {};
    openPage(ROOT);
    change(TITLE);
    controller = true;
    sim.reset();
    auto button = [](unsigned b) {
        padTick(b);
        padTick();
    };
    auto idle = [](float duration) {
        for (int i = 0; i < duration * fps; i++)
            padTick();
    };
    auto walkTo = [&](float pos) {
        padLook({0, 1.46f, g.pos.z + 4});
        int left = fps * 9;
        while (g.pos.z < pos - .15f && --left > 0)
            padTick(0, 0, 0, 0, 32767);
        assert(left > 0);
        idle(.32f);
    };
    auto useRT = [&](int job) {
        padLook(needed(job) == EMPTY ? fixture(job) : jobs[job].p);
        assert(g.aim == job);
        padTick(0, 220);
        if (job == VALVE)
            for (int i = 1; i < int(1.22f * fps); i++)
                padTick(0, 220);
        padTick();
        if (job == VALVE) {
            idle(.46f);
        } else
            idle(jobs[job].seconds + (needed(job) == EMPTY ? 1.18f : .13f));
        assert(done(job));
    };
    auto zap = [&](int r) {
        assert(kit.shown == EMPTY && !arc.fixed[r] && !restored(r));
        for (int i = 0; i < 3; i++)
            button(0x100);
        idle(.5);
        assert(kit.shown == ARC);
        padLook(devices[r].center);
        assert(arc.target == r);
        padTick(0, 220);
        padTick();
        idle(.42);
        assert(arc.fixed[r] && arc.hit == r);
        button(0x2000);
        idle(.35);
    };
    padTick();
    button(0x1000);
    assert(mode == PLAY);
    button(0x20);
    button(8);
    button(0x1000);
    idle(.55);
    assert(kit.shown == VACUUM);
    useRT(DUST1);
    walkTo(2.58);
    useRT(DUST2);
    walkTo(4.73);
    useRT(DUST3);
    button(0x2000);
    approach(-1.55, 4.78, true);
    useRT(TEN);
    useRT(FOURTEEN);
    approach(0, 5.36, true);
    zap(0);
    auto openGate = [&](int r) {
        float z = r * 8 + (r == 2 ? 23.02f - 16 : 6.68f);
        approach(1.52, z, true);
        useRT(GATE0 + r);
        idle(1.74);
        approach(0, z, true);
    };
    openGate(0);
    walkTo(12.37);
    approach(-1.33, 12.64, true);
    assert(kit.chosen == EMPTY);
    padLook(jobs[FILTER1].p);
    padTick(0, 240);
    padTick();
    idle(1.4);
    assert(!done(FILTER1) && kit.shown == EMPTY);
    button(0x100);
    button(0x100);
    idle(.54);
    useRT(COVER);
    button(0x100);
    button(0x100);
    idle(.53);
    assert(kit.shown == BRUSH);
    useRT(FILTER1);
    useRT(FILTER2);
    useRT(FILTER3);
    button(0x2000);
    idle(.29);
    assert(kit.shown == EMPTY);
    approach(-1.56, 12.64, true);
    useRT(CASSETTE);
    approach(1.38, 12.61, true);
    button(0x100);
    idle(.5);
    useRT(FITTING);
    button(0x2000);
    idle(.48);
    approach(1.25, 11.1, true);
    useRT(VALVE);
    approach(-1.84, 14.62, true);
    useRT(PLUG);
    approach(0, 12.36, true);
    zap(1);
    openGate(1);
    walkTo(20.11);
    assert(kit.chosen == EMPTY);
    approach(1.70, 20.36, true);
    useRT(RELAY);
    zap(2);
    approach(1.43, 19.15, true);
    for (int i = 0; i < carrier; i++) {
        padLook(jobs[TUNE].p);
        assert(g.aim == TUNE);
        padTick(0, 220);
        padTick();
        idle(.33f);
    }
    assert(done(TUNE));
    assert(kit.chosen == EMPTY);
    approach(-1.48, 20.94, true);
    useRT(RADIO);
    approach(0, 23, true);
    openGate(2);
    walkTo(25.66);
    approach(-1.28, 25.98, true);
    useRT(COMMISSION);
    approach(0, 26.28, true);
    walkTo(28.03);
    approach(0, 28.49, true);
    useRT(START);
    assert(stage() == 4 && g.choice == 2);
    button(0x10);
    assert(mode == PAUSE);
    button(1);
    button(1);
    button(0x1000);
    assert(mode == TITLE && running);
    puts("Controller-only shift passed from title to Observatory and back to title.");
}
void inventoryTests() {
    padTick(0x20);
    wait(.28);
    assert(kit.open && kit.cursor == 0 && kit.lift > .98f);
    save("build/case.ppm");
    padTick();
    padTick(0x4000);
    padTick();
    assert(kit.carry == 0);
    padTick(2);
    padTick();
    padTick(0x1000);
    padTick();
    assert(kit.cell[3] == SCANNER && kit.cell[0] == ARC && kit.carry < 0);
    padTick(0x4000);
    padTick();
    padTick(1);
    padTick();
    padTick(0x4000);
    padTick();
    assert(kit.cell[0] == SCANNER && kit.cell[3] == ARC);
    padTick(0, 235);
    padTick();
    wait(.55);
    assert(!kit.open && kit.shown == SCANNER);
    save("build/scanner.ppm");
    padTick(0, 0, 253);
    assert(g.focus > 0);
    padTick();
    wait(.34);
    padTick(0x2000);
    padTick();
    wait(.25);
    assert(kit.chosen == EMPTY);
    padTick(0x80);
    padTick();
    wait(.45);
    assert(eye.y < 1.21);
    padTick(0x80);
    padTick();
    wait(.52);
    padTick(0x8000);
    padTick();
    assert(torch);
    padTick(0x8000);
    padTick();
    assert(!torch);
    padTick(0x10);
    padTick();
    assert(mode == PAUSE && rumble().len() == 0);
    padTick(0x10);
    padTick();
    assert(mode == PLAY);
    padTick(0, 0, 0, 0, 0, 25000);
    assert(g.turnSpeed > 0);
    padTick();
    wait(.27);
    aim(DUST1);
    assert(kit.chosen == EMPTY && kit.shown == EMPTY);
    padTick(0, 190);
    padTick();
    wait(1);
    assert(g.pct[DUST1] == 0 && kit.shown == EMPTY);
    padTick(0x200);
    padTick();
    wait(.35);
    assert(kit.shown == SCANNER);
    padTick(0x200);
    padTick();
    wait(.46);
    assert(kit.shown == VACUUM);
    padTick(0, 240);
    padTick(0, 39);
    padTick();
    wait(.95);
    assert(done(DUST1) && kit.chosen == VACUUM);
    look(jobs[SIX].p, .7f);
    assert(g.aim == -1);
    Input test = {};
    test.use = true;
    tick(test);
    tick();
    assert(amps() == 0);
    approach(-1.55, 4.66);
    aim(SIX);
    wait(.33);
    assert(body.reach[SIX] > .94f && amps() == 0);
    save("build/ready.ppm");
    padTick(0, 230);
    padTick(0, 33);
    padTick(0, 209);
    padTick();
    assert(amps() == 6 && body.engaged == SIX);
    V pos = g.pos;
    float yaw = g.yaw;
    Input turn = {};
    turn.dx = 44;
    turn.x = .7;
    tick(turn);
    assert(g.yaw > yaw + .09f && (g.pos - pos).len() > .0001f);
    wait(.35);
    assert(amps() == 6 && body.engaged < 0 && kit.shown == VACUUM);
    padTick(0x20);
    padTick();
    wait(.46);
    assert(kit.open);
    controller = false;
    Input mouse = {};
    mouse.dx = 169;
    tick(mouse);
    assert(kit.cursor == 2);
    mouse = {};
    mouse.click = mouse.use = true;
    tick(mouse);
    wait(.55);
    assert(kit.shown == BRUSH);
    puts("Inventory, RT hysteresis, wrong tool, focus, stow, crouch and pad navigation passed.");
}
void run(int choice) {

    checkpoint = {};
    openPage(ROOT);
    change(TITLE);
    wait(capture ? 1.5 : .1);
    save("build/title.ppm");
    Input b = {};
    b.accept = true;
    tick(b);
    wait(.35);
    assert(mode == PLAY);
    save("build/dock.ppm");
    if (!capture) {
        assert(!enabled(GATE0));
        Input move = {};
        move.z = 1;
        for (int i = 0; i < fps * 4; i++)
            tick(move);
        assert(g.pos.z <= 7.41 && here() == 0);
        b = {};
        b.back = true;
        tick(b);
        assert(mode == PAUSE);
        tick(b);
        assert(mode == PLAY);
        newShift();
        tick();
        quality = 0;
        save("build/eco.ppm");
        quality = 2;
    }
    if (!capture && choice == 1) {
        walk(4.63);
        inventoryTests();
        newShift();
        wait(.4);
        pressTool(ARC);
        aim(DUST1);
        assert(arc.target == -1);
        Input miss = {};
        miss.use = true;
        tick(miss);
        assert(arc.flash > 0 && arc.hit < 0);
        wait(1);
        assert(!arc.fixed[0] && !arc.fixed[1] && !arc.fixed[2] && !done(DUST1));
        repair(0);
        assert(!restored(0) && !done(DUST1) && amps() == 0);
        newShift();
        wait(.4);
    }
    b = {};
    b.scan = true;
    tick(b);
    wait(1.4);
    save("build/scan2.ppm");
    b = {};
    b.kit = true;
    tick(b);
    wait(1.37);
    b = {};
    b.plus = true;
    tick(b);
    wait(.36);
    b = {};
    b.use = true;
    tick(b);
    wait(.68);
    assert(kit.chosen == VACUUM);
    work(DUST1);
    walk(2.58);
    work(DUST2);
    walk(4.73);
    work(DUST3);
    pressTool(EMPTY);
    look(jobs[TEN].p, .72);
    approach(-1.55, 4.78);
    if (!capture)
        work(SIX);
    work(TEN);
    work(FOURTEEN);
    if (!capture) {
        assert(amps() == 30 && !restored(0));
        work(SIX);
    }
    assert(amps() == 24 && !restored(0));
    look({0, 1.4, 8}, .78);
    approach(0, 5.36);
    repair(0);
    assert(amps() == 24 && restored(0));
    auto openGate = [&](int r) {
        float z = r * 8 + (r == 2 ? 7.02f : 6.68f);
        approach(1.52, z);
        assert(!g.door[r]);
        work(GATE0 + r, .25);
        wait(1.7);
        assert(g.door[r] > .99);
        approach(0, z);
    };
    openGate(0);
    look({0, 1.4, 8}, .65);
    wait(1.24);
    walk(9.22);
    save("build/air.ppm");
    walk(12.37);
    if (!capture) {
        look(jobs[FILTER1].p, .6);
        assert(g.aim != FILTER1);
    }
    approach(-1.33, 12.64);
    if (!capture) {
        work(COVER);
        assert(!done(COVER) && !enabled(FILTER2));
        pressTool(DRIVER);
        work(COVER, .36);
        assert(!done(COVER) && g.runningTask == COVER);
        pressTool(EMPTY);
        assert(g.runningTask == -1 && !done(COVER));
    }
    pressTool(DRIVER);
    work(COVER);
    wait(.55f);
    assert(done(COVER) && enabled(FILTER2));
    if (!capture) {
        pressTool(VACUUM);
        work(FILTER1);
        assert(g.pct[FILTER1] == 0);
    }
    pressTool(BRUSH);
    work(FILTER1);
    work(FILTER2);
    work(FILTER3);
    pressTool(EMPTY);
    approach(-1.56, 12.64);
    work(CASSETTE);
    assert(done(CASSETTE));
    approach(1.38, 12.61);
    pressTool(WRENCH);
    work(FITTING);
    assert(done(FITTING));
    pressTool(EMPTY);
    look(jobs[VALVE].p, .96);
    approach(1.25, 11.10);
    if (!capture) {
        aim(VALVE);
        wait(.26);
        assert(body.reach[VALVE] > .95f);
        Input on = {};
        on.use = true;
        for (int i = 0; i < 8; i++)
            tick(on);
        assert(g.valveHeld && g.pct[VALVE] > .12f);
        float angle = g.yaw;
        on.dx = 6;
        tick(on);
        assert(g.dragging && g.yaw == angle);
        tick();
        assert(!g.valveHeld && !done(VALVE) && g.pct[VALVE] > .12f);
        float partial = g.pct[VALVE];
        approach(.46, 11.10);
        assert(!inReach(VALVE) && g.pct[VALVE] == partial);
        approach(1.25, 11.1);
        work(VALVE, .93f);
    } else
        work(VALVE, 1.25);
    assert(done(VALVE) && valveSetting() >= .55f && valveSetting() <= .79f);
    approach(-1.84, 14.62);
    work(PLUG);
    assert(done(PLUG) && !linked());
    look({0, 1.46, 16}, .73);
    approach(0, 12.36);
    repair(1);
    assert(restored(1) && linked());
    if (!capture) {
        checkpoint.store();
        Profile disk = {};
        disk.save(false);
        // The browser importer consumes the same 84-byte profile as
        // Windows. Use the shift played above as a cross-host fixture.
        static_assert(sizeof(Profile) == 84);
        FILE *fixture = fopen("build/airplant.dat", "wb");
        assert(fixture);
        size_t written = fwrite(&disk, sizeof disk, 1, fixture);
        fclose(fixture);
        assert(written == 1);
        newShift();
        assert(!linked());
        assert(disk.load());
        checkpoint.resume();
        wait(.32);
        assert(linked() && done(CASSETTE) && restored(1) && g.door[0] == 1);
        approach(0, 12.36);
    }
    // Read the recovered carrier from the dock over the repaired network.
    look({0, 1.44, 7.4}, .82);
    approach(0, 6.85);
    approach(2.08, 6.69);
    look({2.39, 1.52, 7.39}, .7);
    wait(.3);
    assert(g.aim == TERM0);
    Input key = {};
    key.use = true;
    tick(key);
    wait(.43);
    assert(g.page[0] == 1);
    save("build/network.ppm");
    if (!capture) {
        tick(key);
        wait(.46);
        assert(g.page[0] == 2);
        save("build/log.ppm");
        tick(key);
        wait(.46);
        assert(g.page[0] == 0);
    }
    approach(0, 6.85);
    look({0, 1.53, 16}, 1);
    walk(13.42);
    openGate(1);
    look({0, 1.4, 16}, .61);
    wait(1.2);
    walk(17.05);
    save("build/ops.ppm");
    assert(!enabled(RADIO) && !enabled(GARDEN));
    walk(20.11);
    look(jobs[RELAY].p, .62);
    approach(1.70, 20.36);
    aim(RELAY);
    wait(.27);
    save("build/lever.ppm");
    assert(kit.shown == EMPTY);
    b = {};
    b.click = b.use = true;
    tick(b);
    tick();
    wait(.19);
    save("build/pulling.ppm");
    wait(.85);
    assert(done(RELAY) && kit.chosen == EMPTY);
    save("build/lever-down.ppm");
    repair(2);
    assert(!enabled(RADIO) && enabled(TUNE));
    approach(1.43, 19.15);
    for (int i = 0; i < carrier; i++) {
        work(TUNE);
        wait(.31);
        assert(g.channel == i + 1);
    }
    assert(enabled(RADIO) && enabled(GARDEN));
    save("build/carrier.ppm");
    look({0, 1.48, 24}, .43);
    int module = choice == 1 ? GARDEN : RADIO;
    look(jobs[module].p, .73);
    approach(-1.48, jobs[module].p.z);
    aim(module);
    wait(.26);
    save("build/module.ppm");
    b = {};
    b.click = b.use = true;
    tick(b);
    tick();
    assert(!enabled(GARDEN) && !enabled(RADIO));
    wait(.07);
    save("build/push.ppm");
    wait(.65);
    look(jobs[module].p + Y * .68, .54);
    wait(1);
    assert(g.choice == choice);
    assert(!enabled(GARDEN) && !enabled(RADIO));
    look({0, 1.6, 24}, .63);
    approach(0, 23);
    openGate(2);
    wait(1.3);
    walk(25.12);
    save(choice == 1 ? "build/garden.ppm" : "build/radio.ppm");
    assert(!enabled(START));
    approach(-1.28, 25.98);
    work(COMMISSION);
    assert(enabled(START));
    approach(0, 26.28);
    walk(28.03);
    approach(0, 28.49);
    aim(START);
    wait(.23);
    b = {};
    b.click = b.use = true;
    tick(b);
    tick();
    wait(.07);
    save("build/power.ppm");
    wait(.65);
    look(jobs[START].p + Y * .39, .54);
    wait(1.38);
    assert(stage() == 4 && mode == PLAY);
    if (!capture) {
        checkpoint.store();
        assert(checkpoint.valid());
        Checkpoint corrupt = checkpoint;
        corrupt.items[0] = corrupt.items[1];
        assert(!corrupt.valid());
    }
    wait(1.9);
    save("build/end.ppm");
    b = {};
    b.accept = true;
    tick(b);
    assert(mode == PLAY);
    look({0, 1.85f, 32}, .75);
    wait(.68);
    save("build/window.ppm");
    if (capture)
        return;
    approach(0, 25.28);
    look({0, 1.45f, 30}, .8);
    wait(.23);
    save(choice == 1 ? "build/greenon.ppm" : "build/radio-on.ppm");
    look({0, 1.5f, 24}, .85);
    b = {};
    b.z = 1;
    for (int i = 0; i < fps * 3; i++)
        tick(b);
    assert(here() == 2);
    assert(done(START));
    approach(0, 22.87f);
    approach(2.06, 22.68);
    look({2.39, 1.55, 23.39}, .8);
    wait(.3);
    assert(g.aim == TERM2);
    while (g.page[2] != 2) {
        int prev = g.page[2];
        tick(key);
        wait(.46);
        assert(g.page[2] != prev);
    }
    save(choice == 1 ? "build/earthrx.ppm" : "build/earthrf.ppm");
    checkpoint.resume();
    wait(.4);
    assert(stage() == 4 && g.choice == choice && here() == 3);
    printf("Completed branch %d, returned to operations and resumed the finished shift.\n", choice);
}
void displayTests() {
    checkpoint = {};
    openPage(ROOT);
    change(TITLE);
    Input b = {};
    b.mx = (menuX() + menuWidth() - .5f) * H / 720;
    b.my = (menuTop() + rowHeight * 1.5f) * H / 720;
    b.click = true;
    tick(b);
    assert(page == SETTINGS && selection == 0);
    save("build/settings.ppm");
    b = {};
    assert(quality == 2);
    b.plus = true;
    tick(b);
    assert(quality == 0);
    tick(b);
    assert(quality == 1);
    tick(b);
    assert(quality == 2);
    setting(1, 1);
    assert(renderLimit == 1);
    setting(1, -1);
    setting(2, 1);
    assert(full);
    setting(2, 1);
    setting(4, 1);
    assert(fov == 70);
    setting(4, -1);
    setting(6, -1);
    assert(analog < 1);
    setting(6, 1);
    setting(7, -1);
    assert(volume < .8f);
    setting(7, 1);
    b = {};
    b.back = true;
    tick(b);
    assert(page == ROOT);
    b = {};
    b.next = true;
    tick(b);
    tick(b);
    b = {};
    b.accept = true;
    tick(b);
    assert(page == GUIDE);
    save("build/controls.ppm");
    tick(b);
    assert(page == ROOT);
    b = {};
    b.next = true;
    tick(b);
    b = {};
    b.prev = true;
    tick(b);
    b = {};
    b.accept = true;
    tick(b);
    assert(mode == PLAY);
    for (int j = 0; j < 8; j++)
        resolution.sample(16.6);
    assert(resolution.height(720) == 720);
    for (int j = 0; j < 180; j++)
        resolution.sample(1000.f / 30);
    assert(resolution.height(1080) == 720);
    // Exercise a Full HD display without confusing timing inputs with a benchmark.
    int oldH = H;
    H = 1080;
    Resolution display;
    for (int j = 0; j < 540; j++)
        display.sample(16.67f);
    assert(display.height(1080) == 1080);
    for (int j = 0; j < 160; j++)
        display.sample(50);
    assert(display.height(1080) == 480);
    for (int j = 0; j < 500; j++)
        display.sample(16);
    assert(display.height(1080) == 480);
    H = oldH;
    for (int j = 0; j < 160; j++)
        resolution.sample(55);
    assert(resolution.height(720) == 480);
    save("build/adaptive.ppm");
    bool direct = targets.enabled;
    targets.enabled = false;
    save("build/compatibility.ppm");
    targets.enabled = direct;
    assert(rh == 480);
    for (int j = 0; j < 1200; j++)
        resolution.sample(16);
    assert(resolution.height(720) == 720);
    save("build/fine.ppm");
    assert(rh == 720);
    FrameMeter probe;
    for (int i = 0; i < 31; i++)
        probe.add(1000.f / 30);
    assert(fabsf(probe.rate - 30.f) < .01f);
    b.stats = true;
    tick(b);
    assert(meter.visible);
    save("build/meter.ppm");
    tick(b);
    assert(!meter.visible);
    b.stats = false;
    b = {};
    b.pause = true;
    tick(b);
    assert(mode == PAUSE);
    save("build/paused.ppm");
    b = {};
    b.mx = (menuX() + 45) * H / 720;
    b.my = (menuTop() + rowHeight * 3.5f) * H / 720;
    b.click = true;
    tick(b);
    assert(mode == TITLE && running && checkpoint.valid());
    b = {};
    b.accept = true;
    tick(b);
    assert(mode == PLAY);
    quality = 2;
    resolution = {};
    puts("Menu hit regions, pause and adaptive Fine resolution passed.");
}
// Keep the raster fixed during a sample. Include a pixel readback to
// account for queued draws and the upscale to the actual display size.
void benchmark(bool fine) {
    const char *views[] = {"sealed dock", "open corridor", "air plant"};
    for (int preset = 0; preset < (fine ? 2 : 3); ++preset) {
        quality = fine ? 2 : preset == 2 ? 1 : 0;
        renderLimit = fine ? (preset == 0 ? 4 : 2) : (preset == 0 ? 1 : 0);
        for (int view = 0; view < (fine ? 3 : 2); ++view) {
            newShift();
            validHistory = false;
            if (view) {
                for (float &v : g.pct)
                    v = 1;
                // The 6 A auxiliary would overload the bus and make stage()
                // cull every room after the dock, including the air plant.
                g.pct[SIX] = g.pct[RADIO] = 0;
                g.choice = 1;
                g.dial = g.channel = carrier;
                g.valveSet = .65f;
                g.shutter = 1;
                for (bool &v : arc.fixed)
                    v = true;
                for (float &v : g.door)
                    v = 1;
                for (float &v : g.power)
                    v = 1;
                assert(amps() == 24 && stage() == 4);
            }
            if (view == 2) {
                g.pos.z = 11.4f;
                g.yaw = 1.4f;
            }
            auto frame = []() {
                tick();
                render();
                glReadPixels(0, 0, 1, 1, RGB, 5121, buf);
            };
            for (int i = 0; i < 8; i++)
                frame();
            auto start = std::chrono::steady_clock::now();
            constexpr int samples = 30;
            for (int i = 0; i < samples; i++)
                frame();
            double ms = std::chrono::duration<double>(std::chrono::steady_clock::now() - start).count() *
                        1000 / samples;
            printf("%s %dp -> %dp, %s: %.2f ms/frame, %.2f fps\n", presets[quality], rh, H, views[view], ms,
                   1000 / ms);
            assert(!glGetError());
            fflush(stdout);
        }
    }
}
void audioTests() {
    static_assert(NSOUNDS < 32, "event mask");
    newShift();
    tick();
    int16_t samples[2048];
    MixState silent = {};
    for (int sound = 0; sound < NSOUNDS; sound++) {
        Mixer reference = {}, test = {};
        reference.init();
        test.init();
        MixState audio = gather(true);
        audio.events = 0;
        int16_t base[2048];
        bool heard = false;
        for (int i = 0; i < 18; i++) {
            reference.buffer(base, 1024, audio);
            audio.events = i == 0 ? 1u << sound : 0;
            test.buffer(samples, 1024, audio);
            audio.events = 0;
            if (memcmp(base, samples, sizeof base))
                heard = true;
        }
        assert(heard);
    }
    Mixer mute = {};
    mute.init();
    mute.buffer(samples, 1024, silent);
    for (auto v : samples)
        assert(!v);
    puts("Every sound event changes PCM output. Muted start is silent.");
    change(TITLE);
}
int main(int argc, char **argv) {
    bool fine = argc > 1 && !strcmp(argv[1], "bench-fine");
    bool measure = fine || (argc > 1 && !strcmp(argv[1], "bench"));
    if (measure) {
        W = fine ? 1920 : 960;
        H = fine ? 1080 : 540;
    }
    capture = argc > 1 && !strcmp(argv[1], "record");
    if (capture) {
        fps = 20;
        W = 960;
        H = 540;
        movie = popen("ffmpeg -y -v error -f rawvideo -pixel_format rgb24 -video_size 960x540 -framerate 20 "
                      "-i - -vcodec libx264 -preset veryfast -crf 16 -pix_fmt yuv420p build/game.mp4",
                      "w");
        sound = fopen("build/audio.s16", "wb");
    }
    buf = new B[W * H * 3];
    dt = 1.f / fps;
    if (SDL_Init(32))
        fail(SDL_GetError());
    SDL_GL_SetAttribute(6, 24);
    auto win = SDL_CreateWindow("Test", 0, 0, W, H, 10);
    if (!win || !SDL_GL_CreateContext(win))
        fail(SDL_GetError());
    initRenderer();
    buildStation();
    mixer.init();
    printf("Render device %s\n", glGetString(7937));
    fflush(stdout);
    if (measure) {
        benchmark(fine);
        return 0;
    }
    if (!capture) {
        audioTests();
        displayTests();
    }
    run(1);
    if (capture) {
        pclose(movie);
        fclose(sound);
        printf("Recorded %d frames.\n", frames);
    } else {
        run(2);
        const int rates[] = {15, 30, 60};
        for (int hz : rates) {
            fps = hz;
            dt = 1.f / fps;
            printf("Simulating controller at %d fps. ", hz);
            padRoute();
        }
    }
    return 0;
}
