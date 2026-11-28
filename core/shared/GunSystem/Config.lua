--[[
	GunSystem / Config  (CORE DEFAULTS)
	All tuning lives here. Every game overrides what it needs in its own
	ReplicatedStorage.GameConfig module (a table with the same shape), which is merged on top
	of these defaults when Config is first required, on the server and on every client alike.
	Merge rule: tables with named keys merge key by key; lists (arrays) and plain values replace.

	Tools are built at runtime from Config.Tools (CombatServer/WeaponRegistry); each name must
	also have a key in Config.Weapons (guns), Config.Melee or Config.Throwables.
]]

local Config = {}

---------------------------------------------------------------------
-- General
---------------------------------------------------------------------
-- what this game is and which core systems it uses (set per game in GameConfig.Game)
Config.Game = {
	Name = "Untitled",
	-- the main menu's title and the line above it (default: Name in capitals, "PRE-ALPHA BUILD")
	Title = nil,
	Subtitle = nil,
	Features = {
		Menu = true, -- main menu + DEPLOY; off: players spawn straight away
		AI = true, -- enemies from GuardSpawn markers (CombatServer/Encounters)
		Bandages = true, -- K bandage
		Loot = true, -- items on LootSpot markers
		Extraction = false, -- carry the ObjectiveItem to an ExfilZone (CombatServer/Extraction)
	},
	-- which tools exist in this game (and their order). Loadout lists are filtered to these.
	Weapons = { "M4", "Glock", "Sniper", "Shotgun", "Taser", "Knife", "Bat", "Grenade", "Rock", "Bottle", "Molotov" },
	-- when the world (enemies, doors, loot, objective) is put back:
	--   "TeamWipe"         a player spawns and nobody else is alive: a new run (solo: every respawn)
	--   "AnyPlayerRespawn" any player spawning resets everything
	--   "Manual"           only when game code calls WorldState.Reset()
	ResetPolicy = "TeamWipe",
	RespawnTime = 6, -- seconds after death before you respawn
	-- optional teams, e.g. { { Name = "Operators", Color = BrickColor.new("Bright blue") } }.
	-- Players are auto-assigned; Config.FriendlyFire decides if teammates can hurt each other.
	Teams = nil,
}

---------------------------------------------------------------------
-- INPUT: every action's keyboard / mouse binding (Keys) and gamepad binding (Pad).
-- One key or button never does two things (checked at startup). Stances and lean are tap
-- toggles. Rare actions live on the action WHEEL (L / gamepad View button). Doors (G) and
-- revive (F) are ProximityPrompts: Prompts sets their gamepad buttons.
-- Games remap by overriding Input.Actions.<Name>.Keys / .Pad in GameConfig.
---------------------------------------------------------------------
local K, U = Enum.KeyCode, Enum.UserInputType
Config.Input = {
	Actions = {
		Fire = { Keys = { U.MouseButton1 }, Pad = { K.ButtonR2 } },
		Aim = { Keys = { U.MouseButton2 }, Pad = { K.ButtonL2 } },
		Breath = { Keys = { K.LeftShift }, Pad = { K.ButtonL3 } }, -- hold, while aiming
		Reload = { Keys = { K.R }, Pad = { K.ButtonX } },
		ShellType = { Keys = { K.B }, Pad = {} },
		Zero = { Keys = { K.T }, Pad = {} },
		Suppressor = { Keys = { K.N }, Pad = {} },
		Takedown = { Keys = { K.Z }, Pad = { K.ButtonR3 } },
		Drag = { Keys = { K.J }, Pad = {} },
		Bandage = { Keys = { K.K }, Pad = {} },
		Crouch = { Keys = { K.C }, Pad = { K.ButtonB } },
		Prone = { Keys = { K.X }, Pad = { K.DPadDown } },
		Stand = { Keys = { K.Space }, Pad = { K.ButtonA } }, -- also Roblox's jump
		LeanLeft = { Keys = { K.Q }, Pad = { K.DPadLeft } },
		LeanRight = { Keys = { K.E }, Pad = { K.DPadRight } },
		Kick = { Keys = { K.V }, Pad = {} },
		PickUp = { Keys = {}, Pad = { K.ButtonY } }, -- keyboard: left click on the item
		Revive = { Keys = {}, Pad = {} }, -- keyboard: hold F at the body (prompt); gamepad: the wheel
		Controls = { Keys = { K.H }, Pad = {} },
		Menu = { Keys = { K.M }, Pad = {} },
		Wheel = { Keys = { K.L }, Pad = { K.ButtonSelect } },
	},
	-- the action wheel, clockwise from the top (label shown on the wheel)
	Wheel = {
		{ "Kick", "KICK" },
		{ "Bandage", "BANDAGE" },
		{ "Drag", "DRAG BODY" },
		{ "Revive", "REVIVE" },
		{ "Suppressor", "SUPPRESSOR" },
		{ "ShellType", "SHELL TYPE" },
		{ "Zero", "ZERO" },
		{ "Controls", "CONTROLS" },
		{ "Menu", "MENU" },
	},
	-- ProximityPrompt buttons on a gamepad (keyboard: G and F)
	Prompts = {
		Door = K.DPadUp,
	},
	StickDeadzone = 0.5,
}

Config.ForceFirstPerson = true -- lock the camera to first person while a weapon is equipped
Config.FriendlyFire = false -- if false, players on the same Team can't damage each other

---------------------------------------------------------------------
-- Stances (C = crouch, X = prone)
-- Speed scales walk speed. Spread / Recoil / Sway scale weapon handling. Prone has 0 sway.
---------------------------------------------------------------------
Config.Stances = {
	Stand = { Speed = 1, Spread = 1, Recoil = 1, Sway = 1 },
	Crouch = { Speed = 0.5, Spread = 0.7, Recoil = 0.75, Sway = 0.5 },
	Prone = { Speed = 0.2, Spread = 0.45, Recoil = 0.55, Sway = 0 },
}

---------------------------------------------------------------------
-- Hold breath (hold Left Shift while aiming)
---------------------------------------------------------------------
Config.Breath = {
	MaxHold = 6, -- seconds you can hold your breath
	HoldSwayMultiplier = 0.08, -- sway while holding
	ExhaustedTime = 3, -- after running out: can't hold, extra sway
	ExhaustedSwayMultiplier = 2.2,
	RegenRate = 1, -- seconds of breath regained per second
}

---------------------------------------------------------------------
-- Downed / revive / knockout
---------------------------------------------------------------------
Config.Down = {
	BleedOutTime = 10, -- seconds on the ground before death
	ReviveHoldTime = 3, -- hold F on a downed body
	ReviveDistance = 7,
	ReviveHealth = 30,
	OverkillThreshold = 80, -- damage this far past 0 HP kills outright instead of downing
	FinishDamage = 5, -- any hit of at least this much on a downed body kills it
}

Config.Knockout = {
	Duration = 8, -- unconscious time from a blunt head hit
	GrenadeKnockdownTime = 2.5,
}

---------------------------------------------------------------------
-- Ballistics
---------------------------------------------------------------------
Config.Ballistics = {
	Gravity = 60, -- studs/s^2 pulling bullets down (gameplay-scaled)
	MaxFlightTime = 3,
}

---------------------------------------------------------------------
-- Penetration (bullets through walls)
---------------------------------------------------------------------
Config.Penetration = {
	DefaultResistance = 1.5,
	DamageLossPerUnit = 0.2,
	MinDamageMultiplier = 0.2,
	Materials = {
		Glass = 0.15,
		Fabric = 0.2,
		Wood = 0.5,
		WoodPlanks = 0.6,
		Plastic = 1.0,
		SmoothPlastic = 1.0,
		Brick = 2.2,
		Concrete = 2.5,
		Cobblestone = 2.5,
		Slate = 2.8,
		Granite = 3.0,
		Marble = 3.0,
		CorrodedMetal = 2.8,
		Metal = 3.0,
		DiamondPlate = 3.5,
	},
}

