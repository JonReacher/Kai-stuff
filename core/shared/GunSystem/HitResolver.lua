--[[
	GunSystem / HitResolver
	Shared (client + server) raycasting and hit-zone lookup.
]]

local Config = require(script.Parent.Config)

local HitResolver = {}

-- Returns the character model and humanoid that own a part, if any.
function HitResolver.GetCharacter(part: Instance): (Model?, Humanoid?)
	local model = part:FindFirstAncestorOfClass("Model")
	while model do
		local humanoid = model:FindFirstChildOfClass("Humanoid")
		if humanoid then
			return model, humanoid
		end
		model = model:FindFirstAncestorOfClass("Model")
	end
	return nil, nil
end

-- Returns the zone name ("Head", "Arm", ...) for a body part, or nil.
function HitResolver.GetZone(part: Instance): string?
	return Config.PartToZone[part.Name]
end

-- Parts bullets should fly straight through.
local function isPassThrough(part: BasePart, ignoreCharacters: boolean): boolean
	if part.Name == "HumanoidRootPart" then
		return true
	end
	if part:GetAttribute("BulletPassThrough") then
		return true
	end
	-- an NPC's gun can be shot out of their hands (it counts as a hit on that character)
	if part:GetAttribute("WeaponHit") and not ignoreCharacters then
		return false
	end
	-- hats, hair and held tools shouldn't block or count as hits
	if part:FindFirstAncestorOfClass("Accessory") or part:FindFirstAncestorOfClass("Tool") then
		return true
	end
	local character = HitResolver.GetCharacter(part)
	if character then
		if ignoreCharacters then
			return true
		end
		-- character parts that aren't a hit zone (custom gear etc.)
		if not HitResolver.GetZone(part) then
			return true
		end
	end
	return false
end

--[[
	Raycast that skips pass-through parts.
	origin: Vector3, vector: Vector3 (direction * length), ignore: {Instance}
	ignoreCharacters: when true, bullets pass through every character (used for line-of-sight checks)
]]
function HitResolver.Cast(origin: Vector3, vector: Vector3, ignore: { Instance }, ignoreCharacters: boolean?): RaycastResult?
	local filter = table.clone(ignore)
	local params = RaycastParams.new()
	params.FilterType = Enum.RaycastFilterType.Exclude
	params.IgnoreWater = true

	for _ = 1, 12 do
		params.FilterDescendantsInstances = filter
		local result = workspace:Raycast(origin, vector, params)
		if not result then
			return nil
		end
		if isPassThrough(result.Instance, ignoreCharacters == true) then
			table.insert(filter, result.Instance)
		else
			return result
		end
	end
	return nil
end

-- Spherecast version of Cast (used by melee so swings aren't pixel-perfect).
function HitResolver.SphereCast(origin: Vector3, radius: number, vector: Vector3, ignore: { Instance }): RaycastResult?
	local filter = table.clone(ignore)
	local params = RaycastParams.new()
	params.FilterType = Enum.RaycastFilterType.Exclude
	for _ = 1, 12 do
		params.FilterDescendantsInstances = filter
		local result = workspace:Spherecast(origin, radius, vector, params)
		if not result then
			-- a spherecast misses things it starts inside of; fall back to a ray
			return HitResolver.Cast(origin, vector, filter)
		end
		if isPassThrough(result.Instance, false) then
			table.insert(filter, result.Instance)
		else
			return result
		end
	end
	return nil
end

-- Every character model in the world within `radius` of `position`.
function HitResolver.CharactersInRadius(position: Vector3, radius: number): { [Model]: Humanoid }
	local found = {}
	local params = OverlapParams.new()
	for _, part in workspace:GetPartBoundsInRadius(position, radius, params) do
		local character, humanoid = HitResolver.GetCharacter(part)
		if character and humanoid and not found[character] then
			found[character] = humanoid
		end
	end
	return found
end

return HitResolver
