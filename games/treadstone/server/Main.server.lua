--[[
	Treadstone / Main (server Script)
	Starts the core. The game's settings are ReplicatedStorage.GameConfig (games/treadstone/
	GameConfig.lua); World builds and tags the island, Mission runs the boat and the objectives.
]]

local ServerScriptService = game:GetService("ServerScriptService")

local Combat = require(ServerScriptService:WaitForChild("CombatServer"))
Combat.Start()
