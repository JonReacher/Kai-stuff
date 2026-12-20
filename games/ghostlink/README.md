# Ghostlink

[All games](../../README.md) · [First link](#first-link) · [Programming](#programming) · [Build](#build-and-verify) · [Source](#project-files)

A Game Boy Advance homebrew game about rescuing 24 lost saves. The Midnight Arcade has gone dark. With Byte on the line, hack consoles across six districts, program them to earn credits and bring the arcade back online.

**[Download the GBA ROM](release/Ghostlink.gba?raw=true)** and open it in [mGBA](https://mgba.io/) or copy it to a compatible GBA flash cartridge. Ghostlink runs entirely on the handheld. The fictional network uses no external connections.

<img src="release/title.png" width="49%" alt="Byte over the city on the title screen"> <img src="release/net.png" width="49%" alt="Console picker in the Rooftop district">
<img src="release/rotate.png" width="49%" alt="A partially connected Game Boy circuit"> <img src="release/code.png" width="49%" alt="A running six-line program">
<img src="release/lab.png" width="49%" alt="A successful 12-step Lab test"> <img src="release/wii.png" width="49%" alt="Wii in the Midnight Arcade district">
<img src="release/zone4.png" width="49%" alt="Game Boy Advance at Neon Harbor"> <img src="release/late.png" width="49%" alt="Connecting a 35-chip Nintendo 3DS circuit">

## First link

Press **Start**, then **A** to connect. Pick the Game Boy and press **A** again. Rotate the tiles until every chip connects to the yellow lightning bolt. Live wires turn green and their centers light up. The source and tiles with two corner bolts stay fixed. The gold brackets mark your cursor.

Solve at or under par for a star and an extra 50% payout. Hints fix one tile each and leave the star for a later attempt. Replays generate fresh boards. Each console pays its link reward, star bonus and Lab bounty once.

| Where | Controls |
| --- | --- |
| Network tabs | **L / R** switch Net, Code, Lab and Rig. **B** returns to Net. |
| Net | **Up / Down** pick a console. **Left / Right** change district. **A** hacks or opens Code. **Select** replays a linked console. |
| Circuit | **D-pad** moves. **A** turns clockwise. **B** turns counterclockwise. **R** gives a hint. |
| Code | **Up / Down** select a line. **Left / Right** edit it live. **A** starts or stops the loop. **Select** cycles linked consoles. |
| Lab | **A** claims a successful bounty or opens the editor. **Select** cycles linked consoles. |
| Rig | **Up / Down** choose an upgrade. **A** buys it. |
| Start menu | Pause, read the guide, switch audio, suspend a circuit or return to the title. New Game requires a separate **Select** confirmation. |

## Programming

A newly linked console starts a loop when a thread is free. All running consoles earn credits during play, including while you work on other puzzles. Pausing, returning to the title and switching off stop the clock.

Each beat executes one action. The program wraps after line six. A console can hold six data units. At ten heat, its loop loses three beats to cooling. Each model boosts one command, shown in gold in Code.

| Command | Action |
| --- | --- |
| PULL | Spend one data for 1× base pay and add two heat. PULL+ pays 2×. |
| RUSH | Spend two data for 3× base pay and add five heat. RUSH+ pays 4×. |
| FILL | Restore two data. FILL+ restores four. |
| VENT | Remove four heat. VENT+ removes six. |
| PATCH | Vent at four or more heat, otherwise fill. |
| IF HOT | Skip the following line unless heat is at least four. |
| IF LOW | Skip the following line unless data is below two. |
| --- | Leave a line blank. Blanks and conditions take no time. |

Try this loop on the Game Boy. The two conditions let it earn until it needs to cool down or refill.

```text
01 IF HOT
02 VENT
03 IF LOW
04 FILL
05 PULL
06 ---
```

**Lab** runs a separate 12-step copy of the selected program, even if the console is stopped. The screen shows its starting data and heat. Each column records an action and its pay multiplier. Hit the target without trying to spend missing data or overheating. Collect the bounty with **A**. Lab tests leave the running loop untouched.

**Rig** sells additional threads, a faster clock and higher base pay. Link three consoles in the current district and buy the next tuner to travel onward. Restore all 24 saves to reach the ending. You can keep playing for all 24 stars and all 24 Lab bounties.

## Saves

The updated ROM reads saves from the original release. Keep the same ROM filename and leave your existing save in the emulator's save folder. The ROM uses 32 KiB SRAM. The game alternates two records with checksums and saves on major changes, on pause and about every five seconds during play. It remembers one unfinished circuit. Starting a different circuit replaces the suspended one.

## Build and verify

Use GNU Make 4.3 or newer, Python 3.9+ and the bare-metal ARM GCC toolchain with binutils and libgcc. On Debian the toolchain packages are `gcc-arm-none-eabi` and `binutils-arm-none-eabi`. No GBA SDK, external art files or BIOS dump are needed for the build.

```sh
cd games/ghostlink
make
make test
```

The build produces `Ghostlink.gba`. The native tests need a host C compiler and check 2,400 generated boards, all Lab targets, interpreter behavior, assists and campaign progression.

For a full emulator run, install Pillow and the mGBA libretro core. Set `MGBA_CORE` to the shared library on your machine.

```sh
MGBA_CORE=/usr/lib/x86_64-linux-gnu/libretro/mgba_libretro.so make smoke
```

The test sends controller input, reads cartridge SRAM, completes the campaign with all 24 stars, claims a Lab bounty, checks two resets and captures screens under `build/`. Use `make release` with the same environment to refresh the checked-in ROM and screenshots after both test suites pass.

## Project files

- `src/game.c` contains network progression, circuit generation, the loop interpreter and Lab tests.
- `src/video.c` lays out screens using the shared pixel graphics and controls in `src/draw.c`.
- `tools/art.py` builds the original sprites and typeface. `tools/scenery.py` draws the six district panoramas.
- `src/main.c`, `src/start.s` and `gba.ld` handle hardware startup, button input, sound, page flipping and cartridge saves.
- `tools/header.py` writes the GBA boot header and cartridge padding.

This project builds independently of the Roblox games in Kai-stuff.
