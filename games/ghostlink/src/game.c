#include "game.h"
#include <stdarg.h>

const char *const commands[COMMANDS] = {"root", "hack",    "grow",    "weaken", "run",
                                        "edit", "ps",      "analyze", "scan",   "connect",
                                        "home", "upgrade", "help",    "clear"};
const char *const messages[] = {"",
                                "No route. Root a neighbor first.",
                                "Root a remote console first.",
                                "Not enough free RAM.",
                                "All 12 process slots are full.",
                                "No runnable instruction.",
                                "Already at maximum.",
                                "Not enough money.",
                                "Manual job still running."};

static int wrap(int i, int n) { return i < 0 ? n - 1 : i >= n ? 0 : i; }

static void append(Entry *e, int *pos, const char *s) {
    while (*s && *pos < COLS)
        e->text[(*pos)++] = *s++;
}

// Small serial-style scrollback. Only decimal integers and literal strings
// are needed, keeping formatted I/O out of the cartridge runtime.
void log_line(Game *g, int ink, const char *format, ...) {
    va_list ap;
    va_start(ap, format);
    Entry *e = &g->history[g->count % LOG_ROWS];
    g->count = g->count == 2 * LOG_ROWS - 1 ? LOG_ROWS : g->count + 1;
    e->ink = ink;
    int pos = 0;
    for (const char *p = format; *p && pos < COLS; ++p) {
        if (*p != '%') {
            e->text[pos++] = *p;
            continue;
        }
        ++p;
        if (*p == 's')
            append(e, &pos, va_arg(ap, const char *));
        else if (*p == 'd') {
            unsigned n = va_arg(ap, int);
            char buf[12] = {0}, *q = buf + 11;
            do {
                *--q = '0' + n % 10;
                n /= 10;
            } while (n);
            append(e, &pos, q);
        } else
            e->text[pos++] = *p;
    }
    e->text[pos] = 0;
    va_end(ap);
}

static void error(Game *g, int msg) {
    g->sound = DENIED;
    if (g->screen == TERM)
        log_line(g, ERROR, "%s", messages[msg]);
    else {
        g->timer = 130;
        g->message = msg;
    }
}

static void scan(Game *g) {
    int host = g->s.connected;
    log_line(g, FAINT, "peer     level    RAM    access");
    for (int i = 0; i < HOSTS; ++i) {
        if (!adjacent(host, i)) continue;
        const char *padding = i == HOME ? "     " : i == GB || i == DS ? "       " : "      ";
        log_line(g, NORMAL, "%s%s%d        %dk%s%s", devices[i].name, padding, devices[i].level,
                 ram(&g->s, i), ram(&g->s, i) > 9 ? "    " : "     ",
                 owns(&g->s, i) ? "root" : "guest");
    }
}

static void analyze(Game *g) {
    Save *s = &g->s;
    int i = s->connected;
    log_line(g, NORMAL, "%s  %s  RAM %d/%dk", devices[i].name, owns(s, i) ? "root" : "guest",
             used(s, i), ram(s, i));
    if (i != HOME) {
        log_line(g, NORMAL, "balance   $%d / $%d", s->funds[i], devices[i].capacity);
        log_line(g, NORMAL, "security  %d%%  floor %d%%", s->security[i], devices[i].floor);
        if (!owns(s, i)) log_line(g, BRIGHT, "root needs level %d", devices[i].level);
    }
    if (next_level(s)) log_line(g, FAINT, "%d / %d xp to level %d", s->xp, next_level(s), level(s) + 1);
}

static void terminal(Game *g) {
    Save *s = &g->s;
    g->screen = TERM;
    g->command = !s->connected ? SCAN : owns(s, s->connected) ? HACK_CMD : ROOT;
    g->arg = (s->connected + 1) % HOSTS;
}

static void connect(Game *g, int id) {
    uint8_t path[HOSTS];
    int n = route(&g->s, id, path);
    if (!n) {
        error(g, NO_PATH);
        return;
    }
    log_line(g, BRIGHT, "%s> connect %s", devices[g->s.connected].name, devices[id].name);
    g->s.connected = id;
    g->focus = id;
    terminal(g);
    if (n > 2) log_line(g, FAINT, "via %s  (%d hops)", devices[path[1]].name, n - 1);
    analyze(g);
    g->dirty = 1;
}

