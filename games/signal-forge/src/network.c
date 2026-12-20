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
            back();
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
static void city(int j, int n) {
    int x = px[j], y = py[j], id = g.sites[n];
    int selected_here = cursor == n;
    int ink = selected_here ? INK : id ? accent : DIM;
    panel(x - 15, y - 12, 31, 24, selected_here ? accent : NIGHT, selected_here ? accent : NIGHT);
    if (g.eta && g.site == n) {
        icon(x - 4, y - 5, 2, selected_here ? INK : GOLD);
    } else {
        for (int i = 0; i < 3; i++) {
            int h = 6 + (n * 11 + i * 7) % 9;
            if (!id) h = h * 2 / 3;
            int u = x - 10 + i * 7;
            box(u, y + 5 - h, 6, h, ink);
            for (int dy = 3; dy < h; dy += 3)
                box(u + 1, y + 5 - dy, 3, 1, selected_here ? accent : NIGHT);
        }
    }
    box(x - 11, y + 6, 23, 1, ink);
}
void network_draw(void) {
    if (page == PERMIT) {
        int i = selected;
        status(ports[i]);
        text(8, 21, ICE, "Build %m    Time %t", site_price(i), site_time(i));
        text(8, 34, g.product[i % 6].level >= site_level(i) ? accent : ROSE,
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
    for (int i = 0; i < 5; i++) {
        int color = g.sites[r * 6 + i] && g.sites[r * 6 + i + 1] ? accent : SLATE;
        line(px[i], py[i], px[i + 1], py[i + 1], color);
    }
    for (int j = 0; j < 6; j++)
        city(j, r * 6 + j);
    box(9, 96, 222, 1, EDGE);
    text(9, 21, FAINT, "%d/6", r + 1);
    text(9, 103, accent, "%s", ports[cursor]);
    right(231, 103, ICE, "%s v%d", markets[cursor % 6].name, site_level(cursor));
    if (g.sites[cursor])
        text(9, 116, ICE, "%s open", buildings[g.sites[cursor] - 1]);
    else if (r > region_id())
        text(9, 116, ROSE, "Opens in cycle %d", r * 60 + 1);
    else
        text(9, 116, ICE, "Site %m", site_price(cursor));
    right(231, 116, FAINT, "%d/36 built", s.branches);
    if (g.eta)
        text(9, 131, GOLD, "Building %s   %t", ports[g.site], g.eta);
    else
        text(9, 131, FAINT, "Labs %d   Shops %d   Hubs %d", s.labs, s.shops, s.exchanges);
    footer("L/R Region  < > Site  A View  B Back");
}
