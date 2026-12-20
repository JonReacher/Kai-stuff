.section .rodata
.balign 4
.global graphics
graphics:
.incbin "build/graphics.bin"
.balign 4
.ascii "SRAM_V113"
