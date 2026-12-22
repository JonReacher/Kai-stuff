#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
mkdir -p build
cc -std=c11 -O2 -Wall -Wextra -Werror -Isrc src/cases.c src/papers.c tests/readback.c tests/sim.c -o build/sim
build/sim
