#include <assert.h>
#include <stdio.h>
#include <string.h>
#include "game.h"

static void tap(Game *g, int key) { game_step(g, key, 5); }

static void solve(Game *g) {
    Board *b = &g->s.board;
    int count = b->w*b->h;
    assert(g->screen == PUZZLE && b->lit < count && count <= MAX_TILES);
    for (int i = 0; i < count && g->screen == PUZZLE; ++i) {
        if (b->wire[i] == b->solution[i]) continue;
        assert(!b->fixed[i]);
        while (b->cursor/b->w != i/b->w) tap(g, b->cursor/b->w > i/b->w ? UP : DOWN);
        while (b->cursor != i) tap(g, b->cursor > i ? LEFT : RIGHT);
        for (int j = 0; j < 2 && b->wire[i] != b->solution[i] && g->screen == PUZZLE; ++j)
            tap(g, turn(b->wire[i],1) == b->solution[i] ? B : A);
    }
    assert(g->screen == RESULT && b->lit == count && g->gold && !g->s.in_puzzle);
    assert(b->moves <= b->par);
}

static void puzzles(void) {
    Game g;
    game_init(&g, NULL);
    for (int i = 0; i < 2400; ++i) {
        g.s.target = i%COUNT;
        generate(&g.s);
        g.screen = PUZZLE;
        solve(&g);
    }
}

static void programs(void) {
    Process p = {.op={HOT,VENT,LOW,FILL,PULL,SKIP}, .data=6};
    for(int i=0; i<200; ++i) {
        run_step(&p,PULL);
        assert(p.data <= 6 && p.heat <= 4 && !p.delay && p.message != EMPTY);
        if(p.message == PAID) assert(p.earned == 2);
    }
    p=(Process){.op={RUSH,RUSH,PATCH,FILL,PULL,VENT},.data=6};
    run_step(&p,RUSH);
    assert(p.heat == 5 && p.data == 4 && p.earned == 4);
    run_step(&p,RUSH);
    assert(p.delay == 3);
    for(int i=0;i<3;++i) run_step(&p,RUSH);
    assert(!p.delay && !p.heat && p.pc == 2 && p.earned == 0);
    run_step(&p,FILL);
    assert(p.data == 6);
    p=(Process){.op={HOT,VENT,HOT,VENT,HOT,VENT}};
    run_step(&p,VENT);
    assert(!p.earned && p.pc == 0);
}

static void lab(void) {
    Save s = {0};
    for (int i=0;i<COUNT;++i) {
        s.target=i;
        int ok=0;
        // Search all fixed six-step loops with the five basic commands and
        // blank lines. Each bounty must have at least one reachable solution.
        for (int j=0; j<46656 && !ok; ++j) {
            int v=j;
            for (int k=0; k<STEPS; ++k,v/=6)
                s.proc[i].op[k] = v%6 == 5 ? SKIP : v%6;
            Trial t=benchmark(&s);
            ok=!t.error && t.total>=t.goal;
        }
        assert(ok);
    }
}

static void campaign(void) {
    Game g;
    game_init(&g, NULL);
    tap(&g,START); tap(&g,A);
    assert(g.screen == NET);
    tap(&g,RIGHT); tap(&g,A);
    assert(g.screen == RIG && g.notice == NO_SIGNAL);
    tap(&g,A);
    assert(g.notice == NEED_LINKS);
    tap(&g,B); tap(&g,LEFT);
    for (int i = 0; i < COUNT; ++i) {
        assert(g.s.target == i);
        tap(&g,A);
        solve(&g);
        assert(g.reward == bounty(i)*3/2 && starred(&g.s,i));
        tap(&g,A);
        if (!i) {
            tap(&g,A);
            tap(&g,DOWN); tap(&g,DOWN); tap(&g,LEFT);
            tap(&g,DOWN); tap(&g,LEFT);
            tap(&g,DOWN);
            for (int k=0;k<3;++k) tap(&g,RIGHT);
            tap(&g,R);
            assert(g.screen==LAB);
            unsigned before=g.s.cash;
            game_step(&g,A,0);
            assert(g.s.cash==before+100 && g.s.contracts==1);
            game_step(&g,A,0);
            assert(g.s.cash==before+100 && g.screen==CODE);
            tap(&g,B);
        }
        if (i==COUNT-1) break;
        if (i%4==3) {
            tap(&g,L);
            assert(g.screen==RIG && price(&g.s,TUNER)>0);
            tap(&g,A);
            assert(g.s.level[TUNER] == i/4+1);
        } else tap(&g,DOWN);
    }
    assert(g.screen == ENDING && count_links(&g.s)==24 && running(&g.s)==2);
    tap(&g,A);
    tap(&g,A);
    assert(g.screen == CODE);
    tap(&g,A);
    assert(g.notice == FULL && !g.s.proc[23].running);
    tap(&g,SELECT);
    assert(g.s.target == 0);
    tap(&g,A);
    assert(running(&g.s)==1);
    tap(&g,RIGHT);
    assert(g.s.proc[0].op[0]==FILL);
    tap(&g,R); tap(&g,R);
    tap(&g,DOWN); tap(&g,A);
    assert(capacity(&g.s)==4);
    tap(&g,START);
    unsigned cash=g.s.cash;
    game_step(&g,0,1000);
    assert(g.s.cash==cash);
    tap(&g,B);
    game_step(&g,0,1000);
    assert(g.s.cash>cash);
    Save copy = g.s;
    assert(checksum(&g.s,10)==checksum(&copy,10));
    ++copy.cash;
    assert(checksum(&g.s,10)!=checksum(&copy,10));
}

static void assists(void) {
    Game g;
    game_init(&g,NULL);
    tap(&g,A); tap(&g,A); tap(&g,A);
    Board board = g.s.board;
    Save copy = g.s;
    game_init(&g,&copy);
    tap(&g,START);
    assert(g.screen == PUZZLE && !memcmp(&board,&g.s.board,sizeof board));
    tap(&g,START); tap(&g,UP); tap(&g,UP); tap(&g,A);
    assert(g.screen == NET && !g.s.in_puzzle);
    tap(&g,A);
    assert(!memcmp(&board,&g.s.board,sizeof board));
    for (int i=0; i<MAX_TILES && g.screen==PUZZLE; ++i) tap(&g,R);
    assert(g.screen==RESULT && !g.gold && g.reward==100 && !starred(&g.s,0));
    tap(&g,A); tap(&g,SELECT);
    solve(&g);
    assert(g.reward==50 && starred(&g.s,0));
    tap(&g,A); tap(&g,SELECT);
    solve(&g);
    assert(!g.reward);
}

int main(void) {
    puzzles();
    programs();
    lab();
    campaign();
    assists();
    puts("Passed 2,400 boards, loop interpreter, 24 lab goals, campaign, saves and replays.");
}
