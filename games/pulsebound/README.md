# Pulsebound

[All games](../../README.md) · [Offline HTML](Pulsebound.html?raw=true) · [Download ROM](Pulsebound.gba?raw=true) · [First run](#first-run) · [Build](#rebuild)

An original arcade game for Game Boy Advance and modern browsers. Break drifting nodes, chain hits and outmaneuver the core in five sectors. Every completed attempt earns bits for permanent upgrades.

<img src="screenshots/title.png" alt="Pulsebound title screen" width="48%"> <img src="screenshots/nova.png" alt="A pulse hitting nodes in Nova Peak" width="48%">

## Play

- **Browser** — Download [Pulsebound.html](Pulsebound.html) and open it in a browser with WebAssembly enabled. Everything is inside the file, including the music and a copy of the ROM. On GitHub, use **Download raw file**. To host the game on a static web server, serve the HTML file as `text/html`.
- **Game Boy Advance** — Copy [Pulsebound.gba](Pulsebound.gba) to a GBA-compatible flash cartridge with SRAM support, or open the file in [mGBA](https://mgba.io/).

## First run

Move the ring over a group of red squares. Your sight fires at regular intervals, hitting everything in reach. Keep breaking nodes to build a score multiplier. The count at the top left shows how many you need to reveal the core. Destroy its red eye before the timer hits zero.

After 14 kills, fire a burst to hit the whole field. It also clears mines and cancels an incoming strike. From the second sector onward, watch for a red warning circle. Get the **center** of your sight outside it before it detonates.

| Action | Game Boy Advance | Browser |
| --- | --- | --- |
| Aim or navigate | D-pad | Mouse, drag, WASD or arrows |
| Slow movement | Hold B | Hold X with movement keys |
| Burst | A | Click, Space, Burst button or a second finger |
| Choose or buy | A | Enter, click or tap |
| Play from the upgrade shop | Start | Shift or tap Play |
| Pause or resume | Start | Esc, P or the pause button |
| Back | B | Esc or Back |
| Field guide on title screen | Select | H or click Guide |
| Sound | R | M or the speaker button |
| Fullscreen | — | F or the fullscreen button |

Red squares with an extra outline have armor and take more hits. Cyan diamonds split into two smaller squares. Gold caches pay six bits, clocks add two seconds, and touching a red X costs two seconds. The field guide lists the shapes and rewards.

The shop sells power, radius, faster pulses, chain lightning, extra time and stronger bursts. If you run out of time, you keep your bits and can retry the same sector. Quitting to the title mid-sector forfeits that attempt's earnings. Clear the fifth core to begin another run with your gear. Difficulty increases for the first three clears.

The game saves your unlocked sector, upgrades, bits, best sector score, completed runs and sound setting after results, purchases and sound changes. The GBA uses cartridge SRAM. The browser uses local storage when available. Keep the same file location or site and browser profile to retain progress. The two devices save separately.

## Rebuild

This game runs independently of the Roblox projects in Kai-stuff. Use GNU Make, Zig 0.14.1 and Python 3.10+. With Zig on your path, run the following from the repository root.

```sh
cd games/pulsebound
make -B
```

The build produces the 512 KiB ROM and single-file web edition. The same C simulation, drawing routines and score run on both platforms. The GBA build runs Thumb code from internal RAM, double-buffers a Mode 4 display and drives the hardware sound channels. The browser build uses WebAssembly, Canvas and Web Audio. The original pixel art is generated locally by `tools/art.py`.

The startup code, cartridge header writer and libretro test harness are adapted from the repository's [BREACH tooling](https://github.com/JonReacher/Kai-stuff/tree/4d62a08/games/breach).

### Tests

- `make test` runs simulation, save and rendering checks with a host C compiler.
- `make rom-test` requires GNU nm, Pillow and the 64-bit mGBA libretro core. Set `MGBA_CORE` to its shared library path if necessary. It reads the ELF symbols and operates the ROM through controller inputs, clears all five sectors and checks SRAM, timing, pause and timeout. It writes captures under `build/`.
- `make browser-test` uses Python Playwright with Chromium. Set `CHROMIUM` to an installed executable if needed. It checks controls, storage, fullscreen and the embedded download while blocking external requests.
