// Simulation runs in pixel coordinates. The floor plan uses 16px cells.
enum { ARMED, WITNESS, HANDS, CUFFS, SAFE, DEAD };
enum { LEAD, TEAM, GUNMAN, CIVILIAN, YIELD };
enum { MARK=40, ALARM, RESIST, MEDIC, SPARK, CASE, RESTRAINT, SIGHT, BODY, HIT, ALERT1 };
typedef struct { int x,y,dir; } Point;
typedef struct {
    Point pos;
    int state, nerve, aim, stun, pace, dx, dy, known;
} Person;

static char area[CELLS];
static u8 detail[CELLS];
static u8 lit[CELLS];
static Point hero,team[3],trail[64];
static Person people[12];
static int total,hp,bag,gun,rounds[2],cool,reload,bangs,caseAt,caseTaken;
static int hold,cover,support,history,steps,clock,shout,injury,burst,fx,fy;
static int mirrorX,mirrorY,mirrorTime,mirrorDoor,lastX,lastY,lastMirror,shadeRow;
static int remaining,arrests,rescues,losses,points,failed,shots;
static const char *message,*reason;
static int messageTime;
static const int vx[]={1,0,-1,0},vy[]={0,1,0,-1};
static const int capacity[]={6,12};

static int cell(int x,int y){ return (y>>4)*WIDTH+(x>>4); }
static int cx(int i){ return (i%WIDTH)*16+8; }
static int cy(int i){ return (i/WIDTH)*16+8; }
static int door(char c){ return c=='-'||c=='|'; }
static int solid(char c){ return c=='#'||door(c)||(c>='0'&&c<='9'); }
static int openAt(int x,int y){ return !solid(area[cell(x,y)]); }
static int square(int x){ return x*x; }
static int dist(int x,int y){ return square(x-hero.x)+square(y-hero.y); }
static int freeAt(int x,int y){
    return openAt(x-4,y-4)&&openAt(x+4,y-4)&&openAt(x-4,y+4)&&openAt(x+4,y+4);
}
static void say(const char *s,int n){ message=s; messageTime=n; }

// Integer grid traversal. A diagonal cannot slip between two touching walls.
static int sight(int x,int y,int u,int v){
    int dx=absval(u-x),dy=absval(v-y);
    int sx=u>x?1:-1,sy=v>y?WIDTH:-WIDTH;
    int ax=(u>x?16-(x&15):x&15)*dy,ay=(v>y?16-(y&15):y&15)*dx;
    int i=cell(x,y),end=cell(u,v);
    int cols=absval((u>>4)-(x>>4)),rows=absval((v>>4)-(y>>4));
    while(i!=end){
        if(ax==ay && cols && rows){
            cols--; rows--;
            if(solid(area[i+sx])&&solid(area[i+sy])) return 0;
            i+=sx+sy;
            ax+=16*dy;
            ay+=16*dx;
        }else if(!rows || (cols && ax<ay)){
            cols--;
            i+=sx;
            ax+=16*dy;
        }else{
            rows--;
            i+=sy;
            ay+=16*dx;
        }
        if(i==end) return 1;
        if(solid(area[i])) return 0;
    }
    return 1;
}
static int see(int x,int y){ return sight(hero.x,hero.y,x,y); }
static int visible(int x,int y){
    return see(x,y)||(mirrorTime && sight(mirrorX,mirrorY,x,y));
}
static int near(int x,int y){
    return dist(x,y)<=22*22 && see(x,y);
}
static int facing(int x,int y){
    return (x-hero.x)*vx[hero.dir]+(y-hero.y)*vy[hero.dir];
}
static int face(int dx,int dy){
    return absval(dx)>absval(dy)?(dx>0?0:2):(dy>0?1:3);
}

