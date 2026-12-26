#pragma once
#include "station.h"
bool full = false;
const V paper = rgb(0xf5f3e8), orange = rgb(0xff9f55), soft = rgb(0xb2c4c7), bg = rgb(0x060e14);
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
const char *presets[] = {"ECO", "BALANCED", "FINE"};
void setting(int n, int sign) {
    if (n == 1)
        quality = (quality + sign + 3) % 3;
    if (n == 2)
        sens = clamp(sens + sign * .15f, .25f, 2.5f);
    if (n == 3)
        muted = !muted;
    if (n == 4)
        toggleFull();
    if (n == 5)
        reduced = !reduced;
    if (n == 6)
        vibration = !vibration;
    play(TICK);
}
float menuX() {
    return span() * .103f;
}
float menuTop() {
    return mode == TITLE ? 294 : 252;
}
float menuWidth() {
    return lo(420, span() * .805f);
}
const float rowHeight = 43;
void controls() {
    aspect = float(W) / H;
    if (in.full)
        toggleFull();
    if (in.preset)
        setting(1, 1);
    if (in.pause || (in.back && !(mode == PLAY && kit.open))) {
        if (mode == PLAY)
            change(PAUSE);
        else if (mode == PAUSE)
            change(PLAY);
        else
            selection = 7;
        in.use = in.click = in.accept = false;
        return;
    }
    if (mode == PLAY)
        return;
    int n = mode == TITLE ? 8 : 9;
    int sel = selection;
    if (in.prev)
        sel = (sel + n - 1) % n;
    if (in.next)
        sel = (sel + 1) % n;
    bool over = false;
    if (in.move || in.click) {
        float x = in.mx * 720 / H - menuX(), y = in.my * 720 / H - menuTop();
        if (x >= 0 && x <= menuWidth() && y >= 0 && y < n * rowHeight) {
            sel = int(y / rowHeight);
            over = true;
        }
    }
    if (sel != selection) {
        play(TICK);
        selection = sel;
    }
    if ((in.minus || in.plus) && sel >= 1 && sel <= 6)
        setting(sel, in.plus ? 1 : -1);
    if (!(in.accept || (in.click && over)))
        return;
    play(CLICK);
    if (sel == 0) {
        if (mode == TITLE)
            newShift();
        else
            change(PLAY);
    } else if (sel == n - 1)
        running = false;
    else if (sel == 7) {
        change(TITLE);
        g = {};
        torch = false;
    } else
        setting(sel, in.click && in.mx * 720 / H - menuX() < menuWidth() * .64f ? -1 : 1);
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
    float x = menuX() + 16;
    float size = lo(54.f, (span() - x - 90) / 6.75f);
    const char *brand = mode == TITLE ? "EARTHSHIFT" : "PAUSED";
    text(x - 2, 119, brand, size, black, 0, .8);
    text(x - 2, 118, brand, size, rgb(0xc2c2c6), 0, .8);
    insignia(x + width(brand, 0, size, .8) + 10, 97, 28);
    const char *opts[] = {"BEGIN SHIFT",   "GRAPHICS",  "LOOK SPEED", "SOUND", "DISPLAY",
                          "CAMERA MOTION", "VIBRATION", "QUIT",       "QUIT"};
    if (mode == PAUSE) {
        opts[0] = "RESUME";
        opts[7] = "END SHIFT";
    }
    char percent[16];
    snprintf(percent, sizeof(percent), "%d%%", int(sens * 100 + .5f));
    const char *values[] = {"",
                            presets[quality],
                            percent,
                            muted ? "OFF" : "ON",
                            full ? "FULLSCREEN" : "WINDOWED",
                            reduced ? "REDUCED" : "FULL",
                            vibration ? "ON" : "OFF",
                            "",
                            ""};
    for (int i = 0; i < (mode == TITLE ? 8 : 9); i++) {
        float y = menuTop() + rowHeight * i;
        bool active = i == selection;
        if (active)
            rect(menuX(), y + 2, menuWidth(), rowHeight - 5, rgb(0x6d6c6e), .68f);
        float sz = lo(28.f, menuWidth() * .079f);
        V c = active ? rgb(0xf4f4f5) : rgb(0xa2a2a6);
        text(x + .9f, y + 32, opts[i], sz, black, 3, .62f);
        text(x, y + 30.8f, opts[i], sz, c, 3, .62f);
        // A little ink spread to retain legibility at 720p.
        text(x + .55f, y + 30.8f, opts[i], sz, c, 3, .62f, 0, .74f);
        float edge = menuX() + menuWidth() - 17;
        text(edge + 1, y + 30, values[i], sz * .79f, black, 3, .8, 1);
        text(edge, y + 29, values[i], sz * .79f, active ? paper : rgb(0xc2c3c6), 3, .8, 1);
    }
}
void render() {
    if (mode == PLAY) {
        renderWorld();
        post();
        return;
    }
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
