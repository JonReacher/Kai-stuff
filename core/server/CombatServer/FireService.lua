--[[
	CombatServer / FireService
	Molotov fire and burning wood.

	How the fire stays on the right side of walls:
	  * The fire's centre is pulled back off the surface the bottle hit (along the surface normal).
	  * Every fire patch is placed only if there is a clear line from that centre to the patch spot,
	    so a wall between them blocks the patch. Fire never appears on the far side of a wall.
	  * Patches are dropped straight down onto the floor below them.
	Wooden (flammable) parts the flames can actually reach catch fire, burn, spread to touching
	wood, hurt anyone standing next to them, then end up charred.
]]

local Debris = game:GetService("Debris")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local GunSystem = ReplicatedStorage:WaitForChild("GunSystem")
local Config = require(GunSystem.Config)
local HitResolver = require(GunSystem.HitResolver)

local Damage = require(script.Parent.Damage)
local Sounds = require(GunSystem.Sounds)

local FireService = {}

local F = Config.Fire

local function now(): number
	return workspace:GetServerTimeNow()
end

local fxFolder = Instance.new("Folder")
fxFolder.Name = "FireFX"
fxFolder.Parent = workspace

type Patch = { Part: BasePart, Until: number, DamagePerSecond: number, Attacker: Player? }
local patches: { Patch } = {}
local burningParts: { [BasePart]: number } = {} -- part -> burn end time
local onFire: { [Model]: Humanoid } = {} -- characters currently burning

---------------------------------------------------------------------
-- helpers
---------------------------------------------------------------------
-- true if nothing solid (characters ignored) is between a and b, except `allowed`
local function clearLine(a: Vector3, b: Vector3, allowed: Instance?): boolean
	local result = HitResolver.Cast(a, b - a, { fxFolder }, true)
	if not result then
		return true
	end
	if allowed and result.Instance == allowed then
		return true
	end
	return (result.Position - a).Magnitude >= (b - a).Magnitude - 0.1
end

local function isFlammable(part: BasePart): boolean
	if part:GetAttribute("Burnt") or part:IsDescendantOf(fxFolder) then
		return false
	end
	if HitResolver.GetCharacter(part) then
		return false
	end
	if part:GetAttribute("Flammable") == true then
		return true
	end
	return F.FlammableMaterials[part.Material.Name] == true
end

local function closestPoint(part: BasePart, to: Vector3): Vector3
	-- clamp `to` into the part's box
	local rel = part.CFrame:PointToObjectSpace(to)
	local half = part.Size / 2
	local clamped = Vector3.new(
		math.clamp(rel.X, -half.X, half.X),
		math.clamp(rel.Y, -half.Y, half.Y),
		math.clamp(rel.Z, -half.Z, half.Z)
	)
	return part.CFrame:PointToWorldSpace(clamped)
end

local function burnCharactersIn(cframe: CFrame, size: Vector3, damagePerTick: number, attacker: Player?, hit: { [Model]: boolean })
	local params = OverlapParams.new()
	for _, part in workspace:GetPartBoundsInBox(cframe, size, params) do
		local character, humanoid = HitResolver.GetCharacter(part)
		if character and humanoid and not hit[character] and humanoid.Health > 0 then
			hit[character] = true
			character:SetAttribute("OnFireUntil", now() + F.OnFireDuration)
			if not onFire[character] then
				onFire[character] = humanoid
				local torso = character:FindFirstChild("UpperTorso") or character:FindFirstChild("Torso")
				if torso and not torso:FindFirstChild("OnFireEffect") then
					local flame = Instance.new("Fire")
					flame.Name = "OnFireEffect"
					flame.Size = 4
					flame.Heat = 5
					flame.Parent = torso
				end
			end
			Damage.Apply({ Character = character, Humanoid = humanoid, Type = "Fire", Amount = damagePerTick, Attacker = attacker, AllowSelf = true })
		end
	end
end

---------------------------------------------------------------------
-- burning wood
---------------------------------------------------------------------
function FireService.Ignite(part: BasePart)
	if burningParts[part] or not isFlammable(part) then
		return
	end
	burningParts[part] = now() + F.WoodBurnTime
	local fire = Instance.new("Fire")
	fire.Name = "BurningFire"
	fire.Size = math.clamp(part.Size.Magnitude * 0.8, 3, 12)
	fire.Heat = 8
	fire.Parent = part
	local light = Instance.new("PointLight")
	light.Name = "BurningLight"
	light.Color = Color3.fromRGB(255, 140, 60)
	light.Range = 14
	light.Brightness = 2
	light.Parent = part
end

local function finishBurning(part: BasePart)
	burningParts[part] = nil
	if not part.Parent then
		return
	end
	for _, child in part:GetChildren() do
		if child.Name == "BurningFire" or child.Name == "BurningLight" then
			child:Destroy()
		end
	end
	part:SetAttribute("Burnt", true)
	-- charred wood: still wood (same material), blackened, and much weaker to bullets
	part.Color = Color3.fromRGB(35, 28, 22)
	local before = Config.Penetration.Materials[part.Material.Name] or Config.Penetration.DefaultResistance
	part:SetAttribute("PenetrationResistance", math.min(before, Config.Fire.BurntPenetrationResistance))
end

