# GunSystem core

The reusable part: Deadline-style guns, damage and injuries, enemy AI, stealth, loot, an
extraction objective, the loadout menu, and keyboard + Xbox controller input. It never knows
which map it's in: a game supplies a **GameConfig** and a **tagged level**, then calls
`Combat.Start()`.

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
the door's gamepad button. The keyboard and Xbox layouts are in the main README.

## Multiplayer (co-op and PvP)

- `Game.ResetPolicy`: `TeamWipe` (default) resets enemies, doors, loot and the objective only
  when a player spawns and nobody else is alive; one player's respawn mid-run doesn't.
- `Game.Teams` creates auto-assigned teams; `FriendlyFire = false` stops teammates hurting
  each other (players with no team aren't protected).
- Every remote is checked on the server (types, distance, cooldowns; shots are validated
  ballistically). Takedowns only target NPCs. The loadout remote is rate-limited and its
  DataStore save waits for a pause.
- Not built yet: a PvP mode, player-vs-player takedowns, and a 2-player test of co-op.