void game_init(Game *g, const Save *save) {
    *g = (Game){.screen = MAP, .focus = GB, .target = GB, .threads = 1};
    if (save) {
        g->s = *save;
        g->focus = save->connected ? save->connected : GB;
    } else {
        Save *s = &g->s;
        s->rooted = 1;
        for (int i = GB; i < HOSTS; ++i) {
            s->funds[i] = devices[i].capacity;
            s->security[i] = devices[i].floor + 10;
        }
        // First file is self-sustaining. Drain trades security for speed.
        // Prep returns after restoring a depleted host.
        Line preset[FILES][LINES] = {
            {{WEAKEN, SEC_HIGH, 40},
             {GROW, CASH_LOW, 50},
             {JUMP, SEC_HIGH, 50},
             {.op = HACK},
             {.op = JUMP}},
            {{STOP, CASH_LOW, 0}, {.op = HACK}, {.op = HACK}, {.op = WEAKEN}, {.op = JUMP}},
            {{WEAKEN, SEC_HIGH, 30},
             {JUMP, SEC_HIGH, 30},
             {GROW, CASH_LOW, 95},
             {JUMP, CASH_LOW, 95},
             {JUMP, SEC_HIGH, 30},
             {.op = STOP}}};
        for (int f = 0; f < FILES; ++f)
            for (int i = 0; i < LINES; ++i)
                s->file[f][i] = preset[f][i];
    }
    terminal(g);
    g->screen = MAP;
    log_line(g, FAINT, save ? "Session restored." : "ghostlink shell / 2.0");
    log_line(g, BRIGHT, "%s> scan", devices[g->s.connected].name);
    scan(g);
}

static int next_owned(const Save *s, int id, int min, int delta) {
    do {
        id = min + wrap(id - min + delta, HOSTS - min);
    } while (!owns(s, id));
    return id;
}

static void launch(Game *g) {
    Save *s = &g->s;
    if (!(s->rooted & ~1u)) {
        error(g, NEED_ROOT);
        return;
    }
    g->key_return = g->screen;
    g->screen = LAUNCH;
    g->target = s->connected && owns(s, s->connected) ? s->connected : next_owned(s, HOME, GB, 1);
    g->host = HOME;
    for (int i = 0; i < HOSTS; ++i)
        if (owns(s, i) && used(s, i) < ram(s, i)) {
            g->host = i;
            break;
        }
    g->threads = 1;
    g->option = 0;
}

static void manual(Game *g, int op) {
    Save *s = &g->s;
    int i = s->connected;
    if (!i || !owns(s, i)) {
        error(g, NEED_ROOT);
        return;
    }
    if (s->manual.active) {
        error(g, BUSY);
        return;
    }
    int time = duration(s, op, i);
    s->manual =
        (Job){.target = i, .left = time, .duration = time, .operation = op, .active = 1, .threads = 1};
    g->dirty = 1;
}

static void execute(Game *g) {
    Save *s = &g->s;
    int id = s->connected, cmd = g->command;
    if (cmd == CONNECT) {
        connect(g, g->arg);
        return;
    }
    if (cmd == HOME_CMD) {
        connect(g, HOME);
        return;
    }
    log_line(g, BRIGHT, "%s> %s", devices[id].name, commands[cmd]);
    switch (cmd) {
    case ROOT:
        if (owns(s, id)) {
            log_line(g, NORMAL, "Already root.");
            break;
        }
        if (level(s) < devices[id].level) {
            log_line(g, ERROR, "Need level %d. Work on rooted hosts.", devices[id].level);
            g->sound = DENIED;
            break;
        }
        s->rooted |= 1u << id;
        log_line(g, PROFIT, "Root granted. %dk available.", ram(s, id));
        log_line(g, FAINT, "hack for cash, run for scripts.");
        if (s->rooted == (1u << HOSTS) - 1) log_line(g, PROFIT, "Root on all six hosts.");
        g->command = HACK_CMD;
        g->sound = SUCCESS;
        g->dirty = 1;
        break;
    case HACK_CMD:
    case GROW_CMD:
    case WEAKEN_CMD: manual(g, cmd - HACK_CMD + HACK); break;
    case ANALYZE: analyze(g); break;
    case SCAN: scan(g); break;
    case EDIT_CMD: g->screen = EDITOR; break;
    case RUN_CMD: launch(g); break;
    case PS_CMD:
        g->screen = PROCESSES;
        g->process = 0;
        break;
    case UPGRADE_CMD: g->screen = UPGRADES; break;
    case HELP_CMD:
        g->previous = TERM;
        g->screen = HELP;
        g->help = 0;
        break;
    case CLEAR: g->count = 0; break;
    }
}

