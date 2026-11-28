--[[
	CombatServer / Hooks: the core's public event API
	Weapon handlers and core systems announce what happened; game code (objectives, scoring,
	round rules) listens with Hooks.On instead of editing the core. Handlers run in a pcall.

	  Hooks.On(name, fn)      listen
	  Hooks.Fire(name, ...)   announce (core and game code alike)

	Combat
	  "Gunshot"        (origin: Vector3, direction: Vector3, shooter: Model?, loudness: number)
	  "Noise"          (position: Vector3, radius: number, source: Model?)
	  "Hit"            (character: Model, info, result)        after Damage.Apply
	  "WeaponShot"     (character: Model, part: BasePart, direction: Vector3, attacker: Player?)
	  "Incapacitated"  (character: Model)                      just before a ragdoll (down / knockout)
	  "Downed"         (character: Model)
	  "Revived"        (character: Model, reviver: Player?)
	  "Killed"         (character: Model, killer: Player?)     players and NPCs
	Players and world
	  "PlayerSpawned"  (player: Player, character: Model)      after the loadout is handed out
	  "WorldReset"     ()                                      per Config.Game.ResetPolicy (WorldState)
	  "ItemTaken"      (player: Player, kind: string)          loot picked up (Supplies)
	AI
	  "AIStateChanged" (character: Model, state: string, previous: string?)  Patrol / Suspicious / Combat / ...
	Extraction
	  "ObjectiveTaken"   (player: Player)
	  "ObjectiveDropped" (position: Vector3)
	  "Extracted"        (player: Player, stats: { Time: number, Kills: number, Loud: boolean })
]]

local Hooks = {}
local handlers: { [string]: { (...any) -> () } } = {}

function Hooks.On(name: string, fn: (...any) -> ())
	handlers[name] = handlers[name] or {}
	table.insert(handlers[name], fn)
end

function Hooks.Fire(name: string, ...: any)
	local list = handlers[name]
	if not list then
		return
	end
	for _, fn in list do
		local ok, err = pcall(fn, ...)
		if not ok then
			warn("[Hooks] " .. name .. ": " .. tostring(err))
		end
	end
end

return Hooks
