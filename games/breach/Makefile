PREFIX ?= arm-none-eabi-
CFLAGS = -std=c11 -Wall -Wextra -Werror -mcpu=arm7tdmi -mthumb -O2 -ffreestanding -fno-builtin
LD = -nostdlib -Wl,-T,cart.ld -lgcc

Breach.gba: build/breach.elf header.py
	$(PREFIX)objcopy -O binary $< build/breach.bin
	python3 header.py build/breach.bin $@

build/breach.elf: boot.s cart.ld main.c academy.h engine.h play.h screens.h build/art.h build/levels.h
	$(PREFIX)gcc $(CFLAGS) boot.s main.c $(LD) -o $@
	$(PREFIX)size $@

build/art.h: art.py | build
	python3 art.py > $@.tmp && mv $@.tmp $@

build/levels.h: levels.py | build
	python3 levels.py > $@.tmp && mv $@.tmp $@

build:
	mkdir -p build

.PHONY: test
test: Breach.gba
	python3 test.py
