--[[
	CombatServer / Whiz
	Near misses you can hear: when a bullet passes close to a player (without hitting them),
	that player gets a fly-by: a supersonic "crack" right by the ear or a "whiz" a little
	further out, played where the round went past (Remotes.Whiz -> CombatClient).
	  Whiz.Segment(from, to, shooter, speed)  -- NPC bullets, every simulated step
	  Whiz.Ray(origin, direction, shooter, speed) -- player shots, along the shot to the first wall
]]

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local GunSystem = ReplicatedStorage:WaitForChild("GunSystem")
local Remotes = GunSystem:WaitForChild("Remotes")

local Whiz = {}

local RADIUS = 6 -- studs from your head: you hear it go past
local CRACK_RADIUS = 2.5 -- this close, a supersonic round cracks
local SUPERSONIC = 1100 -- studs/s (roughly the speed of sound at Roblox scale)
local MIN_GAP = 0.12 -- seconds between fly-bys for one player (automatic fire)

local lastWhiz: { [Player]: number } = {}

local function closestOnSegment(p: Vector3, a: Vector3, b: Vector3): (Vector3, number)
	local ab = b - a
	local len2 = ab:Dot(ab)
	if len2 < 1e-6 then
		return a, (p - a).Magnitude
	end
	local t = math.clamp((p - a):Dot(ab) / len2, 0, 1)
	local q = a + ab * t
	return q, (p - q).Magnitude
end

function Whiz.Segment(from: Vector3, to: Vector3, shooter: Model?, speed: number, already: { [Player]: boolean }?)
	for _, player in Players:GetPlayers() do
		local character = player.Character
		if character and character ~= shooter and not (already and already[player]) then
			local head = character:FindFirstChild("Head") :: BasePart?
			local humanoid = character:FindFirstChildOfClass("Humanoid")
			if head and humanoid and humanoid.Health > 0 then
				local point, distance = closestOnSegment(head.Position, from, to)
				if distance < RADIUS and distance > 0.6 then
					if already then
						already[player] = true
					end
					local now = os.clock()
					if now - (lastWhiz[player] or 0) >= MIN_GAP then
						lastWhiz[player] = now
						local crack = speed >= SUPERSONIC and distance < CRACK_RADIUS
						Remotes.Whiz:FireClient(player, point, crack, distance / RADIUS)
					end
				end
			end
		end
	end
end

function Whiz.Ray(origin: Vector3, direction: Vector3, shooter: Model?, speed: number)
	if direction.Magnitude < 1e-3 then
		return
	end
	local unit = direction.Unit
	local params = RaycastParams.new()
	params.FilterType = Enum.RaycastFilterType.Exclude
	local ignore: { Instance } = {}
	for _, p in Players:GetPlayers() do
		if p.Character then
			table.insert(ignore, p.Character)
		end
	end
	params.FilterDescendantsInstances = ignore
	local hit = workspace:Raycast(origin, unit * 1500, params)
	local length = if hit then (hit.Position - origin).Magnitude else 1500
	Whiz.Segment(origin, origin + unit * length, shooter, speed, nil)
end

Players.PlayerRemoving:Connect(function(player)
	lastWhiz[player] = nil
end)

return Whiz
