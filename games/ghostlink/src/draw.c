#include "assets.h"
#include "draw.h"

uint8_t fb[240 * 160] __attribute__((aligned(4)));
static unsigned tick;

void begin_frame(unsigned ticks) {
    tick = ticks;
    clear32(fb, sizeof fb);
}

FAST void box(int x, int y, int w, int h, int c) {
    uint8_t *row = fb + 240 * y + x;
    for (int j = 0; j < h; ++j, row += 240)
        for (int i = 0; i < w; ++i)
            row[i] = c;
}

FAST int text(int x, int y, int c, const char *s) {
    for (; *s && x <= 235; ++s, x += 6) {
        if (*s == ' ') continue;
        const uint8_t *glyph = FONT + (*s - 32) * 7;
        uint8_t *pixel = fb + 240 * y + x;
        for (int j = 0; j < 7; ++j, pixel += 240) {
            int mask = glyph[j];
            if (mask & 16) pixel[0] = c;
            if (mask & 8) pixel[1] = c;
            if (mask & 4) pixel[2] = c;
            if (mask & 2) pixel[3] = c;
            if (mask & 1) pixel[4] = c;
        }
    }
    return x;
}

int width(const char *s) {
    int n = 0;
    while (*s++)
        n += 6;
    return n - 1;
}
void center(int x, int y, int c, const char *s) { text(x - width(s) / 2, y, c, s); }
void right(int x, int y, int c, const char *s) { text(x - width(s), y, c, s); }

int number(int x, int y, int c, unsigned value) {
    char buf[12] = {0}, *p = buf + 11;
    do {
        *--p = '0' + value % 10;
        value /= 10;
    } while (value);
    return text(x, y, c, p);
}
int money(int x, int y, int c, unsigned value) { return number(text(x, y, c, "$"), y, c, value); }
void right_cash(int x, int y, int c, unsigned value) {
    unsigned n = value;
    do {
        x -= 6;
        n /= 10;
    } while (n);
    money(x - 5, y, c, value);
}
int percent(int x, int y, int c, int n) { return text(number(x, y, c, n), y, c, "%"); }
int fraction(int x, int y, int c, int n, int max) {
    return number(text(number(x, y, c, n), y, c, "/"), y, c, max);
}
void time_left(int x, int y, int frames) {
    int tenths = (frames + 5) / 6;
    x = number(x, y, DIM, tenths / 10);
    x = number(text(x, y, DIM, "."), y, DIM, tenths % 10);
    text(x, y, DIM, "s");
}
void progress(int x, int y, int w, int value, int total) {
    box(x, y, w, 2, RULE);
    box(x, y, w * value / total, 2, GREEN);
}
void cursor(int x, int y) {
    if (!(tick & 32)) box(x, y, 5, 7, GREEN);
}
void machine(int cx, int cy, int id) {
    const uint8_t *src = DEVICES + (id - 1) * 36 * 24;
    for (int y = cy - 12; y < cy + 12; ++y)
        for (int x = cx - 18; x < cx + 18; ++x) {
            int c = *src++;
            if (c) fb[x + y * 240] = c;
        }
}

void header(const char *name, const Save *s) {
    text(6, 4, GREEN, ">_");
    text(23, 4, PAPER, name);
    number(text(114, 4, DIM, "lv "), 4, TEXT, level(s));
    right_cash(234, 4, GREEN, s->money);
    box(6, 15, 228, 1, RULE);
}

// The first word of each hint is the physical button, separated by two spaces.
void footer(const char *labels) {
    int x = 120 - width(labels) / 2, c = GREEN;
    box(6, 144, 228, 1, RULE);
    for (const char *p = labels; *p; ++p, x += 6) {
        if (*p == ' ') {
            c = p > labels && p[-1] == ' ' ? GREEN : DIM;
            continue;
        }
        char ch[2] = {*p, 0};
        text(x, 149, c, ch);
    }
}
