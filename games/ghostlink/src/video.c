#include "assets.h"
#include "draw.h"
#include "game.h"

static void title(const Game *g) {
    copy32(fb, CITY, sizeof fb);
    mascot(3 + bob);
    spark(64, 29, 0);
    spark(171, 15, 9);
    spark(165, 57, 5);
    spark(32, 13, 13);
    spark(22, 78, 4);
    spark(149, 75, 0);
    spark(201, 102, 11);

    // A narrow travelling glint, masked to the face of the logo.
    int glint = (tick % 260) * 2 - 20;
    if (glint >= 0 && glint < 230) {
        for (int y = 75; y < 104; ++y) {
            uint8_t *row = fb + y * 240 + glint + (104 - y) / 4;
            for (int i = 0; i < 3; ++i) {
                int c = row[i];
                if (c == PALE || c == SOFT || c == MINT || c == AQUA) row[i] = i == 0 ? WHITE : ICE;
            }
        }
    }
    panel(44, 119, 152, 22, BLACK);
    selection(67, 122, 106, 16);
    icon(75, 126, BLACK, PLAY);
    center(126, 127, BLACK, g->exists ? "CONTINUE" : "PRESS START");
    for (int i = 0; i < 3; ++i) {
        int c = (int)(tick / 10 % 3) == i ? GOLD : ORANGE;
        icon(46 + i * 6, 126, c, NEXT);
        icon(185 - i * 6, 126, c, PREV);
    }
    if (g->exists) {
        text(77, 148, SOFT, "LINKS");
        pair(118, 148, MINT, count_links(&g->s), COUNT);
    } else {
        center(120, 148, SOFT, "KAI-STUFF");
    }
}

static void header(const Game *g) {
    static const char *const tabs[] = {"NET", "CODE", "LAB", "RIG"};
    box(0, 0, 240, 17, BLACK);
    button(4, 2, "L");
    for (int j = 0; j < 4; ++j) {
        int active = g->screen == (enum Screen)(NET + j);
        int x      = 21 + j * 35;
        if (active) selection(x, 2, 32, 13);
        center(x + 16, 5, active ? BLACK : SOFT, tabs[j]);
    }
    button(162, 2, "R");
    box(181, 4, 1, 9, EDGE);
    money(234, 5, GOLD, g->s.cash);
}

static void headline(int x, int y, const char *s) {
    char letter[2] = {0};
    for (; *s; ++s, x += 7) {
        letter[0] = *s;
        text(x, y + 1, BLACK, letter);
        text(x + 1, y, WHITE, letter);
        text(x, y, WHITE, letter);
    }
}

static void district(const Save *s) {
    int z = zone(s);
    scenery(z);
    int x = text(8, 22, MINT, "ZONE 0");
    number(x, 22, MINT, z + 1);
    for (int i = 0; i < DISTRICTS; ++i)
        box(61 + i * 8, 24, 6, 3, i == z ? MINT : i <= s->level[TUNER] ? DIM : EDGE);
    headline(8, 35, zones[z]);
    if (z > s->level[TUNER]) {
        icon(8, 47, ROSE, LOCK);
        text(22, 48, ROSE, "NO SIGNAL");
    } else {
        text(8, 48, SOFT, "LINKED");
        pair(51, 48, WHITE, zone_count(s, z), PER_ZONE);
        for (int i = 0; i < PER_ZONE; ++i)
            box(77 + i * 7, 49, 5, 5, linked(s, z * PER_ZONE + i) ? MINT : LINE);
    }
}

