static void ribbon(const char *label){
    display=MENU;
    rect(0,0,30,20,WHITE);
    rect(0,0,30,1,MINT);
    text(1,0,MINT,label);
    text(23,0,MINT,"MTU 98");
    for(int x=1;x<29;x++) put(x,17,'_',STEEL);
}
static void option(int x,int y,int w,const char *s,int active){
    if(active) rect(x,y,w,1,SELECTED);
    text(x+1,y,active?SELECTED:STEEL,s);
    if(active) put(x,y,'@'+128,SELECTED);
}
static void home(void){
    display=TITLE_BG;
    static const char *const opts[]={"CAMPAIGN","INSTANT OPS","IRONMAN","ACADEMY"};
    choice=cycle(choice,LEN(opts));
    for(int i=0;i<4;i++) option(1,12+i*2,12,opts[i],i==choice);
    for(int i=0;i<4;i++){
        put(1+i,10,'_',ticks&16?RED:WHITE);
        put(8+i,10,'_',ticks&16?WHITE:AQUA);
    }
    if(pressed&(A|START)){
        mode=choice; page=0;
        if(choice==3) screen=ACADEMY;
        else if(mode==IRON){
            level=streak=0;
            screen=BRIEF;
        }else{
            level=mode==SHUFFLE?(int)random16()%LEN(missions):unlocked;
            screen=FILES;
        }
    }
}

