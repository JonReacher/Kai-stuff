#include "ui.h"

int page, cursor, tick, down, key, accent, dirty, notice_time;
static int brand, founder, letters, home, market, issue, node, from_tree, prev, prev_sel, elapsed,
    idle, repeat;
static char name[12];
static const char *notice;
static Product draft;
static const char keyboard[] = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 -";
static const char *const opts[] = {"Resume",        "Field guide", "Save now",
                                   "Sound effects", "Music",       "Save and quit"};
static const char *const guide[][2] = {
    {"First steps",
     "Open Models, choose Chat, then pick Train. Your first model ships automatically. Spend RP in "
     "Research and answer the first Press story. Use B to back out. START pauses."},
    {"Model brands",
     "Use L in the model list to rename a product. R in Design compares expected sales at each "
     "price for your current build and the one you are planning. Red parts need research."},
    {"Auto training", "Get Batch queue in Research. In Models, SELECT opens the schedule. Each "
                      "cycle it starts one affordable upgrade using the live parts. Reserve "
                      "protects cash plus 3 cycles of current losses."},
    {"Clock and cash",
     "A cycle is 60 seconds. Bills and RP arrive at the end. A quarter lasts 12 cycles. Time runs "
     "in all business screens and challenges. It stops here or after two minutes away."},
    {"Model design",
     "Pick a market, architecture and data. Matching its tastes adds 5 score each. Dense is cheap. "
     "Fast uses little GPU. Expert and Hybrid raise score. New versions replace old ones."},
    {"Price and demand",
     "Open earns trust and RP. Basic, Pro and Elite bill $1k, $2k and $4k per client per cycle. "
     "Higher prices shrink demand. Compare the goal with served clients. Ads help for 4 cycles."},
    {"Research",
     "Each node has three ranks. A filled node opens paths to the right. Some need two parents. "
     "Rank 2 adds the second bonus once. Select a locked model or part to find its node."},
    {"Compute",
     "Each client uses GPU. Too little cuts sales and trust. Buy racks or staff operators. A "
     "larger training share speeds builds but leaves fewer GPUs for clients until launch."},
    {"Crew",
     "Hire in Crew. Grow your office in Compute. Lab days speed research and training. Sales push "
     "grows demand but costs RP. Both lower morale. Short weeks restore it and trust."},
    {"Trust and risk",
     "Public data and Elite prices raise risk. Incidents cost 8 trust. Use auditors, research or "
     "Code audit to recover. Low trust reduces demand. Check Ledger for risk and costs."},
    {"Contracts", "Sign one deal at a time. Serve clients measures your current total. Other "
                  "targets count gains after signing. Deals pay automatically. No penalty for "
                  "expiry. Offers refresh every 3 cycles."},
    {"Arcade",
     "Catch data, route signals or solve a code. Wins give fame and XP. Each 100 XP boosts a perk "
     "up to level 10. Games are optional. You can run the whole business from the office."},
    {"League",
     "Trends and competitors change each quarter. Beat all three rivals on sales at quarter end "
     "for a cash and fame bonus. Use L and R in Ledger to view charts and league scores."},
    {"Wealth",
     "Reach a $100M value, 60 trust and 3 profitable cycles in a row. Value is 100 times average "
     "sales over 6 cycles. Global accounts open in cycle 301. Play can continue after the win."},
    {"Network",
     "Use L or R from the office. Each region adds six sites. Build a lab, showroom or hub. One "
     "project runs at a time. Sites need the matching model level. Bonuses stack permanently."},
    {"Saves",
     "The game saves every 30 business seconds. Save from START before switching off. New "
     "companies replace your save when founded. No business time passes while the system is off."}};

