#include <assert.h>
#include <stdio.h>
#include <stdlib.h>
void arcade_test(void);
#include <string.h>
#include "ui.h"
extern uint8_t save_ram[];
static uint16_t pixels[240 * 160 / 2];
void sfx(int id) {
    (void)id;
}
void music(int dt) {
    (void)dt;
}

static void advance(int n) {
    for (int i = 0; i < n; i++)
        second();
}
static void tap(int k) {
    step(k, 3);
    step(0, 3);
    draw();
}
static void story_test(void) {
    init();
    tap(A);
    tap(A);
    tap(START);
    assert(page == HOME && !strcmp(g.name, "EMBER AI"));
    tap(A);
    tap(A);
    tap(A);
    assert(g.job == 0 && page == HOME);
    advance(24);
    assert(g.trained == 1);
    tap(SELECT);
    tap(A);
    assert(g.tech[0] == 1);
    tap(B);
    tap(START);
    int t = g.seconds;
    step(0, 1800);
    assert(page == PAUSE && t == g.seconds);
    tap(START);
    step(0, 7200);
    assert(page == PAUSE);
    tap(B);
    save();
    int cash = g.cash;
    g.cash = 77;
    save();
    assert(restore() && g.cash == 77);
    save_ram[8192 + 16] ^= 1;
    assert(restore() && g.cash == cash);
    puts("Office, first build, pause, inactivity and SRAM recovery passed.");
}
static void mechanics(void) {
    found("TEST", STEWARD, 2, 14);
    assert(g.trust == 90 && s.clients == 0);
    study(7);
    assert(!g.tech[7]);
    g.rp = 100000;
    for (int i = 0; i < NODES; i++) {
        assert(can_study(i));
        for (int j = 0; j < 3; j++)
            study(i);
        assert(g.tech[i] == 3 && !can_study(i));
    }
    assert(s.stars == 270 && badge_met(35));
    int before = g.rp;
    claim(35);
    claim(35);
    assert(g.rp == before + 41);
    finance(0);
    assert(g.debt == 50);
    finance(1);
    assert(!g.debt);
    staffing(DEV, 1);
    assert(g.crew[DEV] == 1);
    staffing(DEV, -1);
    assert(!g.crew[DEV]);
    decide(0);
    decide(1);
    assert(g.story == 1);
    g.offers[0] = (Deal){PLAY, 1, 0, 30, 120, 0};
    sign_deal(0);
    award(1, 5, 1);
    second();
    assert(g.deals == 1);
    sign_deal(0);
    g.active.secs = 1;
    second();
    assert(!g.active.secs);
    found("SITE", MAKER, 1, 1);
    assert(!develop(0, 0));
    train(0, (Product){1, 0, 0, STARTER, 0, 0});
    boost(60);
    assert(develop(0, 0) && !develop(1, 0));
    save();
    g.eta = 0;
    assert(restore() && g.eta);
    advance(site_time(0));
    assert(s.labs == 1 && s.local[0] == 6 && !g.eta);
    study(2);
    study(8);
    assert(owned(8));
    g.auto_train = 1;
    g.reserve = 5;
    advance(SECS);
    assert(g.job == -1);
    g.cash = 500;
    g.reserve = 2;
    advance(SECS);
    assert(g.job == 0 && g.plan.level == 2 && g.cash >= 200);
    found("BUST", MAKER, 4, 4);
    g.cash = 0;
    advance(SECS);
    assert(g.cash > 0 && g.morale == 40);
    puts("All nodes, claims, loans, recovery, deals and choices passed.");
}
static void regression_test(void) {
    found("TEST", STEWARD, 0, 123);
    go(PRODUCTS, 0);
    tap(A);
    tap(A);
    assert(g.job == 0);
    go(PRODUCTS, 0);
    tap(A);
    tap(UP);
    tap(RIGHT);
    assert(g.plan.price == PLUS);
    tap(UP);
    tap(RIGHT);
    tap(A);
    assert(page == TREE && cursor == data_node[1]);
    tap(A);
    tap(B);
    assert(page == MODEL && cursor == 1);
    tap(R);
    tap(R);
    assert(page == FORECAST && cursor == 1); // No live version before launch.
    boost(100);
    tap(0);
    assert(page == FORECAST && g.product[0].price == PLUS);
    tap(B);
    assert(page == MODEL && cursor == 1);
    tap(DOWN);
    tap(DOWN);
    tap(A);
    assert(g.job == 0 && g.plan.level == 2 && g.plan.data == 1);
    boost(100);

    g.perks[BOUNTY] = 1;
    recalc();
    g.offers[0] = (Deal){CLIENTS, 1, 0, 100, 120, 0};
    Deal q = quote(0);
    assert(q.type == GROSS && q.prize > 100);
    go(DEALS, 0);
    tap(A | B);
    assert(page == HOME && !g.active.secs);
    go(DEALS, 0);
    tap(A);
    assert(g.active.type == q.type && g.active.goal == q.goal && g.active.prize == q.prize);
    tap(SELECT | A);
    assert(!g.active.secs);

    // Clients priced out of service must not consume capacity.
    g.product[0].clients = 40;
    g.product[0].price = ELITE;
    g.seconds = SECS * 9;
    int old = g.rivals[0];
    recalc();
    assert(s.load == s.demand[0] * load(g.product[0]) && s.active[0] == s.demand[0]);
    assert(g.rivals[0] > old);
    int rank = 1;
    for (int i = 0; i < 3; i++)
        rank += g.rivals[i] > s.gross;
    assert(s.rank == rank);

    // A first release can invalidate a client goal on the frame we sign.
    found("RACE", STEWARD, 0, 1);
    train(0, (Product){1, 0, 0, STARTER, 0, 0});
    g.left = 1;
    g.offers[0] = (Deal){CLIENTS, 2, 0, 80, 120, 0};
    go(DEALS, 0);
    assert(quote(0).type == CLIENTS);
    step(A, 60);
    step(0, 1);
    assert(g.product[0].level == 1 && !g.active.secs && quote(0).type == GROSS);
    tap(A);
    assert(g.active.type == GROSS && g.active.secs);

    // Construction on the last second must not charge the next quarter's prices.
    found("CUT", STEWARD, 0, 1);
    g.seconds = QUARTER * SECS - 1;
    g.product[0] = (Product){1, 0, 0, ELITE, 6, 0};
    recalc();
    int prev = s.gross, oldrank = s.rank;
    g.eta = 1;
    g.site = 1;
    g.permit = 2;
    second();
    assert(g.shares[0] == prev && g.last_win == oldrank && s.gross != prev);
    go(HOME, 6);
    tap(A);
    assert(page == PRESS && cursor == 1);
    tap(A);
    tap(A);
    assert(page == PRESS && cursor == 0 && g.story == 1);
    puts("Drafts, quotes, button chords, capacity, league, quarter close and press passed.");
}
static void limit_test(void) {
    found("MAX", STEWARD, 1, 4);
    memset(g.tech, 3, NODES);
    g.rack = 40;
    g.trust = 100;
    for (int i = 0; i < MARKETS; i++)
        g.product[i] = (Product){MAX_LEVEL, 4, 4, ELITE, 5, 0};
    recalc();
    for (int t = 1; t <= GLOBAL; t++) {
        advance(SECS);
        assert(s.gross <= 6 * 40 * 4 || t == GLOBAL);
        assert(s.valuation < TARGET && !g.won);
    }
    advance(20 * SECS);
    assert(g.won > GLOBAL * SECS);
    printf("Fully upgraded stress case reached target at %d minutes.\n", g.won / 60);
}
// One management pass per cycle. No arcade or bonus items needed.
// All investments go through the same functions the GBA buttons use.
static void manage(int style) {
    if (g.story <= quarter()) decide((quarter() + style) % 2);
    if (!g.active.secs) sign_deal(0);
    if (g.seconds % 180 == 0) {
        for (int b = 0; b < badge_count(); b++)
            if (badge_met(b) && !badge_taken(b)) claim(b);
    }
    for (int j = 0; j < 4; j++) {
        int best = -1, priority = 10000;
        for (int i = 0; i < NODES; i++) {
            if (!can_study(i)) continue;
            int p = tech_cost(i) * (g.tech[i] ? 2 : 1);
            if (i % 6 == style) p = p * 3 / 4;
            if (p < priority) {
                priority = p;
                best = i;
            }
        }
        if (best < 0 || tech_cost(best) > g.rp) break;
        study(best);
    }
    if (g.cash > machine_cost(0) + 20 && s.load * 100 > s.cpu * 62 && g.rack < 40) facility(0);
    if (s.staff == s.spaces && g.office < 8 && g.cash > machine_cost(1) + 90 && s.net > 14)
        facility(1);
    int first[] = {AUDIT, OPS, SCI,   DEV, SALES, SCI, OPS,  AUDIT,
                   DEV,   SCI, SALES, DEV, OPS,   SCI, AUDIT};
    if (s.staff < COUNT(first) && s.staff < s.spaces && s.net > 7 && g.cash > 70)
        staffing(first[s.staff], 1);
    if (g.trust < 82)
        g.policy = 3;
    else
        g.policy = 0;
    if (g.job == -1) {
        int k = -1;
        for (int j = 0; j < MARKETS; j++) {
            int i = (j + style) % 6;
            if (!owned(markets[i].tech) || g.product[i].level == MAX_LEVEL) continue;
            if (k < 0 || g.product[i].level < g.product[k].level) k = i;
        }
        if (k >= 0) {
            Product p = g.product[k];
            p.level++;
            p.price = PLUS;
            p.arch = owned(19) ? 2 : owned(6) ? 1 : 0;
            p.data = owned(59) ? 4 : owned(32) ? 3 : owned(13) ? 2 : owned(5) ? 1 : 0;
            if (g.cash >= build_price(k, p) + 10) train(k, p);
        }
    }
    for (int i = 0; i < MARKETS; i++)
        if (g.product[i].level) {
            g.product[i].price = s.quality[i] > 83 + scale() * 3 ? ELITE : PLUS;
        }
    recalc();
}
static void snapshot(const char *path) {
    save();
    FILE *fp = fopen(path, "wb");
    assert(fp);
    assert(fwrite(save_ram, 1, 32768, fp) == 32768);
    fclose(fp);
}
static void campaign(int style, int debug) {
    found("HARBOR", style, style, 124 + style);
    for (int t = 0; t < 480 && !g.won; t++) {
        manage(style);
        if (!style && t == 86) snapshot("build/office.sav");
        if (!style && t == 300) snapshot("build/final.sav");
        if (t % 30 == 0 && debug)
            printf("%3dm $%5dk net%4d GPU%4d/%4d score%3d lab%3d staff%2d models%3d trust%3d "
                   "value%3dM\n",
                   t, g.cash, s.net, s.load, s.cpu, s.quality[0], s.stars, s.staff, s.levels,
                   g.trust, s.valuation / 1000);
        advance(SECS);
        if (g.won) assert(g.won >= GLOBAL * 60);
    }
    printf("%-10s reached $%dM at %d minutes (%d builds, %d ranks, %d contracts)\n",
           founders[style], s.valuation / 1000, g.won / 60, g.trained, s.stars, g.deals);
    assert(g.won);
}
static void slow(int founder, int pace, int markets_used, int debug) {
    found("LANTERN", founder, 1, 3125);
    for (int t = 0; t < 720 && !g.won; t++) {
        // Casual player with longer gaps between decisions. No contracts,
        // arcade, borrowing, campaigns, or milestone rewards.
        if (t % pace == 0) {
            if (g.story <= quarter()) decide((quarter() + founder) % 2);
            for (int j = 0; j < 3; j++) {
                int i;
                for (i = 0; i < NODES && g.tech[i]; i++) {
                }
                if (i == NODES) {
                    for (i = 0; i < NODES && !can_study(i); i++) {
                    }
                }
                if (i == NODES || g.rp < tech_cost(i)) break;
                study(i);
            }
            if (g.cash > machine_cost(0) + 25 && s.load * 100 > s.cpu * 70 && g.rack < 40)
                facility(0);
            if (s.staff == s.spaces && g.office < 4 && g.cash > machine_cost(1) + 100 && s.net > 12)
                facility(1);
            int hire[] = {AUDIT, DEV, SCI,   SALES, DEV, OPS, SCI,  AUDIT,
                          DEV,   SCI, SALES, DEV,   OPS, SCI, AUDIT};
            if (s.staff < COUNT(hire) && s.staff < s.spaces && s.net > 9 && g.cash > 70)
                staffing(hire[s.staff], 1);
            if (g.trust < 80)
                g.policy = 3;
            else
                g.policy = 0;
            for (int i = 0; i < markets_used; i++)
                if (g.product[i].level)
                    g.product[i].price = s.quality[i] > 75 + scale() * 4 ? ELITE : PLUS;
            recalc();
            if (g.job < 0) {
                int k = 0;
                for (int i = 1; i < markets_used; i++)
                    if (owned(markets[i].tech) && g.product[i].level < g.product[k].level) k = i;
                Product p = g.product[k];
                p.level++;
                p.price = PLUS;
                p.arch = owned(19) ? 2 : 0;
                p.data = owned(59) ? 4 : owned(13) ? 2 : 0;
                if (g.cash > build_price(k, p) + 15) train(k, p);
            }
            if (!g.eta && g.cash > 2000) {
                for (int i = 0; i < PORTS; i++)
                    if (!g.sites[i] && i % 6 < markets_used && g.cash > site_price(i) * 3) {
                        develop(i, (i / 6) % 3);
                        break;
                    }
            }
        }
        if (debug && t % 60 == 0)
            printf("%dm net%d lab%d models%d sites%d value%dM\n", t, s.net, s.stars, s.levels,
                   s.branches, s.valuation / 1000);
        advance(SECS);
    }
    assert(g.won > GLOBAL * SECS);
    printf("%d markets, %d-minute visits, $%dM at %d minutes\n", markets_used, pace,
           s.valuation / 1000, g.won / 60);
}
static void input_test(void) {
    // Long-running random controller passes include accidental chords.
    srand(5);
    for (int i = 0; i < 36000; i++) {
        if (i % 1200 == 0) {
            go(HOME, 0);
            found("1234567890", 0, 2, 15363);
            g.cash = 3000000;
            g.rp = 40000;
            g.seconds = 19000;
            memset(g.tech, 2, NODES);
            recalc();
        }
        int k = 1 << (rand() % 10);
        if (rand() % 5 == 0) k |= 1 << (rand() % 10);
        step(k, rand() % 60 + 1);
        step(0, 2);
        draw();
        assert(cursor >= 0 && cursor < 90 && g.rp >= 0 && g.cash >= 0);
    }
    puts("Random controller passes OK.");
}
int main(int argc, char **argv) {
    (void)argv;
    screen = pixels;
    if (argc > 1 && !strcmp(argv[1], "controller")) {
        input_test();
        return 0;
    }
    story_test();
    mechanics();
    regression_test();
    limit_test();
    arcade_test();
    puts("3,000 relay boards, duplicate digits and catch collisions passed.");
    for (int i = 0; i < 4; i++)
        campaign(i, argc > 1);
    slow(2, 2, 6, argc > 1);
    slow(1, 3, 4, argc > 1);
    slow(0, 4, 3, argc > 1);
    return 0;
}
