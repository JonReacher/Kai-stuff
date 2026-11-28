--[[
	Treadstone / World (server Script)
	Builds the island by code (like the test range's MapBuilder), into workspace.Treadstone:
	terrain and sea, the sites, the jungle, and the garrison's markers. The core picks up the
	tags (Door, LootSpot, GuardSpawn, EnemyArea, ObjectiveSpot); the boat and its exfil zone are
	built by Mission (Boat). When it's done, workspace.Treadstone has attribute Built = true.
	Later, hand-built parts can go in Studio straight into the place (tag them the same way).
]]

local Map = script.Parent:WaitForChild("Map")
local Build = require(Map:WaitForChild("Build"))
local Terrain = require(Map:WaitForChild("Terrain"))
local Sites = require(Map:WaitForChild("Sites"))
local Jungle = require(Map:WaitForChild("Jungle"))
local Garrison = require(Map:WaitForChild("Garrison"))

local t0 = os.clock()
local root = Instance.new("Model")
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

local parts = 0
for _, d in root:GetDescendants() do
	if d:IsA("BasePart") then
		parts += 1
	end
end
print(string.format("[Treadstone] island built in %.1f s: %d parts, %d island guards, jungle %d trees / %d bush clusters / %d rocks+logs / %d beach palms",
	os.clock() - t0, parts, guards, counts.Trees, counts.Bushes, counts.Rocks, counts.Palms))
root:SetAttribute("Built", true)
