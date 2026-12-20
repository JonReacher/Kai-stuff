# GunSystem core

[All games](../README.md) · [Studio setup](docs/setup.md) · [Test Range](../games/testrange/) · [Treadstone](../games/treadstone/)

GunSystem is the shared Roblox framework. Each game supplies a `GameConfig` and a tagged level, then calls `Combat.Start()`.

## Player guides

- [Keyboard and mouse](docs/controls.md) and [Xbox controller](docs/controls.md#xbox-controller)
- [Loadouts, attachments, weapon models and sights](docs/weapons.md)
- [Damage, injuries, revives, bandages and loot](docs/health.md)
- [Enemy AI, near misses and stealth](docs/enemies.md)

<details>
<summary>GunSystem Phase 1.2 features in Test Range</summary>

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

</details>

## Where to edit

[Shared modules](shared/GunSystem/) · [Server modules](server/CombatServer/) · [Remote events](shared/GunSystem/Remotes/) · [Rojo mappings](#where-things-go-in-roblox)

| Task | Start here |
| --- | --- |
| Change defaults or override them for one game | [Config](shared/GunSystem/Config.lua), [Test Range](../games/testrange/GameConfig.lua), [Treadstone](../games/treadstone/GameConfig.lua) |
| Change camera, stances or bindings | [CombatClient](client/CombatClient.client.lua), [Input](shared/GunSystem/Input.lua), [gamepad](shared/GunSystem/ControlsGamepad.lua) |
| Edit menus, HUD or first-person models | [MainMenu](shared/GunSystem/MainMenu.lua), [Hud](shared/GunSystem/Hud.lua), [Viewmodel](shared/GunSystem/Viewmodel.lua) |
| Trace a shot or change damage | [Ballistics](shared/GunSystem/Ballistics.lua), [GunHandler](server/CombatServer/GunHandler.lua), [Damage](server/CombatServer/Damage.lua) |
| Set up guards or change their behavior | [Encounters](server/CombatServer/Encounters.lua), [EnemyAI](server/CombatServer/EnemyAI.lua), [map tags](#map-markers-collectionservice-tags) |
| Connect mission events | [CombatServer](server/CombatServer/init.lua), [server API](#the-server-api), [hooks](#hooks-events) |

Tools are no longer folders in StarterPack: `CombatServer/WeaponRegistry` builds them at start from `Config.Tools` for the weapons in `Config.Game.Weapons`.

See the [project layout](#project-layout) for the full tree, [Studio test history](docs/studio-notes.md) for earlier results and [known placeholders](docs/studio-notes.md#placeholders-next-phase) for unfinished work.

## Starting a new game

1. Make `games/<name>/` with:
   - `GameConfig.lua`: a ModuleScript returning only what this game changes (see below).
   - `server/Main.server.lua`:
     ```lua
     local Combat = require(game:GetService("ServerScriptService"):WaitForChild("CombatServer"))
     Combat.Start()
     ```
   - anything else the game needs (its own objectives, scoring, a map build script).
2. Make `<name>.project.json` (copy `default.project.json`) pointing `GameConfig` and the
   `TestRange` entry (rename it) at your folder. `core/` stays mapped as it is. It shows up in the
   VS Code Rojo menu next to `default.project.json` (Treadstone: `treadstone.project.json`).
3. Open a new place, build the level in Studio and **tag** it (below), start Rojo with your
   project file, connect, press Play.

The model pack (`ReplicatedStorage.GunAssets`) lives in the place, not in git. Copy it into new
places (or publish it as a Roblox Package so every place gets updates).

## Where things go in Roblox

| Folder | Becomes |
|---|---|
| `core/shared/GunSystem` | `ReplicatedStorage.GunSystem` (Config, Input, client modules, Remotes) |
| `core/server/CombatServer` | `ServerScriptService.CombatServer` (ModuleScript) |
| `core/client/CombatClient.client.lua` | `StarterPlayer.StarterPlayerScripts.CombatClient` |
| `core/character/Health.server.lua` | `StarterPlayer.StarterCharacterScripts.Health` |
| `games/<name>/GameConfig.lua` | `ReplicatedStorage.GameConfig` |
| `games/<name>/server` | `ServerScriptService.<Name>` |

## Config: core defaults + the game's overrides

`GunSystem/Config` holds every number. When it's first required (server and clients alike) it
merges `ReplicatedStorage.GameConfig` on top: tables with named keys merge key by key; lists
and plain values replace. So a game writes only what differs:

```lua
return {
	Game = {
		Name = "Night Raid",
		Features = { Menu = true, AI = true, Bandages = true, Loot = true, Extraction = true },
		Weapons = { "M4", "Glock", "Knife", "Grenade" }, -- which tools exist, in hotbar order
		ResetPolicy = "TeamWipe", -- "TeamWipe" | "AnyPlayerRespawn" | "Manual"
		RespawnTime = 8,
		Teams = { { Name = "Operators", Color = BrickColor.new("Bright blue") } },
	},
	FriendlyFire = false,
	AI = { Difficulty = 1.2 },
	Loot = { Tables = { General = { PistolAmmo = 3, Bandage = 2 } } },
	Objective = { ExtractTime = 5, Text = { Take = "Find the drive in the server room." } },
	Input = { Actions = { Takedown = { Pad = { Enum.KeyCode.ButtonR3 } } } },
}
```

Core defaults are "real game" safe: **dev mode off, on-screen tags off** (`Loadout.DevModeAllowed`,
`Tags.Allowed`); the Test Range turns both on. Loadout lists are filtered to `Game.Weapons`.
GameConfig must not require GunSystem (Config requires it).

Optional switches a game can use (all off / default in the core):

| Setting | Effect |
|---|---|
| `Game.Title`, `Game.Subtitle` | The main menu's title (default: `Name` in capitals) and the line above it |
| `Loadout.KitOnSpawn = false` | Players spawn without their loadout; hand it over with `Combat.Loadout.GiveKit(player)` (once per life; `Loadout.HasKit(player)`) |
| `Bandage.Start` | Bandages at spawn (the attribute `Bandages` on the player can be set by game code) |
| `World.LockpickTime` | Seconds of holding the door key to pick a locked door (0 = can't be picked) |
| `Objective.ShowHud = false` | The carry objective's readout is hidden: the game draws its own from the Hooks |

## Map markers (CollectionService tags)

Build the level in Studio and tag it (the Tag Editor in the Properties window). Make marker
parts invisible with CanCollide, CanQuery and CanTouch off.

| Tag | On | Attributes / children | Used by |
|---|---|---|---|
| `Door` | Model with a `Panel` part | `HingeCFrame` (CFrame), `Locked` (bool); a part `Lock` with `DoorLock = true` | WorldInteract: G / shoot the lock / kick; reset with the world |
| `LootSpot` | Part | `Table` (a key of `Config.Loot.Tables`, default General) | Supplies |
| `GuardSpawn` | Part (the enemy's start) | `Weapon`, `Role` (Anchor / Rifleman / Flanker), `Vest`, `Helmet`, `Sidearm`, `DefendRadius`, `Squad`, `Area`, `GuardName`; children `Patrol1`, `Patrol2`, … and `Watch` (parts or Attachments) | Encounters |
| `EnemyArea` | Part (a box) | `AreaName` | Encounters: guards with that `Area` never leave the box |
| `ObjectiveSpot` | Part | | Extraction: the item lies on it |
| `ExfilZone` | Part (a box) | | Extraction: stand in it with the item |

Attributes on any part: `Breakable = true` (glass), `Flammable = true` (burns), `PenetrationResistance`
(number; low for foliage: it hides you but bullets pass), `BulletPassThrough = true`.
The `ExfilZone` part may move (Treadstone's is on a boat): it's read every frame.

Attributes on characters, set by game code:

| Attribute | On | Effect |
|---|---|---|
| `Captive` | a player's character | Enemies ignore them (a prisoner in a cell); clear it to make them a target |
| `Friendly` | an NPC (in `workspace.Dummies`) | Never a takedown target (an escort, a hostage) |
| `Patrols` | an NPC | NpcMotion doesn't walk it back to its spot after a stumble |
Enemies go in `workspace.Enemies`, dummies in `workspace.Dummies` (folders the core creates / reads).

## The server API

```lua
local Combat = require(ServerScriptService.CombatServer)
Combat.Start(options?)        -- once; options merge into Config.Game
Combat.Hooks.On(name, fn)     -- events, below
Combat.WorldState.Reset()     -- put the world back now (with ResetPolicy = "Manual")
Combat.Encounters.ResetAll()  -- just the enemies
Combat.Damage.Apply(info)     -- deal damage through the full model
Combat.Interact.Register(part, fn(player), distance)  -- something to take by pointing: gamepad Y, and a mouse click while a tool is held, come here (with empty hands, add your own ClickDetector)
Combat.Loadout.GiveKit(player) -- with Loadout.KitOnSpawn = false
Combat.WorldInteract.Unlock(doorModel)        -- unlock without breaking it
Combat.WorldInteract.NpcOpenDoor(pos, radius) -- an NPC opens the closed (or ajar) unlocked door it's at
```

### Hooks events

| Event | Arguments |
|---|---|
| `Gunshot` | origin, direction, shooter (Model?), loudness |
| `Noise` | position, radius, source (Model?) |
| `Hit` | character, info, result (after Damage.Apply) |
| `WeaponShot` | character, part, direction, attacker (Player?) |
| `Incapacitated` | character (just before a ragdoll) |
| `Downed` / `Revived` | character / character, reviver (Player?) |
| `Killed` | character, killer (Player?): players and NPCs |
| `PlayerSpawned` | player, character (after the loadout) |
| `WorldReset` | (none) |
| `ItemTaken` | player, kind (loot) |
| `AIStateChanged` | character, state, previous |
| `ObjectiveTaken` / `ObjectiveDropped` / `Extracted` | player / position / player, { Time, Kills, Loud } |

## Input (keyboard, mouse, Xbox controller)

Clients never read raw keys: `GunSystem/Input` turns them into named actions from
`Config.Input.Actions` (`Keys` and `Pad` per action), and checks at startup that no key or
button is bound twice. Client code uses `Input.Began(action, fn)`, `Input.Ended`, `Input.IsDown`.
Actions without their own gamepad button are on the **action wheel** (`Config.Input.Wheel`;
gamepad View, keyboard L). Doors and revives are ProximityPrompts; `Config.Input.Prompts` sets
the door's gamepad button. See the [keyboard and Xbox layouts](docs/controls.md).

## Multiplayer (co-op and PvP)

- `Game.ResetPolicy`: `TeamWipe` (default) resets enemies, doors, loot and the objective only
  when a player spawns and nobody else is alive; one player's respawn mid-run doesn't.
- `Game.Teams` creates auto-assigned teams; `FriendlyFire = false` stops teammates hurting
  each other (players with no team aren't protected).
- Every remote is checked on the server (types, distance, cooldowns; shots are validated
  ballistically). Takedowns only target NPCs. The loadout remote is rate-limited and its
  DataStore save waits for a pause.
- Not built yet: a PvP mode, player-vs-player takedowns, and a 2-player test of co-op.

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
