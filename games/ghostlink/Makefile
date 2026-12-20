CROSS ?= arm-none-eabi-
CC = $(CROSS)gcc
PYTHON ?= python3
ARCH = -mcpu=arm7tdmi -mthumb-interwork
CFLAGS = $(ARCH) -mthumb -O2 -Wall -Wextra -Werror -ffreestanding -fno-strict-aliasing -Ibuild -MMD
OBJ = build/start.o build/game.o build/draw.o build/video.o build/main.o build/data.o
ROM = Ghostlink.gba

all: $(ROM)

build:
	mkdir -p $@

build/assets.h build/graphics.bin &: tools/art.py tools/scenery.py | build
	$(PYTHON) tools/art.py

build/%.o: src/%.c build/assets.h | build
	$(CC) $(CFLAGS) -c $< -o $@

build/start.o: src/start.s | build
	$(CC) $(ARCH) -c $< -o $@

build/data.o: src/data.s build/graphics.bin
	$(CC) $(ARCH) -c $< -o $@

build/game.elf: $(OBJ) gba.ld
	$(CC) $(ARCH) -mthumb -nostdlib -T gba.ld -Wl,-Map=build/game.map $(OBJ) -lgcc -o $@

$(ROM): build/game.elf tools/header.py
	$(CROSS)objcopy -O binary $< $@
	$(PYTHON) tools/header.py $@

test: | build
	cc -std=c11 -O2 -Wall -Wextra -Werror -Isrc tests/test.c src/game.c -o build/test
	./build/test

smoke: $(ROM)
	$(PYTHON) tests/smoke.py

clean:
	$(RM) -r build $(ROM)

.PHONY: all clean test smoke
-include $(OBJ:.o=.d)

.PHONY: release
release: test smoke
	mkdir -p release
	cp $(ROM) build/title.png build/net.png build/rotate.png build/code.png build/lab.png build/wii.png \
	    build/zone4.png build/late.png release/
	chmod 644 release/$(ROM)
