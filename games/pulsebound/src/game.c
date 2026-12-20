// Shared 30 Hz simulation. All distances are in native GBA pixels.
// Positions use 8 fractional bits so slow drift is identical on both platforms.
typedef unsigned char u8;
typedef unsigned short u16;
typedef unsigned int u32;

enum { A=1, B=2, SELECT=4, START=8, RIGHT=16, LEFT=32, UP=64, DOWN=128, R=256, L=512 };
enum { TITLE, PLAY, PAUSE, SHOP, REPORT, GUIDE };
enum { BASIC, ARMOR, SPLIT, CACHE, CLOCK, MINE, CORE, TYPES };
enum { FORCE, RANGE, SPEED, LINK, TIME, BURST, PERKS };
enum { MOVE=1, BUY, DENIED, LAUNCH, HIT, CRACK, LOOT, SHOCK, HURT, WIN, LOSS, READY };
enum { CAP=32, DUST=52, RAYS=10, LAST=4, TICKS=30, CHARGE=14 };
enum { POINTER_MOVE=1, POINTER_TAP=2 };
typedef struct {
    int x,y,vx,vy;
    int hp, maxhp, kind, flash, age;
} Node;
typedef struct { int x,y,vx,vy,life,color; } Particle;
typedef struct { int x,y,u,v,life; } Ray;
typedef struct { int x,y,amount,life,kind; } Popup;

static const char *const zone[]={"DUSK RIDGE","ION REEF","ECHO BELT","NOVA PEAK","THE RIFT"};
static const int quota[]={20,36,54,78,108};
static const int coreHP[]={9,21,44,84,136};
static const char *const perkName[]={"POWER","RADIUS","TEMPO","CHAIN","CLOCK","BURST"};
static const char *const benefit[]={
    "+1 DAMAGE PER PULSE", "+4 PIXELS OF REACH", "FIRE 2 TICKS SOONER",
    "ARC TO 1 MORE TARGET", "+4 SECONDS PER SECTOR", "+2 BURST DAMAGE"
};
static const int price[]={35,18,25,30,15,16};
static const int limit[]={5,5,5,4,5,4};

static int screen, choice, shopFrom, guideFrom, guidePage, muted;
static int frame, age, held, pressed, cursorX, cursorY, pointer, sound, dirty;
static int sector, bits, best, wins, perks[PERKS];
static int px,py, pulse, ring, burst, charge, stun, timer, ticks, scored, earned, kills;
static int shockTime, shockX, shockY;
static int chain, streak, cleared, coreUp, hint, bought, dustHead, popHead, rayHead;
static Node nodes[CAP];
static Particle dust[DUST];
static Ray rays[RAYS];
static Popup labels[10];
static u32 seed;
static u8 saveBytes[32];

static int min(int a,int b) { return a<b?a:b; }
static int max(int a,int b) { return a>b?a:b; }
static int clamp(int x,int lo,int hi) { return min(hi,max(lo,x)); }
static int sq(int x) { return x*x; }
static int within(int a,int b,int r) { return sq(a)+sq(b)<=sq(r); }
static int randomN(int n) {
    seed ^= seed<<13;
    seed ^= seed>>17;
    seed ^= seed<<5;
    return (int)((seed>>16)*(u32)n>>16);
}
// Each clear unlocks a tougher circuit, up to the fourth difficulty.
static int rank(void) { return min(wins,3); }
static int target(void) { return quota[sector]+rank()*(10+sector*3); }
static int radius(void) { return 21+perks[RANGE]*4; }
static int period(void) { return 17-perks[SPEED]*2; }
static int cost(int k) { int n=perks[k]; return price[k]*(n+1)+n*n*7; }
static void cue(int effect) { sound=max(sound,effect); }
static void show(int mode,int item) { screen=mode; choice=item; age=0; bought=0; }
static void save(void) {
    saveBytes[0]='P'; saveBytes[1]='B'; saveBytes[2]=1;
    saveBytes[3]=sector;
    saveBytes[4]=wins;
    saveBytes[5]=muted;
    for(int i=0;i<PERKS;i++) saveBytes[6+i]=perks[i];
    for(int i=0;i<4;i++) {
        saveBytes[12+i]=bits>>(8*i);
        saveBytes[16+i]=best>>(8*i);
    }
    u8 sum=37;
    for(int i=0;i<31;i++) sum=sum*17+saveBytes[i];
    saveBytes[31]=sum;
    dirty=1;
}
static void init(void) {
    seed=0x60c5bd03;
    show(TITLE,0);
    u8 sum=37;
    for(int i=0;i<31;i++) sum=sum*17+saveBytes[i];
    if(saveBytes[0]!='P'||saveBytes[1]!='B'||saveBytes[2]!=1||sum!=saveBytes[31]) return;
    sector=min(saveBytes[3],LAST);
    wins=saveBytes[4];
    muted=saveBytes[5]&1;
    for(int i=0;i<PERKS;i++) perks[i]=min(saveBytes[6+i],limit[i]);
    u32 balance=0,record=0;
    for(int i=0;i<4;i++) {
        balance |= (u32)saveBytes[12+i]<<(8*i);
        record |= (u32)saveBytes[16+i]<<(8*i);
    }
    bits=balance>999999?0:(int)balance;
    best=record>9999999?0:(int)record;
}

