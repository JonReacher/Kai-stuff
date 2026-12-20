# GunSystem: Phase 1.2 (combat sandbox)

> **Game Boy Advance** · [Play Ghostlink](games/ghostlink/README.md) · [Download the ROM](games/ghostlink/release/Ghostlink.gba?raw=true) · A standalone console hacking game with circuit puzzles and programmable loops.

A Deadline-style combat framework for Roblox, built as a **reusable core** that several games can share, plus the games built on it: the **Test Range**, which exercises everything, and **Treadstone**, the first real game. Repository: `JonReacher/Kai-stuff`.

- **`core/`**: the framework (guns, damage, AI, stealth, loot, extraction, input, controller support). It never mentions a map. See **`core/README.md`** for the API: `Combat.Start`, GameConfig, Hooks events, map tags and input actions.
- **`games/testrange/`**: this test range: its GameConfig and the scripts that build and tag the compound, Old Town, the brick house and the dummies.
- **`games/treadstone/`**: **Treadstone**, a solo infiltration on a cartel island: escape a prisoner boat, take it over, sail back, then free a prisoner, recover stolen CIA assets and kill the cartel leader (all optional), and sail away. Its own place (`Treadstone.rbxl`) and Rojo project (`treadstone.project.json`). See **`games/treadstone/README.md`**.
- **A new game** = a new `games/<name>/` folder (its `GameConfig.lua` and a server folder whose Script calls `Combat.Start()`), plus a project file mapping `core/` and that folder. Levels are built in Studio and tagged (`Door`, `LootSpot`, `GuardSpawn`, `EnemyArea`, `ObjectiveSpot`, `ExfilZone`).
- Plays with **keyboard + mouse or an Xbox controller** (see Controls).

There is also a separate Game Boy Advance game in [games/signal-forge](games/signal-forge/README.md). **Signal Forge** lets you build an AI company in Port Ember. [Download the ROM](games/signal-forge/SignalForge.gba?raw=1) to play it in a GBA emulator.

The Roblox framework includes:

- Projectile guns: bullet drop, drag, wall penetration and scope sway with hold-breath.
- Organ, artery and bone injuries.
- Bleeding, a downed state with revives, knockouts and ragdolls.
- Crouch and prone.
- Melee weapons (blunt and sharp).
- Throwables: rock, bottle, frag grenade and molotov, with fire that respects walls and burns wood.
- A pump shotgun with buckshot, slug and beanbag shells, and an X26-style taser.
- Hostile enemy NPCs that see, hear, take cover, flank and fight with the same guns and damage model.
- Everyone holds guns two-handed in third person, pitched where they're aiming.
- Stealth: suppressors, takedowns from behind, dragging bodies, stance-based detection with an on-screen meter, and noise distractions.
- A walled training compound with three buildings and an 11-man garrison, plus **Old Town** behind it (streets, alleys, eight buildings, 10 more enemies) and a **briefcase mission**: steal it from the HQ and extract, quietly or loudly.
- A Deadline-style loadout: pick your primary, secondary, melee and throwables and fit attachments (sights, muzzle devices, grips). Nothing is free.
- Real mesh gun models from an imported model pack (the Glock so far), with a working slide and a magazine that drops out on reloads.
- Bandages (K) and loot in the buildings: ammo, bandages, bottles, rocks, molotovs, grenades.

**Also in this repository** — [Pulsebound](games/pulsebound/README.md) is a standalone arcade game for Game Boy Advance and web browsers. The [ROM](games/pulsebound/Pulsebound.gba) and [offline web edition](games/pulsebound/Pulsebound.html) are ready to download.

## Loading updates without a new place every time (Rojo)

This folder is a **Rojo project**. Rojo syncs the scripts from this folder into an open Studio session live. Each update then means replacing the files, and Studio picks them up within a second.

**One-time setup**

1. **Install Rojo.** The easiest way is to install VS Code and its **"Rojo – Roblox Studio Sync"** extension, which installs Rojo for you. Alternatively, download `rojo` from github.com/rojo-rbx/rojo/releases (version 7.4 or newer).
2. **Install the Rojo Studio plugin.** In VS Code, open the Rojo panel and click *Install Roblox Studio plugin*, or get "Rojo" from the Creator Store.
3. **Open the place once.** Open **GunSystem.rbxlx** in Studio and save it as your game (File → Publish to Roblox, or save locally). This replaces the old Phase 1 place.
4. **Start the server.** Open this folder in VS Code and click *Start server* in the Rojo panel (or run `rojo serve` in this folder).
5. **Connect.** In Studio, go to **Plugins → Rojo → Connect**.

**Every update after that:** with Rojo connected, changes to `core/` and the game's folder sync into Studio instantly. No new window, and your map edits stay.

**Switching game:** each game has its own place and its own project file. In VS Code click **Rojo** in the status bar and pick **`default.project.json`** (Test Range, place `GunSystem.rbxlx`) or **`treadstone.project.json`** (Treadstone, place `Treadstone.rbxl`), then Connect from the Studio window that has that place open. Never connect the other game's place: Rojo would sync the wrong game's scripts into it.

`default.project.json` is the Test Range's project: it maps `core/shared/GunSystem` → `ReplicatedStorage.GunSystem`, `games/testrange/GameConfig.lua` → `ReplicatedStorage.GameConfig`, `core/server/CombatServer` → `ServerScriptService.CombatServer` (a ModuleScript), `games/testrange/server` → `ServerScriptService.TestRange`, and the client / character scripts. Rojo only manages what's listed there. It never touches Workspace, so anything you build in Studio is safe. If you connect this folder in the Claude desktop app, I can write updates straight into it and you only need to press Play.

## Controls

