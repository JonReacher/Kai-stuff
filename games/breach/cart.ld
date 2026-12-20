ENTRY(_start)
MEMORY {
    ROM (rx) : ORIGIN = 0x08000000, LENGTH = 32M
    RAM (rw) : ORIGIN = 0x02000000, LENGTH = 256K
}
SECTIONS {
    .text : { KEEP(*(.boot)) *(.text*) *(.rodata*) } >ROM
    .data : { *(.data*) } >RAM
    .bss (NOLOAD) : {
        __bss_start = .;
        *(.bss*) *(COMMON)
        . = ALIGN(4);
        __bss_end = .;
    } >RAM
    ASSERT(SIZEOF(.data) == 0, "Use const ROM data or initialize at runtime")
}