static void net(const Game *g) {
    const Save *s = &g->s;
    int id = s->target, locked = zone(s) > s->level[TUNER];
    district(s);
    for (int j = 0; j < PER_ZONE; ++j) {
        int i = zone(s) * PER_ZONE + j, y = 65 + j * 19, sel = i == id;
        int color = sel ? BLACK : linked(s, i) ? MINT : PALE;
        if (sel)
            selection(5, y, 124, 17);
        else
            panel(5, y, 124, 17, INK);
        if (starred(s, i))
            icon(9, y + 4, sel ? RUST : GOLD, STAR);
        else if (linked(s, i))
            icon(9, y + 4, color, CHECK);
        else
            icon(9, y + 4, sel ? BLACK : DIM, locked ? LOCK : sel ? PLAY : NEXT);
        text(21, y + 5, color, names[i]);
        if (s->proc[i].running) {
            for (int k = 0; k < 3; ++k) {
                int h = 2 + ((tick / 7 + k * 3 + i) % 6);
                box(119 + k * 2, y + 12 - h, 1, h, sel ? JADE : MINT);
            }
        }
    }
    scanner(135, 65, id);
    panel(135, 123, 100, 16, INK);
    if (locked) {
        center(185, 128, ROSE, "TUNER NEEDED");
        FOOTER({"<>", "ZONE"}, {"A", "TUNER"}, {"START", "MENU"});
    } else if (linked(s, id)) {
        int on = s->proc[id].running;
        icon(148, 127, on ? MINT : GOLD, on ? PLAY : PAUSE);
        text(164, 128, on ? MINT : GOLD, on ? "RUNNING" : "STOPPED");
        FOOTER({"A", "CODE"}, {"SELECT", "REPLAY"}, {"START", "MENU"});
    } else {
        text(142, 128, SOFT, "REWARD");
        money(226, 128, GOLD, bounty(id));
        int resume = s->board.w && s->board.id == id;
        FOOTER({"<>", "ZONE"}, {"A", resume ? "RESUME" : "HACK"}, {"START", "MENU"});
    }
}

static void gauge(int x, int y, int w, int value, int limit, int c) {
    box(x, y, w, 4, EDGE);
    int fill = w * value / limit;
    if (fill) {
        box(x, y, fill, 4, c);
        box(x + fill - 1, y, 1, 4, WHITE);
    }
}

// Each trace reaches the edge of its tile. The cursor only covers the
// corners, leaving every connected joint visible when it is selected.
static FAST void tile(const Board *b, int i, int x, int y, int size) {
    int on = b->power[i], dir = b->wire[i], h = size / 2;
    int base = on ? SEA : PANEL, edge = on ? JADE : LINE;
    int line = on ? MINT : SOFT, shadow = on ? AQUA : DIM;
    int cx = x + h, cy = y + h;
    box(x + 1, y + 2, size - 2, size - 4, base);
    box(x + 3, y + 1, size - 6, 1, edge);
    box(x + 3, y + size - 2, size - 6, 1, on ? SEA : INK);
    box(x + 1, y + 3, 1, size - 6, on ? JADE : EDGE);
    if (i == b->cursor) {
        int c = tick & 32 ? LEMON : GOLD;
        corner(x, y, size, size, c);
        corner(x + 1, y + 1, size - 2, size - 2, c);
        corner(x + 2, y + 2, size - 4, size - 4, GOLD);
    }
    if (dir & (N | S)) {
        int top    = dir & N ? y : cy;
        int length = (dir & (N | S)) == (N | S) ? size : h;
        box(cx - 2, top, 5, length, shadow);
        box(cx - 1, top, 3, length, line);
    }
    if (dir & (E | W)) {
        int left   = dir & W ? x : cx;
        int length = (dir & (E | W)) == (E | W) ? size : h;
        box(left, cy - 2, length, 5, shadow);
        box(left, cy - 1, length, 3, line);
    }
    if (b->root == i) {
        panel(cx - 6, cy - 6, 13, 13, MINT);
        panel(cx - 5, cy - 5, 11, 11, BLACK);
        icon(cx - 4, cy - 4, GOLD, POWER);
    } else {
        box(cx - 4, cy - 4, 9, 9, INK);
        box(cx - 3, cy - 3, 7, 7, line);
        box(cx - 2, cy - 2, 5, 5, on ? JADE : EDGE);
        if (on) {
            int bright = ((tick / 5 + i) & 7) == 0;
            box(cx - 1, cy - 1, 3, 3, bright ? WHITE : ICE);
        }
        if (b->fixed[i]) {
            box(cx - 2, cy - 2, 5, 5, INK);
            box(cx - 2, cy, 5, 1, SOFT);
            box(x + 3, y + 3, 2, 2, PALE);
            box(x + size - 5, y + size - 5, 2, 2, PALE);
        }
    }
}

