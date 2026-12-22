#include "cases.h"

// A directive is a single addition to the standing orders, never a stack.
const Directive orders[COUNT_ORDERS] = {
    [STANDARD]={0,REGULAR,"Standing orders","Radios may lack a license.","The east tram now runs twice daily."},
    [RADIO]={0,NO_LICENSE,"Radio checks","Confiscate unlicensed radios.","The hill station is back on air."},
    [VISITS]={1,TRAVEL_STOP,"Visit pause","Deny Visit permits.","Guest rooms needed for roof crews."},
    [COPPER]={1,EMBARGO,"Wire reserve","Confiscate bulk copper wire.","New lines go up on River Street."},
    [COUGH]={2,COUGH_POS,"Clinic call","Test dry coughs too. Same Z-9 rules.","Clinic staff are aboard the ferry."},
    [CLASS_A]={3,TRAVEL_STOP,"Mill crews","Work requires class A. Deny class B.","The mill is fitting a new turbine."},
    [EAST]={4,TRAVEL_STOP,"East bridge","Deny arrivals from Sector 04.","Crews are raising the east span."},
    [ALERT]={5,WATCH_HIT,"Watch list","Detain exact alert ID only.","Security has issued a pickup order."},
    [ISOLATE]={6,HOLD,"Clinic seal","Quarantine active clinic holds.","A signed hold overrides a clear lab."},
    [PORT]={8,TRAVEL_STOP,"Port stamps","Deny passes issued by Port.","Port lost its seal during the move."},
    [FILM]={10,EMBARGO,"Film reserve","Confiscate camera film.","Survey crews need aerial photos."},
    [NORTH]={12,TRAVEL_STOP,"North rail","Deny arrivals from Sector 06.","First train due at the new platform."},
    [TRADE]={15,TRAVEL_STOP,"Market move","Deny Trade permits.","The market is moving to the square."},
    [RELAY]={19,EMBARGO,"Relay parts","Confiscate relay coils.","The school needs its radio link."},
    [SOUTH]={24,TRAVEL_STOP,"South ferry","Deny arrivals from Sector 02.","Divers are clearing the dock."}
};
const char *const reasons[TYPES] = {
    [REGULAR]="All four checks clear.", [SPECIAL]="Cargo is authorized.",
    [NEGATIVE]="Fever cleared by negative test.", [NEAR]="Wanted ID differs. No match.",
    [LICENSED]="Serial and license are valid.", [LAST_DAY]="Valid through today.",
    [COUGH_CLEAR]="Cough cleared by negative test.", [WATCH_NEAR]="Alert ID differs. No match.",
    [EXPIRED]="Entry permit expired.", [MISMATCH]="Pass and ID numbers differ.",
    [SECTOR]="Permit excludes Sector 09.", [REVOKED]="Travel permit revoked.",
    [NO_JOB]="No work authorization.", [PURPOSE]="Stated purpose differs from pass.",
    [TRAVEL_STOP]="Travel barred by active order.",
    [THEFT]="Exact ID. Theft warrant.", [ESCAPE]="Exact ID. Prison escape.",
    [FRAUD]="Exact ID. Identity fraud.", [PROPERTY]="Exact ID. State property theft.",
    [SABOTAGE]="Exact ID. Sabotage warrant.", [SPY]="Exact ID. Espionage.",
    [PLANS]="Stolen defense plans.", [DRUGS]="Illegal drugs in bag.",
    [WATCH_HIT]="Exact match to radio alert.",
    [AMMO]="Illegal ammunition.", [NO_LICENSE]="Radio license required now.",
    [BAD_SERIAL]="Radio serial does not match.", [VOUCHERS]="Stolen ration vouchers.",
    [GOODS]="Prohibited commercial goods.", [COMMS]="Unauthorized communications gear.",
    [LAPSED]="Radio license expired.", [EMBARGO]="Goods restricted by active order.",
    [POSITIVE]="Z-9 infection confirmed.", [COUGH_POS]="Z-9 infection confirmed.",
    [HOLD]="Active clinic isolation hold."
};