-- light any wood the flames at `point` can reach directly
local function igniteNear(point: Vector3, radius: number)
	local params = OverlapParams.new()
	params.FilterType = Enum.RaycastFilterType.Exclude
	params.FilterDescendantsInstances = { fxFolder }
	for _, part in workspace:GetPartBoundsInRadius(point, radius, params) do
		if not burningParts[part] and isFlammable(part) then
			local target = closestPoint(part, point)
			if clearLine(point, target, part) then
				FireService.Ignite(part)
			end
		end
	end
end

---------------------------------------------------------------------
-- molotov
---------------------------------------------------------------------
local function createPatch(position: Vector3, size: number, duration: number, damagePerSecond: number, attacker: Player?)
	local p = Instance.new("Part")
	p.Name = "FirePatch"
	p.Anchored = true
	p.CanCollide = false
	p.CanTouch = false
	p.CanQuery = false
	p.Transparency = 1
	p.Size = Vector3.new(size, 0.2, size)
	p.CFrame = CFrame.new(position + Vector3.new(0, 0.1, 0))
	p.Parent = fxFolder

	local fire = Instance.new("Fire")
	fire.Size = size * 1.6
	fire.Heat = 6
	fire.Color = Color3.fromRGB(255, 120, 40)
	fire.SecondaryColor = Color3.fromRGB(255, 200, 80)
	fire.Parent = p
	Debris:AddItem(p, duration)

	if math.random() < 0.35 then -- a few crackling sources per fire, not one per patch
		Sounds.Loop("Fire", p)
	end
	table.insert(patches, { Part = p, Until = now() + duration, DamagePerSecond = damagePerSecond, Attacker = attacker })
	igniteNear(p.Position + Vector3.new(0, 1, 0), size)
end

--[[
	Spreads molotov fire around `hitPosition` on a surface with `normal`.
]]
function FireService.Molotov(hitPosition: Vector3, normal: Vector3, cfg, attacker: Player?)
	local centre = hitPosition + normal * 0.6
	-- if the bottle hit a ceiling, fall back to the floor under it
	local floorParams = RaycastParams.new()
	floorParams.FilterType = Enum.RaycastFilterType.Exclude
	floorParams.FilterDescendantsInstances = { fxFolder }

	local spacing = cfg.PatchSpacing
	local placed = 0
	local ring = 0
	while ring * spacing <= cfg.FireRadius do
		local r = ring * spacing
		local count = if ring == 0 then 1 else math.max(6, math.floor(2 * math.pi * r / spacing))
		for i = 1, count do
			local angle = (i / count) * math.pi * 2 + ring * 0.37
			local spot = centre + Vector3.new(math.cos(angle) * r, 0, math.sin(angle) * r)
			-- 1) the flames must be able to reach this spot from the centre (walls block)
			if r == 0 or clearLine(centre, spot, nil) then
				-- 2) drop onto the floor below
				local down = HitResolver.Cast(spot, Vector3.new(0, -14, 0), { fxFolder }, true)
				if down then
					local ground = down.Position
					-- 3) and the floor point must be visible from the centre too
					if clearLine(centre, ground + Vector3.new(0, 0.3, 0), down.Instance) then
						-- burning liquid on a slope or wall gets a smaller, shorter patch
						createPatch(ground, spacing, cfg.FireDuration * (0.8 + math.random() * 0.4), cfg.BurnDamagePerSecond, attacker)
						placed += 1
					end
				end
			end
		end
		ring += 1
	end
	-- the bottle itself lights whatever wood it smashed on
	igniteNear(hitPosition, 2)
	return placed
end

---------------------------------------------------------------------
-- ticking
---------------------------------------------------------------------
local TICK = 0.5

task.spawn(function()
	while true do
		task.wait(TICK)
		local t = now()
		local hitThisTick: { [Model]: boolean } = {}

		-- flames on the ground
		for i = #patches, 1, -1 do
			local patch = patches[i]
			if patch.Until <= t or not patch.Part.Parent then
				table.remove(patches, i)
			else
				local part = patch.Part
				burnCharactersIn(part.CFrame * CFrame.new(0, 2.5, 0), Vector3.new(part.Size.X, 5, part.Size.Z),
					patch.DamagePerSecond * TICK, patch.Attacker, hitThisTick)
			end
		end

		-- burning wood: hurt people next to it, spread, burn out
		for part, untilTime in burningParts do
			if not part.Parent then
				burningParts[part] = nil
			elseif untilTime <= t then
				finishBurning(part)
			else
				burnCharactersIn(part.CFrame, part.Size + Vector3.new(3, 3, 3), F.WoodDamagePerSecond * TICK, nil, hitThisTick)
				if math.random() < F.WoodSpreadChance * TICK then
					local params = OverlapParams.new()
					params.FilterType = Enum.RaycastFilterType.Exclude
					params.FilterDescendantsInstances = { fxFolder }
					for _, other in workspace:GetPartBoundsInBox(part.CFrame, part.Size + Vector3.new(1, 1, 1), params) do
						if other ~= part and not burningParts[other] and isFlammable(other) then
							FireService.Ignite(other)
							break
						end
					end
				end
			end
		end

		-- people still on fire after leaving the flames
		for character, humanoid in onFire do
			if not character.Parent or humanoid.Health <= 0 or (character:GetAttribute("OnFireUntil") or 0) <= t then
				onFire[character] = nil
				for _, d in character:GetDescendants() do
					if d.Name == "OnFireEffect" then
						d:Destroy()
					end
				end
			elseif not hitThisTick[character] then
				Damage.Apply({ Character = character, Humanoid = humanoid, Type = "Fire", Amount = F.OnFireDamagePerSecond * TICK })
			end
		end
	end
end)

return FireService
