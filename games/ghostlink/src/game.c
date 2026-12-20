#include "game.h"

const char *const names[COUNT] = {
    "GAME BOY", "ATARI 2600", "NES", "ATARI LYNX",
    "GAME BOY POCKET", "ATARI 7800", "MASTER SYSTEM", "GAME GEAR",
    "GAME BOY COLOR", "SNES", "GENESIS", "ATARI JAGUAR",
    "GAME BOY ADVANCE", "NINTENDO 64", "PLAYSTATION", "DREAMCAST",
    "GBA SP", "GAMECUBE", "NINTENDO DS", "PSP",
    "GAME BOY MICRO", "WII", "DS LITE", "NINTENDO 3DS"
};
const char *const zones[DISTRICTS] = {
    "ROOFTOP", "NIGHT MARKET", "SKY RAIL", "NEON HARBOR", "RADIO HILL", "MIDNIGHT ARCADE"
};
const char *const echoes[COUNT] = {
    "MOM, JUST ONE MORE LEVEL.",
    "YOUR INITIALS STILL TOP THE BOARD.",
    "IT WORKS IF YOU WIGGLE THE CART.",
    "SIX BATTERIES. ONE ROAD TRIP.",
    "FOUND IT IN MY WINTER COAT.",
    "MY DAD KEPT THE OLD JOYSTICK.",
    "A SECRET GAME WITH NO CART IN.",
    "I PLAYED UNDER THE COVERS.",
    "WE TRADED IN THE SCHOOLYARD.",
    "TAKE PLAYER TWO. I WILL WAIT.",
    "THAT BASS LINE SHOOK THE TV.",
    "WHO NEEDS THIS MANY BUTTONS?",
    "STREETLIGHTS LIT THE SCREEN.",
    "NO PEEKING AT MY QUARTER.",
    "THE DISC SKIPS AT THE GOOD PART.",
    "MY SAVE BEEPS IN MY POCKET.",
    "FIRST TIME I COULD PLAY AT NIGHT.",
    "CARRIED IT HERE BY THE HANDLE.",
    "SENT YOU A DRAWING IN CHAT.",
    "THE LAST BUS WAS A MOVIE THEATER.",
    "SMALL ENOUGH TO HIDE IN CLASS.",
    "GRANDMA BEAT US ALL AT BOWLING.",
    "STILL HAS YOUR STYLUS IN IT.",
    "I PASSED A STRANGER ON THE TRAIN."
};
const char *const verbs[OPS] = {"PULL", "FILL", "VENT", "RUSH", "PATCH", "IF HOT", "IF LOW", "---"};

static int wrap(int i, int n) { return i < 0 ? n-1 : i >= n ? 0 : i; }

int zone_count(const Save *s, int z) {
    int n = 0;
    for (int i = 0; i < PER_ZONE; ++i) n += linked(s, z*PER_ZONE + i);
    return n;
}

int count_links(const Save *s) {
    int n = 0;
    for (int i = 0; i < DISTRICTS; ++i) n += zone_count(s, i);
    return n;
}

int thread_limit(int level) {
    static const uint8_t limits[] = {2,4,8,12,16,20,24};
    return limits[level];
}

int running(const Save *s) {
    int n = 0;
    for (int i = 0; i < COUNT; ++i) n += s->proc[i].running;
    return n;
}

int step_frames(int level) {
    static const uint8_t times[] = {120,90,72,60,48,36};
    return times[level];
}

int price(const Save *s, int upgrade) {
    static const uint16_t prices[UPGRADES][7] = {
        {400, 1000, 2150, 4800, 10500, 0},
        {120, 450, 1100, 2400, 5200, 12000, 0},
        {180, 700, 1800, 4800, 11000, 0},
        {240, 800, 2000, 5200, 12500, 0}
    };
    return prices[upgrade][s->level[upgrade]];
}

int income(const Save *s, int id) {
    return (4 + s->level[PAYLOAD]) << (id / PER_ZONE);
}

int bounty(int id) { return 100 << (id / PER_ZONE); }
int trait(int id) { return (id + id / PER_ZONE) & 3; }

static void credit(Save *s, int amount) {
    s->cash += amount;
    if (s->cash > 9999999) s->cash = 9999999;
}

