--[[
	CombatServer / WeaponRegistry
	Builds a Tool for every weapon in Config.Game.Weapons from its Config.Tools entry and puts
	it in StarterPack, so games don't keep tool folders or Rojo entries per weapon. Run once at
	Combat.Start, before anyone spawns. A same-named tool already in StarterPack (e.g. an old one
	saved in the place) is replaced.

	Each tool: Name = the weapon key, attribute Kind (Gun / Melee / Throwable), an invisible
	Handle, and a copy of GunSystem.ToolClient (named "Client").
]]

local ReplicatedStorage = game:GetService("ReplicatedStorage")
local StarterPack = game:GetService("StarterPack")

local GunSystem = ReplicatedStorage:WaitForChild("GunSystem")
local Config = require(GunSystem.Config)

local WeaponRegistry = {}
local registered: { [string]: boolean } = {}

local function statsFor(name: string, kind: string): any
	if kind == "Gun" then
		return Config.Weapons[name]
	elseif kind == "Melee" then
		return Config.Melee[name]
	elseif kind == "Throwable" then
		return Config.Throwables[name]
	end
	return nil
end

local function build(name: string, def): Tool
	local tool = Instance.new("Tool")
	tool.Name = name
	tool.RequiresHandle = true
	tool.CanBeDropped = false
	tool.ToolTip = def.ToolTip or name
	tool:SetAttribute("Kind", def.Kind)

	local h = def.Handle or {}
	local handle = Instance.new("Part")
	handle.Name = "Handle"
	handle.Size = h.Size or Vector3.new(0.3, 0.5, 1)
	handle.Color = h.Color or Color3.fromRGB(40, 40, 45)
	handle.Material = h.Material or Enum.Material.SmoothPlastic
	handle.CanCollide = false
	handle.Massless = true
	handle.TopSurface = Enum.SurfaceType.Smooth
	handle.BottomSurface = Enum.SurfaceType.Smooth
	handle.Parent = tool

	local client = GunSystem:WaitForChild("ToolClient"):Clone()
	client.Name = "Client"
	client.Parent = tool
	return tool
end

function WeaponRegistry.Build()
	for _, name in Config.Game.Weapons do
		local def = Config.Tools[name]
		if not def then
			warn("[WeaponRegistry] no Config.Tools entry for " .. name)
			continue
		end
		if not statsFor(name, def.Kind) then
			warn(string.format("[WeaponRegistry] %s: Kind %s but no stats in Config", name, tostring(def.Kind)))
			continue
		end
		local old = StarterPack:FindFirstChild(name)
		if old then
			old:Destroy()
		end
		build(name, def).Parent = StarterPack
		registered[name] = true
	end
end

function WeaponRegistry.IsRegistered(name: string): boolean
	return registered[name] == true
end

-- the StarterPack template (for code that hands out or copies a weapon)
function WeaponRegistry.Template(name: string): Tool?
	local t = StarterPack:FindFirstChild(name)
	return if t and t:IsA("Tool") then t else nil
end

return WeaponRegistry
