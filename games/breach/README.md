# BREACH — Metro Tactical Unit

[All games](../../README.md) · [Download ROM](Breach.gba?raw=true) · [Controls](#controls) · [Mission editor](#mission-editor) · [Build](#build-and-verify)

A single-player Game Boy Advance game set in 1998. Lead a four-officer team through 20 incidents, from a family home to a compromised police headquarters. Bring everyone out alive and find the evidence before the last arrest.

**Open [Breach.gba](Breach.gba) in [mGBA](https://mgba.io/).** For a first run, choose **Academy → Guided Drill**. Move right, rescue the civilian, collect the case, inspect the door, then get the suspect to surrender. The drill disables incoming damage.

## Controls

| GBA | Action |
| --- | --- |
| D-pad | Move and face a direction |
| B | Rescue, cuff, take evidence or open a nearby door. Away from these, shout for compliance. Tap again if the suspect resists. |
| A | Fire in the direction you face. The beanbag is the starting weapon. |
| L | Hold to lock your facing while you move |
| Select | Switch between the beanbag and lethal carbine. Empty weapons reload automatically. |
| R | Hold to pause and issue one order with the D-pad |
| R + Up | Open a nearby door and use a flashbang. Shout while suspects are stunned. |
| R + Down | Check the other side of a closed door with the mirror |
| R + Left | Have teammates hold or regroup |
| R + Right | Toggle automatic team cover. The team has three beanbag shots per case. |
| Start | Pause and view the floor plan. Press Start again to resume or Select to exit. |

The teal arrow marks the leader. Gold doors block sight until opened. Red suspects raise their weapons when they see you. The meter above an exclamation point fills as they aim. Break sight or get them to surrender. Stand next to people with raised hands and press B to cuff them. Look for a plus sign over civilians.

**LEFT** counts the people still to secure. **FB** counts flashbangs. **E+** means you collected the yellow case. Start shows its position and marks people seen so far. The mission ends automatically when you secure the last person. Collect the case first.

## Modes and scoring

- **Campaign** saves the next unlocked file and best score per file in cartridge SRAM. Keep the emulator save alongside the ROM. Select an unlocked case with up or down and jump ten files with left or right.
- **Instant Ops** opens all files and shuffles civilians and suspects among the starting positions. Press Select to choose a random file.
- **Ironman** gives you three health points and one flashbang per incident. One failure ends your run. The run itself is temporary.
- **Academy** includes the field guide, a practice course and the mission editor.

A successful mission starts at 90 points. Evidence adds 10. Each hit costs four points, each suspect killed costs 16, and shots from you or your team cost one point each up to ten. For an S, earn 100. Shooting a civilian or a surrendered suspect fails the mission. In the final case all suspects must survive.

### Mission editor

Move the cursor with the D-pad, choose a tool with L or R, draw with A and erase with B. **P** is your fixed entry. **S** places a suspect, **C** a civilian and **E** moves the case. Door tools show the orientation of the wall. The outer walls are fixed. Press Select to save one draft and return. Start checks that the case and 1–12 people are reachable, saves the layout and opens the briefing. Pause and press Select during a test to return to editing.

## Build and verify

The GBA game is independent of the Roblox projects in this repository. Use GNU Make, the bare-metal ARM GNU toolchain with libgcc, Python 3.10+ and Pillow. The build generates original tile graphics, sprites, fonts and level data locally.

```sh
cd games/breach
make -B
```

The build uses ARM7TDMI Thumb code with a small ARM entry point, a freestanding linker script and an SRAM marker. No external game ROM, engine or BIOS file is required. The result is a 128 KiB cartridge image.

For headless tests use a 64-bit mGBA libretro core. On Debian with libretro-mgba installed, run `make test`. For another location use `MGBA_CORE=/path/to/mgba_libretro.so make test`. The test reads symbols from the matching ELF, drives the emulated controls through all 20 missions, checks save and reset behavior, runs the training and editor checks and writes screenshots to `build/`. It never writes to the game's working RAM.

- `art.py` and `levels.py` define the graphics and campaign.
- `boot.s`, `cart.ld` and `header.py` assemble the cartridge.
- `engine.h` handles display, sound, input and saves.
- `main.c`, `play.h`, `screens.h` and `academy.h` implement the game.
