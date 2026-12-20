#include "draw.h"

static unsigned tick;
static const uint8_t host_x[HOSTS] = {20, 76, 76, 141, 141, 206, 206};
static const uint8_t host_y[HOSTS] = {51, 31, 74, 31, 74, 31, 74};
static const char *const labels[HOSTS] = {"home", "GB", "GBC", "GBA", "DS", "DSi", "3DS"};

static void cable(int x, int y, int w, int h, int lit) {
    box(x, y, w, h, lit ? TRACK : RULE);
    if (lit) {
        int length = w + h - 1;
        int travel = tick / 3 % length;
        box(x + (w == 1 ? 0 : travel), y + (h == 1 ? 0 : travel), 1, 1, GREEN);
    }
}

static void diagram(const Game *g) {
    const Save *s = &g->s;
    uint8_t path[HOSTS];
    int n = route(s, g->focus, path);
    int first = n > 1 ? path[n - 2] : HOME;
    // Home forks into two branches. All other edges share a row or column.
    cable(32, 51, 14, 1, g->focus && n);
    for (int i = GB; i <= GBC; ++i) {
        int lit = owns(s, i) || first == i;
        int y = host_y[i];
        cable(46, i == GB ? y : 51, 1, i == GB ? 21 : 24, lit);
        cable(46, y, 17, 1, lit);
    }
    for (int i = GB; i < HOSTS; ++i) {
        for (int j = i + 1; j < HOSTS; ++j) {
            if (!adjacent(i, j)) continue;
            int lit = owns(s, i) && owns(s, j);
            for (int k = 1; k < n; ++k)
                if ((path[k] == i && path[k - 1] == j) || (path[k] == j && path[k - 1] == i)) lit = 1;
            if (host_y[i] == host_y[j]) {
                int x = host_x[i] + (i <= GBC ? 13 : 20);
                cable(x, host_y[i], host_x[j] - x - 19, 1, lit);
            } else
                cable(host_x[i], 56, 1, 6, lit);
        }
    }
    box(9, 43, 22, 15, DIM);
    box(10, 44, 20, 13, BLACK);
    text(14, 47, GREEN, ">_");
    box(14, 59, 12, 1, DIM);

    for (int i = HOME; i < HOSTS; ++i) {
        int x = host_x[i], y = host_y[i], selected = i == g->focus;
        if (i) machine(x, y, i);
        int label_y = y + (i ? 15 : 12);
        int w = width(labels[i]);
        if (selected) {
            box(x - w / 2 - 4, label_y - 2, w + 8, 11, GREEN);
            if (i) text(x - w / 2 - 13, label_y, GREEN, ">");
        }
        center(x, label_y, selected ? BLACK : owns(s, i) ? GREEN : TEXT, labels[i]);
        if (i == s->connected) box(x + w / 2 + 7, label_y + 2, 3, 3, GREEN);
    }
}

static void map(const Game *g) {
    const Save *s = &g->s;
    int i = g->focus;
    uint8_t path[HOSTS];
    int n = route(s, i, path);
    header("ghostlink", s);
    diagram(g);
    box(6, 103, 228, 1, RULE);
    int x = text(6, 110, GREEN, devices[s->connected].name);
    x = text(x, 110, GREEN, "> ");
    x = text(x, 110, PAPER, "connect ");
    cursor(text(x, 110, PAPER, devices[i].name) + 1, 110);
    right(234, 110,
          owns(s, i) ? GREEN
          : n        ? DIM
                     : AMBER,
          owns(s, i) ? "root"
          : n        ? "guest"
                     : "no route");
    if (i == HOME) {
        x = fraction(6, 128, TEXT, used(s, HOME), ram(s, HOME));
        text(x, 128, DIM, "k RAM   local terminal");
    } else {
        int c = level(s) < devices[i].level ? AMBER : TEXT;
        number(text(6, 128, DIM, "lv "), 128, c, devices[i].level);
        x = number(48, 128, TEXT, ram(s, i));
        text(x, 128, DIM, "k RAM");
        percent(text(108, 128, DIM, "sec "), 128, TEXT, s->security[i]);
        right_cash(234, 128, TEXT, s->funds[i]);
    }
    footer("A connect   B shell   Start help");
}

