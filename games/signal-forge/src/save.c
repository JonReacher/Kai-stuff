#include "game.h"
// Alternate SRAM records. Write the validity byte last, so power loss
// during an update leaves the older company intact.
#ifdef HOST
uint8_t save_ram[32768];
#define RAM save_ram
#else
#define RAM ((volatile uint8_t *)0x0e000000)
#endif
#define STRIDE 8192
#define MAGIC 0x53460001u
typedef struct {
    uint32_t magic, serial;
    Company data;
    uint32_t check;
} Record;
_Static_assert(sizeof(Record) <= STRIDE, "Save record too large");
static uint32_t serial;
static Record temp;
static uint32_t check(void) {
    uint32_t value = 1;
    uint8_t *data = (uint8_t *)&temp;
    for (unsigned i = 0; i < sizeof(temp) - 4; i++)
        value = value * 33 + data[i];
    return value;
}
void save(void) {
    temp.magic = MAGIC;
    temp.serial = ++serial;
    temp.data = g;
    temp.check = check();
    volatile uint8_t *p = RAM + (serial & 1) * STRIDE;
    uint8_t *data = (uint8_t *)&temp;
    p[0] = 0;
    for (unsigned i = 1; i < sizeof(temp); i++)
        p[i] = data[i];
    p[0] = data[0];
}
bool restore(void) {
    serial = 0;
    for (int j = 0; j < 2; j++) {
        for (unsigned i = 0; i < sizeof(temp); i++)
            ((uint8_t *)&temp)[i] = RAM[j * STRIDE + i];
        if (temp.magic == MAGIC && temp.serial > serial && temp.check == check()) {
            g = temp.data;
            serial = temp.serial;
        }
    }
    if (serial) recalc();
    return serial != 0;
}
