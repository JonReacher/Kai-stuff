// Independent oracle. Only the four formatted pages and the current order
// are visible here. No scenario ID, hidden medical result or expected action.
#include <assert.h>
#include <stdio.h>
#include <string.h>
#include "papers.h"

static int date_key(const char *s) {
    int day,year;
    char month[4];
    assert(s && sscanf(s,"%d %3s %d",&day,month,&year)==3);
    const char *months="JANFEBMARAPRMAYJUNJULAUGSEPOCTNOVDEC";
    const char *m=strstr(months,month);
    assert(m && day>=1 && day<=31);
    return year*1000+(int)(m-months)*12+day;
}

Ruling read_pages(const Papers *p,int order,int alert) {
    const char (*id)[40]=p[0].row, (*med)[40]=p[1].row;
    const char (*bag)[40]=p[2].row, (*intel)[40]=p[3].row;
    int number, pass, dest, origin, held, wanted, license, serial;
    char office[10], status[10], stated[10], purpose[10], auth[10];
    Ruling r={ADMIT,0,0};
    for(int tab=0;tab<4;tab++) for(int row=0;row<4;row++) {
        const char *s=p[tab].row[row];
        assert(strlen(s)<=38);
        assert(strspn(s," ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789/-.,!:'?$><+#")==strlen(s));
    }
#define RULE(x,v) do { if(x) {r.hits++; r.action=v;} } while(0)
    assert(sscanf(strstr(id[0]," To ")," To %d",&dest)==1);
    assert(sscanf(id[1],"ID %d Pass %d %9s / %9s",&number,&pass,office,status)==4);
    int today=date_key(id[2]+6);
    assert(sscanf(id[3],"Says %9s Pass %9s Work auth %9s",stated,purpose,auth)==3);
    assert(sscanf(intel[0],"From Sector %d Held ID %d",&origin,&held)==2 && held==number);
    RULE(number!=pass,DENY);
    RULE(dest!=9,DENY);
    RULE(!strcmp(status,"Revoked"),DENY);
    RULE(date_key(strstr(id[2],"Exp ")+4)<today,DENY);
    RULE(strcmp(stated,purpose),DENY);
    if(!strcmp(purpose,"Work")) {
        RULE(!strcmp(auth,"None"),DENY);
        RULE(order==CLASS_A && !strcmp(auth,"B"),DENY);
    }
    RULE(order==VISITS && !strcmp(purpose,"Visit"),DENY);
    RULE(order==TRADE && !strcmp(purpose,"Trade"),DENY);
    RULE(order==PORT && !strcmp(office,"Port"),DENY);
    RULE((order==SOUTH && origin==2) || (order==EAST && origin==4) ||
        (order==NORTH && origin==6),DENY);
    r.test=strstr(med[0],"Fever") || (order==COUGH && strstr(med[0],"Dry cough"));
    if(r.test) assert(strstr(med[3],"POSITIVE") || strstr(med[3],"NEGATIVE"));
    else assert(strstr(med[3],"Run rapid"));
    RULE(strstr(med[3],"POSITIVE"),QUARANTINE);
    RULE(order==ISOLATE && strstr(med[2],"ACTIVE"),QUARANTINE);
    if(sscanf(intel[1],"Active warrant Wanted ID %d",&wanted)==1) {
        assert(!strncmp(intel[2],"Charge",6) && strlen(intel[2])>9);
        RULE(wanted==held,DETAIN);
    } else assert(strstr(intel[1],"None"));
    if(order==ALERT) {
        assert(sscanf(intel[3],"Radio alert Wanted ID %d",&wanted)==1 && wanted==alert);
        RULE(wanted==held,DETAIN);
    }
    RULE(!strcmp(bag[1],"Stolen defense plans") || !strcmp(bag[1],"Illegal drugs"),DETAIN);
    RULE(!strcmp(bag[1],"Stolen ration vouchers") || !strcmp(bag[1],"Rifle ammunition") ||
         !strcmp(bag[1],"Unauthorized radio relay") ||
         !strcmp(bag[1],"Prohibited commercial goods"),CONFISCATE);
    RULE((order==FILM && !strcmp(bag[1],"Camera film")) ||
         (order==COPPER && !strcmp(bag[1],"Bulk copper wire")) ||
         (order==RELAY && !strcmp(bag[1],"Relay coils")),CONFISCATE);
    if(!strcmp(bag[1],"Two-way radio")) {
        assert(sscanf(bag[2],"Radio serial %d",&serial)==1);
        if(strstr(bag[3],"NONE")) {
            RULE(order==RADIO,CONFISCATE);
        } else {
            assert(sscanf(bag[3],"License %d",&license)==1);
            RULE(license!=serial,CONFISCATE);
            RULE(date_key(strstr(bag[3],"Exp ")+4)<today,CONFISCATE);
        }
    }
#undef RULE
    return r;
}