// A loop runs one non-blank instruction per beat. Every console has a
// specialty, so the most profitable loop depends on its hardware.
int run_step(Process *p, int type) {
    p->earned = 0;
    if (p->delay) {
        if (!--p->delay) p->heat = 0;
        p->message = p->delay ? LOCKOUT : READY;
        return SKIP;
    }
    // Guards and blanks are free. Limit the interpreter to one pass so a
    // program consisting entirely of false conditions cannot hang the game.
    int op = SKIP;
    for (int i = 0; i < STEPS; ++i) {
        int cmd = p->op[p->pc];
        p->pc = wrap(p->pc + 1, STEPS);
        if (cmd <= PATCH) { op = cmd; break; }
        if ((cmd == HOT && p->heat < 4) || (cmd == LOW && p->data >= 2)) {
            p->pc = wrap(p->pc + 1, STEPS);
            ++i;
        }
    }
    if (op == SKIP) { p->message = READY; return SKIP; }
    if (op == PATCH) op = p->heat >= 4 ? VENT : FILL;
    if (op == VENT) {
        int amount = type == VENT ? 6 : 4;
        p->heat = p->heat > amount ? p->heat - amount : 0;
        p->message = COOLING;
    } else if (op == FILL) {
        p->data += type == FILL ? 4 : 2;
        if (p->data > 6) p->data = 6;
        p->message = REFILL;
    } else if (op == PULL || op == RUSH) {
        int cost = op == RUSH ? 2 : 1;
        p->message = EMPTY;
        if (p->data >= cost) {
            p->data -= cost;
            p->heat += op == RUSH ? 5 : 2;
            p->earned = (op == RUSH ? 3 : 1) + (type == op);
            p->message = PAID;
            if (p->heat >= 10) {
                p->delay = 3;
                p->heat = 10;
                p->message = LOCKOUT;
            }
        }
    }
    for (int i = 0; i < STEPS && p->op[p->pc] == SKIP; ++i)
        p->pc = wrap(p->pc + 1, STEPS);
    return op;
}

// The lab runs an isolated copy through the real interpreter. Only the
// starting resources differ. A claim never changes the live program counter.
Trial benchmark(const Save *s) {
    static const uint8_t scenarios[DISTRICTS][6] = {
        // Starting data, heat, then targets for PULL+, FILL+, VENT+, RUSH+.
        {6,0, 14,12,12,16}, {2,0, 14,12,12,16}, {6,5, 14,12,15,16},
        {3,6, 12,12,12,16}, {0,3, 12,12,12,16}, {0,8, 12,12,12,12}
    };
    const uint8_t *row = scenarios[zone(s)];
    int type = trait(s->target);
    Trial t = {.initial_data=row[0], .initial_heat=row[1], .goal=row[2+type]};
    Process p = {.data=row[0], .heat=row[1]};
    for (int i=0; i<STEPS; ++i) p.op[i] = s->proc[s->target].op[i];
    for (int i=0; i<TEST_STEPS; ++i) {
        t.actions[i] = run_step(&p, type);
        t.profit[i] = p.earned;
        t.total += p.earned;
        if (!t.error && (p.message == EMPTY || p.message == LOCKOUT)) t.error = p.message;
    }
    return t;
}

static void simulate(Save *s, int frames) {
    s->beat += frames;
    while (s->beat >= period(s)) {
        s->beat -= period(s);
        for (int i = 0; i < COUNT; ++i) {
            Process *p = &s->proc[i];
            if (p->running) {
                run_step(p, trait(i));
                credit(s, p->earned * income(s, i));
            }
        }
    }
}

int turn(int mask, int reverse) {
    return reverse ? (mask >> 1) | ((mask & 1) << 3) : ((mask << 1) & 15) | (mask >> 3);
}

static int neighbor(const Board *b, int i, int dir) {
    switch (dir) {
    case N: return i >= b->w ? i - b->w : -1;
    case S: return i + b->w < b->w*b->h ? i + b->w : -1;
    case W: return i % b->w ? i-1 : -1;
    default: return (i+1) % b->w ? i+1 : -1;
    }
}

