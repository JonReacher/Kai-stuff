#include "ui.h"

static int selected;
static const int px[] = {22, 58, 99, 135, 176, 215}, py[] = {55, 79, 42, 71, 40, 64};
static const char *const info[] = {"+6 local model score. All training runs 3% faster.",
                                   "Boosts demand and ads by 2. Every pair adds 1 client growth.",
                                   "+5% GPU across the company and 1 point of risk cover."};
void network_input(void) {
    if (page == NETWORK) {
        int r = wrap(cursor / 6 + !!(key & (DOWN | R)) - !!(key & (UP | L)), 6);
        int n = wrap(cursor % 6 + !!(key & RIGHT) - !!(key & LEFT), 6);
        cursor = r * 6 + n;
        if (key & B)
            go(HOME, 0);
        else if (key & A) {
            if (g.sites[cursor])
                message(buildings[g.sites[cursor] - 1]);
            else if (r > region_id())
                message("Region still closed");
            else if (g.eta)
                message("Construction crew busy");
            else {
                selected = cursor;
                go(PERMIT, 0);
            }
        }
    } else {
        vertical(3);
        if (key & B)
            go(NETWORK, selected);
        else if ((key & A) && develop(selected, cursor))
            go(NETWORK, selected);
    }
}
static void island(int j, int n) {
    int x = px[j], y = py[j], id = g.sites[n];
    int dx = (n * 11) % 6;
    int border = cursor == n ? GOLD : (id ? MINT : SLATE);
    panel(x - 15, y - 11, 31, 23, DEEP, border);
    box(x - 12, y - 5, 24, 12, TEAL);
    box(x - 10, y - 7, 19, 16, TEAL);
    box(x - 8, y + 6, 14, 2, GOLD);
    for (int i = 0; i < 3; i++) {
        int h = 5 + (i * 7 + dx) % 8;
        if (!id) h /= 2;
        int u = x - 9 + i * 7;
        box(u - 1, y + 4 - h, 6, h, INK);
        box(u, y + 4 - h, 4, h - 1, id ? lane[id - 1] : SLATE);
        if (id) box(u, y + 5 - h, 2, 2, ICE);
    }
    if (g.eta && g.site == n) icon(x - 4, y - 9, 2, ORANGE);
    if (n == cursor) {
        box(x - 3, y - 17, 7, 2, GOLD);
        box(x - 1, y - 15, 3, 2, GOLD);
    }
}
void network_draw(void) {
    if (page == PERMIT) {
        int i = selected;
        status(ports[i]);
        text(8, 21, GOLD, "Build %m    Time %t", site_price(i), site_time(i));
        text(8, 34, g.product[i % 6].level >= site_level(i) ? MINT : ROSE,
             "Needs %s v%d   Have v%d", markets[i % 6].name, site_level(i), g.product[i % 6].level);
        for (int j = 0; j < 3; j++)
            row(j, 49 + 16 * j, buildings[j]);
        para(9, 103, 222, ICE, info[cursor]);
        center(120, 132, FAINT, "Permanent choice");
        footer("A Build    B Network");
        return;
    }
    int r = cursor / 6;
    status(region[r]);
    box(0, 16, 240, 82, PANEL);
    for (int i = 0; i < 42; i++) {
        int y = 20 + (i * 23 + r) % 73, x = (tick / 30 + i * 71) % 245 - 5;
        box(x, y, 6, 1, EDGE);
        box(x + 2, y - 1, 2, 1, SLATE);
    }
    for (int i = 0; i < 5; i++) {
        int color = g.sites[r * 6 + i] && g.sites[r * 6 + i + 1] ? MINT : SKY;
        line(px[i], py[i], px[i + 1], py[i + 1], color);
    }
    for (int j = 0; j < 6; j++)
        island(j, r * 6 + j);
    text(6, 20, ICE, "%d/6", r + 1);
    text(7, 103, GOLD, "%s", ports[cursor]);
    right(233, 103, ICE, "%s v%d", markets[cursor % 6].name, site_level(cursor));
    if (g.sites[cursor])
        text(7, 116, MINT, "%s open", buildings[g.sites[cursor] - 1]);
    else if (r > region_id())
        text(7, 116, ROSE, "Opens in cycle %d", r * 60 + 1);
    else
        text(7, 116, SKY, "Site %m", site_price(cursor));
    right(233, 116, FAINT, "%d/36 built", s.branches);
    if (g.eta)
        text(7, 131, GOLD, "Building %s   %t", ports[g.site], g.eta);
    else
        text(7, 131, FAINT, "Labs %d   Shops %d   Hubs %d", s.labs, s.shops, s.exchanges);
    footer("L/R Region   Left/right Site   A View");
}
