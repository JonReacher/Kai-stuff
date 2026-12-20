#include "game.h"

// One undirected network. A connected guest can be inspected, but only
// rooted machines can forward traffic or host programs.
#define NODE(h) (1u << (h))
const Device devices[HOSTS] = {
    // name, max cash, minimum level, RAM in KiB, security floor, neighbors
    [HOME] = {"home", 0, 0, 8, 0, NODE(GB) | NODE(GBC)},
    [GB] = {"gb", 400, 1, 2, 5, NODE(HOME) | NODE(GBC) | NODE(GBA)},
    [GBC] = {"gbc", 650, 1, 4, 10, NODE(HOME) | NODE(GB) | NODE(DS)},
    [GBA] = {"gba", 1800, 2, 8, 10, NODE(GB) | NODE(DS) | NODE(DSI)},
    [DS] = {"ds", 3200, 3, 12, 15, NODE(GBC) | NODE(GBA) | NODE(N3DS)},
    [DSI] = {"dsi", 8500, 5, 16, 15, NODE(GBA) | NODE(N3DS)},
    [N3DS] = {"3ds", 20000, 7, 32, 20, NODE(DS) | NODE(DSI)}};
const char *const programs[FILES] = {"farm", "drain", "prep"};
const char *const operations[OPS] = {"-",      "hack",   "grow",   "weaken", "wait",
                                     "exit",   "goto 1", "goto 2", "goto 3", "goto 4",
                                     "goto 5", "goto 6", "goto 7", "goto 8"};
const char *const guards[GUARDS] = {"always", "sec >=", "sec <=", "cash <=", "cash >="};
const char *const parts[PARTS] = {"home RAM", "clock", "hack yield"};
static const unsigned xp_needed[] = {0, 0, 36, 144, 400, 1000, 2400, 5200, 10600, 22000, 48000};
enum { MAX_LEVEL = sizeof xp_needed / sizeof *xp_needed - 1 };

int level(const Save *s) {
    int lv = 1;
    while (lv < MAX_LEVEL && s->xp >= xp_needed[lv + 1])
        ++lv;
    return lv;
}
unsigned next_level(const Save *s) {
    int lv = level(s);
    return lv == MAX_LEVEL ? 0 : xp_needed[lv + 1];
}

int route(const Save *s, int to, uint8_t path[HOSTS]) {
    uint8_t queue[HOSTS] = {HOME}, parent[HOSTS] = {0};
    int seen = NODE(HOME), end = 1;
    for (int q = 0; q < end; ++q) {
        int i = queue[q];
        if (i == to) {
            int len = 0;
            do {
                path[len++] = i;
                i = parent[i];
            } while (path[len - 1] != HOME);
            return len; // destination first, home last
        }
        if (!owns(s, i)) continue;
        for (int k = 1; k < HOSTS; ++k) {
            if (adjacent(i, k) && !(seen & NODE(k))) {
                seen |= NODE(k);
                queue[end++] = k;
                parent[k] = i;
            }
        }
    }
    return 0;
}

int ram(const Save *s, int host) {
    return host == HOME ? devices[HOME].ram << s->part[RAM] : devices[host].ram;
}
int used(const Save *s, int host) {
    int total = 0;
    for (int i = 0; i < SLOTS; ++i)
        if (s->job[i].active && s->job[i].host == host) total += COST * s->job[i].threads;
    return total;
}
int jobs(const Save *s) {
    int total = 0;
    for (int i = 0; i < SLOTS; ++i)
        total += s->job[i].active;
    return total;
}
int job_slot(const Save *s, int index) {
    for (int i = 0; i < SLOTS; ++i)
        if (s->job[i].active && !index--) return i;
    return -1;
}
int price(const Save *s, int part) {
    static const int costs[PARTS][6] = {{600, 3600, 21000, 100000, 0},
                                        {350, 2200, 10000, 60000, 250000, 0},
                                        {500, 2800, 16000, 80000, 350000, 0}};
    return costs[part][s->part[part]];
}

int duration(const Save *s, int op, int target) {
    if (op == WAIT) return 60;
    int cost = (op == HACK ? 90 : op == GROW ? 114 : 138) + 12 * devices[target].level;
    return cost * 100 / (96 + 4 * level(s) + 22 * s->part[CPU]);
}

// Returns the projected change. Jobs competing for a target use its actual
// funds and security at completion, so a preview may differ from the payout.
int effect(const Save *s, int op, int target, int threads) {
    int cap = devices[target].capacity, cash = s->funds[target], sec = s->security[target];
    switch (op) {
    case HACK: {
        int cut = 15 + 3 * s->part[YIELD];
        return min_int(cash, cap * cut * threads * (100 - sec) / 10000);
    }
    case GROW: return min_int(cap - cash, cap * threads / 4);
    case WEAKEN: return min_int(sec - devices[target].floor, 20 * threads);
    default: return 0;
    }
}