| Input | Action |
|---|---|
| 1–5 | Your kit, in order: primary, secondary, melee, two utility items (chosen in the menu's **LOADOUT**) |
| Left click | Fire / swing / throw (a quick tap on an automatic always fires one round). Pointing at a dropped gun within 10 studs: **pick it up** instead. Pointing at **loot** or the **briefcase** within 8 studs: take it |
| Right click (hold) | Aim down sights |
| **Left Shift** (while aiming) | Hold breath: almost no sway, for up to 6 s, then out of breath for 3 s |
| R | Reload. The shotgun loads **one shell at a time** until full; fire at any time to stop loading |
| **B** | Shotgun: choose which shell type R loads next (buck → slug → beanbag) |
| T | Change sniper zero |
| **N** | Take the **suppressor** off / put it back (1.6 s, can't fire meanwhile). Only if one is fitted in the LOADOUT |
| **Z** | **Takedown** from behind: chokehold (knocks them out for 90 s), or a silent kill if the knife is out |
| **J** | Grab / let go of a body (drag it out of sight). Your weapon is put away while you drag; drawing one lets go |
| **K** | **Bandage** (tap): stops your bleeding in 3 s, both hands busy (weapon put away). Won't hold if you're losing 12 HP/s or more. You start with 3 |
| **C** | Crouch (toggle): harder to spot and silent footsteps |
| **X** | Prone (toggle). The scope is always steady while prone |
| **Q / E** | Lean left / right: tap to toggle, tap again to straighten (not while prone). The lean is deep (30° at the waist plus a hip shift) so your head and gun really clear a corner |
| Space | Stand up from crouch or prone |
| **F (hold 3 s)** | Revive a downed player or dummy |
| **G** | Open / close a door. A locked door has to have its lock shot off first (one hit within ~1 stud of the lock does it). The shot knocks the door ajar; G then swings it fully **open** |
| **V** | Kick: breaks a door down (a locked door takes two kicks), smashes glass, hurts whoever is in front of you |
| **H** | Show / hide the controls list in-game |
| **M** | Open / close the main menu |
| **L** | Action wheel (the same wheel a controller uses; move the mouse toward an action, click to choose, L again to close) |

No key does two things (checked at startup by `GunSystem/Input`). Left Shift is only hold-breath, because Roblox's Shift-lock camera is turned off. Every binding is a named action in `Config.Input.Actions`, so a game can remap keys or buttons in its GameConfig.

### Xbox controller

| Button | Action |
|---|---|
| Left stick / right stick | Move / look |
| **RT** | Fire / swing / throw |
| **LT** (hold) | Aim down sights |
| **L3** (hold, while aiming) | Hold breath |
| **X** | Reload |
| **LB / RB** | Previous / next weapon (Roblox's hotbar) |
| **A** | Jump / stand up from crouch or prone |
| **B** | Crouch (toggle) |
| **D-pad down** | Prone (toggle) |
| **D-pad left / right** | Lean left / right (tap to toggle) |
| **D-pad up** | Open / close a door |
| **Y** | Pick up what's in the middle of the screen: a dropped gun, loot, the briefcase |
| **R3** | Takedown from behind |
| **View** | **Action wheel**: kick, bandage, drag a body, revive (holds the nearest downed player's prompt for you), suppressor, shell type, zero, controls list, menu. Point either stick at an action, **A** to do it, **B** or View to close |
| Menu | Roblox's own menu (reserved by Roblox) |

One button, one action here too: the rare actions are on the wheel instead of sharing buttons. While the wheel is open, the game ignores every other action. The main menu selects its first button when a controller is used (stick / d-pad to move, A to press). The H list and the menu's CONTROLS page show this layout when you're playing with a controller.

## Test range

- **Training compound** (left of the firing lanes, about 250 studs from spawn; built and tagged by `TestRange/MapBuilder`), for practising stealth and CQB. 150 × 120 studs inside a 10-stud concrete wall, on its own ground extending the range floor west.
  - **Ways in:** the main gate (south, facing spawn) with a guard booth and a boom barrier; a side door in the west wall; a rubble breach hole in the north wall that comes out in the back alley.
  - **Barracks** (west): two bunk rooms joined by an inner doorway, a front door, an open side doorway and a locked back door. Bunks, footlockers and lockers for cover.
  - **Command post** (north): a corridor with an office (the Commander), a comms room and a locked armory, a front door and a locked side door.
  - **Warehouse** (east): tall and open, with three rows of shelving to sneak along, a big roll-up opening, a south side door and a north door onto the back alley.
  - **Courtyard:** three shipping containers, a truck, a sandbagged post in the middle, crates, low walls, a generator and fuel tank, and two yard lights. Buildings are roofed and lit inside.
  - **11 enemies** (see **Enemy AI**): a gate guard and a perimeter walker outside; a yard patrol, the sandbag post and a rear-alley patrol in the courtyard; two in the barracks; the Commander and a comms man in the command post; two in the warehouse. Each has a red armband.
  - **Doors:** unlocked doors are opened by enemies walking through them (you can use them too). Locked doors are yours to shoot or kick open. Every door is put back (hung, closed, locked as it started) when you respawn, along with the whole garrison.

- **Old Town** (north of the compound, behind its north wall; built by `MapBuilder` too): a walled town block, 150 × 66 studs.
  - **Main street** (east–west) with a west gate and an east gate. It's open and lit by three street lights, with a sandbagged **checkpoint** in the middle, a burnt car, a pickup and crates. This is the loud way.
  - **South row** (facing the compound): **Workshop** (car on a lift, benches), **Apartments** (two rooms), **Cafe** (big street windows, side door onto the breach alley), **Garage** (open vehicle bay, van inside).
  - **North row**: **Clinic**, **Market Hall** (open arcade, rows of stalls for crouch cover), **Storage** (locked front door, open back door, a maze of crates), **HQ** (lobby, guard room, kitchen, and the **office** with the briefcase).
  - **Alleys (the quiet way):** the **back alley** between the compound's north wall and the south row (the compound's breach hole opens into it, and the alley between the cafe and the garage leads from there to the street); narrow alleys between the buildings; and the **north alley** behind the north row, dark and cluttered, running from the HQ's back door (into its kitchen) to a gap in the west wall right by the exfil lot. Most buildings have a back door.
  - **10 more enemies**, their own squad (see **Enemy AI**). They never leave the town walls.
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

## Loadout and attachments (Deadline-style)

Open the menu (**M**, or before you deploy) → **LOADOUT**. Every pick is saved straight away and you get the kit the next time you spawn (DEPLOY, or your next respawn). Server: `CombatServer/Loadout`; settings: `Config.Loadout` and `Config.Attachments`.

- **Kit:** one **primary** (M4A1, Remington 870 or M24), one **secondary** (Glock 17 or Taser), one **melee** (knife or bat) and **two utility** items (grenade, rock, bottle, molotov). Only these are in your hotbar, in that order (1–5). Guns you pick up from enemies are extra and always kept.
- **Nothing is free.** A gun only has the sight, muzzle device or grip you fitted. Each slot shows what the option does, and the gun's line shows the combined effect (recoil, sway, aim speed, flash, noise).

| Gun | Slot | Options |
|---|---|---|
| M4A1 | Optic | **Iron sights** (flip-up rear aperture + front post; fastest to aim), **Red dot** (aim speed −8 %), **Holographic** (EOTech-style window, dot in a ring; aim speed −12 %) |
| M4A1 | Muzzle | **Flash hider** (flash −20 %), **Compensator** (recoil −22 %, flash +50 %, enemies hear it 20 % further), **Suppressor** (screwed on when you spawn) |
| M4A1 | Underbarrel | **None**, **Vertical grip** (recoil −15 %, sway −12 %, aim speed −10 %), **Angled grip** (recoil −6 %, aim speed +15 %) |
| Glock 17 | Muzzle | **None**, **Suppressor** |
| M24 | Muzzle | **None**, **Suppressor** |

- Each option is a real model on the gun (first and third person): the sights you look through change, and the support hand moves to the grip. Enemy guns carry iron sights and a flash hider.
- **Suppressor:** only with one fitted. It starts screwed on; **N** takes it off or puts it back.
- **Dev mode (testing):** the top of the LOADOUT page has **DEV MODE Off / On**. On: you get **every weapon** (all 11) right away, and the page shows only the attachment slots for M4, Glock and M24. Any change is fitted to the gun **immediately, even while it's in your hands**: the model, the first-person view, the stats and the suppressor state update on the spot. Turn it off for the real kit on your next spawn. Dev mode is off in the core defaults; the Test Range turns it on (`Loadout.DevModeAllowed = true` in its GameConfig). A real game leaves it off: the switch disappears and the server ignores dev mode.
- **Saving:** the loadout is saved between sessions with DataStores when the place allows it (Studio: Game Settings → Security → *Enable Studio Access to API Services*). Otherwise it lasts for the session.

## First person: your hands and the sights

- **Your own arms:** with an R15 avatar, first person shows **your avatar's own arms, hands and kicking leg, wearing your shirt and pants** (the limbs are cloned with your clothing and posed by the same IK). Non-R15 avatars fall back to the stock olive sleeves and black gloves. Toggle with `Config.Viewmodel.UseAvatarLimbs`.
- **Viewmodel** (`GunSystem/Viewmodel`): you see your hands holding whatever you have out: guns, bat, knife, rock, bottle, grenade or molotov. The arms are solved with IK onto each item's grip points, so the hands stay on the weapon through every animation:
  - equipping
  - walking bob, and lag behind fast mouse movement
  - recoil kick, and the muzzle flash from the gun you see
  - reload: the support hand pulls the mag out and puts a new one in
  - working the sniper's bolt
  - melee swings: a stab or slash with the knife, a big swing with the bat
  - throws: the arm goes back and the item leaves the hand
  - pulling the gun back when you're up against a wall
- **Aiming uses the real sights.** Each gun's recipe in `GunModels` has an `Aim` point: your eye behind the red dot (M4), behind the rear sight (Glock), or behind the scope (M24). Right-click brings that point to your eye, so the red dot or the front post sits exactly on the centre of the screen, which is where the bullet goes. The crosshair is hidden while aiming.
  - **Sights (rebuilt in round 8 to look like the real ones):**
    - **Iron sights:** a Matech-style flip-up rear with a perfectly round ghost-ring aperture (48 segments), protective wings and a windage drum, onto an A2 front sight post standing between its two protective ears. The front sight tower is on every M4 (as on the real gun), so with an optic you see it through the glass.
    - **Red dot (Aimpoint T-2 style):** a smooth round tube on a riser mount with front and rear hoods, elevation/windage caps, a knurled brightness dial, flip-up lens caps, amber-tinted front glass, and a small crisp red dot with a faint glow, drawn on a glass plane so it stays sharp at any distance.
    - **Holographic (EOTech EXPS3 style):** a boxy body with an arched hood over a rectangular window, a QD lever, battery cap and control buttons kept below your line of sight. The reticle is a thin red 68 MOA-style ring with a centre dot and four ticks, crisp and glowing.
  - The Glock (the imported kit model) has a white two-dot rear sight and a white-dot front post (three-dot picture): put the front dot between the two rear dots, tops level.
  - **Pistol slide and magazine (imported Glock):** the slide cycles on every shot and locks back on the last round; on a reload the magazine drops out and a fresh one goes up into the grip (see **Imported gun models**).
- **Kick (V):** your leg comes up into view and the camera dips so you can see your boot. Everyone else sees the leg kick too.
- Melee and throw hits land when the swing or throw reaches the front, not on the click.
- Colours and positions are in `Config.Viewmodel`: sleeve and glove colours, where each weapon sits at the hip, arm lengths, and the kick.

## Damage and injuries

Every hit goes through `CombatServer/Damage`:

> base damage × zone multiplier (per damage type) × range falloff × wall penetration → armor → injuries

Where the hit lands on the body part matters:

| Body part | Injury | Effect |
|---|---|---|
| Head (upper) | **Brain** | Instant death, unless a helmet stops it |
| Head (lower) | Face | Bleed 2/s, sway ×1.4 for 20 s |
| Chest, left-centre | **Heart** | Downed immediately, bleeds out in **5 s** |
| Chest, rest | **Lung** | Bleed 3/s, **can't hold breath**, sway ×1.6 |
| Back, centre (chest or pelvis) | **Spine** | Downed immediately |
| Stomach, right side | Liver | Bleed 4/s |
| Stomach, rest | Gut | Bleed 1.5/s |
| Upper arm | Brachial artery (15% chance) | Bleed 4/s |
| Upper leg | **Femoral artery** (20% chance) | Bleed 7/s |
| Arm, centre line | **Broken arm** | Spread ×2.5, sway ×2.5, recoil ×1.5, reload ×1.6, slower melee, weaker throws |
| Thigh, centre line | **Broken femur** | Speed ×0.35, no jumping |
| Shin or foot, centre line | Broken shin | Speed ×0.6, no jumping |

- **Damage types:**
  - **Bullet:** organs; bones break based on where the bullet lands.
  - **Sharp** (knife, glass): organs, 2× artery chance, almost always bleeds, and vests are good against it.
  - **Blunt** (bat, rock, bottle): no organ damage, but a 35% chance to break bones, and a **head hit has a 50% chance to knock you out** (8 s ragdoll, then a concussion). Vests only half-protect.
  - **Explosive:** grenade fragments that can hit organs and break bones.
- **Armor:** a vest or helmet absorbs damage. Whether the round or blade gets through to the organs is a roll against the weapon's `ArmorPenetration`.
- **Bleeds** stack and run out over time. The HUD shows HP lost per second.

## Down, revive, death

- Reaching 0 HP **downs** you instead of killing you. You fall into a ragdoll, drop your weapon and bleed out in 10 s.
- Another player holding **F for 3 s** revives you with 30 HP, and the bleeding is stopped. Broken bones remain.
- A brain hit, overkill damage (80 or more past 0 HP), or any hit of 5 or more on a downed body kills outright.
- On death, the body ragdolls.

## Weapons

**Guns:** detailed part-built models (`GunModels`), plus bullet drop, drag, per-gun penetration and cylinder tracers. The models are:
- **M4A1:** rails, a front sight post, and a magazine that curves forward toward the barrel like the real one. Sights, muzzle device and grip come from the LOADOUT (iron sights + flash hider if you fit nothing).
- **Glock 17:** the real mesh model from the imported gun kit (threaded barrel), with white three-dot sights. See **Imported gun models** below.
- **M24:** scope with turrets, bolt handle, olive stock.

Each model has a `Muzzle` attachment at the barrel tip. Also new:

- **Muzzle flash:** built in layers, like a real flash: a white-hot core, a forward plume and tongue, 3–4 random side petals from the flash hider, an orange glow, a short bright light, and a puff of smoke that drifts and fades. It's randomized every shot and lasts about two frames. Its size is set per gun with `FlashSize`.
- **Sway while aiming:** set per gun with `Sway` in degrees (sniper 0.55°, M4 0.12°). It's multiplied by stance (crouch ×0.5, prone ×0), injuries, moving ×2 and breath.

**Melee:**

| | Type | Damage | Reach | Cooldown |
|---|---|---|---|---|
| Baseball Bat | Blunt | 32 | 6.5 | 0.85 s |
| Combat Knife | Sharp | 28 | 4.5 | 0.45 s |

**Throwables:**

| | Behaviour |
|---|---|
| Rock (×3) | Bounces. Blunt damage scaled by how fast it's moving when it hits |
| Glass Bottle (×2) | Shatters on first contact. A direct hit does blunt 8 plus sharp 14 (cuts that bleed) |
| M67 Grenade (×2) | 3.5 s fuse. 5 fragments spread over the body parts the blast can **see**, so cover blocks them. Certain death within 4 studs, falloff out to 24, knocks people down within 10 |
| Molotov (×2) | Shatters on first contact into a pool of fire (radius 9, lasts 14 s, 10 HP/s, and you stay on fire for 3 s after leaving) |

**How the molotov is kept honest:**

- The projectile raycasts every frame, so it can't pass through thin walls.
- The fire's centre is pulled back off the surface it hit.
- Each patch of fire is placed only if there's a clear line from the centre to that spot and to the floor below it. A wall therefore always blocks the fire.
- Wood, planks and fabric the flames can reach catch fire. They burn for 25 s, can spread to touching wood, hurt anyone next to them, and end up charred.
- To make any part flammable, give it the attribute `Flammable = true`.

## Imported gun models (model pack)

The place holds a model pack, **"the comprehensive gun kit"**, in **`ReplicatedStorage.GunAssets`** (moved out of Workspace, so it isn't in the map; it has no scripts). It lives in the place file, not in this folder: Rojo doesn't manage it (`ReplicatedStorage` ignores unknown children), so **save the place** after changing it. Inside: `WEAPONS` (assault rifles, battle rifles, DMRs, bullpups, SMGs, shotguns, sidearms, sniper rifles) and `ATTACHMENTS` (optics, grips/lights/rails, suppressors).

- **Which guns use it:** `GunModels.IMPORTS` maps a tool to a kit model (`Path`), how it's scaled to our hands (`Scale`), where our grip point is in the kit model (`Origin`), and which meshes it keeps (`Parts`, by mesh id, since the kit's parts are all called "Part"). Parts flagged in `Moving` are animated. The recipe then gives the aim point, muzzle and hand points measured on the model. If the pack is missing, or `Config.Models.UseImported = false`, the old part-built model is used.
- **Glock 17** (kit `WEAPONS/SIDEARMS/GLOCK 17`): slide, frame, trigger, threaded barrel and magazine; the kit's weapon light is left off. Scale 0.752 (slide 0.72 studs, as before). The kit's black sights get our white three dots (they ride on the slide). Aim point at the sight tops (0.39), muzzle at the end of the threaded barrel, so the suppressor screws onto the threads.
- **Animations (first person, `Viewmodel`):** the **slide** snaps back 0.2 studs and returns on every shot; after the **last round it stays locked back** (barrel showing) until the reload, and snaps forward when the reload finishes (slide release). On a reload the **magazine drops out** of the grip along the grip angle and disappears, the support hand fetches a new one, and it rides up in the hand into the well. Third person shows the same model (players and enemies), without the moving parts.
- **Adding another gun:** pick the kit model, find its part meshes and measure the sights (that's how the Glock was done: a preview copy against a grid in a test), add an `IMPORTS` entry and branch its recipe like `glock()`.

## Shotgun (Remington 870-style pump)

- Detailed model built from rounded parts: a round grooved walnut pump, a round-topped blued receiver with ejection and loading ports, a curved trigger guard, a pistol-grip stock that tapers down to a rubber recoil pad (with a white spacer), a domed magazine cap and a brass bead. **Aiming lines the bead up with the top of the receiver.**
- **Pump action:** after every shot your support hand racks the pump (you see it slide back and forward). Loading from empty racks a shell into the chamber at the end.
- **Shell-by-shell loading:** R starts loading. The gun rolls over and your hand brings each shell (coloured by type) up to the loading port. It keeps going until the tube is full, you run out of that shell type, or you fire.
- **Tube order is realistic (last in, first out).** The shell in the chamber fires first, then the last one you pushed in. The HUD shows **NEXT** (what fires next) and **LOAD** (what R will put in) as `Remington 870   NEXT: BUCK   LOAD: SLUG [B]`. The ammo counter shows shells in the gun / spare shells of the LOAD type.
- 4 in the tube + 1 in the chamber. Spare: 24 buck, 10 slug, 10 beanbag.

| Shell | What it does |
|---|---|
| **Buckshot** (red) | 9 pellets × 13 damage in a 2.4° cone. Each pellet is its own validated bullet with its own hit roll (organs, arteries, bones). Brutal up close, falls off fast after 25 studs. A vest stops almost all of it (about 4 damage per pellet gets through as blunt force). |
| **Slug** (green) | One 80-damage projectile, good out to ~100 studs, 0.3 armor penetration and some wall penetration. |
| **Beanbag** (orange) | Less-lethal. Slow (you can see it drop), 22 damage, **never penetrates**, **no bleeding**. Torso hits bruise (BRUISED) and have a 50% chance (25% through a vest) to put the target on the ground for 3 s, WINDED (no holding breath for 12 s). A head hit is dangerous: 2.5× damage and a 60% knockout with concussion. Limbs can rarely break. |

Tested in Studio: buckshot killed an unarmored dummy at 12 studs (several pellets, heart hit), a slug went through a vest (41 damage, lung), beanbags knocked dummies down / bruised them with no bleeding, a beanbag to the head knocked one out, and the tube order came out exactly as above.

## Taser (X26-style)

- Two probes on wires, 15-stud range. The bottom probe angles 8° down, so the spread grows with distance (like the real thing). The wires are visible (copper Beams from the gun to each probe) for the 5 s cycle, and snap if you back off too far.
- **Both probes have to land on the same person** to close the circuit. Then they lock up: ragdoll for 5 s (reuses the knockout), twitching, sparks and a crackle at the probes, **no damage**. The target drops whatever they hold.
- **Armor (decided for realism):** the barbs are only ~9 mm long and can't reach skin through soft body armor. A probe that lands on a vest- or helmet-covered zone (with armor left) sticks in the armor and doesn't count. Against an armored target, aim for the arms, hips or legs. The hit log tells you: `TASED`, `PROBE STOPPED BY ARMOR` or `ONE PROBE - NO CIRCUIT`.
- One cartridge, then R to put in a new one (3 spare). The battery needs the full 5 s cycle between shots.

## Bandages and loot

`CombatServer/Supplies` (core), settings in `Config.Bandage` and `Config.Loot`; the loot tables (Medical / Kitchen / Armory / General) are the Test Range's, in its GameConfig.

- **Bandages:** you start every life with **3** (up to 8 in the pouch). **K** puts one on: 3 s with both hands on the wound, so your weapon is put away. Drawing a weapon, going down or being knocked out stops it, and the bandage isn't used.
  - When it finishes, **all your bleeding stops**.
  - If you're losing **12 HP/s or more** (`MaxBleedRate`: a femoral artery plus anything, or several big wounds), a bandage won't hold. It isn't used, and the HUD says TOO FAST TO BANDAGE.
  - Broken bones and other injuries stay.
  - The wound readout (bottom left) shows **BANDAGES n**, **[K] BANDAGE** while you bleed, and a countdown while you work.
- **Loot:** 30 spots on furniture in the compound's and Old Town's buildings (parts tagged `LootSpot` with attribute `Table`, placed by MapBuilder). Each rolls an item from its kind of place, and 20 % are empty:
  - **Medical** (clinic, apartment bed, HQ bunk): mostly bandages.
  - **Kitchen** (cafe, apartments, barracks table, HQ kitchen, market): bottles, bandages, rocks, the odd molotov.
  - **Armory** (command-post armory, guard booth, storage, HQ guard room and office safe): 5.56, 9mm, buckshot, 7.62, the odd grenade.
  - **General** (everywhere else): a bit of everything.
- **Taking it:** point at it within 8 studs and click (a small label shows up close, never through walls).
  - **Ammo** (an olive can, or a red box of shells) goes into the reserve of the matching gun you carry. If you don't carry that gun, you're told so and it stays.
  - **Bandages** go in your pouch (not past 8).
  - **Throwables** add one to the one you carry, or give you one in a new slot. Found items are never stripped by the loadout.
- Everything is rolled again when you respawn (with the garrison and the briefcase).

## Mission: the briefcase

The core's **Extraction** objective (`CombatServer/Extraction`, on with `Game.Features.Extraction`), settings in `Config.Objective`. The map marks the desk with tag `ObjectiveSpot` and the lot with `ExfilZone`; the on-screen texts are the Test Range's (GameConfig `Objective.Text`). With a controller, **Y** takes it.

- **Objective:** take the **briefcase** from the desk in the HQ office (Old Town, the east end of the main street, north side) and get it to the **EXFIL** lot outside Old Town's west wall (green flare by a van). A box at the top left says what to do next (hidden while the menu is open).
- **Taking it:** point at it within 8 studs and **click** (no key, like dropped guns; a small "click to take the briefcase" label shows up close, never through walls). It then hangs at your **left hip** and everyone sees it on you.
- **Losing it:** if you're downed, knocked out, tased or killed while carrying it, it drops where you fell. Anyone can pick it up again.
- **Extracting:** stand in the exfil zone with it for **3 s** (`ExtractTime`; the box counts down). Then: **MISSION COMPLETE** with your time, enemies killed and **QUIET** (no enemy ever went into combat) or **LOUD**.
- **Replaying:** your respawn resets it, along with the whole garrison and every door.
- **Ways to do it:**
  - **Quiet:** round the west side of the compound (mind the perimeter walker) or through the breach hole, along the back alley, across the street when the patrol is away from the checkpoint's view, along the north alley (one patrol, takedown-able), in through the HQ's kitchen door, past the guard in the corridor and the Courier in the office.
  - **Loud:** straight up the main street. The checkpoint, the HQ door guard and the street patrol cover it, and everyone else in town hears the shooting. Then fight back west along the street or the north alley.

## Enemy AI

Hostile NPCs (`CombatServer/EnemyAI`, spawned by the core's `CombatServer/Encounters` from the `GuardSpawn` markers MapBuilder places). The test dummies are untouched. Everything is tuned in **`Config.AI`**, including `Difficulty` (0.6 easy, 1 normal, 1.5 hard) and `Enabled`.

- **The garrison** (in the training compound): Gate Guard (M4, vest), Perimeter (Glock, walks the outside of the south and west walls), Yard (M4), Post (M4, vest + helmet, in the sandbags), Rear (Glock, back alley), Bunk North (Glock), Bunk South (M4), Commander (M4, vest + helmet, Glock sidearm), Comms (M4), Stores (M4, walks the warehouse aisles) and Loader (M4, sidearm). Static guards keep watch in a set direction (their marker's `Watch` point, from `DEFS` in MapBuilder).
- **Old Town garrison** (its own squad; a fight in the compound only reaches them if they hear it): Town Gate (M4, vest, at the west gate), Checkpoint (M4, vest + helmet, in the street sandbags), Street (M4, walks the main street), Back Alley (Glock, back alley and the west alley), Garage (Glock), Market (M4, between the stalls), North Alley (Glock, walks the north alley end to end), HQ Door (M4, vest, outside the HQ), HQ Guard (M4, lobby, kitchen, guard room) and the **Courier** (Glock, vest, in the office with the briefcase). They never leave the town walls (the `Town` EnemyArea).
- **They defend, they don't chase you across the map:** the nine inside men never leave the compound walls (when chasing, searching, flanking or taking cover, they stop at the wall), and the two outside men keep to a ring around it (the `Inside` / `Outside` EnemyAreas). Post holders also stay close to their post: Gate Guard 14 studs, Post 10, Bunk North 12, Commander 8, Loader 12 (`DefendRadius`).
- **No respawns until you die:** dead or surrendered enemies stay down. When you die and respawn, the whole garrison comes back at once (`Config.AI.RespawnOnlyOnPlayerDeath`; turn it off to bring each one back after `RespawnTime`, 60 s).
- **Doors:** enemies open closed, unlocked doors as they walk through (no alarm: it's one of their own). Their paths go through those doors but not through locked ones.
- **Reset on your respawn:** when you respawn, the whole garrison is put back at their posts, fresh and calm, including any that were dead, and every tagged door is reset. This is the core's world reset (`Config.Game.ResetPolicy`, Hooks `WorldReset`): the Test Range uses `TeamWipe`, which solo means every respawn; in co-op only a new run (nobody else alive) resets.
- **Enemies never jump** (no jump power, jumping disabled, paths planned without jumps).
- **Perception:** a view cone (70° either side, 110° once alerted) out to 180 studs, with line-of-sight raycasts. They **see through glass** (windows aren't one-way), but walls, roofs and cover block them. It takes a moment to be sure it's you (see **Stealth**). They hear gunshots (scaled by loudness; the taser, beanbag and suppressors are quieter) and footsteps within 22 studs unless you crouch. A bullet cracking past suppresses them, but only along the bullet's real flight up to the first wall; a loud near miss tells them where you are, a suppressed one only that they're being shot at. Squadmates share what they've seen by radio.
- **States:** Patrol → Suspicious (turn, then go and look) → Combat → Search (they go to where they last saw you and look around for 18 s) → back to Patrol. Plus Flee and Surrender.
- **Combat:** reaction time, aim that starts loose and settles over ~1.6 s, burst fire with recoil climb, worse aim when you're moving, when they're moving, suppressed or injured. They reload (topping up in cover). They find cover that hides a crouched head from you: low cover (stand up to shoot, crouch to hide) or corners (step out, step back), preferring concrete over wood. The Leader and Riflemen lay **suppressive fire** on where you went to ground. **Flankers** work round the side every 7–12 s. Below 45% health they fall back to deeper cover.
- **Their guns are real:** every NPC round is a server-simulated bullet through `Ballistics` (drop, drag, wall penetration, glass, door locks) into `Damage.Apply`. So armor, organs, bleeding, limp limbs, knockouts, beanbags and the taser all work on them, and on you when they shoot you.
- **Injured enemies** move slower and grab their single worst wound.
- **Wounded enemies can't shoot straight** (`Config.AI.Injured`; their spread is multiplied, all stacking, capped at ×12, about 15°). Healthy and settled is about 1.25°.
  - **One arm limp:** shooting one-handed, ×4. Rifles only fire single shots, in bursts of 1–2, more slowly, with 3× the muzzle climb.
  - **Each limp or broken leg:** ×1.5.
  - **Health lost:** up to ×3.5 (×2.25 at half health).
  - **Pain:** up to ×3.5 right after any hit, fading over 4 s.
  - **Bleeding:** ×(1 + rate/6).
  - **Both arms limp:** they can't fire at all, and drop the gun.
  - On top of this, the player's injury effects apply to them too (a broken arm ×2.5, a fresh arm wound ×1.8).
- **Every hit makes them stumble** (all NPCs, test dummies included; `CombatServer/NpcMotion`): they're carried a step or two back along the shot (about 1–3.5 studs over a quarter second, more for harder hits, stopping short of walls) and flinch hard. Enemies also can't move on or shoot for 0.3–0.9 s, and their aim has to settle again. Standing dummies walk back to their spot afterwards.
- **Walking animations** (all NPCs, `NpcMotion`): Roblox's R15 idle, walk and run animations, played from the server and sped to match how fast they move. Crouch-walking and crawling stay procedural.
- **Disarming:** a bullet that hits the gun in an enemy's hands knocks it out of them (`WEAPON SHOT OUT OF HANDS`). Hand hits make them drop it 70% of the time (forearm 35%, upper arm 20%, a limp right arm always). Going down, being knocked out or tased also drops it.
- **Dropped guns are clicked, not walked over:** a gun on the ground shows "click to pick up". Point at it within 10 studs and click; it goes straight into your hands (the click doesn't fire, swing or throw what you're holding). Walking over it does nothing. A dropped gun keeps only its loaded magazine.
- **Enemy ammo is picked up automatically:** a dead enemy drops a pouch with its spare magazines (and its holstered pistol's mags). Walk over it and the rounds go into the reserve of the matching gun you carry ("+68 Glock 17 AMMO"). If you don't carry that gun, the pouch stays until you do.
- **Disarmed enemies:** if they have a sidearm they draw it (1.2 s). Otherwise they surrender (50%: down on their knees, hands up, not hostile any more) or flee to cover. One that was knocked down and wakes up runs back to grab its own gun if it's close and you aren't looking. Badly hurt (below 30%) and disarmed or bleeding heavily, they may also surrender.

**Verified in Studio (with the earlier 5-man compound):** the compound builds and all five patrol; walking into view got me spotted, engaged by several of them (radio), shot through the full damage model (lung, limp arm, bleeding) and killed in a few seconds; once I was down they switched to Search, then went back to Patrol. A liver shot made the sentry bleed out and drop its pistol as a prop, which I picked up and could equip. A knockout dropped the Gunner's rifle, and he picked it back up after waking. A gun shot out of the Rifleman's hands made him surrender in one run and flee in another; the Leader drew his Glock. **Not verified by hand:** shooting a gun out of an enemy's hands with a real bullet (the server path was tested; landing the shot by remote control under fire wasn't practical), tasing/beanbagging an enemy in live play, and the surrender pose visually.

## Near misses (whizbangs)

A bullet that passes close to you without hitting you is heard where it went past: a **whiz** out to 6 studs from your head, or a sharp supersonic **crack** within 2.5 studs from a rifle round (faster than about 1100 studs/s: M4, sniper, slugs; the Glock whizzes). The view twitches slightly. Works for enemy rounds (checked along every simulated stretch of their flight) and for other players' shots (along the shot up to the first wall). Server: `CombatServer/Whiz`, `Remotes.Whiz`; client: CombatClient; sounds `Whiz` and `BulletCrack` in `Config.Sounds`.

## Stealth

Everything is tuned in **`Config.Stealth`**. Server side lives in `CombatServer/StealthHandler` (suppressors, takedowns, dragging) and `EnemyAI` (perception, bodies, noise); the player's readout is `GunSystem/StealthHud`.

- **Suppressors (N):** M4, Glock and Sniper. Screwing one on takes 1.6 s (the off hand goes to the muzzle). The can is a real part on the gun, in first person and third person, and the muzzle moves to its end. Ballistics change: muzzle velocity +2–3 % (M4/Glock +3 %, Sniper +2 %), recoil kick ×0.75–0.85, sway ×1.1–1.25 (weight out front), muzzle flash nearly gone, and a quieter, higher-pitched report. **How far enemies hear it:** suppressed Glock about **10 studs (~10 ft)**, so close-quarters stealth works; suppressed M4 about 44 studs, Sniper about 52 (unsuppressed: 350). Set by `Loudness` in `Config.Stealth.Suppressors`. The HUD shows "(SUPPRESSED)" or "[N] suppressor".
- **Takedowns from behind (Z):** get within 4.5 studs and inside a 70° cone behind an enemy or dummy that isn't down. You're both locked in place. **Chokehold** (no knife out; your gun is put away): 2.6 s with your arm round their throat while they claw at it, then unconscious for 90 s. **Knife out:** a hand over the mouth and a stab to the neck, dead in 1.1 s. Both make a small noise (10 studs). If you're downed mid-choke they break free knowing where you are. A prompt appears when you're in position.
- **Bodies:** enemies notice a dead or unconscious squadmate within 70 studs in line of sight and go on alert to search. **J** grabs a body within 7 studs by the collar and drags it behind you at half speed so you can hide it; J again lets go. Both hands are on the body, so your weapon is put away, and drawing one (or going prone) lets go. The body is pulled along without pulling on you and passes through you, so it can't trip or tilt your character. A choked-out enemy who wakes up raises the alarm.
- **Being seen:** each enemy builds up awareness of you before it's sure. Fully exposed, standing still at 60 studs takes about 0.8 s (`Config.AI.SpotTime`); closer is faster, further is slower. Then it scales by stance (crouched: 45 % visibility, 75 % range; prone: 22 % visibility, 50 % range), movement (still ×0.7, walking ×1.15, running ×1.6), where you are in their view cone (the edge counts for 40 %), and how much of you shows: the eye casts a line to seven body parts, so half-hidden behind cover is much slower. They stop and turn towards you once they're 30 % sure (`SuspicionThreshold`). Within 5 studs they notice you whichever way they face. Vision range is 180 studs standing. (These are the round-3 values; a less-aware set was tried in rounds 4–5 and made them seem dumb.)
- **Noise and distraction:** a thrown rock is heard 35 studs away, a bottle 45, breaking glass 55, kicking a door 70, opening one 14, an explosion 400 (each halved through walls). The nearest enemy who hears goes to investigate the spot; the others turn to look.
- **Detection HUD:** a meter over every enemy noticing you fills up with a yellow "?", turns orange while they search and red "!" once they've spotted you. Top centre shows **HIDDEN / SUSPICIOUS / SEARCHING / DETECTED** (hidden while the menu is open).
- **Tags and x-ray:** nothing is drawn through walls. Enemy labels, detection meters and the dummies' readouts all hide behind geometry like the thing they're attached to. The menu's **SETTINGS** has ON/OFF switches for *Enemy labels*, *Detection meters + status* and *Dummy readouts*. Tags are off in the core defaults (`Config.Tags.Allowed = false`: no labels are built and the meters, readout and switches are gone entirely); the Test Range turns them on in its GameConfig.

## Injuries that stop movement

Both legs out (both limp or broken, e.g. a femur or tibia fracture on each side) means the character **can't stand**: they're forced prone and can only crawl at about 1 stud/s, and can't jump. This applies to players and enemies. An enemy with both legs out won't try to move to cover; half the time it surrenders, otherwise it keeps shooting from the ground. An enemy with both arms limp can't draw a sidearm.

**Verified in Studio (stealth round):** chokehold on a dummy (locked for 2.6 s, then unconscious, health untouched); the attacker's hands landed on the victim's throat and the back of the head (checked by measuring the hand positions); knife takedown killed instantly; dragging a choked-out dummy (you slow to 8 walk speed, it came 9.7 studs with you, J let go); the suppressor screwed on in 2 s, the HUD read "M4A1 (SUPPRESSED)", and the can showed on the first-person gun; the lean is clearly visible from behind; after shooting a lock the door prompt says "Open"; a sentry with both legs limp went prone and only crawled (walk speed about 1, "CAN'T STAND - CRAWL ONLY"); crouched 45 studs in front of the sentry, the "?" meter appeared over him and filled in about 2.5 s, and the status went HIDDEN → SUSPICIOUS → DETECTED. **Not verified by hand:** how loud a suppressed shot sounds to an enemy in live play, distracting an enemy with a thrown rock, an enemy finding a body, a choked-out enemy waking up and raising the alarm, the knife-stab arm motion visually, and a legs-out enemy fighting from the ground.

**Verified in Studio (round 4):** dragging with the M4 out: the gun was put away, the body came 12 studs with you, your character stayed upright and running, and drawing the gun again let go and restored full speed. A suppressed Glock fired 16 studs from a guard went unheard; at 9 studs he turned suspicious and stayed suspicious. Turning off *Enemy labels* (Settings) hid the enemy labels. The training compound builds (293 parts, 9 doors), all 11 enemies stand on ground, and an enemy walking the command-post corridor opened the office door himself. Pictures from above and inside the warehouse look right. The settings switches show in the menu, and the HUD readout no longer shows over the menu. Later in the round: with the whole garrison alerted to me standing at spawn, after 20 s all nine inside men were still inside the walls (the Post within 10 studs of his sandbags), and only the two outside men were outside, near the gate. An enemy killed by a test script was still dead 70 s later (no timed respawn). **Not verified by hand:** clearing the compound in live play (sneaking past the perimeter guard, the breach hole, room-to-room fights), how the new spotting times feel in practice, and the drag pose visually.

**Verified in Studio (round 6):** the crouch/prone bug reproduced: after crouch → prone → stand, my body stayed lying flat under a standing root (head 2 studs *below* the root), so the first-person gun disappeared and the real gun hung at the hip. Cause: the server's record of each joint's rest pose sat in a weak-keyed table; Roblox can drop such entries, and the server then re-recorded the prone pose as the "rest" pose. The rest pose is now stored on the joint itself (attribute `OriginalC0`) and always read from there (same fix for the melee grip). After the fix, three crouch → prone → stand cycles with the M4 out each ended upright (head 1.6 studs above the root) with the first-person gun in view. An enemy hit in the chest was stunned for about 0.4 s and carried 2.1 studs back along the shot. A rifle round passing beside my head played the crack on my client. An enemy on patrol was walking with the walk animation at matching speed (seen from the side, stride visible) and idle when standing. **Not verified by hand:** how the whiz and crack sound in a real firefight, and the stumble in live play.

**Verified in Studio (round 7):** the LOADOUT page shows the primary choices, each slot's options with a description, and the combined stat line. A loadout of M4 (holographic, suppressor, vertical grip) + suppressed Glock + bat + molotov + bottle was accepted by the server. After deploying, the hotbar was exactly M4, Glock, Bat, Molotov, Bottle; the M4 had the holo, grip and a screwed-on suppressor on its model, and the HUD read SUPPRESSED. With no loadout set, you get M4 (iron sights, flash hider), Glock, knife, grenade and rock. A test dummy hit in the arm stumbled 1.2 studs and walked back to its spot (one hit in the chest went to the heart and downed it, as it should). The walking dummy plays the walk animation. Saving between play sessions did not work in this Studio (API access is off), so the loadout lasted for the session. **Not verified by hand:** the view down the iron sights and the holographic sight while aiming (I checked that each sight's parts line up with the aim point by its numbers, not by looking), the hand on each grip in first person, and the compensator's flash and noise in play.

**Verified in Studio (round 8):** looked down each M4 sight in a test (camera at the aim point, gun built by the real model code): the iron sights show a smooth round ring with the front post centred between its ears; the red dot is a round tube with a sharp dot on target; the holographic shows the arched window with a crisp ring, dot and ticks, and the body stays out of the view. The Glock shows its three-dot picture. Dev mode: sending a dev-mode loadout while deployed gave all 11 tools in the backpack, with the M4 fitted with red dot, compensator and angled grip. Then, with the M4 **in my hands**, I switched it to holographic, suppressor and vertical grip: the gun model was rebuilt with the new parts (old ones gone), it read Suppressed, and the first-person view showed the holo hood and "M4A1 (SUPPRESSED)". The LOADOUT page showed DEV MODE ON with the M4's current fit highlighted. **Not verified by hand:** clicking the attachment buttons themselves mid-fight (I changed them through the same remote the buttons use), the sights in a full-size game window rather than Studio's narrow test view, and the Glock and M24 suppressor swap while held.

**Fixed in round 10: enemies flung into the sky.** Three causes, all found by logging every enemy's speed and height in a test:
- **Ragdolls fighting themselves.** When an enemy went down, every part of its body got a ragdoll collider, including the armband and the vest/helmet shells. Those overlapped the limbs (so do arms folded across the chest by the gun hold), and the moment the joints went loose the overlapping pieces shoved each other apart. A knocked-out guard spun at 104 rad/s and shot upward. Now only real body parts get colliders, and while ragdolled a body's parts can't collide with each other (collision group `RagdollBody`), only with the world.
- **Climbing.** Roblox lets a Humanoid climb anything ladder-like in front of it (stacked bunk rails, shelving). An enemy that started climbing kept going: one was found at a height of 125 in the "Climbing" state before any shot was fired. Climbing is now switched off for every NPC.
- **Stumbles pushed bodies into things.** A hit stumble used to teleport the body back a little each frame, checked by one ray at waist height, so it could end up inside sandbags or crates and be shot out. It's now a capped physics push (`LinearVelocity`), so anything solid stops it.
- **Safety nets:** every NPC body part's speed and spin are capped every frame (`NpcMotion` fling guard: 55 studs/s, 22 up, 14 rad/s), and an enemy whose spawn point overlaps something solid is moved to the nearest clear spot.

**Verified in Studio (round 10):**
- **Flinging:** with a probe logging every enemy's top speed and rise, I knocked out the vest-and-helmet Post and the unarmoured Yard, killed the Gate Guard, and stumbled three enemies 8 times each in every direction. No body went over 45 studs/s or rose more than 4 studs, except one stumbled 8 times in a row, which peaked at 37 studs/s (ordinary movement). 70 s with all 21 enemies idling or patrolling: nothing at all.
- **Old Town:** it builds without errors and 21 enemies spawn. Overhead and street-level pictures show the street, both rows, the alleys and the checkpoint. Over three 25-second windows every patrolling town enemy kept moving (Street 87/35 studs, North Alley 107/115) and the posted ones held their spots. (A first layout had gaps narrower than the AI's 3.6-stud path agent, so two enemies were routed through the clinic and jammed in its doorway; the street, alleys and doorways were opened up.)
- **Mission:** the briefcase lies on the office desk with its latches; the label shows up close. Taking it hangs it at the left hip and the box switched to "Get the briefcase to the EXFIL van…". In the exfil zone it completed after 3 s: "MISSION COMPLETE · Time 0:16 · 10 killed · QUIET". Killed while carrying it: it dropped to the floor where I died.
- **Not verified by hand:** taking the briefcase with a real mouse click. Clicks sent while Studio is in the background don't reach click targets (the same goes for dropped guns), so the test took it through a Studio-only hook that runs the same code. Also not verified: a full quiet or loud run through the town against live enemies, and how the new layout plays.

**Verified in Studio (round 11):**
- **Wounded enemy aim** (an M4 enemy, measured by a test script): healthy 1.25°, 60 HP 2.5°, just hit 8.75°, plus a limp arm 15° (one-handed; capped), with both arms limp it could not fire.
- **Bandage:**
  - Bleeding 5 HP/s, K: the HUD showed BANDAGING with a countdown, the gun was put away, and 3 s later the bleeding was 0 and bandages went 4 → 3.
  - Bleeding 13 HP/s, K: "BLEEDING TOO FAST (13 HP/s) - A BANDAGE WON'T HOLD", the readout said TOO FAST TO BANDAGE, and bandages stayed 3.
- **Loot:** 30 spots built, 17 items rolled. Taking them (through a Studio-only hook, since background clicks don't reach click targets) worked:
  - 5.56 → M4 reserve 180 (+60).
  - 9mm → Glock 102 (+34).
  - A grenade → 3; a rock → 4; a bottle → a new Bottle slot.
  - A bandage → 4.
  - 7.62 and buckshot stayed on their shelves (no M24 or 870 carried).
- **Cover:** built (79 parts). From the Gate Guard's eyes the jersey barriers, hedges and trees break up the field toward spawn; from above, cover runs along the direct, west and east routes. The script skipped its own ground (the place's floor is there now).
- **Not verified by hand:** a real mouse click on loot, sneaking the approaches against live guards, and how the new aim feels in a firefight.

**Verified in Studio (round 9, imported Glock):** the pack sits in `ReplicatedStorage.GunAssets` and the saved place no longer has it in Workspace. The new Glock builds from the kit meshes (slide, frame, trigger, barrel, magazine; no light), in first person and on the third-person tool, and an enemy's (Rear) Glock showed the full kit model. Looking down the sights from the aim point: the front post sits centred in the rear notch, level with it, with the three white dots, and the aim line touches the top of the post. Firing all 17 rounds: the slide stayed locked back 0.2 studs with the threaded barrel exposed and the HUD read EMPTY. Pressing R: the magazine dropped out and vanished (0.6–0.9 s), reappeared in the support hand below the grip (1.0 s), rode up and seated (1.3 s), the slide snapped forward at the end, and the gun read 17 / 51. **Not verified by hand:** the slide cycling on a single shot (it's 0.1 s, too fast to catch by screenshot; the same code path held it back when empty), the hand on the new grip in a full-size window, and the suppressor on the threaded barrel visually.

## Third-person two-handed hold

Every character holding a gun (players and enemies) holds it with both hands in third person: rifles held close at the chest with elbows bent and the body turned side-on (muzzle down at low-ready while patrolling, pitched up to the target in a fight), pistols pushed out in a two-handed grip. The arm IK uses the rig's real joint points (avatar bodies often have the elbow offset from straight below the shoulder, which earlier threw the hands up by the face). The gun pitches to where the character is aiming (players send their aim pitch to the server about 10 times a second; enemies set it themselves). The right hand is on the grip and the left on the forend. Roblox arms are short for these guns, so the left hand slides back along the gun until it can reach. This is done by the animator on every client (`ProceduralAnimator`), positions are in `Config.Animation.Hold`. Prone keeps the existing prone pose. Checked on enemies in Studio; seeing another *player's* hold needs a 2-player test.

## Project layout

```
default.project.json                 ← Rojo mapping for the Test Range (core + games/testrange)
treadstone.project.json              ← Rojo mapping for Treadstone (core + games/treadstone)
core/                                ← the reusable framework (core/README.md)
  shared/GunSystem/                  → ReplicatedStorage.GunSystem: Config (core defaults), Input,
                                       RadialWheel, ToolClient, client modules, Remotes
  server/CombatServer/               → ServerScriptService.CombatServer (ModuleScript; Combat.Start)
      init.lua, Damage, CharacterState, Ragdoll, GunHandler, MeleeHandler, ThrowableHandler,
      FireService, KickHandler, WorldInteract, Util, TaserHandler, EnemyAI, StealthHandler, Whiz,
      Loadout, NpcMotion, Hooks, WeaponRegistry, WorldState, Encounters, Supplies, Extraction, Interact
  client/CombatClient.client.lua     → StarterPlayerScripts: stances, camera, ragdoll, actions
  character/Health.server.lua        → StarterCharacterScripts: no passive regen
games/testrange/
  GameConfig.lua                     → ReplicatedStorage.GameConfig (this game's overrides)
  server/                            → ServerScriptService.TestRange
      Main.server.lua                  Combat.Start()
      MapBuilder.server.lua            compound, Old Town, cover, exfil; tags doors / loot / guards / objective
      TestHouse.server.lua, DummySpawner.server.lua
games/treadstone/                    ← Treadstone (games/treadstone/README.md)
  GameConfig.lua                     → ReplicatedStorage.GameConfig
  server/                            → ServerScriptService.Treadstone: Main, World, Mission, Boat, Hostage, Map/*
GunSystem.rbxlx                      ← the Test Range place (not in git: it holds the model pack and your map edits)
Treadstone.rbxl                      ← the Treadstone place (not in git; a copy of the above with the test range taken out)
_to_delete/                          ← leftovers and old test scripts (not in git)
```

Tools are no longer folders in StarterPack: `CombatServer/WeaponRegistry` builds them at start from `Config.Tools` for the weapons in `Config.Game.Weapons`.

**Verified in Studio (core split, 2026-11-28):** with a server probe: 21 of 21 enemies spawned from 21 `GuardSpawn` markers, 27 tagged doors, 30 loot spots (25 items rolled), 11 tools built, the default kit in the hotbar; the briefcase taken and extracted ("time 13.2 kills 1 QUIET"), with the new Hooks events firing (`Killed`, `ObjectiveTaken`, `Extracted`, `PlayerSpawned`, `WorldReset`); after dying, the world reset put all 21 enemies back and the briefcase on the desk. No errors or warnings in Output. **Controller round:** keyboard through the new Input module: C crouched, Q leaned, H showed the list (with the new L row), the Glock fired (17 → 16) and R reloaded; L opened the 9-action wheel and C was ignored while it was open; the gamepad pick-up remote took a rock from a loot spot and the briefcase. **Not verified:** a real Xbox controller (no controller here: the gamepad bindings, the wheel's stick selection, LB/RB weapon switching and menu navigation are untested on a pad), the wheel's Revive (holding another player's prompt needs a 2-player test), choosing a wheel entry with the mouse, and any co-op / PvP play.

## Treadstone (2026-11-28)

The first game on the core. Everything about it is in **`games/treadstone/README.md`**: the run (escape the brig, take the boat, sail back, three optional objectives, extract by sailing out), the island (docks, checkpoint, prison camp, airfield, mansion compound, jungle; 37 enemies), and its files.

**New in the core for it** (all off by default, so the Test Range is unchanged; see `core/README.md`):
- `Loadout.KitOnSpawn = false` + `Loadout.GiveKit(player)`: spawn without your kit, get it later (the evidence locker).
- Character attribute **`Captive`**: enemies ignore that player (a prisoner in a cell).
- **Lockpicking** (`World.LockpickTime`): hold the door key at a locked door to pick it quietly; `WorldInteract.Unlock(model)` from code.
- `Objective.ShowHud = false`: a game draws its own objective readout. The exfil zone may move (it's on the boat).
- NPC attribute **`Friendly`**: never a takedown target (an escort).
- Main menu title from `Game.Title` / `Game.Subtitle` (the Test Range sets "TACTICAL TEST RANGE").
- Fixes that help every game: **clicking loot, the objective or anything registered with Interact now works with a weapon in hand** (Roblox ignores ClickDetectors while a tool is held, so the click goes to the server instead and the weapon doesn't fire); enemies (and escorts) swing a door the rest of the way open when it was only knocked ajar by a shot-off lock.

**Verified in Studio (Treadstone):** the island builds with no errors (5,031 parts, 410 jungle trees, 300 bush clusters; 37 of 37 enemies spawned, none in the water; 21 doors, 27 loot spots, the case and the boat's exfil zone found). DEPLOY puts you in the brig with no weapons and 0 bandages, the readout says ESCAPE, the guards ignore you; holding G 5 s picked the cell lock and G swung the door open. A scripted run with a server test (it removes the guards and moves the player by script rather than fighting) went: leaving the cell cleared the captive flag; with the crew down the helm switched on; the locker gave M4, Glock, knife, grenade, rock and 3 bandages; the boat made a U-turn and sailed to the island's shore, where it stopped by itself; a player **standing** on the deck stayed put through all of it (2 studs of drift); the case was taken in the hangar and counted once carried aboard; killing Ortega counted; Webb could not be freed while his door was locked, was freed once the lock was shot off, walked your trail out of his cell, down the corridor and out of the cell block, boarded the boat when it sailed, and stayed aboard; sailing out gave **MISSION COMPLETE (3 of 3) · 1:07 · QUIET**. At the helm with real keys: W drove her ~200 studs out to sea, D swung her 41° on the spot, W then drove her off on the new heading. Fixed along the way: the passengers weren't carried (now the deck carries them), the boat couldn't turn away from a shore, Webb snagged on his cell door and his cot, Webb walked off the moving boat, and Webb could be choked out (now `Friendly`).
**Not verified:** a full run played by hand against live guards (escaping unseen, taking the boat, the firefights), freeing Webb and taking the case with a real mouse click (background clicks don't reach click targets; the test used the same server code), Webb following you over a long distance across the island in real play, docking at the pier and stepping off the bow by hand, the gamepad at the helm, how the island plays (sight lines, cover, guard placement), and performance with 37 enemies on a slower machine. The gun model pack is a copy in the new place, not a shared Roblox Package yet.

## Placeholders (next phase)

- **Crouch and prone** are posed by the server, which bends the R15 joints so the hitboxes really move. `ProceduralAnimator` runs on every client and adds motion on top: easing into a stance, crouch-walk and army-crawl cycles, flinching and buckling when hit, and a hand pressed on a fresh or serious wound (arm IK). Hand-made animations uploaded from Studio can replace these later.
- Bandages stop bleeding; there are no medkits, splints or painkillers yet, so broken bones and lost health stay. Revives also stop all bleeding.
- Controller: aiming with a stick doesn't slow down while aimed in / scoped yet (Roblox's gamepad camera speed isn't scaled by zoom); a few HUD hints still name keyboard keys (e.g. [K] BANDAGE).
- Only the Glock uses the imported model pack so far; the M4, M24 and the 870 are still part-built (the kit has candidates for each).
- Sounds come from Roblox's public audio library and are listed in `Config.Sounds`. To swap one, paste a different `rbxassetid://` ID there. **The new shotgun, pump, shell, taser, crackle, suppressed-shot, suppressor and choke sounds currently reuse existing sounds at different pitches** (placeholders until proper ones are picked).
- NPCs only carry the M4 and Glock (no NPC shotgun yet), and they don't throw grenades.
- The main menu lives in `ReplicatedStorage/GunSystem/MainMenu.lua` and is started by CombatClient. You spawn when you press DEPLOY, and M brings the menu back.
