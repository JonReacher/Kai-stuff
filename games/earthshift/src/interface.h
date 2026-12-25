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
void line(float x, float y, float a, float b, float thick, V color, float alpha = 1) {
    V d = {a - x, b - y, 0};
    plane({(x + a) / 2, (y + b) / 2, alpha}, d, d.cross(Z).unit() * thick, color);
}
void diamond(float x, float y, float r, float t, V c) {
    for (int i : signs)
        for (int j : signs)
            line(x + i * r, y, x, y + j * r, t, c);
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
    if (in.back) {
        if (mode == PLAY)
            change(PAUSE);
        else if (mode != TITLE)
            change(PLAY);
        else
            selection = 5;
        return;
    }
    if (mode == PLAY)
        return;
    int n = mode == RECEIPT ? 3 : mode == TITLE ? 6 : 7;
    int sel = selection;
    if (in.prev)
        sel = (sel + n - 1) % n;
    if (in.next)
        sel = (sel + 1) % n;
    bool over = false;
    if (in.move || in.click) {
        float x = in.mx * 720 / H - menuX(), y = in.my * 720 / H - (mode == RECEIPT ? 401 : 313);
        if (x >= 0 && x <= 365 && y >= 0 && y < n * 39) {
            sel = int(y / 39);
            over = true;
        }
    }
    if (sel != selection) {
        play(TICK);
        selection = sel;
    }
    if ((in.minus || in.plus) && mode != RECEIPT && sel >= 1 && sel <= 4)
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
    else if (mode == RECEIPT)
        newShift();
    else if (sel == 5) {
        change(TITLE);
        g = {};
        torch = false;
    } else
        setting(sel, in.click && in.mx * 720 / H - menuX() < 236 ? -1 : 1);
}
void menu() {
    float x = menuX();
    char str[100];
    bool end = mode == RECEIPT;
    mark(x + 16, 81, 17, orange);
    text(x + 48, 86, "LUNAR RELAY   /   09", 15, paper, 1, 2.4);
    text(span() - x, 86,
         mode == TITLE   ? "MARE IMBRIUM    /    SECTOR 07"
         : mode == PAUSE ? "ON STANDBY"
                         : "SHIFT 01    /    CLOSED",
         14, paper, 1, 1, 1);
    text(x - 4, 226,
         mode == TITLE ? "EARTHSHIFT"
         : end         ? "SHIFT COMPLETE"
                       : "PAUSED",
         end ? 82 : 108, paper, 2, 1.5);
    if (end) {
        snprintf(str, sizeof str, "%02d:%02d:%02d     /     4 BAYS ONLINE", int(g.shift) / 3600,
                 int(g.shift) / 60 % 60, int(g.shift) % 60);
        text(x, 265, str, 16, mint, 1, 1.4);
        text(x, 319, g.choice == 1 ? "The first grow lights are on." : "Earth has received your signal.", 19);
        text(x, 351,
             g.choice == 1 ? "Glasshouse 04 is ready for planting." : "Observatory 04 is tracking the relay.",
             16, soft);
    } else {
        text(x, 265, mode == TITLE ? "A lunar station maintenance shift" : "Your shift is on hold.", 19,
             soft);
    }
    const char *options[] = {"Begin shift", "Graphics", "Look speed", "Sound", "Display", "Quit", "Quit"};
    if (mode == PAUSE) {
        options[0] = "Resume";
        options[5] = "End shift";
    }
    if (end) {
        options[0] = "Explore station";
        options[1] = "New shift";
        options[2] = "Quit";
    }
    for (int i = 0; i < (end ? 3 : mode == TITLE ? 6 : 7); i++) {
        float y = (end ? 401 : 313) + 39 * i;
        bool focus = selection == i;
        if (focus) {
            rect(x, y, 365, 36, orange);
            rect(x - 7, y, 3, 36, orange);
        } else
            rect(x, y, 365, 36, bg, .48);
        text(x + 14, y + 24, options[i], 16, focus ? bg : paper);
        const char *rightText = "";
        if (i == 0)
            rightText = controller ? "[ A ]" : "[ ENTER ]";
        if (!end) {
            if (i == 1)
                rightText = presets[quality];
            if (i == 2) {
                snprintf(str, sizeof str, "<   %d%%   >", int(sens * 100 + .5));
                rightText = str;
            }
            if (i == 3)
                rightText = muted ? "Off" : "On";
            if (i == 4)
                rightText = "Toggle";
        }
        text(x + 352, y + 23, rightText, 14, focus ? bg : soft, 1, 0, 1);
    }
    if (!end) {
        text(x, 646,
             controller ? "L / R    Move and look       RT    Work       Y    Light"
                        : "WASD    Move      Mouse    Look      E    Work      F    Light",
             14, paper, 1);
        text(x, 672,
             controller ? "View     Task guide          Menu  Pause"
                        : "Tab     Task guide         Esc      Pause and controls",
             14, soft, 1);
    }
    text(span() - x, 672, "01    /    FIELD DEMO", 13, soft, 1, 1, 1);
}
void guidePanel() {
    int i = here(), s = stage();
    char row1[100], row2[100] = {};
    V c = paper, d = paper;
    if (i < s) {
        if (s == 4)
            snprintf(row1, 100, "All systems online");
        else
            snprintf(row1, 100, "Go to %s  /  %s", number[i + 1], rooms[section(i + 1)]);
        c = mint;
    } else if (i == 0) {
        snprintf(row1, 100, "Vacuum dust       %d / 3", cleaned(DUST1));
        snprintf(row2, 100, "Set power bus    %2d / 24 A", amps());
        if (amps() == 24)
            d = mint;
        if (cleaned(DUST1) == 3)
            c = mint;
    } else if (i == 1) {
        snprintf(row1, 100, "Clean intake      %d / 3", cleaned(FILTER1));
        snprintf(row2, 100, "Balance valve     %s", done(VALVE) ? "OK" : "--");
        if (done(VALVE))
            d = mint;
        if (cleaned(FILTER1) == 3)
            c = mint;
    } else if (i == 2) {
        strcpy(row1, done(RELAY) ? "Choose one expansion" : "Reseat the antenna fuse");
        if (done(RELAY))
            strcpy(row2, "Glasshouse or observatory");
    } else
        strcpy(row1, g.choice == 1 ? "Start the grow lamps" : "Acquire Earth signal");
    rect(0, 549, 440, 171, bg, .83, 1);
    text(45, 602, rooms[section(i)], 23);
    text(45, 634, row1, 16, c, 1);
    text(45, 659, row2, 16, d, 1);
    rect(27, 583, 3, *row2 ? 79 : 56, i < s ? mint : orange);
    for (int j = 0; j < 4; j++)
        rect(45 + j * 24, 561, 20, 3, j < s ? mint : j == i ? orange : iron);
}
void workHUD() {
    float cx = span() * .5f;
    for (int i = 0; i < NTASK; i++) {
        if (!enabled(i) || bay(jobs[i].p.z) != here())
            continue;
        V delta = jobs[i].p - eye;
        float z = delta.dot(forward);
        if (z < .1)
            continue;
        float x = cx + delta.dot(right) * 360 * focal / z, y = 360 - delta.dot(up) * 360 * focal / z;
        if (x < 16 || x > span() - 16 || y < 16 || y > 704)
            continue;
        if (g.aim == i)
            continue;
        if (!guide)
            continue;
        if (i >= SIX && i <= FOURTEEN && amps() == 24)
            continue;
        diamond(x, y, 7, 4, bg);
        diamond(x, y, 7, 1.7f, orange);
    }
    int a = g.aim;
    if (a < 0) {
        for (int j = 0; j < NTASK; j++) {
            if (bay(jobs[j].p.z) != here() || !enabled(j))
                continue;
            V d = jobs[j].p - eye;
            if (d.len() > jobs[j].range && forward.dot(d.unit()) > .991f) {
                rect(cx - 77, 394, 154, 33, bg, .83);
                text(cx, 416, "Move closer", 15, soft, 1, 0, .5);
                break;
            }
        }
        rect(cx - 2, 358, 5, 5, bg, .83);
        rect(cx - 1, 359, 3, 3, paper);
    } else {
        diamond(cx, 360, 8, 3.5, bg);
        diamond(cx, 360, 8, 1.8, paper);
        bool tap = a >= SIX && a <= FOURTEEN;
        char str[128];
        snprintf(str, 128, "%s%s   %s", tap ? "" : "Hold ", controller ? "RT" : "E",
                 action[a + (a == START && g.choice == 2)]);
        float w = width(str, 0, 16) + 44;
        float y = tap ? 468 : 396;
        rect(cx - w / 2, y, w, 41, bg, .91);
        text(cx, y + 26, str, 16, paper, 0, 0, .5);
        if (!tap) {
            rect(cx - w / 2, 437, w, 5, iron);
            if (a == VALVE) {
                rect(cx + w * .05, 437, w * .24, 8, mint);
                rect(cx + w * (g.pct[a] - .5) - 2, 433, 4, 16, paper);
            } else
                rect(cx - w / 2, 437, w * g.pct[a], 5, orange);
        }
        if (tap) {
            snprintf(str, 128, "BUS   %02d / 24 A", amps());
            rect(cx - 85, 512, 170, 30, bg, .86);
            text(cx, 533, str, 15, amps() == 24 ? mint : orange, 1, 1, .5);
        }
    }
    if (guide)
        guidePanel();
    if (g.noticeT > 0) {
        float w = width(g.notice, 1, 15) + 48;
        rect(cx - w / 2, 37, w, 39, bg, .86);
        rect(cx - w / 2, 37, 3, 39, mint);
        text(cx, 62, g.notice, 15, paper, 1, 0, .5);
    }
    if (guide && g.shift < 10 && a < 0) {
        const char *info =
            controller ? "Aim at a diamond   /   RT to work" : "Aim at a diamond   /   E or left click";
        float w = width(info, 1, 14) + 30;
        rect(span() - w - 30, 636, w, 34, bg, .83);
        text(span() - 45, 658, info, 14, paper, 1, 0, 1);
    }
    if (torch)
        text(span() - 39, 56, "LIGHT  ON", 13, lemon, 1, 1, 1);
}
void render() {
    if (mode == RECEIPT)
        camera({-.65f, 1.477f, 25.68f}, .018f, -.025f);
    renderWorld();
    post(mode == PLAY ? 0 : 1);
    if (mode == PLAY)
        workHUD();
    else
        menu();
    flush();
}
