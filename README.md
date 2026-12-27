# Kai-stuff

Pick a game to open its folder and guide. The last column takes you straight to a download or setup instructions.

| Game | What you do | Platform | Get started |
| --- | --- | --- | --- |
| [10-33](games/10-33/) | Secure two armed suspects and protect bystanders at a gas station | Desktop browser | [Run locally](games/10-33/README.md#run-locally) |
| [Bayline](games/bayline/) | Connect 12 growing cities and keep passengers moving | Android, Browser, Windows | [Android APK](games/bayline/Bayline.apk?raw=true) · [Offline HTML](games/bayline/Bayline.html?raw=true) · [Windows build](games/bayline/README.md#windows) |
| [BREACH](games/breach/) | Lead a four-officer team through 20 cases | GBA | [Breach.gba](games/breach/Breach.gba?raw=true) |
| [Ghostlink](games/ghostlink/) | Solve circuit puzzles to rescue lost saves | GBA | [Ghostlink.gba](games/ghostlink/release/Ghostlink.gba?raw=true) |
| [Holdout](games/holdout/) | Defend a house through five waves or try the sandbox | Desktop browser | [Build and run](games/holdout/README.md#build-and-test) |
| [Into The Abyss](games/into-the-abyss/) | Pilot a submarine and found three colonies for 60 people | Nintendo DS | [IntoTheAbyss-1.1.nds](games/into-the-abyss/IntoTheAbyss-1.1.nds?raw=true) |
| [Last Clearance](games/last-clearance/) | Check documents on the day or night shift | GBA demo | [LastClearance.gba](games/last-clearance/LastClearance.gba?raw=true) |
| [LOCKDOWN](games/LOCKDOWN/) | Stop an armed suspect and protect civilians in a two-level mall | Browser, keyboard or controller | [Offline HTML](games/LOCKDOWN/Lockdown.html?raw=true) · [Controls](games/LOCKDOWN/README.md#controls) |
| [Pulsebound](games/pulsebound/) | Chain hits and break the core in five sectors | Browser, GBA | [Offline HTML](games/pulsebound/Pulsebound.html?raw=true) · [Pulsebound.gba](games/pulsebound/Pulsebound.gba?raw=true) |
| [Rivetfall](games/rivetfall/) | Cut through buildings, drive heavy equipment and complete demolition contracts | Windows x64 | [Download ZIP](games/rivetfall/Rivetfall-Windows-x64.zip?raw=true) · [Controls](games/rivetfall/README.md#controls) |
| [Signal Forge](games/signal-forge/) | Grow an AI company in Port Ember | GBA | [SignalForge.gba](games/signal-forge/SignalForge.gba?raw=true) |
| [Test Range](games/testrange/) | Try the weapons and extract the briefcase in Old Town | Roblox | [Studio setup](core/docs/setup.md) · [Controls](core/docs/controls.md) |
| [Treadstone](games/treadstone/) | Escape the brig and return to the island by boat | Roblox | [Studio setup](core/docs/setup.md) · [Mission guide](games/treadstone/README.md#the-run) |

Open Game Boy Advance (`.gba`) files in [mGBA](https://mgba.io/). For Bayline or Pulsebound in a browser, save the HTML file and open it locally. If GitHub shows a file preview, choose **Download raw file**.

## Working on a game

- Each project lives in [games/](games/). Run its build and test commands from its own folder. Last Clearance includes only the demo ROM and a guide.
- Test Range and Treadstone share [GunSystem](core/). See the [Roblox code map](core/README.md#where-to-edit), [gameplay guides](core/README.md#player-guides) and [server API](core/README.md#the-server-api). The Studio places and gun model pack are saved separately.
- For a new game, create `games/<name>/`, put setup and controls in its README, and add a row above. For Roblox, follow the [Rojo project instructions](core/README.md#starting-a-new-game).