// Uniform high bits. The first draw selects a verdict independently of history.
u32 draw(Desk *d, u32 limit) {
    d->seed = d->seed * 1664525u + 1013904223u;
    return (d->seed >> 8) % limit;
}
void choose_order(Desk *d) {
    int pool[COUNT_ORDERS], n=0;
    for(int i=1;i<COUNT_ORDERS;i++)
        if(orders[i].level<=d->shifts && i!=d->history.last_order[0] &&
           i!=d->history.last_order[1]) pool[n++]=i;
    d->order=n ? pool[draw(d,n)] : RADIO;
    d->history.last_order[1]=d->history.last_order[0];
    d->history.last_order[0]=d->order;
    d->watch_id=1000+draw(d,9000);
}

static int group(int type) {
    if(type<EXPIRED) return ADMIT;
    if(type<THEFT) return DENY;
    if(type<AMMO) return DETAIN;
    if(type<POSITIVE) return CONFISCATE;
    return QUARANTINE;
}
int eligible(const Desk *d, int t) {
    switch(t) {
    case WATCH_NEAR: case WATCH_HIT: return d->order==ALERT;
    case TRAVEL_STOP: case EMBARGO: case NO_LICENSE: case HOLD:
        return orders[d->order].variant==t;
    case COUGH_POS: case COUGH_CLEAR: return d->order==COUGH;
    case REVOKED: case SPECIAL: case VOUCHERS: case ESCAPE: return d->shifts>=1;
    case NO_JOB: case GOODS: case FRAUD: case LAST_DAY: return d->shifts>=2;
    case PURPOSE: case COMMS: case PROPERTY: return d->shifts>=3;
    case LAPSED: case SPY: return d->shifts>=4;
    default: return 1;
    }
}

int pick_type(Desk *d) {
    u32 roll=draw(d,10000);
    int v=roll<5500 ? ADMIT : roll<7500 ? DENY : roll<8900 ? CONFISCATE :
          roll<9600 ? QUARANTINE : DETAIN;
    History *h=&d->history;
    u8 *recent=h->recent[v];
    int t=REGULAR;
    // 13% of detentions, with a short cooldown (~0.5% of all files).
    if(v==DETAIN && !h->gap && draw(d,100)<13) {
        t=PLANS;
        h->gap=9;
    } else {
        int candidates[TYPES], end[TYPES], n=0, count=0;
        for(int i=0;i<TYPES;i++) {
            if(group(i)!=v || i==PLANS || !eligible(d,i)) continue;
            int weight=i==REGULAR ? 12 : i==POSITIVE ? 5 : 2;
            if(i!=REGULAR && i!=POSITIVE) {
                if(recent[0]==i+1) weight=0;
                else if(recent[1]==i+1 || recent[2]==i+1) weight=1;
            }
            if(i!=REGULAR && orders[d->order].variant==i) weight*=2;
            if(!weight) continue;
            n+=weight;
            candidates[count]=i;
            end[count++]=n;
        }
        int r=draw(d,n);
        for(int i=0;i<count;i++)
            if(r<end[i]) { t=candidates[i]; break; }
    }
    if(h->gap) h->gap--;
    recent[2]=recent[1]; recent[1]=recent[0]; recent[0]=t+1;
    return t;
}

