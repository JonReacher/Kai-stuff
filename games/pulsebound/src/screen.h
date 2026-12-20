#ifdef GBA
#define PROMPT(cart, browser) cart
#else
#define PROMPT(cart, browser) browser
#endif
static void button(int y,int w,const char *s,int index) {
    int x=120-w/2, on=index==choice;
    bevel(x-2,y-2,w+4,23,INK);
    bevel(x,y,w,19,on?JADE:PLUM);
    bevel(x,y,w,17,on?LIME:EDGE);
    rect(x+2,y,w-4,1,on?GLOW:MIST);
    rect(x+2,y+16,w-4,1,on?LEAF:GRAPE);
    int left=120-textWidth(s,2)/2+(on?6:1);
    if(on) {
        int a=left-13+((frame>>3)&1);
        for(int i=0;i<5;i++) rect(a+i,y+4+i,1,9-i*2,INK);
    }
    print(left,y+5,s,on?INK:WHITE,2);
}
static void title(void) {
    backdrop(titleArt);
    static const u8 glints[][2]={{20,52},{79,18},{150,39},{176,8},{41,76},{9,45},{51,24},{225,74},{133,52}};
    for(int i=0;i<9;i++) {
        int k=(frame+19*i)&63;
        if(k<12) star(glints[i][0],glints[i][1],k<6?WHITE:LILAC);
    }
    for(int i=0;i<20;i++) {
        int t=(frame+i*23)&63;
        int x=120+(i&1?1:-1)*(15+(i*7)%31);
        int y=58-t;
        if(t<55) {
            int c=t>46?JADE:t>36?LEAF:LIME;
            if(i%4==1) star(x,y,c);
            else rect(x,y,1+(i%3==0),1+(i%3==0),c);
        }
    }
    int t=(frame>>2)&15;
    int bob=4+min(t,15-t)/2;
    for(int y=0;y<45;y++) for(int x=0;x<45;x++) {
        int c=gemArt[y*45+x];
        if(c) dot(x+98,y+bob,c);
    }
    button(96,98,sector?"CONTINUE":"START RUN",0);
    button(119,98,"UPGRADES",1);
    text(6,149,PROMPT("SELECT GUIDE","GUIDE"),MIST);
    if(wins) number(text(94,149,"RUN ",LIME),149,wins+1,LIME);
    if(best) number(text(164,149,"BEST ",MIST),149,best,GOLD);
    else text(210,149,"V1.0",MIST);
}
static void coin(int x,int y) {
    bevel(x,y,8,8,AMBER);
    bevel(x,y,8,7,GOLD);
    rect(x+3,y+1,2,5,OCHRE);
    rect(x+1,y+1,2,1,WHITE);
}
static void workshop(void) {
    backdrop(fieldArt);
    print(9,9,"UPGRADES",LIME,2);
    coin(173,8); number(186,9,bits,GOLD);
    for(int i=0;i<PERKS;i++) {
        int x=8+i%2*114,y=25+i/2*29,sel=choice==i;
        int full=perks[i]==limit[i];
        int c=full?LIME:bits>=cost(i)?GOLD:MIST;
        bevel(x,y,110,26,sel?LIME:EDGE);
        bevel(x+1,y+1,108,24,sel?EDGE:PANEL);
        print(x+5,y+5,perkName[i],sel?WHITE:PALE,2);
        if(!full) {
            coin(x+73,y+4); number(x+85,y+5,cost(i),c);
        } else text(x+85,y+5,"MAX",LIME);
        for(int j=0;j<limit[i];j++) rect(x+6+j*19,y+17,16,4,j<perks[i]?LIME:INK);
    }
    int full=perks[choice]==limit[choice];
    center(117,bought<0?(full?"ALREADY MAXED":"NEED MORE BITS"):bought?"UPGRADE INSTALLED":benefit[choice],
           bought<0?ROSE:bought?LIME:PALE,1);
    rect(0,135,240,25,DARK);
    text(9,144,"< BACK",MIST);
    text(74,144,PROMPT("A BUY","ENTER BUY"),WHITE);
    text(157,144,PROMPT("START PLAY >","SHIFT PLAY >"),LIME);
}
// Node silhouettes carry the same information as the palette.
static void icon(int x,int y,int type,int flash) {
    if(flash) {
        bevel(x-5,y-5,11,11,WHITE);
        return;
    }
    switch(type) {
    case CORE:
        circle(x,y,12,ROSE,1);
        bevel(x-9,y-9,19,19,WINE);
        bevel(x-8,y-8,17,17,ROSE);
        bevel(x-7,y-7,15,15,RED);
        bevel(x-6,y-4,13,9,INK);
        bevel(x-3,y-3,7,7,GOLD);
        rect(x-1,y-2,3,5,INK);
        dot(x-2,y-2,WHITE);
        break;
    case GREEN:
        rect(x-4,y-3,9,8,PINE);
        rect(x-4,y-4,9,8,LEAF);
        rect(x-4,y-4,7,7,LIME);
        rect(x-3,y-3,5,5,JADE);
        rect(x-2,y-2,3,3,GLOW);
        rect(x-4,y-4,6,1,WHITE);
        break;
    case CACHE:
        bevel(x-5,y-5,11,11,OCHRE);
        bevel(x-5,y-5,11,10,GOLD);
        bevel(x-4,y-4,9,8,AMBER);
        rect(x-1,y-3,3,6,CREAM);
        rect(x-3,y-5,5,1,WHITE);
        break;
    case SPLIT:
        for(int i=0;i<7;i++) {
            int a=6-i;
            rect(x-a,y-i,2*a+1,1,CYAN); rect(x-a,y+i,2*a+1,1,AZURE);
        }
        rect(x-3,y-1,7,3,NAVY);
        dot(x-2,y,WHITE); dot(x+2,y,WHITE);
        break;
    case ARMOR:
        bevel(x-6,y-6,13,13,GRAPE);
        bevel(x-6,y-6,13,11,LILAC);
        bevel(x-5,y-5,11,10,IRIS);
        bevel(x-4,y-4,9,8,PLUM);
        rect(x-2,y-2,5,4,LILAC);
        rect(x-4,y-6,7,1,WHITE);
        break;
    case CLOCK:
        bevel(x-5,y-5,11,11,OCEAN);
        bevel(x-5,y-5,11,10,ICE);
        rect(x,y-4,1,5,NAVY); rect(x,y,3,1,NAVY);
        break;
    case MINE:
        circle(x,y,8,RED,1);
        bevel(x-5,y-5,11,11,RED);
        bevel(x-4,y-4,9,9,WINE);
        for(int i=-3;i<=3;i++) {
            rect(x+i-1,y+i,3,1,ROSE);
            rect(x+i-1,y-i,3,1,ROSE);
        }
        dot(x,y,WHITE);
        break;
    }
}
static void guide(void) {
    backdrop(fieldArt);
    center(11,guidePage?"FIELD GUIDE   2/2":"FIELD GUIDE   1/2",LIME,2);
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
            icon(21,32+i*16,i,0);
            text(39,29+i*16,lines[i],WHITE);
        }
    }
    center(146,guidePage?PROMPT("A  CLOSE","CLOSE"):PROMPT("A  NEXT >","NEXT >"),LIME,1);
}
static void report(void) {
    backdrop(fieldArt);
    int won=cleared&&!sector;
    center(13,won?"RIFT SEALED!":cleared?"SECTOR CLEAR":"TIME UP",cleared?LIME:ROSE,2);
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
    center(16,"PAUSED",LIME,2);
    center(32,zone[sector],MIST,1);
    button(56,110,"RESUME",0);
    button(79,110,"FIELD GUIDE",1);
    button(102,110,"QUIT TO TITLE",2);
    center(138,muted?PROMPT("R  SOUND OFF","M  SOUND OFF"):PROMPT("R  SOUND ON","M  SOUND ON"),MIST,1);
}
static void hud(void) {
    rect(0,0,240,14,INK);
    rect(0,146,240,14,INK);
    int x=number(text(5,4,"S",MIST),4,sector+1,WHITE);
    rect(x+5,3,1,9,EDGE);
    if(!coreUp) {
        x=number(30,4,kills,LIME);
        number(text(x,4,"/",MIST),4,target(),PALE);
    } else {
        text(30,4,"CORE",ROSE);
        for(int i=0;i<CAP;i++) if(nodes[i].kind==CORE && nodes[i].hp) {
            rect(58,5,37,4,WINE);
            rect(58,5,1+36*nodes[i].hp/nodes[i].maxhp,4,ROSE);
        }
    }
    x=number(106,4,(timer+29)/30,timer<=150?ROSE:WHITE);
    text(x,4,"S",MIST);
    coin(191,3); number(203,4,earned,GOLD);
    if(chain && streak>1) number(text(8,150,"X",LILAC),150,streak,LILAC);
    text(charge==CHARGE?33:58,150,charge==CHARGE?PROMPT("A BURST","SPACE BURST"):"BURST",charge==CHARGE?LIME:WHITE);
    for(int i=0;i<CHARGE;i++)
        rect(104+i*9,151,7,5,i>=charge?EDGE:charge==CHARGE&&frame%16<8?GLOW:LIME);
}
static void field(void) {
    static const u8 *const scenes[]={fieldArt,reefArt,beltArt,peakArt,riftArt};
    backdrop(scenes[sector]);
    if(shockTime) {
        int r=shockTime>0?min(26,shockTime):26+shockTime*3;
        circle(shockX,shockY,26,ROSE,0);
        circle(shockX,shockY,r,RED,1);
        if(shockTime>0) {
            rect(shockX-1,shockY-5,3,7,ROSE);
            rect(shockX-1,shockY+4,3,2,ROSE);
        }
    }
    for(int i=0;i<CAP;i++) {
        Node *n=&nodes[i];
        if(!n->hp) continue;
        int x=n->x>>8,y=n->y>>8;
        icon(x,y,n->kind,n->flash);
        if(n->hp>1 || n->kind==CORE) {
            int w=n->kind==CORE?24:10,h=n->kind==CORE?14:8;
            rect(x-w/2,y+h,w,2,INK);
            rect(x-w/2,y+h,(n->hp*w+n->maxhp-1)/n->maxhp,1,n->kind==CORE?ROSE:LILAC);
        }
    }
    for(int i=0;i<RAYS;i++) if(rays[i].life) {
        Ray *r=&rays[i];
        int u=(r->x+r->u)/2+((frame+i*3)%9-4);
        int v=(r->y+r->v)/2+((frame+i*5)%11-5);
        line(r->x,r->y,u,v,GLOW); line(u,v,r->u,r->v,WHITE);
    }
    for(int i=0;i<DUST;i++) if(dust[i].life) {
        Particle *p=&dust[i];
        int size=1+(p->life>8);
        rect(p->x>>8,p->y>>8,size,size,p->color);
    }
    int x=px>>8,y=py>>8,r=radius();
    int c=stun?ROSE:ring?WHITE:LIME;
    if(burst) {
        circle(x,y,(12-burst)*20,WHITE,0);
        circle(x,y,(12-burst)*20+3,LIME,0);
    }
    if(ring) circle(x,y,(7-ring)*r/6,ring<3?LEAF:GLOW,0);
    circle(x,y,r,c,!ring);
    for(int i=-1;i<=1;i+=2) {
        rect(x-1,y+r*i-2,3,5,c); rect(x+r*i-2,y-1,5,3,c);
        rect(x-1,y+6*i-2,3,5,INK); rect(x+6*i-2,y-1,5,3,INK);
        rect(x,y+6*i-1,1,3,WHITE); rect(x+6*i-1,y,3,1,WHITE);
    }
    dot(x,y,c);
    for(int i=0;i<10;i++) if(labels[i].life) {
        Popup *p=&labels[i];
        int u=p->x-6,v=p->y-(18-p->life)/2;
        if(p->kind==MINE) text(u,v,"-2S",ROSE);
        else if(p->kind==CLOCK) text(u,v,"+2S",CYAN);
        else number(text(u,v,"+",GOLD),v,p->amount,GOLD);
    }
    hud();
    if(ticks<43||hint||shockTime>0) {
        bevel(51,17,138,13,INK);
        center(20,shockTime>0?"DODGE!":hint?"BREAK THE CORE":zone[sector],hint||shockTime>0?ROSE:LIME,1);
    }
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