static void host_stats(const Save *s, int id, int y) {
    int x = 6;
    if (id) {
        x = money(x, y, TEXT, s->funds[id]);
        money(text(x, y, DIM, "/"), y, DIM, devices[id].capacity);
        percent(text(101, y, DIM, "sec "), y, s->security[id] >= 70 ? AMBER : TEXT, s->security[id]);
    } else {
        x = text(x, y, DIM, "xp ");
        if (next_level(s))
            fraction(x, y, TEXT, s->xp, next_level(s));
        else
            number(x, y, TEXT, s->xp);
    }
    x = fraction(180, y, TEXT, used(s, id), ram(s, id));
    text(x, y, DIM, "k");
}

static void shell(const Game *g) {
    static const int ink[] = {TEXT, DIM, GREEN, AMBER, RED};
    static const char *const hint[] = {"claim host RAM & open routes",
                                       "take cash from this host",
                                       "refill the host balance",
                                       "lower security",
                                       "launch a script",
                                       "open script files",
                                       "show running processes",
                                       "list host stats and xp",
                                       "show adjacent hosts",
                                       "left/right picks a host",
                                       "return to local shell",
                                       "buy hardware",
                                       "commands & controls",
                                       "clear output"};
    const Save *s = &g->s;
    int i = s->connected;
    header("shell", s);
    int rows = min_int(LOG_ROWS, g->count);
    for (int j = 0; j < rows; ++j) {
        const Entry *e = &g->history[(g->count - rows + j) % LOG_ROWS];
        text(6, 19 + j * 9, ink[e->ink], e->text);
    }
    box(6, 102, 228, 1, RULE);
    if (s->manual.active) {
        const Job *m = &s->manual;
        int x = text(6, 106, TEXT, operations[m->operation]);
        text(x + 6, 106, DIM, devices[m->target].name);
        progress(84, 109, 106, m->duration - m->left, m->duration);
        time_left(202, 106, m->left);
    } else
        host_stats(s, i, 106);

    int x = text(6, 119, GREEN, devices[i].name);
    x = text(x, 119, GREEN, "> ");
    x = text(x, 119, PAPER, commands[g->command]);
    if (g->command == CONNECT) x = text(x + 6, 119, TEXT, devices[g->arg].name);
    cursor(x + 1, 119);
    if (i && owns(s, i) && g->command >= HACK_CMD && g->command <= WEAKEN_CMD) {
        int op = g->command - HACK_CMD + HACK;
        int amount = effect(s, op, i, 1);
        time_left(203, 119, duration(s, op, i));
        if (!amount) {
            const char *reason = op == GROW     ? "balance full"
                                 : op == WEAKEN ? "security at minimum"
                                 : s->funds[i]  ? "no yield, try weaken"
                                                : "empty, try grow";
            text(6, 132, AMBER, reason);
        } else if (op == WEAKEN) {
            percent(text(6, 132, DIM, "security -"), 132, TEXT, amount);
        } else {
            x = text(6, 132, DIM, op == HACK ? "wallet +" : "reserve +");
            x = money(x, 132, AMBER, amount);
            percent(text(x + 12, 132, DIM, "sec +"), 132, DIM,
                    min_int(op == HACK ? 7 : 4, 100 - s->security[i]));
        }
    } else if (g->command == ROOT && !owns(s, i) && level(s) < devices[i].level) {
        number(text(6, 132, AMBER, "need level "), 132, AMBER, devices[i].level);
        fraction(text(106, 132, DIM, "xp "), 132, TEXT, s->xp, next_level(s));
    } else
        text(6, 132, DIM, hint[g->command]);
    footer("Up/Dn cmd  A enter  B net  R edit");
}

static void editor(const Game *g) {
    header("editor", &g->s);
    for (int f = 0; f < FILES; ++f) {
        int x = 7 + f * 76;
        int c = f == g->file ? GREEN : DIM;
        x = text(x, 21, c, programs[f]);
        text(x, 21, c, ".gl");
    }
    text(25, 35, DIM, "action");
    text(98, 35, DIM, "condition");
    text(186, 35, DIM, "limit");
    const int cols[] = {25, 98, 186};
    for (int j = 0; j < LINES; ++j) {
        int y = 47 + j * 11;
        Line line = g->s.file[g->file][j];
        int sel = j == g->row;
        if (sel) {
            box(6, y - 2, 228, 11, TINT);
            if (g->editing) set_field(&line, g->field, g->line_option);
            int w = g->field == 2 ? 38 : 58;
            box(cols[g->field] - 3, y - 2, w, 11, g->editing ? AMBER : GREEN);
        }
        int c = line.op ? TEXT : MUTED;
        number(9, y, sel ? GREEN : DIM, j + 1);
        text(cols[0], y, sel && g->field == 0 ? BLACK : c, operations[line.op]);
        if (line.op || sel) {
            text(cols[1], y,
                 sel && g->field == 1 ? BLACK
                 : line.guard         ? BLUE
                                      : DIM,
                 guards[line.guard]);
            if (line.guard || (sel && g->field == 2))
                percent(cols[2], y, sel && g->field == 2 ? BLACK : TEXT, line.limit);
        }
    }
    if (g->editing)
        footer("D-pad change   A set   B cancel");
    else
        footer("L/R file  A edit  B shell  Start run");
}

