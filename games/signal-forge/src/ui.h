#ifndef UI_H
#define UI_H
#include "game.h"
enum {
    VOID,
    INK,
    NIGHT,
    PANEL,
    EDGE,
    SLATE,
    DIM,
    FAINT,
    ICE,
    WHITE,
    MINT,
    TEAL,
    DEEP,
    GOLD,
    ORANGE,
    ROSE,
    WINE,
    LILAC,
    BLUE,
    SKY,
    INDIGO,
    PURPLE,
    CORAL
};
enum {
    TITLE,
    FOUNDER,
    NAME,
    HOME,
    PRODUCTS,
    SCHEDULE,
    FORECAST,
    RENAME,
    MODEL,
    TREE,
    BONUSES,
    STAFF,
    GPU,
    DEALS,
    ARCADE,
    BRIEF,
    GAME,
    RESULT,
    PRESS,
    STORY,
    BOOK,
    CHART,
    RIVALS,
    GOALS,
    BADGES,
    NETWORK,
    PERMIT,
    PAUSE,
    GUIDE,
    RESET,
    VICTORY
};
extern int page, cursor, tick, down, key, accent, notice_time;
extern const unsigned char horizon[], logo[], mascot[], studio[];
extern const unsigned short colors[];
extern uint16_t *screen;
extern const int lane[];
void dot(int x, int y, int c);
void box(int x, int y, int w, int h, int c);
void line(int x, int y, int X, int Y, int c);
void panel(int x, int y, int w, int h, int fill, int edge);
void blit(int x, int y, int w, int h, const uint8_t *src);
void sprite(int x, int y, int w, int h, const uint8_t *src);
void bar(int x, int y, int w, int h, int now, int total, int c);
void text(int x, int y, int c, const char *fmt, ...);
void center(int x, int y, int c, const char *fmt, ...);
void right(int x, int y, int c, const char *fmt, ...);
void para(int x, int y, int w, int c, const char *txt);
void icon(int x, int y, int id, int c);
void robot(int x, int y, int c);
void title(void);
void office(void);
void map(void);
void bonuses(void);
void network_draw(void);
void network_input(void);
void status(const char *label);
void footer(const char *txt);
void highlight(int x, int y, int w, int h);
void row(int id, int y, const char *label);
void back(void);
void go(int p, int sel);
int vertical(int n);
int horizontal(int n);
void arcade_input(int dt);
void arcade_draw(void);
void init(void);
void step(int buttons, int dt);
void draw(void);
void music(int dt);
#endif