static void puzzle(const Game *g) {
    const Board *b = &g->s.board;
    int size       = b->h == 5 ? 20 : b->w >= 6 ? 24 : b->w == 5 ? 26 : 32;
    int x0 = 76 - size * b->w / 2, y0 = 80 - size * b->h / 2;
    box(0, 0, 240, 17, INK);
    face(6, 3);
    text(25, 5, WHITE, names[b->id]);
    money(233, 5, GOLD, g->s.cash);

    int total = b->w * b->h;
    for (int j = 0, i = 0; j < b->h; ++j)
        for (int k = 0; k < b->w; ++k, ++i)
            tile(b, i, x0 + size * k, y0 + size * j, size);

    panel(152, 21, 84, 118, INK);
    portrait(154, 21 + bob / 2, b->id);
    text(159, 77, MINT, "LIT");
    pair(198, 77, WHITE, b->lit, total);
    gauge(159, 88, 70, b->lit, total, MINT);
    text(159, 98, SOFT, "TURNS");
    number(229 - digits(b->moves) * 6, 98, WHITE, b->moves);
    int replay   = starred(&g->s, b->id);
    int eligible = !b->assisted && b->moves <= b->par;
    int c        = eligible ? GOLD : SOFT;
    icon(159, 109, c, STAR);
    text(173, 110, c, "PAR");
    number(229 - digits(b->par) * 6, 110, c, b->par);
    const char *status = b->fixed[b->cursor] ? "FIXED CHIP"
                         : b->assisted       ? "ASSISTED"
                         : !eligible         ? "OVER PAR"
                         : replay            ? "REPLAY"
                                             : "BONUS +50%";
    panel(156, 122, 76, 13, PANEL);
    center(194, 125, b->fixed[b->cursor] ? SKY : c, status);
    FOOTER({"A", "TURN R"}, {"B", "TURN L"}, {"R", "HINT"}, {"START", "MENU"});
}

static void console_info(int id) {
    int type = trait(id);
    face(6, 21);
    text(24, 23, WHITE, names[id]);
    icon(184, 22, GOLD, POWER);
    int x = text(199, 23, GOLD, verbs[type]);
    text(x, 23, GOLD, "+");
}

static void lab(const Save *s) {
    static const char *const labels[] = {"P", "F", "V", "R", "?", "?", "?", "-"};
    Trial t                           = benchmark(s);
    int done                          = claimed(s, s->target);
    int pass                          = !t.error && t.total >= t.goal;
    int c                             = pass ? MINT : t.error ? ROSE : GOLD;

    text(8, 38, SOFT, "12 STEPS");
    icon(88, 37, CYAN, DATA_STACK);
    number(text(102, 38, CYAN, "DATA "), 38, CYAN, t.initial_data);
    icon(177, 37, ORANGE, FLAME);
    number(text(191, 38, ORANGE, "HEAT "), 38, ORANGE, t.initial_heat);
    for (int j = 0; j < TEST_STEPS; ++j) {
        int x = 7 + j * 19, gain = t.profit[j], op = t.actions[j];
        int color = gain ? MINT : op == FILL ? CYAN : op == VENT ? LILAC : ROSE;
        panel(x, 51, 17, 33, INK);
        text(x + 6, 55, color, labels[op]);
        if (gain) {
            for (int k = 0; k < gain; ++k)
                box(x + 9 - 2 * gain + 4 * k, 66, 3, 3, color);
        } else
            box(x + 6, 67, 5, 1, LINE);
        number(x + 6, 73, gain ? WHITE : DIM, gain);
    }
    int x = text(7, 90, SOFT, "TOTAL ");
    text(number(x, 90, c, t.total), 90, c, "X");
    x = text(172, 90, SOFT, "GOAL ");
    text(number(x, 90, WHITE, t.goal), 90, WHITE, "X");
    gauge(68, 91, 95, t.total > t.goal ? t.goal : t.total, t.goal, c);
    center(120, 106, c,
           t.error == EMPTY     ? "OUT OF DATA / ADD FILL"
           : t.error == LOCKOUT ? "TOO HOT / ADD VENT"
           : pass               ? "TEST PASSED"
                                : "BELOW TARGET / EDIT LOOP");
    panel(5, 121, 230, 18, PANEL);
    if (done) {
        icon(64, 126, MINT, CHECK);
        text(82, 127, MINT, "BOUNTY CLAIMED");
    } else {
        icon(44, 126, GOLD, PAY);
        text(60, 127, WHITE, "LAB BOUNTY");
        money(190, 127, GOLD, bounty(s->target));
    }
    FOOTER({"A", pass && !done ? "CLAIM" : "EDIT"}, {"SELECT", "NEXT"}, {"B", "NET"});
}

