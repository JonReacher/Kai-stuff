#include "ui.h"

void title(void) {
    blit(0, 0, 240, 160, horizon);
    int bob = tick / 14 % 8;
    sprite(97, 11 + (bob > 4 ? 8 - bob : bob), 46, 42, mascot);
    sprite(13, 63, 214, 21, logo);
    if (g.name[0]) {
        for (int i = 0; i < 2; i++) {
            int y = 99 + 20 * i;
            if (i == cursor) panel(38, y, 164, 17, accent, accent);
            center(120, y + 5, i == cursor ? INK : FAINT, i ? "New company" : "Continue  %s",
                   g.name);
        }
    } else {
        panel(64, 106, 112, 19, MINT, MINT);
        center(120, 112, INK, "A  New company");
    }
}
static void worker(int x, int y, int kind) {
    const int hair[] = {1, 25, 28, 30}, skin[] = {22, 29, 26, 22};
    box(x - 6, y + 8, 12, 7, INK);
    box(x - 4, y + 6, 8, 7, kind % 2 ? TEAL : SKY);
    box(x - 5, y - 3, 10, 10, INK);
    box(x - 4, y - 2, 8, 8, skin[kind]);
    box(x - 5, y - 4, 10, 4, hair[kind]);
    box(x - 6, y - 2, 3, 6, hair[kind]);
    dot(x + 2, y + 2, INK);
    box(x - 6, y, 2, 4, kind % 2 ? TEAL : SKY);
    box(x + 4, y + 8, 6, 2, skin[kind]);
}
static void desk(int x, int y, int kind) {
    box(x - 5, y + 14, 41, 3, PANEL);
    for (int i = 0; i <= 1; i++) {
        box(x + i * 28, y, 3, 14, INK);
        box(x + i * 28 + 1, y, 1, 12, SLATE);
    }
    box(x - 3, y - 2, 38, 5, INK);
    box(x - 3, y - 2, 38, 2, SLATE);
    box(x + 18, y - 6, 3, 4, INK);
    box(x + 10, y - 18, 20, 13, INK);
    box(x + 12, y - 16, 16, 9, DEEP);
    box(x + 13, y - 15, 14, 1, SKY);
    for (int i = 0; i < 3; i++)
        box(x + 13, y - 13 + 2 * i, 3 + (kind + i * 3 + tick / 24) % 10, 1, MINT);
    box(x, y - 6, 4, 4, ICE);
    box(x + 4, y - 5, 1, 2, DIM);
    worker(x + 3, y - 8 + (kind + tick / 32) % 2, kind);
    box(x - 4, y - 1, 10, 10, INK);
    box(x - 3, y, 8, 7, SLATE);
    box(x, y + 8, 2, 7, INK);
    box(x - 3, y + 14, 8, 2, INK);
}
static void plant(int x, int y) {
    box(x - 5, y, 10, 8, INK);
    box(x - 4, y, 8, 7, 28);
    box(x - 5, y, 10, 2, 14);
    for (int i = -1; i <= 1; i++) {
        line(x, y - 1, x + i * 5, y - 10, INK);
        box(x + i * 5 - 2, y - (i ? 10 : 16), 5, 6, 12);
        box(x + i * 5 - 1, y - (i ? 11 : 17), 3, 5, 11);
        dot(x + i * 5 - 1, y - (i ? 11 : 17), 10);
    }
}
void office(void) {
    static const char *const nav[] = {"Models", "Research", "Crew",   "Compute", "Deals",
                                      "Arcade", "Press",    "Ledger", "Goals"};
    box(0, 0, 240, 160, NIGHT);
    icon(9, 5, 0, accent);
    text(22, 6, ICE, "%s", g.name);
    right(158, 6, ICE, "%m", g.cash);
    right(231, 6, accent, "%d RP", g.rp);
    text(9, 19, FAINT, "Cycle %d", cycle() + 1);
    center(120, 19, FAINT, "%t", SECS - g.seconds % SECS);
    right(231, 19, s.net < 0 ? ROSE : accent, "%m/cycle", s.net);

    blit(0, 31, 240, 44, studio);
    plant(14, 63);
    desk(37, 57, 0);
    if (s.staff >= 1)
        desk(111, 57, 1);
    else
        plant(113, 63);
    if (s.staff >= 5) desk(73, 57, 2);
    if (s.staff >= 12) desk(152, 57, 3);
    for (int i = 0; i < min(3, 1 + g.rack / 4); i++) {
        int x = 218 - 15 * i;
        box(x, 40, 14, 30, INK);
        box(x + 1, 41, 12, 2, SLATE);
        for (int j = 0; j < 4; j++) {
            box(x + 2, 45 + 6 * j, 10, 4, PANEL);
            box(x + 9, 46 + 6 * j, 2, 2, (tick / 24 + i + j) % 5 ? TEAL : accent);
        }
    }
    robot(96, 39 + (tick / 20) % 2, ICE);
    if (g.job >= 0) {
        text(9, 80, ICE, "%s v%d", g.brand[g.job], g.plan.level);
        bar(101, 81, 91, 4, g.duration - g.left, g.duration, accent);
        right(231, 80, accent, "%t", (g.left + s.speed - 1) / s.speed);
    } else if (!g.trained)
        center(120, 80, accent, "Start in Models > %s > Train", g.brand[0]);
    else {
        text(9, 80, s.load > s.available ? ROSE : FAINT, "GPU %d/%d", s.load, s.available);
        right(231, 80, FAINT, "%d clients", s.clients);
    }
    for (int i = 0; i < 9; i++) {
        int x = 5 + i % 3 * 77, y = 94 + i / 3 * 17;
        int sel = cursor == i;
        if (sel) panel(x, y, 75, 15, accent, accent);
        icon(x + 5, y + 3, i, sel ? INK : DIM);
        text(x + 18, y + 4, sel ? INK : ICE, "%s", nav[i]);
        if ((i == 6 && g.story < STORIES && g.story <= quarter()) ||
            (i == 3 && s.load > s.available) || (i == 4 && g.active.secs))
            box(x + 67, y + 6, 3, 3, sel ? INK : i == 3 ? ROSE : accent);
    }
    footer("L/R Network  SELECT Tree  START Menu");
}

