#include "game.h"
#include "gba.h"
#include "assets.h"

extern void vblank(void);
extern uint8_t *render(const Game *g, unsigned ticks);

static Game game;
static volatile unsigned ticks, pressed, held;
static volatile int fx, age;
static volatile uint8_t audio;

void *memset(void *p, int c, unsigned n) {
    uint8_t *d = p;
    while (n--) *d++ = c;
    return p;
}
void *memcpy(void *dst, const void *src, unsigned n) {
    uint8_t *d = dst;
    const uint8_t *s = src;
    while (n--) *d++ = *s++;
    return dst;
}

// Two SRAM records. A power cut during a write leaves the older one usable.
typedef struct { uint32_t valid, sequence, sum; Save data; } Record;
static unsigned sequence;
static volatile uint8_t *slot(unsigned seq) {
    return (volatile uint8_t *)(0x0e000000 + (seq & 1)*1024);
}
_Static_assert(sizeof(Record) <= 1024, "Save grew beyond a slot");

static void load(void) {
    Record r;
    game_init(&game, 0);
    for (int k=0; k<2; ++k) {
        for (unsigned j=0; j<sizeof r; ++j) ((uint8_t *)&r)[j] = slot(k)[j];
        if (r.valid == 0x314c4747 && r.sequence > sequence && r.sum == checksum(&r.data,r.sequence)) {
            sequence = r.sequence;
            game_init(&game,&r.data);
        }
    }
}
static void save(void) {
    ++sequence;
    Record r = {0x314c4747, sequence, checksum(&game.s,sequence), game.s};
    volatile uint8_t *mem = slot(sequence);
    mem[0] = 0;
    for (unsigned j=1; j<sizeof r; ++j) mem[j] = ((uint8_t *)&r)[j];
    mem[0] = (uint8_t)r.valid;
    game.dirty = 0;
}

// Original two-voice pulse sequence. Values are AGB frequency register units.
static void play(void) {
    static const uint16_t notes[] = {
        0, 1046,1155,1253,1298,1379,1452,1517,1547,1602,1650,1673,1714,1750,1783,
        1798,1825,1849,1860,1881,1899,1915,1923,1937,1949
    };
    static const uint8_t music[] = {
        3,10,13,0,12,0,10,0,3,0,8,10,13,0,15,0,
        1,8,12,0,10,0,8,0,1,0,10,0,12,0,8,0,
        5,12,15,0,13,0,12,0,5,0,12,13,15,0,17,0,
        4,11,15,0,13,0,11,0,4,0,8,0,11,0,13,0
    };
    static const uint8_t effects[][6] = {
        {0},{16},{13,17},{11,8},{10},{13,15},{5,3},{13,15,17},
        {10,13,15,17,20},{8,12,15,17,19,22}
    };
    if (!audio && ticks%10 == 0) {
        int beat = (ticks/10)&63;
        int n = music[beat];
        if (n) {
            REG16(0x62) = (beat%8 ? 0x3200 : 0x5300) | 0x80;
            REG16(0x64) = 0x8000 | notes[n];
        }
    }
    if (fx && age < 30 && !(age%5) && audio < 2) {
        int n = effects[fx][age/5];
        if (n) {
            REG16(0x68) = fx == TICK ? 0x4100 : 0x8240;
            REG16(0x6c) = 0x8000 | notes[n];
        }
    }
    if (age < 30) ++age;
}

// Sample every video frame, including frames spent drawing a large puzzle.
// Latch short taps and repeat only the directional keys.
void on_frame(void) {
    static int repeat;
    unsigned keys = ~REG16(0x130) & 1023;
    unsigned arrows = keys & 0xf0;
    unsigned tap = keys & ~held;
    if (!arrows || arrows != (held & 0xf0)) repeat = 18;
    else if (!--repeat) { tap |= arrows; repeat = 6; }
    held = keys;
    pressed |= tap;
    ++ticks;
    play();
}

int main(void) {
    REG16(0x208) = 0;
    REG16(0) = 0x80;
    REG16(0x204) = 0x4317;
    copy32((void *)0x05000000, PAL, 512);
    load();
    audio = game.s.mute;
    REG16(0x84) = 0x80;
    REG16(0x80) = 0x3377;
    REG16(0x82) = 2;
    REG16(0x60) = 0;
    *(void (**volatile)(void))0x03007ffc = vblank;
    REG16(0x04) = 8;
    REG16(0x200) = 1;
    REG16(0x208) = 1;
    unsigned last = 0, written = 0, page = 0;
    for (;;) {
        REG16(0x208) = 0;
        unsigned now = ticks, keys = pressed;
        pressed = 0;
        REG16(0x208) = 1;
        game_step(&game,keys,now-last);
        last = now;
        audio = game.s.mute;
        if (game.sound) {
            REG16(0x208) = 0;
            fx = game.sound;
            age = 0;
            REG16(0x208) = 1;
        }
        if (game.dirty || (game.screen >= NET && game.screen <= ENDING && now-written >= 300)) {
            save();
            written = now;
        }
        uint8_t *frame = render(&game, now);
        page ^= 1;
        copy32((void *)(0x06000000 + page*0xa000),frame,240*160);
        unsigned t = ticks;
        while (ticks == t) {}
        REG16(0) = 0x404 | (page<<4);
    }
}
