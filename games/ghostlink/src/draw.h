#ifndef DRAW_H
#define DRAW_H
#include "gba.h"
#include "game.h"

enum Color { BLACK, SHADE, RULE, MUTED, DIM, TEXT, PAPER, GREEN, TRACK, AMBER, RED, TINT, BLUE };
extern uint8_t fb[240 * 160];
void begin_frame(unsigned ticks);
FAST void box(int x, int y, int w, int h, int c);
FAST int text(int x, int y, int c, const char *s);
int width(const char *s);
void center(int x, int y, int c, const char *s);
void right(int x, int y, int c, const char *s);
int number(int x, int y, int c, unsigned value);
int money(int x, int y, int c, unsigned value);
void right_cash(int x, int y, int c, unsigned value);
int percent(int x, int y, int c, int n);
int fraction(int x, int y, int c, int n, int max);
void time_left(int x, int y, int frames);
void machine(int cx, int cy, int id);
void header(const char *name, const Save *s);
void cursor(int x, int y);
void progress(int x, int y, int w, int value, int total);
void footer(const char *labels);
#endif