// 64x32 text backgrounds are arranged as two horizontal screen blocks.
static void tile(int block,int x,int y,int id,int stride){
    u16 *ptr=BLOCK(block+(x>>4))+(x&15)*2+y*64;
    ptr[0]=id; ptr[1]=id+stride;
    ptr[32]=id+stride*2; ptr[33]=id+stride*3;
}
static void floorTile(int i){
    int x=i%WIDTH,y=i/WIDTH;
    char c=area[i];
    int n;
    if(c=='#'){
        n=24+(x>0 && area[i-1]=='#')+2*(y>0 && area[i-WIDTH]=='#')+
            4*(x<WIDTH-1 && area[i+1]=='#')+8*(y<HEIGHT-1 && area[i+WIDTH]=='#');
    }else if(door(c)) n=40+(c=='|');
    else if(c=='='||c==':') n=42+(c==':');
    else if(c>='0'&&c<='9') n=44+c-'0';
    else if(detail[i]) n=detail[i];
    else n=missions[level].floor*4+solid(area[i-WIDTH])+2*solid(area[i-1]);
    tile(28,x,y,4*n,1);
}
static void shade(void){
    int x=hero.x>>3,y=hero.y>>3;
    // Refresh a few rows per frame. Actor visibility always uses an
    // exact ray, independent of this cosmetic background layer.
    if(shadeRow>=HEIGHT){
        if(lastX==x && lastY==y && lastMirror==!!mirrorTime) return;
        lastX=x; lastY=y; lastMirror=!!mirrorTime;
        shadeRow=0;
    }
    int first=shadeRow;
    shadeRow=clamp(first+3,0,HEIGHT);
    for(int j=first;j<shadeRow;j++) for(int k=0;k<WIDTH;k++){
        int i=k+j*WIDTH;
        int seen=area[i]=='#'||visible(k*16+8,j*16+8);
        if(seen!=lit[i]){
            tile(26,k,j,seen?349:348,0);
            lit[i]=seen;
        }
    }
}
// Cosmetic variations are stable for each address and never affect collision.
static void decorate(void){
    int style=missions[level].floor;
    for(int i=0;i<CELLS;i++){
        detail[i]=0;
        if(area[i]=='P') detail[i]=69+style;
        if(area[i]!='.') continue;
        int r=(i*83+level*31)%101;
        if(r<3) detail[i]=63+style;
        else if(r<5) detail[i]=75+style;
        else if(i<2*WIDTH && i%5<3) detail[i]=81+style;
    }
    if(style==2 || style==5) return;
    int rugs=0;
    for(int y=2;y<HEIGHT-2;y++) for(int x=2;x<WIDTH-2;x++){
        int i=y*WIDTH+x,can=1;
        if((i+level)%3) continue;
        for(int dy=-1;dy<=1;dy++) for(int dx=-1;dx<=1;dx++){
            int k=i+dx+dy*WIDTH;
            if(solid(area[k])||area[k]=='P'||detail[k]) can=0;
        }
        if(!can) continue;
        for(int dy=-1;dy<=1;dy++) for(int dx=-1;dx<=1;dx++)
            detail[i+dx+dy*WIDTH]=58+dx+dy*3;
        if(++rugs==2) return;
        y+=2;
        break;
    }
}