static void files(void){
    ribbon(mode==SHUFFLE?"INSTANT OPS":"CAMPAIGN / CASE FILES");
    int count=mode==SHUFFLE?LEN(missions):unlocked+1;
    if(pressed&(LEFT|RIGHT)){
        int offset=(pressed&RIGHT)?10:-10;
        level=clamp(level+offset,0,count-1);
    }else level=cycle(level,count);
    if(mode==SHUFFLE && (pressed&SELECT)) level=random16()%LEN(missions);
    int start=level/10*10;
    text(2,2,STEEL,"NO  LOCATION");
    text(24,2,STEEL,mode==STORY?"BEST":"MIX");
    for(int i=0;i<10;i++){
        int n=start+i,y=i+4;
        int c=level==n?SELECTED:n>=count?STEEL:WHITE;
        if(level==n) rect(1,y,28,1,SELECTED);
        number(2,y,c,n+1,2);
        text(6,y,c,n>=count?"LOCKED":missions[n].name);
        if(mode==STORY && sram[4+n]) number(24,y,c,sram[4+n],3);
        else if(mode==SHUFFLE) text(25,y,c,"?");
    }
    center(15,AQUA,mode==SHUFFLE?"SELECT / RANDOM FILE":"UP DOWN / SELECT FILE");
    center(18,WHITE,"A BRIEFING    B BACK");
    if(pressed&(A|START)) screen=BRIEF;
    if(pressed&B) title();
}
static void guide(void){
    static const char *const lessons[][7]={
        {"01 / ON SCENE","MOVE WITH THE D PAD.","YOU HAVE A TEAL ARROW.","GOLD DOORS OPEN WITH B.","HOLD R AND PRESS DOWN","TO LOOK UNDER A DOOR.","START SHOWS THE MAP."},
        {"02 / RULES OF ENGAGEMENT","RED SUSPECTS CAN FIRE.","TAP B TO SHOUT. REPEAT","UNTIL HANDS GO UP.","WALK CLOSE AND PRESS B","TO CUFF OR RESCUE.","A GREEN + MEANS CIVILIAN."},
        {"03 / EQUIPMENT","A FIRES A BEANBAG.","HOLD L TO LOCK FACING.","SELECT SWITCHES TO A","LETHAL CARBINE. AVOID","CIVILIANS. EMPTY WEAPONS","RELOAD AUTOMATICALLY."},
        {"04 / TEAM ORDERS","HOLD R AND TAP A DIRECTION.","UP OPENS AND FLASHES.","DOWN USES THE MIRROR.","LEFT HOLDS OR REGROUPS.","RIGHT TOGGLES TEAM COVER.","COVER HAS THREE SHOTS."},
        {"05 / TOP MARKS","FIND THE YELLOW CASE","BEFORE THE LAST ARREST","OR RESCUE. B PICKS IT UP.","AVOID SHOTS AND INJURIES.","STAY CLOSE TO YOUR TEAM","FOR STRONGER SHOUTS."},
        {"06 / OPERATIONS","CAMPAIGN SAVES RECORDS.","INSTANT OPS SHUFFLES","SUSPECTS AND CIVILIANS.","IRONMAN GIVES THREE HP","AND ONE FLASH PER CASE.","ONE LOSS ENDS THE RUN."},
    };
    page=cycle(page,LEN(lessons));
    ribbon("FIELD GUIDE");
    for(int j=0;j<7;j++) text(1,2+2*j,j?WHITE:GOLD,lessons[page][j]);
    text(2,18,AQUA,"< > PAGE");
    text(21,18,WHITE,"B BACK");
    if(pressed&A) page=(page+1)%LEN(lessons);
    if(pressed&(B|START)){ page=0; screen=ACADEMY; }
}
static void caseHeader(const char *titleText){
    ribbon(titleText);
    number(1,2,GOLD,level+1,2);
    text(4,2,WHITE,mode==CUSTOM?"CUSTOM CASE":mode==PRACTICE?"GUIDED DRILL":missions[level].name);
}
static void brief(void){
    caseHeader(mode==CUSTOM?"MISSION EDITOR":mode==IRON?"IRONMAN / ONE LIFE":mode==STORY?"INCIDENT BRIEF":"INSTANT OPS / MIXED");
    const Mission *m=missions+level;
    text(1,4,AQUA,mode==CUSTOM?"CUSTOM FLOOR PLAN":m->dispatch);
    const char *map=mode==CUSTOM?custom:m->map;
    int suspects=0,civs=0;
    for(int i=0;i<CELLS;i++){
        suspects+=map[i]=='S';
        civs+=map[i]=='C';
    }
    text(1,6,RED,"SUSPECTS");
    number(11,6,WHITE,suspects,2);
    text(15,6,GOLD,"CIVILIANS");
    number(26,6,WHITE,civs,2);
    text(1,8,WHITE,level==19?"ALL SUSPECTS MUST LIVE.":"SECURE EVERYONE ON SITE.");
    text(1,9,WHITE,"BONUS / COLLECT THE CASE.");
    text(1,11,STEEL,"B  OPEN / SHOUT / SECURE");
    text(1,12,STEEL,"A  BEANBAG    L  AIM LOCK");
    text(1,13,STEEL,"R  ORDERS   START  MAP");
    text(1,15,GOLD,mode==IRON?"FAILURE ENDS YOUR RUN":"NO SHOTS FOR A PERFECT 100");
    center(18,SELECTED," A DEPLOY ");
    text(22,18,WHITE,"B BACK");
    if(pressed&(A|START)) deploy();
    if(pressed&B){
        if(mode==CUSTOM) screen=EDITOR;
        else if(mode==IRON) title();
        else screen=FILES;
    }
}
static void pauseMap(void){
    ribbon("PAUSED / FLOOR PLAN");
    for(int i=0;i<CELLS;i++){
        int x=4+i%WIDTH,y=2+i/WIDTH;
        char c=area[i];
        if(c=='#') put(x,y,'~',STEEL);
        else if(door(c)) put(x,y,'~',GOLD);
        else if(solid(c)) put(x,y,'&',STEEL);
        else if(i==caseAt && !caseTaken) put(x,y,'E',GOLD);
        else put(x,y,'.',lit[i]?AQUA:STEEL);
    }
    for(int j=0;j<total;j++){
        Person *p=&people[j];
        if(p->state>=CUFFS||!p->known) continue;
        put(4+p->pos.x/16,2+p->pos.y/16,p->state==WITNESS?'+':'!',p->state==ARMED?RED:GREEN);
    }
    put(4+hero.x/16,2+hero.y/16,'^',WHITE);
    center(16,AQUA,"E CASE  + RESCUE  ! SUSPECT");
    center(18,WHITE,mode==CUSTOM?"START RESUME  SELECT EDIT":"START RESUME  SELECT EXIT");
    if(pressed&(START|B)) screen=PLAY;
    else if(pressed&SELECT){
        if(mode==CUSTOM) screen=EDITOR;
        else title();
    }
}
static void report(void){
    caseHeader("AFTER ACTION");
    center(4,failed?RED:AQUA,failed?reason:"SCENE SECURED");
    text(2,6,STEEL,"RESCUED"); number(12,6,WHITE,rescues,2);
    text(2,8,STEEL,"ARRESTS"); number(12,8,WHITE,arrests,2);
    text(2,10,STEEL,"KILLED"); number(12,10,losses?RED:WHITE,losses,2);
    text(16,6,STEEL,"SHOTS"); number(25,6,WHITE,clamp(shots,0,999),3);
    text(16,8,STEEL,"HP"); number(26,8,WHITE,hp,2);
    text(16,10,STEEL,"CASE"); text(25,10,caseTaken?AQUA:STEEL,caseTaken?"YES":"NO");
    rect(2,13,26,1,SELECTED);
    text(3,13,SELECTED,"SCORE");
    number(9,13,SELECTED,points,3);
    text(18,13,SELECTED,"RANK");
    put(25,13,128+(failed?'F':points==100?'S':points>=90?'A':points>=75?'B':'C'),SELECTED);
    if(mode==IRON){
        text(3,15,GOLD,"RUN TOTAL");
        number(15,15,WHITE,streak+points,4);
    }else if(!failed && points==100) center(15,AQUA,"PERFECT / NO SHOTS FIRED");
    if(mode>=PRACTICE){
        text(2,18,GOLD,"A RETRY");
        text(18,18,WHITE,mode==CUSTOM?"B EDIT":"B ACADEMY");
        if(pressed&B) screen=mode==CUSTOM?EDITOR:ACADEMY;
        else if(pressed&(A|START)) deploy();
        return;
    }
    text(2,18,GOLD,failed?(mode==IRON?"A NEW RUN":"A RETRY"):mode==SHUFFLE?"A REMIX":"A NEXT");
    text(18,18,WHITE,"B MENU");
    if(pressed&B) title();
    else if(pressed&(A|START)){
        if(failed){
            if(mode==IRON) level=streak=0;
            screen=BRIEF;
        }else if(mode==SHUFFLE) deploy();
        else{
            if(mode==IRON) streak+=points;
            if(level+1==LEN(missions)) screen=END;
            else{ level++; screen=BRIEF; }
        }
    }
}
static void credits(void){
    ribbon("METRO PD / CLOSED");
    center(4,GOLD,"END OF WATCH");
    center(7,WHITE,"THE CHIEF IS IN CUSTODY.");
    center(9,WHITE,"ALL UNITS STAND DOWN.");
    center(12,AQUA,mode==IRON?"IRONMAN COMPLETE":"CAMPAIGN COMPLETE");
    int score=streak;
    if(mode!=IRON) for(int i=0;i<LEN(missions);i++) score+=sram[4+i];
    number(10,14,GOLD,score,4);
    text(15,14,STEEL,"/2000");
    center(18,WHITE,"A MAIN MENU");
    if(pressed&(A|B|START)) title();
}