static int different(Desk *d, int value) {
    // Change a single printed digit without carrying or dropping a leading digit.
    static const int place[]={1,10,100,1000};
    int p=place[draw(d,d->shifts>=2 ? 4 : 2)];
    return value/p%10>=5 ? value-p : value+p;
}
static int blocked_sector(int o) {
    return o==EAST ? 4 : o==NORTH ? 6 : o==SOUTH ? 2 : 0;
}
static int embargo(int o) {
    return o==COPPER ? WIRE : o==FILM ? CAMERA : o==RELAY ? PARTS : -1;
}
void prepare(Desk *d, File *f, int t) {
    const int o=d->order;
    f->type=t;
    f->face=draw(d,15);
    if(f->face==d->history.last_face) f->face=(f->face+1)%15;
    d->history.last_face=f->face;
    if(f->face>=5) f->face++; // portrait 5 belongs to Misha
    f->job=draw(d,8);
    f->id=1000+draw(d,9000);
    if(o==ALERT && f->id==d->watch_id) f->id=different(d,f->id);
    if(t==WATCH_NEAR) f->id=different(d,d->watch_id);
    if(t==WATCH_HIT) f->id=d->watch_id;
    f->pass=f->id;
    f->origin=1+draw(d,8);
    if(f->origin==blocked_sector(o)) f->origin=7;
    f->dest=9;
    f->issuer=draw(d,o==PORT ? 2 : 3);
    f->status=ACTIVE;
    f->purpose=draw(d,4);
    if((o==VISITS && f->purpose==VISIT) || (o==TRADE && f->purpose==BUSINESS))
        f->purpose=WORK;
    f->permit_days=1+draw(d,40);
    f->symptom=STABLE; f->positive=0; f->hold=0;
    f->item=PERSONAL; f->variety=draw(d,12);
    f->license=0; f->serial=0; f->license_days=0;
    f->wanted=0; f->charge=-1;
    f->line=draw(d,24);
    if(f->line==d->history.last_line) f->line=(f->line+1)%24;
    d->history.last_line=f->line;
    switch(t) {
    case REGULAR:
        if(f->variety>8) {
            f->item=WIRE+draw(d,3);
            if(f->item==embargo(o)) f->item=PERSONAL;
        }
        break;
    case SPECIAL: f->item=CARGO; break;
    case LAST_DAY: f->permit_days=0; break;
    case EXPIRED: f->permit_days=-1-(int)draw(d, d->shifts>=3 ? 3 : 21); break;
    case MISMATCH: f->pass=different(d,f->id); break;
    case SECTOR: f->dest=draw(d,2) ? 8 : 6; break;
    case REVOKED: f->status=VOID; break;
    case NO_JOB: f->purpose=WORK; break;
    case TRAVEL_STOP:
        if(o==VISITS) f->purpose=VISIT;
        else if(o==TRADE) f->purpose=BUSINESS;
        else if(o==PORT) f->issuer=HARBOR;
        else if(o==CLASS_A) f->purpose=WORK;
        else f->origin=blocked_sector(o);
        break;
    case POSITIVE: case NEGATIVE:
        f->symptom=FEVER; f->positive=t==POSITIVE; break;
    case COUGH_POS: case COUGH_CLEAR:
        f->symptom=DRY_COUGH; f->positive=t==COUGH_POS; break;
    case HOLD: f->hold=1; break;
    case THEFT: case ESCAPE: case FRAUD: case PROPERTY: case SABOTAGE: case SPY:
        f->wanted=f->id; f->charge=t-THEFT; break;
    case NEAR: f->wanted=different(d,f->id); f->charge=draw(d,6); break;
    case PLANS: f->item=BLUEPRINTS; break;
    case DRUGS: f->item=NARCOTICS; break;
    case AMMO: f->item=ROUNDS; break;
    case VOUCHERS: f->item=RATIONS; break;
    case GOODS: f->item=IMPORTS; break;
    case COMMS: f->item=TRANSMITTER; break;
    case EMBARGO: f->item=embargo(o); break;
    case LICENSED: case NO_LICENSE: case BAD_SERIAL: case LAPSED:
        f->item=RECEIVER;
        f->serial=1000+draw(d,9000);
        if(t!=NO_LICENSE) {
            f->license=t==BAD_SERIAL ? different(d,f->serial) : f->serial;
            f->license_days=t==LAPSED ? -1 : (int)draw(d,36);
        }
        break;
    }
    // Later files can have several things worth checking, but only one fault.
    // A missing license is legal before noon under the standing orders.
    if(d->shifts>=2 && t==REGULAR && o==STANDARD && draw(d,10)==0) {
        f->item=RECEIVER;
        f->serial=1000+draw(d,9000);
    }
    if(d->shifts>=7 && f->permit_days>0 && draw(d,10)==0)
        f->permit_days=0;
    if(d->shifts>=12 && f->item==PERSONAL && draw(d,7)==0) {
        f->item=RECEIVER;
        f->serial=f->license=1000+draw(d,9000);
        f->license_days=draw(d,4);
    }
    if(d->shifts>=18 && !f->wanted && o!=ALERT && draw(d,9)==0) {
        f->wanted=different(d,f->id);
        f->charge=draw(d,6);
    }
    // Even the incorrect pass must not identify a wanted third party.
    if(t==MISMATCH && (f->pass==f->wanted || (o==ALERT && f->pass==d->watch_id)))
        f->pass=f->id+(f->id%10<5 ? 2 : -2);
    f->stated=t==PURPOSE ? (f->purpose==HOME ? BUSINESS : HOME) : f->purpose;
    f->employment=f->purpose==WORK && t!=NO_JOB ?
        (o==CLASS_A ? (t==TRAVEL_STOP ? B_CLASS : A_CLASS) : 1+(int)draw(d,2)) : NONE;
}

