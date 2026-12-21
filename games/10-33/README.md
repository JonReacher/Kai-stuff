# 10-33

A short first-person patrol at a 1990s gas station. Secure two armed suspects while protecting the bystanders. You can finish without firing a shot. The game includes a playable station, hands, rifle, animated characters and ammo cases built in Three.js.

## Run locally

Use Node.js 22.12 or newer and a browser with WebGL 2. From the project directory run

```sh
npm ci
npm run dev
```

Open the Vite URL in a desktop browser and click **Start patrol**. Head into the store. In the built-in station, go between the pumps and through the center door. At 6 Twelve, the glass door opens as you approach.

## Complete a patrol

1. Look for the two suspects in orange suits carrying sidearms. The directional warning appears when an armed suspect has a clear line of sight within 10 m. Get behind cover to break contact.
2. Center the reticle on a suspect. When the order prompt appears, press **F**. Wait for their hands to go up, approach within 2.35 m, then hold **E** until the bar fills. Releasing the key or turning away interrupts the arrest.
3. Secure the second suspect. The result screen shows arrests, shots and elapsed time. **New patrol** resets the entire scene.

An armed suspect can fire after 3.25 seconds of exposure. Each hit costs 20 HP. Two hits will take down an active threat. Shooting a civilian or someone who has surrendered ends the patrol, as does reaching zero HP. Use the prompts to identify people if you load custom outfits.

| Input | Action |
| --- | --- |
| Mouse | Look around |
| W A S D | Move |
| Hold Shift | Sprint |
| Hold C | Crouch |
| Hold right mouse or Q | Aim down sights |
| Left mouse or Space | Fire once, or hold for automatic fire |
| R | Reload from reserve |
| F | Order the targeted suspect to surrender |
| Hold E | Restrain a nearby suspect with hands raised |
| Tap E | Collect a targeted ammo box within 2.55 m |
| ~ or backquote | Toggle FPS, player coordinates, mesh names and clip names |
| Esc | Pause and release the mouse |
| Up / Down and Enter | Select a menu option |

If the browser denies pointer lock, drag to look and use **Q** and **Space** to aim and fire. **Sound** toggles menu and gameplay effects. The rifle starts with 30 rounds loaded and 60 in reserve. Each green case adds 30 rounds to reserve. A reload takes 1.8 seconds and uses only enough rounds to fill the magazine.

## Local assets

Create `public/models/` if your checkout omits the ignored folder. Copy only the files you want to use into it. Keep any companion FBX textures in the relative locations expected by the export. Restart Vite after adding files, then reload the browser.

| File on your computer | URL requested at runtime | Role |
| --- | --- | --- |
| `public/models/map.glb` | `/models/map.glb` | Main gas station level |
| `public/models/arms.glb` | `/models/arms.glb` | Drillimpact PSX Arms |
| `public/models/ak2.fbx` | `/models/ak2.fbx` | Gataki modular rifle |
| `public/models/ammo.glb` | `/models/ammo.glb` | Foxhead ammo boxes |
| `public/models/hazmat.glb` | `/models/hazmat.glb` | imaginais Hazmat Workers |

The optional local model pack contains `public/models/six-twelve.json` and `public/models/patrol-rifle.json`. Extract the pack in this project directory and restart Vite. The 6 Twelve layout uses the station and selected furniture from the props export. The rifle keeps its separate stock, grip, trigger and magazine. The meshes retain UV coordinates and use generated materials. The original texture files are external.

Each loader tries the conventional file above first, then its local JSON export if available, then the built-in model. Press **~** to see which files loaded. The title screen always uses the built-in exterior. Imported maps appear when you start a patrol.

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
| [controls.js](src/controls.js) | Buffered keyboard and mouse actions |
| [patrol.js](src/patrol.js) | Hit detection, surrender, arrests, damage, ammunition and outcomes |
| [models/](src/models/) | Built-in character and weapon geometry, poses and optional JSON mesh loading |
| [assets.js](src/assets.js) | GLTFLoader, FBXLoader, animation lookup, fitting and `applyPSXStyle` |
| [level.js](src/level.js) | Map layout, fog, parking lot and shop lighting |
| [collision.js](src/collision.js) | Static triangles, movable doors, actor collision and ground checks |
| [player.js](src/player.js) | PointerLockControls, damped movement and crouch headroom |
| [weapons.js](src/weapons.js) | Camera rig, sight alignment, recoil, reload and attachment switching |
| [pickups.js](src/pickups.js) | Center ray, obstruction checks and reserve ammo |
| [npcs.js](src/npcs.js) | SkeletonUtils cloning, mixers and short patrol routes |
| [ui.js](src/ui.js) | Menu, HUD, sounds and debug overlay |
| [scenery/](src/scenery/) | Shared night sky, station layouts, sliding door and cruiser |

## Check and build

```sh
npm test
npm run build
npm run preview
```

The tests use in-memory geometry and mocked requests. The production output in `dist/` runs the fallback scene unless the host separately serves assets at `/models/`. Use `npm run dev` for the local models. The renderer uses 640 × 360 at 16∶9, adjusts for other aspect ratios, and enlarges the buffer with pixelated CSS scaling.
