# Rivetfall

A first-person demolition game for 64-bit Windows. Take down an elevated cabin, cut a shortcut through a warehouse, or use a forklift to carry freight through a loading bay. Each map fits in a 64 m square.

[Download the Windows ZIP](https://github.com/JonReacher/Kai-stuff/raw/main/games/rivetfall/Rivetfall-Windows-x64.zip) · [Engineering notes](ARCHITECTURE.md) · [Tests, measurements and limitations](TESTING.md)

![Rivetfall gameplay at North Quay](evidence/North-Quay.png)

## Play

1. Use **Extract All** on the ZIP. Keep the `assets` folder beside `Rivetfall.exe`.
2. Open **Rivetfall.exe**. The game uses a mouse, keyboard and OpenGL 3.3 graphics driver. It runs offline and needs no engine installation.
3. Choose **Sandbox → North Quay**. Turn left to find the orange cabin on four wooden legs. Try cutting through the last leg from a distance. Use **Tab** to spawn a vehicle, change the weather or reset the map.

On a slower computer, choose **Settings → Graphics → Economy**. Start with a 1280 × 720 window. Economy renders at 65% internally, disables shadows and reduces the view distance, debris lifetime and particle count. **F3** shows current frame rate, visible terrain triangles and loose body count. For the measured results and their limits see [TESTING.md](TESTING.md).

This is an unsigned independent build. Windows may show an unknown publisher warning. The executable checksum is in the test report.

## Controls

| Default | Action |
| --- | --- |
| Mouse, W A S D | Look and move. In a vehicle, W and S drive or reverse, A and D steer. |
| Shift, Ctrl, Space | Sprint, crouch, jump. Space brakes while driving. |
| E | Take a nearby radio, enter a nearby vehicle or get out. |
| 1–8, wheel | Select a tool |
| Left mouse | Use the tool. Hold to repeat or maintain contact. |
| Right mouse | Cancel a plank or throw a grabbed object |
| F, Q | Raise and lower the fork, bucket, blade or dump bed |
| Left / right mouse in excavator | Extend / retract the arm |
| C | Switch between chase and front camera. Mouse looks around the vehicle. |
| R | Recover player or occupied vehicle near the starting point |
| Tab | Sandbox controls, spawns, reset, save and load |
| F5, F9 | Open the sandbox save and load menus |
| Esc | Pause or go back |

Click settings with the left or right button to cycle values in either direction. The mouse wheel also works. Select **Apply & return** to apply display changes. **Key bindings** remaps movement and interaction keys. The field guide shows the defaults.

## Tool belt

| Key | Tool | Best use |
| --- | --- | --- |
| 1 | Sledgehammer | Unlimited short-range blows. Break glass, pry open wood and drywall, chip brick or excavate dirt. |
| 2 | Power saw | Cut a narrow vertical slot through timber or light partitions. |
| 3 | Drill | Bore a small precise hole even in concrete. Keep holding to work through deeper layers. |
| 4 | Demolition launcher | Blast a cavity around the aim point. Campaign ammunition is finite. Sandbox starts with unlimited shots. |
| 5 | Thermal cutter | Hold on the same cell to sever steel. Hot cuts can start fires. |
| 6 | Extinguisher | Sweep suppressant across burning surfaces. Rain also helps outdoors. |
| 7 | Construction | Click a surface, then a second surface within 11 m of the first anchor. The strip follows the slope. Build off a grounded wall or floor. |
| 8 | Physics grabber | Hold left mouse to pull an object below 510 kg. Release to drop or right-click to throw. Use machinery for heavy loads. |

The red drums react to tool strikes. A falling section can damage weaker structures. Cut the resulting debris again or move light pieces out of the way.

## Sites and jobs

- **North Quay** has an industrial gantry, two warehouses, office floors, loading yard, lookout and the full vehicle fleet.
- **Juniper Row** has pitched-roof houses, desks, beds, fenced yards, garages and two intersecting streets.
- **Market Street** has multi-storey shops, cafes with sidewalk seating, service lanes and an open parking structure.
- **High Beam** has tower frames, scaffolding, stockpiles, a site office and an excavatable pile.
- **Saltworks** has piers, moored workboats, a warehouse, waterfront offices and container storage.

**Campaign** unlocks five contracts in order. Collect two radios, collapse the lookout, move the heavy case, protect a neighboring warehouse during demolition and plan a timed radio run. In *Blue freight*, walk to the forklift facing the blue case. Keep its forks low while driving forward. Brake when the forks are under the pallet, lift slightly and take the case inside the marked loading bay. A low lift clears the door. In *Last orders* you can prepare as long as you want before taking the first radio.

**Challenges** track local records for a destruction sprint, minimum tool use, a nighttime radio run, timed freight handling, protected demolition and a driving course. You can visit checkpoints in any order.

**Sandbox** lets you spawn a pickup, van, forklift, excavator, bulldozer, dump truck, sports car, crate, explosive drum or heavy freight case. Face open ground first. The panel controls gravity, time scale, freezing, fire spread, ammunition, weather and hour.

## Saves

Three local slots live in `%LOCALAPPDATA%\Rivetfall`. Save explicitly before resetting, changing maps or quitting. A slot includes the voxel field, player and vehicle poses, vehicle damage, spawned props, debris, active fire and world controls. The game keeps a previous valid copy as a backup. Campaign unlocks, challenge records and settings save separately. A campaign retry starts the contract over.

**Continue** resumes the active session. After a relaunch it restores the selected sandbox save or starts the current campaign contract. Load another slot through **Sandbox → Load world**. If a display setting prevents startup, move both `profile.bin` and `profile.bin.bak` to another folder to try the defaults. These also hold progress and records, so keep them.

## Build

The released executable is built on Linux with a POSIX-threaded MinGW-w64 GCC 14 cross-compiler. Build inputs are GNU Make, Bash, MinGW-w64 C++ and binutils for x86-64, curl, sha256sum, unzip, tar and xz. Python 3 is used only for repackaging or regenerating the included icon. No build tools are needed to play.

From this directory on Debian with those tools installed, run

```sh
bash dependencies.sh
make -j4 WINCXX=x86_64-w64-mingw32-g++-posix
python3 package.py
```

The dependency script downloads and checks the raylib 5.5 Windows static SDK and Bullet 3.24 source. Keep the extracted `deps` folder to rebuild offline. If the default MinGW compiler already uses POSIX threads, plain `make -j4` works. Use a new build directory or fresh source copy when changing compilers. The build statically links the C++ runtime, raylib and the Bullet collision, dynamics and math libraries. The packaging script includes source and documentation in the same ZIP.

The maps, gameplay code, shaders, models, synthesized sounds and icon are original to this project. The game includes Barlow SemiBold and Barlow Condensed ExtraBold under the SIL Open Font License. See `assets` for the original font, raylib and Bullet licenses.
