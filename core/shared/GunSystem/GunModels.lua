--[[
	GunSystem / GunModels (server builds, everyone sees)
	Detailed gun models made from parts, welded to the Tool's (invisible) Handle.

	Coordinates are in the Handle's space, measured in studs:
	  origin = where the hand grips, -Z = toward the muzzle, +Y = up, +X = right.
	Each gun also gets an Attachment named "Muzzle" at the barrel tip (used by the
	muzzle flash and smoke).

	Melee weapons and throwables have models here too, so every tool looks like the real thing.
	Each recipe also says where your eye goes to look down the sights ("Aim") and where the
	other hand holds it ("LeftHand"). The first-person Viewmodel uses these.

	To use your own mesh model later: delete the generated "GunModel" folder's recipe here,
	put your model parts in the Tool, weld them to Handle, and add a "Muzzle" attachment.
]]

local Config = require(script.Parent.Config)

local GunModels = {}

---------------------------------------------------------------------
-- palette
---------------------------------------------------------------------
local BLACK_METAL = { Color3.fromRGB(46, 46, 49), Enum.Material.Metal }
local DARK_METAL = { Color3.fromRGB(26, 26, 28), Enum.Material.Metal }
local POLYMER = { Color3.fromRGB(62, 62, 60), Enum.Material.SmoothPlastic }
local GRIP_TEXTURE = { Color3.fromRGB(54, 54, 52), Enum.Material.Fabric }
local BORE = { Color3.fromRGB(8, 8, 8), Enum.Material.SmoothPlastic }
local GLASS_RED = { Color3.fromRGB(160, 40, 40), Enum.Material.Glass }
local GLASS_BLUE = { Color3.fromRGB(70, 110, 140), Enum.Material.Glass }
local OD_GREEN = { Color3.fromRGB(78, 84, 62), Enum.Material.SmoothPlastic }
local RUBBER = { Color3.fromRGB(18, 18, 18), Enum.Material.Rubber }
local BRASS = { Color3.fromRGB(180, 140, 70), Enum.Material.Metal }
local STEEL = { Color3.fromRGB(150, 152, 156), Enum.Material.Metal }
local WOOD = { Color3.fromRGB(176, 128, 78), Enum.Material.Wood }
local DARK_WOOD = { Color3.fromRGB(110, 74, 44), Enum.Material.Wood }
local TAPE = { Color3.fromRGB(30, 30, 32), Enum.Material.Fabric }
local ROCK = { Color3.fromRGB(112, 106, 98), Enum.Material.Slate }
local ROCK_DARK = { Color3.fromRGB(88, 84, 78), Enum.Material.Slate }
local BOTTLE_GREEN = { Color3.fromRGB(60, 110, 55), Enum.Material.Glass }
local BOTTLE_AMBER = { Color3.fromRGB(150, 90, 35), Enum.Material.Glass }
local FUEL = { Color3.fromRGB(205, 140, 40), Enum.Material.SmoothPlastic }
local RAG = { Color3.fromRGB(205, 195, 170), Enum.Material.Fabric }
local GRENADE_GREEN = { Color3.fromRGB(70, 78, 52), Enum.Material.SmoothPlastic }
local RED_DOT = { Color3.fromRGB(255, 30, 30), Enum.Material.Neon }
local MATTE_BLACK = { Color3.fromRGB(38, 38, 40), Enum.Material.SmoothPlastic } -- anodised / Cerakote finish
local GLASS_AMBER = { Color3.fromRGB(190, 120, 60), Enum.Material.Glass } -- objective lens coating
local WHITE_DOT = { Color3.fromRGB(240, 240, 235), Enum.Material.Neon }

