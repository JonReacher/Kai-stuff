#include "game.h"
#include <assert.h>
#include <stdio.h>
#include <string.h>

static void press(Game *g, int button) { game_step(g, button, 0); }

static void command(Game *g, int cmd) {
    assert(g->screen == TERM);
    g->command = cmd;
    press(g, A);
}

static Game connected(void) {
    Game g;
    game_init(&g, NULL);
    assert(g.screen == MAP && g.focus == GB);
    press(&g, A);
    assert(g.screen == TERM && g.command == ROOT);
    press(&g, A);
    assert(owns(&g.s, GB) && g.command == HACK_CMD);
    return g;
}

static void network(void) {
    Game g;
    game_init(&g, NULL);
    Save *s = &g.s;
    uint8_t path[HOSTS];
    assert(HOSTS == 7 && route(s, HOME, path) == 1);
    for (int i = GB; i < HOSTS; ++i) {
        assert(route(s, i, path) == (i <= GBC ? 2 : 0));
        for (int j = 0; j < HOSTS; ++j)
            assert(adjacent(i, j) == adjacent(j, i));
    }
    press(&g, RIGHT);
    press(&g, A);
    assert(g.focus == GBA && g.screen == MAP && g.message == NO_PATH);
    press(&g, LEFT);
    press(&g, A);
    press(&g, A);
    assert(route(s, GBA, path) == 3 && path[1] == GB && !route(s, DS, path));
    g.arg = GBA;
    command(&g, CONNECT);
    press(&g, A);
    assert(s->connected == GBA && g.sound == DENIED && !owns(s, GBA));
    command(&g, HOME_CMD);
    press(&g, RIGHT);
    press(&g, RIGHT);
    press(&g, A);
    press(&g, A);
    assert(owns(s, GBC) && route(s, DS, path) == 3);
    s->xp = 144;
    g.arg = DS;
    command(&g, CONNECT);
    press(&g, A);
    assert(route(s, N3DS, path) == 4 && path[1] == DS && path[2] == GBC);
    assert(!route(s, DSI, path));
    s->xp = 5200;
    for (int i = GBA; i < HOSTS; ++i) {
        g.arg = i;
        command(&g, CONNECT);
        press(&g, A);
        assert(owns(s, i));
    }
    assert(s->rooted == 127 && jobs(s) == 0 && g.screen == TERM);
}

static void manual(void) {
    Game g = connected();
    Save *s = &g.s;
    press(&g, A);
    int ticks = s->manual.left;
    assert(ticks > 0);
    press(&g, A);
    assert(g.sound == DENIED);
    command(&g, HOME_CMD);
    simulate(&g, ticks - 1);
    assert(!s->money && s->manual.active);
    simulate(&g, 1);
    assert(!s->manual.active && s->money == 51 && s->funds[GB] == 349 && s->security[GB] == 22 &&
           s->xp == 6);
    g.arg = GB;
    command(&g, CONNECT);
    s->funds[GB] = 0;
    s->security[GB] = 100;
    command(&g, GROW_CMD);
    simulate(&g, 300);
    assert(s->funds[GB] == 100 && s->security[GB] == 100);
    command(&g, HACK_CMD);
    simulate(&g, 300);
    assert(s->money == 51 && s->xp == 12);
    for (int i = 0; i < 6; ++i) {
        command(&g, WEAKEN_CMD);
        simulate(&g, 300);
    }
    assert(s->security[GB] == devices[GB].floor && level(s) == 2);
    for (int i = 0; i < 10; ++i)
        command(&g, SCAN);
    assert(g.count >= LOG_ROWS && g.count < LOG_ROWS * 2);
    command(&g, CLEAR);
    assert(!g.count);
}

