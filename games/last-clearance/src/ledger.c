#include "booth.h"

#define PROFILE_MAGIC 0x32434c53u
_Static_assert(sizeof(Profile)<=64,"profile slot overflow");

static volatile u8 *slot(u32 sequence) {
    return (volatile u8 *)(0x0e000080u+64*(sequence&1));
}
static u32 checksum(const Profile *p) {
    const u8 *bytes=(const u8 *)p;
    u32 sum=0x7109abcdu;
    for(unsigned i=0;i<__builtin_offsetof(Profile,checksum);i++) sum=sum*31+bytes[i];
    return sum;
}
void load_profile(void) {
    Profile *p=&S.profile;
    u8 *bytes=(u8 *)p;
    volatile u8 *src=slot(G.sequence);
    for(unsigned i=0;i<sizeof(*p);i++) bytes[i]=src[i];
    if(p->magic!=PROFILE_MAGIC || p->sequence!=G.sequence || p->checksum!=checksum(p))
        for(unsigned i=0;i<sizeof(*p);i++) bytes[i]=0;
}
void save_profile(void) {
    Profile *p=&S.profile;
    p->magic=PROFILE_MAGIC;
    p->sequence=G.sequence+1;
    p->checksum=checksum(p);
    volatile u8 *dst=slot(p->sequence);
    const u8 *bytes=(const u8 *)p;
    // Stage the extension before committing the matching original bank slot.
    for(unsigned i=0;i<sizeof(*p);i++) dst[i]=bytes[i];
    legacy_save();
}
void finish_watch(void) {
    S.profile.history=S.desk.history;
    if(G.night && S.story_seen) S.profile.story=(S.profile.story+1)%18;
    save_profile();
}
void roster(void) {
    load_profile();
    center(149,"LEFT/RIGHT  Shift  SELECT  Shop  A  Go",GOLD);
}
int roster_input(int unused,int keys) {
    (void)unused;
    if(keys&SELECT) { shop(); return 0; }
    if(keys&(LEFT|RIGHT|UP|DOWN|R|L)) G.night^=1;
    return keys&(START|A);
}

typedef struct { const char *name, *note; int price; } Listing;
static const Listing market[STOCK]={
    {"Coffee tin","Two enamel cups on the sill.",35},
    {"Basil plant","Grown in an old condensed milk tin.",75},
    {"Sector pennant","Sewn by the school football team.",130},
    {"Brass desk lamp","A pool of light beside the window.",225},
    {"Radio aerial","A rooftop coil from the depot.",320},
    {"Trolley ticket","Last run before the outbreak.",440},
    {"Jazz record","Side B still skips on the solo.",575},
    {"Kitchen clock","The old clock shop is open again.",750},
    {"Oak bookcase","Room for the whole lending shelf.",950},
    {"Restored bicycle","A ride home along the river.",1250}
};
static int owns(int i) { return (S.profile.owned>>i)&1u; }