#define COLS 7
#define PITCH 32
static void link(int x, int y, int a, int color) {
    int Y = 23 + (a % LANES) * 14;
    line(x - PITCH, Y, x - 24, Y, color);
    line(x - 24, Y, x - 8, y, color);
    line(x - 8, y, x, y, color);
}
static void junction(int i, int start, int focus) {
    int x = 24 + (i / LANES - start) * PITCH, y = 23 + i % LANES * 14;
    int a, b, k = parents(i, &a, &b);
    if (k) link(x, y, a, focus ? (owned(a) ? accent : FAINT) : EDGE);
    if (k > 1) link(x, y, b, focus ? (owned(b) ? accent : FAINT) : EDGE);
}
void map(void) {
    box(0, 0, 240, 160, NIGHT);
    text(9, 5, ICE, "Research");
    text(69, 5, DIM, "%d/90", s.nodes);
    right(231, 5, accent, "%d RP  +%d", g.rp, s.ideas);
    int start = clamp(cursor / LANES - COLS / 2, 0, TIERS - COLS);
    for (int i = start * LANES; i < (start + COLS) * LANES; i++) {
        if (i / LANES > start) junction(i, start, 0);
    }
    junction(cursor, start, 1);
    int a, b, k = parents(cursor, &a, &b);
    for (int i = start * LANES; i < (start + COLS) * LANES; i++) {
        int x = 24 + (i / LANES - start) * PITCH, y = 23 + i % LANES * 14, rank = g.tech[i];
        int parent = i == a || i == b;
        int c = rank ? accent : can_study(i) || parent ? FAINT : SLATE;
        if (i == cursor) {
            panel(x - 9, y - 6, 19, 13, accent, accent);
            icon(x - 4, y - 4, tree[i].effect, INK);
        } else if (rank) {
            panel(x - 5, y - 4, 11, 9, c, c);
            for (int j = 0; j < rank; j++)
                box(x - (rank - 1) * 2 + j * 4, y - 2, 1, 5, NIGHT);
        } else {
            int r = can_study(i) || parent ? 4 : 2;
            box(x - r + 1, y - r, 2 * r - 1, 2 * r + 1, c);
            box(x - r, y - r + 1, 2 * r + 1, 2 * r - 1, c);
            box(x - r + 1, y - r + 1, 2 * r - 1, 2 * r - 1, NIGHT);
            if (parent) dot(x, y, c);
        }
    }
    if (start) text(5, 54, DIM, "<");
    if (start < TIERS - COLS) right(235, 54, DIM, ">");
    int i = cursor;
    box(9, 101, 222, 1, EDGE);
    text(9, 106, ICE, "%s  %d/3", tree[i].name, g.tech[i]);
    if (g.tech[i] < 3)
        right(231, 106, tech_cost(i) <= g.rp ? accent : ROSE, "%d RP", tech_cost(i));
    else
        right(231, 106, accent, "Max");
    int e = tree[i].effect, x = tree[i].extra;
    text(9, 119, FAINT, "+%d %s", bonus[e], effects[e]);
    right(231, 119, FAINT, "R2 +%d %s", bonus[x], effects[x]);
    const char *unlock = 0;
    for (int j = 1; j < 5; j++) {
        if (i == arch_node[j]) unlock = arches[j];
        if (i == data_node[j]) unlock = datasets[j];
    }
    for (int j = 1; j < MARKETS; j++)
        if (i == markets[j].tech) unlock = markets[j].name;
    if (i == 8) unlock = "Auto training";
    if (!can_study(i) && !g.tech[i]) {
        if (k == 1)
            text(9, 132, FAINT, "Needs %s", tree[a].name);
        else
            text(9, 132, FAINT, "%s %s %s", tree[a].name, k == 2 ? "or" : "and", tree[b].name);
    } else if (unlock)
        text(9, 132, accent, "Unlocks %s", unlock);
    else
        text(9, 132, DIM, "Column %d/15   Lane %d/6", i / 6 + 1, i % 6 + 1);
    footer("A Rank  SELECT Info  L/R Jump  B Back");
}
void bonuses(void) {
    status("Research bonuses");
    text(8, 20, FAINT, "%d ranks", s.stars);
    right(232, 20, FAINT, "%d stories", g.story);
    static const char *const unit[] = {"score",  "%", "base RP",   "%", "/12 per cycle",
                                       "demand", "%", "% payroll", "%", "demand"};
    for (int i = 0; i < EFFECTS; i++) {
        int y = 32 + 11 * i;
        int applied = s.fx[i];
        if (i == LOYAL) applied = min(24, applied);
        if (i == THRIFT) applied = min(40, applied);
        icon(9, y, i, DIM);
        text(23, y, ICE, "%s", effects[i]);
        right(230, y, applied < s.fx[i] ? GOLD : accent, "%d %s", applied, unit[i]);
    }
    footer("Gold = capped    B Return");
}
