--[[
	GunSystem / Ballistics (shared client + server)
	Projectile math (gravity + linear air drag) and wall penetration.
	The client and server use the exact same functions, so the server can re-simulate
	a bullet's path to check the client's claimed hit.
]]

local Config = require(script.Parent.Config)
local HitResolver = require(script.Parent.HitResolver)

local Ballistics = {}

local function gravityVector(gravity: number): Vector3
	return Vector3.new(0, -gravity, 0)
end

-- Bullet position after t seconds. Closed-form solution of dv/dt = g - drag * v.
function Ballistics.PositionAt(origin: Vector3, velocity: Vector3, drag: number, gravity: number, t: number): Vector3
	local g = gravityVector(gravity)
	if drag <= 1e-4 then
		return origin + velocity * t + g * (0.5 * t * t)
	end
	local e = math.exp(-drag * t)
	return origin + (velocity - g / drag) * ((1 - e) / drag) + (g / drag) * t
end

-- Bullet velocity after t seconds.
function Ballistics.VelocityAt(velocity: Vector3, drag: number, gravity: number, t: number): Vector3
	local g = gravityVector(gravity)
	if drag <= 1e-4 then
		return velocity + g * t
	end
	return g / drag + (velocity - g / drag) * math.exp(-drag * t)
end

--[[
	Tilts `direction` up so a bullet fired along it crosses the aim line at `zeroDistance`.
	This is what "zeroing" a scope does: aim dead-on at that range, hold over beyond it.
]]
function Ballistics.ZeroDirection(origin: Vector3, direction: Vector3, speed: number, drag: number, gravity: number, zeroDistance: number): Vector3
	if zeroDistance <= 0 or gravity <= 0 then
		return direction
	end
	local target = origin + direction * zeroDistance
	local aimDir = direction
	for _ = 1, 3 do
		-- time to cover zeroDistance along the aim direction (drag slows the bullet)
		local ratio = if drag > 1e-4 then zeroDistance * drag / speed else 0
		local t = if drag > 1e-4 and ratio < 0.99 then -math.log(1 - ratio) / drag else zeroDistance / speed
		local landed = Ballistics.PositionAt(origin, aimDir * speed, drag, gravity, t)
		local miss = target.Y - landed.Y
		aimDir = ((origin + aimDir * zeroDistance + Vector3.new(0, miss, 0)) - origin).Unit
	end
	return aimDir
end

local includeParams = RaycastParams.new()
includeParams.FilterType = Enum.RaycastFilterType.Include

function Ballistics.GetResistance(part: BasePart): number?
	if part:IsA("Terrain") or part:GetAttribute("Impenetrable") then
		return nil
	end
	local override = part:GetAttribute("PenetrationResistance")
	if typeof(override) == "number" then
		return override
	end
	return Config.Penetration.Materials[part.Material.Name] or Config.Penetration.DefaultResistance
end

--[[
	Can a bullet with `power` left get through `part`, entering at `entry` going `dir`?
	Returns exitPosition, cost   (or nil if the bullet stops inside).
]]
function Ballistics.MeasurePenetration(part: BasePart, entry: Vector3, dir: Vector3, power: number): (Vector3?, number)
	local resistance = Ballistics.GetResistance(part)
	if not resistance or power <= 0 then
		return nil, 0
	end
	resistance = math.max(resistance, 0.01)
	local maxDepth = math.min(power / resistance, 60)

	-- cast backwards from the furthest point the bullet could reach, only against this part.
	-- If that point is still inside the part, the backwards ray finds nothing -> too thick.
	includeParams.FilterDescendantsInstances = { part }
	local far = entry + dir * (maxDepth + 0.02)
	local back = workspace:Raycast(far, entry - far, includeParams)
	if not back then
		return nil, 0
	end
	local thickness = (back.Position - entry).Magnitude
	return back.Position, thickness * resistance
end

export type BulletState = {
	Power: number,
	DamageMultiplier: number,
	Penetrations: number,
}

function Ballistics.NewState(weapon): BulletState
	return { Power = weapon.PenetrationPower or 0, DamageMultiplier = 1, Penetrations = 0 }
end

--[[
	Moves a bullet from `from` to `to`, punching through walls when it has the power.
	ignore: table that is EXTENDED with penetrated parts (keep one per bullet).
	ignoreCharacters: true for the server's line-of-sight re-simulation.
	Returns:
	  stopResult  - RaycastResult where the bullet stopped (a character, or a wall it couldn't pass), or nil
	  impacts     - list of { Position, Normal, Part, Exit? } for every wall entry/exit
]]
function Ballistics.CastSegment(from: Vector3, to: Vector3, ignore: { Instance }, ignoreCharacters: boolean, state: BulletState)
	local impacts = {}
	local current = from
	for _ = 1, 10 do
		local vector = to - current
		if vector.Magnitude < 1e-3 then
			return nil, impacts
		end
		local result = HitResolver.Cast(current, vector, ignore, ignoreCharacters)
		if not result then
			return nil, impacts
		end
		if HitResolver.GetCharacter(result.Instance) then
			return result, impacts
		end

		local dir = vector.Unit
		table.insert(impacts, { Position = result.Position, Normal = result.Normal, Part = result.Instance })
		local exit, cost = Ballistics.MeasurePenetration(result.Instance, result.Position, dir, state.Power)
		if not exit then
			return result, impacts
		end
		state.Power -= cost
		state.Penetrations += 1
		state.DamageMultiplier *= math.max(Config.Penetration.MinDamageMultiplier, 1 - cost * Config.Penetration.DamageLossPerUnit)
		state.DamageMultiplier = math.max(state.DamageMultiplier, Config.Penetration.MinDamageMultiplier)
		table.insert(impacts, { Position = exit, Normal = dir, Part = result.Instance, Exit = true })
		table.insert(ignore, result.Instance)
		current = exit + dir * 0.01
	end
	return nil, impacts
end

return Ballistics
