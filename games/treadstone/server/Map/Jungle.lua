--[[
	Treadstone / Map / Jungle  (ModuleScript)
	Fills the island's open ground with jungle: broad-leaf trees (trunks are hard cover, the
	crowns and undergrowth hide you but bullets go through them), bush clusters, rocks and
	fallen logs; palms on the beaches. Dense away from the roads (the stealthy way round), thin
	within 24 studs of a road, nothing on the roads, the two jungle paths or inside the sites
	(Layout.Clear). Seeded, so it's the same island every time.
]]

local Build = require(script.Parent.Build)
local Layout = require(script.Parent.Layout)

local Jungle = {}

local PATHS = { { -195, -5, -112, -238 }, { 175, -70, 112, -290 } }

local function segDistance(px: number, pz: number, s): number
	local ax, az, bx, bz = s[1], s[2], s[3], s[4]
	local dx, dz = bx - ax, bz - az
	local t = math.clamp(((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz), 0, 1)
	local cx, cz = ax + dx * t, az + dz * t
	return math.sqrt((px - cx) ^ 2 + (pz - cz) ^ 2)
end

local function rectDistance(px: number, pz: number, r): number
	local x0, z0, x1, z1 = math.min(r[1], r[3]), math.min(r[2], r[4]), math.max(r[1], r[3]), math.max(r[2], r[4])
	local dx = math.max(x0 - px, 0, px - x1)
	local dz = math.max(z0 - pz, 0, pz - z1)
	return math.sqrt(dx * dx + dz * dz)
end

function Jungle.Build(root: Instance, rng: Random)
	local f = Build.Folder("Jungle", root)
	local counts = { Trees = 0, Bushes = 0, Rocks = 0, Palms = 0 }
	local STEP = 10
	for gx = -400, 400, STEP do
		for gz = -430, 340, STEP do
			local x = gx + (rng:NextNumber() - 0.5) * STEP * 0.8
			local z = gz + (rng:NextNumber() - 0.5) * STEP * 0.8
			local roll = rng:NextNumber()
			local y = Build.TerrainY(x, z) or Layout.GroundY(x, z)
			if not y then
				continue
			end
			if y < 6 then
				-- beach: the odd palm above the waterline
				if y > 1.5 and roll < 0.05 then
					Build.Palm(f, Vector3.new(x, y, z), rng)
					counts.Palms += 1
				end
				continue
			end
			local blocked = false
			for _, r in Layout.Clear do
				if rectDistance(x, z, r) < 2 then
					blocked = true
					break
				end
			end
			if blocked then
				continue
			end
			local road = math.huge
			for _, r in Layout.Roads do
				road = math.min(road, rectDistance(x, z, r))
			end
			if road < 6 then
				continue
			end
			local path = math.min(segDistance(x, z, PATHS[1]), segDistance(x, z, PATHS[2]))
			if path < 4 then
				continue
			end
			local density = if road < 24 then 0.12 else 0.5
			if path < 12 then
				density = 0.75 -- the paths run through thick stuff: good cover right beside them
			end
			if roll > density then
				continue
			end
			local ground = Vector3.new(x, y, z)
			local kind = rng:NextNumber()
			if kind < 0.5 then
				Build.JungleTree(f, ground, 0.8 + rng:NextNumber() * 0.55, rng)
				counts.Trees += 1
				if rng:NextNumber() < 0.6 then
					Build.Bush(f, ground + Vector3.new(rng:NextNumber() * 4 - 2, 0, rng:NextNumber() * 4 - 2), 5 + rng:NextNumber() * 3)
				end
			elseif kind < 0.86 then
				for _ = 1, rng:NextInteger(2, 3) do
					Build.Bush(f, ground + Vector3.new(rng:NextNumber() * 6 - 3, 0, rng:NextNumber() * 6 - 3), 5 + rng:NextNumber() * 4,
						if rng:NextNumber() < 0.5 then Build.Look.HEDGE else Build.Look.LEAVES_DARK)
				end
				counts.Bushes += 1
			elseif kind < 0.94 then
				Build.Rock(f, ground, 0.8 + rng:NextNumber() * 0.6, rng)
				counts.Rocks += 1
			elseif road > 30 then
				Build.Log(f, ground, rng)
				counts.Rocks += 1
			end
		end
	end
	return counts
end

return Jungle