---------------------------------------------------------------------
-- Hit zones (base multipliers, used by bullets)
---------------------------------------------------------------------
Config.Zones = {
	Head = { Label = "HEAD", Multiplier = 4.0, Armor = "Helmet" },
	UpperTorso = { Label = "CHEST", Multiplier = 1.0, Armor = "Vest" },
	LowerTorso = { Label = "STOMACH", Multiplier = 0.9, Armor = "Vest" },
	Arm = { Label = "ARM", Multiplier = 0.5, Effect = "ArmWound" },
	Leg = { Label = "LEG", Multiplier = 0.6, Effect = "LegWound" },
}

Config.PartToZone = {
	Head = "Head",
	UpperTorso = "UpperTorso",
	LowerTorso = "LowerTorso",
	LeftUpperArm = "Arm",
	LeftLowerArm = "Arm",
	LeftHand = "Arm",
	RightUpperArm = "Arm",
	RightLowerArm = "Arm",
	RightHand = "Arm",
	LeftUpperLeg = "Leg",
	LeftLowerLeg = "Leg",
	LeftFoot = "Leg",
	RightUpperLeg = "Leg",
	RightLowerLeg = "Leg",
	RightFoot = "Leg",
	-- R6
	Torso = "UpperTorso",
	["Left Arm"] = "Arm",
	["Right Arm"] = "Arm",
	["Left Leg"] = "Leg",
	["Right Leg"] = "Leg",
}

---------------------------------------------------------------------
-- Damage types
-- ZoneMultipliers override Config.Zones multipliers for that type.
-- Organs: can hit heart/lungs/brain/arteries. FractureChance: bones break by chance
-- (blunt) instead of by where the hit landed (bullets). ArmorMultiplier scales how well armor works.
---------------------------------------------------------------------
Config.DamageTypes = {
	Bullet = { Organs = true, GeometricBones = true },
	Blunt = {
		ZoneMultipliers = { Head = 2.0, UpperTorso = 1.0, LowerTorso = 0.9, Arm = 0.7, Leg = 0.7 },
		Organs = false,
		FractureChance = 0.35,
		KnockoutChance = 0.5, -- head hits
		BleedChance = 0.05,
		ArmorMultiplier = 0.5, -- vests only partly help against blunt force
	},
	Sharp = {
		ZoneMultipliers = { Head = 2.5, UpperTorso = 1.2, LowerTorso = 1.1, Arm = 0.6, Leg = 0.7 },
		Organs = true,
		NoBones = true,
		ArteryMultiplier = 2,
		BleedChance = 0.9,
		ArmorMultiplier = 1.3, -- vests are good at stopping blades
	},
	Explosive = {
		ZoneMultipliers = { Head = 2.5, UpperTorso = 1.0, LowerTorso = 1.0, Arm = 0.7, Leg = 0.8 },
		Organs = true,
		FractureChance = 0.25,
		BleedChance = 0.6,
	},
	-- less-lethal shotgun beanbag: blunt, never penetrates, bruises instead of bleeding,
	-- and a solid torso hit can put someone on the ground for a few seconds
	Beanbag = {
		ZoneMultipliers = { Head = 2.5, UpperTorso = 1.0, LowerTorso = 0.9, Arm = 0.6, Leg = 0.6 },
		Organs = false,
		FractureChance = 0.08, -- limbs only
		KnockoutChance = 0.6, -- head hits
		TorsoKnockdownChance = 0.5, -- chest / stomach (halved through a vest)
		KnockdownTime = 3,
		BleedChance = 0,
		ArmorMultiplier = 0.6, -- a vest spreads the impact but you still feel it
		Bruises = true,
	},
	Fire = { Raw = true },
	Bleed = { Raw = true },
	Cut = { Raw = true }, -- e.g. cutting yourself breaking glass with a knife
}

---------------------------------------------------------------------
-- Injuries (organs & bones)
-- Lethal = instant death. Down = knocked down (bleeding out). Bleed = HP per second.
-- Persistent = lasts until death. Duration = timed. Multipliers stack across injuries.
---------------------------------------------------------------------
Config.Injuries = {
	Brain = { Label = "BRAIN", Lethal = true },
	Heart = { Label = "HEART", Down = true, BleedOutTime = 5 },
	Spine = { Label = "SPINE", Down = true },
	Lung = { Label = "LUNG", Bleed = 3, BleedDuration = 90, Persistent = true, NoHoldBreath = true, SwayMultiplier = 1.6 },
	Liver = { Label = "LIVER", Bleed = 4, BleedDuration = 90 },
	Gut = { Label = "GUT", Bleed = 1.5, BleedDuration = 60 },
	Face = { Label = "FACE", Bleed = 2, BleedDuration = 30, Duration = 20, SwayMultiplier = 1.4 },
	BrachialArtery = { Label = "ARM ARTERY", Bleed = 4, BleedDuration = 120 },
	FemoralArtery = { Label = "LEG ARTERY", Bleed = 7, BleedDuration = 120 },
	ArmFracture = {
		Label = "BROKEN ARM",
		Persistent = true,
		SpreadMultiplier = 2.5,
		SwayMultiplier = 2.5,
		RecoilMultiplier = 1.5,
		ReloadMultiplier = 1.6,
		MeleeCooldownMultiplier = 1.6,
		ThrowSpeedMultiplier = 0.6,
	},
	FemurFracture = { Label = "BROKEN THIGH", Persistent = true, SpeedMultiplier = 0.35, NoJump = true },
	TibiaFracture = { Label = "BROKEN SHIN", Persistent = true, SpeedMultiplier = 0.6, NoJump = true },
	Concussion = { Label = "CONCUSSION", Duration = 30, SwayMultiplier = 2, SpreadMultiplier = 1.4 },
	Bruise = { Label = "BRUISED", Duration = 20, SwayMultiplier = 1.1 },
	-- both legs limp or broken: you can't stand, only crawl (forced prone)
	LegsOut = { Label = "CAN'T STAND - CRAWL ONLY", Persistent = true, NoJump = true },
	Winded = { Label = "WINDED", Duration = 12, NoHoldBreath = true, SwayMultiplier = 1.3 },
	-- a limb that has gone limp (its joints are switched off and it flops)
	LimpLeg = { Label = "LIMP LEG", Persistent = true, SpeedMultiplier = 0.45, NoJump = true },
	LimpArm = {
		Label = "LIMP ARM",
		Persistent = true,
		SpreadMultiplier = 3,
		SwayMultiplier = 3,
		RecoilMultiplier = 1.7,
		ReloadMultiplier = 2,
		MeleeCooldownMultiplier = 1.8,
		ThrowSpeedMultiplier = 0.5,
	},
}

-- Limbs go limp after this many bullet hits (that get through armor)
Config.Limp = {
	LegHits = 2, -- any part of the leg
	UpperArmHits = 1, -- the upper arm specifically
}

