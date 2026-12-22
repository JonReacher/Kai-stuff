#include "booth.h"

static void tone(void) {
    HW(0x4000068)=0x8180;
    HW(0x400006c)=0x86fe;
}
int wait_key(void) {
    int last=G.keys, key, pressed;
    u32 entropy=G.entropy;
    do {
        key=~HW(0x4000130)&1023;
        pressed=key&~last;
        last=key;
        entropy++;
    } while(!pressed);
    G.keys=key;
    G.entropy=entropy;
    tone();
    return pressed;
}
void present(void) {
    while(HW(0x4000006)>=160) {}
    while(HW(0x4000006)<160) {}
    *(volatile u32 *)0x40000d4=(u32)SCREEN;
    *(volatile u32 *)0x40000d8=0x6000000;
    *(volatile u32 *)0x40000dc=0x84004b00;
    __asm__ volatile("nop\n nop":::"memory");
    HW(0x4000000)=0x403;
}
void box(int x,int y,int w,int h,int color) {
    for(int j=0;j<h;j++) for(int i=0;i<w;i++) SCREEN[240*(y+j)+x+i]=color;
}
void center(int y,const char *s,int color) {
    int n=0;
    while(s[n]) n++;
    text(120-3*n,y,s,color,1);
}
static const char *rule(char *out) {
    if(S.desk.order!=ALERT) return orders[S.desk.order].rule;
    format(out,"Also detain exact alert ID %d.",S.desk.watch_id);
    return out;
}
static void guide(void) {
    int page=0;
    for(;;) {
        char msg[40];
        title(page ? "SECTOR 09   /   DETAILS   2/2" : "SECTOR 09   /   ENTRY ORDERS   1/2");
        static const char *const details[]={
            "Deny ID or purpose mismatches.",
            "Pass must be current and for 09.",
            "Work needs A or B. Others exempt.",
            "Deny revoked passes. Today counts.",
            "Seize expired or mismatched licenses.",
            "B tests MED. Negative clears symptoms.",
            "Exact wanted IDs only. Close is legal.",
            "Authorized cargo may pass."
        };
        if(page) {
            for(int i=0;i<8;i++) text(6,23+i*11,details[i],LIGHT,1);
        } else {
            static const char *const labels[]={"DENY","DETAIN","","CONFISCATE","","","QUARANTINE","ADMIT"};
            static const char *const rules[]={
                "Bad pass or work papers",
                "Exact wanted ID, illegal",
                "drugs or stolen plans",
                "Ammo, bad radio licenses,",
                "stolen vouchers, banned",
                "goods, unapproved relays",
                "Positive Z-9. Test fevers.",
                "Clear on all four tabs"
            };
            for(int i=0;i<8;i++) {
                text(6,23+i*11,labels[i],i==7?GREEN:GOLD,1);
                text(73,23+i*11,rules[i],LIGHT,1);
            }
        }
        box(6,111,228,1,SLATE);
        format(msg,"%s / %s",G.night?"ALL NIGHT":S.desk.order?"FROM FILE 18":"UNTIL NOON",
               orders[S.desk.order].heading);
        text(6,117,msg,GOLD,1);
        text(6,130,rule(msg),GREEN,1);
        footer("L/R  Pages      A/B/SELECT  Continue");
        present();
        int k=wait_key();
        if(k&(A|B|SELECT)) return;
        if(k&(L|R|LEFT|RIGHT)) page^=1;
    }
}

