#ifndef GAME_H
#define GAME_H
#include <stdint.h>

enum Key {
    A = 1,
    B = 2,
    SELECT = 4,
    START = 8,
    RIGHT = 16,
    LEFT = 32,
    UP = 64,
    DOWN = 128,
    R = 256,
    L = 512
};
enum Host { HOME, GB, GBC, GBA, DS, DSI, N3DS, HOSTS };
enum Screen { MAP, TERM, EDITOR, LAUNCH, PROCESSES, UPGRADES, HELP, CONFIRM };
enum Sound { SILENT, TICK, ENTER, BACK, DENIED, SUCCESS };
enum Command {
    ROOT,
    HACK_CMD,
    GROW_CMD,
    WEAKEN_CMD,
    RUN_CMD,
    EDIT_CMD,
    PS_CMD,
    ANALYZE,
    SCAN,
    CONNECT,
    HOME_CMD,
    UPGRADE_CMD,
    HELP_CMD,
    CLEAR,
    COMMANDS
};
enum Op { BLANK, HACK, GROW, WEAKEN, WAIT, STOP, JUMP, LINES = 8, OPS = JUMP + LINES };
enum Guard { ALWAYS, SEC_HIGH, SEC_LOW, CASH_LOW, CASH_HIGH, GUARDS };
enum Upgrade { RAM, CPU, YIELD, PARTS };
enum { FILES = 3, SLOTS = 12, THREAD_MAX = 16, COST = 2, LOG_ROWS = 9, COLS = 38, PAGES = 6 };
enum Message { OK, NO_PATH, NEED_ROOT, FULL_RAM, TOO_MANY, INVALID, MAXED, TOO_POOR, BUSY };
enum Ink { NORMAL, FAINT, BRIGHT, PROFIT, ERROR };

typedef struct {
    const char *name;
    uint32_t capacity;
    uint8_t level, ram, floor, links;
} Device;

typedef struct {
    uint8_t op, guard, limit;
} Line;
typedef struct {
    uint32_t earned;
    uint16_t left, duration;
    uint8_t host, target, file, threads, pc, next, operation, active;
} Job;

typedef struct {
    uint32_t money, xp, funds[HOSTS], seconds, income[5];
    uint8_t rooted, connected, security[HOSTS], part[PARTS], silent;
    uint8_t frames;
    Line file[FILES][LINES];
    Job job[SLOTS], manual;
} Save;

typedef struct {
    char text[COLS + 1];
    uint8_t ink;
} Entry;

typedef struct {
    Save s;
    Entry history[LOG_ROWS];
    int count, screen, previous, key_return, sound, message, timer;
    int focus, command, arg, upgrade, help, process;
    int file, row, field, editing, line_option;
    int host, target, threads, option;
    int dirty;
} Game;

extern const Device devices[HOSTS];
extern const char *const programs[FILES], *const operations[OPS], *const guards[GUARDS];
extern const char *const commands[COMMANDS], *const parts[PARTS], *const messages[];
static inline int owns(const Save *s, int id) { return (s->rooted >> id) & 1; }
static inline int adjacent(int i, int j) { return (devices[i].links >> j) & 1; }
static inline int min_int(int a, int b) { return a < b ? a : b; }
int level(const Save *s);
unsigned next_level(const Save *s);
int route(const Save *s, int to, uint8_t path[HOSTS]);
int ram(const Save *s, int host);
int used(const Save *s, int host);
int jobs(const Save *s);
int job_slot(const Save *s, int index);
int price(const Save *s, int part);
int duration(const Save *s, int op, int target);
int effect(const Save *s, int op, int target, int threads);
int resolve(Job *j, const Save *s);
int deploy(Game *g);
void simulate(Game *g, int frames);
int choices(int field);
int field_value(Line line, int field);
void set_field(Line *line, int field, int value);
void log_line(Game *g, int ink, const char *format, ...);
void game_init(Game *g, const Save *save);
void game_step(Game *g, int keys, int frames);
uint32_t checksum(const Save *s, uint32_t generation);
#endif