// Small pixel details stay on the sill, away from the timer and documents.
void decorate(void) {
    if(owns(COFFEE)) {
        box(31,71,6,6,LIGHT); box(32,71,4,1,INK); box(37,72,2,3,GOLD);
    }
    if(owns(PLANT)) {
        box(49,70,9,7,0x19d0); box(48,69,11,2,GOLD); box(53,60,1,9,GREEN);
        box(49,63,4,3,0x26cc); box(54,60,4,3,GREEN); box(54,65,5,2,0x2b70);
    }
    if(owns(PENNANT)) {
        box(9,14,1,14,GOLD);
        for(int i=0;i<12;i++) box(10+i,15+i/3,1,9-2*(i/3),i<4?GOLD:0x355a);
    }
    if(owns(LAMP)) {
        box(71,75,14,2,GOLD); box(76,60,2,15,0x2192);
        for(int i=0;i<5;i++) box(74-i,57+i,7+2*i,1,i==4?LIGHT:0x21d6);
        box(75,62,5,2,GOLD); box(69,77,18,1,0x2aff);
    }
    if(owns(AERIAL)) {
        box(155,69,18,8,INK); box(157,71,8,2,GREEN); box(168,71,3,4,GREY);
        for(int i=0;i<11;i++) box(171+i/2,68-i,1,1,LIGHT);
        box(175,57,3,2,RED);
    }
}
// The back page displays the tangible keepsakes collected at home.
static void room(void) {
    box(12,23,216,78,SLATE);
    box(12,97,216,4,0x19d0);
    box(82,28,62,48,INK);
    box(85,31,56,42,0x3948); box(121,36,8,8,LIGHT);
    for(int i=0;i<8;i++) {
        int h=9+i*11%23;
        box(85+i*7,73-h,7,h,NAVY);
        box(86+i*7,74-h,2,2,GOLD);
    }
    box(112,30,2,44,INK);
    if(owns(TICKET)) {
        box(23,36,27,16,INK); box(25,38,23,12,GOLD); text(31,40,"09",INK,1);
    }
    if(owns(RECORD)) {
        box(16,92,56,5,0x2192); box(24,88,34,4,GREY);
        for(int i=-10;i<=10;i++) for(int j=-10;j<=10;j++)
            if(i*i+j*j<=100) box(40+i,77+j,1,1,i*i+j*j<11?RED:INK);
    }
    if(owns(CLOCK)) {
        box(57,32,19,19,INK); box(59,34,15,15,LIGHT);
        box(66,36,1,7,SLATE); box(66,42,5,1,SLATE);
    }
    if(owns(SHELF)) {
        box(178,34,43,63,0x1510);
        for(int j=0;j<4;j++) {
            box(181,37+15*j,37,12,INK);
            for(int i=0;i<8;i++) {
                int h=6+(i+3*j)%6;
                box(182+4*i,49+15*j-h,3,h,(i+j)%2?0x35d9:GREEN);
            }
        }
    }
    if(owns(BIKE)) {
        for(int i=-10;i<=10;i++) for(int j=-10;j<=10;j++) {
            int r=i*i+j*j;
            if(r>66 && r<100) {
                box(100+i,87+j,1,1,INK); box(136+i,87+j,1,1,INK);
            }
        }
        for(int i=0;i<=14;i++) {
            box(100+i,87-i,2,2,GOLD); box(115+i,87-i,2,2,GOLD);
            box(136-i/2,87-i,2,1,GOLD); box(115-i/3,87-i,2,1,GOLD);
        }
        box(100,87,17,2,GOLD); box(111,73,20,2,GOLD);
        box(106,70,8,3,INK); box(127,69,7,2,GREY);
    }
    center(108,"Flat 4   /   River Street",GOLD);
    center(123,owns(BIKE)?"The long way home takes ten minutes.":"The first tram rattles the windows.",LIGHT);
}
void shop(void) {
    int selected=0, confirm=0, home=0;
    const char *status=0;
    for(;;) {
        char line[40];
        format(line,"BANK $%d   /   %d SHIFTS",G.bank,G.days+G.nights);
        title(line);
        if(home) {
            room();
            footer("L/R  Market     B  Roster");
        } else {
            int first=selected/5*5;
            format(line,"%s   /   %d DAY   %d NIGHT",first?"HOME":"BOOTH",G.days,G.nights);
            center(24,line,GREY);
            for(int i=first;i<first+5;i++) {
                int y=39+(i-first)*13, color=i==selected?INK:LIGHT;
                if(i==selected) box(8,y-2,224,12,GOLD);
                text(13,y,market[i].name,color,1);
                format(line,"$%d",market[i].price);
                text(177,y,owns(i)?"Owned":line,color,1);
            }
            center(109,market[selected].note,LIGHT);
            center(126,status?status:confirm?"A  Confirm purchase     B  Cancel":
                   "UP/DOWN  Browse      L/R  My room",confirm?GOLD:GREEN);
            footer(confirm?"A  Buy          B  Cancel":"A  Buy          B  Roster");
        }
        present();
        int key=wait_key();
        status=0;
        if(key&B) {
            if(confirm) confirm=0;
            else break;
        } else if(key&A && !home) {
            if(owns(selected)) status="Already yours.";
            else if(G.bank<market[selected].price) status="Insufficient Karbovanets.";
            else if(!confirm) confirm=1;
            else {
                G.bank-=market[selected].price;
                S.profile.owned|=1u<<selected;
                save_profile();
                confirm=0;
                status="Paid and delivered.";
            }
        } else if(!confirm) {
            if(key&(L|R|LEFT|RIGHT)) home^=1;
            else if(!home && (key&(UP|DOWN)))
                selected=(selected+(key&UP?STOCK-1:1))%STOCK;
        }
    }
}