static void spawn(int i,int type){
    Person *p=&people[total++];
    p->pos=(Point){cx(i),cy(i),2};
    p->state=type;
    p->nerve=1+(total+level)%3+(level>=10);
    p->aim=p->stun=p->known=0;
    p->pace=64+(i*37)%64;
    p->dx=p->dy=0;
}
static void deploy(void){
    DISPLAY=BLANK;
    display=FIELD;
    dma(VRAM,map_tiles,sizeof(map_tiles));
    fill(VRAM+349*32,32,0);
    total=steps=history=clock=hold=cover=gun=support=0;
    arrests=rescues=losses=caseTaken=failed=shots=0;
    messageTime=mirrorTime=shout=injury=burst=cool=reload=0;
    lastX=-1;
    hp=mode==IRON?3:5;
    bangs=mode==IRON?1:3;
    bag=3;
    rounds[0]=capacity[0]; rounds[1]=capacity[1];
    for(int i=0;i<CELLS;i++){
        char c=mode>=PRACTICE?custom[i]:missions[level].map[i];
        area[i]=c;
        if(c=='P') hero=(Point){cx(i),cy(i),0};
        if(c=='E') caseAt=i;
        if(c=='S'||c=='C') spawn(i,c=='S'?ARMED:WITNESS);
        lit[i]=2;
    }
    if(mode==SHUFFLE){
        for(int i=0;i<total;i++){
            int j=random16()%(i+1);
            Point tmp=people[i].pos;
            people[i].pos=people[j].pos;
            people[j].pos=tmp;
        }
    }
    remaining=total;
    for(int i=0;i<64;i++){
        trail[i]=(Point){hero.x-clamp(i,0,16),hero.y+clamp(i-16,0,16),0};
        if(i>32) trail[i].x+=clamp(i-32,0,16);
        if(!freeAt(trail[i].x,trail[i].y)) trail[i]=hero;
    }
    for(int i=0;i<3;i++) team[i]=trail[16*(i+1)];
    decorate();
    for(int i=0;i<CELLS;i++) floorTile(i);
    shadeRow=HEIGHT;
    do shade(); while(shadeRow<HEIGHT);
    screen=PLAY;
    say("METRO PD / MOVE IN",48);
    tone(1750,0x8200);
}
static void finish(const char *why){
    screen=REPORT;
    failed=why!=0;
    reason=why;
    int maxhp=mode==IRON?3:5;
    points=clamp(90+10*caseTaken-16*losses-4*(maxhp-hp)-clamp(shots,0,10),0,100);
    if(failed) points=0;
    else if(mode==STORY){
        if(points>sram[4+level]) sram[4+level]=points;
        if(level==unlocked && level+1<LEN(missions)) sram[3]=++unlocked;
    }
    tone(failed?850:1930,0xa400);
}
static void comply(Person *p){
    p->state=HANDS;
    p->aim=0;
    say("HANDS UP / B TO CUFF",45);
    tone(1830,0x8200);
}
static int nearbyDoor(void){
    int best=9999,found=-1;
    int here=cell(hero.x,hero.y);
    for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){
        int i=here+y*WIDTH+x;
        if(!door(area[i])) continue;
        int u=cx(i),v=cy(i);
        int d=dist(u,v)-facing(u,v)*6;
        if(near(u,v)&&d<best){ best=d; found=i; }
    }
    return found;
}
static void openDoor(int i){
    area[i]=area[i]=='-'?'=':':';
    lastX=-1;
    mirrorTime=0;
    floorTile(i);
    noise(0x45);
    say("DOOR OPEN / B SHOUT",25);
}
static int companion(Point pos,int range){
    for(int i=0;i<3;i++){
        Point p=team[i];
        if(square(p.x-pos.x)+square(p.y-pos.y)<range*range &&
            sight(p.x,p.y,pos.x,pos.y)) return i;
    }
    return -1;
}
static int nearbyPerson(void){
    for(int i=0;i<total;i++){
        Person *p=people+i;
        if((p->state==HANDS||p->state==WITNESS)&&near(p->pos.x,p->pos.y)) return i;
    }
    return -1;
}
static int byCase(void){ return !caseTaken && near(cx(caseAt),cy(caseAt)); }
static void interact(void){
    int who=nearbyPerson(),d=nearbyDoor();
    if(who>=0){
        Person *p=&people[who];
        if(p->state==HANDS){
            p->state=CUFFS;
            arrests++;
            say("SUSPECT IN CUSTODY",42);
        }else{
            p->state=SAFE;
            rescues++;
            say("WITNESS EVACUATED",42);
        }
        tone(1890,0x8100);
        remaining--;
    }else if(byCase()){
        caseTaken=1;
        say("EVIDENCE SECURED / +10",45);
        tone(1950,0x9200);
    }else if(d>=0){
        openDoor(d);
    }else if(!shout){
        shout=20;
        say("POLICE! DROP IT!",18);
        tone(1250,0x9200);
        for(int i=0;i<total;i++){
            Person *p=&people[i];
            int x=p->pos.x,y=p->pos.y;
            if(p->state==ARMED && dist(x,y)<96*96 && see(x,y)){
                p->nerve-=1+(companion(p->pos,80)>=0);
                if(p->nerve<=0 || p->stun) comply(p);
                else say("RESISTING / SHOUT AGAIN",18);
            }
        }
    }
}
// Assisted aim stays in the selected direction. The first person in the
// sight line intercepts the shot, including a witness or unarmed suspect.
static int target(void){
    int best=200,id=-1;
    int top=clamp(hero.y-80,0,HEIGHT*16-160);
    for(int i=0;i<total;i++){
        Person *p=&people[i];
        if(p->state>HANDS) continue;
        int x=p->pos.x,y=p->pos.y,d=facing(x,y);
        int side=absval((x-hero.x)*vy[hero.dir]-(y-hero.y)*vx[hero.dir]);
        if(y-top>=16 && y-top<144 && d>=0 && d<best && d<(gun?142:102) && side<=7+d/5 && see(x,y)){
            best=d;
            id=i;
        }
    }
    return id;
}
static void fire(void){
    if(cool||reload) return;
    cool=gun?9:24;
    shots++;
    if(!--rounds[gun]) reload=60;
    noise(gun?0x23:0x53);
    burst=5;
    fx=hero.x+12*vx[hero.dir]; fy=hero.y+12*vy[hero.dir];
    int t=target();
    if(t<0) return;
    Person *p=&people[t];
    fx=p->pos.x; fy=p->pos.y;
    if(p->state!=ARMED){ finish("UNLAWFUL USE OF FORCE"); return; }
    if(gun){
        p->state=DEAD;
        remaining--; losses++;
        if(level==19) finish("A SUSPECT WAS KILLED");
        else say("LETHAL FORCE / -16",42);
    }else comply(p);
}

