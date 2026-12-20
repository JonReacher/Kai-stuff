#include "draw.h"
#include "assets.h"

uint8_t fb[240 * 160] __attribute__((aligned(4)));
unsigned tick;
int bob;

FAST void box(int x, int y, int w, int h, int color) {
    uint8_t *d = fb + y * 240 + x;
    for (; h > 0; --h) {
        for (int i = 0; i < w; ++i)
            d[i] = color;
        d += 240;
    }
}

FAST void sprite(int x, int y, const uint8_t *img, int w, int h) {
    uint8_t *dest = fb + 240 * y + x;
    for (int j = 0; j < h; ++j) {
        for (int i = 0; i < w; ++i) {
            int c = *img++;
            if (c) dest[i] = c;
        }
        dest += 240;
    }
}

FAST int text(int x, int y, int c, const char *s) {
    for (; *s; ++s, x += 6) {
        const uint8_t *g = FONT + (*s - 32) * 7;
        uint8_t *p       = fb + 240 * y + x;
        if (*s == ' ') continue;
        for (int j = 0; j < 7; ++j) {
            unsigned row = *g++;
            if (row & 16) p[0] = c;
            if (row & 8) p[1] = c;
            if (row & 4) p[2] = c;
            if (row & 2) p[3] = c;
            if (row & 1) p[4] = c;
            p += 240;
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
    char buf[12];
    char *p = buf + 11;
    *p      = 0;
    do {
        *--p = '0' + value % 10;
        value /= 10;
    } while (value);
    return text(x, y, c, p);
}
int digits(unsigned n) {
    int d = 1;
    while (n >= 10) {
        ++d;
        n /= 10;
    }
    return d;
}
void money(int x, int y, int c, unsigned value) {
    x -= 6 * (1 + digits(value)) - 1;
    number(text(x, y, c, "$"), y, c, value);
}
void pair(int x, int y, int c, int a, int b) {
    x = number(x, y, c, a);
    number(text(x, y, c, "/"), y, c, b);
}
void corner(int x, int y, int w, int h, int c) {
    for (int i = 0; i < 2; ++i) {
        box(x + i * (w - 5), y, 5, 1, c);
        box(x + i * (w - 5), y + h - 1, 5, 1, c);
        box(x + i * (w - 1), y, 1, 5, c);
        box(x + i * (w - 1), y + h - 5, 1, 5, c);
    }
}
void spark(int x, int y, int shift) {
    int f = (tick / 8 + shift) & 15;
    if (f < 7) {
        int w = f < 4 ? f : 6 - f;
        box(x - w, y, 2 * w + 1, 1, ICE);
        box(x, y - w, 1, w * 2 + 1, WHITE);
    }
}
void portrait(int x, int y, int i) { sprite(x, y, HARDWARE + i * 80 * 52, 80, 52); }
void face(int x, int y) {
    box(x + 2, y, 9, 11, MINT);
    box(x, y + 2, 13, 8, MINT);
    box(x + 2, y + 3, 9, 5, BLACK);
    box(x + 4, y + 4, 1, 3, ICE);
    box(x + 8, y + 4, 1, 3, ICE);
    box(x + 5, y + 10, 3, 1, BLACK);
}

void begin_frame(unsigned ticks) {
    static const int8_t motion[] = {0, 1, 2, 1, 0, -1, -2, -1};
    tick                         = ticks;
    bob                          = motion[(ticks / 10) & 7];
}

// One mask per row. Keep the silhouettes distinct even in monochrome.
FAST void icon(int x, int y, int color, enum Icon glyph) {
    static const uint16_t masks[][9] = {
        [STAR]       = {16, 16, 56, 511, 254, 124, 108, 198, 130},
        [CHECK]      = {0, 0, 1, 3, 262, 396, 216, 112, 32},
        [LOCK]       = {56, 68, 68, 254, 254, 238, 238, 254, 254},
        [PLAY]       = {128, 192, 240, 252, 254, 252, 240, 192, 128},
        [NEXT]       = {0, 96, 48, 24, 12, 24, 48, 96, 0},
        [PREV]       = {0, 12, 24, 48, 96, 48, 24, 12, 0},
        [POWER]      = {8, 24, 48, 112, 254, 28, 24, 48, 32},
        [SIGNAL]     = {124, 130, 313, 68, 146, 16, 56, 16, 16},
        [THREAD]     = {84, 254, 130, 186, 170, 186, 130, 254, 84},
        [SPEED]      = {124, 130, 273, 273, 281, 257, 257, 130, 124},
        [PAY]        = {124, 130, 313, 289, 285, 265, 313, 130, 124},
        [DATA_STACK] = {124, 254, 130, 124, 130, 124, 130, 124, 0},
        [FLAME]      = {32, 48, 52, 116, 254, 254, 238, 198, 68},
        [MUSIC]      = {30, 30, 18, 18, 18, 30, 126, 112, 112},
        [BOOK]       = {0, 238, 273, 273, 273, 273, 273, 511, 16},
        [DISK]       = {254, 166, 166, 254, 254, 130, 130, 130, 254},
        [RESET]      = {60, 194, 257, 256, 464, 448, 449, 66, 60},
        [PAUSE]      = {0, 198, 198, 198, 198, 198, 198, 198, 0},
        [WARNING]    = {16, 56, 56, 108, 108, 238, 254, 495, 511},
    };
    for (int j = 0; j < 9; ++j) {
        int mask = masks[glyph][j];
        for (int k = 0; k < 9; ++k)
            if (mask & (256 >> k)) fb[(y + j) * 240 + x + k] = color;
    }
}

void panel(int x, int y, int w, int h, int color) {
    box(x + 2, y, w - 4, h, color);
    box(x, y + 2, 1, h - 4, color);
    box(x + w - 1, y + 2, 1, h - 4, color);
    box(x + 1, y + 1, 1, h - 2, color);
    box(x + w - 2, y + 1, 1, h - 2, color);
}

void selection(int x, int y, int w, int h) {
    panel(x, y, w, h, MINT);
    box(x + 2, y, w - 4, 1, ICE);
    box(x + 2, y + h - 1, w - 4, 1, AQUA);
}

static int key_width(const char *key) { return key[1] ? width(key) + 6 : 13; }

void button(int x, int y, const char *key) {
    int w = key_width(key);
    int c = !key[1] && key[0] == 'A' ? MINT : key[0] == 'B' ? ROSE : SOFT;
    panel(x, y, w, 11, c);
    box(x + 2, y + 11, w - 4, 1, c == MINT ? JADE : c == ROSE ? WINE : LINE);
    center(x + w / 2, y + 2, BLACK, key);
}

// Calculate spacing from the actual keycap widths, including SELECT and START.
void controls(const Prompt *items, unsigned count) {
    int content = 0;
    for (unsigned j = 0; j < count; ++j)
        content += key_width(items[j].key) + 3 + width(items[j].label);
    int gap = (240 - content) / (int)(count + 1);
    if (gap > 24) gap = 24;
    int x = (240 - content - gap * ((int)count - 1)) / 2;
    box(0, 143, 240, 17, INK);
    box(0, 143, 240, 1, EDGE);
    for (unsigned j = 0; j < count; ++j) {
        button(x, 146, items[j].key);
        x += key_width(items[j].key) + 3;
        x = text(x, 148, WHITE, items[j].label) + gap - 1;
    }
}

void scanner(int x, int y, int console) {
    // 100 x 56. Draw the sweep behind the console so details remain crisp.
    sprite(x, y, SCANNER, 100, 56);
    int scan = (tick / 2) % 78;
    if (scan < 52) {
        box(x + 7, y + 2 + scan, 86, 1, BLUE);
        box(x + 4, y + 2 + scan, 3, 1, CYAN);
        box(x + 93, y + 2 + scan, 3, 1, CYAN);
    }
    corner(x, y, 100, 56, DIM);
    portrait(x + 10, y + 1 + bob / 2, console);
}

void mascot(int y) {
    sprite(79, y, GHOST, 82, 65);
    if (tick % 207 < 8) {
        for (int x = 111; x <= 125; x += 14) {
            box(x, y + 24, 5, 9, 59);
            box(x, y + 29, 5, 2, MINT);
        }
    }
}

void scenery(int zone) {
    copy32(fb + 17 * 240, SKIES + zone * 44 * 240, 44 * 240);
    box(0, 61, 240, 1, EDGE);
    switch (zone) {
    case 0:
        spark(149, 26, 5);
        box(217, 21, 2, 1, tick & 32 ? ROSE : BERRY);
        break;
    case 1:
        for (int i = 0; i < 3; ++i)
            box(136 + i * 27, 22 + i * 4, 1, 2, ((tick / 18) + i) % 3 ? GOLD : ROSE);
        break;
    case 2: box(126 + (tick / 2) % 107, 35, 4, 1, WHITE); break;
    case 3:
        for (int i = 0; i < 5; ++i)
            box(144 + (tick / 3 + i * 11) % 20, 43 + i * 3, 4, 1, i & 1 ? GOLD : LEMON);
        break;
    case 4:
        spark(164, 20, 4);
        spark(202, 27, 11);
        break;
    case 5:
        for (int i = 0; i < 5; ++i)
            box(135 + i * 21 + (tick / 9 + i) % 8, 43, 2, 2, GOLD);
        break;
    }
}
