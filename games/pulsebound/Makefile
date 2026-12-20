ZIG ?= zig
PYTHON ?= python3
CFLAGS = -std=c11 -Wall -Wextra -Werror -ffreestanding -fno-builtin -fno-stack-protector -Ibuild
SOURCES = src/game.c src/draw.h src/screen.h src/platform.h build/art.h
ARM = $(ZIG) cc -target thumb-freestanding-eabi -mcpu=arm7tdmi
WEB = $(ZIG) cc -target wasm32-freestanding

.PHONY: all test rom-test
all: Pulsebound.gba Pulsebound.html

build:
	mkdir -p build

build/art.h: tools/art.py | build
	$(PYTHON) $<

build/game.elf: $(SOURCES) src/boot.s src/cart.ld
	$(ARM) $(CFLAGS) -Wno-unused-command-line-argument -Os -g -DGBA src/boot.s src/game.c -nostdlib -Wl,-T,src/cart.ld -o $@

Pulsebound.gba: build/game.elf tools/header.py
	$(ZIG) objcopy -O binary $< build/game.bin
	$(PYTHON) tools/header.py build/game.bin $@

build/game.wasm: $(SOURCES)
	$(WEB) $(CFLAGS) -O2 -nostdlib -Wl,--no-entry,--export-dynamic,--strip-all src/game.c -o $@

Pulsebound.html: web/template.html tools/pack.py build/game.wasm Pulsebound.gba
	$(PYTHON) tools/pack.py

build/test: tests/game.c $(SOURCES)
	$(CC) -std=c11 -Wall -Wextra -Werror -O2 -Ibuild $< -o $@

test: all build/test
	build/test

rom-test: all
	$(PYTHON) tests/rom.py

.PHONY: browser-test
browser-test: all
	$(PYTHON) tests/browser.py