static void command(void){
    int d=nearbyDoor();
    if(pressed&LEFT){
        hold=!hold;
        if(!hold){
            // Rejoin along the recent trail when recalled.
            for(int i=0;i<3;i++) team[i]=trail[(history+16*(i+1))&63];
        }
        say(hold?"TEAM / HOLD POSITION":"TEAM / FOLLOW ME",55);
    }else if(pressed&RIGHT){
        cover=!cover;
        say(cover?"COVER ON / AUTO BEANBAG":"COVER OFF / HOLD FIRE",55);
    }else if(pressed&UP){
        if(!bangs){ say("NO FLASHBANGS LEFT",40); return; }
        if(d>=0) openDoor(d);
        bangs--;
        noise(0x16);
        burst=12;
        fx=hero.x; fy=hero.y;
        say("FLASH / SHOUT NOW",55);
        for(int i=0;i<total;i++){
            Person *p=&people[i];
            if(p->state==ARMED && dist(p->pos.x,p->pos.y)<110*110 && see(p->pos.x,p->pos.y)){
                p->stun=150;
                p->aim=0;
            }
        }
    }else if(pressed&DOWN){
        if(d<0){ say("GET CLOSE TO A DOOR",42); return; }
        int vertical=area[d]=='|';
        mirrorX=cx(d)+(vertical?(hero.x<cx(d)?16:-16):0);
        mirrorY=cy(d)+(vertical?0:(hero.y<cy(d)?16:-16));
        if(!openAt(mirrorX,mirrorY)){ say("VIEW BLOCKED",40); return; }
        mirrorDoor=d; mirrorTime=180;
        lastX=-1;
        say("MIRROR / B OPEN",45);
    }
}

