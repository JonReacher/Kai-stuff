// Training and a single editable case file. Map storage is separate from
// the campaign so a draft can be saved even if it is not playable yet.
enum { DRAFT=32, ENTRY=11*WIDTH+2 };
static int cursor,brush,repeatDelay;
static const char tools[]="#-|SCE02359";
static const char *const labels[]={
    "WALL","DOOR -","DOOR |","SUSPECT","WITNESS","CASE","CRATE",
    "DESK","COUCH","PLANT","LOCKER"
};
static int allowed(char c){
    if(c=='.'||c=='P'||(c>='0'&&c<='9')) return 1;
    for(int j=0;j<LEN(tools)-1;j++) if(c==tools[j]) return 1;
    return 0;
}
static void loadDraft(void){
    int valid=sram[DRAFT]=='B';
    for(int i=0;i<CELLS;i++){
        char c=sram[DRAFT+1+i];
        int x=i%WIDTH,y=i/WIDTH;
        if(!allowed(c)||(c=='P')!=(i==ENTRY)) valid=0;
        if((!x||!y||x==WIDTH-1||y==HEIGHT-1)&&c!='#') valid=0;
        custom[i]=c;
    }
    if(!valid) for(int i=0;i<CELLS;i++) custom[i]=missions[0].map[i];
    cursor=ENTRY+1;
    brush=repeatDelay=messageTime=0;
}
static void saveDraft(void){
    sram[DRAFT]=0;
    for(int i=0;i<CELLS;i++) sram[DRAFT+1+i]=custom[i];
    sram[DRAFT]='B';
}
static const char *validate(void){
    int actors=0,cases=0;
    u8 visited[CELLS];
    for(int i=0;i<CELLS;i++) visited[i]=0;
    int queue[CELLS],head=0,tail=0;
    static const int delta[]={-1,1,-WIDTH,WIDTH};
    queue[tail++]=ENTRY;
    visited[ENTRY]=1;
    while(head<tail){
        int i=queue[head++];
        for(int d=0;d<4;d++){
            int k=i+delta[d];
            if(visited[k]||(solid(custom[k])&&!door(custom[k]))) continue;
            visited[k]=1;
            queue[tail++]=k;
        }
    }
    for(int i=0;i<CELLS;i++){
        int actor=custom[i]=='S'||custom[i]=='C';
        actors+=actor;
        cases+=custom[i]=='E';
        if((actor||custom[i]=='E')&&!visited[i]) return "BLOCKED ROUTE";
    }
    if(cases!=1) return "PLACE ONE CASE";
    if(actors<1 || actors>LEN(people)) return "USE 1 TO 12 PEOPLE";
    return 0;
}
static void editor(void){
    display=MENU;
    rect(0,0,30,20,WHITE);
    int old=cursor,x=cursor%WIDTH,y=cursor/WIDTH;
    if((pressed&240)||!repeatDelay){
        x+=!!(keys&RIGHT)-!!(keys&LEFT);
        y+=!!(keys&DOWN)-!!(keys&UP);
        cursor=clamp(x,1,WIDTH-2)+WIDTH*clamp(y,1,HEIGHT-2);
        repeatDelay=(pressed&240)?14:4;
    }else repeatDelay--;
    if(pressed&L) brush=brush?brush-1:LEN(labels)-1;
    if(pressed&R) brush=(brush+1)%LEN(labels);
    if(((old!=cursor?keys:pressed)&(A|B)) && cursor!=ENTRY){
        char c=keys&B?'.':tools[brush];
        if(c=='E') for(int i=0;i<CELLS;i++) if(custom[i]=='E') custom[i]='.';
        custom[cursor]=c;
        messageTime=0;
    }
    if(pressed&START){
        const char *error=validate();
        if(!error){
            saveDraft();
            screen=BRIEF;
            return;
        }
        say(error,100);
    }
    if(pressed&SELECT){
        saveDraft();
        screen=ACADEMY;
        return;
    }
    text(1,0,STEEL,"L/R TOOL");
    text(10,0,GOLD,labels[brush]);
    text(20,0,AQUA,"START RUN");
    for(int i=0;i<CELLS;i++){
        char c=custom[i];
        int color=c=='#'?STEEL:c=='S'?RED:c=='C'?GREEN:c=='P'?WHITE:
            (door(c)||c=='E')?GOLD:c=='.'?STEEL:AQUA;
        if(c=='#') c='~';
        if(c>='0' && c<='9') c='&';
        put(4+i%WIDTH,2+i/WIDTH,c,i==cursor?SELECTED:color);
        if(i==cursor && (ticks&8)) put(4+i%WIDTH,2+i/WIDTH,'+',SELECTED);
    }
    if(messageTime){ messageTime--; center(17,RED,message); }
    else center(17,WHITE,"A DRAW  B ERASE  P ENTRY");
    center(19,STEEL,"SELECT SAVE AND RETURN");
}

static void academy(void){
    ribbon("ACADEMY");
    page=cycle(page,3);
    option(4,4,22,"FIELD GUIDE",page==0);
    option(4,7,22,"GUIDED DRILL",page==1);
    option(4,10,22,"MISSION EDITOR",page==2);
    center(14,AQUA,page==0?"CONTROLS AND SCORING":page==1?"PRACTICE WITH NO DAMAGE":"BUILD A CUSTOM CASE");
    center(18,WHITE,"A SELECT    B BACK");
    if(pressed&B) title();
    else if(pressed&(A|START)){
        level=0;
        if(page==0) screen=MANUAL;
        else if(page==1){
            mode=PRACTICE;
            for(int i=0;i<CELLS;i++){
                int x=i%WIDTH,y=i/WIDTH;
                custom[i]=x==0||x==WIDTH-1||y==0||y==HEIGHT-1||y==8||x==11?'#':'.';
                if(y==7 && x>2 && x<19) custom[i]='9';
            }
            custom[ENTRY]='P';
            custom[ENTRY+3]='C';
            custom[ENTRY+6]='E';
            custom[ENTRY+9]='|';
            custom[ENTRY+14]='S';
            deploy();
        }else{
            mode=CUSTOM;
            loadDraft();
            screen=EDITOR;
        }
    }
}
