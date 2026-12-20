#include "game.h"
#include "gba.h"
#include "assets.h"

enum {
    BLACK, INK, PANEL, EDGE, LINE, DIM, SOFT, PALE, WHITE,
    SEA, JADE, AQUA, MINT, ICE, WINE, RUST, ORANGE, GOLD, LEMON,
    PLUM, BERRY, PINK, ROSE, DEEP, INDIGO, PURPLE, LILAC, BLUE, AZURE, CYAN, SKY
};
static uint8_t fb[240*160] __attribute__((aligned(4)));
static unsigned tick;
static int bob;

static FAST void box(int x, int y, int w, int h, int color) {
    uint8_t *d = fb + y*240+x;
    for (; h>0; --h) {
        for (int i=0; i<w; ++i) d[i] = color;
        d += 240;
    }
}

static FAST void sprite(int x, int y, const uint8_t *img, int w, int h) {
    uint8_t *dest = fb + 240*y+x;
    for (int j=0; j<h; ++j) {
        for (int i=0; i<w; ++i) {
            int c = *img++;
            if (c) dest[i] = c;
        }
        dest += 240;
    }
}

static FAST int text(int x, int y, int c, const char *s) {
    for (; *s; ++s,x+=6) {
        const uint8_t *g = FONT+(*s-32)*7;
        uint8_t *p = fb+240*y+x;
        if (*s == ' ') continue;
        for (int j=0; j<7; ++j) {
            unsigned row = *g++;
            if (row & 16) p[0]=c;
            if (row & 8) p[1]=c;
            if (row & 4) p[2]=c;
            if (row & 2) p[3]=c;
            if (row & 1) p[4]=c;
            p+=240;
        }
    }
    return x;
}

