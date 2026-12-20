#ifdef GBA
#define PROMPT(cart, browser) cart
#else
#define PROMPT(cart, browser) browser
#endif

static void button(int y,int w,const char *s,int index) {
    int x=120-w/2, on=index==choice;
    if(on) {
        rect(x,y,w,19,CORAL);
        int a=x+7+((frame>>4)&1);
        for(int i=0;i<4;i++) rect(a+i,y+6+i,1,7-i*2,INK);
    } else {
        rect(x,y,w,19,FIELD);
        outline(x,y,w,19,EDGE);
    }
    center(y+6,s,on?INK:PALE,2);
}

static void title(void) {
    backdrop(titleArt);
    // Scattered fragments use the animation clock, separate from game RNG.
    static const u8 shards[][3]={
        {18,31,3},{33,17,1},{59,37,2},{81,24,1},{52,52,1},
        {184,18,2},{210,36,3},{227,14,1},{165,42,1},{199,54,1},
        {15,90,1},{54,112,2},{31,130,1},{193,105,1},{221,117,2},{180,136,1}
    };
    for(unsigned i=0;i<sizeof(shards)/sizeof(shards[0]);i++) {
        int t=(frame/5+i*7)&31;
        int x=shards[i][0],y=shards[i][1]+min(t,31-t)/4;
        int r=shards[i][2];
        if(i%3==0) outline(x-r,y-r,2*r+1,2*r+1,r>1?RED:STEEL);
        else if(i%3==1) diamond(x,y,r,r>1?STEEL:SLATE);
        else rect(x-r,y-r,2*r,2*r,r>1?CORAL:RED);
    }
    int k=(frame>>2)&15, y=30+min(k,15-k)/3;
    for(int i=0;i<16;i++) {
        static const signed char direction[16][2]={
            {8,0},{7,3},{6,6},{3,7},{0,8},{-3,7},{-6,6},{-7,3},
            {-8,0},{-7,-3},{-6,-6},{-3,-7},{0,-8},{3,-7},{6,-6},{7,-3}
        };
        int t=(frame/2+i*5)&15;
        int x=120+direction[i][0]*(18+t)/8, v=y+direction[i][1]*(18+t)/8;
        int s=t<7?2:1;
        if(v<58) rect(x,v,s,s,t<4?PEACH:t<9?CORAL:RED);
    }
    // The mark combines a broken target with a pulsing diamond.
    brackets(104,y-16,33,33,8,WHITE);
    diamond(120,y,14,CORAL);
    diamond(120,y,9,OXBLOOD);
    rect(119,y-15,3,31,FIELD);
    rect(105,y-1,31,3,FIELD);
    diamond(120,y,4+(k<3),WHITE);
    button(96,98,sector?"CONTINUE":"START RUN",0);
    button(119,98,"UPGRADES",1);
    text(6,148,PROMPT("SELECT GUIDE","GUIDE"),MIST);
    if(wins) number(text(94,148,"RUN ",CYAN),148,wins+1,CYAN);
    if(best) number(text(162,148,"BEST ",MIST),148,best,GOLD);
    else text(210,148,"V1.1",SLATE);
}

static void coin(int x,int y) {
    diamond(x+3,y+3,3,GOLD);
    dot(x+3,y+3,INK);
}

static void workshop(void) {
    backdrop(fieldArt);
    print(9,9,"UPGRADES",WHITE,2);
    coin(180,9); number(192,9,bits,GOLD);
    for(int i=0;i<PERKS;i++) {
        int x=8+i%2*114,y=25+i/2*29,sel=choice==i;
        int full=perks[i]==limit[i];
        int c=full?CYAN:bits>=cost(i)?GOLD:MIST;
        rect(x,y,110,26,sel?DEEP:PANEL);
        if(sel) {
            outline(x,y,110,26,STEEL);
            brackets(x,y,110,26,6,CYAN);
        }
        print(x+6,y+5,perkName[i],sel?CYAN:PALE,2);
        if(!full) {
            coin(x+72,y+5); number(x+84,y+5,cost(i),c);
        } else text(x+85,y+5,"MAX",CYAN);
        for(int j=0;j<limit[i];j++) rect(x+6+j*20,y+17,17,3,j<perks[i]?CYAN:EDGE);
    }
    int full=perks[choice]==limit[choice];
    center(118,bought<0?(full?"ALREADY MAXED":"NEED MORE BITS"):bought?"UPGRADE INSTALLED":benefit[choice],
           bought<0?CORAL:bought?CYAN:PALE,1);
    rect(8,134,224,1,EDGE);
    text(9,144,"< BACK",MIST);
    text(74,144,PROMPT("A BUY","ENTER BUY"),WHITE);
    text(157,144,PROMPT("START PLAY >","SHIFT PLAY >"),CYAN);
}

