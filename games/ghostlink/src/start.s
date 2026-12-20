.syntax unified
.cpu arm7tdmi
.arm
.section .boot,"ax"
.global _start
_start:
    b boot
    .space 188
boot:
    mov r0, #0x1f
    msr cpsr_c, r0
    ldr sp, =0x03007f00
    ldr r0, =__load_fast
    ldr r1, =__fast
    ldr r2, =__end_fast
1:  cmp r1, r2
    ldrlo r3, [r0], #4
    strlo r3, [r1], #4
    blo 1b
    ldr r1, =__bss
    ldr r2, =__end_bss
    mov r3, #0
2:  cmp r1, r2
    strlo r3, [r1], #4
    blo 2b
    ldr r0, =main
    bx r0

.section .iwram,"ax"
.arm
.global vblank
vblank:
    @ The BIOS has saved r0-r3, r12 and lr. Acknowledge VBlank.
    mov r0, #0x04000000
    add r0, r0, #0x200
    mov r1, #1
    strh r1, [r0,#2]
    push {r0, lr}
    ldr r0, =on_frame
    mov lr, pc
    bx r0
    pop {r0, lr}
    bx lr