static int width(const char *s) {
    int n=0;
    while (*s++) n+=6;
    return n-1;
}
static void center(int x, int y, int c, const char *s) {
    text(x-width(s)/2,y,c,s);
}
static void right(int x, int y, int c, const char *s) {
    text(x-width(s),y,c,s);
}
static int number(int x, int y, int c, unsigned value) {
    char buf[12];
    char *p=buf+11; *p=0;
    do { *--p = '0'+value%10; value/=10; } while (value);
    return text(x,y,c,p);
}
static int digits(unsigned n) {
    int d=1;
    while (n>=10) { ++d; n/=10; }
    return d;
}
static void money(int x, int y, int c, unsigned value) {
    x-=6*(1+digits(value))-1;
    number(text(x,y,c,"$"),y,c,value);
}
static void pair(int x, int y, int c, int a, int b) {
    x=number(x,y,c,a);
    number(text(x,y,c,"/"),y,c,b);
}
static void corner(int x, int y, int w, int h, int c) {
    for (int i=0; i<2; ++i) {
        box(x+i*(w-5),y,5,1,c);
        box(x+i*(w-5),y+h-1,5,1,c);
        box(x+i*(w-1),y,1,5,c);
        box(x+i*(w-1),y+h-5,1,5,c);
    }
}
static void star(int x, int y, int c) {
    static const uint8_t a[]={8,8,28,127,62,28,54,34};
    for (int j=0; j<8; ++j)
        for (int k=0;k<7;++k) if (a[j]&(1<<k)) fb[(y+j)*240+x+k]=c;
}
static void spark(int x, int y, int shift) {
    int f=(tick/8+shift)&15;
    if (f<7) {
        int w=f<4?f:6-f;
        box(x-w,y,2*w+1,1,ICE); box(x,y-w,1,w*2+1,WHITE);
    }
}
static void footer(const char *label) {
    box(0,145,240,15,INK);
    box(0,145,240,1,EDGE);
    center(120,150,PALE,label);
}
static void portrait(int x,int y,int i) {
    sprite(x,y,HARDWARE+i*80*52,80,52);
}
static void face(int x,int y) {
    box(x+2,y,9,11,MINT); box(x,y+2,13,8,MINT);
    box(x+2,y+3,9,5,BLACK);
    box(x+4,y+4,1,3,ICE); box(x+8,y+4,1,3,ICE);
    box(x+5,y+10,3,1,BLACK);
}
static void title(const Game *g) {
    copy32(fb,CITY,sizeof fb);
    sprite(79,3+bob,GHOST,82,65);
    spark(64,29,0); spark(171,15,9); spark(165,57,5); spark(32,13,13);
    spark(22,78,4); spark(149,75,0); spark(201,102,11);
    box(58,121,124,19,BLACK);
    box(59,122,122,17,PANEL);
    box(62,124,116,13,INK);
    corner(58,121,124,19,MINT);
    int off=(tick/22)&1;
    text(68-off,127,GOLD,">"); text(166+off,127,GOLD,"<");
    center(120,127,WHITE,g->exists ? "CONTINUE" : "PRESS START");
    center(120,148,SOFT,"KAI-STUFF   /   GBA   V1.0");
}
static void header(const Game *g) {
    static const char *const item[]={"NET","CODE","LAB","RIG"};
    box(0,0,240,17,INK);
    text(5,5,SOFT,"L");
    for(int j=0; j<4; ++j) {
        int active = g->screen == (enum Screen)(NET+j);
        int x=17+j*39;
        if(active) { box(x,2,36,12,MINT); box(x+4,14,28,2,JADE); }
        center(x+18,5,active ? BLACK : SOFT,item[j]);
    }
    text(175,5,SOFT,"R");
    money(233,5,GOLD,g->s.cash);
}
static void backdrop(int z) {
    copy32(fb+17*240,SKIES+z*44*240,44*240);
    box(0,61,240,1,LINE);
}
static void selector(int x,int y,int w,int h) {
    box(x,y,w,h,MINT);
    box(x,y,3,h,ICE);
    box(x+w-2,y,2,h,AQUA);
}
static void net(const Game *g) {
    const Save *s=&g->s;
    int z=zone(s), id=s->target, locked=z>s->level[TUNER];
    backdrop(z);
    box(6,22,65,12,BLACK);
    text(10,25,locked ? ROSE : MINT,locked ? "NO SIGNAL" : "DISTRICT");
    if(!locked) number(63,25,MINT,z+1);
    box(6,37,width(zones[z])+31,16,BLACK);
    text(10,42,MINT,"<");
    text(20,42,WHITE,zones[z]);
    text(27+width(zones[z]),42,MINT,">");
    box(200,42,34,13,BLACK);
    pair(208,45,MINT,zone_count(s,z),4);
    for(int j=0;j<4;++j) {
        int i=z*4+j, y=66+j*19, sel=i==id;
        if(sel) selector(5,y,123,17);
        else box(5,y,123,17,INK);
        int c=sel?BLACK:linked(s,i)?MINT:PALE;
        if(starred(s,i)) star(10,y+4,sel?RUST:GOLD);
        else if(linked(s,i)) text(11,y+5,c,"+");
        else text(11,y+5,sel?BLACK:DIM,sel?">":"-");
        text(21,y+5,c,names[i]);
        if(s->proc[i].running) {
            for(int k=0;k<3;++k) {
                int h=2+((tick/7+k*3+i)%6);
                box(119+k*2,y+12-h,1,h,sel?JADE:MINT);
            }
        }
    }
    box(133,66,102,74,INK);
    for(int y=69;y<125;y+=6)
        for(int x=136;x<235;x+=6) fb[y*240+x]=EDGE;
    corner(133,66,102,57,LINE);
    box(153,117,63,3,BLACK);
    portrait(144,68+bob,id);
    if(locked) center(184,129,ROSE,"TUNER REQUIRED");
    else if(linked(s,id)) {
        center(184,129,s->proc[id].running?MINT:GOLD,s->proc[id].running?"LOOP RUNNING":"LOOP STOPPED");
    } else {
        text(141,129,SOFT,"REWARD"); money(225,129,GOLD,bounty(id));
    }
    footer(locked?"<> ZONE   A TUNER   START MENU":linked(s,id)?
        "A CODE   SELECT REPLAY   START MENU":"<> ZONE   A HACK   START MENU");
}
static void bar(int x,int y,int val,int max,int c) {
    int w=80/max;
    for(int j=0;j<max;++j) box(x+w*j,y,w-2,6,j<val?c:EDGE);
}
static void lab(const Save *s) {
    Trial t=benchmark(s);
    int done=claimed(s,s->target);
    int pass=!t.error && t.total>=t.goal;
    int c=pass ? MINT : t.error ? ROSE : GOLD;
    int x=text(8,38,SOFT,"12 STEPS   DATA ");
    x=number(x,38,CYAN,t.initial_data);
    x=text(x,38,SOFT,"   HEAT ");
    number(x,38,ORANGE,t.initial_heat);
    const char *const label[]={"P","F","V","R","?","?","?","-"};
    for(int j=0;j<TEST_STEPS;++j) {
        int a=7+j*19, gain=t.profit[j], op=t.actions[j];
        box(a,52,17,34,PANEL);
        int color=gain?MINT:op==FILL?CYAN:op==VENT?LILAC:ROSE;
        box(a,52,17,2,color);
        text(a+6,58,color,label[op]);
        number(a+6,73,gain?WHITE:DIM,gain);
    }
    x=number(text(10,93,SOFT,"TOTAL "),93,c,t.total);
    text(x,93,c,"X");
    x=number(text(124,93,SOFT,"TARGET "),93,WHITE,t.goal);
    text(x,93,WHITE,"X");
    center(120,107,c,t.error==EMPTY ? "OUT OF DATA / ADD FILL" :
        t.error==LOCKOUT ? "OVERHEATED / ADD VENT" :
        pass ? "TEST PASSED" : "BELOW TARGET / EDIT IN CODE");
    box(5,121,230,19,INK);
    if(done) center(120,127,MINT,"BOUNTY CLAIMED");
    else { text(47,127,GOLD,"LAB BOUNTY"); money(188,127,GOLD,bounty(s->target)); }
    footer(pass && !done?"A CLAIM   SELECT NEXT   START HELP":"A EDIT   SELECT NEXT   START HELP");
}

