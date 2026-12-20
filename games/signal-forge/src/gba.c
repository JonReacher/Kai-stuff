#include "ui.h"
#define REG(a) (*(volatile uint16_t *)(0x4000000 + (a)))
// Emulator / flash cart save detection.
__attribute__((used, section(".backup"))) const char backup[] = "SRAM_V113";
void *memcpy(void *out, const void *in, unsigned n) {
    uint8_t *d = out;
    const uint8_t *s0 = in;
    while (n--)
        *d++ = *s0++;
    return out;
}
void *memset(void *out, int c, unsigned n) {
    uint8_t *d = out;
    while (n--)
        *d++ = c;
    return out;
}
void __aeabi_memcpy(void *d, const void *a, unsigned n) {
    memcpy(d, a, n);
}
void __aeabi_memcpy4(void *d, const void *a, unsigned n) {
    memcpy(d, a, n);
}
void __aeabi_memclr4(void *d, unsigned n) {
    memset(d, 0, n);
}
void __aeabi_memclr(void *d, unsigned n) {
    memset(d, 0, n);
}

static const int notes[] = {1046, 1102, 1155, 1205, 1253, 1297, 1339, 1379, 1417, 1452, 1485, 1517,
                            1547, 1575, 1601, 1626, 1650, 1673, 1694, 1714, 1732, 1750, 1767, 1783,
                            1798, 1811, 1825, 1837, 1849, 1860, 1871, 1881, 1890, 1899, 1908, 1915};
void sfx(int id) {
    static const int tones[] = {26, 31, 4, 33, 35, 2, 28};
    if (!g.sound) return;
    REG(0x60) = id == S_HIT ? 0x2b : 0;
    REG(0x62) = id == S_MOVE ? 0x413b : 0x8256;
    REG(0x64) = 0xc000 | notes[tones[id]];
}
// Three instrumental pieces. Each uses eight chords, changing lead
// patterns and alternating bass rhythms over four phrases.
typedef struct {
    int beat, root[8], minor, phrase[4][8];
} Song;
static const Song songs[] = {{14,
                              {12, 9, 5, 7, 9, 5, 12, 7},
                              0x12,
                              {{0, 2, 3, -1, 4, 5, -1, 2},
                               {3, -1, 4, 2, 3, -1, 1, 2},
                               {-1, 1, 2, 4, 3, 2, 1, -1},
                               {0, -1, 2, -1, 5, 4, 2, -1}}},
                             {17,
                              {5, 7, 4, 9, 5, 2, 7, 12},
                              0x2c,
                              {{3, -1, 2, -1, -1, 1, 2, -1},
                               {4, 3, -1, 1, -1, 2, 3, -1},
                               {0, -1, 3, 5, -1, -1, 4, 3},
                               {-1, 5, -1, 3, -1, 2, -1, 1}}},
                             {11,
                              {9, 7, 5, 4, 2, 5, 9, 7},
                              0x51,
                              {{0, -1, 3, 2, -1, 4, -1, 2},
                               {1, 2, -1, 3, 5, 4, 3, -1},
                               {5, 2, 3, -1, 4, 1, 2, -1},
                               {3, -1, 0, 1, 2, -1, 4, 3}}}};
static void wave_init(void) {
    REG(0x70) = 0x40;
    for (int i = 0; i < 8; i++) {
        int n = i < 4 ? i * 4 : 31 - i * 4, d = i < 4 ? 1 : -1;
        REG(0x90 + 2 * i) = (n << 4) | (n + d) | ((n + 2 * d) << 12) | ((n + 3 * d) << 8);
    }
    REG(0x70) = 0x80;
}
void music(int dt) {
    static int phase, step, track;
    if (!g.music) return;
    const Song *song = songs + track;
    phase += dt;
    if (phase < song->beat) return;
    phase %= song->beat;
    int bar = (step / 8) % 8, part = step / 64, pulse = step % 8;
    int root = song->root[bar], third = (song->minor >> bar) & 1 ? 3 : 4;
    int chord[] = {0, third, 7, 12, 14, 12 + third};
    int note = song->phrase[(part + (bar & 1)) % 4][pulse];
    if (note >= 0) {
        REG(0x68) = 0x3154 | (part & 1 ? 0x80 : 0);
        REG(0x6c) = 0xc000 | notes[root + chord[note]];
    }
    if (pulse == 0 || pulse == 4 || (part == 2 && pulse == 6)) {
        REG(0x72) = 0x60c8;
        REG(0x74) = 0xc000 | notes[root + (pulse == 4 ? 7 : 0)];
    }
    if (++step == 256) {
        step = 0;
        track = (track + 1) % COUNT(songs);
    }
}
// First word is the producer index, followed by a 64-sample ring.
volatile uint32_t samples[65];
extern void sample_keys(void);
static void sync_frame(void) {
    while (REG(6) >= 160) {
    }
    while (REG(6) < 160) {
    }
}
void game_main(void) {
    REG(0x204) = 0x4317;
    REG(0x84) = 0x80;
    REG(0x80) = 0x7777;
    REG(0x82) = 2;
    wave_init();
    for (int i = 0; i < 256; i++)
        ((volatile uint16_t *)0x5000000)[i] = colors[i];
    init();
    *(void (*volatile *)(void))0x03007ffc = sample_keys;
    REG(4) = 8;
    REG(0x200) = 1;
    REG(0x208) = 1;
    uint32_t part = 0, read = 0, flip = 0;
    while (1) {
        while (read == samples[0]) {
        }
        uint32_t end = samples[0];
        while (read != end) {
            // The GBA clocks 280896 cycles per frame at 2^24 Hz.
            // Retain the fraction to keep 60 game ticks per second.
            part += 280896 * 60;
            int dt = part >> 24;
            part &= 0xffffff;
            step((~samples[1 + read]) & 1023, dt);
            read = (read + 1) & 63;
            music(dt);
        }
        if (dirty) {
            screen = (uint16_t *)(flip ? 0x600a000 : 0x6000000);
            draw();
            dirty = 0;
            sync_frame();
            REG(0) = 0x404 | (flip << 4);
            flip ^= 1;
        }
    }
}
