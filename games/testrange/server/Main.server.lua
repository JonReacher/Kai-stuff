--[[
	TestRange / Main (server Script)
	Starts the core. Everything about this game is in ReplicatedStorage.GameConfig
	(games/testrange/GameConfig.lua); the level is built and tagged by MapBuilder, TestHouse
	and DummySpawner (each its own Script, order doesn't matter: the core picks up tags as
	they appear).
]]

local ServerScriptService = game:GetService("ServerScriptService")

local Combat = require(ServerScriptService:WaitForChild("CombatServer"))
Combat.Start()
