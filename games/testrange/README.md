# Test Range

[All games](../../README.md) · [Studio setup](../../core/docs/setup.md) · [Controls](../../core/docs/controls.md) · [GunSystem guides](../../core/README.md#player-guides)

Open `GunSystem.rbxlx` in Studio and connect [default.project.json](../../default.project.json). Try the firing lanes, explore the [map](#map) or go straight to the [briefcase mission](#the-briefcase).

## Files

- [`GameConfig.lua`](GameConfig.lua) — all weapons, dev mode and on-screen tags allowed, the loot tables, the
  briefcase texts, ResetPolicy `TeamWipe`.
- [`server/Main.server.lua`](server/Main.server.lua) — `Combat.Start()`.
- [`server/MapBuilder.server.lua`](server/MapBuilder.server.lua) — builds the compound, Old Town, cover and the exfil lot by
  code and tags them (`Door`, `LootSpot`, `GuardSpawn` + `EnemyArea`, `ObjectiveSpot`,
  `ExfilZone`). The 21 guards are defined in its `DEFS` table and turned into markers.
- [`server/TestHouse.server.lua`](server/TestHouse.server.lua) — the brick house (glass, a locked door that re-locks by itself).
- [`server/DummySpawner.server.lua`](server/DummySpawner.server.lua) — the test dummies.

## The briefcase

The core's **Extraction** objective (`CombatServer/Extraction`, on with `Game.Features.Extraction`), settings in `Config.Objective`. The map marks the desk with tag `ObjectiveSpot` and the lot with `ExfilZone`; the on-screen texts are the Test Range's (GameConfig `Objective.Text`). With a controller, **Y** takes it.

- **Objective:** take the **briefcase** from the desk in the HQ office (Old Town, the east end of the main street, north side) and get it to the **EXFIL** lot outside Old Town's west wall (green flare by a van). A box at the top left says what to do next (hidden while the menu is open).
- **Taking it:** point at it within 8 studs and **click** (no key, like dropped guns; a small "click to take the briefcase" label shows up close, never through walls). It then hangs at your **left hip** and everyone sees it on you.
- **Losing it:** if you're downed, knocked out, tased or killed while carrying it, it drops where you fell. Anyone can pick it up again.
- **Extracting:** stand in the exfil zone with it for **3 s** (`ExtractTime`; the box counts down). Then: **MISSION COMPLETE** with your time, enemies killed and **QUIET** (no enemy ever went into combat) or **LOUD**.
- **Replaying:** your respawn resets it, along with the whole garrison and every door.
- **Ways to do it:**
  - **Quiet:** round the west side of the compound (mind the perimeter walker) or through the breach hole, along the back alley, across the street when the patrol is away from the checkpoint's view, along the north alley (one patrol, takedown-able), in through the HQ's kitchen door, past the guard in the corridor and the Courier in the office.
  - **Loud:** straight up the main street. The checkpoint, the HQ door guard and the street patrol cover it, and everyone else in town hears the shooting. Then fight back west along the street or the north alley.

## Map

- **Training compound** (left of the firing lanes, about 250 studs from spawn; built and tagged by `TestRange/MapBuilder`), for practising stealth and CQB. 150 × 120 studs inside a 10-stud concrete wall, on its own ground extending the range floor west.
  - **Ways in:** the main gate (south, facing spawn) with a guard booth and a boom barrier; a side door in the west wall; a rubble breach hole in the north wall that comes out in the back alley.
  - **Barracks** (west): two bunk rooms joined by an inner doorway, a front door, an open side doorway and a locked back door. Bunks, footlockers and lockers for cover.
  - **Command post** (north): a corridor with an office (the Commander), a comms room and a locked armory, a front door and a locked side door.
  - **Warehouse** (east): tall and open, with three rows of shelving to sneak along, a big roll-up opening, a south side door and a north door onto the back alley.
  - **Courtyard:** three shipping containers, a truck, a sandbagged post in the middle, crates, low walls, a generator and fuel tank, and two yard lights. Buildings are roofed and lit inside.
  - **11 enemies** (see [Enemy AI](../../core/docs/enemies.md)): a gate guard and a perimeter walker outside; a yard patrol, the sandbag post and a rear-alley patrol in the courtyard; two in the barracks; the Commander and a comms man in the command post; two in the warehouse. Each has a red armband.
  - **Doors:** unlocked doors are opened by enemies walking through them (you can use them too). Locked doors are yours to shoot or kick open. Every door is put back (hung, closed, locked as it started) when you respawn, along with the whole garrison.

- **Old Town** (north of the compound, behind its north wall; built by `MapBuilder` too): a walled town block, 150 × 66 studs.
  - **Main street** (east–west) with a west gate and an east gate. It's open and lit by three street lights, with a sandbagged **checkpoint** in the middle, a burnt car, a pickup and crates. This is the loud way.
  - **South row** (facing the compound): **Workshop** (car on a lift, benches), **Apartments** (two rooms), **Cafe** (big street windows, side door onto the breach alley), **Garage** (open vehicle bay, van inside).
  - **North row**: **Clinic**, **Market Hall** (open arcade, rows of stalls for crouch cover), **Storage** (locked front door, open back door, a maze of crates), **HQ** (lobby, guard room, kitchen, and the **office** with the briefcase).
  - **Alleys (the quiet way):** the **back alley** between the compound's north wall and the south row (the compound's breach hole opens into it, and the alley between the cafe and the garage leads from there to the street); narrow alleys between the buildings; and the **north alley** behind the north row, dark and cluttered, running from the HQ's back door (into its kitchen) to a gap in the west wall right by the exfil lot. Most buildings have a back door.
  - **10 more enemies**, their own squad (see [Enemy AI](../../core/docs/enemies.md)). They never leave the town walls.
  - **EXFIL lot** outside the town's west wall: a dark van, a green flare with green smoke.
- **Cover on the approaches** (built by `MapBuilder`, folder `EnemyCompound.Cover`), so the guards don't see you the moment you leave spawn. Hedges and tree canopies block sight completely; wrecked cars, a burnt bus and rock outcrops are hard cover; low stone walls hide you crouched.
  - **Direct route** from spawn to the main gate: staggered hedges, trees, two wrecks and the bus.
  - **West flank**, outside the perimeter walker's ring: hedges, trees, wrecks and rocks all the way to the compound's side door, Old Town's west gate and the exfil lot. A hedge west of the lot screens it from the Town Gate guard.
  - **East side**, round to Old Town's east gate.
- **Ground:** the place's floor now reaches out under the whole area (sections at x ±300). MapBuilder only adds its own `CompoundGround` where there's no ground already, since two floors at the same height flicker.
- **Dummies:** no armor, vest, vest + helmet, a walker, one behind a half wall, three behind penetration walls (wood, concrete, metal), one crouching, one prone, and targets at 150, 400 and 800 studs.
- **Wooden shed** (to the right of spawn): wood-plank walls and roof, a wooden crate inside, and **one concrete wall** with a dummy on the far side. Throw a molotov at the concrete wall from inside the shed. The fire stays inside and the wood burns. Nothing reaches the far dummy.
- **Wooden fence** near spawn, for burning.
- **Brick house** to the right, built by `TestRange/TestHouse.server.lua`:
  - Glass windows on every wall plus one inside. Bullets, the bat, thrown objects and grenades break them in one hit. The knife takes two: the first hit cracks the pane where the blade hit, the second breaks it and cuts you for 8 damage. Broken glass falls as shards, leaves jagged corners and repairs itself after 45 s.
  - A **locked front door**. Shoot the brass deadbolt to blow the lock off, which knocks the door ajar. Any bullet that lands within ~1.1 studs of the lock counts (`Config.World.LockHitRadius`), so it takes one or two shots with any gun, buckshot pellets included. Then press **G** to open or close it. Or **kick it down with V**: the first kick jolts a locked door, the second tears it off its hinges. The door is rehung and re-locks after 90 s.
  - Two dummies inside.
- Each dummy's label shows HP, armor, injuries, bleed rate, down/unconscious state and the last hit. Downed dummies can be revived with F.