// File 18 starts the second half of the Day Watch. The real queue timer
// remains the demo's hardware timer and is independent of this clock.
int clock_minutes(int scaled, int count) {
    return count==35 && G.index>=17 ? 360+(G.index-17)*20 : scaled/count;
}
void open_guide(void) { guide(); }
void start_watch(void) {
    S.desk.shifts=G.days+G.nights;
    S.desk.seed=G.entropy^(G.sequence*0x85ebca6bu)^0x53454339;
    S.desk.history=S.profile.history;
    S.desk.order=STANDARD;
    S.desk.watch_id=0;
    S.chats=S.story_seen=0;
    if(G.night) choose_order(&S.desk);
    guide();
    S.desk.seed^=G.entropy;
}
void noon(void) {
    char msg[40];
    choose_order(&S.desk);
    const Directive *notice=&orders[S.desk.order];
    title("RADIO   /   NEW DIRECTIVE");
    center(29,"12.00   /   DAY WATCH",GREY);
    center(51,notice->heading,GOLD);
    center(70,notice->notice,LIGHT);
    box(8,87,224,1,SLATE);
    center(99,rule(msg),GREEN);
    center(121,"From file 18 through end of shift.",GOLD);
    footer("A  Acknowledge");
    present();
    while(!(wait_key()&A)) {}
}
int new_file(void) {
    File *f=&S.file;
    int t=pick_type(&S.desk);
    prepare(&S.desk,f,t);
    Ruling r=inspect(&S.desk,f);
    G.code=legacy_code(f,r);
    G.face=f->face;
    G.id=f->id;
    G.wanted=f->wanted;
    G.timer=G.tab=0;
    // A signed isolation hold is already a medical finding. It requires no test.
    G.tested=f->hold;
    S.tested=0;
    G.job=f->job;
    return f->face;
}
void blood_test(void) {
    HW(0x4000068)=0x8180;
    HW(0x400006c)=0x8776;
    S.tested=1;
    G.tested=1;
}
void show_tab(void) {
    Papers page;
    documents(&page,&S.desk,&S.file,G.tab,S.tested,NAMES[S.file.face]);
    for(int i=0;i<4;i++) text(6,99+i*10,page.row[i],i&1?SLATE:INK,1);
}
void speech(void) {
    static const char *const extra[][2]={
        {"New tram","is fast."},{"Got my","roof up."},{"School","is back!"},
        {"Hear the","bells?"},{"River is","low."},{"We have","lights!"},
        {"Fog at","the mill."},{"Mum sent","pie."},{"Miss my","old bike."},
        {"Nets are","full."},{"Nice","weather."},{"Road is","open."},
        {"Bakery","is busy."},{"What a","sunrise!"},{"First","payday!"},{"Long","queue."}
    };
    int n=S.file.line;
    const char *const *line=n<8 ? ((const char *const *)BASE(0x61a8))+2*n : extra[n-8];
    text(14,32,line[0],LIGHT,1);
    text(14,43,line[1],LIGHT,1);
}
static void show_result(void) {
    Ruling r=inspect(&S.desk,&S.file);
    int missed=r.test && !S.tested;
    const char *why=reasons[S.file.type];
    if(S.file.type==REGULAR && S.file.item==RECEIVER && !S.file.license)
        why="No license needed before noon.";
    text(8,103,missed?"Missed mandatory blood test.":why,LIGHT,1);
    const char *const *names=(const char *const *)BASE(0x6278);
    text(8,117,"Order",GREY,1);
    text(45,117,names[r.action],GOLD,1);
    text(114,117,"Call",GREY,1);
}
void show_call(int call) {
    const char *const *names=(const char *const *)BASE(0x6278);
    show_result();
    text(150,117,names[call],LIGHT,1);
    if(G.night) {
        const char *const *responses=(const char *const *)BASE(0x62e4);
        text(8,130,responses[call],GREY,1);
        footer("UP  Chat with Misha      A  Continue");
    } else footer("A  Next file");
}
void booth_scene(int face) {
    background(face);
    decorate();
}

// GCC lowers the unaligned 20-byte history copies to this freestanding routine.
void *memcpy(void *dst,const void *src,__SIZE_TYPE__ n) {
    for(unsigned i=0;i<n;i++) ((u8 *)dst)[i]=((const u8 *)src)[i];
    return dst;
}

// Replace the full-screen halfword loop with an immediate DMA3 fill. The
// demo already uses this channel synchronously for its backdrop and VRAM.
void clear_booth(void) {
    volatile u32 ink=INK|(INK<<16);
    *(volatile u32 *)0x40000d4=(u32)&ink;
    *(volatile u32 *)0x40000d8=(u32)SCREEN;
    *(volatile u32 *)0x40000dc=0x85000000u|(240*160/2);
    __asm__ volatile("nop\n nop":::"memory");
}
