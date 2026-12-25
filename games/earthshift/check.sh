#!/bin/sh
set -eu
python3 pack.py test
g++ -O2 -std=c++17 -Wno-narrowing src/test.cpp -l:libSDL2-2.0.so.0 -o build/check
SDL_VIDEODRIVER=offscreen ./build/check
