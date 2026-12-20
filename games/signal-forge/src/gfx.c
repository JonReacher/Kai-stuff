#include "ui.h"
#include <stdarg.h>
uint16_t *screen;
const int lane[] = {MINT, LILAC, SKY, GOLD, CORAL, ROSE};
void dot(int x, int y, int c) {
    if ((unsigned)x >= 240 || (unsigned)y >= 160) return;
    uint16_t *p = screen + 120 * y + x / 2;
    *p = x & 1 ? (*p & 255) | (c << 8) : (*p & 0xff00) | c;
}
void box(int x, int y, int w, int h, int c) {
    if (x < 0) {
        w += x;
        x = 0;
    }
    if (y < 0) {
        h += y;
        y = 0;
    }
    w = min(w, 240 - x);
    h = min(h, 160 - y);
    if (w <= 0 || h <= 0) return;
    uint16_t pair = c * 257;
    uint16_t *p = screen + 120 * y + x / 2;
    for (int i = 0; i < h; i++, p += 120) {
        int j = 0;
        if (x & 1) {
            *p = (*p & 255) | (c << 8);
            j = 1;
        }
        int end = (w + (x & 1)) / 2;
        for (; j < end; j++)
            p[j] = pair;
        if ((x + w) & 1) p[j] = (p[j] & 0xff00) | c;
    }
}
void panel(int x, int y, int w, int h, int fill, int edge) {
    box(x + 2, y, w - 4, h, edge);
    box(x, y + 2, w, h - 4, edge);
    box(x + 1, y + 1, w - 2, h - 2, fill);
}
static int dist(int a) {
    return a < 0 ? -a : a;
}
void line(int x, int y, int X, int Y, int c) {
    int dx = dist(X - x), dy = -dist(Y - y), sx = x < X ? 1 : -1, sy = y < Y ? 1 : -1, e = dx + dy;
    for (;;) {
        dot(x, y, c);
        if (x == X && y == Y) break;
        int d = e * 2;
        if (d >= dy) {
            e += dy;
            x += sx;
        }
        if (d <= dx) {
            e += dx;
            y += sy;
        }
    }
}
// Even width and x, fully inside the screen.
void blit(int x, int y, int w, int h, const uint8_t *src) {
    uint16_t *p = screen + 120 * y + x / 2;
    const uint16_t *from = (const uint16_t *)src;
    for (int i = 0; i < h; i++, p += 120)
        for (int j = 0; j < w / 2; j++)
            p[j] = *from++;
}
void sprite(int x, int y, int w, int h, const uint8_t *src) {
    for (int j = 0; j < h; j++)
        for (int i = 0; i < w; i++, src++)
            if (*src) dot(x + i, y + j, *src);
}
void bar(int x, int y, int w, int h, int now, int total, int c) {
    box(x, y, w, h, EDGE);
    int width = clamp(now, 0, total) * (w - 2) / max(total, 1);
    box(x + 1, y + 1, width, h - 2, c);
}
// Hand-set 5x7 alphabet. Format strings are deliberately tiny for ARM7.
static const uint8_t glyph[128][7] = {
    ['A'] = {14, 17, 17, 31, 17, 17, 17}, ['B'] = {30, 17, 17, 30, 17, 17, 30},
    ['C'] = {14, 17, 16, 16, 16, 17, 14}, ['D'] = {30, 17, 17, 17, 17, 17, 30},
    ['E'] = {31, 16, 16, 30, 16, 16, 31}, ['F'] = {31, 16, 16, 30, 16, 16, 16},
    ['G'] = {14, 17, 16, 23, 17, 17, 15}, ['H'] = {17, 17, 17, 31, 17, 17, 17},
    ['I'] = {14, 4, 4, 4, 4, 4, 14},      ['J'] = {7, 2, 2, 2, 2, 18, 12},
    ['K'] = {17, 18, 20, 24, 20, 18, 17}, ['L'] = {16, 16, 16, 16, 16, 16, 31},
    ['M'] = {17, 27, 21, 21, 17, 17, 17}, ['N'] = {17, 25, 25, 21, 19, 19, 17},
    ['O'] = {14, 17, 17, 17, 17, 17, 14}, ['P'] = {30, 17, 17, 30, 16, 16, 16},
    ['Q'] = {14, 17, 17, 17, 21, 18, 13}, ['R'] = {30, 17, 17, 30, 20, 18, 17},
    ['S'] = {15, 16, 16, 14, 1, 1, 30},   ['T'] = {31, 4, 4, 4, 4, 4, 4},
    ['U'] = {17, 17, 17, 17, 17, 17, 14}, ['V'] = {17, 17, 17, 17, 17, 10, 4},
    ['W'] = {17, 17, 17, 21, 21, 21, 10}, ['X'] = {17, 17, 10, 4, 10, 17, 17},
    ['Y'] = {17, 17, 10, 4, 4, 4, 4},     ['Z'] = {31, 1, 2, 4, 8, 16, 31},
    ['a'] = {0, 0, 14, 1, 15, 17, 15},    ['b'] = {16, 16, 30, 17, 17, 17, 30},
    ['c'] = {0, 0, 14, 17, 16, 17, 14},   ['d'] = {1, 1, 15, 17, 17, 17, 15},
    ['e'] = {0, 0, 14, 17, 31, 16, 14},   ['f'] = {6, 9, 8, 28, 8, 8, 8},
    ['g'] = {0, 0, 15, 17, 15, 1, 14},    ['h'] = {16, 16, 30, 17, 17, 17, 17},
    ['i'] = {4, 0, 12, 4, 4, 4, 14},      ['j'] = {2, 0, 6, 2, 2, 18, 12},
    ['k'] = {16, 16, 18, 20, 24, 20, 18}, ['l'] = {12, 4, 4, 4, 4, 4, 14},
    ['m'] = {0, 0, 26, 21, 21, 21, 17},   ['n'] = {0, 0, 30, 17, 17, 17, 17},
    ['o'] = {0, 0, 14, 17, 17, 17, 14},   ['p'] = {0, 0, 30, 17, 30, 16, 16},
    ['q'] = {0, 0, 15, 17, 15, 1, 1},     ['r'] = {0, 0, 22, 25, 16, 16, 16},
    ['s'] = {0, 0, 15, 16, 14, 1, 30},    ['t'] = {8, 8, 30, 8, 8, 9, 6},
    ['u'] = {0, 0, 17, 17, 17, 19, 13},   ['v'] = {0, 0, 17, 17, 17, 10, 4},
    ['w'] = {0, 0, 17, 17, 21, 21, 10},   ['x'] = {0, 0, 17, 10, 4, 10, 17},
    ['y'] = {0, 0, 17, 17, 15, 1, 14},    ['z'] = {0, 0, 31, 2, 4, 8, 31},
    ['0'] = {14, 17, 19, 21, 25, 17, 14}, ['1'] = {4, 12, 4, 4, 4, 4, 14},
    ['2'] = {14, 17, 1, 2, 4, 8, 31},     ['3'] = {30, 1, 1, 14, 1, 1, 30},
    ['4'] = {2, 6, 10, 18, 31, 2, 2},     ['5'] = {31, 16, 16, 30, 1, 1, 30},
    ['6'] = {14, 16, 16, 30, 17, 17, 14}, ['7'] = {31, 1, 2, 4, 8, 8, 8},
    ['8'] = {14, 17, 17, 14, 17, 17, 14}, ['9'] = {14, 17, 17, 15, 1, 1, 14},
    ['.'] = {0, 0, 0, 0, 0, 6, 6},        [','] = {0, 0, 0, 0, 0, 4, 8},
    [':'] = {0, 4, 4, 0, 4, 4},           ['$'] = {4, 15, 20, 14, 5, 30, 4},
    ['?'] = {14, 17, 1, 2, 4, 0, 4},      ['!'] = {4, 4, 4, 4, 4, 0, 4},
    ['%'] = {25, 25, 2, 4, 8, 19, 19},    ['/'] = {1, 1, 2, 4, 8, 16, 16},
    ['+'] = {0, 4, 4, 31, 4, 4},          ['-'] = {0, 0, 0, 14},
    ['>'] = {0, 8, 4, 2, 4, 8},           ['<'] = {0, 2, 4, 8, 4, 2},
    ['&'] = {12, 18, 20, 8, 21, 18, 13},  ['#'] = {10, 10, 31, 10, 31, 10, 10},
    ['|'] = {4, 4, 4, 4, 4, 4, 4},        ['\''] = {4, 4, 8},
    ['('] = {2, 4, 8, 8, 8, 4, 2},        [')'] = {8, 4, 2, 2, 2, 4, 8},
    ['*'] = {0, 4, 21, 14, 21, 4},        ['='] = {0, 0, 31, 0, 31},
    ['_'] = {0, 0, 0, 0, 0, 0, 31}};
