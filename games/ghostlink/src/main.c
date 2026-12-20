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
    while (n--)
        *d++ = c;
    return p;
}
void *memcpy(void *dst, const void *src, unsigned n) {
    uint8_t *d = dst;
    const uint8_t *s = src;
    while (n--)
        *d++ = *s++;
    return dst;
}

// Reserve the first 4 KiB for saves from older builds. Alternate between
// two records so interrupted writes always leave the last checkpoint valid.
typedef struct {
    uint32_t valid, sequence, sum;
    Save data;
} Record;
static unsigned sequence;
static volatile uint8_t *slot(unsigned seq) {
    return (volatile uint8_t *)(0x0e001000 + (seq & 1) * 1024);
}
_Static_assert(sizeof(Record) <= 1024, "Save grew beyond a slot");

static void load(void) {
    Record r;
    game_init(&game, 0);
    for (int k = 0; k < 2; ++k) {
        for (unsigned j = 0; j < sizeof r; ++j)
            ((uint8_t *)&r)[j] = slot(k)[j];
        if (r.valid == 0x324e4c47 && r.sequence > sequence && r.sum == checksum(&r.data, r.sequence)) {
            sequence = r.sequence;
            game_init(&game, &r.data);
        }
    }
}
static void save(void) {
    ++sequence;
    Record r = {0x324e4c47, sequence, checksum(&game.s, sequence), game.s};
    volatile uint8_t *mem = slot(sequence);
    mem[0] = 0;
    for (unsigned j = 1; j < sizeof r; ++j)
        mem[j] = ((uint8_t *)&r)[j];
    mem[0] = (uint8_t)r.valid;
    game.dirty = 0;
}

// Brief pulse clicks only. Leave the channel silent between commands.
static void play(void) {
    static const uint16_t notes[][3] = {
        [SILENT] = {0},  [TICK] = {1800},         [ENTER] = {1750, 1849},
        [BACK] = {1640}, [DENIED] = {1200, 1100}, [SUCCESS] = {1750, 1849, 1915}};
    if (fx && !audio && age < 15 && age % 5 == 0) {
        int freq = notes[fx][age / 5];
        if (freq) {
            REG16(0x68) = fx == TICK ? 0x2100 : 0x4140;
            REG16(0x6c) = 0x8000 | freq;
        }
    }
    if (age < 15) ++age;
}

// Latch short taps during rendering. Only directions auto-repeat.
void on_frame(void) {
    static int repeat;
    unsigned keys = ~REG16(0x130) & 1023;
    unsigned arrows = keys & 0xf0;
    unsigned tap = keys & ~held;
    if (!arrows || arrows != (held & 0xf0))
        repeat = 18;
    else if (!--repeat) {
        tap |= arrows;
        repeat = 6;
    }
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
    audio = game.s.silent;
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
        game_step(&game, keys, now - last);
        last = now;
        audio = game.s.silent;
        if (game.sound) {
            REG16(0x208) = 0;
            fx = game.sound;
            age = 0;
            REG16(0x208) = 1;
        }
        if (game.dirty || (game.screen < HELP && now - written >= 300)) {
            save();
            written = now;
        }
        uint8_t *frame = render(&game, now);
        page ^= 1;
        copy32((void *)(0x06000000 + page * 0xa000), frame, 240 * 160);
        unsigned t = ticks;
        while (ticks == t) {
        }
        REG16(0) = 0x404 | (page << 4);
    }
}