static int aimTime(void){ return 85-level*2-(mode==IRON?12:0); }
static void threats(void){
    for(int i=0;i<total;i++){
        Person *p=people+i;
        if(p->state!=ARMED) continue;
        int x=p->pos.x,y=p->pos.y;
        if(p->stun){ p->stun--; continue; }
        int screenY=y-clamp(hero.y-80,0,HEIGHT*16-160);
        if(screenY<22||screenY>139||dist(x,y)>96*96||!see(x,y)){
            p->aim=0;
            // Patrol one clear tile at a time until an officer is spotted.
            if((p->pace&127)==0){
                int dir=random16()&3;
                p->dx=vx[dir]; p->dy=vy[dir];
                int nx=x+p->dx*16,ny=y+p->dy*16;
                if(!openAt(nx,ny)||cell(nx,ny)==caseAt) p->dx=p->dy=0;
                for(int k=0;k<total;k++)
                    if(k!=i && square(people[k].pos.x-nx)+square(people[k].pos.y-ny)<22*22)
                        p->dx=p->dy=0;
            }
            if((p->pace&127)<48 && (p->pace&127)%3==0){
                if(freeAt(x+p->dx,y+p->dy)){
                    p->pos.x+=p->dx; p->pos.y+=p->dy;
                }
            }
            p->pace++;
            continue;
        }
        p->pos.dir=face(hero.x-x,hero.y-y);
        if(!p->aim) tone(1520,0x5200);
        p->aim++;
        if(cover && bag && !support && p->aim>15 && companion(p->pos,92)>=0){
            comply(p);
            support=52;
            bag--;
            shots++;
            burst=5; fx=x; fy=y;
            say("COVER / SUSPECT DISARMED",42);
        }else if(p->aim>=aimTime()){
            p->aim=12;
            if(injury) continue;
            hp--;
            injury=35;
            noise(0x34);
            say("HIT! BREAK SIGHT",28);
            if(hp<=0){ finish("OFFICER DOWN"); return; }
        }
    }
}
static void move(void){
    int dx=!!(keys&RIGHT)-!!(keys&LEFT),dy=!!(keys&DOWN)-!!(keys&UP);
    if(!dx && !dy) return;
    if(!(keys&L)) hero.dir=face(dx,dy);
    if(dx && dy && (clock&3)==0) return;
    int x=hero.x,y=hero.y;
    if(freeAt(x+dx,y)) hero.x+=dx;
    if(freeAt(hero.x,y+dy)) hero.y+=dy;
    if(hero.x==x && hero.y==y) return;
    steps++;
    history=(history+63)&63;
    trail[history]=hero;
    if(!hold) for(int i=0;i<3;i++) team[i]=trail[(history+16*(i+1))&63];
    if(mirrorTime && !near(cx(mirrorDoor),cy(mirrorDoor))) mirrorTime=0;
}