static int matches(Line line, const Save *s, int target) {
    int sec = s->security[target];
    unsigned cash = s->funds[target] * 100, threshold = devices[target].capacity * line.limit;
    switch (line.guard) {
    case SEC_HIGH: return sec >= line.limit;
    case SEC_LOW: return sec <= line.limit;
    case CASH_LOW: return cash <= threshold;
    case CASH_HIGH: return cash >= threshold;
    default: return 1;
    }
}

// Only work and wait consume time. Stop zero-time cycles before they can
// block another script or the controller. A program wraps at line eight.
int resolve(Job *j, const Save *s) {
    int visited = 0;
    while (!(visited & (1 << j->next))) {
        j->pc = j->next;
        visited |= 1 << j->pc;
        j->next = (j->pc + 1) % LINES;
        Line line = s->file[j->file][j->pc];
        if (line.op == BLANK || !matches(line, s, j->target)) continue;
        if (line.op == STOP) return STOP;
        if (line.op >= JUMP) {
            j->next = line.op - JUMP;
            continue;
        }
        j->operation = line.op;
        j->left = j->duration = duration(s, line.op, j->target);
        return line.op;
    }
    return BLANK;
}

int deploy(Game *g) {
    Save *s = &g->s;
    if (!owns(s, g->host) || !g->target || !owns(s, g->target)) return NEED_ROOT;
    if (used(s, g->host) + g->threads * COST > ram(s, g->host)) return FULL_RAM;
    int slot = 0;
    while (slot < SLOTS && s->job[slot].active)
        ++slot;
    if (slot == SLOTS) return TOO_MANY;
    Job j = {.active = 1, .host = g->host, .target = g->target, .threads = g->threads, .file = g->file};
    int op = resolve(&j, s);
    if (op == BLANK || op == STOP) return INVALID;
    s->job[slot] = j;
    g->process = 0;
    for (int i = 0; i < slot; ++i)
        g->process += s->job[i].active;
    return OK;
}

static void finish(Game *g, Job *j, int manual) {
    Save *s = &g->s;
    int i = j->target, op = j->operation, count = j->threads;
    int change = effect(s, op, i, count);
    int xp = change ? (devices[i].level + 1) * (manual ? 3 : min_int(count, 4)) : 0;
    const char *name = devices[i].name;
    if (op == HACK) {
        s->funds[i] -= change;
        s->income[s->seconds % 5] += change;
        s->money = min_int(999999999, s->money + change);
        j->earned = min_int(999999999, j->earned + change);
        if (change) s->security[i] = min_int(100, s->security[i] + 7 * count);
        if (manual) {
            if (change)
                log_line(g, PROFIT, "%s  +$%d  +%d xp", name, change, xp);
            else
                log_line(g, ERROR, s->funds[i] ? "No yield. Try weaken." : "Empty. Try grow.");
        }
    } else if (op == GROW) {
        s->funds[i] += change;
        if (change) s->security[i] = min_int(100, s->security[i] + 4 * count);
        if (manual) log_line(g, NORMAL, "%s  +$%d in reserve  +%d xp", name, change, xp);
    } else if (op == WEAKEN) {
        s->security[i] -= change;
        if (manual) log_line(g, NORMAL, "%s  -%d%% security  +%d xp", name, change, xp);
    }
    int old = level(s);
    s->xp = min_int(999999999, s->xp + xp);
    if (level(s) > old) {
        log_line(g, BRIGHT, "Level %d reached.", level(s));
        for (int k = GB; k < HOSTS; ++k)
            if (devices[k].level == level(s))
                log_line(g, BRIGHT, "Root access available on %s.", devices[k].name);
        g->sound = SUCCESS;
        g->dirty = 1;
    }
}

static void advance(Game *g, Job *j, int frames, int manual) {
    if (!j->active) return;
    while (frames >= j->left) {
        frames -= j->left;
        finish(g, j, manual);
        if (manual) {
            j->active = 0;
            g->dirty = 1;
            return;
        }
        int op = resolve(j, &g->s);
        if (op == STOP || op == BLANK) {
            j->active = 0;
            log_line(g, op == STOP ? NORMAL : ERROR, "%s on %s: %s", programs[j->file],
                     devices[j->host].name, op == STOP ? "exited" : "no runnable line");
            g->dirty = 1;
            return;
        }
    }
    j->left -= frames;
}

void simulate(Game *g, int frames) {
    Save *s = &g->s;
    // Advance to the next completion, preserving the order of competing
    // scripts when a rendered frame spans several hardware ticks.
    while (frames > 0) {
        int step = min_int(frames, 60 - s->frames);
        if (s->manual.active) step = min_int(step, s->manual.left);
        for (int i = 0; i < SLOTS; ++i)
            if (s->job[i].active) step = min_int(step, s->job[i].left);
        advance(g, &s->manual, step, 1);
        for (int i = 0; i < SLOTS; ++i)
            advance(g, &s->job[i], step, 0);
        frames -= step;
        s->frames += step;
        if (s->frames == 60) {
            s->frames = 0;
            ++s->seconds;
            s->income[s->seconds % 5] = 0;
        }
    }
}