static void meter(int y, int value, int max, int color, enum Icon symbol) {
    int w = 80 / max;
    icon(124, y, color, symbol);
    for (int j = 0; j < max; ++j)
        box(139 + w * j, y + 1, w - 2, 7, j < value ? color : EDGE);
    number(229 - digits(value) * 6, y + 1, PALE, value);
}

static void code(const Game *g) {
    static const char *const help[] = {
        "-1 DATA    +2 HEAT     1X PAY", "RESTORE 2 DATA",          "REMOVE 4 HEAT",
        "-2 DATA    +5 HEAT     3X PAY", "VENT AT 4+ HEAT OR FILL", "NEXT LINE ONLY AT 4+ HEAT",
        "NEXT LINE ONLY BELOW 2 DATA",   "SKIP THIS LINE"};
    static const char *const plus[]   = {"-1 DATA    +2 HEAT     2X PAY", "RESTORE 4 DATA",
                                         "REMOVE 6 HEAT", "-2 DATA    +5 HEAT     4X PAY"};
    static const char *const states[] = {"READY", "PAID", "NO DATA", "COOLING", "REFILLED", "VENTED"};
    const Save *s                     = &g->s;
    if (!s->links) {
        mascot(27 + bob);
        center(120, 101, WHITE, "NO CONSOLES LINKED");
        center(120, 118, SOFT, "HACK A CONSOLE ON NET FIRST.");
        FOOTER({"A", "RETURN TO NET"});
        return;
    }
    int id = s->target, type = trait(id);
    const Process *p = &s->proc[id];
    console_info(id);
    if (g->screen == LAB) {
        lab(s);
        return;
    }

    // Cursor highlight and execution arrow have separate columns.
    panel(5, 35, 107, 84, INK);
    for (int j = 0; j < STEPS; ++j) {
        int y = 35 + j * 14, next = p->pc == j, sel = g->line == j;
        if (sel) selection(5, y, 107, 13);
        int c = sel ? BLACK : next ? MINT : p->op[j] == SKIP ? DIM : PALE;
        number(11, y + 3, sel ? SEA : DIM, j + 1);
        if (next) icon(22, y + 2, c, PLAY);
        if (sel) {
            icon(34, y + 2, SEA, PREV);
            icon(97, y + 2, SEA, NEXT);
        }
        center(70, y + 3, c, verbs[p->op[j]]);
    }
    int c = p->running ? MINT : ROSE;
    panel(117, 35, 118, 84, INK);
    text(124, 40, c, p->running ? "RUNNING" : "STOPPED");
    pair(199, 40, SOFT, running(s), capacity(s));
    gauge(124, 51, 104, p->running ? s->beat : 0, period(s), c);
    meter(60, p->data, 6, CYAN, DATA_STACK);
    meter(73, p->heat, 10, p->heat >= 7 ? PINK : ORANGE, FLAME);
    text(124, 90, SOFT, "BASE PAY");
    money(227, 90, WHITE, income(s, id));
    text(124, 104, p->delay || p->message == EMPTY ? ROSE : MINT, states[p->message]);
    if (p->earned) money(227, 104, GOLD, p->earned * income(s, id));
    int op = p->op[g->line];
    panel(5, 122, 230, 17, PANEL);
    center(120, 127, GOLD, op == type ? plus[type] : help[op]);
    FOOTER({"<>", "EDIT"}, {"A", p->running ? "STOP" : "RUN"}, {"SELECT", "NEXT"}, {"B", "NET"});
}

