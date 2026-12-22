#include <stdarg.h>
#include "papers.h"

// All display buffers hold one screen line. Reserve the last byte for NUL.
void format(char *out, const char *pattern, ...) {
    va_list ap;
    va_start(ap,pattern);
    char *end=out+39;
    while(*pattern && out<end) {
        if(*pattern=='%') {
            pattern++;
            if(*pattern=='s') {
                const char *s=va_arg(ap,const char *);
                while(*s && out<end) *out++=*s++;
            } else {
                unsigned n=(unsigned)va_arg(ap,int);
                char digits[10];
                int i=0;
                do { digits[i++]='0'+n%10; n/=10; } while(n);
                if(*pattern=='2' && i<2) digits[i++]='0';
                while(i && out<end) *out++=digits[--i];
            }
        } else *out++=*pattern;
        pattern++;
    }
    *out=0;
    va_end(ap);
}

static void date(char *out, const Desk *d, int offset) {
    static const u8 length[]={31,28,31,30,31,30,31,31,30,31,30,31};
    static const char *const month[]={"JAN","FEB","MAR","APR","MAY","JUN",
                                      "JUL","AUG","SEP","OCT","NOV","DEC"};
    // Keep the roster in 2047. Use the actual year on permits crossing January.
    int day=(d->shifts+165)%365;
    int y=47, m=0;
    day+=offset;
    if(day<0) { day+=365; y--; }
    if(day>=365) { day-=365; y++; }
    while(day>=length[m]) { day-=length[m]; m++; }
    format(out,"%2 %s %2",day+1,month[m],y);
}
static const char *const roles[]={"Mill worker","Courier","Medic","Resident",
    "Mechanic","Trader","Transit crew","Farmer"};
static const char *const offices[]={"City","Gate","Port"};
static const char *const trips[]={"Work","Visit","Trade","Home"};
static const char *const jobs[]={"None","A","B"};
static const char *const parcels[]={"Wool blanket","Bread and salt","Seed packets",
    "Spare bolts","Tea and soap","Spare uniform","Work boots","Birch sap",
    "School slates","Boot polish","Chess set","Paint brushes"};
static const char *const unusual[]={"Glass eyes","Six queen bees","Clockwork bird",
    "Railway bell","X-ray plates","Cinema projector","Anatomy model","Wedding veil",
    "Box of dentures","Violin in parts","Church organ pipes","Stage swords"};
static const char *const items[]={"","","Two-way radio","Rifle ammunition",
    "Stolen ration vouchers","Prohibited commercial goods","Unauthorized radio relay",
    "Stolen defense plans","Illegal drugs","Bulk copper wire","Camera film","Relay coils"};
static const char *const charges[]={"Theft","Prison escape","Identity fraud",
    "Stolen government property","Sabotage","Espionage"};
static const char *const thefts[]={"Mill payroll theft","Orchard theft","Bicycle theft",
    "Tool theft","Train fare theft","Freight theft"};
static const char *const sabotage[]={"Rail sabotage","Power sabotage","Water supply sabotage",
    "Bridge sabotage","Pump sabotage","Cable sabotage"};
static const char *const news[]={"Tram 3 is back in service.","Two rooms open at the clinic.",
    "School choir at the blue bridge.","Library cards are free this week.",
    "Ferry service resumes Friday.","The bakery takes Karbovanets.",
    "Market stalls open at sunrise.","New roof on the east depot.",
    "Sunday football at the old mill.","Lost dog found on the tram.",
    "Bring clean jars to the dairy.","South Road now has street lamps."};

void documents(Papers *p, const Desk *d, const File *f, int tab, int tested, const char *name) {
    char now[40], expiry[40];
    char (*r)[40]=p->row;
    date(now,d,0);
    switch(tab) {
    case 0:
        date(expiry,d,f->permit_days);
        format(r[0],"%s / %s   To %2",name,roles[f->job],f->dest);
        format(r[1],"ID %d  Pass %d  %s / %s",f->id,f->pass,offices[f->issuer],
               f->status==VOID?"Revoked":"Issued");
        format(r[2],"Today %s   Exp %s",now,expiry);
        format(r[3],"Says %s  Pass %s  Work auth %s",trips[f->stated],trips[f->purpose],jobs[f->employment]);
        break;
    case 1:
        format(r[0],"Temp %d.%d C    /   %s",f->symptom==FEVER?38:36,
               3+f->variety%7,f->symptom==FEVER?"Fever":f->symptom==DRY_COUGH?"Dry cough":"Stable");
        format(r[1],"%s",f->symptom==FEVER ? "Exam   Tremor, skin intact" : "Exam   No visible lesions");
        format(r[2],"Clinic hold   %s",f->hold?"ACTIVE":"None");
        if(tested) format(r[3],"Z-9    %s",f->positive?"POSITIVE":"NEGATIVE");
        else format(r[3],"B      Run rapid Z-9 blood test");
        break;
    case 2:
        format(r[0],"Bag contents       %s",now);
        format(r[1],"%s",f->item==PERSONAL ? parcels[f->variety] :
                          f->item==CARGO ? unusual[f->variety] : items[f->item]);
        if(f->item==RECEIVER) {
            format(r[2],"Radio serial %d   /   City",f->serial);
            if(f->license) {
                date(expiry,d,f->license_days);
                format(r[3],"License %d    Exp %s",f->license,expiry);
            } else format(r[3],"Radio license   NONE");
        } else {
            format(r[2],"%s",f->item==CARGO ? "Cargo seal   AUTHORIZED" :
                  f->item==IMPORTS ? "Red list   Imported spirits" :
                  f->item==TRANSMITTER ? "Communications permit   NONE" :
                  f->item==PERSONAL ? "Personal effects" : "Customs record   Sector 09");
            format(r[3],"%s",f->item==CARGO ? "Stamped by the trade office." : "");
        }
        break;
    case 3:
        format(r[0],"From Sector %2       Held ID %d",f->origin,f->id);
        if(f->wanted) {
            const char *charge=charges[f->charge];
            if(f->charge==0) charge=thefts[f->variety%COUNT(thefts)];
            if(f->charge==4) charge=sabotage[f->variety%COUNT(sabotage)];
            format(r[1],"Active warrant      Wanted ID %d",f->wanted);
            format(r[2],"Charge   %s",charge);
        } else {
            format(r[1],"Warrants   None");
            format(r[2],"%s",news[(f->id+d->shifts)%COUNT(news)]);
        }
        if(d->order==ALERT) format(r[3],"Radio alert         Wanted ID %d",d->watch_id);
        else format(r[3],"Dispatch   %s",orders[d->order].heading);
        break;
    }
}
