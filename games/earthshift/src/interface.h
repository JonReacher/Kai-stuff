#pragma once
#include "station.h"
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
void mark(float x, float y, float r, V c) {
    for (int k = -8; k <= 8; k++) {
        float h = sqrtf(1 - sq(k / 8.65f)) * r;
        float l = k < -1 ? 0 : .35f + .58f * sqrtf(hi(0, 1 - sq((k - 4) / 5.5f)));
        rect(x - h, y + k * r / 8, 2 * h - h * l, r * (k < 0 ? .13f : .078f), c);
    }
}
const char *presets[] = {"Eco   /   480p", "Balanced   /   720p", "Fine   /   1080p"};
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
    return span() * .075f;
}
void controls() {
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
        float x = in.mx * 720 / H - menuX(), y = in.my * 720 / H - 272;
        if (x >= 0 && x <= 365 && y >= 0 && y < n * 36) {
            sel = int(y / 36);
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
        setting(sel, in.click && in.mx * 720 / H - menuX() < 236 ? -1 : 1);
}
void menu() {
    float x = menuX();
    char str[100];
    mark(x + 16, 65, 17, ice);
    text(x + 48, 70, "LUNAR RELAY   /   09", 15, paper, 1, 2.4);
    text(span() - x, 70, mode == TITLE ? "MARE IMBRIUM    /    SECTOR 07" : "ON STANDBY", 14, paper, 1, 1, 1);
    text(x - 4, 190, mode == TITLE ? "EARTHSHIFT" : "PAUSED", 101, paper, 2, 1.5);
    text(x, 229,
         mode == TITLE ? "Lunar maintenance    /    Night shift"
         : done(START) ? "Shift complete. All four bays online."
                       : "Your shift is on hold.",
         18, soft);
    const char *opts[] = {"Begin shift",   "Graphics",  "Look speed", "Sound", "Display",
                          "Camera motion", "Vibration", "Quit",       "Quit"};
    if (mode == PAUSE) {
        opts[0] = "Resume";
        opts[7] = "End shift";
    }
    for (int i = 0; i < (mode == TITLE ? 8 : 9); i++) {
        float y = 272 + i * 36;
        bool active = i == selection;
        rect(x, y, 365, 33, active ? ice : bg, active ? 1 : .65);
        if (active)
            rect(x - 7, y, 3, 33, ice);
        text(x + 14, y + 22, opts[i], 16, active ? bg : paper);
        snprintf(str, sizeof str, "<   %d%%   >", int(sens * 100 + .5));
        const char *val[] = {controller ? "[ A ]" : "[ ENTER ]",
                             presets[quality],
                             str,
                             muted ? "Off" : "On",
                             "Toggle",
                             reduced ? "Reduced" : "Full",
                             vibration ? "On" : "Off",
                             "",
                             ""};
        text(x + 352, y + 22, val[i], 14, active ? bg : soft, 1, 0, 1);
    }
    text(x, 623,
         controller ? "LS / RS  Move / look     RT  Work      LT  Focus      Y  Lamp"
                    : "WASD  Move     Mouse  Look     Click  Work     Right click  Focus",
         14, paper, 1);
    text(x, 649,
         controller ? "View  Kit    X  Scanner    LB / RB  Tools    B  Stow"
                    : "Tab  Kit     Q  Scanner     Wheel  Tools     R  Stow     F  Lamp",
         14, paper, 1);
    text(x, 675, "Start with the scanner. Select equipment from the case.", 14, soft, 1);
    text(span() - x, 675, "NIGHT   /   01", 13, soft, 1, 1, 1);
}
void render() {
    renderWorld();
    post(mode == PLAY ? 0 : 1);
    if (mode != PLAY) {
        menu();
        flush();
    }
}