static void launch(const Game *g) {
    const Save *s = &g->s;
    const char *const items[] = {"file", "run on", "target", "threads"};
    header("run", s);
    int x = text(6, 23, GREEN, devices[g->host].name);
    x = text(x, 23, GREEN, "> run ");
    x = text(x, 23, TEXT, programs[g->file]);
    x = text(x + 6, 23, TEXT, devices[g->target].name);
    number(text(x, 23, DIM, " -t "), 23, TEXT, g->threads);
    for (int j = 0; j < 4; ++j) {
        int y = 43 + j * 15, sel = g->option == j;
        if (sel) box(6, y - 3, 228, 13, TINT);
        text(13, y, sel ? GREEN : DIM, items[j]);
        if (sel) {
            text(125, y, GREEN, "<");
            text(218, y, GREEN, ">");
        }
        if (j == 0) text(146, y, PAPER, programs[g->file]);
        if (j == 1) text(146, y, PAPER, devices[g->host].name);
        if (j == 2) text(146, y, PAPER, devices[g->target].name);
        if (j == 3) number(146, y, PAPER, g->threads);
    }
    int total = ram(s, g->host), busy = used(s, g->host), need = COST * g->threads;
    x = number(text(7, 110, DIM, "RAM "), 110, TEXT, busy);
    x = number(text(x, 110, DIM, " + "), 110, busy + need > total ? RED : GREEN, need);
    x = number(text(x, 110, DIM, " / "), 110, TEXT, total);
    text(x, 110, DIM, "k");
    box(7, 125, 226, 4, RULE);
    box(7, 125, 226 * busy / total, 4, DIM);
    box(7 + 226 * busy / total, 125, 226 * min_int(need, total - busy) / total, 4,
        busy + need > total ? RED : GREEN);
    footer("Left/Right change   A run   B back");
}

static void processes(const Game *g) {
    const Save *s = &g->s;
    header("processes", s);
    int n = jobs(s);
    if (!n) {
        text(6, 31, TEXT, "No scripts running.");
        text(6, 50, DIM, "Root a console, then run farm.");
        footer("A run   B shell");
        return;
    }
    int top = g->process >= 5 ? g->process - 4 : 0;
    text(6, 22, DIM, "pid  host    file    target    RAM");
    for (int k = top; k < n && k < top + 5; ++k) {
        int y = 35 + 13 * (k - top), slot = job_slot(s, k);
        const Job *j = &s->job[slot];
        int sel = k == g->process, c = sel ? GREEN : TEXT;
        if (sel) box(6, y - 2, 228, 12, TINT);
        number(7, y, c, slot + 1);
        text(36, y, c, devices[j->host].name);
        text(84, y, c, programs[j->file]);
        text(132, y, c, devices[j->target].name);
        text(number(192, y, c, j->threads * COST), y, c, "k");
    }
    const Job *j = &s->job[job_slot(s, g->process)];
    box(6, 99, 228, 1, RULE);
    int x = number(text(6, 105, DIM, "line "), 105, TEXT, j->pc + 1);
    text(x + 9, 105, TEXT, operations[j->operation]);
    right_cash(233, 105, AMBER, j->earned);
    progress(6, 117, 228, j->duration - j->left, j->duration);
    unsigned income = 0;
    for (int i = 0; i < 5; ++i)
        income += s->income[i];
    x = money(text(6, 129, DIM, "total +"), 129, GREEN, income / 5);
    text(x, 129, DIM, "/s");
    fraction(176, 129, DIM, n, SLOTS);
    footer("A run   L stop   R edit   B shell");
}

