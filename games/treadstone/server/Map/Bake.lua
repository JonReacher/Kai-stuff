--[[
	Treadstone / Map / Bake  (ModuleScript)
	Builds the whole map INTO THE PLACE, in Studio's edit mode, so you can see it, select it and
	change it by hand, and save it with the place: the terrain (sea, island), workspace.Treadstone
	(every site, the jungle, the guards' markers), workspace.Boat, workspace.BoatCrew (the crew's
	markers) and workspace.BrigSpawn. When the game runs, World uses what's saved instead of
	building it again.

	Run it from the command bar (with Rojo connected, not while playing):
	    require(game.ServerScriptService.Treadstone.Map.Bake)()
	Running it again does nothing if a baked map is already there. To throw away everything
	(including your hand edits!) and build it fresh from the code:
	    require(game.ServerScriptService.Treadstone.Map.Bake)(true)
]]

local Build = require(script.Parent.Build)
local Terrain = require(script.Parent.Terrain)
local Sites = require(script.Parent.Sites)
local Jungle = require(script.Parent.Jungle)
local Garrison = require(script.Parent.Garrison)

return function(rebuild: boolean?)
	local existing = workspace:FindFirstChild("Treadstone")
	if existing and existing:GetAttribute("Baked") and not rebuild then
		warn("[Treadstone] the map is already baked into this place. Bake(true) rebuilds it from the code and LOSES hand edits.")
		return
	end
	local t0 = os.clock()
	for _, name in { "Treadstone", "Boat", "BoatCrew", "BrigSpawn" } do
		local old = workspace:FindFirstChild(name)
		if old then
			old:Destroy()
		end
	end
	workspace.Terrain:SetAttribute("TreadstoneBaked", nil)
	if rebuild then
		workspace.Terrain:Clear()
	end
	Terrain.Build()

	local root = Instance.new("Model")
	root.Name = "Treadstone"
	root.Parent = workspace
	local rng = Random.new(1971) -- the same island the game builds
	Sites.Build(root, rng)
	Build.TagDoors()
	local guards = Garrison.Build(root)
	local counts = Jungle.Build(root, rng)
	root:SetAttribute("Baked", true)
	workspace.Terrain:SetAttribute("TreadstoneBaked", true)

	local Boat = require(script.Parent.Parent:WaitForChild("Boat"))
	Boat.Build()

	print(string.format("[Treadstone] baked into the place in %.1f s: %d guards on the island + the boat's crew, %d trees, %d bush clusters. Save the place (Ctrl/Cmd+S).",
		os.clock() - t0, guards, counts.Trees, counts.Bushes))
end
