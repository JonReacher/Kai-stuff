#include "ui.h"

void title(void) {
    blit(0, 0, 240, 160, horizon);
    sprite(3, 18, 159, 84, logo);
    int bob = (tick / 12) % 8;
    if (bob > 4) bob = 8 - bob;
    sprite(162, 27 + bob, 70, 84, mascot);
    text(14, 8, ICE, "P O R T   E M B E R");
    if (g.name[0]) {
        panel(19, 110, 202, 31, INK, SLATE);
        for (int i = 0; i < 2; i++) {
            if (i == cursor) panel(23, 113 + i * 12, 194, 13, MINT, ICE);
            center(120, 116 + i * 12, i == cursor ? INK : FAINT,
                   i ? "New company" : "Continue %s   %t", g.name, g.seconds);
        }
    } else {
        panel(49, 114, 142, 21, INK, SLATE);
        panel(52, 116, 136, 16, bob ? GOLD : ICE, WHITE);
        center(120, 120, INK, "A   START COMPANY");
    }
    center(120, 150, FAINT, "A I   T Y C O O N     /     0 1");
}

static void worker(int x, int y, int kind) {
    const int hair[] = {1, 25, 28, 30}, skin[] = {22, 29, 26, 22};
    box(x - 6, y + 8, 12, 7, INK);
    box(x - 4, y + 6, 8, 7, lane[kind]);
    box(x - 5, y - 3, 10, 10, INK);
    box(x - 4, y - 2, 8, 8, skin[kind]);
    box(x - 5, y - 4, 10, 4, hair[kind]);
    box(x - 6, y - 2, 3, 6, hair[kind]);
    dot(x + 2, y + 2, INK);
    box(x - 6, y, 2, 4, lane[kind]);
    box(x + 4, y + 8, 6, 2, skin[kind]);
}
static void desk(int x, int y, int kind) {
    box(x - 5, y + 14, 41, 3, PANEL);
    for (int i = 0; i <= 1; i++) {
        box(x + i * 28, y, 3, 14, INK);
        box(x + i * 28 + 1, y, 1, 12, SLATE);
    }
    box(x - 3, y - 2, 38, 5, INK);
    box(x - 3, y - 2, 38, 2, 29);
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
    box(0, 0, 240, 160, INK);
    icon(5, 3, 0, accent);
    text(17, 4, ICE, "%s", g.name);
    right(165, 4, GOLD, "%m", g.cash);
    right(234, 4, LILAC, "%d RP", g.rp);
    blit(0, 14, 240, 66, studio);
    plant(13, 65);
    desk(43, 60, 0);
    if (s.staff >= 1)
        desk(103, 60, 1);
    else
        plant(111, 63);
    if (s.staff >= 5) desk(156, 60, 2);
    if (s.staff >= 12) desk(76, 64, 3);
    for (int i = 0; i < min(3, 1 + g.rack / 4); i++) {
        int x = 218 - 17 * i;
        box(x, 29, 17, 41, INK);
        box(x + 1, 30, 15, 4, SLATE);
        for (int j = 0; j < 5; j++) {
            box(x + 2, 35 + j * 6, 13, 5, EDGE);
            box(x + 3, 36 + j * 6, 8, 2, NIGHT);
            box(x + 12, 36 + j * 6, 2, 2, (tick / 16 + i + j) % 4 ? MINT : ORANGE);
        }
    }
    robot(143, 33 + (tick / 16) % 3, accent);
    panel(3, 16, 81, 12, INK, EDGE);
    text(7, 19, ICE, "C%d   %t", cycle() + 1, 60 - g.seconds % 60);
    panel(157, 16, 80, 12, INK, EDGE);
    right(232, 19, s.net < 0 ? ROSE : MINT, "%m/cycle", s.net);
    box(0, 80, 240, 13, PANEL);
    if (g.job >= 0) {
        text(5, 83, ICE, "%s v%d", g.brand[g.job], g.plan.level);
        bar(95, 83, 86, 7, g.duration - g.left, g.duration, accent);
        right(235, 83, GOLD, "%t", (g.left + s.speed - 1) / s.speed);
    } else if (!g.trained)
        center(120, 83, GOLD, "Models > Chat > Train to begin");
    else {
        text(5, 83, SKY, "GPU %d/%d", s.load, s.available);
        right(235, 83, MINT, "%d clients", s.clients);
    }
    for (int i = 0; i < 9; i++) {
        int x = 3 + i % 3 * 79, y = 95 + i / 3 * 17;
        int sel = cursor == i, col = sel ? INK : ICE;
        panel(x, y, 76, 15, sel ? accent : PANEL, sel ? WHITE : EDGE);
        icon(x + 5, y + 3, i, sel ? INK : lane[i % 6]);
        text(x + 18, y + 4, col, "%s", nav[i]);
        if ((i == 6 && g.story < STORIES && g.story <= quarter()) ||
            (i == 3 && s.load > s.available) || (i == 4 && g.active.secs)) {
            box(x + 68, y + 3, 5, 5, ROSE);
            dot(x + 69, y + 4, WHITE);
        }
    }
    footer("L/R Network   SELECT Lab   START Menu");
}

