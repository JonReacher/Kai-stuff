// GBA display, sound, cartridge save and input.
typedef unsigned char u8;
typedef unsigned short u16;
typedef unsigned int u32;
#include "build/art.h"

#define HW(offset) (*(volatile u16 *)(0x04000000u+(offset)))
#define VRAM ((u16 *)0x06000000)
#define BLOCK(n) (VRAM+1024*(n))
#define DISPLAY HW(0)
#define BLANK 128
#define MENU 0x100
#define TITLE_BG 0x900
#define FIELD 0x1740
#define LEN(a) (int)(sizeof(a)/sizeof((a)[0]))
enum { A=1,B=2,SELECT=4,START=8,RIGHT=16,LEFT=32,UP=64,DOWN=128,R=256,L=512 };
enum { WHITE,GOLD,AQUA,RED,SELECTED,STEEL,MINT,PAPER,GREEN,ORANGE };
static u16 keys, pressed, display, flash, scrollX, scrollY;
static unsigned ticks, seed;
static u16 ui[32*20] __attribute__((aligned(4)));
typedef struct { u16 y,x,tile,pad; } Obj;
static Obj objects[128] __attribute__((aligned(4)));
static int used;
static int absval(int x){ return x<0?-x:x; }
static int clamp(int a,int lo,int hi){ return a<lo?lo:a>hi?hi:a; }
static unsigned random16(void){
    seed=seed*1664525u+1013904223u;
    return seed>>16;
}

static void dma(void *dst,const void *src,int bytes){
    *(volatile u32 *)0x40000d4=(u32)src;
    *(volatile u32 *)0x40000d8=(u32)dst;
    *(volatile u32 *)0x40000dc=0x84000000u|(bytes>>2);
    __asm__ volatile("nop\nnop" ::: "memory");
}
static void fill(u16 *dst,int n,u16 val){
    while(n--) *dst++=val;
}
static void init(void){
    DISPLAY=BLANK;
    HW(0x204)=0x4317; // prefetch, SRAM 8 cycles, WS0 3/1
    dma((void *)0x05000000,colors,sizeof(colors));
    dma((void *)0x05000200,colors,sizeof(colors));
    dma(BLOCK(20),font_tiles,sizeof(font_tiles));
    dma(BLOCK(32),sprites,sizeof(sprites));
    HW(8)=24*256+8; // UI
    HW(10)=26*256+0x4000+128+1; // shade
    HW(12)=28*256+0x4000+128+2; // terrain
    HW(14)=30*256+128+3; // splash
    for(int i=0;i<600;i++) BLOCK(30)[i/30*32+i%30]=i;
    HW(0x84)=128;
    HW(0x80)=0xff77;
    HW(0x82)=2;
}
static void present(void){
    while(HW(6)>=160){}
    while(HW(6)<160){}
    for(int i=used;i<128;i++) objects[i].y=512;
    dma((void *)0x07000000,objects,sizeof(objects));
    dma(BLOCK(24),ui,sizeof(ui));
    HW(0x14)=HW(0x18)=scrollX;
    HW(0x16)=HW(0x1a)=scrollY;
    HW(0x50)=flash ? 0xbf : 0x442;
    HW(0x52)=0x060a;
    HW(0x54)=flash;
    volatile u16 *pal=(volatile u16 *)0x05000000;
    int blue=ticks&16;
    for(int i=0;i<4;i++){
        pal[160+i]=colors[(blue?52:50)+i];
        pal[164+i]=colors[(blue?67:69)+i];
    }
    if(display==TITLE_BG){
        pal[159]=colors[blue?159:157];
        pal[72]=colors[blue?70:72];
    }else{
        pal[159]=colors[159]; pal[72]=colors[72];
    }
    DISPLAY=display;
    u16 k=(~HW(0x130))&1023;
    pressed=k&~keys;
    keys=k;
    ticks++;
    used=0;
    flash=0;
    fill(ui,LEN(ui),256);
}
static void obj(int x,int y,int id){
    if(x<=-16||x>=240||y<=-16||y>=160||used>=128) return;
    Obj *o=objects+used++;
    o->x=(x&511)|0x4000;
    o->y=(y&255)|0x2000;
    o->tile=id*8+1024;
}
static void rect(int x,int y,int w,int h,int color){
    for(int i=0;i<h;i++) fill(ui+(y+i)*32+x,w,416+4096*color);
}
static void put(int x,int y,int ch,int color){
    // Keep the backing under glyphs on solid panels and over the HUD.
    if(ui[y*32+x]&128) ch|=128;
    ui[y*32+x]=ch|256|(color<<12);
}
static void text(int x,int y,int color,const char *s){
    while(*s && x<30){
        put(x++,y,*s+(color==SELECTED||color==MINT||color==PAPER?128:0),color);
        s++;
    }
}
static int length(const char *s){
    int n=0;
    while(s[n]) n++;
    return n;
}
static void center(int y,int c,const char *s){ text((30-length(s))/2,y,c,s); }
static void number(int x,int y,int color,int value,int digits){
    while(digits--){
        put(x+digits,y,'0'+value%10+(color==SELECTED?128:0),color);
        value/=10;
    }
}
static int cycle(int at,int count){
    int dir=!!(pressed&(DOWN|RIGHT))-!!(pressed&(LEFT|UP));
    if(at+dir<0) return count-1;
    if(at+dir>=count) return 0;
    return at+dir;
}

// PSG square wave, noise bursts and a low, syncopated title ostinato.
static void tone(int pitch,int envelope){
    HW(0x68)=envelope|128;
    HW(0x6c)=0x8000|pitch;
}
static void noise(int pitch){
    HW(0x78)=0xb100;
    HW(0x7c)=0x8000|pitch;
}
static void music(void){
    static const int bass[]={858,0,858,1047,0,858,1253,0,858,858,0,1047,0,712,0,458};
    if(ticks%12) return;
    int note=bass[(ticks/12)%16];
    if(note){
        HW(0x60)=0;
        HW(0x62)=0x4340;
        HW(0x64)=0x8000|note;
    }
    if(ticks%48==24){
        HW(0x78)=0x3100;
        HW(0x7c)=0x8025;
    }
    if(ticks%96==0) tone(ticks%192?1798:1750,0x3400);
}

__attribute__((used)) const char saveType[]="SRAM_V113";
static volatile u8 *const sram=(volatile u8 *)0x0e000000;
static int unlocked;
static void readSave(void){
    if(sram[0]!='M'||sram[1]!='T'||sram[2]!=1||sram[3]>19){
        for(int i=3;i<24;i++) sram[i]=0;
        sram[0]='M'; sram[1]='T'; sram[2]=1;
    }
    unlocked=sram[3];
}
