#!/usr/bin/env bash
# Run from the game folder. These are build inputs only.
set -euo pipefail
mkdir -p deps
cd deps
curl -fL --retry 3 -o raylib.zip https://github.com/raysan5/raylib/releases/download/5.5/raylib-5.5_win64_mingw-w64.zip
curl -fL --retry 3 -o bullet.tar.xz https://deb.debian.org/debian/pool/main/b/bullet/bullet_3.24+dfsg.orig.tar.xz
echo 'fe8feda1b92fc02826e2d19c631d648fd0563b93b144893fe18140e9fe4fb6fd  raylib.zip' | sha256sum -c -
echo '43c1edae2024ba18bb5d7bfd3bb2394b066a79151a29789504a2d8efcdc333d7  bullet.tar.xz' | sha256sum -c -
unzip -oq raylib.zip
tar -xJf bullet.tar.xz
test -f bullet3-3.24/src/btBulletDynamicsCommon.h
test -f raylib-5.5_win64_mingw-w64/lib/libraylib.a