void message(const char *txt) {
    notice = txt;
    notice_time = 140;
    dirty = 1;
}
void go(int p, int sel) {
    page = p;
    cursor = sel;
    notice_time = 0;
    dirty = 1;
    repeat = 0;
}
int vertical(int n) {
    int d = !!(key & DOWN) - !!(key & UP);
    if (d) cursor = wrap(cursor + d, n);
    return d;
}
int horizontal(int n) {
    int d = !!(key & RIGHT) - !!(key & LEFT);
    if (d) cursor = wrap(cursor + d, n);
    return d;
}
static void grid(int w, int h) {
    int x = cursor % w, y = cursor / w;
    x = wrap(x + !!(key & RIGHT) - !!(key & LEFT), w);
    y = wrap(y + !!(key & DOWN) - !!(key & UP), h);
    cursor = y * w + x;
}
static void back(void) {
    go(HOME, home);
}
static void pause_game(void) {
    prev = page;
    prev_sel = cursor;
    go(PAUSE, 0);
}
void init(void) {
    g = (Company){.sound = 1, .music = 1};
    restore();
    accent = lane[g.color];
    tick = elapsed = down = idle = 0;
    home = market = node = 0;
    go(TITLE, 0);
}
static void setup_input(void) {
    if (page == TITLE) {
        if (g.name[0]) vertical(2);
        if (key & (A | START)) {
            if (g.name[0] && !cursor)
                back();
            else
                go(g.name[0] ? RESET : FOUNDER, 0);
        }
    } else if (page == RESET) {
        if (key & B) {
            go(TITLE, 0);
            return;
        }
        if (key & START) go(FOUNDER, 0);
    } else if (page == FOUNDER) {
        vertical(4);
        brand = wrap(brand + !!(key & RIGHT) - !!(key & LEFT), 6);
        if (key & B) {
            go(TITLE, 0);
            return;
        }
        if (key & (A | START)) {
            founder = cursor;
            letters = 0;
            name[0] = 0;
            go(NAME, 0);
        }
    } else {
        grid(8, 5);
        if (key & B) {
            if (letters)
                name[--letters] = 0;
            else if (page == RENAME)
                go(PRODUCTS, market);
            else
                go(FOUNDER, founder);
            return;
        }
        if (key & SELECT) {
            if (page == RENAME)
                go(PRODUCTS, market);
            else
                go(FOUNDER, founder);
            return;
        }
        if ((key & A) && cursor == 38) {
            letters = 0;
            name[0] = 0;
        }
        if ((key & A) && cursor < 38 && letters < 10) {
            name[letters++] = keyboard[cursor];
            name[letters] = 0;
        }
        if ((key & START) || ((key & A) && cursor == 39)) {
            int valid = 0;
            for (int i = 0; i < letters; i++)
                if (name[i] != ' ') valid = 1;
            if (page == RENAME) {
                const char *label = valid ? name : markets[market].name;
                int j = 0;
                for (; j < 10 && label[j]; j++)
                    g.brand[market][j] = label[j];
                g.brand[market][j] = 0;
                go(PRODUCTS, market);
                return;
            }
            found(valid ? name : "EMBER AI", founder, brand, tick * 71 + 145);
            save();
            accent = lane[brand];
            home = node = elapsed = 0;
            back();
            sfx(S_GOOD);
        }
    }
}
static void open_design(void) {
    draft = g.product[market];
    if (!draft.level) draft.price = STARTER;
    draft.level = min(MAX_LEVEL, draft.level + 1);
    go(MODEL, 3);
}
static void model_input(void) {
    if (page == SCHEDULE) {
        vertical(7);
        if (key & B) {
            go(PRODUCTS, 0);
            return;
        }
        if (cursor == 6) {
            int dir = !!(key & (RIGHT | A)) - !!(key & LEFT);
            g.reserve = wrap(g.reserve + dir, COUNT(reserves));
        } else if (key & A) {
            if (!g.product[cursor].level)
                message("Launch this product first");
            else {
                g.auto_train ^= 1 << cursor;
                sfx(S_YES);
            }
        }
        return;
    }
    if (page == RENAME) {
        setup_input();
        return;
    }
    if (page == FORECAST) {
        if (key & (R | LEFT | RIGHT)) cursor ^= 1;
        if (key & B) go(MODEL, 2);
        return;
    }
    if (page == PRODUCTS) {
        vertical(MARKETS);
        if (key & SELECT) {
            if (!owned(8)) {
                market = cursor;
                from_tree = PRODUCTS;
                go(TREE, 8);
            } else
                go(SCHEDULE, 0);
            return;
        }
        if (key & L) {
            market = cursor;
            letters = 0;
            name[0] = 0;
            go(RENAME, 0);
            return;
        }
        if (key & B) {
            back();
            return;
        }
        if (key & A) {
            market = cursor;
            if (!owned(markets[market].tech)) {
                from_tree = PRODUCTS;
                go(TREE, markets[market].tech);
            } else
                open_design();
        }
        return;
    }
    if (key & R) {
        go(FORECAST, 1);
        return;
    }
    vertical(5);
    int d = !!(key & RIGHT) - !!(key & LEFT);
    if (key & B) {
        go(PRODUCTS, market);
        return;
    }
    if (cursor < 2) {
        int *v = cursor ? &draft.data : &draft.arch;
        *v = wrap(*v + d, 5);
        int tech = (cursor ? data_node : arch_node)[*v];
        if (key & A) {
            if (!owned(tech)) {
                from_tree = MODEL;
                go(TREE, tech);
            } else
                cursor++;
        }
    } else if (cursor == 2 && (d || (key & A))) {
        draft.price = wrap(draft.price + (d ? d : 1), 4);
        if (g.product[market].level) {
            g.product[market].price = draft.price;
            recalc();
        }
    } else if (cursor == 3 && (key & A)) {
        if (!owned(data_node[draft.data]) || !owned(arch_node[draft.arch])) {
            message("Research locked parts first");
            return;
        }
        if (g.job < 0 && draft.level <= MAX_LEVEL && g.cash >= build_price(market, draft)) back();
        train(market, draft);
    } else if (cursor == 4 && (key & A))
        promote(market);
}
static void office_input(void) {
    static const int screens[] = {PRODUCTS, TREE, STAFF, GPU, DEALS, ARCADE, PRESS, BOOK, GOALS};
    if (key & (L | R)) {
        go(NETWORK, region_id() * 6);
        return;
    }
    grid(3, 3);
    home = cursor;
    if (key & SELECT) home = 1;
    if (key & (A | SELECT)) {
        from_tree = HOME;
        go(screens[home], home == 1 ? node : 0);
    }
}
static void manage_input(void) {
    int d = !!(key & RIGHT) - !!(key & LEFT);
    if (page == BONUSES) {
        if (key & (B | SELECT)) go(TREE, node);
        return;
    }
    if (page == TREE) {
        if (key & SELECT) {
            node = cursor;
            go(BONUSES, 0);
            return;
        }
        int col = clamp(cursor / 6 + d + 4 * (!!(key & R) - !!(key & L)), 0, TIERS - 1);
        cursor = col * 6 + wrap(cursor % 6 + !!(key & DOWN) - !!(key & UP), 6);
        node = cursor;
        if (key & A) study(cursor);
        if (key & B) {
            if (from_tree == PRODUCTS)
                go(PRODUCTS, market);
            else if (from_tree == MODEL)
                go(MODEL, 3);
            else
                back();
        }
        return;
    }
    if (key & B) {
        back();
        return;
    }
    if (page == STAFF) {
        vertical(6);
        if (cursor == 5) {
            if (d || (key & A)) g.policy = wrap(g.policy + (d ? d : 1), 4);
            recalc();
        } else if (key & (A | L))
            staffing(cursor, (key & L) ? -1 : 1);
    } else if (page == GPU) {
        vertical(6);
        if (cursor == 2 && (d || (key & A))) {
            g.allocation = wrap(g.allocation + (d ? d : 1), 4);
            recalc();
        } else if (key & A) {
            if (cursor < 2)
                facility(cursor);
            else if (cursor == 5) {
                if (g.job < 0)
                    message("Nothing training");
                else {
                    g.job = -1;
                    g.cash += g.jobcost / 2;
                    recalc();
                    message("Build stopped. Half refunded");
                }
            } else
                finance(cursor - 3);
        }
    } else if (page == DEALS) {
        vertical(3);
        if (key & A) sign_deal(cursor);
        if ((key & SELECT) && g.active.secs) {
            g.active.secs = 0;
            message("Contract dropped");
        }
    }
}
static void reports_input(void) {
    if (page == PRESS) {
        vertical(min(STORIES, quarter() + 1));
        if (key & B) {
            back();
            return;
        }
        if (key & A) {
            int i = min(STORIES - 1, quarter()) - cursor;
            if (i > g.story) {
                message("Resolve older stories first");
                return;
            }
            go(STORY, i == g.story ? 0 : g.choices[i]);
            issue = i;
        }
    } else if (page == STORY) {
        if (key & B)
            go(PRESS, min(STORIES - 1, quarter()) - issue);
        else if (issue == g.story) {
            vertical(2);
            if (key & A) {
                decide(cursor);
                go(PRESS, 0);
            }
        }
    } else if (page == GOALS) {
        if (key & B) {
            back();
            return;
        }
        if (key & A) {
            int b = 0;
            while (b < badge_count() && (badge_taken(b) || !badge_met(b)))
                b++;
            go(BADGES, b == badge_count() ? 0 : b);
        }
    } else if (page == BADGES) {
        vertical(badge_count());
        cursor = clamp(cursor + 6 * (!!(key & R) - !!(key & L)), 0, badge_count() - 1);
        if (key & B) {
            go(GOALS, 0);
            return;
        }
        if (key & A) claim(cursor);
    } else {
        int d = !!(key & (RIGHT | R | A)) - !!(key & (LEFT | L));
        if (d) go(BOOK + wrap(page - BOOK + d, 3), 0);
        if (key & B) {
            back();
            return;
        }
    }
}
static void paused_input(void) {
    if (page == GUIDE) {
        cursor = wrap(cursor + !!(key & (A | RIGHT | DOWN | R)) - !!(key & (UP | LEFT | L)),
                      COUNT(guide));
        if (key & B) go(PAUSE, 1);
    } else if (page == VICTORY) {
        if (key & (A | B | START)) back();
    } else {
        vertical(COUNT(opts));
        if ((key & (B | START)) || ((key & A) && !cursor)) {
            go(prev, prev_sel);
            return;
        }
        if (key & A) switch (cursor) {
            case 1:
                go(GUIDE, 0);
                break;
            case 2:
                save();
                message("Game saved");
                sfx(S_GOOD);
                break;
            case 3:
                g.sound ^= 1;
                break;
            case 4:
                g.music ^= 1;
                break;
            case 5:
                save();
                go(TITLE, 0);
                break;
            }
    }
}
void step(int buttons, int dt) {
    int last = tick;
    tick += dt;
    key = buttons & ~down;
    // A chord never activates two menu actions on a single edge.
    if ((key & B) && (key & A)) key &= ~A;
    int arrows = buttons & (UP | DOWN | LEFT | RIGHT);
    if (arrows && arrows == (down & (UP | DOWN | LEFT | RIGHT))) {
        repeat += dt;
        if (repeat >= 21) {
            key |= arrows;
            repeat = 15;
        }
    } else
        repeat = 0;
    down = buttons;
    if (key ||
        ((page == TITLE || page == HOME || page == NETWORK || page == TREE || page == RESULT) &&
         tick / 14 != last / 14))
        dirty = 1;
    if (key & (UP | DOWN | LEFT | RIGHT)) sfx(S_MOVE);
    if (notice_time > 0) {
        notice_time = max(0, notice_time - dt);
        if (!notice_time) dirty = 1;
    }
    if (page <= NAME || page == RESET) {
        if (key) setup_input();
        return;
    }
    if (page == PAUSE || page == GUIDE || page == VICTORY) {
        if (key) paused_input();
        idle = 0;
        return;
    }
    idle = buttons ? 0 : idle + dt;
    if (((key & START) && page != RENAME) || idle >= 7200) {
        pause_game();
        return;
    }
    elapsed += dt;
    while (elapsed >= 60) {
        elapsed -= 60;
        int won = g.won;
        second();
        dirty = 1;
        if (!won && g.won) {
            save();
            go(VICTORY, 0);
            return;
        }
    }
    if (page >= ARCADE && page <= RESULT) {
        arcade_input(dt);
        return;
    }
    if ((page == MODEL || page == FORECAST) && draft.level == g.product[market].level &&
        draft.level < MAX_LEVEL)
        open_design();
    if (!key) return;
    if (page == HOME)
        office_input();
    else if (page <= MODEL)
        model_input();
    else if (page <= DEALS)
        manage_input();
    else if (page <= BADGES)
        reports_input();
    else
        network_input();
}

