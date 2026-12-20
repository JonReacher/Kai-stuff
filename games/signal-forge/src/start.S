.syntax unified
.cpu arm7tdmi
.arm
.section .boot,"ax",%progbits
.global _start
_start:
    b boot
    .space 188
boot:
    mov r0, #0x4000000
    mov r1, #0x80
    strh r1, [r0]
    ldr sp, =0x03007e00
    ldr r0, =_bss
    ldr r1, =_end
    mov r2, #0
1:
    cmp r0, r1
    strlo r2, [r0], #4
    blo 1b
    ldr r0, =game_main
    bx r0
    .ltorg

// The BIOS calls this ARM routine on VBlank with r0-r3, ip and lr saved.
// Capture each key sample even when the other page is still being drawn.
.global sample_keys
sample_keys:
    mov r0, #0x04000000
    add r1, r0, #0x200
    mov r2, #1
    strh r2, [r1, #2]
    add r0, r0, #0x100
    ldrh r2, [r0, #0x30]
    ldr r1, =samples
    ldr r3, [r1]
    add r0, r1, #4
    str r2, [r0, r3, lsl #2]
    add r3, r3, #1
    and r3, r3, #63
    str r3, [r1]
    bx lr
    .ltorg