static int opposite(int dir) { return turn(turn(dir, 0), 0); }

void power(Board *b) {
    uint8_t queue[MAX_TILES];
    for (int i = 0; i < b->w*b->h; ++i) b->power[i] = 0;
    b->power[b->root] = 1;
    queue[0] = b->root;
    b->lit = 1;
    for (int j = 0; j < b->lit; ++j) {
        int i = queue[j];
        for (int d = N; d <= W; d <<= 1) {
            if (!(b->wire[i] & d)) continue;
            int k = neighbor(b, i, d);
            if (k >= 0 && !b->power[k] && (b->wire[k] & opposite(d))) {
                queue[b->lit++] = k;
                b->power[k] = 1;
            }
        }
    }
}

static unsigned pick(Save *s, int limit) {
    s->rng = s->rng * 1664525u + 1013904223u;
    return (s->rng >> 8) % limit;
}

void generate(Save *s) {
    static const uint8_t widths[] = {4,5,5,6,6,7}, heights[] = {3,3,4,4,5,5};
    Board *b = &s->board;
    int z = zone(s);
    *b = (Board){.id = s->target, .w = widths[z], .h = heights[z]};
    int n = b->w * b->h;
    b->root = (b->h/2)*b->w;
    // Grow a spanning tree from the power source. Store its orientations so
    // the assist button can always make progress, even after arbitrary turns.
    uint8_t tree[MAX_TILES] = {b->root};
    for (int size = 1; size < n;) {
        int i = tree[pick(s, size)];
        int d = 1 << pick(s, 4);
        int k = neighbor(b, i, d);
        if (k < 0 || k == b->root || b->solution[k]) continue;
        b->solution[i] |= d;
        b->solution[k] = opposite(d);
        tree[size++] = k;
    }
    for (int i = 0; i < n; ++i) {
        int a = b->solution[i];
        b->fixed[i] = i == b->root || a == 15 || (z >= 2 && !pick(s, 9));
        int rotations = b->fixed[i] ? 0 : pick(s, 4);
        if (i == b->root + 1 && a != 15) {
            b->fixed[i] = 0;
            rotations = 1;
        }
        int m = a;
        for (int r = 0; r < rotations; ++r) m = turn(m, 0);
        b->wire[i] = m;
        if (m != a) b->par += (turn(m, 0) == a || turn(m, 1) == a) ? 1 : 2;
    }
    b->par += 2;
    power(b);
    if (b->lit == n) {
        // A tree always has a leaf other than the source.
        for (int i = 0; i < n; ++i) {
            int v = b->wire[i];
            if (i != b->root && !(v & (v-1))) {
                b->fixed[i] = 0;
                b->wire[i] = turn(v, 0);
                ++b->par;
                break;
            }
        }
        power(b);
    }
    b->cursor = b->root + 1;
    while (b->wire[b->cursor] == b->solution[b->cursor])
        b->cursor = wrap(b->cursor+1, n);
}

static void notify(Game *g, enum Notice note) {
    g->timer = 135;
    g->notice = note;
    g->sound = ERROR;
}

static void solved(Game *g) {
    Save *s = &g->s;
    int i = s->target;
    Board *b = &s->board;
    g->first = !linked(s, i);
    g->gold = !b->assisted && b->moves <= b->par;
    g->reward = g->first ? bounty(i) : 0;
    if (g->gold && !starred(s, i)) {
        g->reward += bounty(i)/2;
        s->stars |= 1u << i;
    }
    credit(s, g->reward);
    if (g->first) {
        s->links |= 1u << i;
        s->proc[i] = (Process){.op={PULL,PULL,FILL,VENT,SKIP,SKIP},
            .data=6, .running=running(s) < capacity(s)};
    }
    g->screen = RESULT;
    g->sound = CLEAR;
    g->dirty = 1;
    b->w = 0;
    s->in_puzzle = 0;
}

