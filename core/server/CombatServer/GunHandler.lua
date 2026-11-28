--[[
	CombatServer / GunHandler
	Authoritative side of guns: ammo, reloads, fire-rate limiting, and validating every hit
	(the server re-flies each bullet with drop, drag and wall penetration).
]]

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local GunSystem = ReplicatedStorage:WaitForChild("GunSystem")
local Config = require(GunSystem.Config)
local HitResolver = require(GunSystem.HitResolver)
local Ballistics = require(GunSystem.Ballistics)
local CharacterInfo = require(GunSystem.CharacterInfo)
local Remotes = GunSystem:WaitForChild("Remotes")

local Damage = require(script.Parent.Damage)
local WorldInteract = require(script.Parent.WorldInteract)
local Util = require(script.Parent.Util)
local Hooks = require(script.Parent.Hooks)
local Whiz = require(script.Parent.Whiz)
local GunModels = require(game:GetService("ReplicatedStorage").GunSystem.GunModels)

local V = Config.Validation
local reject = Util.Reject

local GunHandler = {}

---------------------------------------------------------------------
-- fire rate limiting (token bucket per tool, tolerant of network bunching)
---------------------------------------------------------------------
local buckets: { [Tool]: { tokens: number, last: number } } = setmetatable({}, { __mode = "k" }) :: any

local function takeShotToken(tool: Tool, weapon): boolean
	local rate = weapon.RPM / 60
	local capacity = weapon.RateBurstAllowance or V.RateBurstAllowance
	local b = buckets[tool]
	local t = os.clock()
	if not b then
		b = { tokens = capacity, last = t }
		buckets[tool] = b
	end
	b.tokens = math.min(capacity, b.tokens + (t - b.last) * rate)
	b.last = t
	if b.tokens < 0.8 then
		return false
	end
	b.tokens -= 1
	return true
end

local function falloffMultiplier(weapon, distance: number): number
	local f = weapon.Falloff
	if not f or distance <= f.Start then
		return 1
	end
	if distance >= f.End then
		return f.MinMultiplier
	end
	local t = (distance - f.Start) / (f.End - f.Start)
	return 1 + (f.MinMultiplier - 1) * t
end

---------------------------------------------------------------------
-- shots in flight
---------------------------------------------------------------------
type ShotRecord = {
	Tool: Tool,
	Weapon: any,
	Origin: Vector3,
	Velocity: Vector3,
	FiredAt: number,
	Used: boolean,
	WorldHits: number,
}
local shots: { [Player]: { [number]: ShotRecord } } = {}

-- Re-flies the bullet on the server (ignoring characters) up to flightTime.
local function resimulate(record: ShotRecord, shooter: Model, flightTime: number)
	local w = record.Weapon
	local gravity = Config.Ballistics.Gravity
	local state = Ballistics.NewState(w)
	local ignore: { Instance } = { shooter }
	local stepTime = 1 / 60
	local t = 0
	local last = record.Origin
	while t < flightTime do
		local nextT = math.min(flightTime, t + stepTime)
		local pos = Ballistics.PositionAt(record.Origin, record.Velocity, w.Drag or 0, gravity, nextT)
		local stop = Ballistics.CastSegment(last, pos, ignore, true, state)
		if stop then
			return nil, "bullet path blocked by " .. stop.Instance:GetFullName()
		end
		last = pos
		t = nextT
	end
	return state, nil
end

local function processHit(player: Player, record: ShotRecord, hitPart: BasePart, hitPosition: Vector3, flightTime: number)
	local weapon = record.Weapon
	local character = player.Character :: Model
	local victim, humanoid = HitResolver.GetCharacter(hitPart)
	if not victim or not humanoid or victim == character or humanoid.Health <= 0 then
		return
	end
	local weaponHit = hitPart:GetAttribute("WeaponHit") == true -- an NPC's gun (can be shot out of their hands)
	if not weaponHit and not HitResolver.GetZone(hitPart) then
		return
	end

	if (hitPosition - hitPart.Position).Magnitude > hitPart.Size.Magnitude / 2 + V.HitPartTolerance then
		return reject(player, "hit position too far from hit part")
	end

	local gravity = Config.Ballistics.Gravity
	local predicted = Ballistics.PositionAt(record.Origin, record.Velocity, weapon.Drag or 0, gravity, flightTime)
	local speed = Ballistics.VelocityAt(record.Velocity, weapon.Drag or 0, gravity, flightTime).Magnitude
	if (predicted - hitPosition).Magnitude > V.HitPositionTolerance + speed * V.HitTimeTolerance then
		return reject(player, "hit position doesn't match bullet path")
	end

	local state, blockedReason = resimulate(record, character, flightTime)
	if not state then
		return reject(player, blockedReason :: string)
	end

	if weaponHit then
		Hooks.Fire("WeaponShot", victim, hitPart, Ballistics.VelocityAt(record.Velocity, weapon.Drag or 0, gravity, flightTime), player)
		return
	end

	local distance = (hitPosition - record.Origin).Magnitude
	Damage.Apply({
		Part = hitPart,
		Position = hitPosition,
		Type = weapon.DamageType or "Bullet",
		Base = weapon.Damage * falloffMultiplier(weapon, distance),
		DamageMultiplier = state.DamageMultiplier,
		Weapon = weapon,
		Attacker = player,
		Penetrated = state.Penetrations > 0,
		Direction = Ballistics.VelocityAt(record.Velocity, weapon.Drag or 0, gravity, flightTime),
		Distance = math.floor(distance),
	})