-- chance per hit of opening an artery (scaled by the damage type's ArteryMultiplier)
Config.ArteryChance = { UpperArm = 0.15, UpperLeg = 0.2 }
-- bullets break a bone when they land this close to the limb's centre line (0-0.5)
Config.BoneRadius = 0.3

---------------------------------------------------------------------
-- Armor (character attributes VestArmor / HelmetArmor, 0-100 durability)
---------------------------------------------------------------------
Config.Armor = {
	Vest = { Protection = 0.7, DurabilityLoss = 0.8 },
	Helmet = { Protection = 0.6, DurabilityLoss = 1.2 },
}

Config.PlayerSpawnArmor = { VestArmor = 0, HelmetArmor = 0 }

---------------------------------------------------------------------
-- Light wounds and generic bleeding
---------------------------------------------------------------------
Config.Wounds = {
	LegSlowPerHit = 0.2,
	LegSlowMax = 0.6,
	LegWoundDuration = 8,

	ArmWoundDuration = 10,
	ArmSpreadMultiplier = 1.8,

	GenericBleedRate = 1.5, -- a normal wound that isn't an organ/artery
	GenericBleedDuration = 15,
}

---------------------------------------------------------------------
-- Fire (molotov)
---------------------------------------------------------------------
Config.Fire = {
	FlammableMaterials = { Wood = true, WoodPlanks = true, Fabric = true, Grass = false },
	WoodBurnTime = 25, -- seconds a wooden part burns
	WoodSpreadChance = 0.25, -- per second, to touching flammable parts
	WoodDamagePerSecond = 6, -- standing next to burning wood
	OnFireDamagePerSecond = 5, -- after stepping out of the flames
	OnFireDuration = 3,
	BurntPenetrationResistance = 0.25, -- charred wood is brittle: easy to shoot through
}

---------------------------------------------------------------------
-- Sounds
-- Every sound in the game is listed here by name. Id = Roblox audio asset ("rbxassetid://...").
-- Pitch = random pitch range so repeated sounds don't sound identical.
-- An empty Id is simply silent (no errors), so you can swap sounds any time.
---------------------------------------------------------------------
Config.Sounds = {
	-- guns
	M4Fire = { Id = "rbxassetid://9118173988", Volume = 0.9, Pitch = { 0.95, 1.05 }, RollOff = 600 },
	GlockFire = { Id = "rbxassetid://9117402631", Volume = 0.8, Pitch = { 0.96, 1.06 }, RollOff = 400 },
	SniperFire = { Id = "rbxassetid://133904008738767", Volume = 1, Pitch = { 0.97, 1.03 }, RollOff = 1200 },
	DryFire = { Id = "rbxassetid://117629133235583", Volume = 0.5, Pitch = { 0.95, 1.05 } },
	ReloadRifle = { Id = "rbxassetid://140069224599018", Volume = 0.6 },
	ReloadPistol = { Id = "rbxassetid://138248399002834", Volume = 0.6 },
	BoltCycle = { Id = "rbxassetid://93265832279166", Volume = 0.6 },
	ShotgunFire = { Id = "rbxassetid://133904008738767", Volume = 1, Pitch = { 0.78, 0.84 }, RollOff = 900 },
	BeanbagFire = { Id = "rbxassetid://133904008738767", Volume = 0.6, Pitch = { 1.05, 1.12 }, RollOff = 400 },
	ShotgunPump = { Id = "rbxassetid://93265832279166", Volume = 0.7, Pitch = { 0.8, 0.86 } },
	TaserFire = { Id = "rbxassetid://138248399002834", Volume = 0.7, Pitch = { 1.5, 1.6 }, RollOff = 120 },
	TaserCrackle = { Id = "rbxassetid://111280053910468", Volume = 0.8, Pitch = { 2.2, 2.4 }, RollOff = 80, Looped = true },
	M4Suppressed = { Id = "rbxassetid://9118173988", Volume = 0.35, Pitch = { 1.45, 1.6 }, RollOff = 160 },
	GlockSuppressed = { Id = "rbxassetid://9117402631", Volume = 0.25, Pitch = { 1.6, 1.75 }, RollOff = 90 },
	SniperSuppressed = { Id = "rbxassetid://133904008738767", Volume = 0.45, Pitch = { 1.3, 1.4 }, RollOff = 300 },
	SuppressorScrew = { Id = "rbxassetid://140069224599018", Volume = 0.35, Pitch = { 1.5, 1.6 } },
	Whiz = { Id = "rbxassetid://8627045892", Volume = 0.9, Pitch = { 0.9, 1.15 }, RollOff = 30 }, -- a round going past
	BulletCrack = { Id = "rbxassetid://103853016737691", Volume = 1, Pitch = { 0.95, 1.1 }, RollOff = 30 }, -- supersonic, right by your ear
	Choke = { Id = "rbxassetid://133951524018082", Volume = 0.25, Pitch = { 0.6, 0.7 }, RollOff = 40 },
	ShellInsert = { Id = "rbxassetid://138248399002834", Volume = 0.5, Pitch = { 1.1, 1.2 } },
	-- impacts / world
	BulletImpact = { Id = "rbxassetid://131554175554758", Volume = 0.5, Pitch = { 0.85, 1.15 }, RollOff = 120 },
	BulletFlesh = { Id = "rbxassetid://137127080014551", Volume = 0.6, Pitch = { 0.9, 1.1 }, RollOff = 120 },
	GlassBreak = { Id = "rbxassetid://92650188901933", Volume = 0.9, Pitch = { 0.9, 1.1 }, RollOff = 200 },
	GlassCrack = { Id = "rbxassetid://133541517744065", Volume = 0.6, Pitch = { 0.95, 1.1 }, RollOff = 120 },
	LockBreak = { Id = "rbxassetid://113899322216292", Volume = 0.8, RollOff = 200 },
	DoorOpen = { Id = "rbxassetid://125209584906878", Volume = 0.6, RollOff = 100 },
	DoorLocked = { Id = "rbxassetid://9114829600", Volume = 0.6, RollOff = 80 },
	-- melee / throwables
	MeleeSwing = { Id = "rbxassetid://123796710194563", Volume = 0.5, Pitch = { 0.9, 1.1 } },
	BluntHit = { Id = "rbxassetid://133951524018082", Volume = 0.7, Pitch = { 0.9, 1.1 }, RollOff = 120 },
	KnifeHit = { Id = "rbxassetid://108673879396403", Volume = 0.7, Pitch = { 0.9, 1.1 }, RollOff = 120 },
	Explosion = { Id = "rbxassetid://139210252225248", Volume = 1, Pitch = { 0.95, 1.05 }, RollOff = 1500 },
	Fire = { Id = "rbxassetid://111280053910468", Volume = 0.5, RollOff = 120 },
	-- menu
	UIHover = { Id = "rbxassetid://113085021060403", Volume = 0.35, Pitch = { 0.98, 1.02 } },
	DoorKick = { Id = "rbxassetid://87406101322923", Volume = 1, Pitch = { 0.92, 1.05 }, RollOff = 250 },
	DoorBreak = { Id = "rbxassetid://9120805690", Volume = 1, Pitch = { 0.95, 1.05 }, RollOff = 300 },
	UIClick = { Id = "rbxassetid://72467819049463", Volume = 0.5 },
	MenuAmbience = { Id = "rbxassetid://137658762652057", Volume = 0.35, Looped = true },
}

---------------------------------------------------------------------
-- World interaction (windows, doors)
---------------------------------------------------------------------
Config.World = {
	GlassRepairTime = 45, -- broken windows fix themselves (handy for testing)
	KnifeHitsToBreakGlass = 2, -- a knife cracks the glass first, breaks it on the next hit...
	KnifeGlassSelfDamage = 8, -- ...and you cut yourself doing it
	DoorResetTime = 90, -- a door left alone this long closes and re-locks (a kicked-down door is rehung)
	KicksToBreakLockedDoor = 2, -- a locked door survives the first kick; an unlocked one goes down in one
	LockHitRadius = 1.1, -- a bullet landing this close to a lock (on the door) breaks it: 1-2 shots with any gun
	-- seconds to pick a locked door's lock (hold the door key: quiet, but your hands are busy).
	-- 0 = locks can't be picked (shoot or kick them)
	LockpickTime = 0,
}

---------------------------------------------------------------------
-- Kicking (V): breaks doors down, smashes glass, shoves people
---------------------------------------------------------------------
Config.Kick = {
	Cooldown = 1.0,
	ImpactTime = 0.22, -- seconds from pressing V to the foot landing
	Reach = 4.2, -- studs in front of you
	Damage = 10, -- blunt damage to someone you kick
	DoorPush = 26, -- how hard a broken door is launched
}

---------------------------------------------------------------------
-- First-person hands (client only, cosmetic)
-- Positions are in camera space: X right, Y up, -Z forward, in studs.
---------------------------------------------------------------------
Config.Viewmodel = {
	UseAvatarLimbs = true, -- show your own avatar's arms / leg (R15) instead of the stock sleeves and gloves
	SleeveColor = Color3.fromRGB(66, 70, 58), -- olive drab sleeves (stock arms)
	GloveColor = Color3.fromRGB(32, 32, 34), -- black tactical gloves
	PantsColor = Color3.fromRGB(60, 64, 54),
	BootColor = Color3.fromRGB(46, 38, 30),

	UpperArmLength = 1.15,
	ForearmLength = 1.1,
	UpperArmWidth = 0.3,
	ForearmWidth = 0.27,
	ShoulderRight = Vector3.new(0.55, -0.95, 0.3),
	ShoulderLeft = Vector3.new(-0.55, -0.95, 0.3),
	PoleRight = Vector3.new(1, -1.3, 0.2), -- elbows point down and out
	PoleLeft = Vector3.new(-1, -1.3, 0.2),
	-- relative to the hand's grip point, in the held item's axes
	FistOffset = Vector3.new(0, -0.01, 0.03),
	WristRight = Vector3.new(0.06, -0.12, 0.17),
	WristLeft = Vector3.new(-0.08, -0.1, 0.15),
	ThumbRight = Vector3.new(-0.09, 0.08, -0.03),
	ThumbLeft = Vector3.new(0.09, 0.08, -0.03),

	-- where the grip sits when you're NOT aiming (aiming uses the gun's own sight line)
	Hip = {
		M4 = CFrame.new(0.4, -0.62, -0.8) * CFrame.Angles(0, math.rad(2), math.rad(-2)),
		Glock = CFrame.new(0.28, -0.6, -1.25),
		Sniper = CFrame.new(0.42, -0.62, -0.75),
		Taser = CFrame.new(0.28, -0.6, -1.25),
		Shotgun = CFrame.new(0.42, -0.64, -0.7) * CFrame.Angles(0, math.rad(2), math.rad(-2)),
		Bat = CFrame.new(0.55, -0.9, -1.15) * CFrame.Angles(0, math.rad(8), math.rad(-12)),
		Knife = CFrame.new(0.45, -0.72, -1.25) * CFrame.Angles(math.rad(5), math.rad(-12), math.rad(-8)),
		Melee = CFrame.new(0.45, -0.72, -1.25),
		Throwable = CFrame.new(0.42, -0.68, -1.35),
	},
	AimSpeed = 14, -- how fast the sights come up to your eye
	EquipTime = 0.35,
	LagPerPixel = 0.0025, -- radians of lag per pixel of mouse movement
	LagMax = 0.08,

	-- kick: leg path relative to your head (turning with you, not tilting)
	KickTime = 0.6,
	KickCameraDip = 12, -- degrees the view dips so you can see your boot
	KickHip = CFrame.new(0.35, -2.5, 0.35),
	KickFootRest = CFrame.new(0.35, -5, 0.3),
	KickFootChamber = CFrame.new(0.35, -3, -0.9),
	KickFootOut = CFrame.new(0.3, -1.9, -2.1),
}

