# Holdout

[All games](../../README.md) · [Play](#play) · [Controls](#controls) · [Build and test](#build-and-test)

A single-player Three.js home defense demo for desktop browsers. It lives alongside the Roblox games in this repository and builds independently.

## Play

Open **Holdout.html** in a recent desktop browser with WebGL 2 and graphics acceleration enabled. All code, artwork and fonts are embedded in the file. Sound is synthesized locally. A server and internet connection are unnecessary during play.

- **Play Defense** starts five waves at Cedar Ridge. Keep the defender alive. Watch the radar for movement, use medical kits to stop bleeding and check the other entrances between waves. Clearing a wave adds a kit up to the carry limit and replenishes low ammo reserves.
- **Sandbox** starts empty with invulnerability and infinite reserve ammo. Press **N** to spawn groups of up to six, change armor and distance, freeze NPCs or turn off the assists. The cap is 24 active NPCs. Spawning uses the nearest walkable position in your facing direction. Friendlies follow you and engage hostiles. Neutrals wander and flee nearby gunfire. Hostiles attack you and allies. Projectiles can strike any team.
- **Armory** has 68 weapons across seven classes. Drag the model to rotate it. Select an optic, muzzle device and optional grip, then equip the weapon. Equipping a weapon in a session replaces that slot with a fresh loadout. Settings and loadouts persist where the browser allows local storage.

## Controls

| Input | Action |
| --- | --- |
| WASD and mouse | Move and look. Arrow keys also turn the view. |
| Left mouse | Fire. Hold for automatic fire on supported weapons. |
| Right mouse | Hold to aim down sights. |
| Shift | Sprint while moving or steady your aim while aiming. |
| C | Toggle crouch. |
| R | Reload. Firing interrupts individual shell loading. |
| V | Cycle supported fire modes. |
| X | Switch shotgun ammunition between buckshot and slugs. |
| I | Hold to inspect the weapon. |
| 1 / 2 or mouse wheel | Select primary or sidearm. |
| B | Open armory. |
| H | View the defender and last target's injury reports. |
| K | Treat wounds with a medical kit. |
| N | Open the sandbox NPC panel. |
| F / G / J | Quick-spawn a friendly, neutral or hostile in sandbox. |
| Esc or P | Pause. Esc also backs out of a menu. |

## Simulation and performance

Projectiles use time of flight, drag, gravity and cover resistance. Weapon behavior includes magazine capacity, a retained round during eligible tactical reloads, timed action cycles, heat, recoil recovery, horizontal drift, breath sway and movement penalties. Shotguns fire separate pellet traces or a single slug. Different designs share parametric model components.

Body-local hit volumes include 101 internal structures. Armor, bone damage, organ injuries and bleeding affect health, movement, aim and stamina. The system uses fictional gameplay values and simplified anatomy. The injury report shows the most recent five hits and cumulative tissue damage.

**Auto** render quality adapts the 3D resolution to measured frame rate. Try **Low** or fewer active NPCs on slower hardware. The frame-rate display is optional in Settings. The game uses batched meshes, procedural textures and soft contact shadows. The exterior menu is original pre-rendered art. The playable level uses lightweight real-time graphics.

## Build and test

From this directory with Node 22 or newer, run the following commands.

```sh
npm ci
npm run build
npm test
npm run simulation
npm run smoke
```

The build writes **dist/Holdout.html** and embeds the Three.js and font license notices. The browser tests use Playwright Core and an installed Chromium. Set the CHROMIUM environment variable to its executable path if it is outside /usr/bin/chromium. The simulation test uses a seeded run to check AI, injury and defeat, then explicitly clears each wave to exercise progression and victory. The smoke test drives the packaged HTML through the UI with external requests blocked.
