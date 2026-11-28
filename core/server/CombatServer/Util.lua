--[[
	CombatServer / Util
	Shared helpers for the weapon handlers.
]]

local ReplicatedStorage = game:GetService("ReplicatedStorage")

local GunSystem = ReplicatedStorage:WaitForChild("GunSystem")
local Config = require(GunSystem.Config)
local CharacterInfo = require(GunSystem.CharacterInfo)
local GunModels = require(GunSystem.GunModels)
local Remotes = GunSystem:WaitForChild("Remotes")

local Util = {}

function Util.Reject(player: Player, reason: string, tool: Tool?)
	if Config.Validation.LogRejections then
		warn(string.format("[CombatServer] rejected action from %s: %s", player.Name, reason))
	end
	if tool then
		Remotes.Feedback:FireClient(player, "ShotRejected", tool, reason)
	end
end

function Util.IsFiniteVector(v: any): boolean
	if typeof(v) ~= "Vector3" then
		return false
	end
	return v.X == v.X and v.Y == v.Y and v.Z == v.Z and v.Magnitude < 1e6
end

function Util.IsUnitVector(v: any): boolean
	return Util.IsFiniteVector(v) and math.abs(v.Magnitude - 1) < 0.01
end

-- Sets up per-tool attributes (ammo for guns, count for throwables).
function Util.InitTool(tool: Instance)
	if not tool:IsA("Tool") then
		return
	end
	local gun = Config.Weapons[tool.Name]
	GunModels.Build(tool) -- detailed model for guns, melee and throwables (only builds once per tool)
	if gun and tool:GetAttribute("Ammo") == nil then
		tool:SetAttribute("Ammo", gun.MagSize)
		tool:SetAttribute("Reloading", false)
		if gun.AmmoTypes then
			-- pump shotgun: the tube as a string of shell codes, plus a reserve per shell type
			local default = gun.AmmoTypes[gun.DefaultAmmo]
			tool:SetAttribute("Shells", string.rep(default.Code, gun.MagSize))
			local total = 0
			for name, ammo in gun.AmmoTypes do
				tool:SetAttribute("Reserve_" .. name, ammo.Reserve)
				total += ammo.Reserve
			end
			tool:SetAttribute("Reserve", total)
		else
			tool:SetAttribute("Reserve", gun.ReserveAmmo)
		end
	end
	local throwable = Config.Throwables[tool.Name]
	if throwable and tool:GetAttribute("Count") == nil then
		tool:SetAttribute("Count", throwable.Count)
	end
end

--[[
	Checks that `tool` is a Tool of the given category (Config.Weapons / Melee / Throwables)
	held right now by a living, conscious player. Returns config, character, head.
]]
function Util.GetEquipped(player: Player, tool: any, category: { [string]: any })
	if typeof(tool) ~= "Instance" or not tool:IsA("Tool") then
		return nil
	end
	local character = player.Character
	if not character or tool.Parent ~= character then
		return nil
	end
	local config = category[tool.Name]
	if not config then
		return nil
	end
	if CharacterInfo.IsIncapacitated(character) then
		return nil
	end
	local head = character:FindFirstChild("Head") :: BasePart?
	if not head then
		return nil
	end
	Util.InitTool(tool)
	return config, character, head
end

-- Simple per-key cooldown.
local lastUse: { [any]: number } = setmetatable({}, { __mode = "k" }) :: any
function Util.Cooldown(key: any, seconds: number): boolean
	local t = os.clock()
	if lastUse[key] and t - lastUse[key] < seconds * 0.85 then -- 15% slack for network jitter
		return false
	end
	lastUse[key] = t
	return true
end

return Util