---------------------------------------------------------------------
-- Procedural animation (client-side, cosmetic)
---------------------------------------------------------------------
Config.Animation = {
	StanceBlendTime = 0.3, -- seconds to ease into crouch / prone
	KickTime = 0.6, -- the kick everyone else sees
	FlinchStrength = 1, -- how hard bodies jerk when hit
	GrabTimeLight = 6, -- seconds a character holds a normal wound
	GrabTimeInjury = 25, -- ...and an organ/bone injury
	-- characters only reach for their worst wound: a new hit takes over the hand only if it's
	-- at least as bad (injuries outrank plain damage)
	HitPushSpeed = 6, -- studs/s shove on hit (stagger)

	-- third-person gun hold (everyone, NPCs too): both hands on the gun, shouldered and pitched
	-- to where the character is aiming. Positions are relative to the UpperTorso centre, turned
	-- with the body (X right, Y up, -Z forward).
	Hold = {
		Pivot = Vector3.new(0.55, 0.45, -0.55), -- shoulder pocket: the gun pitches about this point
		Rifle = Vector3.new(0, -0.2, -0.75), -- right-hand grip, from the pocket (close in: elbow bent)
		Pistol = Vector3.new(-0.55, 0.0, -1.0), -- pistols are pushed out, both arms nearly straight
		Pistols = { Glock = true, Taser = true },
		RifleTwist = math.rad(18), -- the body turns side-on behind a long gun
	},
}

---------------------------------------------------------------------
-- Bandages and loot (CombatServer/Supplies)
---------------------------------------------------------------------
Config.Bandage = {
	Start = 3, -- carried at every spawn
	Max = 8,
	Time = 3, -- seconds, both hands busy (your weapon is put away)
	MaxBleedRate = 12, -- HP/s: bleeding this fast or faster, a bandage won't hold
}

Config.Loot = {
	PickupDistance = 8,
	EmptyChance = 0.2, -- a spot can be empty
	Items = {
		PistolAmmo = { Label = "9mm ammo (2 mags)", Weapon = "Glock", Rounds = 34 },
		RifleAmmo = { Label = "5.56 ammo (2 mags)", Weapon = "M4", Rounds = 60 },
		SniperAmmo = { Label = "7.62 ammo (10)", Weapon = "Sniper", Rounds = 10 },
		Buckshot = { Label = "Buckshot shells (8)", Weapon = "Shotgun", Shell = "Buckshot", Rounds = 8 },
		Bandage = { Label = "Bandage", Bandages = 1 },
		Bottle = { Label = "Glass bottle", Throwable = "Bottle" },
		Rock = { Label = "Rock", Throwable = "Rock" },
		Molotov = { Label = "Molotov", Throwable = "Molotov" },
		Grenade = { Label = "M67 grenade", Throwable = "Grenade" },
	},
	-- relative chances per kind of spot (attribute Table on each LootSpot), set per game:
	-- Tables = { Medical = { Bandage = 6, PistolAmmo = 1 }, ... }
	Tables = {},
}

---------------------------------------------------------------------
-- Extraction objective (CombatServer/Extraction): carry the item from the ObjectiveSpot marker
-- to the ExfilZone marker. On with Config.Game.Features.Extraction.
---------------------------------------------------------------------
Config.Objective = {
	Enabled = false, -- turned on by Config.Game.Features.Extraction
	PickupDistance = 8, -- studs: how close you click the briefcase
	ExtractTime = 3, -- seconds standing in the exfil zone with it
	ShowHud = true, -- false: the game draws its own objective readout (listen to the Hooks)
	-- the objective readout; %s / %d are filled in (games set their own)
	Text = {
		Prompt = "click to take it",
		Take = "Find the objective and take it.",
		Carrying = "Get it to the EXFIL zone.",
		TeammateCarrying = "%s has the objective. Get them to the EXFIL zone.",
		Dropped = "The objective was dropped. Pick it up and get it to the EXFIL zone.",
		Extracting = "EXTRACTING... %d",
		Done = "MISSION COMPLETE",
	},
}