void status(const char *label) {
    box(0, 0, 240, 160, NIGHT);
    box(0, 0, 240, 15, INK);
    box(0, 14, 240, 1, EDGE);
    box(4, 3, 3, 8, accent);
    text(11, 4, ICE, "%s", label);
    right(234, 4, GOLD, "%m", g.cash);
}
void footer(const char *txt) {
    box(0, 146, 240, 14, INK);
    box(0, 146, 240, 1, EDGE);
    center(120, 150, FAINT, "%s", txt);
}
void row(int id, int y, const char *label) {
    int sel = id == cursor;
    panel(5, y, 230, 14, sel ? DEEP : PANEL, sel ? accent : EDGE);
    if (sel) text(8, y + 3, accent, ">");
    text(17, y + 3, sel ? WHITE : FAINT, "%s", label);
}
static void detail(const char *desc) {
    para(8, 120, 224, FAINT, desc);
}
static void setup_draw(void) {
    blit(0, 0, 240, 160, horizon);
    panel(6, 6, 228, 136, NIGHT, SLATE);
    if (page == RESET) {
        center(120, 24, ROSE, "REPLACE COMPANY?");
        para(17, 47, 208, ICE,
             "Founding a new company will replace your current save. You can still go back until "
             "you finish naming it.");
        center(120, 113, GOLD, "START New     B Back");
    } else if (page == FOUNDER) {
        text(16, 15, WHITE, "PICK A FOUNDER");
        right(224, 15, lane[brand], "< Color >");
        for (int i = 0; i < 4; i++) {
            int y = 31 + i * 18;
            panel(15, y, 118, 16, i == cursor ? lane[brand] : PANEL, i == cursor ? ICE : EDGE);
            text(22, y + 4, cursor == i ? INK : FAINT, "%s", founders[i]);
        }
        sprite(145, 24, 70, 84, mascot);
        para(16, 111, 205, GOLD, perks[cursor]);
        footer("D-pad Founder / color    A Next");
    } else {
        center(120, 14, FAINT, page == RENAME ? "NAME YOUR MODEL" : "NAME YOUR COMPANY");
        center(120, 30, lane[brand], "%s%s", name, letters < 10 ? "_" : "");
        for (int i = 0; i < 40; i++) {
            int x = 15 + i % 8 * 26, y = 46 + i / 8 * 16;
            panel(x, y, 24, 14, i == cursor ? lane[brand] : PANEL, EDGE);
            char c[2] = {keyboard[min(37, i)], 0};
            center(x + 12, y + 3, i == cursor ? INK : ICE, "%s",
                   i == 38   ? "CLR"
                   : i == 39 ? "OK"
                   : i == 36 ? "_"
                             : c);
        }
        center(120, 131, GOLD,
               page == RENAME ? "START to save name"
               : letters      ? "START to found company"
                              : "Default name is EMBER AI");
        footer("A Type   B Delete   SELECT Cancel");
    }
}
static void products_draw(void) {
    status("MODEL STUDIO");
    text(8, 20, DIM, "Market      Level   Served  Sales");
    for (int i = 0; i < MARKETS; i++) {
        int y = 31 + i * 14;
        Product p = g.product[i];
        row(i, y, g.brand[i]);
        if (g.job == i)
            right(225, y + 3, GOLD, "Training  %t", (g.left + s.speed - 1) / s.speed);
        else if (!owned(markets[i].tech))
            right(226, y + 3, FAINT, "Key: %s", tree[markets[i].tech].name);
        else if (!p.level)
            right(226, y + 3, MINT, "Ready to build");
        else {
            right(103, y + 3, ICE, "v%d", p.level);
            right(161, y + 3, SKY, "%d/%d", s.active[i], s.cap[i]);
            right(226, y + 3, GOLD, "%m", s.sales[i]);
        }
    }
    int i = cursor;
    text(8, 120, ICE, "%s / %s", markets[i].name, markets[i].task);
    right(232, 120,
          trend(i) > 0   ? MINT
          : trend(i) < 0 ? ROSE
                         : FAINT,
          trend(i) > 0   ? "Hot"
          : trend(i) < 0 ? "Cool"
                         : "Stable");
    text(8, 132, FAINT, "Fit: %s + %s", arches[markets[i].arch], datasets[markets[i].corpus]);
    footer("A Open   L Name   SELECT Auto   B Back");
}
static void schedule_draw(void) {
    status("AUTO TRAINING");
    for (int i = 0; i < MARKETS; i++) {
        int y = 18 + 14 * i;
        row(i, y, g.brand[i]);
        Product p = g.product[i];
        if (!p.level)
            right(226, y + 3, FAINT, "Offline");
        else if (p.level == MAX_LEVEL)
            right(226, y + 3, GOLD, "Max level");
        else {
            p.level++;
            int on = g.auto_train & (1 << i);
            right(226, y + 3, on ? MINT : FAINT, "%m   %s", build_price(i, p), on ? "On" : "Off");
        }
    }
    row(6, 102, "Keep cash");
    right(226, 105, GOLD, "< %m >", reserves[g.reserve]);
    detail("Starts one upgrade per cycle with current parts. Skips busy cycles.");
    footer("A Toggle   < > Reserve   B Back");
}
static void forecast_draw(void) {
    int i = market;
    Product p = cursor ? draft : g.product[i];
    status(cursor ? "FORECAST  /  NEXT" : "FORECAST  /  LIVE");
    text(8, 21, ICE, "%s v%d", g.brand[i], p.level);
    right(232, 21, SKY, "Score %d", quality(i, p));
    text(8, 33, FAINT, "Plan      Clients    GPU    Sales");
    for (int j = 0; j < 4; j++) {
        int y = 45 + 14 * j, c = estimate(i, j, p);
        box(6, y, 228, 13, p.price == j ? DEEP : PANEL);
        text(10, y + 3, ICE, "%s", prices[j]);
        right(105, y + 3, SKY, "%d/%d", c, s.cap[i]);
        right(158, y + 3, FAINT, "%d", c * load(p));
        right(229, y + 3, GOLD, "%m", c * price[j]);
    }
    text(8, 107, MINT, "%s + %s", arches[p.arch], datasets[p.data]);
    detail("At current demand with enough GPU. New clients arrive over time.");
    footer("R Live / next   B Design");
}
static void model_draw(void) {
    int i = market;
    Product p = g.product[i];
    status(g.brand[i]);
    text(8, 20, ICE, "Live v%d   Goal %d   Served %d", p.level, s.demand[i], s.active[i]);
    text(8, 31, GOLD, "v%d  Score %d  GPU/client %d", draft.level, quality(i, draft), load(draft));
    const char *label[] = {"Architecture", "Data", "Price (live)",
                           p.level == MAX_LEVEL ? "Refit" : "Train", "Run ads"};
    for (int j = 0; j < 5; j++)
        row(j, 43 + j * 14, label[j]);
    right(226, 46, owned(arch_node[draft.arch]) ? SKY : ROSE, "< %s >", arches[draft.arch]);
    right(226, 60, owned(data_node[draft.data]) ? SKY : ROSE, "< %s >", datasets[draft.data]);
    right(226, 74, MINT, "< %s %m >", prices[draft.price], price[draft.price]);
    if (g.job >= 0)
        right(226, 88, ORANGE, "Bay busy");
    else
        right(226, 88, GOLD, "%m   %t", build_price(i, draft),
              (build_time(i, draft) * 100 + s.speed - 1) / s.speed);
    if (p.ads)
        right(226, 102, MINT, "%d cycles left", p.ads);
    else
        right(226, 102, GOLD, "%m", promo_cost(i));
    if (cursor <= 1) {
        int node_id = cursor ? data_node[draft.data] : arch_node[draft.arch];
        if (!owned(node_id))
            text(8, 120, ROSE, "A Find %s", tree[node_id].name);
        else
            text(8, 120, FAINT, "Best fit: %s + %s", arches[markets[i].arch],
                 datasets[markets[i].corpus]);
        text(8, 132, FAINT, "Each match adds 5 to model score.");
    } else if (cursor == 2)
        detail("Higher prices lower demand. Open adds 3 RP and 1 trust per cycle.");
    else if (cursor == 4)
        detail("Adds clients now and boosts demand for a limited time.");
    else if (p.level == MAX_LEVEL)
        detail("Max level. Refit to change data or architecture.");
    else
        detail("Training runs in the background. Ships on completion.");
    footer("< > Edit   A Use   R Forecast   B Back");
}
static void staff_draw(void) {
    static const char *const desc[] = {
        "Adds 4 base RP per cycle.", "Adds 2 score and 6% train speed.",
        "Adds a client per cycle per model.", "Adds 8% GPU capacity.",
        "Cuts risk by 5. First two each give 1 trust per cycle."};
    static const char *const policy[] = {
        "Slowly restores morale.", "More RP and speed. Costs morale.",
        "More clients. Less RP and morale.", "Restores morale and trust."};
    status("CREW");
    text(8, 21, ICE, "Seats %d/%d", s.staff, s.spaces);
    right(232, 21, GOLD, "Morale %d", g.morale);
    for (int i = 0; i < ROLES; i++) {
        int y = 32 + i * 14;
        row(i, y, roles[i]);
        text(89, y + 3, ICE, "x%d", g.crew[i]);
        right(228, y + 3, SKY, "%m +%m/c", hire_cost(i), pay(i));
    }
    row(5, 102, "Culture");
    right(228, 105, MINT, "< %s >", policies[g.policy]);
    detail(cursor == 5 ? policy[g.policy] : desc[cursor]);
    footer("A Hire    L Let go    B Back");
}
static void gpu_draw(void) {
    const char *label[] = {"Add rack",    "Expand office", "Train share",
                           "Borrow $50k", "Repay $50k",    "Stop training"};
    const char *desc[] = {"Adds GPUs. Costs $3k per cycle.",
                          "Adds 4 seats. Costs $4k per cycle.",
                          "More GPU speeds training but leaves less for paid work.",
                          "Debt costs interest each cycle.",
                          "Pay off debt to reduce expenses.",
                          "Refunds half the training fee. The current build will be lost."};
    status("COMPUTE & BANK");
    text(8, 20, s.load > s.available ? ROSE : SKY, "Use %d/%d", s.load, s.available);
    right(232, 20, FAINT, "GPU %d", s.cpu);
    for (int i = 0; i < 6; i++)
        row(i, 31 + i * 14, label[i]);
    right(226, 34, GOLD, "Lv%d  %m", g.rack, machine_cost(0));
    right(226, 48, GOLD, "Lv%d  %m", g.office, machine_cost(1));
    right(226, 62, MINT, "< %d%% >", g.allocation * 15);
    right(226, 76, SKY, "%m/%m", g.debt, credit());
    right(226, 90, ICE, "Fee %m/c", s.interest);
    right(226, 104, ROSE, "%s", g.job < 0 ? "Idle" : markets[g.job].name);
    detail(desc[cursor]);
    footer("A Use    Left/right Share    B Back");
}
static void deals_draw(void) {
    status("CONTRACTS");
    Deal d = g.active;
    if (d.secs) {
        text(8, 21, ICE, "%s   %d/%d", task[d.type], progress(d), d.goal);
        right(230, 21, GOLD, "%t", d.secs);
        bar(7, 33, 225, 6, progress(d), d.goal, MINT);
    } else
        center(120, 26, FAINT, "Sign one offer at a time");
    for (int i = 0; i < 3; i++) {
        d = g.offers[i];
        int y = 45 + i * 28;
        panel(5, y, 230, 26, cursor == i ? DEEP : PANEL, cursor == i ? accent : EDGE);
        text(12, y + 4, ICE, "%s", client[d.id]);
        right(227, y + 4, GOLD, "%m", d.prize * (100 + s.fx[BOUNTY]) / 100);
        text(12, y + 15, FAINT, "%s  %d", task[d.type], d.goal);
        right(227, y + 15, SKY, "%t", d.secs);
    }
    center(120, 133, FAINT,
           g.active.secs ? "Payout %m on completion" : "Offers refresh every 3 cycles",
           g.active.prize);
    footer("A Sign    SELECT Drop    B Back");
}

