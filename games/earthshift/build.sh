#!/bin/sh
set -eu
python3 pack.py
python3 -m ziglang c++ -target x86_64-windows-gnu -std=c++17 -O2 -s -fno-exceptions -fno-rtti -nostdlib++ -Wno-c++11-narrowing src/windows.cpp build/app.res -Wl,--subsystem,windows -lopengl32 -lwinmm -lgdi32 -luser32 -lole32 -lwindowscodecs -o build/Earthshift.exe