---------------------------------------------------------------------
-- part helpers
---------------------------------------------------------------------
type Spec = {
	Name: string,
	Shape: string?, -- "Block" (default) | "Cylinder" | "Ball" | "Wedge"
	Size: Vector3,
	CFrame: CFrame,
	Look: { any },
	Transparency: number?,
	Reflectance: number?,
	ViewOnly: boolean?, -- only on the first-person model (e.g. the red dot's reticle)
	Lens: boolean?, -- glass you look through: almost clear in first person
	Tube: boolean?, -- a sight body you look THROUGH: built hollow in first person
	Pump: boolean?, -- part of a pump-action forend (slides in first person)
	TubeSegments: number?, -- Tube: how many wall strips (more = rounder)
	Reticle: { [string]: any }?, -- first person only: an invisible plane with a crisp, glowing
	-- reticle drawn on it (see addReticle): { Dot = diameter, Ring = diameter, RingWidth, Ticks, Color }
	Template: BasePart?, -- imported mesh: the kit's part is cloned (mesh and all) instead of built
	MeshScale: number?, -- Template: how much the mesh is shrunk / grown
	Moving: string?, -- "Slide" | "Mag": animated by the first-person Viewmodel
}

-- what the Viewmodel needs to hold and aim the thing (handle space, origin = right hand grip)
export type Info = {
	Kind: string, -- "Gun" | "Melee" | "Throwable"
	Aim: Vector3?, -- where your eye sits when aiming down the sights
	LeftHand: Vector3?, -- where the support hand holds it (nil = one-handed)
	Mag: Vector3?, -- where the support hand goes during a reload
	Bolt: Vector3?, -- bolt knob (bolt-action rifles)
	Pump: Vector3?, -- pump-action: where the support hand rides; parts flagged Pump slide back
	PumpTravel: number?, -- how far the pump slides back (studs, +Z)
	Slide: { Travel: number }?, -- pistol: parts flagged Moving = "Slide" cycle back on each shot
	MagAxis: Vector3?, -- the way the magazine drops out of the grip (parts flagged Moving = "Mag")
}

local function rad(d: number): number
	return math.rad(d)
end

-- a cylinder whose length runs along Z (forward/back), centred at (x, y, z)
local function zCyl(name: string, length: number, diameter: number, x: number, y: number, z: number, look): Spec
	return {
		Name = name,
		Shape = "Cylinder",
		Size = Vector3.new(length, diameter, diameter),
		CFrame = CFrame.new(x, y, z) * CFrame.Angles(0, rad(90), 0),
		Look = look,
	}
end

-- a cylinder whose length runs along Y (up/down)
local function yCyl(name: string, length: number, diameter: number, x: number, y: number, z: number, look): Spec
	return {
		Name = name,
		Shape = "Cylinder",
		Size = Vector3.new(length, diameter, diameter),
		CFrame = CFrame.new(x, y, z) * CFrame.Angles(0, 0, rad(90)),
		Look = look,
	}
end

-- a cylinder whose length runs along X (side to side)
local function xCyl(name: string, length: number, diameter: number, x: number, y: number, z: number, look): Spec
	return { Name = name, Shape = "Cylinder", Size = Vector3.new(length, diameter, diameter), CFrame = CFrame.new(x, y, z), Look = look }
end

local function box(name: string, sx: number, sy: number, sz: number, x: number, y: number, z: number, look, tiltDeg: number?): Spec
	local cf = CFrame.new(x, y, z)
	if tiltDeg then
		cf *= CFrame.Angles(rad(tiltDeg), 0, 0) -- positive tips the top backward
	end
	return { Name = name, Size = Vector3.new(sx, sy, sz), CFrame = cf, Look = look }
end

local function ball(name: string, d: number, x: number, y: number, z: number, look): Spec
	return { Name = name, Shape = "Ball", Size = Vector3.new(d, d, d), CFrame = CFrame.new(x, y, z), Look = look }
end

-- a ring in the XY plane (facing the shooter), built from short straight segments
local function ring(list: { Spec }, name: string, cx: number, cy: number, z: number, rInner: number, rOuter: number,
	depth: number, segments: number, look, fromDeg: number?, toDeg: number?)
	local a0, a1 = rad(fromDeg or 0), rad(toDeg or 360)
	local rMid = (rInner + rOuter) / 2
	local span = (a1 - a0) / segments
	local width = 2 * rOuter * math.tan(span / 2) * 1.02 -- wide enough to close the outer edge (the inner overlap is hidden)
	for i = 0, segments - 1 do
		local a = a0 + span * (i + 0.5)
		table.insert(list, {
			Name = name,
			Size = Vector3.new(rOuter - rInner, width, depth),
			CFrame = CFrame.new(cx + math.cos(a) * rMid, cy + math.sin(a) * rMid, z) * CFrame.Angles(0, 0, a),
			Look = look,
		})
	end
end

-- picatinny-style rail: a strip plus evenly spaced teeth
local function rail(list: { Spec }, name: string, length: number, x: number, y: number, z: number, width: number, sideways: boolean?)
	if sideways then
		table.insert(list, box(name, 0.03, 0.07, length, x, y, z, DARK_METAL))
	else
		table.insert(list, box(name, width, 0.03, length, x, y, z, DARK_METAL))
	end
	local teeth = math.floor(length / 0.085)
	for i = 0, teeth - 1 do
		local tz = z - length / 2 + 0.04 + i * 0.085
		if sideways then
			table.insert(list, box(name .. "Tooth", 0.025, 0.08, 0.035, x + (if x > 0 then 0.015 else -0.015), y, tz, DARK_METAL))
		else
			table.insert(list, box(name .. "Tooth", width + 0.02, 0.025, 0.035, x, y + 0.025, tz, DARK_METAL))
		end
	end
end

---------------------------------------------------------------------
-- M4A1 with red dot
---------------------------------------------------------------------
type Att = { [string]: string }

local function m4(att: Att?): ({ Spec }, Vector3?, Info)
	att = att or {}
	local optic = att.Optic or "Iron"
	local muzzleDevice = att.Muzzle or "FlashHider"
	local underbarrel = att.Underbarrel or "None"
	local p: { Spec } = {}
	local boreY = 0.47

	-- lower receiver, magwell, pistol grip, trigger group
	table.insert(p, box("LowerReceiver", 0.15, 0.2, 0.78, 0, 0.3, -0.16, BLACK_METAL))
	table.insert(p, box("Magwell", 0.16, 0.2, 0.26, 0, 0.16, -0.42, BLACK_METAL))
	table.insert(p, box("PistolGrip", 0.13, 0.44, 0.19, 0, 0.0, 0.07, GRIP_TEXTURE, -20))
	table.insert(p, box("GripBack", 0.135, 0.3, 0.05, 0, 0.02, 0.17, POLYMER, -20))
	table.insert(p, box("TriggerGuard", 0.04, 0.025, 0.3, 0, 0.13, -0.15, BLACK_METAL))
	table.insert(p, box("TriggerGuardFront", 0.04, 0.12, 0.025, 0, 0.18, -0.3, BLACK_METAL))
	table.insert(p, box("Trigger", 0.025, 0.1, 0.03, 0, 0.18, -0.1, DARK_METAL, 15))
	table.insert(p, xCyl("SafetySelector", 0.18, 0.05, 0, 0.3, 0.06, DARK_METAL))
	table.insert(p, box("MagRelease", 0.17, 0.04, 0.04, 0, 0.27, -0.27, DARK_METAL))
	table.insert(p, box("BoltCatch", 0.17, 0.08, 0.03, 0, 0.32, -0.02, DARK_METAL))

	-- curved 30-round magazine: it sweeps FORWARD (toward the muzzle) as it goes down,
	-- like a real STANAG mag (positive tilt = top back, bottom forward)
	table.insert(p, box("MagUpper", 0.11, 0.34, 0.22, 0, -0.07, -0.44, POLYMER, 6))
	table.insert(p, box("MagLower", 0.11, 0.26, 0.21, 0, -0.34, -0.5, POLYMER, 18))
	table.insert(p, box("MagBase", 0.13, 0.05, 0.24, 0, -0.475, -0.555, RUBBER, 18))
	for i = 0, 2 do
		table.insert(p, box("MagRib", 0.115, 0.012, 0.2, 0, 0.0 - i * 0.1, -0.44 - i * 0.008, DARK_METAL, 6))
	end

	-- upper receiver, ejection port, forward assist, charging handle
	table.insert(p, box("UpperReceiver", 0.16, 0.18, 0.86, 0, boreY, -0.16, BLACK_METAL))
	table.insert(p, box("EjectionPort", 0.012, 0.07, 0.22, 0.083, boreY, -0.12, DARK_METAL))
	table.insert(p, box("BrassDeflector", 0.05, 0.08, 0.06, 0.09, boreY + 0.03, 0.04, BLACK_METAL))
	table.insert(p, xCyl("ForwardAssist", 0.1, 0.06, 0.11, boreY + 0.02, 0.12, DARK_METAL))
	table.insert(p, box("ChargingHandle", 0.2, 0.035, 0.07, 0, boreY + 0.08, 0.3, DARK_METAL))
	rail(p, "TopRail", 0.82, 0, boreY + 0.105, -0.16, 0.11)

	-- free-float handguard with rails
	table.insert(p, box("Handguard", 0.19, 0.2, 0.9, 0, boreY - 0.01, -1.04, POLYMER))
	rail(p, "HandguardTopRail", 0.86, 0, boreY + 0.105, -1.04, 0.11)
	rail(p, "HandguardSideRailR", 0.4, 0.1, boreY - 0.01, -1.2, 0, true)
	rail(p, "HandguardSideRailL", 0.4, -0.1, boreY - 0.01, -1.2, 0, true)
	rail(p, "HandguardBottomRail", 0.5, 0, boreY - 0.125, -1.15, 0.1)
	for i = 0, 3 do
		table.insert(p, box("Vent", 0.195, 0.04, 0.09, 0, boreY - 0.01, -0.72 - i * 0.18, DARK_METAL))
	end
	table.insert(p, box("BarrelNut", 0.17, 0.17, 0.05, 0, boreY - 0.01, -0.6, DARK_METAL))

	-- barrel, gas block, flip-up front sight, flash hider
	table.insert(p, zCyl("Barrel", 0.6, 0.065, 0, boreY - 0.01, -1.78, DARK_METAL))
	table.insert(p, box("GasBlock", 0.09, 0.1, 0.08, 0, boreY + 0.02, -1.55, BLACK_METAL))
	local muzzleZ = -2.28
	if muzzleDevice == "Compensator" then
		-- a stubby brake with big ports on top and both sides
		table.insert(p, zCyl("Compensator", 0.26, 0.105, 0, boreY - 0.01, -2.19, BLACK_METAL))
		for i = 0, 2 do
			local z = -2.12 - i * 0.07
			table.insert(p, box("CompPortTop", 0.05, 0.012, 0.035, 0, boreY + 0.043, z, BORE))
			table.insert(p, box("CompPortR", 0.012, 0.045, 0.035, 0.053, boreY - 0.01, z, BORE))
			table.insert(p, box("CompPortL", 0.012, 0.045, 0.035, -0.053, boreY - 0.01, z, BORE))
		end
		table.insert(p, zCyl("Bore", 0.02, 0.04, 0, boreY - 0.01, -2.315, BORE))
		muzzleZ = -2.33
	else
		-- flash hider (a suppressor screws onto it)
		table.insert(p, zCyl("FlashHider", 0.2, 0.095, 0, boreY - 0.01, -2.16, BLACK_METAL))
		for i = 0, 2 do
			local a = rad(i * 120 + 30)
			table.insert(p, {
				Name = "FlashHiderSlot",
				Size = Vector3.new(0.012, 0.03, 0.12),
				CFrame = CFrame.new(0, boreY - 0.01, -2.19) * CFrame.Angles(0, 0, a) * CFrame.new(0, 0.045, 0),
				Look = BORE,
			})
		end
		table.insert(p, zCyl("Bore", 0.02, 0.04, 0, boreY - 0.01, -2.265, BORE))
	end

	-- sights on the receiver rail (LOADOUT: Optic)
	local dotY = boreY + 0.27
	local aim = Vector3.new(0, dotY, 0.3) -- eye a little behind the sight
	if optic == "RedDot" then
		-- Aimpoint T-2-style micro red dot on a lever-lock mount (sight axis = dotY)
		local z0 = -0.24 -- middle of the sight
		table.insert(p, box("OpticMount", 0.125, 0.05, 0.24, 0, boreY + 0.13, z0, DARK_METAL))
		table.insert(p, box("OpticRiser", 0.09, 0.09, 0.17, 0, boreY + 0.19, z0, DARK_METAL))
		table.insert(p, box("MountLever", 0.02, 0.035, 0.12, 0.07, boreY + 0.13, z0 + 0.02, BLACK_METAL, -8))
		table.insert(p, xCyl("MountLeverPivot", 0.025, 0.03, 0.07, boreY + 0.13, z0 - 0.05, STEEL))
		local tube = zCyl("OpticBody", 0.3, 0.175, 0, dotY, z0, MATTE_BLACK)
		tube.Tube = true
		tube.TubeSegments = 40
		table.insert(p, tube)
		local hoodF = zCyl("OpticHoodFront", 0.05, 0.19, 0, dotY, z0 - 0.165, MATTE_BLACK)
		hoodF.Tube = true
		hoodF.TubeSegments = 40
		table.insert(p, hoodF)
		local hoodR = zCyl("OpticHoodRear", 0.04, 0.185, 0, dotY, z0 + 0.16, MATTE_BLACK)
		hoodR.Tube = true
		hoodR.TubeSegments = 40
		table.insert(p, hoodR)
		-- the dot projector housing ridge on top, turrets with knurled caps, brightness dial
		table.insert(p, box("OpticSaddle", 0.11, 0.05, 0.13, 0, dotY + 0.085, z0 + 0.01, MATTE_BLACK))
		table.insert(p, yCyl("ElevationCap", 0.05, 0.07, 0, dotY + 0.125, z0 + 0.01, MATTE_BLACK))
		table.insert(p, xCyl("WindageCap", 0.05, 0.07, 0.11, dotY, z0 + 0.01, MATTE_BLACK))
		table.insert(p, xCyl("BrightnessDial", 0.06, 0.085, -0.115, dotY - 0.01, z0 + 0.03, MATTE_BLACK))
		for i = 0, 7 do
			local a = i / 8 * math.pi * 2
			table.insert(p, box("DialKnurl", 0.058, 0.008, 0.008, -0.115, dotY - 0.01 + math.sin(a) * 0.043, z0 + 0.03 + math.cos(a) * 0.043, DARK_METAL))
		end
		-- flip caps, open: the front one stands up, the rear one hangs off to the left
		table.insert(p, box("CapHingeF", 0.04, 0.02, 0.03, 0, dotY + 0.1, z0 - 0.17, RUBBER))
		table.insert(p, { Name = "LensCapFront", Shape = "Cylinder", Size = Vector3.new(0.02, 0.2, 0.2),
			CFrame = CFrame.new(0, dotY + 0.19, z0 - 0.2) * CFrame.Angles(0, rad(90), 0) * CFrame.Angles(0, 0, rad(-15)), Look = RUBBER })
		table.insert(p, { Name = "LensCapRear", Shape = "Cylinder", Size = Vector3.new(0.02, 0.19, 0.19),
			CFrame = CFrame.new(-0.17, dotY - 0.02, z0 + 0.2) * CFrame.Angles(0, rad(15), 0), Look = RUBBER })
		-- lenses: amber-coated objective, clear ocular
		local lensF = zCyl("OpticLensFront", 0.008, 0.16, 0, dotY, z0 - 0.15, GLASS_AMBER)
		lensF.Lens = true
		table.insert(p, lensF)
		local lensR = zCyl("OpticLensRear", 0.008, 0.155, 0, dotY, z0 + 0.15, GLASS_BLUE)
		lensR.Lens = true
		table.insert(p, lensR)
		-- 2 MOA-ish dot, drawn crisp with a soft glow (first person only)
		table.insert(p, { Name = "Reticle", Size = Vector3.new(0.04, 0.04, 0.001), CFrame = CFrame.new(0, dotY, z0 - 0.05),
			Look = RED_DOT, ViewOnly = true, Reticle = { Dot = 0.0055, Color = Color3.fromRGB(255, 45, 35) } })
	elseif optic == "Holo" then
		-- EOTech EXPS3-style holographic sight: a window under an arched hood, controls on the
		-- left, QD lever on the right. Window centre ~ dotY.
		local zF, zR = -0.44, -0.2 -- hood front / rear
		aim = Vector3.new(0, dotY, 0.16) -- a holo is used with the eye closer, the window filling more of the view
		local zc = (zF + zR) / 2
		local len = zR - zF
		local baseTop = boreY + 0.17
		table.insert(p, box("OpticMount", 0.13, 0.05, 0.42, 0, boreY + 0.13, -0.27, DARK_METAL))
		table.insert(p, box("QDLever", 0.02, 0.04, 0.16, 0.075, boreY + 0.13, -0.27, BLACK_METAL, 6))
		table.insert(p, box("HoloBody", 0.14, 0.05, len, 0, baseTop + 0.0, zc, MATTE_BLACK))
		-- battery cap on the right, under the window
		table.insert(p, xCyl("BatteryCap", 0.03, 0.06, 0.08, baseTop, zc - 0.04, MATTE_BLACK))
		-- controls block at the back, below the sight line, with two rubber buttons on the left
		table.insert(p, box("ControlBlock", 0.13, 0.035, 0.09, 0, baseTop - 0.005, zR + 0.04, MATTE_BLACK))
		table.insert(p, box("ButtonUp", 0.012, 0.025, 0.025, -0.07, baseTop + 0.01, zR + 0.02, RUBBER))
		table.insert(p, box("ButtonDown", 0.012, 0.025, 0.025, -0.07, baseTop + 0.01, zR + 0.055, RUBBER))
		-- window: straight sides, arched top (radius 0.065 about archY)
		local halfW = 0.065
		local sill = baseTop + 0.025
		local archY = dotY + 0.035
		local wall = 0.016
		local sideH = archY - sill
		table.insert(p, box("HoodSideL", wall, sideH, len, -halfW - wall / 2, sill + sideH / 2, zc, MATTE_BLACK))
		table.insert(p, box("HoodSideR", wall, sideH, len, halfW + wall / 2, sill + sideH / 2, zc, MATTE_BLACK))
		ring(p, "HoodRoof", 0, archY, zc, halfW, halfW + wall, len, 16, MATTE_BLACK, 0, 180)
		-- thicker lips around the front and rear openings
		for _, z in { zF + 0.012, zR - 0.012 } do
			ring(p, "HoodLip", 0, archY, z, halfW - 0.004, halfW + wall + 0.004, 0.024, 16, MATTE_BLACK, 0, 180)
			table.insert(p, box("HoodLipL", wall + 0.008, sideH, 0.024, -halfW - wall / 2, sill + sideH / 2, z, MATTE_BLACK))
			table.insert(p, box("HoodLipR", wall + 0.008, sideH, 0.024, halfW + wall / 2, sill + sideH / 2, z, MATTE_BLACK))
		end
		-- glass: blue-tinted rear pane, gold/red-coated front pane (rectangle + arched top)
		for _, g in { { zF + 0.03, GLASS_AMBER, "HoloWindowFront" }, { zR - 0.03, GLASS_BLUE, "HoloWindowRear" } } do
			local rect = box(g[3], halfW * 2, sideH, 0.004, 0, sill + sideH / 2, g[1], g[2])
			rect.Lens = true
			table.insert(p, rect)
			local top = { Name = g[3], Shape = "Cylinder", Size = Vector3.new(0.004, halfW * 2, halfW * 2),
				CFrame = CFrame.new(0, archY, g[1]) * CFrame.Angles(0, rad(90), 0), Look = g[2] }
			top.Lens = true
			table.insert(p, top)
		end
		-- 68 MOA-style ring with a 1 MOA dot and four short ticks
		table.insert(p, { Name = "Reticle", Size = Vector3.new(0.08, 0.08, 0.001), CFrame = CFrame.new(0, dotY, zc),
			Look = RED_DOT, ViewOnly = true,
			Reticle = { Dot = 0.0024, Ring = 0.04, RingWidth = 0.0019, Ticks = 0.0045, Color = Color3.fromRGB(255, 50, 40) } })
	else
		-- iron sights: Magpul-style flip-up rear with a round aperture, A2-style front post
		local sightY = boreY + 0.25
		local zRear = 0.06
		aim = Vector3.new(0, sightY, 0.33)
		table.insert(p, box("RearSightBase", 0.12, 0.045, 0.15, 0, boreY + 0.125, zRear, MATTE_BLACK))
		table.insert(p, box("RearSightBody", 0.1, 0.05, 0.08, 0, boreY + 0.17, zRear, MATTE_BLACK))
		-- protective wings either side of the aperture
		for _, sx in { -1, 1 } do
			table.insert(p, box("RearSightWing", 0.012, 0.1, 0.07, sx * 0.058, sightY - 0.045, zRear, MATTE_BLACK, 0))
		end
		-- the aperture: a thin ring the eye looks through (ghost ring), on a short stem
		ring(p, "RearAperture", 0, sightY, zRear, 0.026, 0.037, 0.016, 48, MATTE_BLACK)
		table.insert(p, box("ApertureStem", 0.03, sightY - 0.038 - (boreY + 0.19), 0.016, 0, (sightY - 0.038 + boreY + 0.19) / 2, zRear, MATTE_BLACK))
		table.insert(p, box("ApertureArmL", 0.022, 0.012, 0.014, -0.044, sightY, zRear, MATTE_BLACK))
		table.insert(p, box("ApertureArmR", 0.022, 0.012, 0.014, 0.044, sightY, zRear, MATTE_BLACK))
		-- windage drum on the right
		table.insert(p, xCyl("WindageDrum", 0.03, 0.045, 0.072, boreY + 0.17, zRear, DARK_METAL))
	end
	-- A2-style front sight (all optics co-witness with it): the post between two protective ears
	local zFront = -1.44
	local postTop = boreY + 0.25
	table.insert(p, box("FrontSightBase", 0.085, 0.045, 0.11, 0, boreY + 0.135, zFront, MATTE_BLACK))
	table.insert(p, box("FrontSightTower", 0.05, postTop - 0.06 - (boreY + 0.155), 0.05, 0, (postTop - 0.06 + boreY + 0.155) / 2, zFront, MATTE_BLACK))
	for _, sx in { -1, 1 } do
		table.insert(p, box("FrontSightEar", 0.014, 0.11, 0.06, sx * 0.047, postTop + 0.012 - 0.055, zFront, MATTE_BLACK))
	end
	table.insert(p, box("FrontSightPost", 0.016, 0.06, 0.016, 0, postTop - 0.03, zFront, MATTE_BLACK))

	-- underbarrel (LOADOUT): the support hand moves to the grip
	local leftHand = Vector3.new(0, boreY - 0.2, -1.12) -- under the handguard
	if underbarrel == "VerticalGrip" then
		table.insert(p, box("GripClamp", 0.1, 0.05, 0.14, 0, boreY - 0.15, -1.2, DARK_METAL))
		table.insert(p, yCyl("VerticalGrip", 0.4, 0.09, 0, boreY - 0.37, -1.2, POLYMER))
		table.insert(p, yCyl("VerticalGripCap", 0.03, 0.1, 0, boreY - 0.585, -1.2, RUBBER))
		leftHand = Vector3.new(0, boreY - 0.33, -1.2)
	elseif underbarrel == "AngledGrip" then
		table.insert(p, box("AngledGrip", 0.09, 0.1, 0.34, 0, boreY - 0.17, -0.88, POLYMER, -22))
		table.insert(p, box("AngledGripClamp", 0.1, 0.04, 0.3, 0, boreY - 0.13, -0.9, DARK_METAL))
		leftHand = Vector3.new(0, boreY - 0.24, -0.92)
	end

	-- buffer tube and collapsible stock
	table.insert(p, zCyl("BufferTube", 0.66, 0.11, 0, boreY - 0.02, 0.56, BLACK_METAL))
	table.insert(p, box("CastleNut", 0.13, 0.13, 0.04, 0, boreY - 0.02, 0.27, DARK_METAL))
	table.insert(p, box("Stock", 0.13, 0.2, 0.46, 0, boreY - 0.06, 0.72, POLYMER))
	table.insert(p, box("StockLower", 0.12, 0.2, 0.3, 0, boreY - 0.2, 0.84, POLYMER, -12))
	table.insert(p, box("ButtPad", 0.14, 0.42, 0.05, 0, boreY - 0.13, 0.98, RUBBER))
	table.insert(p, box("SlingLoop", 0.02, 0.06, 0.08, -0.08, boreY - 0.18, 0.7, DARK_METAL))

	return p, Vector3.new(0, boreY - 0.01, muzzleZ), {
		Kind = "Gun",
		Aim = aim,
		LeftHand = leftHand,
		Mag = Vector3.new(-0.02, -0.3, -0.5),
	}
end

---------------------------------------------------------------------
-- imported mesh models (Config.Models): parts cloned from ReplicatedStorage.GunAssets
---------------------------------------------------------------------
type Import = {
	Path: { string },
	Scale: number,
	Origin: Vector3,
	Parts: { [string]: string },
	Moving: { [string]: string }?,
}

local IMPORTS: { [string]: Import } = {
	-- "GLOCK 17" from the comprehensive gun kit (threaded barrel). Its parts are all called
	-- "Part", so they're picked by mesh id. Origin = our grip point in the kit model's own space
	-- (its bounding box: -Z muzzle, +Y up); Scale fits it to our hands (slide 0.96 -> 0.72 studs).
	-- The kit's weapon light (mesh 3542575260 and its lens) is left off.
	Glock = {
		Path = { "WEAPONS", "SIDEARMS", "GLOCK 17" },
		Scale = 0.752,
		Origin = Vector3.new(0, -0.1, 0.29),
		Parts = {
			["3796267937"] = "Slide",
			["3776340028"] = "Frame",
			["3776342760"] = "Barrel",
			["3776343405"] = "Trigger",
			["3549698593"] = "Mag",
		},
		Moving = { Slide = "Slide", Mag = "Mag" },
	},
}

-- the kit model's parts as specs in our handle space, or nil (not imported / pack missing)
local function importedSpecs(name: string): { Spec }?
	local def = IMPORTS[name]
	local models = Config.Models
	if not def or not (models and models.UseImported) then
		return nil
	end
	local node: Instance? = game:GetService("ReplicatedStorage"):FindFirstChild(models.Folder or "GunAssets")
	for _, step in def.Path do
		node = node and node:FindFirstChild(step)
	end
	if not node or not node:IsA("Model") then
		return nil
	end
	local frame = (node :: Model):GetBoundingBox()
	local s = def.Scale
	local specs: { Spec } = {}
	for _, part in node:GetDescendants() do
		if part:IsA("BasePart") then
			local mesh = part:FindFirstChildOfClass("SpecialMesh")
			local id = mesh and string.match(mesh.MeshId, "%d+$")
			local role = id and def.Parts[id]
			if role then
				local rel = frame:ToObjectSpace(part.CFrame)
				table.insert(specs, {
					Name = role,
					Size = part.Size * s,
					CFrame = CFrame.new((rel.Position - def.Origin) * s) * rel.Rotation,
					Look = { part.Color, part.Material },
					Template = part,
					MeshScale = s,
					Moving = def.Moving and def.Moving[role],
				})
			end
		end
	end
	return if #specs > 0 then specs else nil
end

-- Glock 17
---------------------------------------------------------------------
local function glock(): ({ Spec }, Vector3?, Info)
	local imported = importedSpecs("Glock")
	if imported then
		-- points measured on the kit model (scaled): sight tops (front post and rear blade level)
		-- at 0.39, rear sight 0.12 / front post -0.52, end of the threaded barrel -0.60.
		-- The kit's sights are plain black: add the white three-dot picture (they ride on the slide)
		for _, dot in {
			zCyl("RearSightDotL", 0.003, 0.009, -0.021, 0.378, 0.1385, WHITE_DOT),
			zCyl("RearSightDotR", 0.003, 0.009, 0.021, 0.378, 0.1385, WHITE_DOT),
			zCyl("FrontSightDot", 0.003, 0.0075, 0, 0.379, -0.5005, WHITE_DOT),
		} do
			dot.Moving = "Slide"
			table.insert(imported, dot)
		end
		return imported, Vector3.new(0, 0.322, -0.605), {
			Kind = "Gun",
			Aim = Vector3.new(0, 0.39, 1.35),
			LeftHand = Vector3.new(-0.075, -0.03, 0.03),
			Mag = Vector3.new(-0.05, -0.3, 0.14),
			Slide = { Travel = 0.2 },
			MagAxis = Vector3.new(0, -0.951, 0.309), -- down the grip (about 18 degrees back)
		}
	end
	local p: { Spec } = {}
	local slideY = 0.33

	table.insert(p, box("Grip", 0.12, 0.44, 0.21, 0, 0.0, 0.04, GRIP_TEXTURE, -17))
	table.insert(p, box("GripBackstrap", 0.115, 0.36, 0.04, 0, 0.0, 0.14, POLYMER, -17))
	table.insert(p, box("MagBase", 0.13, 0.04, 0.22, 0, -0.23, 0.1, POLYMER, -17))
	table.insert(p, box("Frame", 0.12, 0.1, 0.58, 0, 0.21, -0.17, POLYMER))
	table.insert(p, box("Beavertail", 0.12, 0.05, 0.08, 0, 0.23, 0.13, POLYMER, 20))
	table.insert(p, box("AccessoryRail", 0.1, 0.03, 0.16, 0, 0.15, -0.36, POLYMER))
	table.insert(p, box("TriggerGuardBottom", 0.045, 0.025, 0.2, 0, 0.115, -0.17, POLYMER))
	table.insert(p, box("TriggerGuardFront", 0.045, 0.1, 0.025, 0, 0.16, -0.27, POLYMER))
	table.insert(p, box("Trigger", 0.025, 0.08, 0.025, 0, 0.17, -0.12, DARK_METAL, 12))
	table.insert(p, box("SlideStop", 0.13, 0.025, 0.06, 0, 0.27, -0.06, DARK_METAL))

	-- slide with serrations, sights and ejection port
	table.insert(p, box("Slide", 0.13, 0.14, 0.72, 0, slideY, -0.17, BLACK_METAL))
	table.insert(p, box("SlideTopFlat", 0.1, 0.01, 0.72, 0, slideY + 0.075, -0.17, DARK_METAL))
	table.insert(p, box("EjectionPort", 0.08, 0.012, 0.15, 0.01, slideY + 0.076, -0.16, BRASS))
	for i = 0, 5 do
		table.insert(p, box("SerrationR", 0.012, 0.1, 0.018, 0.066, slideY, 0.08 + i * 0.026 - 0.065, DARK_METAL))
		table.insert(p, box("SerrationL", 0.012, 0.1, 0.018, -0.066, slideY, 0.08 + i * 0.026 - 0.065, DARK_METAL))
	end
	-- sights: a rear sight with a real notch (two posts) and a front post with a white dot.
	-- The tops of all three sit on one line (sightY): line them up and the bullet goes there.
	local sightY = slideY + 0.1125
	table.insert(p, box("RearSightBase", 0.11, 0.015, 0.03, 0, sightY - 0.037, 0.14, DARK_METAL))
	table.insert(p, box("RearSightL", 0.04, 0.045, 0.03, -0.035, sightY - 0.0225, 0.14, DARK_METAL))
	table.insert(p, box("RearSightR", 0.04, 0.045, 0.03, 0.035, sightY - 0.0225, 0.14, DARK_METAL))
	-- three-dot sights: a white dot either side of the rear notch, one on the front post
	table.insert(p, zCyl("RearSightDotL", 0.004, 0.012, -0.035, sightY - 0.018, 0.124, WHITE_DOT))
	table.insert(p, zCyl("RearSightDotR", 0.004, 0.012, 0.035, sightY - 0.018, 0.124, WHITE_DOT))
	table.insert(p, box("FrontSight", 0.02, 0.045, 0.025, 0, sightY - 0.0225, -0.5, DARK_METAL))
	table.insert(p, zCyl("FrontSightDot", 0.004, 0.011, 0, sightY - 0.014, -0.486, WHITE_DOT))
	table.insert(p, zCyl("Muzzle", 0.02, 0.06, 0, slideY - 0.01, -0.535, BORE))

	return p, Vector3.new(0, slideY - 0.01, -0.56), {
		Kind = "Gun",
		Aim = Vector3.new(0, sightY, 1.35), -- pistol at arm's length
		LeftHand = Vector3.new(-0.075, -0.03, 0.03), -- support hand wrapped round the grip
		Mag = Vector3.new(-0.05, -0.32, 0.1),
	}
end

---------------------------------------------------------------------
-- M24 bolt-action with scope
---------------------------------------------------------------------
local function m24(): ({ Spec }, Vector3?, Info)
	local p: { Spec } = {}
	local boreY = 0.43

	-- stock: grip, forend, buttstock, cheek rest, butt pad
	table.insert(p, box("Grip", 0.15, 0.42, 0.22, 0, 0.0, 0.07, OD_GREEN, -22))
	table.insert(p, box("Wrist", 0.16, 0.2, 0.35, 0, 0.25, 0.18, OD_GREEN, -8))
	table.insert(p, box("Forend", 0.19, 0.2, 1.5, 0, boreY - 0.13, -0.95, OD_GREEN))
	table.insert(p, box("ForendTaper", 0.17, 0.12, 0.35, 0, boreY - 0.17, -1.82, OD_GREEN))
	table.insert(p, box("ActionBed", 0.18, 0.18, 0.7, 0, boreY - 0.13, -0.2, OD_GREEN))
	table.insert(p, box("Buttstock", 0.17, 0.38, 0.75, 0, boreY - 0.21, 0.7, OD_GREEN))
	table.insert(p, box("ButtstockBelly", 0.16, 0.18, 0.5, 0, boreY - 0.45, 0.62, OD_GREEN, -15))
	table.insert(p, box("CheekRest", 0.15, 0.08, 0.42, 0, boreY - 0.0, 0.72, OD_GREEN))
	table.insert(p, box("ButtPad", 0.18, 0.5, 0.06, 0, boreY - 0.27, 1.1, RUBBER))
	table.insert(p, box("TriggerGuard", 0.04, 0.025, 0.28, 0, 0.13, -0.13, DARK_METAL))
	table.insert(p, box("TriggerGuardFront", 0.04, 0.1, 0.025, 0, 0.17, -0.27, DARK_METAL))
	table.insert(p, box("Trigger", 0.025, 0.09, 0.025, 0, 0.18, -0.1, DARK_METAL, 12))
	table.insert(p, box("Floorplate", 0.13, 0.03, 0.36, 0, 0.11, -0.45, DARK_METAL))
	table.insert(p, box("SlingSwivelFront", 0.03, 0.06, 0.06, 0, boreY - 0.26, -1.55, DARK_METAL))

	-- receiver, bolt
	table.insert(p, zCyl("Receiver", 0.78, 0.19, 0, boreY, -0.22, BLACK_METAL))
	table.insert(p, box("EjectionPort", 0.012, 0.08, 0.25, 0.095, boreY + 0.02, -0.2, DARK_METAL))
	table.insert(p, zCyl("BoltShroud", 0.12, 0.15, 0, boreY, 0.22, BLACK_METAL))
	table.insert(p, xCyl("BoltHandle", 0.26, 0.045, 0.15, boreY - 0.02, 0.1, DARK_METAL))
	table.insert(p, ball("BoltKnob", 0.1, 0.29, boreY - 0.05, 0.1, BLACK_METAL))

	-- heavy barrel with crown
	table.insert(p, zCyl("Barrel", 1.95, 0.1, 0, boreY, -1.58, DARK_METAL))
	table.insert(p, zCyl("BarrelTaper", 0.4, 0.13, 0, boreY, -0.75, DARK_METAL))
	table.insert(p, zCyl("Crown", 0.05, 0.11, 0, boreY, -2.58, BLACK_METAL))
	table.insert(p, zCyl("Bore", 0.02, 0.05, 0, boreY, -2.61, BORE))

	-- scope: rings, tube, bells, turrets, lenses
	local scopeY = boreY + 0.33
	table.insert(p, box("ScopeBase", 0.1, 0.06, 0.72, 0, boreY + 0.12, -0.22, DARK_METAL))
	for _, z in { -0.5, 0.06 } do
		table.insert(p, box("RingBase", 0.12, 0.12, 0.08, 0, boreY + 0.2, z, DARK_METAL))
		table.insert(p, zCyl("Ring", 0.08, 0.17, 0, scopeY, z, DARK_METAL))
	end
	table.insert(p, zCyl("ScopeTube", 1.0, 0.13, 0, scopeY, -0.22, BLACK_METAL))
	table.insert(p, zCyl("ObjectiveBell", 0.32, 0.24, 0, scopeY + 0.02, -0.86, BLACK_METAL))
	table.insert(p, zCyl("ObjectiveTaper", 0.14, 0.18, 0, scopeY + 0.01, -0.67, BLACK_METAL))
	local objective = zCyl("ObjectiveLens", 0.01, 0.2, 0, scopeY + 0.02, -1.025, GLASS_BLUE)
	objective.Lens = true
	table.insert(p, objective)
	table.insert(p, zCyl("OcularBell", 0.24, 0.2, 0, scopeY, 0.38, BLACK_METAL))
	table.insert(p, zCyl("EyePiece", 0.06, 0.21, 0, scopeY, 0.52, RUBBER))
	local ocular = zCyl("OcularLens", 0.01, 0.17, 0, scopeY, 0.555, GLASS_BLUE)
	ocular.Lens = true
	table.insert(p, ocular)
	table.insert(p, zCyl("PowerRing", 0.08, 0.17, 0, scopeY, 0.22, DARK_METAL))
	table.insert(p, yCyl("ElevationTurret", 0.14, 0.12, 0, scopeY + 0.12, -0.22, DARK_METAL))
	table.insert(p, yCyl("ElevationCap", 0.03, 0.13, 0, scopeY + 0.2, -0.22, BLACK_METAL))
	table.insert(p, xCyl("WindageTurret", 0.14, 0.12, 0.12, scopeY, -0.22, DARK_METAL))
	table.insert(p, xCyl("ParallaxKnob", 0.1, 0.1, -0.11, scopeY, -0.22, DARK_METAL))

	return p, Vector3.new(0, boreY, -2.63), {
		Kind = "Gun",
		Aim = Vector3.new(0, scopeY, 0.95), -- eye behind the scope's eyepiece
		LeftHand = Vector3.new(0, boreY - 0.32, -1.05), -- under the forend
		Mag = Vector3.new(0.12, boreY + 0.1, -0.2), -- feeding rounds into the open action
		Bolt = Vector3.new(0.29, boreY - 0.05, 0.1),
	}
end


---------------------------------------------------------------------
-- Remington 870-style pump shotgun (walnut furniture, blued steel, brass bead)
---------------------------------------------------------------------
local function r870(): ({ Spec }, Vector3?, Info)
	local p: { Spec } = {}
	local boreY = 0.42
	local barrelY = boreY + 0.04
	local tubeY = boreY - 0.13
	local pumpZ = -1.18

	local function pump(spec: Spec): Spec
		spec.Pump = true
		return spec
	end
	-- a cylinder along Z, pitched up by `pitch` degrees (positive lifts the front end)
	local function tz(name: string, length: number, d: number, x: number, y: number, z: number, pitch: number, look): Spec
		return {
			Name = name,
			Shape = "Cylinder",
			Size = Vector3.new(length, d, d),
			CFrame = CFrame.new(x, y, z) * CFrame.Angles(rad(pitch), 0, 0) * CFrame.Angles(0, rad(90), 0),
			Look = look,
		}
	end
	-- a wedge with a flat top whose underside slopes down toward the back (+Z)
	local function belly(name: string, sx: number, sy: number, sz: number, x: number, topY: number, z: number, look): Spec
		return {
			Name = name,
			Shape = "Wedge",
			Size = Vector3.new(sx, sy, sz),
			CFrame = CFrame.new(x, topY - sy / 2, z) * CFrame.Angles(0, 0, math.pi),
			Look = look,
		}
	end

	-- walnut stock: round pistol grip, wrist, buttstock tapering down to the pad, rounded comb
	table.insert(p, tz("Grip", 0.44, 0.17, 0, 0.03, 0.12, 56, WOOD))
	table.insert(p, tz("GripCap", 0.04, 0.175, 0, -0.15, 0.24, 56, DARK_WOOD))
	table.insert(p, ball("GripBack", 0.17, 0, 0.2, 0.02, WOOD))
	-- web joining the back of the grip into the stock's underside (the curve of a pistol-grip stock)
	table.insert(p, {
		Name = "GripWeb",
		Shape = "Wedge",
		Size = Vector3.new(0.155, 0.3, 0.42),
		CFrame = CFrame.new(0, 0.2 - 0.15, 0.42) * CFrame.Angles(0, math.pi, math.pi),
		Look = WOOD,
	})
	table.insert(p, box("Wrist", 0.15, 0.2, 0.46, 0, 0.3, 0.34, WOOD, -6))
	table.insert(p, tz("WristTop", 0.46, 0.15, 0, 0.39, 0.34, -6, WOOD))
	table.insert(p, box("Butt", 0.16, 0.26, 0.84, 0, 0.3, 0.93, WOOD))
	table.insert(p, belly("ButtBelly", 0.16, 0.3, 0.82, 0, 0.175, 0.94, WOOD))
	table.insert(p, tz("Comb", 0.84, 0.16, 0, 0.42, 0.93, 1.5, WOOD))
	table.insert(p, tz("CombBlend", 0.3, 0.155, 0, 0.405, 0.55, -4, WOOD))
	table.insert(p, box("PadSpacer", 0.165, 0.6, 0.015, 0, 0.14, 1.355, { Color3.fromRGB(235, 235, 230), Enum.Material.SmoothPlastic }))
	table.insert(p, box("RecoilPad", 0.17, 0.6, 0.07, 0, 0.14, 1.4, RUBBER))
	table.insert(p, xCyl("PadTop", 0.17, 0.07, 0, 0.44, 1.4, RUBBER))
	table.insert(p, xCyl("PadToe", 0.17, 0.07, 0, -0.16, 1.4, RUBBER))
	table.insert(p, tz("SlingStud", 0.06, 0.035, 0, -0.07, 1.12, 90, STEEL))

	-- receiver: round-topped blued steel, ejection port right, loading port underneath
	table.insert(p, box("Receiver", 0.19, 0.22, 0.95, 0, boreY - 0.07, -0.31, BLACK_METAL))
	table.insert(p, zCyl("ReceiverTop", 0.95, 0.19, 0, boreY + 0.04, -0.31, BLACK_METAL))
	table.insert(p, tz("ReceiverTang", 0.26, 0.11, 0, boreY + 0.02, 0.22, -14, BLACK_METAL))
	table.insert(p, box("EjectionPort", 0.012, 0.11, 0.34, 0.097, boreY + 0.0, -0.42, DARK_METAL))
	table.insert(p, box("BoltFace", 0.008, 0.08, 0.1, 0.101, boreY + 0.0, -0.32, STEEL))
	table.insert(p, box("LoadingPort", 0.13, 0.012, 0.42, 0, boreY - 0.185, -0.5, DARK_METAL))
	table.insert(p, box("ShellLatch", 0.02, 0.01, 0.3, 0.045, boreY - 0.19, -0.5, STEEL))

	-- trigger group: rounded guard, curved trigger, cross-bolt safety, action release
	table.insert(p, box("TriggerPlate", 0.15, 0.06, 0.42, 0, boreY - 0.21, -0.07, DARK_METAL))
	table.insert(p, tz("GuardBottom", 0.24, 0.035, 0, 0.115, -0.13, 0, DARK_METAL))
	table.insert(p, tz("GuardFront", 0.12, 0.035, 0, 0.16, -0.27, 70, DARK_METAL))
	table.insert(p, tz("GuardRear", 0.08, 0.035, 0, 0.14, 0.0, -60, DARK_METAL))
	table.insert(p, tz("Trigger", 0.09, 0.025, 0, 0.17, -0.12, 75, STEEL))
	table.insert(p, xCyl("Safety", 0.19, 0.035, 0, boreY - 0.2, 0.04, DARK_METAL))
	table.insert(p, tz("ActionRelease", 0.07, 0.025, -0.025, 0.18, -0.3, 60, DARK_METAL))

	-- barrel with crown and brass bead
	table.insert(p, zCyl("Barrel", 2.05, 0.125, 0, barrelY, -1.8, BLACK_METAL))
	table.insert(p, zCyl("BarrelBreech", 0.14, 0.15, 0, barrelY, -0.85, BLACK_METAL))
	table.insert(p, zCyl("Crown", 0.04, 0.13, 0, barrelY, -2.83, DARK_METAL))
	table.insert(p, zCyl("Bore", 0.02, 0.095, 0, barrelY, -2.855, BORE))
	table.insert(p, ball("Bead", 0.045, 0, barrelY + 0.085, -2.76, BRASS))

	-- magazine tube, domed cap, barrel clamp
	table.insert(p, zCyl("MagTube", 1.45, 0.115, 0, tubeY, -1.5, BLACK_METAL))
	table.insert(p, zCyl("MagCap", 0.12, 0.13, 0, tubeY, -2.28, BLACK_METAL))
	table.insert(p, ball("MagCapDome", 0.13, 0, tubeY, -2.34, BLACK_METAL))
	table.insert(p, zCyl("MagCapKnurl", 0.04, 0.138, 0, tubeY, -2.25, DARK_METAL))
	table.insert(p, box("BarrelRing", 0.07, 0.2, 0.06, 0, (barrelY + tubeY) / 2, -2.17, BLACK_METAL))

	-- pump: round walnut forend with grooves, on two action bars (these slide)
	table.insert(p, pump(zCyl("Forend", 0.66, 0.24, 0, tubeY - 0.01, pumpZ, WOOD)))
	table.insert(p, pump(zCyl("ForendFront", 0.05, 0.21, 0, tubeY - 0.01, pumpZ - 0.355, WOOD)))
	table.insert(p, pump(zCyl("ForendBack", 0.05, 0.21, 0, tubeY - 0.01, pumpZ + 0.355, WOOD)))
	for i = 0, 6 do
		table.insert(p, pump(zCyl("ForendGroove", 0.022, 0.244, 0, tubeY - 0.01, pumpZ - 0.24 + i * 0.08, DARK_WOOD)))
	end
	table.insert(p, pump(zCyl("ForendTube", 0.76, 0.13, 0, tubeY, pumpZ, BLACK_METAL)))
	table.insert(p, pump(box("ActionBarR", 0.018, 0.03, 0.42, 0.06, tubeY + 0.05, -0.66, BLACK_METAL)))
	table.insert(p, pump(box("ActionBarL", 0.018, 0.03, 0.42, -0.06, tubeY + 0.05, -0.66, BLACK_METAL)))

	return p, Vector3.new(0, barrelY, -2.87), {
		Kind = "Gun",
		Aim = Vector3.new(0, barrelY + 0.11, 1.0), -- eye along the receiver to the bead
		LeftHand = Vector3.new(0, tubeY - 0.15, pumpZ), -- wrapped round the pump
		Pump = Vector3.new(0, tubeY - 0.15, pumpZ),
		PumpTravel = 0.36,
		Mag = Vector3.new(0, boreY - 0.24, -0.5), -- thumbing shells into the loading port
	}
end

---------------------------------------------------------------------
-- X26-style taser (high-vis yellow, black grip and cartridge)
---------------------------------------------------------------------
local TASER_YELLOW = { Color3.fromRGB(235, 200, 30), Enum.Material.SmoothPlastic }
local function taser(): ({ Spec }, Vector3?, Info)
	local p: { Spec } = {}
	local bodyY = 0.3
	table.insert(p, box("Grip", 0.13, 0.46, 0.22, 0, 0.0, 0.04, POLYMER, -14))
	table.insert(p, box("GripPanel", 0.135, 0.3, 0.14, 0, -0.02, 0.04, GRIP_TEXTURE, -14))
	table.insert(p, box("BatteryBase", 0.14, 0.05, 0.22, 0, -0.24, 0.1, DARK_METAL, -14))
	table.insert(p, box("Body", 0.15, 0.2, 0.62, 0, bodyY, -0.15, TASER_YELLOW))
	table.insert(p, box("BodyTop", 0.12, 0.03, 0.58, 0, bodyY + 0.11, -0.15, TASER_YELLOW))
	table.insert(p, box("TriggerGuard", 0.045, 0.025, 0.22, 0, 0.12, -0.17, POLYMER))
	table.insert(p, box("TriggerGuardFront", 0.045, 0.12, 0.025, 0, 0.17, -0.28, POLYMER))
	table.insert(p, box("Trigger", 0.025, 0.08, 0.025, 0, 0.17, -0.13, DARK_METAL, 12))
	table.insert(p, box("Safety", 0.16, 0.03, 0.05, 0, bodyY + 0.06, 0.1, DARK_METAL))
	table.insert(p, box("Display", 0.004, 0.06, 0.1, -0.077, bodyY + 0.02, 0.05, { Color3.fromRGB(40, 70, 50), Enum.Material.Neon }))
	table.insert(p, box("LaserHousing", 0.08, 0.06, 0.12, 0, bodyY - 0.12, -0.38, POLYMER))
	table.insert(p, ball("LaserLens", 0.03, 0, bodyY - 0.12, -0.445, RED_DOT))
	-- cartridge: black block at the front with the two probe bays
	table.insert(p, box("Cartridge", 0.16, 0.24, 0.16, 0, bodyY - 0.01, -0.54, DARK_METAL))
	table.insert(p, box("CartridgeFace", 0.15, 0.22, 0.01, 0, bodyY - 0.01, -0.625, { Color3.fromRGB(60, 60, 64), Enum.Material.SmoothPlastic }))
	table.insert(p, zCyl("ProbeBayTop", 0.012, 0.05, 0, bodyY + 0.05, -0.632, BRASS))
	table.insert(p, zCyl("ProbeBayBottom", 0.012, 0.05, 0, bodyY - 0.07, -0.632, BRASS))
	-- sights: rear notch and front post on the top rail
	local sightY = bodyY + 0.155
	table.insert(p, box("RearSightL", 0.035, 0.04, 0.03, -0.03, sightY - 0.02, 0.1, POLYMER))
	table.insert(p, box("RearSightR", 0.035, 0.04, 0.03, 0.03, sightY - 0.02, 0.1, POLYMER))
	table.insert(p, box("FrontSight", 0.02, 0.04, 0.025, 0, sightY - 0.02, -0.4, POLYMER))
	table.insert(p, box("FrontSightDot", 0.011, 0.011, 0.004, 0, sightY - 0.01, -0.414, WHITE_DOT))
	return p, Vector3.new(0, bodyY - 0.01, -0.64), {
		Kind = "Gun",
		Aim = Vector3.new(0, sightY, 1.35),
		LeftHand = Vector3.new(-0.075, -0.03, 0.03),
		Mag = Vector3.new(0, bodyY - 0.01, -0.85), -- pulling the spent cartridge off the front
	}
end
---------------------------------------------------------------------
-- melee weapons and throwables (origin = the right hand)
---------------------------------------------------------------------
-- a cylinder running from `a` to `b` studs along a direction tilted `pitchDeg` up from forward
local function alongCyl(name: string, a: number, b: number, d: number, pitchDeg: number, look): Spec
	local dir = Vector3.new(0, math.sin(rad(pitchDeg)), -math.cos(rad(pitchDeg)))
	return {
		Name = name,
		Shape = "Cylinder",
		Size = Vector3.new(b - a, d, d),
		CFrame = CFrame.new(dir * (a + b) / 2) * CFrame.Angles(rad(pitchDeg), 0, 0) * CFrame.Angles(0, rad(90), 0),
		Look = look,
	}
end

local function bat(): ({ Spec }, Vector3?, Info)
	local p: { Spec } = {}
	local tilt = 55 -- held up and forward, ready to swing
	table.insert(p, alongCyl("Knob", -0.33, -0.27, 0.2, tilt, DARK_WOOD))
	table.insert(p, alongCyl("GripTape", -0.27, 0.55, 0.125, tilt, TAPE))
	table.insert(p, alongCyl("Handle", 0.55, 1.1, 0.13, tilt, WOOD))
	table.insert(p, alongCyl("Taper1", 1.1, 1.45, 0.17, tilt, WOOD))
	table.insert(p, alongCyl("Taper2", 1.45, 1.8, 0.22, tilt, WOOD))
	table.insert(p, alongCyl("Barrel", 1.8, 2.95, 0.27, tilt, WOOD))
	table.insert(p, alongCyl("EndCap", 2.95, 3.0, 0.25, tilt, DARK_WOOD))
	table.insert(p, alongCyl("Label", 2.1, 2.35, 0.275, tilt, DARK_WOOD))
	local dir = Vector3.new(0, math.sin(rad(tilt)), -math.cos(rad(tilt)))
	return p, nil, { Kind = "Melee", LeftHand = -dir * 0.22 }
end

local function knife(): ({ Spec }, Vector3?, Info)
	local p: { Spec } = {}
	table.insert(p, box("Handle", 0.1, 0.15, 0.42, 0, 0, 0.02, RUBBER))
	for i = 0, 3 do
		table.insert(p, box("HandleRidge", 0.105, 0.03, 0.025, 0, -0.065, -0.12 + i * 0.09, DARK_METAL))
	end
	table.insert(p, box("Pommel", 0.11, 0.14, 0.05, 0, 0, 0.255, DARK_METAL))
	table.insert(p, box("Guard", 0.1, 0.27, 0.035, 0, 0.01, -0.21, DARK_METAL))
	table.insert(p, box("Blade", 0.025, 0.15, 0.58, 0, 0.02, -0.52, STEEL))
	table.insert(p, box("Spine", 0.03, 0.025, 0.5, 0, 0.09, -0.48, DARK_METAL))
	table.insert(p, box("Edge", 0.012, 0.03, 0.56, 0, -0.06, -0.52, { Color3.fromRGB(205, 208, 212), Enum.Material.Metal }))
	table.insert(p, {
		Name = "Tip",
		Shape = "Wedge",
		Size = Vector3.new(0.025, 0.15, 0.2),
		CFrame = CFrame.new(0, 0.02, -0.91) * CFrame.Angles(0, math.pi, 0),
		Look = STEEL,
	})
	return p, nil, { Kind = "Melee" }
end

local function rock(): ({ Spec }, Vector3?, Info)
	local p: { Spec } = {}
	table.insert(p, { Name = "Body", Size = Vector3.new(0.42, 0.34, 0.46), CFrame = CFrame.new(0, 0.08, -0.12) * CFrame.Angles(0.3, 0.5, 0.2), Look = ROCK })
	table.insert(p, { Name = "Lump", Size = Vector3.new(0.3, 0.28, 0.32), CFrame = CFrame.new(0.08, 0.16, -0.2) * CFrame.Angles(-0.4, 0.2, 0.6), Look = ROCK_DARK })
	table.insert(p, { Name = "Lump", Size = Vector3.new(0.28, 0.26, 0.3), CFrame = CFrame.new(-0.09, 0.03, -0.04) * CFrame.Angles(0.7, -0.3, 0.1), Look = ROCK })
	return p, nil, { Kind = "Throwable" }
end

local function bottleBody(p: { Spec }, glass)
	table.insert(p, yCyl("Body", 0.6, 0.3, 0, 0.12, -0.04, glass))
	table.insert(p, ball("Shoulder", 0.3, 0, 0.42, -0.04, glass))
	table.insert(p, yCyl("Neck", 0.34, 0.11, 0, 0.66, -0.04, glass))
	table.insert(p, yCyl("Lip", 0.04, 0.13, 0, 0.84, -0.04, glass))
	table.insert(p, yCyl("Base", 0.03, 0.29, 0, -0.18, -0.04, glass))
end

local function bottle(): ({ Spec }, Vector3?, Info)
	local p: { Spec } = {}
	bottleBody(p, BOTTLE_GREEN)
	table.insert(p, yCyl("Label", 0.22, 0.305, 0, 0.12, -0.04, { Color3.fromRGB(210, 200, 160), Enum.Material.SmoothPlastic }))
	return p, nil, { Kind = "Throwable" }
end

local function molotov(): ({ Spec }, Vector3?, Info)
	local p: { Spec } = {}
	bottleBody(p, BOTTLE_AMBER)
	table.insert(p, yCyl("Fuel", 0.42, 0.26, 0, 0.06, -0.04, FUEL))
	-- rag stuffed in the neck, hanging down one side
	table.insert(p, yCyl("RagPlug", 0.16, 0.1, 0, 0.9, -0.04, RAG))
	table.insert(p, box("RagTail", 0.1, 0.32, 0.04, 0.04, 0.82, 0.02, RAG, -12))
	table.insert(p, box("RagFlap", 0.14, 0.14, 0.03, -0.03, 0.98, -0.06, RAG, 25))
	table.insert(p, yCyl("Tie", 0.04, 0.125, 0, 0.74, -0.04, TAPE))
	return p, nil, { Kind = "Throwable" }
end

local function grenade(): ({ Spec }, Vector3?, Info)
	local p: { Spec } = {}
	table.insert(p, ball("Body", 0.42, 0, 0.06, -0.06, GRENADE_GREEN))
	table.insert(p, yCyl("FuzeBody", 0.1, 0.12, 0, 0.3, -0.06, DARK_METAL))
	table.insert(p, yCyl("FuzeTop", 0.05, 0.14, 0, 0.36, -0.06, OD_GREEN))
	-- spoon: runs from the fuze down the side, held under the fingers
	table.insert(p, box("Spoon", 0.06, 0.03, 0.18, 0.06, 0.37, 0.02, OD_GREEN, -8))
	table.insert(p, box("SpoonSide", 0.06, 0.26, 0.025, 0.06, 0.24, 0.12, OD_GREEN, 15))
	-- pin and pull ring
	table.insert(p, xCyl("Pin", 0.18, 0.02, -0.05, 0.33, -0.06, STEEL))
	table.insert(p, { Name = "PullRing", Shape = "Cylinder", Size = Vector3.new(0.015, 0.15, 0.15), CFrame = CFrame.new(-0.16, 0.33, -0.06), Look = STEEL })
	table.insert(p, { Name = "PullRingHole", Shape = "Cylinder", Size = Vector3.new(0.017, 0.11, 0.11), CFrame = CFrame.new(-0.16, 0.33, -0.06), Look = GRENADE_GREEN, Transparency = 1 })
	table.insert(p, box("Band", 0.425, 0.03, 0.425, 0, 0.06, -0.06, { Color3.fromRGB(190, 170, 60), Enum.Material.SmoothPlastic }))
	return p, nil, { Kind = "Throwable" }
end

local RECIPES = {
	M4 = m4,
	Glock = glock,
	Sniper = m24,
	Shotgun = r870,
	Taser = taser,
	Bat = bat,
	Knife = knife,
	Rock = rock,
	Bottle = bottle,
	Grenade = grenade,
	Molotov = molotov,
}

---------------------------------------------------------------------
-- building
---------------------------------------------------------------------
-- the attachments fitted to a tool (tool attributes Optic / Muzzle / Underbarrel set by the
-- server's Loadout), each slot falling back to the gun's first option
function GunModels.Resolve(toolName: string, att: Att?): Att
	local out: Att = {}
	local slots = Config.Attachments.Slots[toolName]
	if slots then
		for slot, options in slots do
			local chosen = att and att[slot]
			out[slot] = if chosen and table.find(options, chosen) then chosen else options[1]
		end
	end
	return out
end

function GunModels.AttachmentsOf(tool: Instance): Att
	local att: Att = {}
	for _, slot in Config.Attachments.SlotOrder do
		local v = tool:GetAttribute(slot)
		if type(v) == "string" then
			att[slot] = v
		end
	end
	return GunModels.Resolve(tool.Name, att)
end

local function attKey(att: Att?): string
	if not att then
		return ""
	end
	local parts = {}
	for _, slot in Config.Attachments.SlotOrder do
		table.insert(parts, att[slot] or "")
	end
	return table.concat(parts, "/")
end

function GunModels.Has(toolName: string): boolean
	return RECIPES[toolName] ~= nil
end

-- the recipe's Info (grip points) without building anything; cached
local infoCache: { [string]: Info } = {}
function GunModels.GetInfo(toolName: string, att: Att?): Info?
	att = GunModels.Resolve(toolName, att)
	local key = toolName .. "|" .. attKey(att)
	local cached = infoCache[key]
	if cached then
		return cached
	end
	local recipe = RECIPES[toolName]
	if not recipe then
		return nil
	end
	local _, _, info = recipe(att)
	infoCache[key] = info
	return info
end

local function makePart(spec: Spec, firstPerson: boolean): BasePart
	if spec.Template then
		-- imported mesh: clone the kit's part, keep its mesh / texture, scale the mesh
		local part = spec.Template:Clone()
		local s = spec.MeshScale or 1
		for _, c in part:GetChildren() do
			if c:IsA("SpecialMesh") then
				c.Scale *= s
				c.Offset *= s
			elseif not (c:IsA("Decal") or c:IsA("SurfaceAppearance")) then
				c:Destroy()
			end
		end
		part.Name = spec.Name
		part.Size = spec.Size
		part.Anchored = false
		part.CanCollide = false
		part.CanQuery = false
		part.CanTouch = false
		part.Massless = true
		return part
	end
	local part: BasePart
	if spec.Shape == "Wedge" then
		part = Instance.new("WedgePart")
	else
		local p = Instance.new("Part")
		if spec.Shape == "Cylinder" then
			p.Shape = Enum.PartType.Cylinder
		elseif spec.Shape == "Ball" then
			p.Shape = Enum.PartType.Ball
		end
		part = p
	end
	part.Name = spec.Name
	part.Size = spec.Size
	part.Color = spec.Look[1]
	part.Material = spec.Look[2]
	part.Transparency = spec.Transparency or (if spec.Look[2] == Enum.Material.Glass then 0.35 else 0)
	part.Reflectance = spec.Reflectance or (if spec.Look[2] == Enum.Material.Metal then 0.04 else 0)
	if firstPerson and spec.Lens then
		-- glass you look through: nearly clear, so the sight picture stays sharp
		part.Material = Enum.Material.SmoothPlastic
		part.Transparency = 0.88
	end
	part.TopSurface = Enum.SurfaceType.Smooth
	part.BottomSurface = Enum.SurfaceType.Smooth
	part.CanCollide = false
	part.CanQuery = false
	part.CanTouch = false
	part.Massless = true
	return part
end

---------------------------------------------------------------------
-- suppressors: a can screwed onto the muzzle (Config.Stealth.Suppressors)
---------------------------------------------------------------------
local SUPPRESSOR_BLACK = { Color3.fromRGB(34, 34, 36), Enum.Material.Metal }
local SUPPRESSOR_DARK = { Color3.fromRGB(22, 22, 24), Enum.Material.Metal }

-- the specs (handle space) and where the muzzle ends up with the can on
function GunModels.SuppressorSpecs(toolName: string, att: Att?): ({ Spec }?, Vector3?)
	local recipe = RECIPES[toolName]
	local cfg = Config.Stealth.Suppressors[toolName]
	if not recipe or not cfg then
		return nil, nil
	end
	local _, muzzle = recipe(GunModels.Resolve(toolName, att))
	if not muzzle then
		return nil, nil
	end
	local L, d = cfg.Length, cfg.Diameter
	local x, y, z = muzzle.X, muzzle.Y, muzzle.Z
	local specs = {
		zCyl("SuppressorMount", 0.08, d * 0.8, x, y, z - 0.04, SUPPRESSOR_DARK),
		zCyl("Suppressor", L - 0.1, d, x, y, z - 0.08 - (L - 0.1) / 2, SUPPRESSOR_BLACK),
		zCyl("SuppressorRing", 0.03, d + 0.01, x, y, z - 0.25, SUPPRESSOR_DARK),
		zCyl("SuppressorCap", 0.03, d * 0.92, x, y, z - L + 0.005, SUPPRESSOR_DARK),
		zCyl("SuppressorBore", 0.01, d * 0.35, x, y, z - L - 0.01, BORE),
	}
	return specs, Vector3.new(x, y, z - L - 0.02)
end

-- server: put the suppressor on / take it off the tool's model (third person)
function GunModels.SetSuppressor(tool: Tool, on: boolean)
	local handle = tool:FindFirstChild("Handle") :: BasePart?
	local folder = tool:FindFirstChild("GunModel")
	if not handle or not folder then
		return
	end
	for _, d in folder:GetChildren() do
		if string.sub(d.Name, 1, 10) == "Suppressor" then
			d:Destroy()
		end
	end
	local att = GunModels.AttachmentsOf(tool)
	local specs, newMuzzle = GunModels.SuppressorSpecs(tool.Name, att)
	local _, muzzle = RECIPES[tool.Name](att)
	local attachment = handle:FindFirstChild("Muzzle") :: Attachment?
	if on and specs then
		for _, spec in specs do
			local part = makePart(spec, false)
			part.CFrame = handle.CFrame * spec.CFrame
			if tool:GetAttribute("NpcWeapon") then
				part.CanQuery = true
				part:SetAttribute("WeaponHit", true)
			end
			local weld = Instance.new("WeldConstraint")
			weld.Part0 = handle
			weld.Part1 = part
			weld.Parent = part
			part.Parent = folder
		end
	end
	if attachment and muzzle then
		attachment.Position = if on and newMuzzle then newMuzzle else muzzle
	end
end

-- client: the same on a first-person model from BuildLocal (parts anchored, placed relative to Root)
function GunModels.SetLocalSuppressor(model: Model, toolName: string, on: boolean, att: Att?)
	local root = model.PrimaryPart
	if not root then
		return
	end
	for _, d in model:GetChildren() do
		if string.sub(d.Name, 1, 10) == "Suppressor" then
			d:Destroy()
		end
	end
	att = GunModels.Resolve(toolName, att)
	local specs, newMuzzle = GunModels.SuppressorSpecs(toolName, att)
	local _, muzzle = RECIPES[toolName](att)
	if on and specs then
		for _, spec in specs do
			local part = makePart(spec, true)
			part.Anchored = true
			part.CastShadow = false
			part.CFrame = root.CFrame * spec.CFrame
			part.Parent = model
		end
	end
	local attachment = root:FindFirstChild("Muzzle") :: Attachment?
	if attachment and muzzle then
		attachment.Position = if on and newMuzzle then newMuzzle else muzzle
	end
end

-- Builds the model into `tool` (server). Safe to call more than once.
function GunModels.Build(tool: Tool)
	local recipe = RECIPES[tool.Name]
	local handle = tool:FindFirstChild("Handle") :: BasePart?
	if not recipe or not handle or tool:FindFirstChild("GunModel") then
		return
	end
	local specs, muzzle = recipe(GunModels.AttachmentsOf(tool))

	local folder = Instance.new("Folder")
	folder.Name = "GunModel"
	for _, spec in specs do
		if not spec.ViewOnly then
			local part = makePart(spec, false)
			part.CFrame = handle.CFrame * spec.CFrame
			local weld = Instance.new("WeldConstraint")
			weld.Part0 = handle
			weld.Part1 = part
			weld.Parent = part
			part.Parent = folder
		end
	end
	folder.Parent = tool

	if muzzle then
		local muzzleAttachment = Instance.new("Attachment")
		muzzleAttachment.Name = "Muzzle"
		muzzleAttachment.Position = muzzle -- facing -Z, same as the barrel
		muzzleAttachment.Parent = handle
	end

	handle.Transparency = 1 -- the model replaces the placeholder block
	if tool:GetAttribute("Suppressed") then
		GunModels.SetSuppressor(tool, true)
	end
end

-- throw the model away and build it again (after the attachments change)
function GunModels.Rebuild(tool: Tool)
	local folder = tool:FindFirstChild("GunModel")
	if folder then
		folder:Destroy()
	end
	local handle = tool:FindFirstChild("Handle")
	local muzzle = handle and handle:FindFirstChild("Muzzle")
	if muzzle then
		muzzle:Destroy()
	end
	GunModels.Build(tool)
end

-- a crisp reticle drawn on an invisible plane (facing the shooter): dot, ring, ticks, each with
-- a soft glow, unaffected by lighting
local function addReticle(plane: BasePart, r: { [string]: any })
	local gui = Instance.new("SurfaceGui")
	gui.Name = "ReticleGui"
	gui.Face = Enum.NormalId.Back -- the face toward the eye (+Z)
	gui.LightInfluence = 0
	gui.Brightness = 2.5
	gui.SizingMode = Enum.SurfaceGuiSizingMode.PixelsPerStud
	gui.PixelsPerStud = 6000
	gui.ZIndexBehavior = Enum.ZIndexBehavior.Sibling
	local size = plane.Size.X
	local color: Color3 = r.Color or Color3.fromRGB(255, 40, 30)
	local function circle(diameter: number, fill: boolean, width: number?, transparency: number)
		local f = Instance.new("Frame")
		f.AnchorPoint = Vector2.new(0.5, 0.5)
		f.Position = UDim2.fromScale(0.5, 0.5)
		f.Size = UDim2.fromScale(diameter / size, diameter / size)
		f.BorderSizePixel = 0
		f.BackgroundColor3 = color
		f.BackgroundTransparency = if fill then transparency else 1
		local corner = Instance.new("UICorner")
		corner.CornerRadius = UDim.new(0.5, 0)
		corner.Parent = f
		if not fill and width then
			local stroke = Instance.new("UIStroke")
			stroke.Color = color
			stroke.Thickness = width * gui.PixelsPerStud
			stroke.Transparency = transparency
			stroke.Parent = f
		end
		f.Parent = gui
	end
	if r.Ring then
		circle(r.Ring, false, (r.RingWidth or 0.002) * 2.6, 0.82) -- glow
		circle(r.Ring, false, r.RingWidth or 0.002, 0)
		if r.Ticks then
			for i = 0, 3 do
				local a = i * math.pi / 2
				local t = Instance.new("Frame")
				t.AnchorPoint = Vector2.new(0.5, 0.5)
				local radius = r.Ring / 2 + r.Ticks / 2
				t.Position = UDim2.fromScale(0.5 + math.cos(a) * radius / size, 0.5 - math.sin(a) * radius / size)
				local long, thin = r.Ticks / size, (r.RingWidth or 0.002) / size
				t.Size = if i % 2 == 0 then UDim2.fromScale(long, thin) else UDim2.fromScale(thin, long)
				t.BorderSizePixel = 0
				t.BackgroundColor3 = color
				t.Parent = gui
			end
		end
	end
	if r.Dot then
		circle(r.Dot * 2.4, true, nil, 0.8) -- glow
		circle(r.Dot, true, nil, 0)
	end
	gui.Parent = plane
end

--[[
	First-person copy (client). Returns a Model whose PrimaryPart "Root" sits at the grip,
	plus the recipe's Info. Every part is anchored: the Viewmodel moves it with PivotTo.
]]
function GunModels.BuildLocal(toolName: string, att: Att?): (Model?, Info?)
	local recipe = RECIPES[toolName]
	if not recipe then
		return nil, nil
	end
	local specs, muzzle, info = recipe(GunModels.Resolve(toolName, att))
	local model = Instance.new("Model")
	model.Name = "Item"
	local root = Instance.new("Part")
	root.Name = "Root"
	root.Size = Vector3.one * 0.05
	root.Transparency = 1
	root.Anchored = true
	root.CanCollide = false
	root.CanQuery = false
	root.CanTouch = false
	root.CFrame = CFrame.identity
	root.Parent = model
	model.PrimaryPart = root
	for _, spec in specs do
		if spec.Tube then
			-- a solid cylinder would block the view, so build the tube from thin wall strips
			local length, diameter = spec.Size.X, spec.Size.Y
			local wall = 0.014
			local count = spec.TubeSegments or 16
			local chord = diameter * math.sin(math.pi / count) * 1.08
			for i = 1, count do
				local strip = makePart({
					Name = spec.Name,
					Size = Vector3.new(length, wall, chord),
					CFrame = CFrame.identity,
					Look = spec.Look,
				}, true)
				strip.Anchored = true
				strip.CastShadow = false
				strip.CFrame = spec.CFrame * CFrame.Angles((i / count) * math.pi * 2, 0, 0) * CFrame.new(0, diameter / 2 - wall / 2, 0)
				strip.Parent = model
			end
		elseif spec.Reticle then
			local plane = makePart(spec, true)
			plane.Transparency = 1
			plane.Anchored = true
			plane.CastShadow = false
			plane.CFrame = spec.CFrame
			addReticle(plane, spec.Reticle)
			plane.Parent = model
		else
			local part = makePart(spec, true)
			part.Anchored = true
			part.CastShadow = false
			part.CFrame = spec.CFrame
			if spec.Pump then
				part:SetAttribute("Pump", true)
				part:SetAttribute("BaseCFrame", spec.CFrame)
			end
			if spec.Moving then
				part:SetAttribute("Moving", spec.Moving)
				part:SetAttribute("BaseCFrame", spec.CFrame)
			end
			part.Parent = model
		end
	end
	if muzzle then
		local a = Instance.new("Attachment")
		a.Name = "Muzzle"
		a.Position = muzzle
		a.Parent = root
	end
	return model, info
end

return GunModels