static void code(const Game *g) {
    const Save *s=&g->s;
    if(!s->links) {
        sprite(79,27+bob,GHOST,82,65);
        center(120,101,WHITE,"NO CONSOLES LINKED");
        center(120,119,MINT,"HACK ONE ON THE NET TAB.");
        footer("A RETURN TO NET"); return;
    }
    int id=s->target, type=trait(id);
    const Process *p=&s->proc[id];
    text(7,23,WHITE,names[id]);
    int x=text(134,23,SOFT,"BONUS ");
    x=text(x,23,GOLD,verbs[type]); text(x,23,GOLD,"+");
    if(g->screen==LAB) { lab(s); return; }
    box(5,35,108,85,INK);
    for(int j=0; j<STEPS; ++j) {
        int y=37+j*14, ptr=p->pc==j, sel=g->line==j;
        if(sel) selector(6,y,106,12);
        int c=sel?BLACK:ptr?MINT:SOFT;
        number(11,y+3,c,j+1);
        if(ptr) text(23,y+3,c,">");
        if(sel) { text(38,y+3,c,"<"); text(94,y+3,c,">"); }
        center(69,y+3,c,verbs[p->op[j]]);
    }
    int c=p->running ? MINT : ROSE;
    text(123,37,c,p->running?"RUNNING":"STOPPED");
    pair(202,37,SOFT,running(s),capacity(s));
    box(123,47,109,2,EDGE);
    box(123,47,109*s->beat/period(s),2,c);
    text(123,55,PALE,"DATA"); bar(154,55,p->data,6,CYAN);
    text(123,68,PALE,"HEAT"); bar(154,68,p->heat,10,p->heat>=7?PINK:ORANGE);
    text(123,82,SOFT,"BASE"); money(230,82,WHITE,income(s,id));
    static const char *const states[]={"READY","PAID","NO DATA","COOLING...","REFILLED","VENTED"};
    text(123,96,p->delay || p->message==EMPTY?ROSE:MINT,states[p->message]);
    if(p->earned) money(230,96,GOLD,p->earned*income(s,id));
    text(123,109,SOFT,"SELECT NEXT NODE");
    static const char *const help[]={
        "1 DATA > 1X CASH   +2 HEAT", "RESTORE 2 DATA", "REMOVE 4 HEAT",
        "2 DATA > 3X CASH   +5 HEAT", "HEAT 4+ VENT / ELSE FILL",
        "RUN NEXT LINE ONLY AT 4+ HEAT", "RUN NEXT LINE ONLY UNDER 2 DATA", "SKIP THIS LINE"
    };
    static const char *const plus[]={
        "1 DATA > 2X CASH   +2 HEAT", "RESTORE 4 DATA", "REMOVE 6 HEAT",
        "2 DATA > 4X CASH   +5 HEAT"
    };
    int op=p->op[g->line];
    box(5,124,230,17,PANEL);
    center(120,129,GOLD,op==type ? plus[type] : help[op]);
    footer(p->running?"<> EDIT    A STOP    B NET    START ?":"<> EDIT    A RUN    B NET    START ?");
}

