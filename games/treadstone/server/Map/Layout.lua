--[[
	Treadstone / Map / Layout  (ModuleScript)
	Where everything on the island is, in one place (world studs; x east, z south, north = -z).
	The sea is at y 0, the island's plateau at y 8 (Build.LAND).

	              N
	     [ MANSION COMPOUND ]        (0, -255)   walls x -100..100, z -330..-180
	   jungle      | road |      jungle
	 [PRISON]------+------[ HANGAR ]=runway     prison (-210, 40) / hangar (215, -25)
	   jungle      |     barracks
	           [ CHECKPOINT ]                    (0, 140)
	              DOCKS + pier                   (0, 240 .. 370)
	                 ~ sea ~
	               the BOAT starts at (0, 0, 700), bow pointing south (away from the island)
]]

local Layout = {}

Layout.IslandCenter = Vector3.new(0, 0, -60)
Layout.ExtractRadius = 620 -- the boat this far from the island's centre (after landing) = extracted

-- the land: circles of grass (top 8) with sand beaches round each
Layout.Blobs = {
	{ X = 0, Z = -40, R = 235 },
	{ X = -205, Z = 30, R = 135 },
	{ X = 215, Z = -20, R = 135 },
	{ X = 0, Z = -235, R = 160 },
	{ X = 0, Z = 170, R = 75 },
}

-- low hills in the jungle: { x, z, radius, top }
Layout.Hills = { { -150, -110, 34, 14 }, { 140, -150, 30, 13 }, { -300, 70, 26, 12 }, { 120, 140, 22, 11 }, { -120, 160, 24, 11 } }

-- the ground's height worked out from the shapes above (for building before the terrain can be
-- raycast, e.g. in Studio's edit mode); nil over water
function Layout.GroundY(x: number, z: number): number?
	local best = -100
	for _, b in Layout.Blobs do
		local d = math.sqrt((x - b.X) ^ 2 + (z - b.Z) ^ 2) - b.R
		local top = if d <= 0 then 8 elseif d <= 18 then 4 elseif d <= 34 then 0 else -100
		best = math.max(best, top)
	end
	for _, h in Layout.Hills do
		local d2 = (x - h[1]) ^ 2 + (z - h[2]) ^ 2
		if d2 < h[3] ^ 2 then
			best = math.max(best, h[4] - h[3] + math.sqrt(h[3] ^ 2 - d2))
		end
	end
	return if best > 1.5 then best else nil
end

-- roads: { x0, z0, x1, z1 } axis-aligned strips (asphalt)
Layout.Roads = {
	{ -7, -182, 7, 246 }, -- main road: mansion gate -> docks
	{ -196, 33, 196, 47 }, -- cross road: prison <-> hangar
	{ 182, -8, 196, 47 }, -- spur north to the hangar's side
}

-- the boat's start: off the south shore, pointing south (away from the island)
Layout.BoatStart = CFrame.lookAt(Vector3.new(0, 0, 700), Vector3.new(0, 0, 800))

-- pier: deck top 6 (same as the boat's deck)
Layout.PierTop = 6

-- sites the jungle keeps clear of: { x0, z0, x1, z1 }
Layout.Clear = {
	{ -110, -345, 110, -165 }, -- mansion compound + its gate apron
	{ -255, 0, -165, 82 }, -- prison camp
	{ 180, -75, 300, 95 }, -- hangar, apron and runway
	{ -40, 105, 40, 175 }, -- checkpoint
	{ 15, 52, 90, 100 }, -- barracks
	{ -78, -8, -24, 30 }, -- motor pool
	{ -60, 180, 80, 260 }, -- docks
}

return Layout
