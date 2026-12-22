/* No CRT. Keep mutable variables in the explicit EWRAM session. */
SECTIONS {
    . = 0x08020000;
    .text : { *(.text .text.*) *(.rodata .rodata.*) *(.glue_7*) }
    .data : { *(.data .data.*) }
    .bss : { *(.bss .bss.*) *(COMMON) }
    ASSERT(SIZEOF(.data) == 0 && SIZEOF(.bss) == 0, "Unexpected static RAM")
    /DISCARD/ : { *(.comment) *(.ARM.attributes) *(.ARM.exidx*) }
}