end

---------------------------------------------------------------------
-- pump shotgun tube + shell-by-shell loading
---------------------------------------------------------------------
local reloadTokens: { [Tool]: {} } = setmetatable({}, { __mode = "k" }) :: any
local loadTypes: { [Tool]: string } = setmetatable({}, { __mode = "k" }) :: any

local function cancelShellReload(tool: Tool)
	reloadTokens[tool] = nil
	tool:SetAttribute("Reloading", false)
end

local function updateTotalReserve(tool: Tool, weapon)
	local total = 0
	for name in weapon.AmmoTypes do
		total += tool:GetAttribute("Reserve_" .. name) or 0
	end
	tool:SetAttribute("Reserve", total)
end

local function shellReload(player: Player, tool: Tool, weapon, character: Model)
	local token = {}
	reloadTokens[tool] = token
	tool:SetAttribute("Reloading", true)
	local function stillHolding(): boolean
		return reloadTokens[tool] == token and tool.Parent == player.Character and not CharacterInfo.IsIncapacitated(character)
	end
	local mult = CharacterInfo.Multiplier(character, "ReloadMultiplier")
	task.wait(weapon.ReloadStartTime * mult)
	-- shells go in behind a chambered round; from empty, the last one in gets chambered by the pump
	local chamberFull = #(tool:GetAttribute("Shells") or "") > 0
	while stillHolding() do
		local shells = tool:GetAttribute("Shells") or ""
		local typeName = loadTypes[tool]
		local ammo = weapon.AmmoTypes[typeName]
		local reserveKey = "Reserve_" .. typeName
		if #shells >= weapon.MagSize or not ammo or (tool:GetAttribute(reserveKey) or 0) <= 0 then
			break
		end
		task.wait(weapon.ShellTime * mult)
		if not stillHolding() then
			break
		end
		typeName = loadTypes[tool] -- may have been switched with B while the shell was on its way
		ammo = weapon.AmmoTypes[typeName]
		reserveKey = "Reserve_" .. typeName
		shells = tool:GetAttribute("Shells") or ""
		if (tool:GetAttribute(reserveKey) or 0) <= 0 or #shells >= weapon.MagSize then
			break
		end
		if chamberFull and #shells > 0 then
			shells = string.sub(shells, 1, 1) .. ammo.Code .. string.sub(shells, 2)
		else
			shells = ammo.Code .. shells
		end
		tool:SetAttribute(reserveKey, tool:GetAttribute(reserveKey) - 1)
		updateTotalReserve(tool, weapon)
		tool:SetAttribute("Shells", shells)
		tool:SetAttribute("Ammo", #shells)
	end
	if reloadTokens[tool] == token then
		cancelShellReload(tool)
	end
end

-- angle in degrees between two unit vectors
local function angleBetween(a: Vector3, b: Vector3): number
	return math.deg(math.acos(math.clamp(a:Dot(b), -1, 1)))
end

---------------------------------------------------------------------
-- remotes
---------------------------------------------------------------------
function GunHandler.Init()
	Players.PlayerRemoving:Connect(function(player)
		shots[player] = nil
	end)

	Remotes.Fire.OnServerEvent:Connect(function(player: Player, tool: any, shotId: any, origin: any, direction: any, shellCode: any)
		local weapon, _, head = Util.GetEquipped(player, tool, Config.Weapons)
		if not weapon or weapon.Taser then
			return -- the taser fires through TaserHandler
		end
		if typeof(shotId) ~= "number" or shotId ~= shotId then
			return reject(player, "bad shot id", tool)
		end
		-- shotguns send one direction per pellet; everything else a single direction
		local directions: { Vector3 }
		if weapon.AmmoTypes then
			if typeof(direction) ~= "table" or #direction < 1 or #direction > 16 then
				return reject(player, "bad pellet list", tool)
			end
			directions = direction
		else
			directions = { direction }
		end
		if not Util.IsFiniteVector(origin) then
			return reject(player, "bad arguments", tool)
		end
		for _, d in directions do
			if not Util.IsUnitVector(d) then
				return reject(player, "bad arguments", tool)
			end
		end
		if tool:GetAttribute("Reloading") then
			if weapon.ShellReload and (tool:GetAttribute("Ammo") or 0) > 0 then
				cancelShellReload(tool) -- stop loading and fire what's in the gun
			else
				return reject(player, "fired while reloading", tool)
			end
		end
		if not takeShotToken(tool, weapon) then
			return reject(player, "fire rate exceeded", tool)
		end
		local ammo = tool:GetAttribute("Ammo") or 0
		if ammo <= 0 then
			return reject(player, "no ammo", tool)
		end
		local shotWeapon = weapon
		if weapon.AmmoTypes then
			local shells = tool:GetAttribute("Shells") or ""
			local code = string.sub(shells, 1, 1)
			shotWeapon = Config.AmmoByCode(weapon, code)
			if not shotWeapon or shellCode ~= code then
				return reject(player, "fired the wrong shell type", tool)
			end
			if #directions > (shotWeapon.Pellets or 1) then
				return reject(player, "too many pellets", tool)
			end
			-- pellets must stay inside the shell's pattern
			local limit = (shotWeapon.PelletSpread or 0) * 2.2 + 0.5
			for i = 2, #directions do
				if angleBetween(directions[1], directions[i]) > limit then
					return reject(player, "pellet outside the spread", tool)
				end
			end
			shells = string.sub(shells, 2)
			tool:SetAttribute("Shells", shells)
			tool:SetAttribute("Ammo", #shells)
		else
			tool:SetAttribute("Ammo", ammo - 1)
			if tool:GetAttribute("Suppressed") and Config.Stealth.Suppressors[tool.Name] then
				shotWeapon = Config.SuppressedWeapon(tool.Name) -- a touch faster, much quieter
			end
		end
		if (origin - head.Position).Magnitude > V.MaxOriginDistance then
			return reject(player, "origin too far from head", tool)
		end

		local playerShots = shots[player]
		if not playerShots then
			playerShots = {}
			shots[player] = playerShots
		end
		-- one record per pellet: ids shotId, shotId + 1, ... each can hit once
		for i, d in directions do
			playerShots[shotId + i - 1] = {
				Tool = tool,
				Weapon = shotWeapon,
				Origin = origin,
				Velocity = d * shotWeapon.MuzzleVelocity,
				FiredAt = os.clock(),
				Used = false,
				WorldHits = 0,
			}
		end
		local count = #directions
		task.delay(Config.Ballistics.MaxFlightTime + V.FlightTimeLeeway + 1, function()
			local list = shots[player]
			if list then
				for i = 0, count - 1 do
					list[shotId + i] = nil
				end
			end
		end)

		local loudness = if shotWeapon.DamageType == "Beanbag" then 0.6
			elseif shotWeapon.Suppressed then Config.Stealth.Suppressors[tool.Name].Loudness
			else Config.AttachmentMods(tool.Name, GunModels.AttachmentsOf(tool)).Loudness -- e.g. a compensator is louder
		Hooks.Fire("Gunshot", origin, directions[1], player.Character, loudness)
		Whiz.Ray(origin, directions[1], player.Character, shotWeapon.MuzzleVelocity or 1000) -- other players hear it go by
		for _, other in Players:GetPlayers() do
			if other ~= player then
				if weapon.AmmoTypes then
					Remotes.Tracer:FireClient(other, tool, origin, directions, shellCode)
				else
					Remotes.Tracer:FireClient(other, tool, origin, direction)
				end
			end
		end
	end)

	Remotes.Hit.OnServerEvent:Connect(function(player: Player, tool: any, shotId: any, hitPart: any, hitPosition: any, flightTime: any)
		local playerShots = shots[player]
		local record = playerShots and typeof(shotId) == "number" and playerShots[shotId]
		if not record or record.Used or record.Tool ~= tool then
			return reject(player, "unknown or reused shot")
		end
		record.Used = true

		if typeof(hitPart) ~= "Instance" or not hitPart:IsA("BasePart") or not Util.IsFiniteVector(hitPosition) then
			return reject(player, "bad hit arguments")
		end
		if typeof(flightTime) ~= "number" or flightTime ~= flightTime or flightTime < 0 then
			return reject(player, "bad flight time")
		end
		if flightTime > Config.Ballistics.MaxFlightTime then
			return reject(player, "flight time too long")
		end
		if flightTime > (os.clock() - record.FiredAt) + V.FlightTimeLeeway then
			return reject(player, "hit reported before the bullet could have arrived")
		end
		if (hitPosition - record.Origin).Magnitude > record.Weapon.Range + 5 then
			return reject(player, "beyond weapon range")
		end
		if not player.Character then
			return
		end
		processHit(player, record, hitPart, hitPosition, flightTime)
	end)

	-- Client: "shot #id went through this window / hit this door lock"
	Remotes.WorldHit.OnServerEvent:Connect(function(player: Player, tool: any, shotId: any, part: any, position: any, flightTime: any)
		local playerShots = shots[player]
		local record = playerShots and typeof(shotId) == "number" and playerShots[shotId]
		if not record or record.Tool ~= tool or record.WorldHits >= 4 then
			return
		end
		if typeof(part) ~= "Instance" or not part:IsA("BasePart") or not Util.IsFiniteVector(position) then
			return
		end
		if not WorldInteract.IsBreakable(part) and not WorldInteract.IsLock(part) then
			return
		end
		if typeof(flightTime) ~= "number" or flightTime ~= flightTime or flightTime < 0 or flightTime > Config.Ballistics.MaxFlightTime then
			return
		end
		if flightTime > (os.clock() - record.FiredAt) + V.FlightTimeLeeway then
			return reject(player, "world hit reported too early")
		end
		-- the bullet has to have been there, and the point has to be on the part
		local w = record.Weapon
		local gravity = Config.Ballistics.Gravity
		local predicted = Ballistics.PositionAt(record.Origin, record.Velocity, w.Drag or 0, gravity, flightTime)
		local speed = Ballistics.VelocityAt(record.Velocity, w.Drag or 0, gravity, flightTime).Magnitude
		if (predicted - position).Magnitude > V.HitPositionTolerance + speed * V.HitTimeTolerance then
			return reject(player, "world hit doesn't match bullet path")
		end
		if (part.CFrame:PointToObjectSpace(position)).Magnitude > part.Size.Magnitude / 2 + 1 then
			return reject(player, "world hit position not on the part")
		end
		record.WorldHits += 1
		local direction = Ballistics.VelocityAt(record.Velocity, w.Drag or 0, gravity, flightTime)
		if WorldInteract.IsLock(part) then
			WorldInteract.ShootLock(part, direction)
		else
			WorldInteract.Break(part, "Bullet", direction)
		end
	end)

	Remotes.Reload.OnServerEvent:Connect(function(player: Player, tool: any, ammoType: any)
		local weapon, character = Util.GetEquipped(player, tool, Config.Weapons)
		if not weapon then
			if typeof(tool) == "Instance" and tool:IsA("Tool") then
				Remotes.Feedback:FireClient(player, "ReloadRejected", tool)
			end
			return
		end
		if weapon.ShellReload then
			if typeof(ammoType) ~= "string" or not weapon.AmmoTypes[ammoType] then
				Remotes.Feedback:FireClient(player, "ReloadRejected", tool)
				return
			end
			loadTypes[tool] = ammoType
			if tool:GetAttribute("Reloading") then
				return -- already loading: just switched which shells go in next
			end
			if #(tool:GetAttribute("Shells") or "") >= weapon.MagSize or (tool:GetAttribute("Reserve_" .. ammoType) or 0) <= 0 then
				Remotes.Feedback:FireClient(player, "ReloadRejected", tool)
				return
			end
			shellReload(player, tool, weapon, character)
			return
		end
		local ammo = tool:GetAttribute("Ammo")
		local reserve = tool:GetAttribute("Reserve")
		if tool:GetAttribute("Reloading") or ammo >= weapon.MagSize or reserve <= 0 then
			Remotes.Feedback:FireClient(player, "ReloadRejected", tool)
			return
		end

		tool:SetAttribute("Reloading", true)
		-- a broken arm makes reloading slower
		task.wait(weapon.ReloadTime * CharacterInfo.Multiplier(character, "ReloadMultiplier"))

		if not tool.Parent or tool.Parent ~= player.Character or CharacterInfo.IsIncapacitated(character) then
			tool:SetAttribute("Reloading", false)
			return
		end
		local current = tool:GetAttribute("Ammo")
		local taken = math.min(weapon.MagSize - current, tool:GetAttribute("Reserve"))
		tool:SetAttribute("Ammo", current + taken)
		tool:SetAttribute("Reserve", tool:GetAttribute("Reserve") - taken)
		tool:SetAttribute("Reloading", false)
	end)
end

return GunHandler