static void rig(const Game *g) {
    static const char *const names[] = {"TUNER", "THREADS", "CLOCK", "PAYLOAD"};
    static const char *const desc[]  = {"UNLOCK THE NEXT DISTRICT", "RUN MORE LOOPS AT ONCE",
                                        "RUN ALL LOOPS FASTER", "BOOST PAY ON EVERY CONSOLE"};
    static const enum Icon icons[]   = {SIGNAL, THREAD, SPEED, PAY};
    const Save *s                    = &g->s;
    text(9, 23, SOFT, "LINKED");
    pair(53, 23, MINT, count_links(s), COUNT);
    text(137, 23, SOFT, "RUNNING");
    pair(194, 23, MINT, running(s), capacity(s));
    int z = s->level[TUNER];
    for (int j = 0; j < UPGRADES; ++j) {
        int y = 35 + j * 19, sel = g->shop == j, cost = price(s, j);
        if (sel)
            selection(5, y, 230, 17);
        else
            panel(5, y, 230, 17, INK);
        icon(11, y + 4, sel ? SEA : SKY, icons[j]);
        text(28, y + 5, sel ? BLACK : WHITE, names[j]);
        for (int k = 0; k < (j == THREADS ? 6 : 5); ++k)
            box(95 + k * 10, y + 5, 8, 7, k < s->level[j] ? (sel ? BLACK : AQUA) : (sel ? JADE : EDGE));
        if (cost) {
            int locked = j == TUNER && zone_count(s, z) < 3;
            if (locked) icon(168, y + 4, sel ? SEA : DIM, LOCK);
            money(225, y + 5, sel ? BLACK : cost <= (int)s->cash && !locked ? GOLD : SOFT, cost);
        } else
            right(225, y + 5, sel ? BLACK : MINT, "MAX");
    }
    center(120, 116, PALE, desc[g->shop]);
    int x;
    if (!price(s, g->shop))
        center(120, 129, MINT, "FULLY UPGRADED");
    else if (g->shop == TUNER) {
        if (zone_count(s, z) < 3) {
            x = text(73, 129, GOLD, "LINK 3 IN ZONE ");
            number(x, 129, GOLD, z + 1);
        } else
            center(120, 129, MINT, zones[z + 1]);
    } else if (g->shop == THREADS) {
        x = text(74, 129, GOLD, "NEXT CAPACITY ");
        number(x, 129, GOLD, thread_limit(s->level[THREADS] + 1));
    } else if (g->shop == CLOCK) {
        int tenths = (step_frames(s->level[CLOCK] + 1) + 3) / 6;
        x          = number(61, 129, GOLD, tenths / 10);
        x          = number(text(x, 129, GOLD, "."), 129, GOLD, tenths % 10);
        text(x, 129, GOLD, " SECONDS PER STEP");
    } else
        center(120, 129, GOLD, "+25% OF ORIGINAL BASE PAY");
    FOOTER({"A", "BUY"}, {"B", "NET"}, {"START", "MENU"});
}

static void result(const Game *g) {
    const Save *s = &g->s;
    int id = s->target, z = zone(s);
    copy32(fb, CITY, 240 * 70);
    portrait(80, 9 + bob, id);
    spark(61, 31, 3);
    spark(166, 14, 10);
    spark(185, 45, 8);
    if (g->gold) {
        icon(62, 20 + bob, GOLD, STAR);
        icon(169, 28 - bob, GOLD, STAR);
        icon(70, 42 - bob, LEMON, STAR);
    }
    box(0, 70, 240, 1, g->gold ? GOLD : MINT);
    center(120, 77, MINT, names[id]);
    center(120, 90, WHITE, echoes[id]);
    panel(33, 103, 174, 17, PANEL);
    icon(44, 107, g->gold ? GOLD : MINT, g->gold ? STAR : CHECK);
    text(61, 108, WHITE, g->first ? "SAVE FOUND" : "REPLAY");
    if (g->reward)
        money(194, 108, GOLD, g->reward);
    else
        right(194, 108, MINT, "CLEAR");

    const char *next = "LOOP RUNNING / EDIT IN CODE";
    if (count_links(s) == COUNT && !s->complete)
        next = "ALL 24 SAVES FOUND";
    else if (g->first && zone_count(s, z) == 3 && z == s->level[TUNER] && z < DISTRICTS - 1)
        next = "NEW TUNER AVAILABLE IN RIG";
    else if (!s->proc[id].running)
        next = running(s) == capacity(s) ? "FREE A THREAD TO RUN THIS LOOP" : "START THIS LOOP IN CODE";
    center(120, 128, SOFT, next);
    FOOTER({"A", "CONTINUE"});
}