static void puzzle(Game *g, int keys) {
    Board *b = &g->s.board;
    int n = b->w*b->h;
    int dir = keys & UP ? N : keys & DOWN ? S : keys & LEFT ? W : keys & RIGHT ? E : 0;
    if (dir) {
        int k = neighbor(b, b->cursor, dir);
        if (k >= 0) { b->cursor = k; g->sound = TICK; }
    }
    int i = b->cursor;
    if (keys & R) {
        while (b->wire[i] == b->solution[i]) i = wrap(i+1, n);
        b->cursor = i;
        b->wire[i] = b->solution[i];
        b->assisted = 1;
    } else if (keys & (A|B)) {
        if (b->fixed[i]) { g->sound = ERROR; return; }
        b->wire[i] = turn(b->wire[i], keys & B);
    } else return;
    if (b->moves < 999) ++b->moves;
    int old = b->lit;
    power(b);
    g->sound = b->lit > old ? CONNECT : TURN;
    if (b->lit == n) solved(g);
}

static void tab(Game *g, int screen) {
    g->screen = screen;
    g->timer = 0;
    g->sound = CHOOSE;
    g->line = 0;
    if ((screen == CODE || screen == LAB) && !linked(&g->s, g->s.target) && g->s.links) {
        while (!linked(&g->s, g->s.target)) g->s.target = wrap(g->s.target+1, COUNT);
    }
}

static void net(Game *g, int keys, int dx, int dy) {
    Save *s = &g->s;
    if (dx || dy) {
        s->target = wrap(zone(s)+dx,DISTRICTS)*PER_ZONE + wrap(s->target%PER_ZONE+dy, PER_ZONE);
        g->sound = TICK;
    }
    if (keys & (A|SELECT)) {
        if (zone(s) > s->level[TUNER]) {
            tab(g, RIG);
            g->shop = TUNER;
            notify(g, NO_SIGNAL);
        } else if (linked(s, s->target) && !(keys & SELECT)) {
            tab(g, CODE);
        } else {
            if (!s->board.w || s->board.id != s->target) generate(s);
            s->in_puzzle = 1;
            tab(g, PUZZLE);
            g->dirty = 1;
        }
    }
}

static void code(Game *g, int keys, int dx, int dy) {
    Save *s = &g->s;
    if (!s->links) {
        if (keys & A) tab(g, NET);
        return;
    }
    if (keys & SELECT) {
        do s->target = wrap(s->target+1, COUNT); while (!linked(s, s->target));
        g->sound = CHOOSE;
        return;
    }
    if (g->screen == LAB) {
        if (keys & A) {
            Trial t = benchmark(s);
            if (!t.error && t.total >= t.goal && !claimed(s,s->target)) {
                s->contracts |= 1u << s->target;
                credit(s,bounty(s->target));
                g->dirty = 1;
                g->sound = BUY;
            } else tab(g,CODE);
        }
        return;
    }
    Process *p = &s->proc[s->target];
    if (dy || dx) g->sound = TICK;
    g->line = wrap(g->line+dy, STEPS);
    if (dx) {
        int op = wrap(p->op[g->line]+dx, OPS);
        int others = 0;
        for (int j = 0; j < STEPS; ++j)
            if (j != g->line && p->op[j] <= PATCH) ++others;
        if (!others && op > PATCH) { notify(g, ALL_SKIP); return; }
        p->op[g->line] = op;
        g->dirty = 1;
    }
    if (keys & A) {
        if (!p->running && running(s) >= capacity(s)) { notify(g, FULL); return; }
        p->running ^= 1;
        g->sound = p->running ? CHOOSE : CANCEL;
        g->dirty = 1;
    }
}

static void shop(Game *g, int keys, int dy) {
    Save *s = &g->s;
    if (dy) { g->shop = wrap(g->shop+dy, UPGRADES); g->sound = TICK; }
    int cost = price(s, g->shop);
    if (keys & A) {
        if (!cost) { g->sound = ERROR; return; }
        if (g->shop == TUNER && zone_count(s, s->level[TUNER]) < 3) {
            notify(g, NEED_LINKS);
            return;
        }
        if ((int)s->cash < cost) { notify(g, LOW_FUNDS); return; }
        s->cash -= cost;
        ++s->level[g->shop];
        if (g->shop == TUNER) {
            s->target = s->level[TUNER]*PER_ZONE;
            tab(g, NET);
        }
        g->sound = BUY;
        g->dirty = 1;
    }
}

