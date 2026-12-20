.DELETE_ON_ERROR:
# Requires Zig 0.13.0, Python 3 and GNU make. Native tests use a host C compiler.
ZIG ?= zig
PYTHON ?= python3
CORE = src/ports.c src/catalog.c src/sim.c src/badges.c src/save.c
UI = src/network.c src/gfx.c src/scene.c src/app.c src/arcade.c build/art.c
WARN = -Wall -Wextra -Werror -std=c11 -Isrc
CART = -target thumb-freestanding-eabi -mcpu=arm7tdmi -O2 -ffreestanding -fno-builtin -nostdlib
ROM = build/SignalForge.gba
.PHONY: all test clean
all: $(ROM)
build:
	mkdir -p build
build/art.c: tools/art.py | build
	$(PYTHON) $< > $@
build/cart.elf: $(CORE) $(UI) src/start.S src/gba.c src/cart.ld src/game.h src/ui.h Makefile
	$(ZIG) cc $(CART) $(WARN) -Wl,-T,src/cart.ld src/start.S src/gba.c $(CORE) $(UI) -o $@
$(ROM): build/cart.elf tools/header.py
	$(ZIG) objcopy -O binary $< $@
	$(PYTHON) tools/header.py $@
build/test: tests/test.c $(CORE) $(UI) src/game.h src/ui.h Makefile
	$(CC) -DHOST $(WARN) -O2 tests/test.c $(CORE) $(UI) -o $@
test: build/test
	./build/test
clean:
	$(RM) -r build
.PHONY: check
check: test
	$(CC) -DHOST $(WARN) -O1 -g -fsanitize=address,undefined -fno-sanitize-recover=all tests/test.c $(CORE) $(UI) -o build/check
	./build/check controller

.PHONY: release
release: $(ROM) test
	cp $(ROM) SignalForge.gba