static void map_keys(Game *g, int keys, int dx, int dy) {
    int i = g->focus;
    if (dy && i) i += i % 2 ? 1 : -1;
    if (dx) {
        if (!i)
            i = dx > 0 ? GB : DSI;
        else if ((i <= GBC && dx < 0) || (i >= DSI && dx > 0))
            i = HOME;
        else
            i += 2 * dx;
    }
    g->focus = i;
    if (keys & A) connect(g, i);
    if (keys & B) terminal(g);
}

static void term_keys(Game *g, int keys, int dx, int dy) {
    if (keys & B) {
        g->screen = MAP;
        g->focus = g->s.connected ? g->s.connected : GB;
        return;
    }
    g->command = wrap(g->command + dy, COMMANDS);
    if (dx) {
        if (g->command != CONNECT) g->arg = g->s.connected;
        g->command = CONNECT;
        g->arg = wrap(g->arg + dx, HOSTS);
    }
    if (keys & A) execute(g);
}

int choices(int field) { return field == 0 ? OPS : field == 1 ? GUARDS : 21; }
int field_value(Line line, int field) {
    return field == 0 ? line.op : field == 1 ? line.guard : line.limit / 5;
}
void set_field(Line *line, int field, int value) {
    if (field == 0)
        line->op = value;
    else if (field == 1)
        line->guard = value;
    else
        line->limit = value * 5;
}

static void edit_keys(Game *g, int keys, int dx, int dy) {
    Line *line = &g->s.file[g->file][g->row];
    if (g->editing) {
        g->line_option = wrap(g->line_option + (dx ? dx : -dy), choices(g->field));
        if (keys & A) {
            set_field(line, g->field, g->line_option);
            g->dirty = 1;
        }
        if (keys & (A | B)) g->editing = 0;
        return;
    }
    if (keys & B) {
        terminal(g);
        return;
    }
    if (keys & START) {
        launch(g);
        return;
    }
    if (keys & (L | R)) g->file = wrap(g->file + (keys & R ? 1 : -1), FILES);
    g->row = wrap(g->row + dy, LINES);
    g->field = wrap(g->field + dx, 3);
    if (keys & A) {
        g->editing = 1;
        g->line_option = field_value(g->s.file[g->file][g->row], g->field);
    }
}

static void launch_keys(Game *g, int keys, int dx, int dy) {
    g->option = wrap(g->option + dy, 4);
    if (dx) switch (g->option) {
        case 0: g->file = wrap(g->file + dx, FILES); break;
        case 1: g->host = next_owned(&g->s, g->host, HOME, dx); break;
        case 2: g->target = next_owned(&g->s, g->target, GB, dx); break;
        case 3: g->threads = 1 + wrap(g->threads - 1 + dx, THREAD_MAX); break;
        }
    if (keys & B) {
        g->screen = g->key_return;
        return;
    }
    if (!(keys & A)) return;
    int result = deploy(g);
    if (result != OK) {
        error(g, result);
        return;
    }
    log_line(g, BRIGHT, "%s> run %s %s -t %d", devices[g->host].name, programs[g->file],
             devices[g->target].name, g->threads);

    g->screen = PROCESSES;
    g->sound = SUCCESS;
    g->dirty = 1;
}

