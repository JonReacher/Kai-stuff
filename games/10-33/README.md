# 10-33

Los Angeles, fall 1997. You are the first officer to hear trouble nearby. Seven fictional calls follow one officer through a recurring investigation and unrelated incidents. Play them in order or open any file. This is an original game with no agency affiliation.

## Play

For the offline edition, extract the ZIP and open **10-33.html** in a desktop browser with WebGL 2. All models, commands and fonts are embedded. The game does not need a portal, account or internet connection.

For the project edition, use Node.js 22.12 or newer. From the project directory run

```sh
npm ci
npm run dev
```

Open the Vite URL and choose **Start patrol** for the gas station, **Case files** for a briefing, or **Training** for a cooperative exercise. **Equipment** lets you select automatic or single fire and whether to start with the light on. The source checkout includes built-in fallback models. The optional local pack adds the detailed station, people, rifle and voice recordings.

## Calls

| Case | Situation |
| --- | --- |
| Graveyard Shift | A shot interrupts a coffee stop. Check the shop, rear stockroom and delivery entrance. |
| Room 214 | The fugitive changes rooms. Look for the outside staircase at the left end of the courtyard. |
| Behind Closed Doors | Find the missing officer and secure the family. |
| Dead Air | A broadcast is interrupted. A suspect may rush you wearing an explosive vest. |
| County General | An escape during a hospital transfer puts patients and staff at risk. |
| Black Friday | Gunfire at opposite ends of the arcade sends shoppers running. |
| The Last Service | Return to the recording from KSLV and follow the Choir to its chapel. |

## Finish a call

1. Watch hands and body language. A suspect may surrender immediately, reconsider a repeated command, hold a hostage, feign cooperation or fire on sight. A sprint, shout or shot can alert people in nearby rooms.
2. Aim at a suspect and tap **F**. When their hands go up and they kneel, move close and hold **F** until the bar fills. Turning away or releasing the key interrupts the restraint. Also hold **F** near each civilian to secure them.
3. Aim at dropped weapons or downed suspects to log evidence or request medical assistance. These are optional while the call is active. Shooting civilians or people who have surrendered, losing a hostage, or losing all your health fails a call.
4. The call ends when all threats are resolved and all civilians are safe. The debrief shows the outcome and a lead. Choose **Next call** or replay a case. Cleared files persist locally when browser storage is available. Moving the HTML file or using a private window may reset this history.

| Input | Action |
| --- | --- |
| Mouse | Look around |
| Alt | Release the cursor. Press Alt again or click to return |
| W A S D | Move |
| Hold Shift / C | Sprint / crouch |
| Hold Q / E | Lean left / right. Nearby walls limit the lean |
| Hold right mouse | Aim down sights |
| Left mouse or Space | Fire using the selected mode |
| R | Reload from reserve |
| T | Switch the flashlight |
| Tap F | Use the targeted door, ammo, weapon or report prompt. Otherwise shout an order |
| Hold F | Secure a person or ease a hinged door open |
| Backquote (the key below Esc on a US keyboard) | Pause or resume |
| F3 | Toggle FPS, buffer height, position and model diagnostics |
| Up / Down and Enter | Navigate the menu. Left and right adjust sensitivity |

A browser may reserve Escape for releasing the pointer. It does not open the pause menu. If capture is unavailable, move the mouse to the edge of the window to continue turning. The rifle starts with 30 rounds and 60 in reserve. Each ammo box adds 30 rounds. Reloading takes 1.8 seconds.

## Command audio