static void link(int x, int y, int a, int c) {
    int r = a % LANES;
    int Y = 23 + r * 14;
    line(x - 24, Y, x - 16, Y, c);
    line(x - 16, Y, x - 8, y, c);
    line(x - 8, y, x, y, c);
}
void map(void) {
    box(0, 0, 240, 160, INK);
    text(5, 4, MINT, "RESEARCH");
    text(72, 4, FAINT, "%d/90", s.nodes);
    right(235, 4, LILAC, "%d RP +%d", g.rp, s.ideas);
    int start = clamp(cursor / LANES - 4, 0, TIERS - 9);
    box(0, 15, 240, 87, NIGHT);
    for (int col = start; col < start + 10 && col < TIERS; col++) {
        int x = 20 + (col - start) * 25;
        for (int j = 0; j < LANES; j++) {
            int i = col * LANES + j, y = 23 + j * 14;
            int a, b, k = parents(i, &a, &b);
            if (k) link(x, y, a, owned(a) ? lane[j] : EDGE);
            if (k > 1) link(x, y, b, owned(b) ? lane[j] : EDGE);
        }
    }
    for (int col = start; col < start + 9; col++) {
        int x = 20 + (col - start) * 25;
        for (int j = 0; j < LANES; j++) {
            int i = col * LANES + j, y = 23 + j * 14, rank = g.tech[i];
            int c = rank || can_study(i) ? lane[j] : SLATE;
            if (i == cursor) panel(x - 9, y - 7, 19, 15, INK, tick % 60 < 30 ? GOLD : WHITE);
            panel(x - 6, y - 5, 13, 11, rank ? c : INK, c);
            if (rank) {
                icon(x - 4, y - 4, tree[i].effect, INK);
                for (int r = 0; r < rank; r++)
                    box(x - 5 + r * 4, y + 5, 3, 2, rank == 3 ? GOLD : WHITE);
            } else if (can_study(i))
                icon(x - 4, y - 4, tree[i].effect, c);
            else {
                box(x - 2, y, 5, 3, SLATE);
                box(x - 1, y - 3, 3, 3, SLATE);
            }
        }
    }
    if (start) text(1, 55, ICE, "<");
    if (start < 6) right(240, 55, ICE, ">");
    int i = cursor, a, b, k = parents(i, &a, &b);
    text(5, 105, lane[i % 6], "%s  %d/3", tree[i].name, g.tech[i]);
    if (g.tech[i] < 3)
        right(235, 105, tech_cost(i) <= g.rp ? GOLD : ROSE, "%d RP", tech_cost(i));
    else
        right(235, 105, MINT, "MAX");
    int e = tree[i].effect, x = tree[i].extra;
    text(5, 116, ICE, "+%d %s", bonus[e], effects[e]);
    right(235, 116, FAINT, "R2 +%d %s", bonus[x], effects[x]);
    const char *unlock = 0;
    for (int j = 1; j < 5; j++) {
        if (i == arch_node[j]) unlock = arches[j];
        if (i == data_node[j]) unlock = datasets[j];
    }
    for (int j = 1; j < 6; j++)
        if (i == markets[j].tech) unlock = markets[j].name;
    if (i == 8) unlock = "Auto training";
    if (!can_study(i) && !g.tech[i]) {
        if (k == 1)
            text(5, 128, ROSE, "Needs %s", tree[a].name);
        else
            text(5, 128, ROSE, "%s %s %s", tree[a].name, k == 2 ? "or" : "and", tree[b].name);
    } else if (unlock)
        text(5, 128, GOLD, "Unlocks %s", unlock);
    else
        text(5, 128, FAINT, "Column %d/15   Lane %d/6", i / 6 + 1, i % 6 + 1);
    footer("A Rank  SELECT Stats  L/R Jump  B Back");
}

void bonuses(void) {
    status("RESEARCH BONUSES");
    text(8, 20, LILAC, "%d ranks", s.stars);
    right(232, 20, SKY, "%d stories", g.story);
    static const char *const unit[] = {"score",  "%", "base RP",   "%", "/12 per cycle",
                                       "demand", "%", "% payroll", "%", "demand"};
    for (int i = 0; i < EFFECTS; i++) {
        int y = 32 + 11 * i;
        int applied = s.fx[i];
        if (i == LOYAL) applied = min(24, applied);
        if (i == THRIFT) applied = min(40, applied);
        box(5, y - 2, 230, 10, PANEL);
        icon(9, y, i, lane[i % 6]);
        text(23, y, ICE, "%s", effects[i]);
        right(230, y, applied < s.fx[i] ? GOLD : MINT, "%d %s", applied, unit[i]);
    }
    footer("Gold = capped    B Return");
}
