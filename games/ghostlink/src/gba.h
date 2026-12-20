#ifndef GBA_H
#define GBA_H

#include <stdint.h>
#define REG16(address) (*(volatile uint16_t *)(0x04000000 + (address)))
#define REG32(address) (*(volatile uint32_t *)(0x04000000 + (address)))
#define FAST __attribute__((section(".iwram"), long_call, noinline))

// DMA3, 32-bit aligned transfers. Count is in bytes.
static inline void copy32(void *dest, const void *src, unsigned count) {
    REG32(0xd4) = (uintptr_t)src;
    REG32(0xd8) = (uintptr_t)dest;
    REG32(0xdc) = 0x84000000u | (count>>2);
}

static inline void clear32(void *dest, unsigned count) {
    static uint32_t zero; // DMA source must reside in RAM for fixed addressing.
    REG32(0xd4) = (uintptr_t)&zero;
    REG32(0xd8) = (uintptr_t)dest;
    REG32(0xdc) = 0x85000000u | (count>>2);
}

#endif