static void test_programs(void) {
    Game g = connected();
    Save *s = &g.s;
    Line *file = s->file[0];
    memset(file, 0, sizeof(s->file[0]));
    assert(deploy(&g) == INVALID);
    file[0].op = JUMP + 7;
    file[7].op = JUMP;
    assert(deploy(&g) == INVALID);
    file[7] = (Line){WAIT, CASH_HIGH, 100};
    assert(deploy(&g) == OK && s->job[0].pc == 7);
    simulate(&g, 60);
    assert(s->job[0].pc == 7 && s->job[0].left == 60);
    // Edits affect the next instruction, never the work already in flight.
    file[0] = (Line){HACK, SEC_LOW, 15};
    file[1].op = STOP;
    simulate(&g, 60);
    assert(s->job[0].operation == HACK && s->money == 0);
    simulate(&g, 120);
    assert(!jobs(s) && s->money == 51 && !used(s, HOME));
    g.file = 1;
    assert(deploy(&g) == OK);
    simulate(&g, 6000);
    assert(!jobs(s) && !s->funds[GB] && s->money == 400);
    g.file = 2;
    assert(deploy(&g) == OK);
    simulate(&g, 3000);
    assert(!jobs(s) && s->funds[GB] == 400 && s->security[GB] < 30);
}

static void concurrency(void) {
    Game g = connected();
    Save *s = &g.s;
    g.host = GBC;
    assert(deploy(&g) == NEED_ROOT);
    g.host = GB;
    assert(deploy(&g) == OK && deploy(&g) == FULL_RAM);
    g.host = HOME;
    assert(deploy(&g) == OK);
    s->funds[GB] = 60;
    simulate(&g, s->job[0].left);
    assert(s->money == 60 && s->job[0].earned == 51 && s->job[1].earned == 9);
    assert(s->funds[GB] == 0 && used(s, GB) == 2);
    Game copy = g;
    simulate(&g, 9000);
    for (int i = 0; i < 9000; ++i)
        simulate(&copy, 1);
    assert(!memcmp(s, &copy.s, sizeof(*s)) && s->money > 600);
    press(&g, SELECT);
    press(&g, L);
    assert(used(s, GB) == 0 && job_slot(s, 0) == 1 && job_slot(s, 1) == -1);
    press(&g, B);
    press(&g, L);
    unsigned cost = price(s, RAM), money = s->money;
    press(&g, A);
    assert(ram(s, HOME) == 16 && s->money == money - cost);
    s->part[RAM] = 4;
    press(&g, A);
    assert(g.message == MAXED);
    while (jobs(s) < SLOTS)
        assert(deploy(&g) == OK);
    assert(deploy(&g) == TOO_MANY && job_slot(s, SLOTS - 1) == SLOTS - 1);
}

static void controls(void) {
    Game g = connected();
    press(&g, R);
    press(&g, RIGHT);
    press(&g, RIGHT);
    press(&g, A);
    press(&g, DOWN);
    press(&g, B);
    assert(g.s.file[0][0].limit == 40 && g.screen == EDITOR);
    press(&g, A);
    press(&g, UP);
    press(&g, A);
    press(&g, START);
    assert(g.screen == LAUNCH && g.target == GB && g.host == HOME);
    press(&g, UP);
    press(&g, LEFT);
    press(&g, A);
    assert(g.message == FULL_RAM && g.threads == THREAD_MAX);
    press(&g, RIGHT);
    press(&g, A);
    assert(g.screen == PROCESSES && jobs(&g.s) == 1);
    press(&g, START);
    Save before = g.s;
    game_step(&g, 0, 1000);
    assert(g.screen == HELP && !memcmp(&before, &g.s, sizeof(before)));
    press(&g, LEFT);
    press(&g, SELECT);
    assert(g.screen == CONFIRM);
    press(&g, B);
    assert(g.screen == HELP);
    game_init(&g, &before);
    assert(g.screen == MAP && g.s.file[0][0].limit == 45 && g.s.job[0].active);
    assert(checksum(&g.s, 1) == checksum(&before, 1));
    simulate(&g, 600);
    assert(g.s.money > 0 && checksum(&g.s, 1) != checksum(&before, 1));
}

static void long_run(void) {
    for (int target = GB; target < HOSTS; ++target) {
        Game g = connected();
        Save *s = &g.s;
        s->rooted = 127;
        s->part[RAM] = 4;
        g.target = target;
        g.threads = THREAD_MAX;
        assert(deploy(&g) == OK);
        simulate(&g, 30000);
        assert(s->money > devices[target].capacity * 10 && jobs(s) == 1);
        assert(s->security[target] <= 100 && s->security[target] >= devices[target].floor);
        assert(s->funds[target] <= devices[target].capacity);
    }
}

int main(void) {
    network();
    manual();
    test_programs();
    concurrency();
    controls();
    long_run();
    puts("Passed routes, shell, programs, shared hosts, controls, persistence and long runs.");
    return 0;
}
