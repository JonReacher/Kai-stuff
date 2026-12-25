#include "interface.h"
#include "audio.h"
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
const unsigned char *pixels() {
    static B img[1536 * 1024 * 3];
    FILE *f = fopen("build/mare.rgb", "rb");
    if (!f || fread(img, 1, sizeof img, f) != sizeof img)
        fail("Run sh check.sh first");
    fclose(f);
    return img;
}
void captureMouse(bool on) {
    mouseLock = on;
}
void toggleFull() {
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
    int16_t pcm[4096];
    int n = RATE / fps;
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
    look(jobs[task].p,
         .38f + fabsf(g.yaw - atan2f(jobs[task].p.x - g.pos.x, jobs[task].p.z - g.pos.z)) * .26f);
    if (g.aim != task) {
        fprintf(stderr, "Aimed at %d got %d from %.2f %.2f\n", task, g.aim, g.pos.x, g.pos.z);
        exit(1);
    }
}
void work(int task, float hold = -1) {
    aim(task);
    int n = hold > 0 ? int(hold * fps) : int(jobs[task].seconds * fps) + 2;
    for (int j = 0; j < n; j++) {
        Input b = {};
        b.use = true;
        tick(b);
        if (j == n / 2 && !capture) {
            if (task == VALVE)
                save("build/wheel.ppm");
            if (task == DUST1)
                save("build/tool.ppm");
            if (task == TEN)
                save("build/switch.ppm");
        }
    }
    tick();
}
// A flat source must stay uniform at the center and edges as the clock advances.
void checkCamera() {
    int oldQuality = quality;
    float oldTime = clockS;
    glClearColor(.25f, .25f, .25f, 1);
    for (quality = 0; quality < 3; quality++) {
        int reference = -1;
        for (int frame = 0; frame < 2; frame++) {
            clockS = frame * .17f;
            beginWorld(g.power, false, 0);
            post(0);
            glReadPixels(0, 0, W, H, RGB, 5121, buf);
            if (!frame)
                reference = buf[(H / 2 * W + W / 2) * 3];
            assert(reference > 0 && reference < 255);
            for (int i = 0; i < W * H; i++)
                assert(abs(buf[i * 3] - reference) <= 1);
        }
    }
    glClearColor(.008, .012, .019, 1);
    quality = oldQuality;
    clockS = oldTime;
    puts("Camera uniformity passed at all three quality settings.");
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
    work(DUST1);
    walk(2.58);
    work(DUST2);
    walk(4.73);
    work(DUST3);
    if (!capture)
        work(SIX);
    work(TEN);
    work(FOURTEEN);
    if (!capture) {
        assert(amps() == 30 && !restored(0));
        work(SIX);
    }
    assert(amps() == 24 && restored(0));
    look({0, 1.4, 8}, .65);
    wait(1.24);
    walk(9.22);
    save("build/air.ppm");
    walk(12.37);
    work(FILTER1);
    work(FILTER2);
    work(FILTER3);
    if (!capture) {
        work(VALVE, .25);
        assert(!restored(1) && g.pct[VALVE] == 0);
    }
    work(VALVE, 1.32);
    assert(restored(1));
    look({0, 1.4, 16}, .61);
    wait(1.2);
    walk(17.05);
    save("build/ops.ppm");
    assert(!enabled(RADIO) && !enabled(GARDEN));
    walk(20.11);
    work(RELAY);
    assert(enabled(RADIO) && enabled(GARDEN));
    look({0, 1.48, 24}, .43);
    work(choice == 1 ? GARDEN : RADIO);
    assert(g.choice == choice);
    assert(!enabled(GARDEN) && !enabled(RADIO));
    look({0, 1.6, 24}, .63);
    wait(1.3);
    walk(25.12);
    save(choice == 1 ? "build/garden.ppm" : "build/radio.ppm");
    walk(28.03);
    work(START);
    assert(stage() == 4 && mode == RECEIPT);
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
        checkCamera();
    run(1);
    if (capture) {
        pclose(movie);
        fclose(sound);
        printf("Recorded %d frames.\n", frames);
    } else
        run(2);
}