static void rig(const Game *g) {
    const Save *s=&g->s;
    static const char *const shop[]={"TUNER","THREADS","CLOCK","PAYLOAD"};
    static const char *const desc[]={"UNLOCK THE NEXT DISTRICT","RUN MORE LOOPS AT ONCE",
        "SHORTER DELAY BETWEEN COMMANDS","INCREASE BASE PAY ON EVERY NODE"};
    text(8,23,SOFT,"LINKED"); pair(52,23,MINT,count_links(s),COUNT);
    text(133,23,SOFT,"RUNNING"); pair(188,23,MINT,running(s),capacity(s));
    for(int j=0; j<UPGRADES; ++j) {
        int y=36+j*20, sel=g->shop==j;
        int c=sel ? BLACK : WHITE;
        if(sel) selector(6,y,228,17); else box(6,y,228,17,INK);
        text(13,y+5,c,shop[j]);
        for(int k=0;k<(j==THREADS?6:5);++k)
            box(79+k*8,y+5,6,7,k<s->level[j]?(sel?BLACK:AQUA):(sel?JADE:EDGE));
        int cost=price(s,j);
        if(cost) money(225,y+5,sel?BLACK:cost<=(int)s->cash?GOLD:SOFT,cost);
        else right(225,y+5,c,"MAX");
    }
    center(120,120,WHITE,desc[g->shop]);
    int z=s->level[TUNER];
    if(!price(s,g->shop)) center(120,133,MINT,"FULLY UPGRADED");
    else if(g->shop==TUNER) {
        int x=text(42,133,GOLD,"NEED 3 LINKS IN ZONE ");
        number(x,133,GOLD,z+1);
    } else if(g->shop==THREADS) {
        Save next=*s;
        ++next.level[THREADS];
        int x=number(64,133,GOLD,capacity(&next));
        text(x,133,GOLD," LOOPS TOTAL");
    } else if(g->shop==CLOCK) {
        Save next=*s;
        ++next.level[CLOCK];
        int x=number(50,133,GOLD,period(&next));
        text(x,133,GOLD," FRAMES PER COMMAND");
    } else center(120,133,GOLD,"+25% OF ORIGINAL BASE PAY");
    footer("A BUY    B NET    START MENU");
}

