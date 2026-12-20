# Night Shift

A first-person Three.js and Vite starter set at a 1990s gas station. The included scene is built from geometry and canvas textures at runtime. You can walk through the store, see four workers idle or patrol, and collect ammunition without any local art.

## Run locally

Use Node.js 22.12 or newer and a browser with WebGL 2. From the project directory run

```sh
npm ci
npm run dev
```

Open the Vite URL and click **Start patrol**. In the fallback scene, walk straight between the pumps through the center doorway. Turn left toward the checkout counter. Aim at a green ammo box from within 2.55 m and press **E**. The reserve goes from 60 to 90.

| Input | Action |
| --- | --- |
| Mouse | Look around. Drag to look if the browser denies pointer lock. |
| W A S D | Move |
| Hold Shift | Sprint |
| Hold C | Crouch |
| E | Collect the targeted ammo box |
| ~ or backquote | Toggle FPS, player coordinates, mesh names and clip names |
| Esc | Pause and release the mouse |
| Up / Down and Enter | Select a menu option |

Use a desktop keyboard and mouse for gameplay. **Sound** toggles menu and pickup beeps. Firing, damage, arrests, dialogue and suspect behavior are left open for your gameplay code.

## Local assets

Create `public/models/` if your checkout omits the ignored folder. Copy only the files you want to use into it. Keep any companion FBX textures in the relative locations expected by the export. Restart Vite after adding files, then reload the browser.

| File on your computer | URL requested at runtime | Role |
| --- | --- | --- |
| `public/models/map.glb` | `/models/map.glb` | Main gas station level |
| `public/models/arms.glb` | `/models/arms.glb` | Drillimpact PSX Arms |
| `public/models/ak2.fbx` | `/models/ak2.fbx` | Gataki modular rifle |
| `public/models/ammo.glb` | `/models/ammo.glb` | Foxhead ammo boxes |
| `public/models/hazmat.glb` | `/models/hazmat.glb` | imaginais Hazmat Workers |

Vite serves the contents of `public/` at the site root. The loaders request each asset independently. Missing or unusable assets produce a console warning and a box-based fallback for that slot. The menu camera switches to the player spawn on an imported map.

The supplied archive contains an empty `public/models/.gitkeep`. Git ignores the entire directory, including that placeholder. The root ignore file also excludes GLB, FBX, Blender, PNG, ZIP and RAR files. Git ignore rules apply to untracked files. The Vite watcher ignores this folder and the production build skips copying `public/`. Keep the development server local when using private assets, since files in `public/` are served to anyone with access to that server.

## Match your exports

The supplied settings are starting values. The original binaries are external, so confirm the scale, orientation, names, and positions on your computer. Open the debug overlay with **~** and use the browser console for the full mesh and animation arrays.

Edit [src/config.js](src/config.js) to make adjustments.

- **Map.** One world unit is one meter. Y points up. Set `mapSettings.scale` and `yaw` in radians first. Collision is baked from visible static triangles in world space, so a joined mesh can still contain open doorways. Extend `ignoreCollision` for nonphysical objects. A capsule checks walls and ceilings, and a downward ray limits steps and prevents unsupported moves.
- **Spawn and lighting.** The automatic layout samples the floor and looks for covered, enclosed areas and named shop fixtures. For an unusual layout, set `spawn` and `storeCenter` to world-space `[x, y, z]` floor coordinates. These also position the camera and lights. Set `people` to three or four floor positions and `pickups` to an array of counter or shelf surface positions. The overlay shows your feet coordinates.
- **Arms and rifle.** Adjust `mount.arms` and `mount.rifle` independently. Offsets are camera-local, forward is negative Z, rotations are XYZ radians and size sets the longest visible dimension. The arm mixer prefers an idle clip and falls back to the first clip. The camera rig renders after a depth clear so walls cannot hide it.
- **Attachments.** The rifle setup recognizes common English part names and variant folders. It selects one stock and magazine and hides optional optics, muzzle devices and accessories. Unknown parts remain visible. Use `alwaysHide` and `alwaysShow` for exact name overrides. From the browser console, call `toggleAttachment('Scope01', true)` with an actual mesh or group name. Omit the second argument to toggle. Enabling a recognized optic, stock, muzzle or magazine hides its alternatives.
- **Ammo and workers.** Set `mount.ammoMesh` to choose a specific mesh from a pack. Set `mount.npcVariant` to the name of a single outfit or character group if needed. Each actor has a cloned skeleton and its own mixer. The patrol code supplies translation, so in-place walk clips work best.

## Code map

| Module | Responsibility |
| --- | --- |
| [main.js](src/main.js) | Startup, render loop, input for pickups and scene wiring |
| [assets.js](src/assets.js) | GLTFLoader, FBXLoader, animation lookup, fitting and `applyPSXStyle` |
| [level.js](src/level.js) | Map layout, fog, parking lot and shop lighting |
| [collision.js](src/collision.js) | Static triangle hierarchy, movement, visibility and ground checks |
| [player.js](src/player.js) | PointerLockControls, damped movement and crouch headroom |
| [weapons.js](src/weapons.js) | Camera rig, idle animation and attachment switching |
| [pickups.js](src/pickups.js) | Center ray, obstruction checks and reserve ammo |
| [npcs.js](src/npcs.js) | SkeletonUtils cloning, mixers and short patrol routes |
| [ui.js](src/ui.js) | Menu, HUD, sounds and debug overlay |
| [scenery/](src/scenery/) | Shared night sky and code-built fallback scenery |

## Check and build

```sh
npm test
npm run build
npm run preview
```

The tests use in-memory geometry and mocked requests. The production output in `dist/` runs the fallback scene unless the host separately serves assets at `/models/`. Use `npm run dev` for the local models. The renderer uses 640 × 360 at 16∶9, adjusts for other aspect ratios, and enlarges the buffer with pixelated CSS scaling.
