.syntax unified
.cpu arm7tdmi
.arm
.section .boot,"ax"
.global _start
_start:
    b reset
    .space 188
reset:
    mov sp, #0x03000000
    add sp, sp, #0x7f00
    ldr r0, =__bss_start
    ldr r1, =__bss_end
    mov r2, #0
1:
    cmp r0, r1
    strlo r2, [r0], #4
    blo 1b
    ldr r0, =game
    bx r0