static FAST void tile(const Board *b, int i, int x, int y, int size) {
    int on=b->power[i], v=b->wire[i], h=size/2;
    int fill=on ? SEA : PANEL, wire=on ? MINT : DIM;
    int cx=x+h, cy=y+h;
    box(x+1,y+1,size-2,size-2,fill);
    if (v&N) box(cx-1,y,3,h,wire);
    if (v&E) box(cx,cy-1,h,3,wire);
    if (v&S) box(cx-1,cy,3,h,wire);
    if (v&W) box(x,cy-1,h,3,wire);
    box(cx-3,cy-3,7,7,on?AQUA:LINE);
    box(cx-2,cy-2,5,5,on?ICE:SOFT);
    box(cx-1,cy-1,3,3,on?MINT:EDGE);
    if (b->root==i) {
        box(cx-5,cy-5,11,11,MINT);
        box(cx-4,cy-4,9,9,BLACK);
        box(cx-1,cy-3,3,3,WHITE); box(cx-3,cy,7,1,WHITE);
        box(cx-1,cy+1,2,3,WHITE);
    } else if (b->fixed[i]) {
        box(cx-1,cy-1,3,3,BLACK);
        box(x+2,y+2,2,2,SOFT);
        box(x+size-4,y+size-4,2,2,SOFT);
    }
    if (i==b->cursor) {
        int c=tick&16?LEMON:GOLD;
        box(x,y,size,1,c); box(x,y+size-1,size,1,c);
        box(x,y,1,size,c); box(x+size-1,y,1,size,c);
        corner(x+1,y+1,size-2,size-2,c);
    }
}
static void puzzle(const Game *g) {
    const Board *b=&g->s.board;
    int size=b->h==5?20:b->w>=6?24:b->w==5?26:32;
    int x0=76-size*b->w/2, y0=80-size*b->h/2;
    box(0,0,240,17,INK); face(6,3); text(25,5,WHITE,names[b->id]);
    money(172,5,GOLD,g->s.cash);
    right(232,5,MINT,"LINK ALL");
    for(int j=0,i=0;j<b->h;++j)
        for(int k=0;k<b->w;++k,++i) tile(b,i,x0+size*k,y0+size*j,size);
    box(152,21,84,120,INK);
    portrait(154,22,b->id);
    box(159,77,70,1,EDGE);
    text(160,84,MINT,"LIT"); pair(193,84,WHITE,b->lit,b->w*b->h);
    text(160,98,PALE,"TURNS"); number(205,98,WHITE,b->moves);
    int c=b->assisted||b->moves>b->par ? DIM : GOLD;
    star(161,111,c); text(173,112,c,"PAR"); number(205,112,c,b->par);
    center(194,127,c,b->assisted?"ASSIST ON":b->moves>b->par?"OVER PAR":"BONUS ON");
    footer("A CW   B CCW   R HINT   START MENU");
}
static void story(const Game *g) {
    int result=g->screen==RESULT, ending=g->screen==ENDING;
    int z=zone(&g->s);
    copy32(fb,CITY,240*70);
    if(result) {
        portrait(80,10+bob,g->s.target);
        corner(71,6,98,60,ICE);
        spark(46,38,2); spark(186,31,9);
    } else sprite(79,3+bob,GHOST,82,65);
    box(0,70,240,1,MINT);
    if(result) {
        center(120,78,MINT,names[g->s.target]);
        center(120,91,WHITE,echoes[g->s.target]);
        if(g->gold) star(62,106,GOLD);
        int x=text(75,107,GOLD,g->first?"LINKED +$":"REPLAY +$");
        number(x,107,GOLD,g->reward);
        if(g->first && zone_count(&g->s,z)==3 && z==g->s.level[TUNER] && z<5)
            center(120,125,MINT,"NEW TUNER AVAILABLE IN RIG");
        else center(120,125,SOFT,g->s.proc[g->s.target].running?
            "LOOP ONLINE / EDIT IN CODE":"LOOP IDLE / FREE A THREAD TO RUN");
        footer("A CONTINUE");
    } else if(ending) {
        center(120,79,GOLD,"MIDNIGHT ARCADE / ONLINE");
        center(120,95,WHITE,"ALL 24 SAVES ARE BACK.");
        center(120,109,WHITE,"LISTEN. THEY'RE PLAYING AGAIN.");
        center(120,126,MINT,"THANKS, PLAYER ONE.   - BYTE");
        footer("A RETURN TO THE NETWORK");
    } else {
        center(120,79,MINT,"BYTE  /  INCOMING CALL");
        center(120,94,WHITE,"THE ARCADE WENT DARK AT MIDNIGHT.");
        center(120,106,WHITE,"HELP ME RESCUE 24 LOST SAVES.");
        center(120,121,SOFT,"HACK A CONSOLE. POWER EVERY CHIP.");
        center(120,133,SOFT,"YOUR LOOPS EARN CASH AS YOU PLAY.");
        footer("A CONNECT");
    }
}
static void menu(const Game *g) {
    static const char *const entries[]={"RESUME","HOW TO PLAY","AUDIO","SAVE + TITLE","NEW GAME"};
    static const char *const audio[]={"ON","SFX","OFF"};
    backdrop(zone(&g->s));
    box(0,0,240,17,INK); face(7,3); text(26,5,MINT,"PAUSED");
    int n=0, jobs=0;
    for(int j=0;j<COUNT;++j) { n+=starred(&g->s,j); jobs+=claimed(&g->s,j); }
    text(97,5,SKY,"LAB"); pair(121,5,SKY,jobs,COUNT);
    star(184,4,GOLD); pair(196,5,GOLD,n,COUNT);
    for(int j=0;j<5;++j) {
        int sel=g->menu==j, y=42+j*20;
        if(sel) selector(35,y,170,17); else box(35,y,170,17,INK);
        text(47,y+5,sel?BLACK:WHITE,j==3 && g->previous==PUZZLE?"SUSPEND + NET":entries[j]);
        if(j==2) right(192,y+5,sel?BLACK:CYAN,audio[g->s.mute]);
    }
    footer("A SELECT    B RESUME");
}
static void guide(int j) {
    static const char *const pages[][9]={
        {"FIND THE LOST SAVES",
         "LINK ALL 24 CONSOLES TO BRING",
         "THE MIDNIGHT ARCADE BACK ONLINE.",
         "UP/DOWN PICKS A CONSOLE ON NET.",
         "LEFT/RIGHT BROWSES DISTRICTS.",
         "PRESS A TO HACK. GET THREE LINKS",
         "IN ONE DISTRICT, THEN BUY A TUNER",
         "IN RIG TO REACH THE NEXT ONE.",
         "USE L/R TO SWITCH TABS."},
        {"HACK A CONSOLE",
         "JOIN EVERY CHIP TO THE BRIGHT",
         "SOURCE. LIVE WIRES TURN GREEN.",
         "USE THE D-PAD TO PICK A CHIP.",
         "A TURNS RIGHT. B TURNS LEFT.",
         "BOLTED CHIPS STAY FIXED.",
         "R FIXES A TILE BUT COSTS THE STAR.",
         "FINISH AT PAR OR BETTER FOR +50%.",
         "SELECT REPLAYS A LINK ON NET."},
        {"PROGRAM A LOOP",
         "HACKED CONSOLES AUTO-RUN A LOOP",
         "IF THERE IS A FREE THREAD.",
         "IN CODE, PICK A LINE WITH UP/DOWN.",
         "CHANGE IT WITH LEFT/RIGHT.",
         "THE ARROW MARKS THE NEXT STEP.",
         "A STOPS OR STARTS A LOOP.",
         "SELECT CYCLES LINKED CONSOLES.",
         "CHANGES TAKE EFFECT LIVE."},
        {"DATA AND HEAT",
         "PULL SPENDS DATA FOR CASH.",
         "RUSH SPENDS TWO FOR A BIG PAYOUT.",
         "FILL RESTOCKS DATA. VENT COOLS.",
         "AT 10 HEAT YOU LOSE THREE BEATS.",
         "PATCH VENTS AT 4+ HEAT OR FILLS.",
         "BLANK LINES TAKE NO TIME.",
         "EACH CONSOLE BOOSTS ONE COMMAND.",
         "TRY RUSH, VENT, FILL, VENT."},
        {"CONDITIONS",
         "IF HOT RUNS THE NEXT LINE ONLY",
         "WHEN HEAT IS 4 OR HIGHER.",
         "IF LOW DOES THE SAME WHEN DATA",
         "DROPS BELOW TWO.",
         "CONDITIONS TAKE NO TIME.",
         "TRY THIS FIVE-LINE LOOP",
         "1 IF HOT   2 VENT   3 IF LOW",
         "4 FILL     5 PULL   6 ---"},
        {"LAB BOUNTIES",
         "LAB TESTS YOUR CODE FOR 12 STEPS.",
         "EACH COLUMN SHOWS AN ACTION AND",
         "THE BASE PAY MULTIPLIER IT EARNS.",
         "P PULL / R RUSH / V VENT / F FILL",
         "REACH THE TARGET WITHOUT RUNNING",
         "OUT OF DATA OR HITTING 10 HEAT.",
         "A CLAIMS A ONE-TIME CASH REWARD.",
         "YOU CAN TEST A STOPPED LOOP TOO."},
        {"BUILD YOUR RIG",
         "THREADS LET MORE LOOPS RUN.",
         "CLOCK SPEEDS UP ALL YOUR LOOPS.",
         "PAYLOAD RAISES THEIR BASE PAY.",
         "CASH KEEPS COMING DURING HACKS.",
         "THE PAUSE MENU STOPS THE CLOCK.",
         "YOUR GAME SAVES AUTOMATICALLY.",
         "START OPENS THIS MENU.",
         "HINTS ARE ALWAYS FREE."}
    };
    face(7,5); text(27,7,MINT,pages[j][0]); pair(210,7,SOFT,j+1,7);
    box(5,20,230,1,EDGE);
    for(int k=0;k<8;++k) text(10,28+14*k,k<2?WHITE:PALE,pages[j][k+1]);
    footer("< > PAGE    B BACK");
}
uint8_t *render(const Game *g, unsigned ticks) {
    static const int8_t motion[]={0,1,2,1,0,-1,-2,-1};
    tick=ticks;
    bob=motion[(ticks/10)&7];
    if(g->screen!=TITLE) clear32(fb,sizeof fb);
    if(g->screen>=NET && g->screen<=RIG) header(g);
    switch(g->screen) {
        case TITLE: title(g); break;
        case NET: net(g); break;
        case CODE: case LAB: code(g); break;
        case RIG: rig(g); break;
        case PUZZLE: puzzle(g); break;
        case INTRO: case ENDING: case RESULT: story(g); break;
        case MENU: menu(g); break;
        case GUIDE: guide(g->guide); break;
        case ERASE:
            center(120,56,ROSE,"ERASE THIS SAVE?");
            center(120,80,PALE,"ALL LINKS AND CASH WILL BE LOST.");
            footer("B CANCEL    SELECT ERASE");
            break;
    }
    if(g->timer) {
        static const char *const messages[]={"","UPGRADE TUNER TO REACH THIS ZONE",
            "NEED MORE CASH / KEEP LOOPS RUNNING","LINK 3 IN CURRENT DISTRICT FIRST",
            "FULL / STOP A LOOP OR BUY THREADS","KEEP ONE ACTION IN THE LOOP"};
        box(0,144,240,16,WINE);
        center(120,149,WHITE,messages[g->notice]);
    }
    return fb;
}
