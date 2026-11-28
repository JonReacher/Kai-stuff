--[[
	GunSystem / Bullets (client only)
	Simulates every bullet in flight each frame: drop, drag, wall penetration, tracer streak.
	Used for your own shots (which report hits to the server) and, cosmetically, for other players' shots.
]]

local RunService = game:GetService("RunService")

local GunSystem = script.Parent
local Config = require(GunSystem.Config)
local Ballistics = require(GunSystem.Ballistics)
local HitResolver = require(GunSystem.HitResolver)
local Effects = require(GunSystem.Effects)

local Bullets = {}

type Bullet = {
	Origin: Vector3,
	Velocity: Vector3,
	Drag: number,
	Gravity: number,
	T: number,
	Last: Vector3,
	Travelled: number,
	Range: number,
	Ignore: { Instance },
	State: Ballistics.BulletState,
	Tracer: Part?,
	TracerLength: number,
	HideDistance: number,
	OnHit: ((RaycastResult, number, Ballistics.BulletState) -> ())?,
	OnWorldHit: ((BasePart, Vector3, number) -> ())?,
	Reported: { [Instance]: boolean },
}

local active: { Bullet } = {}
local connection: RBXScriptConnection? = nil

local function finish(b: Bullet)
	Effects.RemoveTracer(b.Tracer)
	b.Tracer = nil
end

-- returns true when the bullet is done
local function step(b: Bullet, dt: number): boolean
	local prevT = b.T
	b.T += dt
	local pos = Ballistics.PositionAt(b.Origin, b.Velocity, b.Drag, b.Gravity, b.T)

	local stop, impacts = Ballistics.CastSegment(b.Last, pos, b.Ignore, false, b.State)
	local segmentLength = (pos - b.Last).Magnitude
	for _, impact in impacts do
		if not impact.Exit then
			Effects.Impact(impact.Position, impact.Normal, false)
		end
		-- glass and door locks: tell the server so it can break them
		local part = impact.Part
		-- a hit on a locked door close enough to the lock counts as hitting the lock
		if part and not impact.Exit and not part:GetAttribute("DoorLock") and part.Parent
			and part.Parent:GetAttribute("Locked") then
			local lock = part.Parent:FindFirstChild("Lock")
			if lock and lock:IsA("BasePart") and lock:GetAttribute("DoorLock")
				and (lock.Position - impact.Position).Magnitude <= Config.World.LockHitRadius then
				part = lock
			end
		end
		if b.OnWorldHit and part and not b.Reported[part]
			and (part:GetAttribute("Breakable") or part:GetAttribute("DoorLock")) then
			b.Reported[part] = true
			local fraction = if segmentLength > 1e-3 then math.clamp((impact.Position - b.Last).Magnitude / segmentLength, 0, 1) else 1
			b.OnWorldHit(part, impact.Position, prevT + dt * fraction)
		end
	end

	local head = pos
	if stop then
		head = stop.Position
	end

	-- tracer streak: a short piece trailing behind the bullet
	b.Travelled += (head - b.Last).Magnitude
	if b.Tracer then
		local dir = (head - b.Last)
		dir = if dir.Magnitude > 1e-3 then dir.Unit else b.Velocity.Unit
		local length = math.min(b.TracerLength, b.Travelled)
		Effects.UpdateTracer(b.Tracer, head - dir * length, head, b.Travelled > b.HideDistance)
	end

	if stop then
		local character = HitResolver.GetCharacter(stop.Instance)
		if character then
			Effects.Impact(stop.Position, stop.Normal, true)
			if b.OnHit then
				local segment = (pos - b.Last).Magnitude
				local fraction = if segment > 1e-3 then math.clamp((stop.Position - b.Last).Magnitude / segment, 0, 1) else 1
				b.OnHit(stop, prevT + dt * fraction, b.State)
			end
		end
		return true
	end

	b.Last = pos
	return b.Travelled >= b.Range or b.T >= Config.Ballistics.MaxFlightTime
end

local function ensureLoop()
	if connection then
		return
	end
	connection = RunService.Heartbeat:Connect(function(dt)
		dt = math.min(dt, 1 / 20)
		for i = #active, 1, -1 do
			local b = active[i]
			local ok, done = pcall(step, b, dt)
			if not ok then
				warn("[Bullets] " .. tostring(done))
				done = true
			end
			if done then
				finish(b)
				table.remove(active, i)
			end
		end
		if #active == 0 and connection then
			connection:Disconnect()
			connection = nil
		end
	end)
end

--[[
	opts = {
		Origin: Vector3, Direction: Vector3 (unit), Weapon: config table,
		Ignore: {Instance}, ShowTracer: boolean, IsLocal: boolean,
		OnHit: (result, flightTime, state) -> ()   -- only for your own bullets
	}
]]
function Bullets.Fire(opts)
	local w = opts.Weapon
	local b: Bullet = {
		Origin = opts.Origin,
		Velocity = opts.Direction * w.MuzzleVelocity,
		Drag = w.Drag or 0,
		Gravity = Config.Ballistics.Gravity,
		T = 0,
		Last = opts.Origin,
		Travelled = 0,
		Range = w.Range,
		Ignore = opts.Ignore,
		State = Ballistics.NewState(w),
		Tracer = if opts.ShowTracer then Effects.CreateTracer() else nil,
		TracerLength = w.TracerLength or Config.Effects.TracerLength,
		HideDistance = if opts.IsLocal then Config.Effects.TracerHideDistance else 0,
		OnHit = opts.OnHit,
		OnWorldHit = opts.OnWorldHit,
		Reported = {},
	}
	table.insert(active, b)
	ensureLoop()
end

return Bullets
