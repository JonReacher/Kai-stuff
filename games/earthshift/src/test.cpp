#include "interface.h"
#include "audio.h"
#include "pad.h"
#include <assert.h>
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
        padTick();
        if (job == VALVE) {
            idle(1.17f);
            padTick(0, 221);
            padTick();
            idle(.46f);
        } else
            idle(jobs[job].seconds + (needed(job) == EMPTY ? 1.18f : .13f));
        assert(done(job));
    };
    auto zap = [&](int r) {
        assert(kit.shown == EMPTY && !arc.fixed[r] && !restored(r));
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
    idle(1.74);
    walkTo(12.37);
    assert(kit.chosen == EMPTY);
    padLook(jobs[FILTER1].p);
    padTick(0, 240);
    padTick();
    idle(1.4);
    assert(!done(FILTER1) && kit.shown == EMPTY);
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
    approach(1.25, 11.1, true);
    useRT(VALVE);
    approach(0, 12.36, true);
    zap(1);
    idle(1.74);
    walkTo(20.11);
    assert(kit.chosen == EMPTY);
    approach(1.70, 20.36, true);
    useRT(RELAY);
    zap(2);
    assert(kit.chosen == EMPTY);
    approach(-1.48, 20.94, true);
    useRT(RADIO);
    approach(0, 21.06, true);
    idle(1.74);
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
        quality = 1;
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
    look({0, 1.4, 8}, .65);
    wait(1.24);
    walk(9.22);
    save("build/air.ppm");
    walk(12.37);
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
    look(jobs[VALVE].p, .96);
    approach(1.25, 11.10);
    if (!capture) {
        aim(VALVE);
        wait(.26);
        assert(body.reach[VALVE] > .95f);
        Input on = {};
        on.use = true;
        tick(on);
        tick();
        wait(.41);
        assert(g.valveHeld && g.pct[VALVE] > .17f);
        float angle = g.yaw;
        Input freeLook = {};
        freeLook.dx = 57;
        tick(freeLook);
        assert(g.yaw > angle + .1f && g.valveHeld);
        approach(.46, 11.10);
        assert(!g.valveHeld && !done(VALVE) && g.pct[VALVE] == 0);
        approach(1.25, 11.10);
        work(VALVE, .25);
        assert(!restored(1) && g.pct[VALVE] == 0);
    }
    work(VALVE, 1.31);
    assert(done(VALVE) && valveSetting() >= .55f && valveSetting() <= .79f);
    look({0, 1.46, 16}, .73);
    approach(0, 12.36);
    repair(1);
    assert(restored(1));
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
    assert(enabled(RADIO) && enabled(GARDEN));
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
    approach(0, 21.11);
    wait(1.3);
    walk(25.12);
    save(choice == 1 ? "build/garden.ppm" : "build/radio.ppm");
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
    look({0, 1.5f, 24}, .85);
    b = {};
    b.z = 1;
    for (int i = 0; i < fps * 3; i++)
        tick(b);
    assert(here() == 2);
    printf("Completed branch %d and returned to operations.\n", choice);
}
void displayTests() {
    change(TITLE);
    Input b = {};
    b.mx = (menuX() + menuWidth() - .5f) * H / 720;
    b.my = (menuTop() + rowHeight * 1.5f) * H / 720;
    b.click = true;
    tick(b);
    assert(selection == 1 && quality == 2);
    b = {};
    b.prev = true;
    tick(b);
    b = {};
    b.accept = true;
    tick(b);
    assert(mode == PLAY);
    for (int j = 0; j < 8; j++)
        resolution.sample(16.6);
    assert(resolution.step == 0);
    for (int j = 0; j < 160; j++)
        resolution.sample(55);
    assert(resolution.height(720) == 480);
    save("build/adaptive.ppm");
    assert(rh == 480);
    for (int j = 0; j < 1200; j++)
        resolution.sample(16);
    assert(resolution.step == 0);
    save("build/fine.ppm");
    assert(rh == 720);
    b = {};
    b.pause = true;
    tick(b);
    assert(mode == PAUSE);
    save("build/paused.ppm");
    b = {};
    b.mx = (menuX() + 45) * H / 720;
    b.my = (menuTop() + rowHeight * 7.5f) * H / 720;
    b.click = true;
    tick(b);
    assert(mode == TITLE && running);
    quality = 1;
    resolution = {};
    puts("Menu hit regions, pause and adaptive Fine resolution passed.");
}
int main(int argc, char **) {
    capture = argc > 1;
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
    if (!capture)
        displayTests();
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
}
