// Unit tests exercise the actual renderer and game logic on the host.
#include <assert.h>
#include <stdio.h>
#include <string.h>
#include "../src/game.c"

static u16 canvas[19200];

static void tap(int keys) {
    update(keys,0,0,0);
    render();
    update(0,0,0,0);
}
static void click(int x,int y) {
    update(0,x,y,POINTER_MOVE|POINTER_TAP);
    render();
    update(0,x,y,0);
}
static void clearField(void) {
    memset(nodes,0,sizeof nodes);
}
int main(void) {
    video=canvas;
    init();
    tap(SELECT);
    assert(screen==GUIDE);
    tap(A);
    assert(guidePage==1);
    click(119,145);
    assert(screen==TITLE);
    click(120,125);
    assert(screen==SHOP);
    click(22,39);
    assert(bought<0 && !perks[FORCE] && !bits);
    click(21,143);
    click(120,105);
    assert(screen==PLAY);
    tap(START);
    int frozen=timer;
    for(int i=0;i<30;i++) update(0,0,0,0);
    assert(screen==PAUSE && timer==frozen);
    tap(START);
    assert(screen==PLAY);

    clearField();
    spawn(SPLIT,120,80);
    spawn(MINE,120,80);
    fire(0);
    assert(kills==0);
    fire(0);
    assert(kills==1);
    fire(0);
    assert(kills==3 && nodes[1].hp);
    charge=CHARGE;
    tap(A);
    assert(!nodes[1].hp && !charge && burst);
    clearField();
    spawn(CLOCK,120,80);
    int before=timer;
    fire(0);
    assert(timer==before+60);
    Node *mine=spawn(MINE,120,80);
    mine->age=25;
    tap(0);
    assert(stun && timer==before-2);
    timer=1;
    tap(0);
    assert(screen==REPORT && !cleared && bits==4);
    for(int i=0;i<10;i++) update(0,0,0,0);
    click(120,91);
    assert(screen==PLAY);
    for(int i=0;i<20;i++) {
        clearField();
        spawn(CACHE,120,80);
        fire(0);
    }
    tap(0);
    assert(coreUp);
    for(int i=0;i<10 && !cleared;i++) fire(0);
    tap(0);
    assert(screen==REPORT && cleared && sector==1 && bits>=135);
    for(int i=0;i<10;i++) update(0,0,0,0);
    click(120,110);
    before=bits;
    click(20,30);
    assert(perks[FORCE]==1 && bits==before-price[0]);
    bits=sector=perks[FORCE]=0;
    init();
    assert(bits==before-price[0] && sector==1 && perks[FORCE]==1);
    saveBytes[3]^=1;
    bits=sector=perks[FORCE]=0;
    init();
    assert(!bits && !sector && !perks[FORCE]);

    // Stress the corners and maximum link count with an upgraded sight.
    for(int i=0;i<PERKS;i++) perks[i]=limit[i];
    for(int level=0;level<5;level++) {
        sector=level;
        wins=3;
        launch();
        for(int i=0;i<1700 && screen==PLAY;i++) {
            int x=i%3?randomN(240):i%2*239;
            int y=i%3?randomN(160):i%2*159;
            update(charge==CHARGE?A:0,x,y,POINTER_MOVE);
            render();
            for(int j=0;j<CAP;j++) if(nodes[j].hp)
                assert(nodes[j].x>=0 && nodes[j].x<240*256 && nodes[j].y>=0 && nodes[j].y<160*256);
        }
    }
    puts("Simulation, upgrades, save validation and rendering passed");
}
