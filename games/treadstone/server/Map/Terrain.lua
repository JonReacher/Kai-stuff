--[[
	Treadstone / Map / Terrain  (ModuleScript)
	The sea (terrain water, surface at y 0) and the island: grass plateau at y 8 with sand
	beaches shelving into the water. Built every time the server starts, like the rest of the
	map. (Terrain you sculpt by hand in Studio is kept where this doesn't fill; set
	workspace.Terrain attribute "TreadstoneBaked" = true to skip this step entirely.)
]]

local Lighting = game:GetService("Lighting")

local Layout = require(script.Parent.Layout)

local Terrain = {}

local SEA_X, SEA_Z0, SEA_Z1 = 1150, -1050, 1250
local BOTTOM = -40

local function column(t: Terrain, x: number, z: number, r: number, top: number, material: Enum.Material)
	local h = top - BOTTOM
	t:FillCylinder(CFrame.new(x, BOTTOM + h / 2, z), h, r, material)
end

function Terrain.Build()
	local t = workspace.Terrain
	-- tropical water
	t.WaterColor = Color3.fromRGB(38, 152, 170)
	t.WaterTransparency = 0.55
	t.WaterReflectance = 0.6
	t.WaterWaveSize = 0.12
	t.WaterWaveSpeed = 8
	t:SetMaterialColor(Enum.Material.Grass, Color3.fromRGB(92, 138, 56))
	t:SetMaterialColor(Enum.Material.Sand, Color3.fromRGB(218, 200, 150))
	t:SetMaterialColor(Enum.Material.Ground, Color3.fromRGB(118, 94, 66))

	if not t:GetAttribute("TreadstoneBaked") then
		-- the sea floor and the water above it
		local cx, cz = 0, (SEA_Z0 + SEA_Z1) / 2
		local sx, sz = SEA_X * 2, SEA_Z1 - SEA_Z0
		t:FillBlock(CFrame.new(cx, BOTTOM - 2, cz), Vector3.new(sx, 4, sz), Enum.Material.Sand)
		t:FillBlock(CFrame.new(cx, BOTTOM / 2, cz), Vector3.new(sx, -BOTTOM, sz), Enum.Material.Water)
		-- the island, ring by ring (each ring over every blob before the next, so a later
		-- blob's beach never cuts into an earlier blob's grass)
		local rings = {
			{ Grow = 80, Top = -12, Material = Enum.Material.Sand },
			{ Grow = 52, Top = -4, Material = Enum.Material.Sand },
			{ Grow = 34, Top = 0, Material = Enum.Material.Sand },
			{ Grow = 18, Top = 4, Material = Enum.Material.Sand },
			{ Grow = 0, Top = 8, Material = Enum.Material.Grass },
		}
		for _, ring in rings do
			for _, b in Layout.Blobs do
				column(t, b.X, b.Z, b.R + ring.Grow, ring.Top, ring.Material)
			end
		end
		-- a few hills in the jungle (low, so sight lines break up)
		for _, h in { { -150, -110, 34, 14 }, { 140, -150, 30, 13 }, { -300, 70, 26, 12 }, { 120, 140, 22, 11 }, { -120, 160, 24, 11 } } do
			t:FillBall(Vector3.new(h[1], h[4] - h[3], h[2]), h[3], Enum.Material.Grass) -- top at h[4]
		end
		-- the mud tracks of the jungle paths: prison -> the mansion's west wall breach, airfield -> its east door
		for _, p in { { -195, -5, -112, -238 }, { 175, -70, 112, -290 } } do
			local x0, z0, x1, z1 = p[1], p[2], p[3], p[4]
			local mid = Vector3.new((x0 + x1) / 2, 6, (z0 + z1) / 2)
			local len = Vector3.new(x1 - x0, 0, z1 - z0)
			t:FillBlock(CFrame.lookAt(mid, mid + len), Vector3.new(6, 4, len.Magnitude), Enum.Material.Mud)
		end
	end

	-- a hot, late afternoon
	Lighting.ClockTime = 16.6
	Lighting.Brightness = 2.6
	Lighting.Ambient = Color3.fromRGB(96, 92, 84)
	Lighting.OutdoorAmbient = Color3.fromRGB(140, 134, 120)
	Lighting.EnvironmentDiffuseScale = 0.6
	Lighting.EnvironmentSpecularScale = 0.6
	Lighting.GlobalShadows = true
	local atmosphere = Lighting:FindFirstChildOfClass("Atmosphere") or Instance.new("Atmosphere")
	atmosphere.Density = 0.32
	atmosphere.Offset = 0.2
	atmosphere.Color = Color3.fromRGB(214, 220, 214)
	atmosphere.Decay = Color3.fromRGB(150, 170, 160)
	atmosphere.Glare = 0.3
	atmosphere.Haze = 1.4
	atmosphere.Parent = Lighting
end

return Terrain