static void write_chars(int x, int y, int c, const char *buf, int n) {
    for (int k = 0; k < n; k++, x += 6) {
        const uint8_t *ch = glyph[buf[k] & 127];
        for (int i = 0; i < 7; i++) {
            int mask = ch[i];
            for (int j = 4; mask; j--, mask >>= 1)
                if (mask & 1) dot(x + j, y + i, c);
        }
    }
}
static int number(char *p, int n) {
    int i = 0;
    if (n < 0) {
        p[i++] = '-';
        n = -n;
    }
    if (n >= 10) i += number(p + i, n / 10);
    p[i++] = '0' + n % 10;
    return i;
}
static void print(int x, int y, int c, int align, const char *fmt, va_list ap) {
    char buf[96];
    int n = 0;
    while (*fmt && n < 72) {
        if (*fmt != '%') {
            buf[n++] = *fmt++;
            continue;
        }
        char spec = *++fmt;
        if (!spec) break;
        fmt++;
        if (spec == '%') {
            buf[n++] = '%';
            continue;
        }
        if (spec == 's') {
            const char *a = va_arg(ap, const char *);
            while (*a && n < 72)
                buf[n++] = *a++;
        } else {
            int v = va_arg(ap, int);
            if (spec == 't') {
                if (v >= 3600) {
                    n += number(buf + n, v / 3600);
                    buf[n++] = ':';
                    v %= 3600;
                    if (v < 600) buf[n++] = '0';
                }
                n += number(buf + n, v / 60);
                buf[n++] = ':';
                if (v % 60 < 10) buf[n++] = '0';
                n += number(buf + n, v % 60);
            } else if (spec == 'm') {
                if (v < 0) {
                    buf[n++] = '-';
                    v = -v;
                }
                buf[n++] = '$';
                if (v >= 10000) {
                    n += number(buf + n, v / 1000);
                    buf[n++] = '.';
                    buf[n++] = '0' + v / 100 % 10;
                    buf[n++] = 'M';
                } else {
                    n += number(buf + n, v);
                    buf[n++] = 'k';
                }
            } else
                n += number(buf + n, v);
        }
    }
    write_chars(x - align * n * 3, y, c, buf, n);
}
#define PRINTER(name, align)                                                                       \
    void name(int x, int y, int c, const char *fmt, ...) {                                         \
        va_list ap;                                                                                \
        va_start(ap, fmt);                                                                         \
        print(x, y, c, align, fmt, ap);                                                            \
        va_end(ap);                                                                                \
    }