uint32_t checksum(const Save *s, uint32_t generation) {
    const uint8_t *raw = (const uint8_t *)s;
    uint32_t sum = 0x474c0102u ^ generation;
    for (unsigned i = 0; i < sizeof(*s); ++i) sum = sum * 33 + raw[i];
    return sum;
}

void game_init(Game *g, const Save *loaded) {
    *g = (Game){.screen=TITLE, .exists=loaded!=0};
    if (loaded) g->s = *loaded;
    else g->s.rng = 1729;
}

static void resume(Game *g) {
    g->screen = g->previous;
    g->sound = CANCEL;
}

static void menu(Game *g, int keys, int dy) {
    if (dy) { g->menu = wrap(g->menu+dy, 5); g->sound = TICK; }
    if (keys & (B|START)) { resume(g); return; }
    if (!(keys & A)) return;
    g->sound = CHOOSE;
    switch (g->menu) {
    case 0: resume(g); break;
    case 1:
        g->screen = GUIDE;
        switch (g->previous) {
        case PUZZLE: g->guide = 1; break;
        case CODE: g->guide = 2; break;
        case LAB: g->guide = 5; break;
        case RIG: g->guide = 6; break;
        default: g->guide = 0;
        }
        break;
    case 2: g->s.mute = wrap(g->s.mute+1, 3); g->dirty = 1; break;
    case 3:
        if (g->previous == PUZZLE) { g->s.in_puzzle = 0; tab(g, NET); }
        else { g->screen = TITLE; g->exists = 1; }
        g->dirty = 1;
        break;
    case 4: g->screen = ERASE; break;
    }
}

void game_step(Game *g, int keys, int frames) {
    Save *s = &g->s;
    g->sound = SILENT;
    if (keys || g->timer <= frames) g->timer = 0;
    else g->timer -= frames;
    if (g->screen == TITLE) {
        if (!g->exists) s->rng += frames;
        if (keys & (A|START)) {
            if (!g->exists) g->screen = INTRO;
            else if (s->in_puzzle) g->screen = PUZZLE;
            else if (!s->complete && count_links(s) == COUNT) g->screen = ENDING;
            else g->screen = NET;
            g->sound = CHOOSE;
        }
        return;
    }
    if (g->screen == INTRO) {
        if (keys & (A|START)) { tab(g, NET); g->dirty = 1; }
        return;
    }
    int dx = !!(keys & RIGHT) - !!(keys & LEFT);
    int dy = !!(keys & DOWN) - !!(keys & UP);
    if (g->screen == MENU) { menu(g, keys, dy); return; }
    if (g->screen == ERASE) {
        if (keys & B) g->screen = MENU;
        else if (keys & SELECT) {
            game_init(g, 0);
            g->screen = INTRO;
            g->dirty = 1;
        }
        return;
    }
    if (g->screen == GUIDE) {
        if (keys & (B|START)) g->screen = MENU;
        if (keys & A) dx = 1;
        if (dx) { g->guide = wrap(g->guide+dx, GUIDE_PAGES); g->sound = CHOOSE; }
        return;
    }
    simulate(s, frames);
    if (g->screen == RESULT || g->screen == ENDING) {
        if (keys & (A|B|START)) {
            if (count_links(s) == COUNT && !s->complete && g->screen == RESULT) {
                g->screen = ENDING;
                g->sound = FINISH;
            } else {
                if (g->screen == ENDING) { s->complete = 1; g->dirty = 1; }
                tab(g, NET);
            }
        }
        return;
    }
    if (keys & START) {
        g->previous = g->screen;
        g->screen = MENU;
        g->menu = 0;
        g->sound = CHOOSE;
        g->dirty = 1;
        return;
    }
    if (g->screen == PUZZLE) { puzzle(g, keys); return; }
    if (keys & (L|R)) {
        tab(g, NET+wrap((int)g->screen-NET+(keys & R ? 1 : -1), 4));
        return;
    }
    if ((keys & B) && g->screen != NET) { tab(g, NET); return; }
    if (g->screen == NET) net(g, keys, dx, dy);
    else if (g->screen == CODE || g->screen == LAB) code(g, keys, dx, dy);
    else if (g->screen == RIG) shop(g, keys, dy);
}