**Options → Command voice** previews the next line. Commands cycles through the three surrender lines. The local voice pack contains synthetic speech produced with [Piper en_US-joe-medium](https://huggingface.co/rhasspy/piper-voices/tree/main/en/en_US/joe/medium). System uses an installed English voice when available. Captions remain available without audio.

The alternate Voice-over option plays a trimmed and normalized clip from [Police.wav by tekgnosis](https://freesound.org/people/tekgnosis/sounds/144702/), released under [CC0](https://creativecommons.org/publicdomain/zero/1.0/). Its command is worded differently. The performer’s service history is unverified.

**Import takes** accepts local MP3, WAV or OGG files named command-1, command-2 and command-3 with the proper extension. Any missing lines use the defaults. Files stay in memory in this tab and clear on reload. Only distribute recordings you have permission to use.

## Graphics and frame rate

The default High setting keeps the existing high-detail shelves, textures and lighting. The optional 30 FPS limit uses frame pacing to target a 33.3 ms interval. The display, power mode, driver and GPU determine actual performance. **F3** reports rendered frames. Use **Options → Frame limit** to remove the cap.

| Mode | Rendering |
| --- | --- |
| High | Fixed viewport resolution up to the existing 930 pixel height limit with full shelf geometry |
| Auto | Optional adaptive render height from 360 to 930 pixels, starting at up to 720 |
| Performance | Optional adaptive render height from 300 to 540 pixels |

The HUD retains screen resolution. Auto and Performance also allow simplified distant shelf meshes. High leaves those substitutions off. The default optimizations batch static objects, reuse character mesh data and room lighting, prebuild rooms at briefing time and stagger off-camera pose work. Opaque closed doors in the new layouts hide only sealed room contents. Opening a door restores those objects before the first visible gap. The station can reuse stationary interior color and depth while continuing to render people, doors, weapon effects and hits. Movement, zoom, flashlight use or resizing invalidates this view.

## Local assets

Create `public/models/` if your checkout omits the ignored folder. Copy only the files you want to use into it. Keep any companion FBX textures in the relative locations expected by the export. Restart Vite after adding files, then reload the browser.

| File on your computer | URL requested at runtime | Role |
| --- | --- | --- |
| `public/models/map.glb` | `/models/map.glb` | Main gas station level |
| `public/models/arms.glb` | `/models/arms.glb` | Drillimpact PSX Arms |
| `public/models/ak2.fbx` | `/models/ak2.fbx` | Gataki modular rifle |
| `public/models/ammo.glb` | `/models/ammo.glb` | Foxhead ammo boxes |
| `public/models/hazmat.glb` | `/models/hazmat.glb` | imaginais Hazmat Workers |

Extract the optional local model pack in this project directory and restart Vite. **Diagnostics** shows which files loaded.

| Local file under `public/models/` | Use |
| --- | --- |
| `six-twelve.json` | Station and selected furniture from the props export. Used for the title scene and the patrol when there is no custom map. |
| `patrol-rifle.json` | Rifle with separate stock, grip, trigger and magazine. Used when the custom rifle is absent. |
| `people.json` | Eight character meshes with their skeletons, skin weights and UVs. Five people appear across the shop and stockroom. The player responds alone. This pack takes priority over the worker model. |

An optional `voices.json` in the same local folder holds the three command takes and the alternate voice-over.

The local exports use generated materials until you choose matching diffuse sheets in **Options → Local textures**. Select multiple JPEG, PNG or WebP files together. Names match the exported material or character names, such as `Tiles`, `Foods_02`, `Character_15` and `ak47_body`. The game uses the original UVs for each match. Selected images stay in the current tab and clear on reload.

Git ignores `public/models/` and the common binary art and archive extensions listed in `.gitignore`. The Vite watcher ignores this folder and the production build skips copying `public/`. Keep the development server local when using private assets. Anyone with access to that server can request files in its public folder.

## Match your exports

For other GLB and FBX exports, confirm the scale, orientation, names, and positions on your computer. Open the debug overlay with **F3** and use the browser console for the full mesh and animation arrays.

Edit [src/config.js](src/config.js) to make adjustments.

- **Map.** One world unit is one meter. Y points up. Set `mapSettings.scale` and `yaw` in radians first. Collision is baked from visible static triangles in world space, so a joined mesh can still contain open doorways. Extend `ignoreCollision` for nonphysical objects. A capsule checks walls and ceilings, and a downward ray limits steps and prevents unsupported moves.
- **Spawn and lighting.** The automatic layout samples the floor and looks for covered, enclosed areas and named shop fixtures. For an unusual layout, set `spawn` and `storeCenter` to world-space `[x, y, z]` floor coordinates. These also position the camera and lights. Set `people` to three or four floor positions and `pickups` to an array of counter or shelf surface positions. The first and last people are suspects. The overlay shows your feet coordinates.
- **Arms and rifle.** Adjust `mount.arms` and `mount.rifle` independently. Offsets are camera-local, forward is negative Z, rotations are XYZ radians and size sets the longest visible dimension. The arm mixer prefers an idle clip and falls back to the first clip. The camera rig renders after a depth clear so walls cannot hide it.
- **Attachments.** The rifle setup recognizes common English part names and variant folders. It selects one stock and magazine and hides optional optics, muzzle devices and accessories. Unknown parts remain visible. Use `alwaysHide` and `alwaysShow` for exact name overrides. From the browser console, call `toggleAttachment('Scope01', true)` with an actual mesh or group name. Omit the second argument to toggle. Enabling a recognized optic, stock, muzzle or magazine hides its alternatives.
- **Ammo and workers.** Set `mount.ammoMesh` to choose a specific mesh from a pack. Set `mount.npcVariant` to the name of a single outfit or character group if needed. Each actor has a cloned skeleton and its own mixer. The patrol code supplies translation, so in-place walk clips work best.

## Code map

| Module | Responsibility |
| --- | --- |
| [cases.js](src/cases.js) | Briefings, audio cues and case leads |
| [scenery/calls.js](src/scenery/calls.js) | Additional call layouts, fixtures, casts and room visibility |
| [doors.js](src/doors.js) | Hinge transforms, hit tests and swing clearance |
| [voice.js](src/voice.js) | Command audio, local imports and captions |
| [main.js](src/main.js) | Startup, render loop, shot effects and mission restart |
| [performance.js](src/performance.js) | Frame timing and adaptive resolution |
| [scenery/interior.js](src/scenery/interior.js) | Static interior color and depth reuse |
| [controls.js](src/controls.js) | Buffered keyboard and mouse actions |
| [patrol.js](src/patrol.js) | Hit detection, surrender, arrests, damage, ammunition and outcomes |
| [behavior.js](src/behavior.js) | Sound, last known positions, cover, surrender and hostage reactions |
| [navigation.js](src/navigation.js) | Reachable paths over collision-tested floor samples |
| [models/](src/models/) | Built-in character and weapon geometry, poses and optional JSON mesh loading |
| [assets.js](src/assets.js) | GLTFLoader, FBXLoader, animation lookup, fitting and `applyPSXStyle` |
| [level.js](src/level.js) | Map layout, fog, parking lot and shop lighting |
| [collision.js](src/collision.js) | Static triangles, movable doors, actor collision and ground checks |
| [player.js](src/player.js) | PointerLockControls, damped movement and crouch headroom |
| [weapons.js](src/weapons.js) | Camera rig, sight alignment, recoil, reload and attachment switching |
| [pickups.js](src/pickups.js) | Center ray, obstruction checks and reserve ammo |
| [npcs.js](src/npcs.js) | Character selection, skeletons, facing and locomotion |
| [ui.js](src/ui.js) | Menu, HUD, sounds and debug overlay |
| [scenery/](src/scenery/) | Shared night sky, station layouts, hinged doors and cruiser |

## Check and build

```sh
npm test
npm run build
npm run preview
```

The tests use in-memory geometry and mocked requests. The production output in `dist/` runs the fallback scene unless the host separately serves assets at `/models/`. Use `npm run dev` for the local models. The WebGL renderer uses a single sample per pixel to reduce GPU load.
