#include "papers.h"
#include <string.h>
Ruling read_pages(const Papers *, int, int);
#include <assert.h>
#include <stdio.h>
#include <stdlib.h>

static int totals[VERDICTS], types[TYPES], played, notices[COUNT_ORDERS];
static const int rom_actions[]={0,1,1,4,2,3,3,0,2,0,3};
static void verify(Desk *d, File *f, int t) {
    Ruling r=inspect(d,f);
    int expected=t<EXPIRED ? ADMIT : t<THEFT ? DENY : t<AMMO ? DETAIN :
                 t<POSITIVE ? CONFISCATE : QUARANTINE;
    assert(r.hits==(expected!=ADMIT));
    assert(r.action==expected && r.action==rom_actions[legacy_code(f,r)]);
    assert(r.test==(t==NEGATIVE || t==POSITIVE || t==COUGH_POS || t==COUGH_CLEAR));
    assert(!f->positive || r.test);
    assert(f->face>=0 && f->face<16 && f->face!=5);
    assert(f->id>=1000 && f->id<=9999 && f->pass>=1000 && f->pass<=9999);
    if(t==MISMATCH) {
        assert(f->pass!=f->wanted);
        assert(d->order!=ALERT || f->pass!=d->watch_id);
    }
    assert(f->dest>0 && f->origin>0 && f->job<8);
    if(r.test) {
        Papers before;
        documents(&before,d,f,1,0,"Bohdan March");
        assert(strstr(before.row[3],"Run rapid") && !strstr(before.row[3],"POSITIVE"));
    }
    assert(reasons[t] && strlen(reasons[t])<=37);
    Papers pages[4];
    for(int i=0;i<4;i++) documents(&pages[i],d,f,i,r.test,"Bohdan March");
    Ruling seen=read_pages(pages,d->order,d->watch_id);
    assert(seen.hits==r.hits && seen.action==r.action && seen.test==r.test);
}
int main(void) {
    Desk d={.seed=204709};
    File f;
    int last_plan=-20, last[VERDICTS]={-1,-1,-1,-1,-1};
    for(int shift=0;shift<5000;shift++) {
        d.shifts=shift;
        int night=shift%2;
        d.order=STANDARD;
        for(int i=0;i<(night?8:35);i++) {
            if(i==(night?0:17)) {
                int previous=d.history.last_order[0];
                choose_order(&d);
                assert(orders[d.order].level<=d.shifts);
                if(shift) assert(previous!=d.order);
                notices[d.order]++;
            }
            int t=pick_type(&d);
            prepare(&d,&f,t);
            verify(&d,&f,t);
            int v=inspect(&d,&f).action;
            if(t==PLANS) {
                assert(played-last_plan>=9);
                last_plan=played;
            } else if(t!=REGULAR && t!=POSITIVE) assert(last[v]!=t);
            last[v]=t;
            totals[v]++;
            types[t]++;
            played++;
        }
    }
    const char *const labels[]={"Admit","Deny","Detain","Confiscate","Quarantine"};
    int targets[]={55,20,4,14,7};
    printf("%d files across 2500 day and 2500 night shifts\n",played);
    for(int i=0;i<VERDICTS;i++) {
        printf("%s %d %.3f%%\n",labels[i],totals[i],100.0*totals[i]/played);
        assert(abs(100*totals[i]-targets[i]*played)<played);
    }
    printf("Stolen plans %d %.3f%%\n", types[PLANS],100.0*types[PLANS]/played);
    assert(abs(1000*types[PLANS]-5*played)<played);
    for(int t=0;t<TYPES;t++) assert(types[t]>0);
    for(int o=0;o<COUNT_ORDERS;o++) {
        if(o) assert(notices[o]);
        assert(strlen(orders[o].rule)<=38 && strlen(orders[o].notice)<=38);
        d.order=o;
        for(int t=0;t<TYPES;t++) if(eligible(&d,t)) {
            for(int i=0;i<100;i++) {
                d.shifts=365+i*4;
                prepare(&d,&f,t);
                verify(&d,&f,t);
            }
        }
    }
    printf("Passed %d scenarios and %d directives.\n",TYPES,COUNT_ORDERS-1);
}