// Derive decisions exclusively from the fields on the four tabs and active orders.
Ruling inspect(const Desk *d, const File *f) {
    int o=d->order;
    Ruling r={ADMIT,0,f->symptom==FEVER || (o==COUGH && f->symptom==DRY_COUGH)};
#define CHECK(violation, decision) do { if(violation) { r.hits++; r.action=decision; } } while(0)
    CHECK(f->pass!=f->id,DENY);
    CHECK(f->permit_days<0,DENY);
    CHECK(f->status==VOID,DENY);
    CHECK(f->dest!=9,DENY);
    CHECK(f->purpose!=f->stated,DENY);
    CHECK(f->purpose==WORK && !f->employment,DENY);
    CHECK(o==CLASS_A && f->purpose==WORK && f->employment==B_CLASS,DENY);
    CHECK(o==VISITS && f->purpose==VISIT,DENY);
    CHECK(o==TRADE && f->purpose==BUSINESS,DENY);
    CHECK(o==PORT && f->issuer==HARBOR,DENY);
    CHECK(f->origin==blocked_sector(o),DENY);
    CHECK(f->positive,QUARANTINE);
    CHECK(o==ISOLATE && f->hold,QUARANTINE);
    CHECK(f->wanted==f->id,DETAIN);
    CHECK(o==ALERT && f->id==d->watch_id,DETAIN);
    CHECK(f->item==BLUEPRINTS || f->item==NARCOTICS,DETAIN);
    CHECK(f->item>=ROUNDS && f->item<=TRANSMITTER,CONFISCATE);
    CHECK(f->item==embargo(o),CONFISCATE);
    if(f->item==RECEIVER) {
        CHECK(!f->license && o==RADIO,CONFISCATE);
        CHECK(f->license && f->license!=f->serial,CONFISCATE);
        CHECK(f->license_days<0,CONFISCATE);
    }
#undef CHECK
    return r;
}

// Use the demo's own scoring, penalties, missed-test handling and decision menu.
int legacy_code(const File *f, Ruling r) {
    switch(r.action) {
    case DENY: return f->id!=f->pass ? 2 : 1;
    case DETAIN: return f->item==BLUEPRINTS || f->item==NARCOTICS ? 8 : 4;
    case CONFISCATE: return f->item==RECEIVER ? (f->license ? 10 : 6) : 5;
    case QUARANTINE: return 3;
    default: return r.test ? 7 : f->item==RECEIVER ? 9 : 0;
    }
}
