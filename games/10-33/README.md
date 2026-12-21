# 10-33

Pine County, October 1997. Respond to an armed robbery on Route 17. Secure the two suspects and keep the hostages alive. Every new patrol rolls a fresh set of reactions. Some calls can end without a shot.

The source checkout runs with built-in models. The optional local pack adds the 6 Twelve gas station, store props, modular rifle and rigged people. The standalone HTML edition includes that pack and runs offline in a desktop browser with WebGL 2.

## Run locally

Use Node.js 22.12 or newer and a browser with WebGL 2. From the project directory run

```sh
npm ci
npm run dev
```

Open the Vite URL in a desktop browser and click **Start patrol**. Head into the store. In the built-in station, go between the pumps and through the center door. At 6 Twelve, the glass door opens as you approach.

## Complete a patrol

1. Watch hands and body movement. Suspects can patrol, investigate sounds, move around shelving and retreat behind cover. Civilians may crouch or run. There are no markers identifying suspects or warning you about a hostage attack.
2. Face someone and press **F** to shout. Some suspects raise their hands at once. Others need a second command at close range or refuse altogether. A shout, nearby sprint or gunfire can cause a crouching suspect to stand up and draw on a hostage.
3. Check the line of fire. Shelves, doors and other people can block shots. If a suspect raises their hands, get within 2.35 m and hold **E** until the restraint bar fills. Turning away or letting go interrupts the arrest.
4. The call ends when both suspects are secured or down. Losing a hostage, hitting a civilian or a surrendering suspect, or losing all your health ends the patrol in failure. **New patrol** resets the encounter.

| Input | Action |
| --- | --- |
| Mouse | Look around with the cursor captured |
| Alt | Freeze the call and free the cursor. Press Alt again or click to return |
| W A S D | Move |
| Hold Shift | Sprint |
| Hold C | Crouch |
| Hold right mouse or Q | Aim down sights |
| Left mouse or Space | Fire once, or hold for automatic fire |
| R | Reload from reserve |
| F | Shout a command |
| Hold E | Restrain a nearby suspect with hands raised |
| Tap E | Collect a targeted ammo box within 2.55 m |
| ~ or backquote | Toggle FPS, player coordinates, mesh names and clip names |
| Esc | Pause and release the mouse |
| Up / Down and Enter | Select a menu option. Left and right adjust sensitivity |

If a browser blocks pointer lock, move the mouse normally and use the edges of the window to keep turning. Left and right mouse still work. **Options** includes mouse sensitivity, graphics, sound, HUD and diagnostics. Spoken commands use an installed English voice when available.

The rifle starts with 30 rounds loaded and 60 in reserve. Each case adds 30 rounds. Reloading takes 1.8 seconds and fills only the available space in the magazine.

## Graphics and frame rate

Choose **Options → Graphics** before a patrol or from the pause menu. Click the setting or press Enter to cycle through the three modes.

| Mode | Rendering |
| --- | --- |
| Auto | Starts at up to 720p, scales down under sustained load and recovers when performance stabilizes. The usual range is 360–930 pixels high. |
| Performance | Keeps the drawing buffer between 300 and 540 pixels high for slower machines. |
| High | Keeps the full viewport resolution up to 930 pixels high and uses detailed shelf meshes at all distances. |

The menu and HUD keep their screen resolution in every mode. Press **backquote** to see FPS and the current 3D buffer height. The animated menu background runs at up to 30 FPS. Gameplay follows the browser refresh rate and available rendering time.

In Auto and Performance, distant shelf products use lower detail. The collision geometry stays the same. At low resolutions, holding the camera still inside the store lets the renderer reuse the static surfaces and their depth. People, door movement, weapon effects and hit detection keep updating. Moving, turning, zooming or resizing invalidates that view.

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
| `people.json` | Eight character meshes with their skeletons, skin weights and UVs. Four people appear in the store and an officer stands by the car at 6 Twelve. This pack takes priority over the worker model. |

The local exports use generated materials until you choose matching diffuse sheets in **Options → Local textures**. Select multiple JPEG, PNG or WebP files together. Names match the exported material or character names, such as `Tiles`, `Foods_02`, `Character_15` and `ak47_body`. The game uses the original UVs for each match. Selected images stay in the current tab and clear on reload.

Git ignores `public/models/` and the common binary art and archive extensions listed in `.gitignore`. The Vite watcher ignores this folder and the production build skips copying `public/`. Keep the development server local when using private assets. Anyone with access to that server can request files in its public folder.

## Match your exports

For other GLB and FBX exports, confirm the scale, orientation, names, and positions on your computer. Open the debug overlay with **~** and use the browser console for the full mesh and animation arrays.

Edit [src/config.js](src/config.js) to make adjustments.

- **Map.** One world unit is one meter. Y points up. Set `mapSettings.scale` and `yaw` in radians first. Collision is baked from visible static triangles in world space, so a joined mesh can still contain open doorways. Extend `ignoreCollision` for nonphysical objects. A capsule checks walls and ceilings, and a downward ray limits steps and prevents unsupported moves.
- **Spawn and lighting.** The automatic layout samples the floor and looks for covered, enclosed areas and named shop fixtures. For an unusual layout, set `spawn` and `storeCenter` to world-space `[x, y, z]` floor coordinates. These also position the camera and lights. Set `people` to three or four floor positions and `pickups` to an array of counter or shelf surface positions. The first and last people are suspects. The overlay shows your feet coordinates.
- **Arms and rifle.** Adjust `mount.arms` and `mount.rifle` independently. Offsets are camera-local, forward is negative Z, rotations are XYZ radians and size sets the longest visible dimension. The arm mixer prefers an idle clip and falls back to the first clip. The camera rig renders after a depth clear so walls cannot hide it.
- **Attachments.** The rifle setup recognizes common English part names and variant folders. It selects one stock and magazine and hides optional optics, muzzle devices and accessories. Unknown parts remain visible. Use `alwaysHide` and `alwaysShow` for exact name overrides. From the browser console, call `toggleAttachment('Scope01', true)` with an actual mesh or group name. Omit the second argument to toggle. Enabling a recognized optic, stock, muzzle or magazine hides its alternatives.
- **Ammo and workers.** Set `mount.ammoMesh` to choose a specific mesh from a pack. Set `mount.npcVariant` to the name of a single outfit or character group if needed. Each actor has a cloned skeleton and its own mixer. The patrol code supplies translation, so in-place walk clips work best.

## Code map

| Module | Responsibility |
| --- | --- |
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
| [scenery/](src/scenery/) | Shared night sky, station layouts, sliding door and cruiser |

## Check and build

```sh
npm test
npm run build
npm run preview
```

The tests use in-memory geometry and mocked requests. The production output in `dist/` runs the fallback scene unless the host separately serves assets at `/models/`. Use `npm run dev` for the local models. The WebGL renderer uses a single sample per pixel to reduce GPU load.
