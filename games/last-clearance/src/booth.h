#pragma once
#include "papers.h"

// 0.1 EWRAM layout. First 32 bytes also form the two alternating SRAM records.
typedef struct {
    u32 sequence;
    int bank, replacements, days, nights, day_best, night_best;
    u32 checksum;
    int night;
    u32 entropy;
    int keys, index, total, pay, talk, rounds, delays, right, deck[12];
    int code, face, id, wanted, timer, tab, tested, job;
} Booth;
_Static_assert(sizeof(Booth)==0x98,"0.1 framebuffer offset");

typedef struct {
    u32 magic, sequence, owned;
    History history;
    u8 story, last_chat[4], padding[2];
    u32 checksum;
} Profile;
typedef struct {
    Desk desk;
    File file;
    Profile profile;
    int chats, story_seen, tested;
} Session;

#define G (*(volatile Booth *)0x02000000)
#define S (*(Session *)0x02020000)
#define SCREEN ((volatile u16 *)0x02000098)
#define HW(addr) (*(volatile u16 *)(addr))
#define BASE(offset) (0x08000000u+(offset))
#define ORIGINAL(offset) (BASE(offset)+1u)
#define NAMES ((const char *const *)BASE(0x61f8))
#define legacy_save ((void (*)(void))ORIGINAL(0x2f8))
#define title ((void (*)(const char *))ORIGINAL(0x62c))
#define footer ((void (*)(const char *))ORIGINAL(0x5bc))
#define text ((int (*)(int,int,const char *,int,int))ORIGINAL(0xd4))
#define background ((void (*)(int))ORIGINAL(0xbd0))
enum { A=1,B=2,SELECT=4,START=8,RIGHT=16,LEFT=32,UP=64,DOWN=128,R=256,L=512 };
enum { INK=0xc41, SLATE=0x2906, GOLD=0x2aff, LIGHT=0x67bf, GREEN=0x5f6d,
       GREY=0x5ad3, RED=0x2dff, NAVY=0x1883 };
enum { COFFEE, PLANT, PENNANT, LAMP, AERIAL, TICKET, RECORD, CLOCK, SHELF, BIKE, STOCK };
void present(void);
int wait_key(void);
void center(int y,const char *s,int color);
void box(int x,int y,int w,int h,int color);
void save_profile(void);
void load_profile(void);
void decorate(void);
void shop(void);