#include "draw.h"

static void particles(int x,int y,int c,int count) {
    for(int i=0;i<count;i++) {
        Particle *p=&dust[dustHead];
        if(++dustHead==DUST) dustHead=0;
        p->x=x<<8; p->y=y<<8;
        p->vx=randomN(1200)-600; p->vy=randomN(1150)-660;
        p->life=5+randomN(9); p->color=i%3?c:WHITE;
    }
}
static void pop(int x,int y,int kind,int value) {
    labels[popHead]=(Popup){clamp(x,13,225),max(y-8,30),value,18,kind};
    if(++popHead==10) popHead=0;
}
static void arc(int x,int y,int u,int v) {
    rays[rayHead]=(Ray){x,y,u,v,5};
    if(++rayHead==RAYS) rayHead=0;
}
static Node *spawn(int kind,int x,int y) {
    int index=0;
    while(index<CAP && nodes[index].hp) index++;
    if(index==CAP) return 0;
    Node *n=&nodes[index];
    if(x<0) {
        for(int trial=0;trial<12;trial++) {
            x=11+randomN(218); y=26+randomN(109);
            if(kind==MINE && within(x-(px>>8),y-(py>>8),45)) continue;
            int free=1;
            for(int i=0;i<CAP;i++)
                if(nodes[i].hp && within(x-(nodes[i].x>>8),y-(nodes[i].y>>8),19)) free=0;
            if(free) break;
        }
    }
    int speed=40+sector*12;
    int hp=1+sector/2+rank();
    if(kind==ARMOR) hp=3+sector*2+rank();
    if(kind==SPLIT) hp+=1;
    if(kind==CLOCK||kind==MINE||kind==CACHE) hp=1;
    if(kind==CORE) { hp=coreHP[sector]+rank()*(15+sector*4); speed=175+sector*40; }
    int vx=speed/2+randomN(speed),vy=speed/2+randomN(speed);
    *n=(Node){x*256,y*256,randomN(2)?vx:-vx,randomN(2)?vy:-vy,hp,hp,kind,0,0};
    return n;
}
static void replenish(void) {
    int count=0,mines=0,clocks=0;
    for(int i=0;i<CAP;i++) if(nodes[i].hp) {
        count++;
        mines+=nodes[i].kind==MINE;
        clocks+=nodes[i].kind==CLOCK;
    }
    if(count>=16+sector*2) return;
    int t=randomN(100);
    int kind=BASIC;
    if(t<5 && !clocks && ticks>90) kind=CLOCK;
    else if(t<12) kind=CACHE;
    else if(t<21 && mines<sector+1 && ticks>70) kind=MINE;
    else if(t<32 && sector>0) kind=SPLIT;
    else if(t<43) kind=ARMOR;
    spawn(kind,-1,0);
}
static void launch(void) {
    show(PLAY,0);
    px=120*256; py=80*256;
    ticks=earned=scored=kills=chain=streak=coreUp=cleared=stun=burst=ring=0;
    charge=shockTime=0;
    timer=(28+4*perks[TIME])*TICKS;
    pulse=8;
    for(int i=0;i<CAP;i++) nodes[i].hp=0;
    for(int i=0;i<DUST;i++) dust[i].life=0;
    for(int i=0;i<RAYS;i++) rays[i].life=0;
    for(int i=0;i<10;i++) labels[i].life=0;
    spawn(BASIC,118,81);
    spawn(CACHE,96,62);
    for(int i=0;i<12+sector*2;i++) replenish();
    hint=0;
    cue(LAUNCH);
}
static void damage(Node *n,int amount) {
    int x=n->x>>8,y=n->y>>8;
    n->flash=4;
    n->hp=max(0,n->hp-amount);
    if(n->hp) {
        particles(x,y,PALE,3); cue(HIT);
        return;
    }
    int kind=n->kind;
    const int colors[]={CORAL,PEACH,CYAN,GOLD,ICE,RED,WHITE};
    particles(x,y,colors[kind],kind==CORE?26:8);
    if(kind==MINE) return;
    kills++;
    streak=min(9,streak+1);
    chain=39;
    int value=kind==CACHE?6:kind==ARMOR?3:kind==CORE?15:1;
    earned+=value;
    scored+=value*10*streak;
    if(charge<CHARGE && ++charge==CHARGE) cue(READY);
    if(kind==CLOCK) timer+=2*TICKS;
    pop(x,y,kind,value);
    cue(kind==CACHE||kind==CLOCK?LOOT:CRACK);
    if(kind==CORE) cleared=1;
    if(kind==SPLIT) {
        spawn(BASIC,clamp(x-9,10,229),y);
        spawn(BASIC,clamp(x+9,10,229),y);
    }
}
static void fire(int shock) {
    int x=px>>8,y=py>>8,reach=radius();
    // Mark the original targets first. Fragments must survive their birth pulse.
    u32 hit=0;
    int u=x,v=y;
    for(int i=0;i<CAP;i++) {
        Node *n=&nodes[i];
        if(!n->hp) continue;
        int nx=n->x>>8,ny=n->y>>8;
        if(shock || (n->kind!=MINE && within(nx-x,ny-y,reach+(n->kind==CORE?10:4)))) {
            hit|=1u<<i;
            u=nx; v=ny;
            if(!shock) arc(x,y,u,v);
        }
    }
    for(int j=0;!shock && hit && j<perks[LINK];j++) {
        int at=-1,distance=50*50;
        for(int i=0;i<CAP;i++) {
            Node *n=&nodes[i];
            if(!n->hp || n->kind==MINE || (hit&(1u<<i))) continue;
            int d=sq((n->x>>8)-u)+sq((n->y>>8)-v);
            if(d<distance) { distance=d; at=i; }
        }
        if(at<0) break;
        hit|=1u<<at;
        int nx=nodes[at].x>>8,ny=nodes[at].y>>8;
        arc(u,v,nx,ny); u=nx; v=ny;
    }
    for(int i=0;i<CAP;i++) if(hit&(1u<<i))
        damage(&nodes[i],shock?2+perks[BURST]*2:1+perks[FORCE]);
    if(shock) { shockTime=0; burst=12; charge=0; cue(SHOCK); }
    else { ring=6; pulse=period(); }
}
static void finish(void) {
    if(cleared) {
        earned+=10+sector*5;
        scored+=timer*2;
    }
    bits=min(999999,bits+earned);
    best=max(scored,best);
    if(cleared) {
        if(sector==LAST) { sector=0; wins=min(255,wins+1); }
        else sector++;
    }
    save();
    show(REPORT,cleared?0:1);
    cue(cleared?WIN:LOSS);
}
static void penalty(int x,int y) {
    stun=28; timer-=2*TICKS;
    particles(x,y,CORAL,12);
    pop(x,y,MINE,-2);
    chain=streak=0;
    cue(HURT);
}
static void nova(void) {
    // The core marks the sight's position, then strikes that fixed spot.
    // Only the center of the sight needs to get out of the warning circle.
    if(shockTime>0 && --shockTime==0) {
        if(!stun && within((px>>8)-shockX,(py>>8)-shockY,26)) penalty(shockX,shockY);
        particles(shockX,shockY,RED,16);
        shockTime=-6;
    } else if(shockTime<0) shockTime++;
}
static void play(void) {
    if(pressed&START) { show(PAUSE,0); cue(MOVE); return; }
    ticks++;
    int dx=!!(held&RIGHT)-!!(held&LEFT), dy=!!(held&DOWN)-!!(held&UP);
    int speed=held&B?460:1100;
    if(dx && dy) speed=speed*181>>8;
    if(pointer) { px=cursorX*256; py=cursorY*256; }
    px=clamp(px+dx*speed,4*256,235*256);
    py=clamp(py+dy*speed,16*256,142*256);
    if(stun) stun--;
    if(chain && !--chain) streak=0;
    if(ring) ring--;
    if(burst) burst--;
    if(hint) hint--;
    for(int i=0;i<DUST;i++) if(dust[i].life) {
        Particle *p=&dust[i];
        p->x+=p->vx; p->y+=p->vy; p->vy+=28; p->life--;
    }
    for(int i=0;i<RAYS;i++) if(rays[i].life) rays[i].life--;
    for(int i=0;i<10;i++) if(labels[i].life) labels[i].life--;
    if((pressed&A) && charge==CHARGE) fire(1);
    if(!--pulse) fire(0);
    nova();
    for(int i=0;i<CAP;i++) {
        Node *n=&nodes[i];
        if(!n->hp) continue;
        n->age++;
        if(n->flash) n->flash--;
        n->x+=n->vx; n->y+=n->vy;
        int pad=n->kind==CORE?12:7;
        if((n->x>>8)<pad || (n->x>>8)>239-pad) n->vx=-n->vx;
        if((n->y>>8)<14+pad || (n->y>>8)>145-pad) n->vy=-n->vy;
        if(n->kind==CORE && sector>0 && !shockTime && n->age%(105-11*sector)==50) {
            shockX=px>>8; shockY=py>>8;
            shockTime=36-3*sector;
        }
        if(n->kind==MINE && !stun && n->age>20 &&
           within((px-n->x)>>8,(py-n->y)>>8,11)) {
            penalty(n->x>>8,n->y>>8);
            n->hp=0;
        }
    }
    if(!coreUp && kills>=target()) {
        if(spawn(CORE,120,80)) { coreUp=1; hint=40; }
    }
    if(ticks%(sector>2?4:5)==0) replenish();
    timer=max(0,timer-1);
    if(!timer||cleared) finish();
}
static int over(int x,int y,int w,int h) {
    return pointer && cursorX>=x && cursorY>=y && cursorX<x+w && cursorY<y+h;
}
static int menu(int count,int y,int step,int w,int h) {
    int before=choice;
    if(pressed&(UP|LEFT)) choice=choice?choice-1:count-1;
    if(pressed&(DOWN|RIGHT)) choice=choice==count-1?0:choice+1;
    for(int i=0;i<count;i++) if(over(120-w/2,y+i*step,w,h)) {
        choice=i;
        if(pointer&POINTER_TAP) return 1;
    }
    if(choice!=before) cue(MOVE);
    return pressed&(A|START);
}
static void openShop(void) {
    shopFrom=screen;
    show(SHOP,0);
    cue(MOVE);
}
static void openGuide(void) {
    guideFrom=screen;
    guidePage=0;
    show(GUIDE,0);
    cue(MOVE);
}
static void shop(void) {
    int before=choice,tap=pointer&POINTER_TAP;
    if(pressed&(LEFT|RIGHT)) choice^=1;
    if(pressed&UP) choice=choice<2?choice+4:choice-2;
    if(pressed&DOWN) choice=choice>3?choice-4:choice+2;
    if(bought>0) bought--;
    if(bought<0) bought++;
    int buy=pressed&A;
    for(int i=0;i<PERKS;i++) if(over(8+i%2*114,25+i/2*29,110,26)) {
        choice=i;
        buy|=tap;
    }
    if(choice!=before) { bought=0; cue(MOVE); }
    if(tap && over(65,135,76,25)) buy=1;
    if((pressed&B)||(tap && over(0,135,65,25))) {
        show(shopFrom,1); cue(MOVE);
    } else if((pressed&START)||(tap && over(141,135,99,25))) launch();
    else if(buy) {
        if(perks[choice]<limit[choice] && bits>=cost(choice)) {
            bits-=cost(choice); perks[choice]++;
            bought=25; save(); cue(BUY);
        } else { bought=-30; cue(DENIED); }
    }
}
static void update(int keys,int mx,int my,int action) {
    pressed=keys&~held;
    held=keys;
    cursorX=mx; cursorY=my; pointer=action;
    frame=(frame+1)&32767;
    age=min(30000,age+1);
    sound=0;
    if(pressed&R) { muted^=1; save(); cue(MOVE); }
    switch(screen) {
    case TITLE:
        randomN(2);
        if((pressed&(SELECT|L))||((pointer&POINTER_TAP)&&over(0,143,82,17))) openGuide();
        else if(menu(2,96,23,98,19)) {
            if(!choice) launch();
            else openShop();
        }
        break;
    case PLAY: play(); break;
    case SHOP: shop(); break;
    case REPORT:
        if(age>6 && menu(3,82,22,118,19)) {
            if(choice==0) launch();
            else if(choice==1) openShop();
            else show(TITLE,0);
        }
        break;
    case PAUSE:
        if(pressed&(START|B)) show(PLAY,0);
        else if(menu(3,56,23,110,20)) {
            if(!choice) show(PLAY,0);
            else if(choice==1) openGuide();
            else show(TITLE,0);
        }
        break;
    case GUIDE:
        if(pressed&B) show(guideFrom,guideFrom==PAUSE);
        else if((pressed&(A|START|RIGHT|LEFT|SELECT|L))||(pointer&POINTER_TAP)) {
            if(++guidePage==2) show(guideFrom,guideFrom==PAUSE);
            cue(MOVE);
        }
        break;
    }
}
#include "screen.h"
#include "platform.h"
