# Ghostlink

A Game Boy Advance game about running a network from a handheld terminal. Your local machine is `home`. The six remote hosts are **GB, GBC, GBA, DS, DSi and 3DS**. Everything runs inside the cartridge.

**[Download Ghostlink.gba](release/Ghostlink.gba?raw=true)** and open it in [mGBA](https://mgba.io/).

<img src="release/network.png" width="49%" alt="The six handhelds and their connections to home"> <img src="release/terminal.png" width="49%" alt="GB shell after the first manual hack">
<img src="release/editor.png" width="49%" alt="The editable farm script with security and cash conditions"> <img src="release/jobs.png" width="49%" alt="Three scripts running on different machines">

## First minute

1. With GB selected, tap **A** three times. The first tap connects, the second grants root and the third runs `hack`. In about two seconds the shell reports **+$51** and **+6 xp**.
2. Press **R** to see `farm.gl`. Press **Start** to set up a run. Leave the defaults for one thread, or press **Up** and then **Right** three times to use all four threads on `home`. Press **A** to launch.
3. Press **B** twice to return to the map. Select GBC and tap **A** twice. With home full, the next script will default to running on GB. The first job keeps running while you work.
4. Try `scan` to see the neighbors of your current host or `analyze` to check security, cash and experience. At level 2 you can root GBA through GB. You can also take the other branch through GBC to DS.

## Controls

| Screen | Controls |
| --- | --- |
| Network | D-pad selects a machine. **A** connects. **B** opens the current shell. The dot marks your connection. Green names show root access. |
| Shell | Up and Down cycle commands. Left and Right choose a destination for `connect`. **A** executes. **B** returns to the map. |
| Network or shell | **R** opens the editor. **Select** lists processes. **L** opens upgrades. **Start** saves, pauses and shows help. |
| Editor | **L/R** switch files. Move to a field and press **A** to edit. Change it with the D-pad. **A** applies, **B** cancels. **Start** opens the run screen. |
| Run | Up and Down select a setting. Left and Right change it. **A** starts the script. **B** goes back. |
| Processes | Up and Down select a job. **L** stops it. **R** opens its script. **A** sets up another job. **B** returns to the shell. |

## Making a script

Each file has eight lines. Pick an action, an optional condition and a threshold. The interpreter skips blank lines and false conditions, then wraps back to line 1 after line 8. A `goto` can jump to any line. A loop that never reaches work or a `wait` stops automatically. Changes apply when a running job reads its next instruction.

| Action | Effect |
| --- | --- |
| `hack` | Transfer cash to your wallet. High security reduces the take. At 100% security it pays nothing. |
| `grow` | Refill the target's balance, even from zero. Both growing and hacking raise security. |
| `weaken` | Reduce security down to the host's floor. |
| `wait` | Wait one second. |
| `exit` | End this process and release its RAM. |

The three starter files are editable. **farm** maintains the target while earning money. **drain** empties the target and exits. **prep** restores cash and lowers security. Cash thresholds are percentages of the target's maximum balance.

A script uses **2k of RAM per thread** on the machine running it. Its target can be any rooted handheld. Up to 12 scripts and one manual command can run at once. They all share the same host balances and security, so one job can take the money another expects to find. Upgrade home RAM, clock speed and hack yield with earnings. The network stays open after you root the last host.

## Saving

Keep SRAM saving enabled. Ghostlink saves on changes and every five seconds during play. **Start** on the map or in the shell saves immediately. Jobs resume from their saved instruction and timer when you return. Time stands still in help and while the game is closed.

This version starts a fresh network. It leaves the earlier version's save area untouched. Use the final help page to turn sounds on or off, or press **Select** there for the reset prompt.

## Build and test

Run these commands in `games/ghostlink` with GNU Make 4.3+, Python 3 and the ARM bare-metal GCC and binutils tools on your path.

```sh
make
make test
export MGBA_CORE=/path/to/mgba_libretro.so
make smoke
FULL_RUN=1 make release
```

The ROM build generates the font and sprites locally. The native tests use a host C11 compiler. The emulator tests need Pillow and the mGBA libretro core. The extended run uses joypad input to reach all six hosts. The release target copies the ROM and four emulator screenshots into `release/`.
