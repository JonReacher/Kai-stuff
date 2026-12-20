// Mode 4 uses two 8-bit pixels per halfword. VRAM requires 16-bit writes.
#include "art.h"
static u16 *video;
static inline void dot(int x,int y,int c) {
    if((u32)x>=240 || (u32)y>=160) return;
    u16 *p=video+120*y+(x>>1);
    *p=(x&1)?((*p&255)|(c<<8)):((*p&0xff00)|c);
}
static void rect(int x,int y,int w,int h,int color) {
    int x2=min(240,x+w),y2=min(160,y+h);
    x=max(x,0); y=max(y,0);
    if(x>=x2) return;
    for(;y<y2;y++) {
        if(x&1) dot(x,y,color);
        for(int i=(x+1)/2;i<x2/2;i++) video[120*y+i]=color*257;
        if(x2&1) dot(x2-1,y,color);
    }
}
static void backdrop(const u8 *src) {
#ifdef GBA
    volatile u32 *dma=(volatile u32*)0x040000d4;
    dma[0]=(u32)src;
    dma[1]=(u32)video;
    dma[2]=0x84000000|9600;
    __asm__ volatile("nop\n nop":::"memory");
#else
    for(int i=0;i<38400;i++) ((u8*)video)[i]=src[i];
#endif
}
static void line(int x,int y,int u,int v,int c) {
    int a=max(x-u,u-x),b=-max(y-v,v-y),e=a+b;
    while(1) {
        dot(x,y,c);
        if(x==u && y==v) return;
        int k=e*2;
        if(k>=b) { e+=b; x+=x<u?1:-1; }
        if(k<=a) { e+=a; y+=y<v?1:-1; }
    }
}
static void circle(int u,int v,int r,int c,int dashed) {
    int x=r,y=0,e=1-r;
    while(x>=y) {
        if(!dashed || ((y+frame/2)&3)<2) {
            dot(u+x,v+y,c); dot(u+x,v-y,c); dot(u-x,v+y,c); dot(u-x,v-y,c);
            dot(u+y,v+x,c); dot(u+y,v-x,c); dot(u-y,v+x,c); dot(u-y,v-x,c);
        }
        y++;
        if(e<0) e+=2*y+1;
        else { x--; e+=2*(y-x)+1; }
    }
}
static void outline(int x,int y,int w,int h,int c) {
    rect(x,y,w,1,c);
    rect(x,y+h-1,w,1,c);
    rect(x,y,1,h,c);
    rect(x+w-1,y,1,h,c);
}
static void diamond(int x,int y,int r,int c) {
    for(int i=0;i<=r;i++) {
        int width=1+(r-i)*2;
        rect(x-r+i,y-i,width,1,c);
        if(i) rect(x-r+i,y+i,width,1,c);
    }
}
// Four square corner marks around a sight or a selected menu cell.
static void brackets(int x,int y,int w,int h,int size,int c) {
    for(int i=0;i<=1;i++) for(int j=0;j<=1;j++) {
        rect(x+i*(w-size),y+j*(h-1),size,1,c);
        rect(x+i*(w-1),y+j*(h-size),1,size,c);
    }
}
// Five columns per glyph, low bit at the top of the character.
static const u8 glyph[59][5]={
    ['!'-32]={0,0,95,0,0}, ['+'-32]={8,8,62,8,8}, ['-'-32]={8,8,8,8,8},
    ['.'-32]={0,96,96,0,0}, ['/'-32]={96,16,8,4,3}, [':'-32]={0,0,54,0,0},
    ['<'-32]={8,20,34,65,0}, ['>'-32]={0,65,34,20,8}, ['?'-32]={2,1,89,9,6},
    ['0'-32]={62,81,73,69,62}, {0,66,127,64,0}, {98,81,73,73,70},
    {34,65,73,73,54}, {24,20,18,127,16}, {39,69,69,69,57}, {60,74,73,73,48},
    {1,113,9,5,3}, {54,73,73,73,54}, {6,73,73,41,30},
    ['A'-32]={126,9,9,9,126}, {127,73,73,73,54}, {62,65,65,65,34},
    {127,65,65,65,62}, {127,73,73,73,65}, {127,9,9,9,1}, {62,65,73,73,122},
    {127,8,8,8,127}, {65,65,127,65,65}, {32,64,65,63,1}, {127,8,20,34,65},
    {127,64,64,64,64}, {127,2,12,2,127}, {127,4,8,16,127}, {62,65,65,65,62},
    {127,9,9,9,6}, {62,65,81,33,94}, {127,9,25,41,70}, {38,73,73,73,50},
    {1,1,127,1,1}, {63,64,64,64,63}, {31,32,64,32,31}, {63,64,56,64,63},
    {99,20,8,20,99}, {3,4,120,4,3}, {97,81,73,69,67}
};
static int textWidth(const char *s,int weight) {
    int w=0;
    while(*s++) w+=5+weight;
    return w;
}
static int print(int x,int y,const char *s,int c,int weight) {
    while(*s) {
        const u8 *g=glyph[*s++-32];
        for(int i=0;i<5;i++) {
            int bits=g[i];
            for(int j=0;bits;j++,bits>>=1) if(bits&1) {
                dot(x+i,y+j,c);
                if(weight==2) dot(x+i+1,y+j,c);
            }
        }
        x+=5+weight;
    }
    return x;
}
static int text(int x,int y,const char *s,int c) { return print(x,y,s,c,1); }
static void center(int y,const char *s,int c,int weight) {
    print(121-textWidth(s,weight)/2,y,s,c,weight);
}
static int number(int x,int y,int n,int c) {
    char buf[12]; int i=11;
    buf[i]=0;
    do { buf[--i]='0'+n%10; n/=10; } while(n);
    return text(x,y,buf+i,c);
}
