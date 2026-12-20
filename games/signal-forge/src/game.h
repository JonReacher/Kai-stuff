#ifndef GAME_H
#define GAME_H
#include <stdint.h>
#include <stdbool.h>

#define COUNT(a) ((int)(sizeof(a) / sizeof(*(a))))
static inline int min(int a, int b) {
    return a < b ? a : b;
}
static inline int max(int a, int b) {
    return a > b ? a : b;
}
static inline int clamp(int a, int lo, int hi) {
    return min(max(lo, a), hi);
}
static inline int wrap(int a, int n) {
    return (a + n) % n;
}

enum {
    A = 1,
    B = 2,
    SELECT = 4,
    START = 8,
    RIGHT = 16,
    LEFT = 32,
    UP = 64,
    DOWN = 128,
    R = 256,
    L = 512
};
enum {
    LANES = 6,
    TIERS = 15,
    NODES = 90,
    MARKETS = 6,
    ROLES = 5,
    HIST = 24,
    STORIES = 26,
    SECS = 60,
    QUARTER = 12,
    GLOBAL = 300,
    TARGET = 100000,
    MAX_LEVEL = 35,
    PORTS = 36
};
enum { SCI, DEV, SALES, OPS, AUDIT };
enum { QUALITY, SPEED, IDEAS, POWER, REACH, LOYAL, SHIELD, THRIFT, BOUNTY, BOOST, EFFECTS };
enum { RESEARCHER, MAKER, SPEAKER, STEWARD };
enum { XP_CASH, XP_IDEA, XP_TRUST };
enum { CLIENTS, GROSS, GAIN_RP, TRAIN, PLAY, STARS, EXPAND, FAME, TYPES };
enum { OPEN, STARTER, PLUS, ELITE };
enum { S_MOVE, S_YES, S_NO, S_GOOD, S_BONUS, S_HIT, S_WIN };
typedef struct {
    const char *name;
    int effect, extra;
} Tech;
typedef struct {
    const char *name, *task;
    int need, tech, arch, corpus;
} Sector;
typedef struct {
    const char *title, *body, *opt[2];
    int perk[2];
} Dispatch;
typedef struct {
    int level, arch, data, price, clients, ads;
} Product;
typedef struct {
    int type, goal, base, prize, secs, id;
} Deal;
typedef struct {
    char name[12];
    int founder, color, seed, seconds, cash, rp, trust, morale, debt;
    int crew[ROLES], rack, office, policy, allocation;
    Product product[MARKETS], plan;
    int job, left, duration, jobcost;
    uint8_t tech[NODES];
    int story, perks[EFFECTS], choices[STORIES], fame, strikes;
    int earned, paid, insights, trained, deals, profits, lead;
    int games[3], records[3], combo, activity, xp[3];
    Deal offers[3], active;
    int shares[HIST], profits_log[HIST], rivals[3], last_win;
    int won, badges[2], sound, music;
    uint8_t sites[PORTS];
    int site, permit, eta;
    char brand[MARKETS][12];
    int auto_train, next_market, reserve;
} Company;
typedef struct {
    int fx[EFFECTS], staff, spaces, cpu, load, available, quality[MARKETS];
    int cap[MARKETS], demand[MARKETS], active[MARKETS], sales[MARKETS];
    int clients, gross, burn, payroll, power, rent, interest, net, ideas, danger, speed;
    int valuation, rank, nodes, stars, released, levels;
    int branches, local[MARKETS], labs, shops, exchanges;
} Stats;
extern Company g;
extern Stats s;
extern const Tech tree[NODES];
extern const Sector markets[MARKETS];
extern const Dispatch news[STORIES];
extern const char *const effects[],
    *const founders[], *const perks[], *const prices[], *const roles[],
                                                            *const policies[],
                                                                *const arches[],
                                                                    *const datasets[],
                                                                        *const challenge[],
                                                                            *const client[14],
                                                                                *const task[],
                                                                                    *const region[];
extern const int reserves[6];
extern const int price[], bonus[], arch_node[], data_node[];
extern int dirty;
static inline int cycle(void) {
    return g.seconds / SECS;
}
static inline int quarter(void) {
    return cycle() / QUARTER;
}
static inline int scale(void) {
    return min(40, quarter());
}
static inline int level(int col, int row) {
    return g.tech[col * LANES + row];
}
static inline int owned(int i) {
    return i < 0 || g.tech[i];
}
static inline int prestige(int game) {
    return min(10, g.xp[game] / 100);
}
void found(const char *name, int founder, int color, int seed);
void recalc(void);
void second(void);
int randn(int n);
int tech_cost(int i);
int parents(int i, int *a, int *b);
int can_study(int i);
void study(int i);
int trend(int i);
int quality(int i, Product p);
int load(Product p);
int build_price(int i, Product p);
int build_time(int i, Product p);
void train(int i, Product p);
void boost(int seconds);
int promo_cost(int i);
void promote(int i);
int estimate(int i, int rate, Product product);
int pay(int role);
int hire_cost(int role);
void staffing(int role, int dir);
int machine_cost(int which);
void facility(int which);
int credit(void);
void finance(int which);
void decide(int option);
int progress(Deal d);
Deal quote(int i);
void sign_deal(int i);
int award(int game, int score, int rating);
int badge_count(void);
const char *badge_name(int b);
const char *badge_desc(int b);
int badge_met(int b);
int badge_taken(int b);
void claim(int b);
int region_id(void);
extern const char *const ports[PORTS], *const buildings[3];
int site_price(int i);
int site_level(int i);
int site_time(int i);
int develop(int i, int type);
void message(const char *txt);
void sfx(int id);
void save(void);
bool restore(void);
#endif
