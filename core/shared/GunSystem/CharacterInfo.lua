--[[
	GunSystem / CharacterInfo (shared client + server)
	Reads the combat state the server stores on a character as attributes:
	  Stance ("Stand" | "Crouch" | "Prone"), Downed, DownedUntil, Unconscious, UnconsciousUntil,
	  Injuries ("ArmFracture,Lung"), <Injury>Until (timed injuries), BleedRate, OnFireUntil,
	  LegWoundUntil, ArmWoundUntil, VestArmor, HelmetArmor
]]

local Config = require(script.Parent.Config)

local CharacterInfo = {}

local function now(): number
	return workspace:GetServerTimeNow()
end

-- All active injury names (persistent + timed ones that haven't expired).
function CharacterInfo.GetInjuries(character: Instance): { string }
	local list = {}
	local stored = character:GetAttribute("Injuries")
	if typeof(stored) == "string" and stored ~= "" then
		for name in string.gmatch(stored, "[^,]+") do
			table.insert(list, name)
		end
	end
	local t = now()
	for name, injury in Config.Injuries do
		if injury.Duration and not table.find(list, name) and (character:GetAttribute(name .. "Until") or 0) > t then
			table.insert(list, name)
		end
	end
	return list
end

function CharacterInfo.HasInjury(character: Instance, name: string): boolean
	return table.find(CharacterInfo.GetInjuries(character), name) ~= nil
end

-- Product of `field` across all injuries (e.g. "SwayMultiplier").
function CharacterInfo.Multiplier(character: Instance, field: string): number
	local m = 1
	for _, name in CharacterInfo.GetInjuries(character) do
		local injury = Config.Injuries[name]
		if injury and typeof(injury[field]) == "number" then
			m *= injury[field]
		end
	end
	return m
end

-- True if any injury has `field` set to true (e.g. "NoJump").
function CharacterInfo.Flag(character: Instance, field: string): boolean
	for _, name in CharacterInfo.GetInjuries(character) do
		local injury = Config.Injuries[name]
		if injury and injury[field] == true then
			return true
		end
	end
	return false
end

function CharacterInfo.GetStance(character: Instance): string
	local stance = character:GetAttribute("Stance")
	if typeof(stance) == "string" and Config.Stances[stance] then
		return stance
	end
	return "Stand"
end

function CharacterInfo.StanceValue(character: Instance, field: string): number
	return Config.Stances[CharacterInfo.GetStance(character)][field] or 1
end

function CharacterInfo.IsIncapacitated(character: Instance): boolean
	if character:GetAttribute("Downed") or character:GetAttribute("Unconscious") then
		return true
	end
	local humanoid = character:FindFirstChildOfClass("Humanoid")
	return humanoid == nil or humanoid.Health <= 0
end

-- how many legs are out of action (limp or broken): 2 = can't stand
function CharacterInfo.LegsOut(character: Instance): number
	local n = 0
	for _, side in { "Left", "Right" } do
		if character:GetAttribute("Limp" .. side .. "Leg") or character:GetAttribute(side .. "LegBroken") then
			n += 1
		end
	end
	return n
end

function CharacterInfo.TimeLeft(character: Instance, attribute: string): number
	return math.max(0, (character:GetAttribute(attribute) or 0) - now())
end

return CharacterInfo
