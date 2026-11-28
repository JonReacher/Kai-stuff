--[[
	GunSystem / ToolClient (template)
	CombatServer/WeaponRegistry clones this LocalScript into every Tool it builds. It never runs
	here (LocalScripts don't run in ReplicatedStorage). The tool's "Kind" attribute picks the
	client controller: Gun, Melee or Throwable.
]]
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local GunSystem = ReplicatedStorage:WaitForChild("GunSystem")
local tool = script.Parent
local kind = tool:GetAttribute("Kind")
local controller = if kind == "Melee" then "ClientMelee" elseif kind == "Throwable" then "ClientThrowable" else "ClientGun"
require(GunSystem:WaitForChild(controller)).new(tool)