static void story(int ending) {
    copy32(fb, CITY, 240 * 70);
    mascot(3 + bob);
    spark(61, 23, 5);
    spark(184, 35, 10);
    box(0, 70, 240, 1, MINT);
    panel(6, 75, 228, 64, INK);
    for (int j = 0; j < 6; ++j)
        box(119 - j, 70 + j, 1 + j * 2, 1, INK);
    face(14, 80);
    text(33, 82, MINT, "BYTE");
    for (int i = 0; i < 9; ++i) {
        int h = (tick / 6 + i * 7) % 4;
        box(199 + i * 3, 85 - h, 2, h * 2 + 1, AQUA);
    }
    if (ending) {
        text(15, 97, GOLD, "MIDNIGHT ARCADE IS BACK ONLINE!");
        text(15, 110, WHITE, "LISTEN. THEY'RE PLAYING AGAIN.");
        text(15, 123, WHITE, "THANKS, PLAYER ONE.");
        FOOTER({"A", "BACK TO NET"});
    } else {
        text(15, 97, WHITE, "THE ARCADE WENT DARK AT MIDNIGHT.");
        text(15, 110, WHITE, "HELP ME RESCUE 24 LOST SAVES.");
        text(15, 123, SKY, "HACK A CONSOLE. LIGHT EVERY CHIP.");
        FOOTER({"A", "CONNECT"});
    }
}

static void menu(const Game *g) {
    static const char *const entries[] = {"RESUME", "HOW TO PLAY", "AUDIO", "SAVE + TITLE", "NEW GAME"};
    static const char *const audio[]   = {"ON", "SFX", "OFF"};
    static const enum Icon symbols[]   = {PLAY, BOOK, MUSIC, DISK, RESET};
    int n = 0, jobs = 0;
    for (int j = 0; j < COUNT; ++j) {
        n += starred(&g->s, j);
        jobs += claimed(&g->s, j);
    }
    face(7, 3);
    text(26, 5, MINT, "PAUSED");
    text(97, 5, SKY, "LAB");
    pair(121, 5, SKY, jobs, COUNT);
    icon(182, 4, GOLD, STAR);
    pair(196, 5, GOLD, n, COUNT);
    scenery(zone(&g->s));
    headline(8, 28, zones[zone(&g->s)]);
    pair(8, 41, MINT, count_links(&g->s), COUNT);
    text(46, 41, SOFT, "LINKED");

    for (int j = 0; j < 5; ++j) {
        int sel = g->menu == j, y = 64 + j * 15;
        int c = sel ? BLACK : j == 4 ? ROSE : PALE;
        if (sel)
            selection(26, y, 188, 14);
        else
            panel(26, y, 188, 14, INK);
        icon(36, y + 2, sel ? SEA : SOFT, symbols[j]);
        text(54, y + 3, c, j == 3 && g->previous == PUZZLE ? "SUSPEND + NET" : entries[j]);
        if (j == 2)
            right(202, y + 3, sel ? BLACK : CYAN, audio[g->s.mute]);
        else if (sel)
            icon(195, y + 2, BLACK, NEXT);
    }
    FOOTER({"A", "SELECT"}, {"B", "RESUME"});
}