// Each node is readable from its silhouette at native resolution.
static void icon(int x,int y,int type,int flash) {
    int c=flash?WHITE:CORAL;
    switch(type) {
    case CORE:
        brackets(x-11,y-11,23,23,5,c);
        diamond(x,y,10,c);
        diamond(x,y,7,INK);
        rect(x-5,y-2,11,5,c);
        rect(x-2,y-3,5,7,WHITE);
        rect(x,y-2,1,5,INK);
        break;
    case BASIC:
        rect(x-3,y-3,7,7,c);
        rect(x-1,y-1,3,3,OXBLOOD);
        break;
    case ARMOR:
        outline(x-5,y-5,11,11,c);
        rect(x-3,y-3,7,7,c);
        break;
    case CACHE:
        diamond(x,y,5,GOLD);
        diamond(x,y,2,INK);
        break;
    case SPLIT:
        diamond(x,y,5,flash?WHITE:CYAN);
        rect(x,y-5,1,11,INK);
        break;
    case CLOCK:
        outline(x-4,y-4,9,9,ICE);
        rect(x,y-2,1,3,ICE);
        rect(x,y,3,1,ICE);
        break;
    case MINE:
        brackets(x-6,y-6,13,13,3,frame&8?PEACH:CORAL);
        for(int i=-3;i<=3;i++) {
            rect(x+i-1,y+i,3,1,CORAL);
            rect(x+i-1,y-i,3,1,CORAL);
        }
        rect(x-1,y-1,3,3,WHITE);
        break;
    }
}
static void guide(void) {
    backdrop(fieldArt);
    center(11,guidePage?"FIELD GUIDE   2/2":"FIELD GUIDE   1/2",CYAN,2);
    if(!guidePage) {
        static const char *const lines[]={
            "MOVE YOUR SIGHT OVER NODES.",
            "IT FIRES ON ITS OWN.",
            "FILL THE QUOTA. BREAK THE CORE",
            "BEFORE THE CLOCK HITS ZERO.",
            "EACH POP CHARGES YOUR BURST.",
            PROMPT("PRESS A WHEN THE BAR IS FULL.","PRESS SPACE WHEN THE BAR IS FULL."),
            "DODGE RED CIRCLES OR BURST!",
            "KEEP YOUR BITS EVEN ON DEFEAT."
        };
        for(int i=0;i<8;i++) center(30+i*12+i/2*5,lines[i],i%2?MIST:WHITE,1);
    } else {
        static const char *const lines[]={
            "NODE    +1 BIT", "ARMOR   TOUGH SHELL / +3 BITS", "SPLIT   RELEASES TWO NODES",
            "CACHE   +6 BITS", "CLOCK   +2 SECONDS", "MINE    AVOID IT OR LOSE 2 SEC", "CORE    BREAK TO CLEAR SECTOR"
        };
        for(int i=0;i<7;i++) {
            int y=30+i*16+(i==CORE?5:0);
            icon(21,y,i,0);
            text(39,y-3,lines[i],WHITE);
        }
    }
    center(146,guidePage?PROMPT("A  CLOSE","CLOSE"):PROMPT("A  NEXT >","NEXT >"),CYAN,1);
}
static void report(void) {
    backdrop(fieldArt);
    int won=cleared&&!sector;
    center(13,won?"RIFT SEALED!":cleared?"SECTOR CLEAR":"TIME UP",cleared?CYAN:CORAL,2);
    center(30,won?"CLEARED ALL FIVE / GEAR KEPT":cleared?"CORE DESTROYED":"KEEP YOUR BITS AND TRY AGAIN",PALE,1);
    rect(15,44,210,27,PANEL);
    text(26,49,"NODES",MIST); number(26,60,kills,WHITE);
    text(95,49,"SCORE",MIST); number(95,60,scored,WHITE);
    text(172,49,"BITS",MIST); number(text(172,60,"+",GOLD),60,earned,GOLD);
    button(82,118,won?"NEXT RUN +":cleared?"NEXT SECTOR":"RETRY",0);
    button(104,118,"UPGRADES",1);
    button(126,118,"TITLE",2);
}
static void pauseScreen(void) {
    backdrop(fieldArt);
    center(16,"PAUSED",CYAN,2);
    center(32,zone[sector],MIST,1);
    button(56,110,"RESUME",0);
    button(79,110,"FIELD GUIDE",1);
    button(102,110,"QUIT TO TITLE",2);
    center(138,muted?PROMPT("R  SOUND OFF","M  SOUND OFF"):PROMPT("R  SOUND ON","M  SOUND ON"),MIST,1);
}
static void hud(void) {
    rect(0,0,240,14,FIELD);
    rect(0,146,240,14,FIELD);
    int x=number(text(6,4,"S",MIST),4,sector+1,WHITE);
    rect(x+5,4,1,7,EDGE);
    if(!coreUp) {
        x=number(30,4,kills,CORAL);
        number(text(x,4,"/",SLATE),4,target(),PALE);
    } else {
        text(30,4,"CORE",CORAL);
        for(int i=0;i<CAP;i++) if(nodes[i].kind==CORE && nodes[i].hp) {
            rect(58,6,37,3,OXBLOOD);
            rect(58,6,1+36*nodes[i].hp/nodes[i].maxhp,3,CORAL);
        }
    }
    x=number(111,4,(timer+29)/30,timer<=150?CORAL:WHITE);
    text(x,4,"S",MIST);
    coin(197,4); number(209,4,earned,GOLD);
    int full=charge==CHARGE;
    if(shockTime>0) print(6,149,"DODGE!",CORAL,2);
    else if(hint) text(6,149,"BREAK CORE",CORAL);
    else if(ticks<43) text(6,149,zone[sector],PALE);
    else if(chain && streak>1) number(text(6,149,"X",CYAN),149,streak,CYAN);
    text(full?77:112,149,full?PROMPT("A BURST","SPACE BURST"):"BURST",full?CYAN:MIST);
    for(int i=0;i<CHARGE;i++)
        rect(151+i*6,151,5,3,i>=charge?EDGE:full&&frame%16<8?WHITE:CYAN);
}

