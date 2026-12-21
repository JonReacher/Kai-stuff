#!/bin/sh
set -eu
"${ZIG:-zig}" cc -target wasm32-freestanding -mbulk-memory -mnontrapping-fptoint -nostdlib -fno-builtin -Wl,--no-entry -Wl,--export=__heap_base -Wl,--export-memory -O3 -ffast-math src/fast.c -o src/fast.wasm
