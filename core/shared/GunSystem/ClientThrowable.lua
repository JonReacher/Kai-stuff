--[[
	GunSystem / ClientThrowable (client only)
	Rock / bottle / grenade / molotov: click to throw where you're looking.
	The server spawns and simulates the object.

	Usage (LocalScript inside a Tool):  require(GunSystem.ClientThrowable).new(script.Parent)
]]

local Players = game:GetService("Players")
local UserInputService = game:GetService("UserInputService")

local GunSystem = script.Parent
local Config = require(GunSystem.Config)
local CharacterInfo = require(GunSystem.CharacterInfo)
local Hud = require(GunSystem.Hud)
local Viewmodel = require(GunSystem.Viewmodel)
local Remotes = GunSystem:WaitForChild("Remotes")

local player = Players.LocalPlayer

local ClientThrowable = {}
ClientThrowable.__index = ClientThrowable

function ClientThrowable.new(tool: Tool)
	local cfg = Config.Throwables[tool.Name]
	assert(cfg, "[GunSystem] No entry in Config.Throwables for tool named '" .. tool.Name .. "'")
	local self = setmetatable({}, ClientThrowable)
	self.Tool = tool
	self.Config = cfg
	self.LastThrow = 0
	self.Equipped = false
	self.PrevCameraMode = nil

	local function updateCount()
		if self.Equipped then
			Hud.SetAmmoText("x" .. tostring(tool:GetAttribute("Count") or cfg.Count))
		end
	end
	tool:GetAttributeChangedSignal("Count"):Connect(updateCount)

	tool.Equipped:Connect(function()
		self.Equipped = true
		Hud.SetVisible(true)
		Hud.SetWeapon(cfg.DisplayName)
		Hud.SetStatus("")
		Hud.SetSpread(0.5)
		updateCount()
		if Config.ForceFirstPerson then
			self.PrevCameraMode = player.CameraMode
			player.CameraMode = Enum.CameraMode.LockFirstPerson
		end
		UserInputService.MouseIconEnabled = false
	end)
	local function unequip()
		if not self.Equipped then
			return
		end
		self.Equipped = false
		Hud.SetVisible(false)
		if Config.ForceFirstPerson and self.PrevCameraMode then
			player.CameraMode = self.PrevCameraMode
		end
		UserInputService.MouseIconEnabled = true
	end
	tool.Unequipped:Connect(unequip)
	tool.AncestryChanged:Connect(function()
		if not tool:IsDescendantOf(game) then
			unequip() -- the last one was thrown and the tool removed
		end
	end)
	tool.Activated:Connect(function()
		if require(script.Parent.Pickup).Target() then
			return -- clicking a dropped gun picks it up instead
		end
		self:Throw()
	end)
	return self
end

function ClientThrowable:Throw()
	local character = player.Character
	if not character or CharacterInfo.IsIncapacitated(character) or player:GetAttribute("MenuOpen") then
		return
	end
	local t = os.clock()
	if t - self.LastThrow < self.Config.Cooldown then
		return
	end
	if (self.Tool:GetAttribute("Count") or self.Config.Count) <= 0 then
		return
	end
	self.LastThrow = t
	Viewmodel.Throw()
	-- let go when the arm comes forward
	task.wait(0.38)
	if self.Tool.Parent ~= character or CharacterInfo.IsIncapacitated(character) then
		return
	end
	Remotes.Throw:FireServer(self.Tool, workspace.CurrentCamera.CFrame.LookVector)
	if self.Config.Behavior == "Fuse" then
		Hud.SetStatus("GRENADE OUT")
		task.delay(1.5, function()
			Hud.SetStatus("")
		end)
	end
end

return ClientThrowable
