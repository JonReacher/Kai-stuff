ENTRY(_start)
MEMORY {
    ROM (rx) : ORIGIN = 0x08000000, LENGTH = 32M
    RAM (rw) : ORIGIN = 0x02000000, LENGTH = 256K
    FAST (rwx) : ORIGIN = 0x03000000, LENGTH = 28K
}
SECTIONS {
    .text : { KEEP(*(.boot)) *(.rodata*) } >ROM
    .iwram : {
        __fast_start = .;
        *(.text*)
        . = ALIGN(4);
        __fast_end = .;
    } > FAST AT>ROM
    __fast_rom = LOADADDR(.iwram);
    .data : { *(.data*) } >RAM
    .bss (NOLOAD) : {
        __bss_start = .;
        *(.bss*) *(COMMON)
        . = ALIGN(4);
        __bss_end = .;
    } >RAM
    ASSERT(SIZEOF(.data) == 0, "Use const ROM data or initialize at runtime")
    /DISCARD/ : { *(.ARM.exidx*) *(.ARM.extab*) }
}
