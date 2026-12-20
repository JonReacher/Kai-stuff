# Building and changing Signal Forge

All paths below start in `games/signal-forge`. The game has its own build. The Roblox projects elsewhere in Kai-stuff are independent.

## Rebuild the cartridge

Use Zig **0.13.0**, Python 3 and GNU Make. The game is C11 with a small amount of ARM assembly. Zig supplies the ARM compiler, linker, runtime arithmetic and objcopy. On Linux or macOS with Python, Make and a C compiler installed, one setup is

```sh
python3 -m venv .venv
. .venv/bin/activate
python3 -m pip install ziglang==0.13.0
make ZIG="python3 -m ziglang"
make test
```

With Zig 0.13.0 on PATH you can just run `make`. On Windows the same commands work in a Linux environment such as WSL. Open `build/SignalForge.gba` to try your changes. `make release` runs the native tests and copies the new ROM over the playable copy at the project root. Use the same ZIG override for release if using the Python package.

Keep a backup of your .sav before changing the simulation. The battery save stores the entire `Company` structure as bytes. If its layout changes, bump `MAGIC` in `src/save.c` or write a migration. Incompatible records are ignored. The cartridge stores two alternating records in 32 KiB SRAM.

## Where to edit

| File | Contents |
|---|---|
| `src/game.h` | Saved fields in Company, derived fields in Stats, market counts, level cap and timing |
| `src/catalog.c` | Founders, product fits, architecture and data unlocks, 90 tech nodes, 26 stories |
| `src/sim.c` | Demand, billing, risks, research costs, training, automation, payroll, contracts, valuation and settlement |
| `src/ports.c`, `src/network.c` | Site prices, levels, construction, regional map and controls |
| `src/badges.c` | Milestone text, predicates and payouts |
| `src/app.c` | Navigation, company setup, pause, guide and management screens |
| `src/scene.c` | Title, office animation, research web and bonus summary |
| `src/arcade.c` | Three minigames, difficulty settings, collision and puzzle rules |
| `src/gfx.c`, `src/ui.h` | Pixel drawing, icons, font, format strings, colors and screen IDs |
| `tools/art.py` | Palette, title lettering, skyline, robot and office, generated into build/art.c |
| `src/gba.c`, `src/start.S` | GBA hardware registers, 3 songs, effects, boot and VBlank input sampling |
| `src/cart.ld`, `tools/header.py` | Memory layout, standard cartridge header and power-of-two padding |
| `tests/test.c`, `tests/emulator.py` | Headless simulation, controller checks and mGBA integration |

### Good first edits

- For more seed money, change the `.cash = 180` initializer in `found()`. Money is stored in thousands of dollars. The Pitch ace bonus is added separately.
- To change a tech, edit a `T(name, primary, secondary)` entry in the tree. IDs run down each column, starting at zero. Column 2, row 3 is ID 8, Batch queue. IDs also appear in the market, architecture and dataset tables and in the scheduler. Keeping IDs fixed preserves those connections.
- The functions `parents()` and `can_study()` control links. Every edge runs to the previous column. `bonus[]` controls the size of each effect. `recalc()` combines all ranks, story perks and sites.
- To rebalance demand, change `client_goal()`. The R forecast uses the same calculation. `recalc()` imposes the GPU limit. `settle()` bills clients and advances the rolling history. The early market cap of 40, global opening at 300 completed cycles, maximum rate of 4 and valuation multiple of 100 work together. Rerun the pacing tests when changing them.
- For new audio, edit the `Song` table in `src/gba.c`. Each piece has eight roots, a bit mask for minor chords and four patterns. Notes are chord indices 0–5. A value of -1 is a rest. Keep the resulting pitch inside `notes[]`.
- The display is 240×160 in Mode 4. Text uses a 6-pixel advance. A full line fits 40 characters before margins. `%d` prints a number, `%s` a string, `%m` compact money, `%t` elapsed time (hours appear after 60 minutes), and `%%` a percent sign. Use `para()` for longer prose. The art generator only needs the Python standard library.

### Timing and tests

The GBA VBlank interrupt samples each button into a ring buffer. Main consumes the samples and converts 280,896 hardware clocks per frame to 60 game ticks per second, carrying the fractional remainder. Device drawing uses page flipping. The simulation advances through `second()`, which the native tests also call directly to run many hours quickly.

```sh
make test
./build/test debug
make check
```

`make test` uses a native C compiler. It tests the first build, research reachability, claims, contract quotes, simultaneous inputs, mid-edit model launches, GPU use, quarter-end sales, credit, recovery, construction, automated upgrades, save corruption fallback, 3,000 generated relay boards, arcade scoring and the wealth cap. It also runs seven scripted campaigns. Debug output prints periodic balance snapshots. `make check` adds 36,000 randomized controller passes with AddressSanitizer and UndefinedBehaviorSanitizer on supported compilers.

For a ROM test, install Pillow and point the included runner to an mGBA libretro shared library. The tested core was mGBA 0.10.5. The desktop mGBA executable can play the game directly.

```sh
python3 -m pip install Pillow
python3 tests/emulator.py /path/to/mgba_libretro.so
python3 tests/emulator.py /path/to/mgba_libretro.so +60 build/office.sav +90 a select r down .tree
```

The first run checks the header, starts a company, trains a model, buys research, pauses and reloads SRAM after a reset. Screenshots go to `build/`. The optional sequence uses the midgame fixture written by `make test`. Tokens such as `+90` run frames, `a` taps a key for one frame and `.tree` captures a screenshot. A second fixture, `build/final.sav`, starts at the global expansion. Keep these test saves separate from your personal save.