---------------------------------------------------------------------
-- Enemy AI (hostile NPCs, CombatServer/EnemyAI, spawned by Encounters from GuardSpawn markers)
-- Difficulty scales accuracy and reaction speed: 0.6 = easy, 1 = normal, 1.5 = hard.
---------------------------------------------------------------------
Config.AI = {
	Enabled = true,
	Difficulty = 1,
	ShowState = true, -- build the small state/HP label over each enemy (shown per Config.Tags / Settings)
	ThinkInterval = 0.15,

	-- perception
	VisionRange = 180,
	VisionAngle = 70, -- half-angle of the view cone while calm
	AlertVisionAngle = 110, -- ...and once they know you're around
	SpotTime = 0.8, -- seconds of clear view (at 60 studs, standing still) to be sure it's an enemy
	SpotFalloffDistance = 60, -- closer than this they're sure faster, further away slower
	SuspicionThreshold = 0.3, -- awareness at which they stop and turn to look
	CloseSense = 5, -- anyone this close is noticed whichever way they face
	GunshotHearing = 350, -- studs (scaled by the gun's loudness)
	FootstepHearing = 22, -- walking/running players (not crouched or prone)
	RadioRange = 160, -- squadmates share what they've seen within this range
	SuppressRadius = 6, -- a bullet passing this close suppresses them
	SuppressionDecay = 0.35, -- per second

	-- shooting
	ReactionTime = { 0.35, 0.75 }, -- from seeing you to the first shot
	BaseSpread = 0.9, -- degrees, settled aim
	FirstShotSpread = 2.6, -- extra degrees right after acquiring you, fading over TrackTime
	TrackTime = 1.6,
	MovingTargetSpread = 1.2,
	MovingSpread = 1.8, -- multiplier while they walk and shoot
	BurstSize = { 3, 6 }, -- automatic weapons
	BurstPause = { 0.35, 0.9 },
	SemiInterval = 0.32, -- pistols
	RecoilClimb = 0.35, -- degrees per shot within a burst they don't fully control
	-- wounded enemies shoot badly (multipliers on their spread, all stacking)
	Injured = {
		LimpArm = 4, -- one arm out: shooting one-handed
		LimpLeg = 1.5, -- per limp / broken leg: no stable stance
		HealthLoss = 2.5, -- x(1 + this * fraction of health lost): 50 % hp = x2.25
		Pain = 2.5, -- right after a hit, fading over PainTime: x(1 + this)
		PainTime = 4,
		BleedPerSpread = 6, -- x(1 + bleed rate / this)
		OneHandBurst = { 1, 2 }, -- one-handed: short bursts, single shots only
		OneHandInterval = 1.8, -- x time between shots
		OneHandClimb = 3, -- x muzzle climb per shot
		Max = 12, -- all of it together never more than this (x12: ~15 degrees)
	},
	SuppressTime = 3.5, -- keep firing at your last position this long after losing sight
	Magazines = 4, -- spare magazines each

	-- movement and tactics
	WalkSpeed = 8,
	RunSpeed = 15,
	CoverSearchRadius = 32,
	PeekTime = { 1.2, 2.6 },
	HideTime = { 0.8, 2.0 },
	FlankEvery = { 7, 12 }, -- seconds between flank moves (flankers)
	SearchAfter = 8, -- seconds without seeing you before they go looking
	SearchTime = 18,
	RetreatHealth = 0.45, -- fall back to deeper cover below this fraction of health
	SurrenderHealth = 0.3,
	SurrenderChance = 0.35, -- rolled once when badly hurt AND disarmed / bleeding heavily
	DisarmedSurrenderChance = 0.5, -- disarmed with no sidearm: surrender, otherwise flee
	DrawSidearmTime = 1.2,
	TurnSpeed = math.rad(240), -- degrees per second they can swing round

	-- dropping the gun when hit in the hand / arm
	DropChance = { Hand = 0.7, LowerArm = 0.35, UpperArm = 0.2 },
	DroppedWeaponLifetime = 120,
	PickupDistance = 10, -- click a dropped gun within this many studs to take it
	RespawnTime = 60, -- dead or surrendered enemies come back after this (only if RespawnOnlyOnPlayerDeath is off)
	RespawnOnlyOnPlayerDeath = true, -- the garrison only comes back (all at once) when you die and respawn
}

---------------------------------------------------------------------
-- Stealth (StealthHandler, EnemyAI perception, StealthHud)
---------------------------------------------------------------------
---------------------------------------------------------------------
-- ATTACHMENTS (Deadline-style: nothing is free; you fit them in the menu's LOADOUT).
-- Each gun has slots; each slot has options. Multipliers stack:
--   Recoil (kick), Sway (aim drift), AimSpeed (how fast you get to the sights),
--   Flash (muzzle flash size), Loudness (how far enemies hear the shot)
---------------------------------------------------------------------
Config.Attachments = {
	Options = {
		Optic = {
			Iron = { Label = "IRON SIGHTS", Desc = "Flip-up rear aperture and the front post. Fastest to the eye." },
			RedDot = { Label = "RED DOT", Desc = "Tube red dot. Clear sight picture, a touch slower to aim.", AimSpeed = 0.92 },
			Holo = { Label = "HOLOGRAPHIC", Desc = "Box sight with a ring reticle. Wide view, slowest to aim.", AimSpeed = 0.88 },
		},
		Muzzle = {
			None = { Label = "BARE MUZZLE", Desc = "Nothing on the thread." },
			FlashHider = { Label = "FLASH HIDER", Desc = "Standard birdcage. Hides most of the flash.", Flash = 0.8 },
			Compensator = { Label = "COMPENSATOR", Desc = "Vents gas sideways: much less kick, bigger flash, louder.", Recoil = 0.78, Flash = 1.5, Loudness = 1.2 },
			Suppressor = { Label = "SUPPRESSOR", Desc = "Mounted at the start (N to take it off / put it back). Quiet, tiny flash, a little more sway." },
		},
		Underbarrel = {
			None = { Label = "NONE", Desc = "Hand on the handguard." },
			VerticalGrip = { Label = "VERTICAL GRIP", Desc = "Less kick and drift, slower to aim.", Recoil = 0.85, Sway = 0.88, AimSpeed = 0.9 },
			AngledGrip = { Label = "ANGLED GRIP", Desc = "Faster to the sights, a little less kick.", Recoil = 0.94, AimSpeed = 1.15 },
		},
	},
	SlotOrder = { "Optic", "Muzzle", "Underbarrel" },
	-- which options each gun takes (first one = what it comes with if you add nothing)
	Slots = {
		M4 = {
			Optic = { "Iron", "RedDot", "Holo" },
			Muzzle = { "FlashHider", "Compensator", "Suppressor" },
			Underbarrel = { "None", "VerticalGrip", "AngledGrip" },
		},
		Glock = { Muzzle = { "None", "Suppressor" } },
		Sniper = { Muzzle = { "None", "Suppressor" } },
	},
}

-- the multipliers a gun gets from its fitted attachments (att = { Optic = ..., Muzzle = ... })
function Config.AttachmentMods(weaponName: string, att: { [string]: string }?)
	local mods = { Recoil = 1, Sway = 1, AimSpeed = 1, Flash = 1, Loudness = 1 }
	local slots = Config.Attachments.Slots[weaponName]
	if not slots or not att then
		return mods
	end
	for slot in slots do
		local option = Config.Attachments.Options[slot][att[slot] or ""]
		if option then
			for key in mods do
				if option[key] then
					mods[key] *= option[key]
				end
			end
		end
	end
	return mods
end

---------------------------------------------------------------------
-- LOADOUT: what you deploy with (menu: LOADOUT). Applied each time you spawn.
---------------------------------------------------------------------
Config.Loadout = {
	Primary = { "M4", "Shotgun", "Sniper" },
	Secondary = { "Glock", "Taser" },
	Melee = { "Knife", "Bat" },
	Utility = { "Grenade", "Rock", "Bottle", "Molotov" },
	UtilitySlots = 2,
	-- false: players spawn without their kit; game code hands it over (Loadout.GiveKit)
	KitOnSpawn = true,
	-- DEV MODE (switch on the LOADOUT page): carry every weapon, and attachment changes are fitted
	-- to your guns straight away. Set false for the real game (the switch disappears).
	DevModeAllowed = false, -- games that want it turn it on in GameConfig
	Default = {
		Primary = "M4",
		Secondary = "Glock",
		Melee = "Knife",
		Utility = { "Grenade", "Rock" },
		Attachments = {}, -- nothing fitted: each gun's first option in every slot
	},
}

---------------------------------------------------------------------
-- on-screen tags. Allowed = false removes every enemy label, detection meter and the
-- HIDDEN / DETECTED readout for good (the real game: no x-ray). Otherwise these are the
-- defaults and each can be switched in the menu's SETTINGS. Nothing is drawn through walls.
---------------------------------------------------------------------
Config.Tags = {
	Allowed = false, -- core default: no tags (the real game); the test range turns them on
	EnemyLabels = true, -- name / state / HP over enemies
	DetectionHud = true, -- awareness meters over enemies + the HIDDEN / DETECTED readout
	DummyLabels = true, -- the test dummies' readouts (range only)
}

Config.Stealth = {
	-- suppressors (N attaches / removes). Ballistic changes are realistic and small: a can adds a
	-- little velocity (gas behind the bullet a bit longer), cuts flash and recoil, and its weight
	-- makes the gun swing a little more. Loudness scales how far enemies hear the shot.
	AttachTime = 1.6,
	-- Loudness x AI.GunshotHearing (350) = how far enemies hear it: suppressed Glock ~10 studs
	-- (about 10 ft: close-quarters stealth works), M4 ~44, Sniper ~52. Unsuppressed = 350.
	Suppressors = {
		M4 = { Length = 0.72, Diameter = 0.16, Velocity = 1.03, Recoil = 0.8, Sway = 1.15, Flash = 0.08, Loudness = 0.125, Sound = "M4Suppressed" },
		Glock = { Length = 0.58, Diameter = 0.13, Velocity = 1.03, Recoil = 0.85, Sway = 1.25, Flash = 0.05, Loudness = 0.03, Sound = "GlockSuppressed" },
		Sniper = { Length = 0.85, Diameter = 0.17, Velocity = 1.02, Recoil = 0.75, Sway = 1.1, Flash = 0.1, Loudness = 0.15, Sound = "SniperSuppressed" },
	},

	-- takedowns (Z) from behind: empty hands / gun = chokehold (out cold), knife out = silent kill
	TakedownRange = 4.5,
	TakedownRearAngle = 70, -- degrees either side of straight behind them
	ChokeTime = 2.6, -- both locked in place this long
	KnifeTime = 1.1,
	ChokeKnockout = 90, -- seconds the target stays unconscious
	TakedownNoise = 10, -- studs: only someone right next to it hears it
	TakedownCooldown = 1,

	-- dragging bodies (J): grab a dead / unconscious body and pull it out of sight
	DragRange = 7,
	DragSpeed = 0.5, -- your walk speed while dragging

	-- how visible you are to enemies (multiplies how fast they become sure it's you)
	CrouchVisibility = 0.45,
	ProneVisibility = 0.22,
	CrouchRange = 0.75, -- ...and how far away they can spot you at all
	ProneRange = 0.5,
	StillVisibility = 0.7, -- standing still vs walking (x1.15) or running (x1.6)
	PeripheralVisibility = 0.4, -- at the edge of their view cone (1 = dead ahead)
	PartialCover = 0.35, -- only a sliver of you visible (scales up to 1 fully exposed)

	BodySpotRange = 70, -- enemies notice dead / unconscious squadmates this far away

	-- noise radii (studs) for things that make enemies come and look
	Noise = { Rock = 35, Bottle = 45, Glass = 55, DoorKick = 70, Door = 14, Explosion = 400 },
}

---------------------------------------------------------------------
-- Server-side anti-exploit checks
---------------------------------------------------------------------
Config.Validation = {
	MaxOriginDistance = 6,
	HitPositionTolerance = 6,
	HitTimeTolerance = 0.03,
	FlightTimeLeeway = 0.5,
	HitPartTolerance = 6,
	RateBurstAllowance = 3,
	MeleeRangeTolerance = 3,
	LogRejections = true,
}

---------------------------------------------------------------------
-- Effects
---------------------------------------------------------------------
Config.Effects = {
	TracerColor = Color3.fromRGB(255, 196, 130),
	TracerTransparency = 0.55,
	TracerDiameter = 0.035,
	TracerLength = 3.5,
	TracerHideDistance = 8,
	ImpactLifetime = 4,
	MuzzleFlashColor = Color3.fromRGB(255, 205, 120),
	MuzzleFlashTime = 0.035, -- about two frames, like a real flash
}

---------------------------------------------------------------------
-- Imported mesh models: guns from the model pack stored in ReplicatedStorage.GunAssets
-- ("the comprehensive gun kit"). GunModels.IMPORTS says which kit model each gun uses.
-- UseImported = false goes back to the part-built models everywhere.
---------------------------------------------------------------------
Config.Models = {
	UseImported = true,
	Folder = "GunAssets", -- in ReplicatedStorage (not managed by Rojo: it lives in the place file)
}

---------------------------------------------------------------------
-- Guns
-- Sway: degrees of scope/ADS drift while aiming (scaled by stance, injuries, breath).
---------------------------------------------------------------------
-- the Tool for each weapon: client controller (Gun / Melee / Throwable), hotbar tip and the
-- invisible handle the models hang on. Adding a weapon: an entry here, its stats in
-- Config.Weapons / Melee / Throwables, and its name in GameConfig.Game.Weapons.
Config.Tools = {
	M4 = { Kind = "Gun", ToolTip = "Automatic rifle",
		Handle = { Size = Vector3.new(0.35, 0.7, 2.6), Color = Color3.fromRGB(25, 25, 28), Material = Enum.Material.SmoothPlastic } },
	Glock = { Kind = "Gun", ToolTip = "Pistol",
		Handle = { Size = Vector3.new(0.25, 0.55, 1), Color = Color3.fromRGB(45, 45, 50), Material = Enum.Material.SmoothPlastic } },
	Sniper = { Kind = "Gun", ToolTip = "Bolt-action sniper (T = change zero)",
		Handle = { Size = Vector3.new(0.35, 0.6, 3.6), Color = Color3.fromRGB(60, 65, 50), Material = Enum.Material.SmoothPlastic } },
	Shotgun = { Kind = "Gun", ToolTip = "Pump shotgun (R = load a shell, B = shell type)",
		Handle = { Size = Vector3.new(0.35, 0.6, 3.8), Color = Color3.fromRGB(46, 41, 36), Material = Enum.Material.SmoothPlastic } },
	Taser = { Kind = "Gun", ToolTip = "Taser: both probes must hit (R = new cartridge)",
		Handle = { Size = Vector3.new(0.25, 0.55, 1), Color = Color3.fromRGB(45, 45, 50), Material = Enum.Material.SmoothPlastic } },
	Knife = { Kind = "Melee", ToolTip = "Combat knife (sharp)",
		Handle = { Size = Vector3.new(0.12, 0.3, 1.1), Color = Color3.fromRGB(120, 120, 125), Material = Enum.Material.Metal } },
	Bat = { Kind = "Melee", ToolTip = "Baseball bat (blunt)",
		Handle = { Size = Vector3.new(0.35, 0.35, 3.4), Color = Color3.fromRGB(150, 110, 70), Material = Enum.Material.Wood } },
	Grenade = { Kind = "Throwable", ToolTip = "M67 frag grenade",
		Handle = { Size = Vector3.new(0.6, 0.8, 0.6), Color = Color3.fromRGB(70, 80, 50), Material = Enum.Material.Metal } },
	Rock = { Kind = "Throwable", ToolTip = "Rock (blunt, thrown)",
		Handle = { Size = Vector3.new(0.7, 0.6, 0.7), Color = Color3.fromRGB(110, 105, 100), Material = Enum.Material.Slate } },
	Bottle = { Kind = "Throwable", ToolTip = "Glass bottle (cuts, thrown)",
		Handle = { Size = Vector3.new(0.4, 1.1, 0.4), Color = Color3.fromRGB(70, 120, 60), Material = Enum.Material.Glass } },
	Molotov = { Kind = "Throwable", ToolTip = "Molotov cocktail",
		Handle = { Size = Vector3.new(0.45, 1.2, 0.45), Color = Color3.fromRGB(150, 90, 40), Material = Enum.Material.Glass } },
}

Config.Weapons = {
	M4 = {
		DisplayName = "M4A1",
		FireMode = "Auto",
		RPM = 750,
		Damage = 34,
		Range = 1200,
		Falloff = { Start = 200, End = 700, MinMultiplier = 0.75 },
		ArmorPenetration = 0.35,
		PenetrationPower = 2.0,
		BleedChance = 0.35,

		MuzzleVelocity = 1500,
		Drag = 0.35,
		ZeroDistance = 100,
		TracerEvery = 2,

		MagSize = 30,
		ReserveAmmo = 120,
		ReloadTime = 2.4,

		HipSpread = 2.2,
		AimSpread = 0.25,
		MoveSpreadMultiplier = 1.8,
		AirSpreadMultiplier = 3,
		AimFOV = 50,
		AimSensitivity = 0.6,
		Sway = 0.12,
		FlashSize = 1,

		Recoil = { Vertical = 0.75, Horizontal = 0.3, AimMultiplier = 0.65, Recovery = 0.6, RecoverySpeed = 8 },
		Sounds = { Fire = "M4Fire", Empty = "DryFire", Reload = "ReloadRifle" },
	},

	Glock = {
		DisplayName = "Glock 17",
		FireMode = "Semi",
		RPM = 450,
		Damage = 24,
		Range = 500,
		Falloff = { Start = 50, End = 200, MinMultiplier = 0.6 },
		ArmorPenetration = 0.1,
		PenetrationPower = 0.8,
		BleedChance = 0.25,

		MuzzleVelocity = 900,
		Drag = 0.7,
		ZeroDistance = 50,
		TracerEvery = 1,
		TracerLength = 2.5,

		MagSize = 17,
		ReserveAmmo = 68,
		ReloadTime = 1.6,

		HipSpread = 1.6,
		AimSpread = 0.35,
		MoveSpreadMultiplier = 1.5,
		AirSpreadMultiplier = 3,
		AimFOV = 60,
		AimSensitivity = 0.75,
		Sway = 0.2,
		FlashSize = 0.7,

		Recoil = { Vertical = 1.4, Horizontal = 0.4, AimMultiplier = 0.75, Recovery = 0.7, RecoverySpeed = 10 },
		Sounds = { Fire = "GlockFire", Empty = "DryFire", Reload = "ReloadPistol" },
	},

	Sniper = {
		DisplayName = "M24 (bolt-action)",
		FireMode = "Semi",
		BoltAction = true,
		RPM = 40,
		RateBurstAllowance = 1.2,
		Damage = 90,
		Range = 3000,
		Falloff = { Start = 1500, End = 3000, MinMultiplier = 0.85 },
		ArmorPenetration = 0.8,
		PenetrationPower = 5.5,
		BleedChance = 0.6,

		MuzzleVelocity = 2600,
		Drag = 0.12,
		ZeroDistance = 100,
		ZeroOptions = { 100, 200, 400, 800 },
		TracerEvery = 1,
		TracerLength = 6,

		MagSize = 5,
		ReserveAmmo = 25,
		ReloadTime = 3.2,

		HipSpread = 6,
		AimSpread = 0.02,
		MoveSpreadMultiplier = 4,
		AirSpreadMultiplier = 4,
		AimFOV = 12,
		AimSensitivity = 0.22,
		Scope = true,
		Sway = 0.55,
		FlashSize = 1.4,

		Recoil = { Vertical = 5, Horizontal = 1.2, AimMultiplier = 0.7, Recovery = 0.55, RecoverySpeed = 4 },
		Sounds = { Fire = "SniperFire", Empty = "DryFire", Reload = "ReloadRifle", Bolt = "BoltCycle" },
	},

	--[[
		Remington 870-style pump shotgun. Shells load one at a time (R) into a 4-round tube plus
		the chamber. B picks which shell type you load next. The tube is last-in first-out like
		the real thing: the shell in the chamber fires first, then the last one you pushed in.
		Each AmmoTypes entry falls back to the fields above it (via a metatable at the bottom).
	]]
	Shotgun = {
		DisplayName = "Remington 870",
		FireMode = "Semi",
		PumpAction = true,
		ShellReload = true,
		RPM = 68, -- how fast you can rack the pump
		RateBurstAllowance = 1.2,
		Range = 500,
		MuzzleVelocity = 1100,
		Drag = 0.6,
		ZeroDistance = 25,
		TracerEvery = 1,

		MagSize = 5, -- 4 in the tube + 1 in the chamber
		ShellTime = 0.55, -- seconds per shell pushed into the tube
		ReloadStartTime = 0.25, -- tilting the gun over before the first shell
		ReloadTime = 0.55, -- (used by the generic reload code; shells use ShellTime)

		HipSpread = 1.4,
		AimSpread = 0.15,
		MoveSpreadMultiplier = 1.6,
		AirSpreadMultiplier = 3,
		AimFOV = 58,
		AimSensitivity = 0.7,
		Sway = 0.18,
		FlashSize = 1.6,

		Recoil = { Vertical = 4.2, Horizontal = 1.1, AimMultiplier = 0.8, Recovery = 0.55, RecoverySpeed = 5 },
		Sounds = { Fire = "ShotgunFire", Empty = "DryFire", Reload = "ShellInsert", Pump = "ShotgunPump" },

		AmmoOrder = { "Buckshot", "Slug", "Beanbag" },
		DefaultAmmo = "Buckshot",
		AmmoTypes = {
			-- 00 buck: nine pellets. Brutal up close, falls apart at range, a vest stops it.
			Buckshot = {
				Code = "B",
				Label = "BUCK",
				Pellets = 9,
				PelletSpread = 2.4, -- degrees: the cone the pellets spread over
				Damage = 13, -- per pellet
				Range = 260,
				Falloff = { Start = 25, End = 120, MinMultiplier = 0.3 },
				ArmorPenetration = 0.03,
				PenetrationPower = 0.35, -- glass and thin boards only
				BleedChance = 0.4,
				MuzzleVelocity = 1150,
				Drag = 1.1,
				Reserve = 24,
				ShellColor = Color3.fromRGB(170, 30, 30),
			},
			-- rifled slug: one heavy 1 oz projectile, good to ~100 studs, some penetration
			Slug = {
				Code = "S",
				Label = "SLUG",
				Pellets = 1,
				PelletSpread = 0,
				Damage = 80,
				Range = 500,
				Falloff = { Start = 60, End = 300, MinMultiplier = 0.55 },
				ArmorPenetration = 0.3,
				PenetrationPower = 1.6,
				BleedChance = 0.6,
				MuzzleVelocity = 1050,
				Drag = 0.55,
				Reserve = 10,
				ShellColor = Color3.fromRGB(40, 90, 50),
			},
			-- less-lethal beanbag: slow, blunt, no penetration, knocks people down
			Beanbag = {
				Code = "G",
				Label = "BEANBAG",
				DamageType = "Beanbag",
				Pellets = 1,
				PelletSpread = 0,
				Damage = 22,
				Range = 180,
				Falloff = { Start = 15, End = 60, MinMultiplier = 0.5 },
				ArmorPenetration = 0,
				PenetrationPower = 0,
				BleedChance = 0,
				MuzzleVelocity = 420,
				Drag = 0.9,
				FlashSize = 0.6,
				RecoilScale = 0.5, -- a light load
				Reserve = 10,
				ShellColor = Color3.fromRGB(230, 140, 30),
				Sounds = { Fire = "BeanbagFire", Empty = "DryFire", Reload = "ShellInsert", Pump = "ShotgunPump" },
			},
		},
	},
	--[[
		X26-style taser. Fires two barbed probes on wires (the bottom probe angles 8 deg down,
		so the spread grows with range). Both probes have to land on the same person to close the
		circuit: then they lock up for one 5 s cycle (ragdoll, twitching, no damage).
		Probes don't get through a vest or helmet (the barbs are 9 mm long and can't reach skin
		through soft armor), so against an armored target aim for the arms, legs or hips below it.
		One cartridge, then R to put a new one in. The battery needs CycleTime between shots.
	]]
	Taser = {
		DisplayName = "X26 Taser",
		FireMode = "Semi",
		Taser = true,
		RPM = 12, -- one 5 s cycle per shot
		RateBurstAllowance = 1,
		Range = 15, -- wire length
		ProbeSpeed = 180, -- studs/s (only for how fast the wires reach out)
		ProbeAngle = 8, -- degrees between the two probes
		CycleTime = 5, -- battery: one cycle, then it can fire again
		KnockdownTime = 5, -- how long the target is locked up
		MuzzleVelocity = 180,
		Drag = 0,
		ZeroDistance = 0,
		Damage = 0,

		MagSize = 1, -- one cartridge
		ReserveAmmo = 3, -- spare cartridges
		ReloadTime = 2,

		HipSpread = 1.5,
		AimSpread = 0.3,
		MoveSpreadMultiplier = 1.5,
		AirSpreadMultiplier = 3,
		AimFOV = 62,
		AimSensitivity = 0.8,
		Sway = 0.15,
		FlashSize = 0,

		Recoil = { Vertical = 0.6, Horizontal = 0.2, AimMultiplier = 0.8, Recovery = 0.8, RecoverySpeed = 10 },
		Sounds = { Fire = "TaserFire", Empty = "DryFire", Reload = "ReloadPistol", Crackle = "TaserCrackle" },
	},
}

---------------------------------------------------------------------
-- Melee
---------------------------------------------------------------------
Config.Melee = {
	Bat = {
		DisplayName = "Baseball Bat",
		DamageType = "Blunt",
		Damage = 32,
		Range = 6.5,
		Cooldown = 0.85,
		ArmorPenetration = 0.3,
		Sounds = { Swing = "MeleeSwing", Hit = "BluntHit" },
	},
	Knife = {
		DisplayName = "Combat Knife",
		DamageType = "Sharp",
		Damage = 28,
		Range = 4.5,
		Cooldown = 0.45,
		ArmorPenetration = 0.1,
		Sounds = { Swing = "MeleeSwing", Hit = "KnifeHit" },
	},
}

---------------------------------------------------------------------
-- Throwables
-- Behavior: "Impact" (bounces, hurts on contact), "Shatter" (breaks on first contact),
--           "Fuse" (explodes after FuseTime), "Molotov" (shatters into fire)
---------------------------------------------------------------------
Config.Throwables = {
	Rock = {
		DisplayName = "Rock",
		Behavior = "Impact",
		Count = 3,
		ThrowSpeed = 85,
		Cooldown = 0.7,
		DamageType = "Blunt",
		Damage = 22,
		MinDamageSpeed = 25, -- slower than this = no damage (rolling rock)
		Size = Vector3.new(0.7, 0.6, 0.7),
		Color = Color3.fromRGB(110, 105, 100),
		Material = Enum.Material.Slate,
	},
	Bottle = {
		DisplayName = "Glass Bottle",
		Behavior = "Shatter",
		Count = 2,
		ThrowSpeed = 75,
		Cooldown = 0.7,
		DamageType = "Blunt",
		Damage = 8, -- the impact
		CutDamage = 14, -- broken glass on a direct hit (Sharp damage, causes bleeding)
		Size = Vector3.new(0.4, 1.1, 0.4),
		Color = Color3.fromRGB(70, 120, 60),
		Material = Enum.Material.Glass,
	},
	Grenade = {
		DisplayName = "M67 Frag Grenade",
		Behavior = "Fuse",
		Count = 2,
		ThrowSpeed = 70,
		Cooldown = 1,
		FuseTime = 3.5,
		Radius = 24,
		LethalRadius = 4, -- inside this = no survival
		MaxDamage = 140, -- spread across fragments, falls off with distance
		Fragments = 5,
		KnockdownRadius = 10,
		ArmorPenetration = 0.3,
		Size = Vector3.new(0.6, 0.8, 0.6),
		Color = Color3.fromRGB(70, 80, 50),
		Material = Enum.Material.Metal,
	},
	Molotov = {
		DisplayName = "Molotov",
		Behavior = "Molotov",
		Count = 2,
		ThrowSpeed = 70,
		Cooldown = 1,
		FireRadius = 9,
		PatchSpacing = 2.5,
		FireDuration = 14,
		BurnDamagePerSecond = 10,
		Size = Vector3.new(0.45, 1.2, 0.45),
		Color = Color3.fromRGB(150, 90, 40),
		Material = Enum.Material.Glass,
	},

}

-- shotgun shell types fall back to their gun's fields (MuzzleVelocity, Recoil, Sounds...)
for _, weapon in Config.Weapons do
	if weapon.AmmoTypes then
		for name, ammo in weapon.AmmoTypes do
			ammo.Name = name
			setmetatable(ammo, { __index = weapon })
		end
	end
end

-- the gun with its suppressor on (cached): faster round, less flash, quieter sound
local suppressedCache = {}
function Config.SuppressedWeapon(name: string)
	local weapon = Config.Weapons[name]
	local sup = Config.Stealth.Suppressors[name]
	if not weapon or not sup then
		return weapon
	end
	local cached = suppressedCache[name]
	if not cached then
		local sounds = table.clone(weapon.Sounds)
		sounds.Fire = sup.Sound
		cached = setmetatable({
			MuzzleVelocity = weapon.MuzzleVelocity * sup.Velocity,
			FlashSize = (weapon.FlashSize or 1) * sup.Flash,
			Sounds = sounds,
			Suppressed = true,
		}, { __index = weapon })
		suppressedCache[name] = cached
	end
	return cached
end

-- ammo type from a shell code ("B" / "S" / "G")
function Config.AmmoByCode(weapon, code: string?)
	if not weapon.AmmoTypes or not code then
		return nil
	end
	for _, ammo in weapon.AmmoTypes do
		if ammo.Code == code then
			return ammo
		end
	end
	return nil
end

---------------------------------------------------------------------
-- the game's overrides (ReplicatedStorage.GameConfig), merged on top of the defaults above
---------------------------------------------------------------------
local function isList(t: any): boolean
	return type(t) == "table" and (#t > 0 or next(t) == nil)
end

local function merge(base: { [any]: any }, over: { [any]: any })
	for k, v in over do
		if type(v) == "table" and type(base[k]) == "table" and not isList(v) and not isList(base[k]) then
			merge(base[k], v)
		else
			base[k] = v
		end
	end
end
Config.Merge = merge

do
	local ReplicatedStorage = game:GetService("ReplicatedStorage")
	local module = ReplicatedStorage:FindFirstChild("GameConfig") or ReplicatedStorage:WaitForChild("GameConfig", 10)
	if module and module:IsA("ModuleScript") then
		local ok, over = pcall(require, module)
		if ok and type(over) == "table" then
			merge(Config, over)
		else
			warn("[Config] GameConfig failed to load: " .. tostring(over))
		end
	else
		warn("[Config] no ReplicatedStorage.GameConfig: running on core defaults")
	end
	Config.Objective.Enabled = Config.Game.Features.Extraction == true

	-- only weapons this game has can be picked in the loadout
	local has = {}
	for _, name in Config.Game.Weapons do
		if Config.Tools[name] then
			has[name] = true
		else
			warn("[Config] Game.Weapons: no Config.Tools entry for " .. tostring(name))
		end
	end
	local L = Config.Loadout
	for _, key in { "Primary", "Secondary", "Melee", "Utility" } do
		local kept = {}
		for _, name in L[key] do
			if has[name] then
				table.insert(kept, name)
			end
		end
		L[key] = kept
	end
	for _, key in { "Primary", "Secondary", "Melee" } do
		if not has[L.Default[key]] then
			L.Default[key] = L[key][1] or ""
		end
	end
	local util = {}
	for _, name in L.Default.Utility do
		if has[name] then
			table.insert(util, name)
		end
	end
	L.Default.Utility = util
end

return Config