static int scroll(int n) {
    return clamp(cursor - 3, 0, max(0, n - 7));
}
static void press_draw(void) {
    int n = min(STORIES, quarter() + 1);
    status("PORT EMBER PRESS");
    if (page == PRESS) {
        text(9, 21, GOLD, "%s   Quarter %d", region[region_id()], quarter() + 1);
        int start = scroll(n);
        for (int i = start; i < min(n, start + 7); i++) {
            int j = n - 1 - i, y = 34 + 14 * (i - start);
            row(i, y, news[j].title);
            right(226, y + 3, j == g.story ? GOLD : FAINT, "%s",
                  j == g.story  ? "NEW"
                  : j < g.story ? "Read"
                                : "Wait");
        }
        footer("A Read & decide    B Back");
    } else {
        const Dispatch *e = news + issue;
        text(8, 22, GOLD, "%s", e->title);
        para(8, 38, 226, ICE, e->body);
        for (int i = 0; i < 2; i++) {
            int y = 92 + i * 17, t = e->perk[i];
            row(i, y, e->opt[i]);
            right(226, y + 3, MINT, "+%d %s", 2 * bonus[t], effects[t]);
        }
        center(120, 132, FAINT, issue < g.story ? "Choice recorded" : "This bonus is permanent");
        footer(issue < g.story ? "B Back" : "A Decide    B Later");
    }
}
static void book_draw(void) {
    if (page == BOOK) {
        status("LEDGER   1/3");
        const char *name[] = {"Sales", "Payroll", "GPU power", "Office", "Interest", "Net / cycle"};
        int val[] = {s.gross, -s.payroll, -s.power, -s.rent, -s.interest, s.net};
        for (int i = 0; i < 6; i++) {
            int y = 21 + i * 14;
            box(5, y - 3, 230, 13, i == 5 ? DEEP : PANEL);
            text(10, y, ICE, "%s", name[i]);
            right(229, y, val[i] < 0 ? CORAL : MINT, "%m", val[i]);
        }
        text(8, 108, SKY, "Trust %d   Risk %d%%   Fame %d", g.trust, s.danger, g.fame);
        text(8, 121, LILAC, "RP %d/c    Ranks %d/270", s.ideas, s.stars);
        text(8, 133, FAINT, "Paid %m   Earned %m", g.paid, g.earned);
    } else if (page == CHART) {
        status("HISTORY   2/3");
        text(9, 22, SKY, "Sales");
        text(75, 22, MINT, "Net");
        text(120, 22, ROSE, "Loss");
        int top = 1;
        for (int i = 0; i < HIST; i++)
            top = max(top, max(g.shares[i], -g.profits_log[i]));
        right(230, 22, GOLD, "%m", top);
        panel(6, 34, 228, 85, PANEL, EDGE);
        for (int j = 0; j < 4; j++)
            box(10, 39 + j * 18, 220, 1, EDGE);
        for (int i = 0; i < HIST; i++) {
            int x = 12 + (HIST - i - 1) * 9, h = g.shares[i] * 52 / top,
                p = g.profits_log[i] * 52 / top;
            box(x, 93 - h, 4, h, SKY);
            if (p >= 0)
                box(x + 4, 93 - p, 3, p, MINT);
            else
                box(x + 4, 94, 3, min(20, -p), ROSE);
        }
        center(120, 128, ICE, "Last 24 cycles    Peak %m", top);
    } else {
        status("LEAGUE   3/3");
        text(8, 21, GOLD, "Quarter %d   Rank #%d", quarter() + 1, s.rank);
        const char *names[] = {g.name, "Kite", "Mono", "Drift"};
        for (int i = 0; i < 4; i++) {
            int y = 35 + i * 18, val = i ? g.rivals[i - 1] : s.gross;
            text(9, y, i ? FAINT : MINT, "%s", names[i]);
            bar(78, y, 90, 7, val, max(1, s.cap[0] * 24), i ? LILAC : MINT);
            right(230, y, ICE, "%m", val);
        }
        text(8, 111, ICE, "Wins %d   Last rank %d", g.lead, g.last_win);
        detail("Finish first in sales at quarter end for cash and 10 fame.");
    }
    footer("L/R Reports    B Back");
}
static void goals_draw(void) {
    int taken = 0, ready = 0;
    for (int i = 0; i < badge_count(); i++) {
        if (badge_taken(i))
            taken++;
        else if (badge_met(i))
            ready++;
    }
    if (page == BADGES) {
        status("MILESTONES");
        int start = scroll(badge_count());
        for (int i = start; i < start + 7; i++) {
            int y = 18 + (i - start) * 14;
            row(i, y, badge_name(i));
            if (badge_taken(i))
                right(225, y + 3, FAINT, "Done");
            else if (badge_met(i))
                right(225, y + 3, MINT, "Claim!");
            else
                right(225, y + 3, FAINT, "%d", i + 1);
        }
        text(8, 120, ICE, "%s", badge_desc(cursor));
        text(8, 133, GOLD, "%m and %d RP", 15 + 3 * cursor, 6 + cursor);
        footer("A Collect   L/R Jump    B Goals");
    } else {
        status("THE $100M CLUB");
        text(8, 23, ICE, "Value %m", s.valuation);
        right(232, 23, GOLD, "%d%%", s.valuation / 1000);
        bar(7, 35, 226, 8, s.valuation, TARGET, accent);
        text(8, 50, FAINT, "100 x mean sales over 6 cycles");
        text(8, 64, g.trust >= 60 ? MINT : ROSE, "Trust %d (60+)", g.trust);
        right(232, 64, g.profits >= 3 ? MINT : ROSE, "Profits %d (3+)", g.profits);
        text(8, 79, SKY, "%s   Cycle %d   %t", region[region_id()], cycle() + 1, g.seconds);
        text(8, 92, FAINT,
             cycle() < GLOBAL ? "Global market opens in cycle 301" : "Global market open!");
        panel(6, 109, 228, 28, PANEL, accent);
        center(120, 114, ICE, "Milestones   %d/%d", taken, badge_count());
        center(120, 125, GOLD, "%d rewards ready", ready);
        footer("A Milestones    B Back");
    }
}
static void pause_draw(void) {
    if (page == VICTORY) {
        blit(0, 0, 240, 160, horizon);
        panel(9, 9, 222, 134, NIGHT, GOLD);
        center(120, 21, GOLD, "WELCOME TO THE $100M CLUB!");
        center(120, 37, ICE, "%s   /   %s", g.name, founders[g.founder]);
        center(120, 54, MINT, "Value %m in %t", s.valuation, g.won);
        center(120, 72, SKY, "%d clients     %d builds", s.clients, g.trained);
        center(120, 87, FAINT, "%d deals     %d ranks", g.deals, s.stars);
        center(120, 111, GOLD, "Port Ember lights up for you.");
        footer("A Keep playing");
    } else if (page == GUIDE) {
        status("FIELD GUIDE");
        text(9, 23, GOLD, "%s", guide[cursor][0]);
        right(231, 23, SKY, "%d/%d", cursor + 1, COUNT(guide));
        para(9, 42, 222, ICE, guide[cursor][1]);
        footer("Left/right Turn page   B Back");
    } else {
        status("PAUSED");
        text(9, 21, SKY, "%s   %s   %t", g.name, founders[g.founder], g.seconds);
        for (int i = 0; i < COUNT(opts); i++)
            row(i, 34 + 15 * i, opts[i]);
        right(225, 82, ICE, g.sound ? "On" : "Off");
        right(225, 97, ICE, g.music ? "On" : "Off");
        center(120, 132, FAINT, "Auto-save every 30 seconds");
        footer("A Select   START or B Resume");
    }
}
void draw(void) {
    if (page == TITLE)
        title();
    else if (page <= NAME || page == RESET)
        setup_draw();
    else if (page == HOME)
        office();
    else if (page == PRODUCTS)
        products_draw();
    else if (page == SCHEDULE)
        schedule_draw();
    else if (page == FORECAST)
        forecast_draw();
    else if (page == RENAME)
        setup_draw();
    else if (page == MODEL)
        model_draw();
    else if (page == TREE)
        map();
    else if (page == BONUSES)
        bonuses();
    else if (page == STAFF)
        staff_draw();
    else if (page == GPU)
        gpu_draw();
    else if (page == DEALS)
        deals_draw();
    else if (page <= RESULT)
        arcade_draw();
    else if (page <= STORY)
        press_draw();
    else if (page <= RIVALS)
        book_draw();
    else if (page <= BADGES)
        goals_draw();
    else if (page <= PERMIT)
        network_draw();
    else
        pause_draw();
    if (notice_time) {
        panel(3, 144, 234, 16, INK, GOLD);
        center(120, 148, GOLD, "%s", notice);
    }
}