static void guide(int page) {
    // One goal and two short sections per page.
    static const char *const pages[][7] = {
        {"FIND THE LOST SAVES", "RESTORE ALL 24 CONSOLES TO BRING", "THE MIDNIGHT ARCADE BACK ONLINE.",
         "ON NET, PICK A CONSOLE WITH UP/DOWN.", "LEFT/RIGHT CHANGES THE ZONE.",
         "LINK THREE IN A ZONE. USE L OR R", "TO OPEN RIG AND BUY THE NEXT TUNER."},
        {"HACK A CONSOLE", "CONNECT EVERY CHIP TO THE BOLT.", "LIVE WIRES TURN GREEN.",
         "A TURNS RIGHT. B TURNS LEFT.", "BOLTED CHIPS CANNOT TURN.", "SOLVE AT OR UNDER PAR FOR +50%.",
         "R FIXES A CHIP BUT COSTS THE STAR."},
        {"PROGRAM A LOOP", "EACH LOOP NEEDS A FREE THREAD.", "PRESS A IN CODE TO STOP OR RUN IT.",
         "UP/DOWN PICKS A LINE. LEFT/RIGHT", "CHANGES IT WHILE THE LOOP RUNS.",
         "THE ARROW MARKS THE NEXT STEP.", "SELECT SWITCHES LINKED CONSOLES."},
        {"DATA AND HEAT", "PULL SPENDS ONE DATA FOR CASH.", "RUSH SPENDS TWO FOR HIGHER PAY.",
         "FILL ADDS DATA. VENT REMOVES HEAT.", "PATCH VENTS AT 4+ HEAT OR FILLS.",
         "AT 10 HEAT YOU LOSE THREE BEATS.", "EACH CONSOLE BOOSTS ONE COMMAND."},
        {"CONDITIONS", "IF HOT RUNS THE NEXT LINE ONLY", "WHEN HEAT IS FOUR OR HIGHER.",
         "IF LOW DOES THE SAME FOR DATA", "BELOW TWO. BOTH TAKE NO TIME.",
         "TRY   IF HOT / VENT / IF LOW", "THEN  FILL / PULL / BLANK"},
        {"LAB BOUNTIES", "TEST 12 STEPS EVEN WHILE STOPPED.", "HIT THE GOAL TO CLAIM A BOUNTY.",
         "EACH COLUMN SHOWS A STEP AND PAY.", "P PULL / R RUSH / V VENT / F FILL",
         "AVOID 10 HEAT AND FAILED PULLS.", "PRESS A TO CLAIM OR EDIT."},
        {"BUILD YOUR RIG", "THREADS LET MORE LOOPS RUN.", "CLOCK SPEEDS UP ALL YOUR LOOPS.",
         "PAYLOAD BOOSTS PAY ON EVERY LINK.", "THE TUNER OPENS A NEW ZONE.",
         "YOUR LOOPS RUN DURING HACKS.", "THE GAME SAVES WHEN YOU PAUSE."}};
    face(7, 5);
    text(27, 7, MINT, pages[page][0]);
    pair(210, 7, SOFT, page + 1, GUIDE_PAGES);
    for (int j = 0; j < GUIDE_PAGES; ++j)
        box(6 + j * 33, 21, 30, 2, j == page ? MINT : EDGE);
    for (int k = 0; k < 3; ++k) {
        int y = 32 + 37 * k;
        box(6, y, 2, 21, k == 0 ? AQUA : EDGE);
        text(14, y, k == 0 ? WHITE : PALE, pages[page][1 + 2 * k]);
        text(14, y + 13, k == 0 ? WHITE : PALE, pages[page][2 + 2 * k]);
    }
    FOOTER({"<>", "PAGE"}, {"B", "BACK"});
}

static void notice(enum Notice note) {
    static const char *const messages[] = {"",
                                           "UPGRADE TUNER TO REACH THIS ZONE",
                                           "NEED MORE CASH / KEEP LOOPS RUNNING",
                                           "LINK 3 IN THE CURRENT ZONE FIRST",
                                           "STOP A LOOP OR BUY MORE THREADS",
                                           "KEEP ONE ACTION IN THE LOOP"};
    box(0, 143, 240, 17, WINE);
    icon(6, 147, LEMON, WARNING);
    text(21, 148, WHITE, messages[note]);
}

uint8_t *render(const Game *g, unsigned ticks) {
    begin_frame(ticks);
    if (g->screen != TITLE) clear32(fb, sizeof fb);
    if (g->screen >= NET && g->screen <= RIG) header(g);
    switch (g->screen) {
    case TITLE: title(g); break;
    case NET: net(g); break;
    case CODE:
    case LAB: code(g); break;
    case RIG: rig(g); break;
    case PUZZLE: puzzle(g); break;
    case INTRO:
    case ENDING: story(g->screen == ENDING); break;
    case RESULT: result(g); break;
    case MENU: menu(g); break;
    case GUIDE: guide(g->guide); break;
    case ERASE:
        icon(115, 39, ROSE, WARNING);
        center(120, 60, WHITE, "ERASE THIS SAVE?");
        center(120, 80, SOFT, "ALL LINKS AND CASH WILL BE LOST.");
        FOOTER({"B", "CANCEL"}, {"SELECT", "ERASE"});
        break;
    }
    if (g->timer) notice(g->notice);
    return fb;
}
