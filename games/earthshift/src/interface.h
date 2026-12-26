#pragma once
#include "station.h"
bool full = false, saveFailed = false;
const V paper = rgb(0xedf4f8), accent = rgb(0x8ac8e0), soft = rgb(0xb2c4c7), bg = rgb(0x060e14);
float span() {
    return 720 * aspect;
}
void rect(float x, float y, float w, float h, V col, float alpha = 1, int m = 0) {
    plane({x + w * .5f, y + h * .5f, alpha}, X * w, -Y * h, col, m);
}
void text(float x, float y, const char *s, float size, V color = paper, int font = 0, float spacing = 0,
          float anchor = 0, float alpha = 1) {
    letters({x, y, alpha}, X, -Y, s, color, font, size, spacing, anchor);
}
#include "checkpoint.h"
enum Page { ROOT, SETTINGS, GUIDE, RESET };
Page page = ROOT;
const char *presets[] = {"ECO", "BALANCED", "FINE"};
const float rowHeight = 39;
float menuX() {
    return span() * .085f;
}
float menuTop() {
    return page == SETTINGS ? 186 : page == GUIDE ? 590 : 294;
}
float menuWidth() {
    return lo(452, span() * .82f);
}
int menuRows() {
    return page == ROOT       ? (mode == PAUSE || checkpoint.valid() ? 5 : 4)
           : page == SETTINGS ? 10
           : page == GUIDE    ? 1
                              : 2;
}
void openPage(Page next) {
    page = next;
    selection = 0;
}
void setting(int n, int sign) {
    switch (n) {
    case 0:
        quality = (quality + sign + 3) % 3;
        resolution = {};
        break;
    case 1:
        renderLimit = (renderLimit + sign + 7) % 7;
        resolution = {};
        break;
    case 2:
        toggleFull();
        break;
    case 3:
        sens = clamp(sens + sign * .1f, .25, 2.5);
        break;
    case 4:
        fov = int(clamp(fov + sign * 2, 54, 88));
        break;
    case 5:
        bobScale = clamp(bobScale + sign * .1f);
        reduced = bobScale < .3f;
        break;
    case 6:
        analog = clamp(analog + sign * .125f, 0, 1.5);
        break;
    case 7:
        volume = clamp(volume + sign * .1f);
        break;
    case 8:
        vibration = !vibration;
        break;
    }
    play(TICK);
}
// The optional readout uses real presentation intervals, independent of
// the simulation timestep and its clamp for stalls or a window drag.
struct FrameMeter {
    bool visible = false;
    int frames = 0;
    float elapsed = 0, rate = 0;
    void add(float ms) {
        if (ms <= 0)
            return;
        elapsed += ms;
        frames++;
        if (elapsed >= 1000) {
            rate = frames * 1000.f / elapsed;
            elapsed = 0;
            frames = 0;
        }
    }
    void draw() {
        if (!visible)
            return;
        char msg[96];
        if (rate > 0)
            snprintf(msg, sizeof msg, "%s  %dP  %.1f FPS", presets[quality], rh, rate);
        else
            snprintf(msg, sizeof msg, "%s  %dP  ...", presets[quality], rh);
        glEnable(BLEND);
        glBlendFunc(770, 771);
        use(hudP);
        bind(0, fontT);
        uni("span", span());
        float w = width(msg, 1, 15, 0) + 24;
        rect(span() - w - 14, 14, w, 30, bg, .88f);
        text(span() - 26, 34, msg, 15, paper, 1, 0, 1);
        flush();
        glDisable(BLEND);
    }
} meter;
void controls() {
    if (in.stats)
        meter.visible = !meter.visible;
    aspect = float(W) / H;
    if (in.full)
        toggleFull();
    if (in.preset)
        setting(0, 1);
    if (in.pause || (in.back && !(mode == PLAY && kit.open))) {
        if (mode == PLAY) {
            change(PAUSE);
            openPage(ROOT);
        } else if (page != ROOT)
            openPage(ROOT);
        else if (mode == PAUSE)
            change(PLAY);
        else
            selection = menuRows() - 1;
        in.use = in.click = in.accept = false;
        return;
    }
    if (mode == PLAY)
        return;
    int n = menuRows(), sel = selection;
    if (in.prev)
        sel = (sel + n - 1) % n;
    if (in.next)
        sel = (sel + 1) % n;
    bool over = false;
    float x = in.mx * 720 / H - menuX(), y = in.my * 720 / H - menuTop();
    if ((in.move || in.click) && x >= 0 && x <= menuWidth() && y >= 0 && y < rowHeight * n) {
        sel = int(y / rowHeight);
        over = true;
    }
    if (selection != sel) {
        selection = sel;
        play(TICK);
    }
    if (page == SETTINGS && (in.minus || in.plus) && sel < 9)
        setting(sel, in.plus ? 1 : -1);
    if (!(in.accept || (over && in.click)))
        return;
    play(CLICK);
    if (page == GUIDE || (page == SETTINGS && sel == 9)) {
        openPage(ROOT);
        return;
    }
    if (page == SETTINGS) {
        setting(sel, in.click && x < menuWidth() * .68 ? -1 : 1);
        return;
    }
    if (page == RESET) {
        openPage(ROOT);
        if (sel == 1) {
            checkpoint = {};
            newShift();
        }
    } else if (sel == 0) {
        if (mode == PAUSE)
            change(PLAY);
        else if (checkpoint.valid())
            checkpoint.resume();
        else
            newShift();
    } else if (sel == 1)
        openPage(SETTINGS);
    else if (sel == 2)
        openPage(GUIDE);
    else if (sel == n - 1)
        running = false;
    else if (mode == PAUSE) {
        checkpoint.store();
        change(TITLE);
        g = {};
        torch = false;
    } else
        openPage(RESET);
    if (mode == PLAY)
        in.use = in.click = false;
}
// A crescent cut by the relay's orbital track.
void insignia(float x, float y, float r) {
    V aqua = rgb(0x049fc6);
    rect(x - 1, y - r * 1.38, 1.2, r * 2.76, aqua, .85);
    x += r * 1.17;
    for (int i = -40; i <= 40; i++) {
        float v = i / 40.5f;
        float w = sqrtf(1 - v * v) * r;
        float h = (i > 9 && i % 6 < 2) ? .004f : .030f;
        rect(x - w, y + r * v, 2 * w, r * h, aqua, .965);
    }
    for (int j = 0; j < 72; j++) {
        float t = PI * .35f + j * .038;
        float dx = r * 1.19 * cosf(t);
        rect(x + dx, y - dx * .56 + r * .23f * sinf(t), 1.85, 1.8, rgb(0x082c3d));
    }
    rect(x + r * .91 - 1, y - r * .92 - 6, 2, 12, aqua);
    rect(x + r * .91 - 6, y - r * .92 - 1, 12, 2, aqua);
}
void menu() {
    float x = menuX() + 16, edge = menuX() + menuWidth() - 16;
    const char *brand = mode == TITLE ? "EARTHSHIFT" : "PAUSED";
    float size = lo(57, (span() - x - 85) / 6.8f);
    rect(menuX() - 18, 43, menuWidth() + 36, 627, bg, .43);
    text(x - 2, 111, brand, size, paper, 0, .65);
    insignia(x + width(brand, 0, size, .65) + 14, 91, 25);
    text(x, 150, "LUNAR RELAY   /   09", 17, accent, 1, 1);
    text(edge, 150,
         page == SETTINGS ? "SETTINGS"
         : page == GUIDE  ? "CONTROLS"
                          : "SERVICE",
         16, soft, 1, .6, 1);
    rect(menuX() + 15, 164, menuWidth() - 30, 1, soft, .55);
    const char *opts[10] = {mode == PAUSE        ? "RESUME"
                            : checkpoint.valid() ? "CONTINUE"
                                                 : "BEGIN SHIFT",
                            "SETTINGS", "CONTROLS",
                            mode == PAUSE        ? "SAVE AND END SHIFT"
                            : checkpoint.valid() ? "NEW SHIFT"
                                                 : "QUIT",
                            "QUIT"};
    char values[10][28] = {};
    if (page == SETTINGS) {
        const char *labels[] = {"GRAPHICS", "RENDER LIMIT", "DISPLAY", "LOOK SPEED", "VERTICAL FOV",
                                "HEAD BOB", "VHS / CRT",    "VOLUME",  "VIBRATION",  "BACK"};
        for (int i = 0; i < 10; i++)
            opts[i] = labels[i];
        strcpy(values[0], presets[quality]);
        if (renderLimit)
            snprintf(values[1], 28, "%dP", limits[renderLimit]);
        else
            strcpy(values[1], "AUTO");
        strcpy(values[2], full ? "FULLSCREEN" : "WINDOWED");
        snprintf(values[3], 28, "%d%%", int(sens * 100 + .5f));
        snprintf(values[4], 28, "%d DEG", fov);
        snprintf(values[5], 28, "%d%%", int(bobScale * 100 + .5f));
        snprintf(values[6], 28, "%d%%", int(analog * 100 + .5f));
        snprintf(values[7], 28, "%d%%", int(volume * 100 + .5f));
        strcpy(values[8], vibration ? "ON" : "OFF");
        text(x, 627, "LEFT / RIGHT   ADJUST", 15, soft, 1, .3);
    } else if (page == GUIDE) {
        opts[0] = "BACK";
        const char *actions[] = {"WALK / LOOK", "FAST / CROUCH", "OPERATE", "FOCUS",     "CASE", "MOVE TOOL",
                                 "CYCLE",       "SCANNER",       "STOW",    "SUIT LAMP", "PAUSE"};
        const char *kb[] = {"WASD / MOUSE",
                            "SHIFT / C",
                            "CLICK OR DRAG",
                            "RIGHT CLICK",
                            "TAB",
                            "RIGHT CLICK",
                            "1-6 / WHEEL",
                            "Q",
                            "R",
                            "F",
                            "ESC"};
        const char *pad[] = {"L / R STICK", "LS / RS", "RT + R STICK", "LT", "VIEW", "X", "LB / RB", "X",
                             "B",           "Y",       "MENU"};
        for (int i = 0; i < 11; i++) {
            text(x, 205 + i * 32, actions[i], 18, soft, 1);
            text(edge, 205 + i * 32, controller ? pad[i] : kb[i], 18, paper, 1, 0, 1);
        }
        text(x, 555, "VALVE   HORIZONTAL     LEVER   DOWN", 15, accent, 1);
        if (!controller)
            text(x, 578, "F3   FRAME RATE AND RENDER HEIGHT", 15, soft, 1);
    } else if (page == RESET) {
        text(x, 232, "REPLACE SAVED SHIFT?", 24, porcelain, 1);
        opts[0] = "KEEP SAVE";
        opts[1] = "BEGIN NEW SHIFT";
    } else {
        text(x, 231,
             mode == PAUSE        ? labels[here()]
             : checkpoint.valid() ? "SHIFT ON FILE"
                                  : "MAINTENANCE DIVISION",
             20, paper, 1, .7);
        text(x, 595,
             controller ? "X   SCANNER       VIEW   FIELD CASE" : "Q   SCANNER       TAB   FIELD CASE", 16,
             accent, 1);
        text(x, 625, "READ THE BAY TERMINALS FOR SERVICE DATA", 15, soft, 1);
    }
    if (saveFailed)
        text(x, 659, "CHECK DISK / SAVE FAILED", 15, accent, 1);
    for (int i = 0; i < menuRows(); i++) {
        float y = menuTop() + rowHeight * i;
        bool selected = selection == i;
        if (selected) {
            rect(menuX() + 4, y + 1, menuWidth() - 8, rowHeight - 2, rgb(0xd5e8ef), .96);
            rect(menuX() + 4, y + 1, 5, rowHeight - 2, accent);
        }
        V c = selected ? ink : paper;
        text(x, y + 28, opts[i], 24, c, 3, .83f);
        text(edge, y + 26, values[i], 18, selected ? ink : soft, 1, 0, 1);
    }
}
void render() {
    if (mode == PLAY) {
        renderWorld();
        post();
        meter.draw();
        return;
    }
    validHistory = false;
    // No station geometry or postprocessing passes while idling in a menu.
    aspect = float(W) / H;
    glViewport(0, 0, W, H);
    glDisable(DEPTH);
    glDisable(BLEND);
    use(hudP);
    bind(0, fontT);
    bind(1, backdropT);
    glUniform1i(loc("backdrop"), 1);
    uni("span", span());
    float scale = aspect / (1672.f / 941);
    glUniform2f(loc("crop"), lo(1, scale), lo(1, 1 / scale));
    rect(0, 0, span(), 720, white, 1, 12);
    flush();
    glEnable(BLEND);
    glBlendFunc(770, 771);
    menu();
    flush();
}
