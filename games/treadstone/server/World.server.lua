--[[
	Treadstone / World (server Script)
	The island is normally BAKED into the place (Map/Bake, run once in Studio's edit mode), so it
	can be seen and edited by hand: then this only hides the markers. If the place has no baked
	island, it builds one now from the code, the same way. Either way workspace.Treadstone gets the
	attribute Built = true when it's ready (Mission waits for it).
]]

local Map = script.Parent:WaitForChild("Map")
local Build = require(Map:WaitForChild("Build"))
local Terrain = require(Map:WaitForChild("Terrain"))
local Sites = require(Map:WaitForChild("Sites"))
local Jungle = require(Map:WaitForChild("Jungle"))
local Garrison = require(Map:WaitForChild("Garrison"))

local t0 = os.clock()
local root = workspace:FindFirstChild("Treadstone")
if root and root:GetAttribute("Baked") then
	print("[Treadstone] using the island saved in the place")
else
	if root then
		root:Destroy()
	end
	root = Instance.new("Model")
	root.Name = "Treadstone"
	root.Parent = workspace
	Terrain.Build()
	-- raycasts only see new terrain after the physics world has caught up with it
	for _ = 1, 3 do
		task.wait()
	end
	local rng = Random.new(1971) -- the same island every time
	Sites.Build(root, rng)
	Build.TagDoors()
	local guards = Garrison.Build(root)
	local counts = Jungle.Build(root, rng)
	print(string.format("[Treadstone] no saved island: built it in %.1f s (%d island guards, %d trees, %d bush clusters)",
		os.clock() - t0, guards, counts.Trees, counts.Bushes))
end
Build.HideMarkers()
root:SetAttribute("Built", true)
