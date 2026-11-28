--[[
	Treadstone / GameConfig  ->  ReplicatedStorage.GameConfig
	This game's overrides on top of the core defaults (core/shared/GunSystem/Config.lua).
	Same shape as Config: named-key tables merge, lists and values replace.
	Nothing here may require GunSystem (Config requires this module).
]]

return {
	Game = {
		Name = "Treadstone",
		Title = "TREADSTONE",
		Subtitle = "SOLO  -  ONE ISLAND  -  NO WAY BACK BUT THE BOAT",
		Features = {
			Menu = true,
			AI = true,
			Bandages = true,
			Loot = true,
			Extraction = true, -- the stolen CIA case (carried onto the boat)
		},
		Weapons = { "M4", "Glock", "Sniper", "Shotgun", "Taser", "Knife", "Bat", "Grenade", "Rock", "Bottle", "Molotov" },
		-- solo: dying starts the run again (boat, garrison, doors, loot, the case, the prisoner)
		ResetPolicy = "TeamWipe",
		RespawnTime = 6,
	},

	-- you start as a prisoner: no kit until you open the evidence locker on the boat, no bandages
	Loadout = {
		KitOnSpawn = false,
	},
	Bandage = {
		Start = 0,
	},

	-- locked doors can be picked quietly: hold the door key (G / d-pad up) this long
	World = {
		LockpickTime = 5,
	},

	-- the stolen CIA case is the core's carry objective; its exfil zone is the boat's deck.
	-- The mission draws its own readout (Mission.server.lua).
	Objective = {
		ShowHud = false,
		ExtractTime = 3,
		Text = {
			Prompt = "click to take the CIA case",
		},
	},

	Loot = {
		Tables = {
			Medical = { Bandage = 6, PistolAmmo = 1 },
			Kitchen = { Bottle = 4, Bandage = 2, Molotov = 1, Rock = 1 },
			Armory = { RifleAmmo = 4, PistolAmmo = 3, Buckshot = 2, SniperAmmo = 1, Grenade = 1 },
			General = { PistolAmmo = 3, RifleAmmo = 2, Bandage = 2, Bottle = 2, Rock = 1, Buckshot = 1 },
		},
	},
}
