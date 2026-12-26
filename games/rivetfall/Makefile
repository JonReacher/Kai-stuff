# Build with GNU Make and MinGW-w64, from MSYS2 or Linux.
CROSS ?= x86_64-w64-mingw32-
WINCXX ?= $(CROSS)g++
RAY ?= deps/raylib-5.5_win64_mingw-w64
BULLET ?= deps/bullet3-3.24/src
FLAGS = -std=c++17 -O2 -DNDEBUG
BTSRC := $(shell cd $(BULLET) && find BulletCollision BulletDynamics LinearMath -name '*.cpp')
BOBJ = $(patsubst %.cpp,build/%.o,$(BTSRC))
HEADERS = $(wildcard src/*.h)
Rivetfall.exe: src/main.cpp $(HEADERS) build/bullet.a build/icon.o
	$(WINCXX) $(FLAGS) -I$(BULLET) -I$(RAY)/include $< build/icon.o build/bullet.a $(RAY)/lib/libraylib.a -lopengl32 -lgdi32 -lwinmm -static -mwindows -s -o $@
build/%.o: $(BULLET)/%.cpp
	@mkdir -p $(@D)
	$(WINCXX) $(FLAGS) -I$(BULLET) -c $< -o $@
build/bullet.a: $(BOBJ)
	$(CROSS)ar rcs $@ $^
build/icon.o: icon.rc rivet.ico
	@mkdir -p build
	$(CROSS)windres icon.rc $@