static void sprite(int x,int y,int id){
    obj(x-scrollX-8,y-scrollY-8,id);
}
static void officer(Point p,int kind,int step){
    sprite(p.x,p.y,kind*8+p.dir*2+step);
}
static void hud(void){
    rect(0,0,30,2,WHITE);
    rect(0,18,30,2,WHITE);
    for(int j=0;j<(mode==IRON?3:5);j++) put(j+1,1,'%',j<hp?(hp<2?RED:AQUA):STEEL);
    text(7,1,gun?RED:GOLD,gun?"CAR":"BAG");
    if(reload) text(11,1,ORANGE,"..");
    else number(11,1,WHITE,rounds[gun],2);
    text(14,1,STEEL,"FB");
    number(16,1,GOLD,bangs,1);
    text(18,1,STEEL,"LEFT");
    number(23,1,WHITE,remaining,2);
    text(26,1,caseTaken?AQUA:STEEL,caseTaken?"E+":"E-");
    const char *tip;
    int who=nearbyPerson();
    if(who>=0) tip=people[who].state==WITNESS?"B RESCUE":"B CUFF";
    else if(byCase()) tip="B TAKE EVIDENCE";
    else if(nearbyDoor()>=0) tip=mirrorTime?"MIRROR / B OPEN":"B OPEN / R ORDERS";
    else if(messageTime) tip=message;
    else if(mirrorTime) tip="MIRROR / B OPEN";
    else if(reload) tip="RELOADING";
    else tip="B SHOUT / R ORDERS";
    if(mode==PRACTICE){
        if(!rescues) tip="B RESCUE AT GREEN +";
        else if(!caseTaken) tip="B TAKE YELLOW CASE";
        else if(nearbyDoor()>=0) tip=mirrorTime?"B OPEN DOOR":"R DOWN / MIRROR";
        else if(door(area[11*WIDTH+11])) tip="MOVE TO GOLD DOOR";
        else if(people[1].state==ARMED) tip="B SHOUT AT RED";
        else tip="MOVE CLOSE / B CUFF";
    }
    text(1,18,injury?RED:WHITE,tip);
    if(length(tip)<=21){
        text(23,18,hold?GOLD:AQUA,hold?"HOLD":"MOVE");
        if(cover) number(28,18,bag?GREEN:RED,bag,1);
    }
}
static void field(void){
    display=FIELD;
    scrollX=clamp(hero.x-120,0,WIDTH*16-240);
    scrollY=clamp(hero.y-80,0,HEIGHT*16-160);
    shade();
    hud();
    if(injury>29) flash=injury-28;
    if(burst>5) flash=(burst-5)*2;
    if(burst && burst<=5) sprite(fx,fy,SPARK);
    sprite(hero.x,hero.y-scrollY<30 ? hero.y+15 : hero.y-10,MARK);
    int t=target();
    if(t>=0) sprite(people[t].pos.x,people[t].pos.y,SIGHT);
    else sprite(hero.x+22*vx[hero.dir],hero.y+22*vy[hero.dir],SIGHT);
    if(!injury || !(clock&2)) officer(hero,LEAD,(steps>>3)&1);
    for(int i=0;i<total;i++){
        Person *p=people+i;
        int x=p->pos.x,y=p->pos.y;
        if(p->state==SAFE||!visible(x,y)) continue;
        p->known=1;
        if(p->state==CUFFS) sprite(x,y,RESTRAINT);
        else if(p->state==DEAD) sprite(x,y,BODY);
        else{
            int iconY=y-scrollY<30?y+13:y-10;
            if(p->state==WITNESS) sprite(x,iconY,MEDIC);
            if(p->state==ARMED && (p->stun || p->aim))
                sprite(x,iconY,p->stun?RESIST:ALERT1+p->aim*4/aimTime());
            officer(p->pos,p->state==ARMED?GUNMAN:p->state==HANDS?YIELD:CIVILIAN,
                p->state==ARMED&&(p->pace&127)<48?((p->pace>>3)&1):0);
        }
    }
    if(!caseTaken && visible(cx(caseAt),cy(caseAt))) sprite(cx(caseAt),cy(caseAt),CASE);
    for(int i=0;i<3;i++) officer(team[i],TEAM,hold?0:(steps>>3)&1);
}
static void update(void){
    if(pressed&START){ screen=PAUSE; field(); return; }
    if(pressed&R){
        if(pressed&(LEFT|RIGHT|UP|DOWN)) command();
        else screen=ORDERS;
        field();
        return;
    }
    clock++;
    if(cool) cool--;
    if(injury) injury--;
    if(support) support--;
    if(shout) shout--;
    if(mirrorTime) mirrorTime--;
    if(messageTime) messageTime--;
    if(burst) burst--;
    if(reload && !--reload){ rounds[gun]=capacity[gun]; tone(1740,0x5100); }
    if((pressed&SELECT)&&!reload && mode!=PRACTICE){
        gun^=1;
        say(gun?"CARBINE / LETHAL":"BEANBAG / LESS LETHAL",42);
        tone(1620,0x8100);
    }
    move();
    if(pressed&B) interact();
    else if((pressed&A)||((keys&A)&&gun)) fire();
    if(screen!=PLAY) return;
    if(!remaining && (mode!=PRACTICE || caseTaken)){ finish(0); return; }
    if(mode!=PRACTICE) threats();
    if(screen==PLAY) field();
}
static void orders(void){
    field();
    rect(3,4,24,12,WHITE);
    text(5,5,STEEL,"TEAM  /  COMMAND");
    text(5,7,GOLD,"UP    FLASH ENTRY");
    text(5,9,AQUA,hold?"LEFT  FOLLOW ME":"LEFT  HOLD HERE");
    text(5,11,AQUA,cover?"RIGHT HOLD FIRE":"RIGHT COVER ME");
    text(5,13,GOLD,"DOWN  DOOR MIRROR");
    if((pressed&(LEFT|RIGHT|UP|DOWN))||!(keys&R)||(pressed&B)){
        if(!(pressed&B)) command();
        screen=PLAY;
    }
}
