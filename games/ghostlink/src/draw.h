#ifndef DRAW_H
#define DRAW_H

#include "gba.h"

enum Color {
    BLACK,
    INK,
    PANEL,
    EDGE,
    LINE,
    DIM,
    SOFT,
    PALE,
    WHITE,
    SEA,
    JADE,
    AQUA,
    MINT,
    ICE,
    WINE,
    RUST,
    ORANGE,
    GOLD,
    LEMON,
    PLUM,
    BERRY,
    PINK,
    ROSE,
    DEEP,
    INDIGO,
    PURPLE,
    LILAC,
    BLUE,
    AZURE,
    CYAN,
    SKY
};

enum Icon {
    STAR,
    CHECK,
    LOCK,
    PLAY,
    NEXT,
    PREV,
    POWER,
    SIGNAL,
    THREAD,
    SPEED,
    PAY,
    DATA_STACK,
    FLAME,
    MUSIC,
    BOOK,
    DISK,
    RESET,
    PAUSE,
    WARNING
};

extern uint8_t fb[240 * 160];
extern unsigned tick;
extern int bob;

void begin_frame(unsigned ticks);
FAST void box(int x, int y, int w, int h, int color);
FAST void sprite(int x, int y, const uint8_t *img, int w, int h);
FAST int text(int x, int y, int color, const char *s);
FAST void icon(int x, int y, int color, enum Icon glyph);
int width(const char *s);
int digits(unsigned n);
void center(int x, int y, int color, const char *s);
void right(int x, int y, int color, const char *s);
int number(int x, int y, int color, unsigned value);
void money(int x, int y, int color, unsigned value);
void pair(int x, int y, int color, int a, int b);
void corner(int x, int y, int w, int h, int color);
void spark(int x, int y, int shift);
void panel(int x, int y, int w, int h, int color);
void selection(int x, int y, int w, int h);
void button(int x, int y, const char *key);
void portrait(int x, int y, int console);
void scanner(int x, int y, int console);
void mascot(int y);
void face(int x, int y);
void scenery(int zone);

typedef struct {
    const char *key, *label;
} Prompt;
void controls(const Prompt *items, unsigned count);
#define FOOTER(...)                                                                                    \
    controls((const Prompt[]){__VA_ARGS__}, sizeof((const Prompt[]){__VA_ARGS__}) / sizeof(Prompt))
#endif
