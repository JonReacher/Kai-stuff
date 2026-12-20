#ifndef GAME_H
#define GAME_H

#include <stdint.h>

enum { DISTRICTS = 6, PER_ZONE = 4, COUNT = 24, STEPS = 6, MAX_TILES = 35, GUIDE_PAGES = 7 };
enum Key { A=1, B=2, SELECT=4, START=8, RIGHT=16, LEFT=32, UP=64, DOWN=128, R=256, L=512 };
enum Screen { TITLE, INTRO, NET, CODE, LAB, RIG, PUZZLE, RESULT, ENDING, MENU, GUIDE, ERASE };
enum Sound { SILENT, TICK, CHOOSE, CANCEL, TURN, CONNECT, ERROR, BUY, CLEAR, FINISH };
enum Upgrade { TUNER, THREADS, CLOCK, PAYLOAD, UPGRADES };
enum Op { PULL, FILL, VENT, RUSH, PATCH, HOT, LOW, SKIP, OPS };
enum State { READY, PAID, EMPTY, LOCKOUT, REFILL, COOLING };
enum Direction { N=1, E=2, S=4, W=8 };
enum Notice { NONE, NO_SIGNAL, LOW_FUNDS, NEED_LINKS, FULL, ALL_SKIP };

typedef struct {
    uint8_t op[STEPS], pc, data, heat, delay, message, running, earned;
} Process;

typedef struct {
    uint8_t id, w, h, root, cursor, lit, par, assisted;
    uint16_t moves;
    uint8_t wire[MAX_TILES], solution[MAX_TILES], power[MAX_TILES], fixed[MAX_TILES];
} Board;

typedef struct {
    uint32_t cash, links, stars, rng, contracts;
    uint16_t beat;
    uint8_t level[UPGRADES], target, mute, complete, in_puzzle;
    Process proc[COUNT];
    Board board;
} Save;

typedef struct {
    Save s;
    enum Screen screen, previous;
    enum Sound sound;
    enum Notice notice;
    int line, menu, guide, shop, timer, exists, dirty, reward, first, gold;
} Game;

extern const char *const names[COUNT], *const zones[DISTRICTS], *const echoes[COUNT];
extern const char *const verbs[OPS];
int zone_count(const Save *s, int z);
int count_links(const Save *s);
int thread_limit(int level);
static inline int capacity(const Save *s) { return thread_limit(s->level[THREADS]); }
int running(const Save *s);
int step_frames(int level);
static inline int period(const Save *s) { return step_frames(s->level[CLOCK]); }
int price(const Save *s, int upgrade);
int income(const Save *s, int id);
int bounty(int id);
int trait(int id);
enum { TEST_STEPS = 12 };
typedef struct {
    uint8_t initial_data, initial_heat, goal, total, error;
    uint8_t actions[TEST_STEPS], profit[TEST_STEPS];
} Trial;
Trial benchmark(const Save *s);
int run_step(Process *p, int type);
int turn(int mask, int reverse);
void power(Board *b);
void generate(Save *s);
void game_init(Game *g, const Save *loaded);
void game_step(Game *g, int keys, int frames);
uint32_t checksum(const Save *s, uint32_t generation);

static inline int linked(const Save *s, int id) { return (s->links >> id) & 1; }
static inline int starred(const Save *s, int id) { return (s->stars >> id) & 1; }
static inline int claimed(const Save *s, int id) { return (s->contracts >> id) & 1; }
static inline int zone(const Save *s) { return s->target / PER_ZONE; }
#endif