static void sightFill(int x,int y,int radius) {
    // Draw horizontal spans on the empty grid before rendering the nodes.
    int w=radius;
    for(int i=0;i<=radius;i++) {
        while(w*w+i*i>radius*radius) w--;
        rect(x-w,y-i,w*2+1,1,DEEP);
        if(i) rect(x-w,y+i,w*2+1,1,DEEP);
    }
}
static void sight(int x,int y,int r) {
    if(burst) {
        circle(x,y,(12-burst)*20,WHITE,0);
        circle(x,y,(12-burst)*20+3,CYAN,0);
    }
    if(ring) circle(x,y,(7-ring)*r/6,ring<3?STEEL:CYAN,0);
    int c=stun?CORAL:ring?WHITE:CYAN;
    circle(x,y,r,stun?RED:ring?CYAN:STEEL,0);
    for(int i=-1;i<=1;i+=2) {
        rect(x-2,y+r*i,5,1,c);
        rect(x+r*i,y-2,1,5,c);
    }
    diamond(x,y,6,INK);
    diamond(x,y,5,c);
    diamond(x,y,3,INK);
    dot(x,y,WHITE);
}
static void field(void) {
    backdrop(fieldArt);
    sightFill(px>>8,py>>8,radius());
    // Paint a two-step halo beneath the sprites, so overlapping nodes
    // never cover their neighbors with the glow.
    for(int i=0;i<CAP;i++) {
        Node *n=&nodes[i];
        if(!n->hp) continue;
        int x=n->x>>8,y=n->y>>8;
        if(n->kind==BASIC || n->kind==ARMOR) {
            int r=n->kind==BASIC?3:5;
            rect(x-r-4,y-r-2,2*r+9,2*r+5,EMBER);
            rect(x-r-2,y-r-4,2*r+5,2*r+9,EMBER);
            rect(x-r-1,y-r-1,2*r+3,2*r+3,FLARE);
        } else if(n->kind==CACHE || n->kind==SPLIT) {
            diamond(x,y,8,n->kind==CACHE?HONEY:TEAL);
        } else if(n->kind==CORE) diamond(x,y,16,FLARE);
    }
    if(shockTime) {
        int r=shockTime>0?min(26,shockTime):26+shockTime*3;
        circle(shockX,shockY,26,CORAL,0);
        circle(shockX,shockY,r,RED,1);
        if(shockTime>0) {
            rect(shockX-1,shockY-5,3,7,CORAL);
            rect(shockX-1,shockY+4,3,2,CORAL);
        }
    }
    for(int i=0;i<CAP;i++) {
        Node *n=&nodes[i];
        if(!n->hp) continue;
        int x=n->x>>8,y=n->y>>8;
        icon(x,y,n->kind,n->flash);
        if(n->hp<n->maxhp && n->kind!=CORE) {
            rect(x-4,y+7,9,1,EDGE);
            rect(x-4,y+7,1+8*n->hp/n->maxhp,1,WHITE);
        }
    }
    for(int i=0;i<RAYS;i++) if(rays[i].life) {
        Ray *r=&rays[i];
        int u=(r->x+r->u)/2+((frame+i*3)%9-4);
        int v=(r->y+r->v)/2+((frame+i*5)%11-5);
        line(r->x,r->y,u,v,CYAN); line(u,v,r->u,r->v,WHITE);
    }
    for(int i=0;i<DUST;i++) if(dust[i].life) {
        Particle *p=&dust[i];
        int size=1+(p->life>8);
        rect(p->x>>8,p->y>>8,size,size,p->color);
    }
    sight(px>>8,py>>8,radius());
    for(int i=0;i<10;i++) if(labels[i].life) {
        Popup *p=&labels[i];
        int u=p->x-6,v=p->y-(18-p->life)/2;
        if(p->kind==MINE) text(u,v,"-2S",CORAL);
        else if(p->kind==CLOCK) text(u,v,"+2S",CYAN);
        else if(p->amount>1) number(text(u,v,"+",GOLD),v,p->amount,GOLD);
    }
    hud();
}
static void render(void) {
    switch(screen) {
    case TITLE: title(); break;
    case PLAY: field(); break;
    case PAUSE: pauseScreen(); break;
    case SHOP: workshop(); break;
    case REPORT: report(); break;
    case GUIDE: guide(); break;
    }
}
