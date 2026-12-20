ENTRY(_start)
MEMORY {
    ROM : ORIGIN = 0x08000000, LENGTH = 32M
    RAM : ORIGIN = 0x03000000, LENGTH = 28K
}
SECTIONS {
    .text : { KEEP(*(.boot)) KEEP(*(.backup)) *(.text*) *(.rodata*) } >ROM
    .data : { *(.data*) } >RAM
    ASSERT(SIZEOF(.data) == 0, "Initialize writable globals at startup")
    .bss (NOLOAD) : {
        . = ALIGN(4);
        _bss = .;
        *(.bss*) *(COMMON)
        . = ALIGN(4);
        _end = .;
    } >RAM
    /DISCARD/ : { *(.ARM.exidx*) *(.ARM.extab*) *(.comment*) }
}
