# Earthshift

A quiet, first-person maintenance shift at Lunar Relay 09. The crew is due back, and the station has been sitting cold. Get three rooms working and choose what to install in the fourth. There are no enemies, time limits, health bars or fail states.

## Play on Windows

[Download Earthshift.exe](Earthshift.exe?raw=true) and run it on a 64-bit Windows 10 or 11 PC with an OpenGL 2.1 compatibility driver. No installer, game engine, browser, network connection or additional assets are needed. This small demo is unsigned. Progress lives for one session.

Use **Begin shift** to start. Aim at amber diamonds and move closer until an action appears. Doors slide open when both tasks in the current room are complete. The next room's name is printed above its door. At shift end, choose **Explore station** to walk back through the restored rooms, or start a new shift to try the other module.

| Action | Mouse and keyboard | Xbox-style controller on PC |
|---|---|---|
| Move and look | WASD and mouse, or arrows to look | Left and right sticks |
| Work | Hold E or left click | Hold RT |
| Flip one breaker | Tap E or left click | Tap RT |
| Flashlight | F | Y |
| Toggle guide and work markers | Tab | View |
| Pause or resume | Esc | Menu or B |
| Navigate and select | Arrows and Enter, or mouse | D-pad and A |
| Cycle graphics | F2 or Graphics in menu | Graphics in menu |
| Full screen | F11 or Display in menu | Display in menu |

**For integrated graphics**, start on Eco. Its 480p scene skips bloom, light haze and floor strip reflections. Balanced and Fine cap scene height at 720 and 1080 pixels. The interface stays at window resolution. Try a smaller window on high-resolution displays. Press Esc to change settings mid-shift.

## Shift notes

- **Service dock** — Vacuum three patches of dust. Work the breakers individually until the total matches the target on the bus. You can switch them back off.
- **Air plant** — Brush the three clogged screens. Hold the wheel and release while the slider is in the green band. A miss resets only the valve.
- **Operations** — Reseat the fuse in the freestanding cabinet. Hold the action on one of the two wall consoles to commit to a module.
- **Expansion bay** — Bring the grow lamps or Earth receiver online from the central console.

## Build and test

From this directory on Linux, install Python 3 with the ziglang 0.14.1 package. Run `sh build.sh` to produce `build/Earthshift.exe`. The build uses Zig's bundled Windows toolchain. The ambient loop, lunar view and raster type are packed into the binary.

For an offscreen test, install g++, Python with Pillow, the SDL2 runtime and a Mesa OpenGL driver. Run `sh check.sh`. The harness drives the same movement, aiming and interaction code through both endings. It checks the closed bulkhead, an incorrect power combination, a missed valve release, module exclusivity, pause and backtracking. Frame captures go into `build/`. These checks run on Linux and do not exercise Windows input, audio drivers or a physical controller.

Run `sh record.sh` after testing to record a scripted glasshouse shift with FFmpeg at 960 by 540 and 20 fps. Capture speed depends on the machine. Playback uses the simulation clock.

## Source guide

- `src/game.h` contains collision, tasks, door interlocks and progress.
- `src/station.h`, `src/engine.h` and `src/light.h` contain the original station geometry, OpenGL renderer and shaders.
- `src/interface.h` draws menus, work indicators and the shift report.
- `src/audio.h` mixes the station ambience with reactive synthesized tool, switch, door and footstep sounds.
- `src/windows.cpp` hosts the Windows game. `src/test.cpp` hosts the offscreen test and recorder.

The lunar exterior and machinery ambience were generated for this project. The lettering uses rasterized Inter, DM Mono and Barlow Condensed under the SIL Open Font License. Notices are in `assets/`. The included type atlas is ready to use. To regenerate it, see `glyphs.py` for the font paths.
