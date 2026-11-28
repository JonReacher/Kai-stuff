--[[
	GunSystem / ClientMelee (client only)
	Bat / knife: click to swing. The client finds what's in front of you with a short
	spherecast and tells the server, which checks reach, line of sight and cooldown.

	Usage (LocalScript inside a Tool):  require(GunSystem.ClientMelee).new(script.Parent)
]]

local Players = game:GetService("Players")
local UserInputService = game:GetService("UserInputService")

local GunSystem = script.Parent
local Config = require(GunSystem.Config)
local HitResolver = require(GunSystem.HitResolver)
local CharacterInfo = require(GunSystem.CharacterInfo)
local Effects = require(GunSystem.Effects)
local Hud = require(GunSystem.Hud)
local Viewmodel = require(GunSystem.Viewmodel)
local Remotes = GunSystem:WaitForChild("Remotes")

local player = Players.LocalPlayer

local ClientMelee = {}
ClientMelee.__index = ClientMelee

function ClientMelee.new(tool: Tool)
	local cfg = Config.Melee[tool.Name]
	assert(cfg, "[GunSystem] No entry in Config.Melee for tool named '" .. tool.Name .. "'")
	local self = setmetatable({}, ClientMelee)
	self.Tool = tool
	self.Config = cfg
	self.LastSwing = 0
	self.PrevCameraMode = nil

	tool.Equipped:Connect(function()
		Hud.SetVisible(true)
		Hud.SetWeapon(cfg.DisplayName .. "  (" .. string.upper(cfg.DamageType) .. ")")
		Hud.SetAmmoText("")
		Hud.SetStatus("")
		Hud.SetSpread(0.3)
		if Config.ForceFirstPerson then
			self.PrevCameraMode = player.CameraMode
			player.CameraMode = Enum.CameraMode.LockFirstPerson
		end
		UserInputService.MouseIconEnabled = false
	end)
	tool.Unequipped:Connect(function()
		Hud.SetVisible(false)
		if Config.ForceFirstPerson and self.PrevCameraMode then
			player.CameraMode = self.PrevCameraMode
		end
		UserInputService.MouseIconEnabled = true
	end)
	tool.Activated:Connect(function()
		if require(script.Parent.Pickup).Blocks() then
			return -- clicking a dropped gun picks it up instead
		end
		self:Swing()
	end)
	return self
end

function ClientMelee:Swing()
	local cfg = self.Config
	local character = player.Character
	local head = character and character:FindFirstChild("Head") :: BasePart?
	if not character or not head or CharacterInfo.IsIncapacitated(character) or player:GetAttribute("MenuOpen") then
		return
	end
	local cooldown = cfg.Cooldown * CharacterInfo.Multiplier(character, "MeleeCooldownMultiplier")
	local t = os.clock()
	if t - self.LastSwing < cooldown then
		return
	end
	self.LastSwing = t

	local camera = workspace.CurrentCamera
	Viewmodel.Swing(cfg.DamageType)
	Effects.PlaySound(self.Tool:FindFirstChild("Handle"), cfg.Sounds.Swing)
	-- the hit lands when the swing reaches the front, not on the click
	task.wait(if cfg.DamageType == "Sharp" then 0.12 else 0.2)
	if not head.Parent or CharacterInfo.IsIncapacitated(character) or self.Tool.Parent ~= character then
		return
	end
	local direction = camera.CFrame.LookVector
	local result = HitResolver.SphereCast(head.Position, 0.6, direction * cfg.Range, { character, Effects.GetFolder() })

	if result then
		local isCharacter = HitResolver.GetCharacter(result.Instance) ~= nil
		Effects.Impact(result.Position, result.Normal, isCharacter)
		if isCharacter then
			Effects.PlaySound(self.Tool:FindFirstChild("Handle"), cfg.Sounds.Hit)
		end
		Remotes.Melee:FireServer(self.Tool, direction, result.Instance, result.Position)
	else
		Remotes.Melee:FireServer(self.Tool, direction)
	end
end

return ClientMelee
