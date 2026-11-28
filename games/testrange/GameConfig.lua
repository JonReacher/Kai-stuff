--[[
	TestRange / GameConfig  ->  ReplicatedStorage.GameConfig
	This game's overrides on top of the core defaults (core/shared/GunSystem/Config.lua).
	Same shape as Config: named-key tables merge, lists and values replace.
	Nothing here may require GunSystem (Config requires this module).
]]

return {
	Game = {
		Name = "Test Range",
		Title = "TACTICAL TEST RANGE",
		Features = {
			Menu = true,
			AI = true,
			Bandages = true,
			Loot = true,
			Extraction = true, -- the briefcase mission in Old Town
		},
		-- every weapon the core has, in hotbar order
		Weapons = { "M4", "Glock", "Sniper", "Shotgun", "Taser", "Knife", "Bat", "Grenade", "Rock", "Bottle", "Molotov" },
		-- solo: every respawn resets the garrison, doors, loot and the mission (as before).
		-- co-op: only a new run (everyone was dead) does.
		ResetPolicy = "TeamWipe",
		RespawnTime = 6,
	},

	-- the test range is for testing: dev mode and on-screen tags are allowed here
	Loadout = {
		DevModeAllowed = true,
	},
	Tags = {
		Allowed = true,
	},

	-- the briefcase mission (core Extraction): the readout texts for this map
	Objective = {
		Text = {
			Prompt = "click to take the briefcase",
			Take = "Take the briefcase from the HQ office in Old Town (north of the compound, east end of the main street).",
			Carrying = "Get the briefcase to the EXFIL van: the lot outside Old Town's west wall (green flare).",
			TeammateCarrying = "%s has the briefcase. Get them to the EXFIL lot west of Old Town.",
			Dropped = "The briefcase was dropped. Pick it up and get it to the EXFIL lot west of Old Town.",
		},
	},

	-- what the LootSpot markers in the compound and Old Town roll (relative chances)
	Loot = {
		Tables = {
			Medical = { Bandage = 6, PistolAmmo = 1 },
			Kitchen = { Bottle = 4, Bandage = 2, Molotov = 1, Rock = 1 },
			Armory = { RifleAmmo = 4, PistolAmmo = 3, Buckshot = 2, SniperAmmo = 1, Grenade = 1 },
			General = { PistolAmmo = 3, RifleAmmo = 2, Bandage = 2, Bottle = 2, Rock = 1, Buckshot = 1 },
		},
	},
}