static void upgrades(const Game *g) {
    const Save *s = &g->s;
    header("upgrade", s);
    text(6, 24, DIM, "hardware       rank        price");
    for (int j = 0; j < PARTS; ++j) {
        int y = 40 + j * 19, c = g->upgrade == j ? GREEN : TEXT;
        if (g->upgrade == j) box(6, y - 4, 228, 15, TINT);
        text(10, y, c, parts[j]);
        number(105, y, c, s->part[j]);
        int cost = price(s, j);
        if (cost)
            right_cash(230, y, cost <= (int)s->money ? AMBER : DIM, cost);
        else
            right(230, y, DIM, "max");
    }
    box(6, 96, 228, 1, RULE);
    int x;
    if (g->upgrade == RAM) {
        x = number(text(6, 106, TEXT, "Local capacity "), 106, GREEN, ram(s, HOME));
        text(x, 106, TEXT, "k");
        text(6, 120, DIM, "Double RAM on home.");
    } else if (g->upgrade == CPU) {
        percent(text(6, 106, TEXT, "Speed "), 106, GREEN, 96 + 4 * level(s) + 22 * s->part[CPU]);
        text(6, 120, DIM, "+22 points for all hosts.");
    } else {
        percent(text(6, 106, TEXT, "Base cut "), 106, GREEN, 15 + 3 * s->part[YIELD]);
        text(6, 120, DIM, "+3 points per thread.");
    }
    footer("Up/Dn choose   A buy   B shell");
}

static void help(const Game *g) {
    static const char *const pages[PAGES][9] = {
        {"First connection", "Choose gb or gbc on the map.", "A connects. Press A again for root.",
         "Press A once more to hack.", "", "In the shell, up/down picks a command.",
         "B returns to the network.", "Root hosts to open routes through",
         "them. Level up by doing work."},
        {"Shell", "scan      list neighboring hosts", "analyze   check cash, security, xp",
         "connect   left/right sets a target", "root      claim a host at your level", "",
         "A manual command can run alongside", "your scripts. Switch hosts freely.",
         "The green dot marks your connection."},
        {"Cash and security", "hack      take a cut of the balance",
         "grow      restore the host balance", "weaken    reduce security", "",
         "Higher security cuts your take.", "At 100%, hacks pay nothing.",
         "Growth works even on an empty host.", "Try running farm for a steady yield."},
        {"Programs", "R opens the editor. L/R switch files.", "Move to a field, A to edit, A to set.",
         "Start opens the run command.", "", "Lines run in order, then loop.",
         "False conditions skip a line.", "Cash is a percent of host capacity.",
         "Edits go live at the next action."},
        {"Processes", "Select lists all jobs. A adds one.", "Pick a file, host, target and threads.",
         "Each thread takes 2k of host RAM.", "More threads do more work at once.", "",
         "L stops a job. R edits its file.", "L in the shell opens upgrades.",
         "The process list shows total pay/s."},
        {"Session", "Saves are automatic. Start saves and", "pauses from the map or shell.",
         "Time stops on this page and on exit.", "", "L toggles key sounds.",
         "Select starts the reset prompt.", "", ""}};
    header("help", &g->s);
    text(6, 22, GREEN, pages[g->help][0]);
    fraction(207, 22, DIM, g->help + 1, PAGES);
    for (int j = 1; j <= 8; ++j)
        text(6, 28 + j * 12, TEXT, pages[g->help][j]);
    if (g->help == PAGES - 1) text(6, 128, AMBER, g->s.silent ? "Sound off" : "Sound on");
    footer("Left/Right page   B resume");
}

uint8_t *render(const Game *g, unsigned ticks) {
    begin_frame(ticks);
    tick = ticks;
    switch (g->screen) {
    case MAP: map(g); break;
    case TERM: shell(g); break;
    case EDITOR: editor(g); break;
    case LAUNCH: launch(g); break;
    case PROCESSES: processes(g); break;
    case UPGRADES: upgrades(g); break;
    case HELP: help(g); break;
    case CONFIRM:
        header("reset", &g->s);
        text(6, 57, RED, "Erase this network save?");
        text(6, 76, DIM, "All files and money will be lost.");
        footer("B cancel   A erase");
        break;
    }
    if (g->timer) {
        box(0, 145, 240, 15, BLACK);
        center(120, 149, AMBER, messages[g->message]);
    }
    return fb;
}
