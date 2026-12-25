#!/bin/sh
set -eu
SDL_VIDEODRIVER=offscreen ./build/check record
ffmpeg -loglevel error -y -i build/game.mp4 -f s16le -ar 32000 -ac 2 -i build/audio.s16 \
  -c:v copy -c:a aac -b:a 144k -movflags +faststart -shortest build/Earthshift-Gameplay.mp4
