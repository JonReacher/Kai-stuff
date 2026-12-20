#include "game.h"

Company g;
Stats s;

int randn(int n) {
    uint32_t x = g.seed;
    x ^= x << 13;
    x ^= x >> 17;
    x ^= x << 5;
    g.seed = x;
    return (x >> 1) % n;
}
int region_id(void) {
    return min(5, quarter() / 5);
}

// A straight line continues a specialty. Junctions allow a detour or
// require two fields. Return 0 (root), 1 (single), 2 (either), 3 (both).
int parents(int i, int *a, int *b) {
    int col = i / LANES, row = i % LANES;
    *a = i - LANES;
    *b = -1;
    if (!col) return 0;
    if (col % 3 == 1) {
        *b = *a + (row % 2 ? -1 : 1);
        return 2;
    }
    if (col % 3 == 2 && row > 0 && row < 5) {
        *b = *a + (row % 2 ? 1 : -1);
        return (col + row) % 2 ? 3 : 2;
    }
    return 1;
}
int can_study(int i) {
    int a, b, k = parents(i, &a, &b);
    if (g.tech[i] >= 3) return 0;
    if (k == 2) return owned(a) || owned(b);
    return owned(a) && owned(b);
}
int tech_cost(int i) {
    int t = i / LANES;
    return (6 + 3 * t + t * t) * (2 + g.tech[i]) / 2;
}
void study(int i) {
    if (g.tech[i] == 3) {
        message("Fully researched");
        return;
    }
    if (!can_study(i)) {
        message("Connect the previous column");
        return;
    }
    if (g.rp < tech_cost(i)) {
        message("Earn more RP");
        return;
    }
    g.rp -= tech_cost(i);
    g.tech[i]++;
    recalc();
    sfx(S_GOOD);
}
int trend(int i) {
    int hot = (quarter() * 5 + g.color) % MARKETS;
    return hot == i ? 18 : ((hot + 2) % MARKETS == i ? -12 : 0);
}
int quality(int i, Product p) {
    static const int arch[] = {0, 3, 5, 12, 16}, data[] = {0, 5, 7, 10, 15};
    return 24 + 4 * min(p.level, 18) + 3 * max(0, p.level - 18) + s.local[i] + arch[p.arch] +
           data[p.data] + s.fx[QUALITY] + g.crew[DEV] * 2 + (p.arch == markets[i].arch ? 5 : 0) +
           (p.data == markets[i].corpus ? 5 : 0);
}
int load(Product p) {
    static const int units[] = {3, 2, 1, 5, 4};
    return units[p.arch] + p.level / 9;
}
static int client_goal(int i, Product p) {
    if (!p.level) return 0;
    int bar = 25 + 3 * scale() + max(0, scale() - 10) * 3 + markets[i].need;
    int price_drag[] = {-25, 0, 19, 51};
    int fit = quality(i, p) - bar - price_drag[p.price];
    int loyalty = min(24, s.fx[LOYAL]);
    int percent = 51 + min(18, s.shops * 2) + (g.trust - 60) / 2 + loyalty + fit + trend(i) +
                  (p.ads ? 18 + s.fx[BOOST] : 0) + (g.policy == 2 ? 10 : 0);
    return clamp((s.cap[i] * percent + 50) / 100, 1, s.cap[i]);
}
int estimate(int i, int rate, Product product) {
    product.price = rate;
    return client_goal(i, product);
}
int pay(int r) {
    static const int cost[] = {4, 4, 3, 3, 3};
    return cost[r];
}
int hire_cost(int role) {
    return pay(role) * (3 + g.crew[role]);
}
int credit(void) {
    return 150 + g.office * 100;
}
static int rival(int r) {
    // Each competitor has a different seasonal edge.
    return (38 + ((quarter() + r * 7) * 11 % 31) + min(quarter(), 24)) * s.cap[0] * 14 / 100;
}
void recalc(void) {
    s = (Stats){0};
    for (int i = 0; i < EFFECTS; i++)
        s.fx[i] = g.perks[i] * bonus[i] * 2;
    for (int i = 0; i < NODES; i++) {
        int rank = g.tech[i];
        if (!rank) continue;
        s.nodes++;
        s.stars += rank;
        int e = tree[i].effect, x = tree[i].extra;
        s.fx[e] += bonus[e] * rank;
        if (rank >= 2) s.fx[x] += bonus[x];
    }
    for (int i = 0; i < PORTS; i++)
        if (g.sites[i]) {
            s.branches++;
            if (g.sites[i] == 1) {
                s.local[i % 6] += 6;
                s.labs++;
            }
            if (g.sites[i] == 2) s.shops++;
            if (g.sites[i] == 3) s.exchanges++;
        }
    s.fx[SPEED] += s.labs * 3;
    s.fx[POWER] += s.exchanges * 5;
    s.fx[SHIELD] += s.exchanges;
    s.fx[BOOST] += s.shops * 2;
    for (int r = 0; r < ROLES; r++) {
        s.staff += g.crew[r];
        s.payroll += pay(r) * g.crew[r];
    }
    s.spaces = 3 + g.office * 4;
    s.payroll = s.payroll * (100 - min(40, s.fx[THRIFT])) / 100;
    s.cpu = (25 + g.rack * 16 + g.rack * g.rack / 2) *
            (100 + s.fx[POWER] + g.crew[OPS] * 8 + (g.founder == MAKER ? 30 : 0)) / 100;
    s.power = g.rack * 3;
    s.rent = 2 + g.office * 4;
    s.interest = (g.debt + (g.founder == STEWARD ? 99 : 49)) / (g.founder == STEWARD ? 100 : 50);
    s.burn = s.payroll + s.power + s.rent + s.interest;
    s.available = s.cpu;
    if (g.job >= 0) s.available = s.cpu * (100 - g.allocation * 15) / 100;
    s.speed = (70 + g.allocation * 30 + s.fx[SPEED] + 6 * g.crew[DEV] + (g.policy == 1 ? 15 : 0)) *
              (65 + g.morale / 2) / 100;
    int open = 0, risk = 0;
    for (int i = 0; i < MARKETS; i++) {
        Product p = g.product[i];
        // Each market has its own finite pool of business accounts.
        // The last undersea link opens international sales in cycle 301.
        s.cap[i] = cycle() < GLOBAL ? 5 + cycle() * 36 / GLOBAL : min(160, 75 + (cycle() - GLOBAL));
        s.quality[i] = quality(i, p);
        s.demand[i] = client_goal(i, p);
        if (!p.level) continue;
        s.released++;
        s.levels += p.level;
        s.load += min(p.clients, s.demand[i]) * load(p);
        if (!p.price) open++;
        if (!p.data) risk += 2;
        if (p.price == ELITE) risk += 2;
    }
    for (int i = 0; i < MARKETS; i++) {
        Product p = g.product[i];
        // Only clients willing to pay the current price are billed.
        int bill = min(p.clients, s.demand[i]);
        s.active[i] = s.load > s.available ? bill * s.available / s.load : bill;
        s.clients += s.active[i];
        s.sales[i] = s.active[i] * price[p.price];
        s.gross += s.sales[i];
    }
    s.net = s.gross - s.burn;
    s.danger = clamp(risk + scale() / 2 + (s.load > s.available ? 15 : 0) - g.crew[AUDIT] * 5 -
                         s.fx[SHIELD],
                     0, 75);
    s.ideas = (6 + s.fx[IDEAS] + 4 * g.crew[SCI] + 3 * open + prestige(XP_IDEA)) *
              (100 + (g.founder == RESEARCHER ? 25 : 0) + (g.policy == 1 ? 30 : 0) +
               (g.policy == 2 ? -15 : 0)) *
              (65 + g.morale / 2) / 10000;
    // 100 times the trailing six cycles' average recurring billings.
    for (int j = 0; j < 6; j++)
        s.valuation += g.shares[j] * 100;
    s.valuation /= 6;
    s.rank = 1;
    for (int i = 0; i < 3; i++) {
        g.rivals[i] = rival(i);
        if (g.rivals[i] > s.gross) s.rank++;
    }
}
int build_price(int i, Product p) {
    const int cost[] = {0, 4, 6, 14, 20}, data[] = {0, 4, 3, 9, 16};
    return (9 + p.level * p.level * 2 + cost[p.arch] + data[p.data] + markets[i].need) *
           (g.founder == MAKER ? 80 : 100) / 100;
}
int build_time(int i, Product p) {
    const int time[] = {0, 4, -4, 24, 16};
    return 14 + 5 * p.level + time[p.arch] + 3 * p.data + i * 3;
}
void train(int i, Product p) {
    if (g.job >= 0) {
        message("Training bay busy");
        return;
    }
    if (!owned(markets[i].tech)) {
        message("Research this market first");
        return;
    }
    if (p.level != min(MAX_LEVEL, g.product[i].level + 1)) {
        message("Model changed. Reopen design");
        return;
    }
    if (!owned(arch_node[p.arch]) || !owned(data_node[p.data])) {
        message("Research these parts");
        return;
    }
    if (p.level > MAX_LEVEL) {
        message("Model at level cap");
        return;
    }
    int cost = build_price(i, p);
    if (g.cash < cost) {
        message("Need more cash");
        return;
    }
    g.cash -= cost;
    g.job = i;
    g.plan = p;
    g.jobcost = cost;
    g.left = g.duration = build_time(i, p) * 100;
    recalc();
    message("Training started");
    sfx(S_YES);
}
void boost(int seconds) {
    if (g.job < 0) return;
    g.left -= seconds ? seconds * 100 : s.speed;
    if (g.left > 0) return;
    Product *p = &g.product[g.job];
    p->arch = g.plan.arch;
    p->data = g.plan.data;
    p->level = g.plan.level;
    if (p->level == 1) {
        p->clients = 2;
        p->price = g.plan.price;
    }
    g.job = -1;
    g.left = 0;
    g.trained++;
    g.fame += 2;
    recalc();
    message("New model live!");
    sfx(S_GOOD);
}
int promo_cost(int i) {
    return 5 + s.cap[i] / 2;
}
void promote(int i) {
    if (!g.product[i].level) {
        message("Launch a model first");
        return;
    }
    if (g.cash < promo_cost(i)) {
        message("Need more cash");
        return;
    }
    if (g.product[i].ads) {
        message("Campaign is live");
        return;
    }
    g.cash -= promo_cost(i);
    g.product[i].ads = g.founder == SPEAKER ? 8 : 4;
    g.product[i].clients = min(s.cap[i], g.product[i].clients + 2 + g.crew[SALES]);
    recalc();
    sfx(S_YES);
}
void staffing(int role, int dir) {
    if (dir < 0) {
        if (!g.crew[role]) {
            message("No staff in this role");
            return;
        }
        g.crew[role]--;
        g.morale = max(15, g.morale - 2);
    } else {
        if (g.crew[role] >= 10) {
            message("Role fully staffed");
            return;
        }
        if (s.staff >= s.spaces) {
            message("Expand office in Compute");
            return;
        }
        if (g.cash < hire_cost(role)) {
            message("Need more cash");
            return;
        }
        g.cash -= hire_cost(role);
        g.crew[role]++;
    }
    recalc();
    sfx(S_YES);
}
int machine_cost(int which) {
    if (which == 0) return 30 + g.rack * g.rack * 2;
    return 65 + g.office * g.office * 18;
}
void facility(int which) {
    int *p = which ? &g.office : &g.rack;
    if (*p >= (which ? 12 : 40)) {
        message("Fully built");
        return;
    }
    if (g.cash < machine_cost(which)) {
        message("Need more cash");
        return;
    }
    g.cash -= machine_cost(which);
    (*p)++;
    recalc();
    sfx(S_GOOD);
}
void finance(int which) {
    if (!which) {
        if (g.debt + 50 > credit()) {
            message("Credit line full");
            return;
        }
        g.debt += 50;
        g.cash += 50;
    } else {
        if (!g.debt) {
            message("No debt left");
            return;
        }
        if (g.cash < 50) {
            message("Need $50k cash");
            return;
        }
        g.debt -= 50;
        g.cash -= 50;
    }
    recalc();
    sfx(S_YES);
}
void decide(int option) {
    if (g.story >= STORIES || g.story > quarter()) return;
    g.choices[g.story] = option;
    g.perks[news[g.story++].perk[option]]++;
    g.fame += 4;
    recalc();
    sfx(S_GOOD);
}
static void offer(int i) {
    Deal *d = g.offers + i;
    int t = randn(TYPES);
    if (i == 0) t = randn(2) ? GAIN_RP : GROSS;
    if (i == 1) t = randn(2) ? TRAIN : PLAY;
    if ((t == EXPAND && g.office >= 12) || (t == TRAIN && s.levels >= MARKETS * MAX_LEVEL - 1) ||
        (t == STARS && s.stars >= NODES * 3 - 4))
        t = GAIN_RP;
    int target[] = {min(s.cap[0] * MARKETS, max(4, s.clients + 1 + s.clients / 8)),
                    max(15, s.gross * 3),
                    s.ideas * 4,
                    2,
                    3,
                    max(2, 5 - scale() / 8),
                    4,
                    10};
    *d = (Deal){t, target[t], 0, 25 + scale() * 4 + i * 8, SECS * (6 + i), randn(COUNT(client))};
}
int progress(Deal d) {
    int total[] = {s.clients,  g.earned, g.insights, g.trained,
                   g.activity, s.stars,  s.spaces,   g.fame};
    return total[d.type] - d.base;
}
// Display and sign the same terms, even if a goal became obsolete
// between board refreshes. Never change an already signed contract.
Deal quote(int i) {
    Deal d = g.offers[i];
    if ((d.type == CLIENTS && d.goal <= s.clients) || (d.type == EXPAND && g.office >= 12) ||
        (d.type == STARS && d.goal > NODES * 3 - s.stars)) {
        d.type = GROSS;
        d.goal = max(15, s.gross * 2);
    }
    d.prize = d.prize * (100 + s.fx[BOUNTY]) / 100;
    return d;
}
void sign_deal(int i) {
    if (g.active.secs) {
        message("Already under contract");
        return;
    }
    g.active = quote(i);
    if (g.active.type != CLIENTS) g.active.base = progress(g.active);
    offer(i);
    message("Deal signed");
    sfx(S_YES);
}
int award(int game, int score, int rating) {
    g.games[game]++;
    g.records[game] = max(score, g.records[game]);
    if (!rating) return 0;
    g.activity++;
    g.xp[game] += 5 * rating;
    g.fame += rating;
    int gain;
    if (game == XP_CASH) {
        gain = (5 + scale() + prestige(game)) * rating;
        g.cash += gain;
    } else if (game == XP_IDEA) {
        gain = (3 + scale() / 2) * rating;
        g.rp += gain;
        g.insights += gain;
        boost(8 * rating);
    } else {
        gain = 3 * rating;
        g.trust = min(100, g.trust + gain);
        g.morale = min(100, g.morale + gain);
    }
    recalc();
    return gain;
}
// At most one scheduled build per cycle, in round-robin order. A slow
// build never blocks other products on cost alone.
const int reserves[6] = {0, 50, 200, 500, 1000, 5000};
static void automate(void) {
    if (!g.auto_train || g.job != -1 || !owned(8)) return;
    int keep = reserves[g.reserve] + 3 * max(0, -s.net);
    for (int j = 0; j < MARKETS; j++) {
        int i = (j + g.next_market) % MARKETS;
        Product p = g.product[i];
        if (!(g.auto_train & (1 << i)) || !p.level || p.level == MAX_LEVEL) continue;
        p.level++;
        if (g.cash - keep < build_price(i, p)) continue;
        train(i, p);
        g.next_market = (i + 1) % MARKETS;
        return;
    }
}
static void settle(void) {
    for (int i = HIST - 1; i; i--) {
        g.shares[i] = g.shares[i - 1];
        g.profits_log[i] = g.profits_log[i - 1];
    }
    g.shares[0] = s.gross;
    g.profits_log[0] = s.net;
    g.cash += s.net;
    g.earned += s.gross;
    g.paid += s.burn;
    g.profits = s.net > 0 ? g.profits + 1 : 0;
    g.insights += s.ideas;
    g.rp += s.ideas;
    int relief = g.policy == 3 ? 5 : (g.policy == 0 ? 1 : -2);
    g.morale = clamp(g.morale + relief, 20, 100);
    int growth = 1 + s.shops / 2 + s.fx[REACH] / 12 + g.crew[SALES] + (g.policy == 2 ? 2 : 0);
    int goodwill = 0;
    for (int i = 0; i < MARKETS; i++) {
        Product *p = &g.product[i];
        if (!p->level) continue;
        if (!p->price) goodwill++;
        p->clients += clamp(s.demand[i] - p->clients, -5, growth + (p->ads ? 4 : 0));
        if (p->ads) p->ads--;
    }
    if (randn(100) < s.danger) {
        g.strikes++;
        g.trust -= 8;
        message("Service incident! Trust -8");
        sfx(S_NO);
    }
    g.trust = clamp(g.trust + goodwill + min(2, g.crew[AUDIT]) + prestige(XP_TRUST) / 4 +
                        (s.load > s.available ? -3 : 0) + (g.policy == 3 ? 1 : 0),
                    10, 100);
    if (g.cash < 0) {
        // A bridge grant comes with mandatory downsizing, never a dead save.
        for (int j = 0; j < ROLES; j++)
            g.crew[j] /= 2;
        g.rack = g.rack * 3 / 4;
        g.morale = 40;
        g.cash = 60 + 10 * scale();
        g.trust = max(10, g.trust - 8);
        g.profits = 0;
        message("Rescue grant! Cuts to crew & GPUs");
        sfx(S_NO);
    }
    if (cycle() % QUARTER == 0) {
        g.last_win = s.rank;
        if (s.rank == 1) {
            g.lead++;
            g.fame += 10;
            g.cash += 20 + 5 * scale();
        }
        message(g.story < STORIES ? "New quarter! Check Press" : "Quarter settled. New trends!");
        sfx(S_BONUS);
    }
    recalc();
    if (cycle() % 3 == 0)
        for (int i = 0; i < 3; i++)
            offer(i);
    if (!g.won && s.valuation >= TARGET && g.trust >= 60 && g.profits >= 3) {
        g.won = g.seconds;
        message("Wealth target reached!");
        sfx(S_WIN);
    }
}
void second(void) {
    // Completions on a billing tick still use the closing cycle's market.
    if (g.job >= 0) boost(0);
    if (g.eta > 0 && !--g.eta) {
        g.sites[g.site] = g.permit + 1;
        g.fame += 8;
        recalc();
        sfx(S_GOOD);
        message("New branch open!");
    }
    g.seconds++;
    if (g.seconds % SECS == 0) {
        settle();
        automate();
    }
    if (g.active.secs) {
        if (progress(g.active) >= g.active.goal) {
            g.cash += g.active.prize;
            g.deals++;
            g.fame += 5;
            g.active.secs = 0;
            message("Contract paid!");
            sfx(S_BONUS);
        } else if (!--g.active.secs) {
            message("Deal expired. Pick a new one");
        }
    }
    g.cash = min(9999999, g.cash);
    g.rp = min(999999, g.rp);
    if (g.seconds % 30 == 0) save();
}
void found(const char *name, int founder, int color, int seed) {
    g = (Company){.founder = founder,
                  .color = color,
                  .seed = seed | 1,
                  .cash = 180,
                  .rp = 30,
                  .trust = 70,
                  .morale = 75,
                  .job = -1,
                  .allocation = 1,
                  .reserve = 2,
                  .sound = 1,
                  .music = 1};
    for (int i = 0; i < 10 && name[i]; i++)
        g.name[i] = name[i];
    for (int i = 0; i < MARKETS; i++)
        for (int j = 0; markets[i].name[j]; j++)
            g.brand[i][j] = markets[i].name[j];
    if (founder == RESEARCHER) g.rp = 65;
    if (founder == SPEAKER) g.cash += 95;
    if (founder == STEWARD) g.trust = 90;
    recalc();
    for (int i = 0; i < 3; i++)
        offer(i);
}
