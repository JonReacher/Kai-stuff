ENTRY(_start)
MEMORY {
  ROM (rx) : ORIGIN = 0x08000000, LENGTH = 32M
  EWRAM (rw) : ORIGIN = 0x02000000, LENGTH = 256K
  IWRAM (rwx) : ORIGIN = 0x03000000, LENGTH = 31K
}
SECTIONS {
  .text : {
    KEEP(*(.boot))
    *(.text*) *(.rodata*)
    . = ALIGN(4);
  } > ROM
  .fast : {
    __fast = .;
    *(.iwram*) *(.data*)
    . = ALIGN(4);
    __end_fast = .;
  } > IWRAM AT> ROM
  __load_fast = LOADADDR(.fast);
  .bss (NOLOAD) : {
    __bss = .;
    *(.bss*) *(COMMON)
    . = ALIGN(4);
    __end_bss = .;
  } > EWRAM
  /DISCARD/ : { *(.comment) *(.ARM.attributes) *(.ARM.exidx*) }
}