static void process_keys(Game *g, int keys, int dy) {
    Save *s = &g->s;
    int n = jobs(s);
    if (n) g->process = wrap(g->process + dy, n);
    if (keys & (B | SELECT)) {
        terminal(g);
        return;
    }
    if (keys & A) {
        launch(g);
        return;
    }
    if (n && (keys & R)) {
        Job *j = &s->job[job_slot(s, g->process)];
        g->file = j->file;
        g->row = j->pc;
        g->screen = EDITOR;
    } else if (n && (keys & L)) {
        Job *j = &s->job[job_slot(s, g->process)];
        j->active = 0;
        log_line(g, FAINT, "Stopped %s on %s.", programs[j->file], devices[j->host].name);
        g->dirty = 1;
        g->process = n > 1 ? min_int(g->process, n - 2) : 0;
    }
}

static void buy(Game *g, int keys, int dy) {
    Save *s = &g->s;
    if (keys & B) {
        terminal(g);
        return;
    }
    g->upgrade = wrap(g->upgrade + dy, PARTS);
    if (keys & A) {
        int cost = price(s, g->upgrade);
        if (!cost) {
            error(g, MAXED);
            return;
        }
        if ((int)s->money < cost) {
            error(g, TOO_POOR);
            return;
        }
        s->money -= cost;
        ++s->part[g->upgrade];
        log_line(g, PROFIT, "%s upgraded for $%d", parts[g->upgrade], cost);
        g->dirty = 1;
        g->sound = SUCCESS;
    }
}

static void help(Game *g, int keys, int dx, int dy) {
    if (keys & (B | START)) {
        g->screen = g->previous;
        return;
    }
    if (keys & A) dx = 1;
    if (dx || dy) g->help = wrap(g->help + (dx ? dx : dy), PAGES);
    if (keys & L) {
        g->s.silent ^= 1;
        g->dirty = 1;
    }
    if ((keys & SELECT) && g->help == PAGES - 1) g->screen = CONFIRM;
}

void game_step(Game *g, int keys, int frames) {
    g->sound = SILENT;
    if (keys || g->timer <= frames)
        g->timer = 0;
    else
        g->timer -= frames;
    if (keys) g->sound = keys & B ? BACK : keys & (START | A) ? ENTER : TICK;
    if (g->screen != HELP && g->screen != CONFIRM) simulate(g, frames);
    int dx = !!(keys & RIGHT) - !!(keys & LEFT);
    int dy = !!(keys & DOWN) - !!(keys & UP);
    if (g->screen == PROCESSES && g->process >= jobs(&g->s)) g->process = 0;
    if (!keys) return;
    if (g->screen == CONFIRM) {
        if (keys & B) g->screen = HELP;
        if (keys & A) {
            game_init(g, 0);
            g->dirty = 1;
        }
        return;
    }
    if (g->screen == HELP) {
        help(g, keys, dx, dy);
        return;
    }
    if (keys & START && g->screen != EDITOR) {
        g->previous = g->screen;
        g->help = 0;
        g->screen = HELP;
        g->dirty = 1;
        return;
    }
    if (g->screen == TERM || g->screen == MAP) {
        if (keys & L) {
            g->screen = UPGRADES;
            return;
        }
        if (keys & R) {
            g->screen = EDITOR;
            return;
        }
        if (keys & SELECT) {
            g->screen = PROCESSES;
            g->process = 0;
            return;
        }
    }
    switch (g->screen) {
    case MAP: map_keys(g, keys, dx, dy); break;
    case TERM: term_keys(g, keys, dx, dy); break;
    case EDITOR: edit_keys(g, keys, dx, dy); break;
    case LAUNCH: launch_keys(g, keys, dx, dy); break;
    case PROCESSES: process_keys(g, keys, dy); break;
    case UPGRADES: buy(g, keys, dy); break;
    }
}

uint32_t checksum(const Save *s, uint32_t generation) {
    const uint8_t *raw = (const uint8_t *)s;
    uint32_t sum = 0x474c0200u ^ generation;
    for (unsigned i = 0; i < sizeof(*s); ++i)
        sum = sum * 33 + raw[i];
    return sum;
}