PRINTER(text, 0)
PRINTER(center, 1)
PRINTER(right, 2)
void para(int x, int y, int w, int c, const char *txt) {
    while (*txt) {
        int n = 0, cut = 0;
        while (txt[n] && n <= w / 6) {
            if (txt[n] == ' ') cut = n;
            n++;
        }
        if (n > w / 6) n = cut ? cut : w / 6;
        write_chars(x, y, c, txt, n);
        txt += n;
        y += 10;
        while (*txt == ' ')
            txt++;
    }
}
void icon(int x, int y, int id, int c) {
    static const uint8_t icons[][8] = {
        {60, 66, 255, 165, 165, 129, 90, 60},     {24, 36, 24, 24, 126, 66, 231, 66},
        {102, 102, 0, 102, 255, 189, 165, 165},   {255, 129, 165, 255, 129, 165, 129, 255},
        {60, 36, 255, 129, 255, 153, 129, 255},   {0, 126, 255, 217, 143, 217, 255, 195},
        {255, 129, 189, 129, 173, 165, 129, 255}, {1, 5, 5, 21, 21, 85, 85, 255},
        {126, 255, 219, 126, 60, 24, 24, 60},     {24, 126, 219, 255, 126, 60, 24, 24}};
    for (int i = 0; i < 8; i++)
        for (int j = 0; j < 8; j++)
            if (icons[id][i] & (128 >> j)) dot(x + j, y + i, c);
}
void robot(int x, int y, int c) {
    box(x - 7, y + 1, 15, 10, INK);
    box(x - 5, y, 11, 12, INK);
    box(x - 5, y + 1, 11, 9, c);
    box(x - 4, y + 3, 9, 6, NIGHT);
    box(x - 2, y + 4, 1, 3, MINT);
    box(x + 2, y + 4, 1, 3, MINT);
    box(x - 3, y + 11, 7, 3, SLATE);
    box(x - 2, y + 13, 5, 2, SKY);
    box(x, y - 3, 1, 4, INK);
    box(x - 1, y - 3, 3, 2, ROSE);
    if (tick % 40 < 20) box(x - 1, y + 15, 3, 2, MINT);
}
