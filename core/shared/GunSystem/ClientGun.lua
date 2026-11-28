--[[
	GunSystem / ClientGun (client only)
	One instance per gun Tool. Handles input, aiming, spread, recoil, local hit detection
	and effects, then tells the server what was hit. The server re-checks everything.

	Usage (LocalScript inside a Tool):
		require(ReplicatedStorage.GunSystem.ClientGun).new(script.Parent)
]]

local Players = game:GetService("Players")
local RunService = game:GetService("RunService")
local UserInputService = game:GetService("UserInputService")

local GunSystem = script.Parent
local Config = require(GunSystem.Config)
local HitResolver = require(GunSystem.HitResolver)
local Effects = require(GunSystem.Effects)
local Hud = require(GunSystem.Hud)
local Ballistics = require(GunSystem.Ballistics)
local Bullets = require(GunSystem.Bullets)
local CharacterInfo = require(GunSystem.CharacterInfo)
local Viewmodel = require(GunSystem.Viewmodel)
local GunModels = require(GunSystem.GunModels)
local Remotes = GunSystem:WaitForChild("Remotes")

local player = Players.LocalPlayer

local ClientGun = {}
ClientGun.__index = ClientGun

local gunsByTool: { [Tool]: any } = {}
local nextShotId = 0

---------------------------------------------------------------------
-- helpers
---------------------------------------------------------------------
local function applySpread(direction: Vector3, degrees: number): Vector3
	if degrees <= 0 then
		return direction
	end
	-- random point inside a cone (sqrt keeps the distribution even across the circle)
	local angle = math.rad(degrees) * math.sqrt(math.random())
	local roll = math.random() * math.pi * 2
	local cf = CFrame.lookAt(Vector3.zero, direction)
	return (cf * CFrame.Angles(0, 0, roll) * CFrame.Angles(angle, 0, 0)).LookVector
end

local function getCharacterParts()
	local character = player.Character
	if not character then
		return nil, nil, nil
	end
	local humanoid = character:FindFirstChildOfClass("Humanoid")
	local head = character:FindFirstChild("Head") :: BasePart?
	return character, humanoid, head
end

---------------------------------------------------------------------
-- constructor
---------------------------------------------------------------------
function ClientGun.new(tool: Tool)
	local weapon = Config.Weapons[tool.Name]
	assert(weapon, "[GunSystem] No entry in Config.Weapons for tool named '" .. tool.Name .. "'")

	local self = setmetatable({}, ClientGun)
	self.Tool = tool
	self.Weapon = weapon
	self.Equipped = false
	self.TriggerHeld = false
	self.Aiming = false
	self.Reloading = false
	self.LastShot = 0
	self.Ammo = tool:GetAttribute("Ammo") or weapon.MagSize
	self.Connections = {}
	self.RecoilPending = Vector2.zero -- degrees still to apply (x = yaw, y = pitch)
	self.RecoilToRecover = Vector2.zero -- degrees to drift back after firing stops
	self.BaseFov = 70
	self.PrevCameraMode = nil
	self.PrevSensitivity = 1
	self.ShotCount = 0
	self.Breath = Config.Breath.MaxHold
	self.ExhaustedUntil = 0
	self.HoldingBreath = false
	self.SwayAmount = 0
	self.SwayOffset = Vector2.zero
	self.SwayClock = math.random() * 100
	self.ZeroDistance = weapon.ZeroDistance or 0
	-- pump shotgun: a string of shell codes, first = chambered ("BBSBB")
	self.IsShotgun = weapon.AmmoTypes ~= nil
	self.LoadType = weapon.DefaultAmmo
	self.Shells = tool:GetAttribute("Shells") or ""
	self.ReloadStartAmmo = -1

	gunsByTool[tool] = self

	tool.Equipped:Connect(function()
		self:OnEquipped()
	end)
	tool.Unequipped:Connect(function()
		self:OnUnequipped()
	end)
	tool.AncestryChanged:Connect(function()
		if not tool:IsDescendantOf(game) then
			self:OnUnequipped()
			gunsByTool[tool] = nil
		end
	end)
	tool:GetAttributeChangedSignal("Reloading"):Connect(function()
		if tool:GetAttribute("Reloading") == false and self.Reloading then
			self:FinishReload()
		end
	end)
	tool:GetAttributeChangedSignal("Reserve"):Connect(function()
		self:UpdateAmmoHud()
	end)
	tool:GetAttributeChangedSignal("Suppressed"):Connect(function()
		self:UpdateAmmoHud()
	end)
	if self.IsShotgun then
		tool:GetAttributeChangedSignal("Shells"):Connect(function()
			local before = #self.Shells
			self.Shells = tool:GetAttribute("Shells") or ""
			self.Ammo = #self.Shells
			if self.Reloading and #self.Shells > before then
				self:OnShellLoaded()
			end
			self:UpdateAmmoHud()
		end)
	end

	return self
end

---------------------------------------------------------------------
-- equip / unequip
---------------------------------------------------------------------
function ClientGun:OnEquipped()
	if self.Equipped then
		return
	end
	self.Equipped = true
	local camera = workspace.CurrentCamera
	-- what's fitted (LOADOUT): sights / muzzle device / grip change the handling
	self.Mods = Config.AttachmentMods(self.Tool.Name, GunModels.AttachmentsOf(self.Tool))
	if not self.FitWatch then
		self.FitWatch = true
		for _, slot in Config.Attachments.SlotOrder do
			self.Tool:GetAttributeChangedSignal(slot):Connect(function()
				self.Mods = Config.AttachmentMods(self.Tool.Name, GunModels.AttachmentsOf(self.Tool))
				if self.Equipped then
					self:UpdateAmmoHud()
				end
			end)
		end
	end

	self:SyncAmmo()
	Hud.SetVisible(true)
	Hud.SetWeapon(self.Weapon.DisplayName)
	Hud.SetStatus(if self.Reloading then "RELOADING" else "")
	self:UpdateAmmoHud()

	self.BaseFov = camera.FieldOfView
	self.PrevSensitivity = UserInputService.MouseDeltaSensitivity
	if Config.ForceFirstPerson then
		self.PrevCameraMode = player.CameraMode
		player.CameraMode = Enum.CameraMode.LockFirstPerson
	end
	UserInputService.MouseIconEnabled = false

	-- actions (Config.Input): keyboard + mouse and gamepad alike
	local Input = require(GunSystem:WaitForChild("Input"))
	table.insert(self.Connections, Input.Began("Fire", function(input)
		-- clicking a dropped gun picks it up (CombatClient) instead of shooting
		if input and input.UserInputType == Enum.UserInputType.MouseButton1 and require(GunSystem.Pickup).Target() then
			return
		end
		self.TriggerHeld = true
		self:TryFire() -- the first round goes on the press (a quick tap on an automatic still fires)
	end))
	table.insert(self.Connections, Input.Ended("Fire", function()
		self.TriggerHeld = false
	end))
	table.insert(self.Connections, Input.Began("Aim", function()
		self:SetAiming(true)
	end))
	table.insert(self.Connections, Input.Ended("Aim", function()
		self:SetAiming(false)
	end))
	table.insert(self.Connections, Input.Began("Reload", function()
		self:Reload()
	end))
	table.insert(self.Connections, Input.Began("Zero", function()
		self:CycleZero()
	end))
	table.insert(self.Connections, Input.Began("ShellType", function()
		self:CycleAmmo()
	end))
	table.insert(self.Connections, Input.Began("Suppressor", function()
		self:ToggleSuppressor()
	end))

	table.insert(self.Connections, RunService.Heartbeat:Connect(function()
		if self.TriggerHeld and self.Weapon.FireMode == "Auto" then
			self:TryFire()
		end
	end))

	RunService:BindToRenderStep("GunCamera", Enum.RenderPriority.Camera.Value + 1, function(dt)
		self:UpdateCamera(dt)
	end)
end

function ClientGun:OnUnequipped()
	if not self.Equipped then
		return
	end
	self.Equipped = false
	self.TriggerHeld = false
	self:SetAiming(false)

	for _, c in self.Connections do
		c:Disconnect()
	end
	table.clear(self.Connections)
	pcall(function()
		RunService:UnbindFromRenderStep("GunCamera")
	end)

	local camera = workspace.CurrentCamera
	camera.FieldOfView = self.BaseFov
	UserInputService.MouseDeltaSensitivity = self.PrevSensitivity
	if Config.ForceFirstPerson and self.PrevCameraMode then
		player.CameraMode = self.PrevCameraMode
	end
	UserInputService.MouseIconEnabled = true
	self.RecoilPending = Vector2.zero
	self.RecoilToRecover = Vector2.zero
	Hud.SetScope(false)
	Viewmodel.SetScoped(false)
	Viewmodel.EndReload()
	Hud.SetBreath(1, false, false, false)
	Hud.SetVisible(false)
end

---------------------------------------------------------------------
-- aiming / camera
---------------------------------------------------------------------
function ClientGun:SetAiming(aiming: boolean)
	self.Aiming = aiming and self.Equipped
	Viewmodel.SetAiming(self.Aiming) -- brings the sights up to your eye
	Hud.SetAimingSights(self.Aiming) -- no crosshair: you aim with the sights
	UserInputService.MouseDeltaSensitivity = if self.Aiming
		then self.PrevSensitivity * self.Weapon.AimSensitivity
		else self.PrevSensitivity
end

function ClientGun:GetSpread(): number
	local w = self.Weapon
	local spread = if self.Aiming then w.AimSpread else w.HipSpread
	local character, humanoid = getCharacterParts()
	if humanoid then
		if humanoid.MoveDirection.Magnitude > 0.1 then
			spread *= w.MoveSpreadMultiplier
		end
		if humanoid.FloorMaterial == Enum.Material.Air then
			spread *= w.AirSpreadMultiplier
		end
	end
	if character then
		if (character:GetAttribute("ArmWoundUntil") or 0) > workspace:GetServerTimeNow() then
			spread *= Config.Wounds.ArmSpreadMultiplier
		end
		spread *= CharacterInfo.StanceValue(character, "Spread")
		spread *= CharacterInfo.Multiplier(character, "SpreadMultiplier")
	end
	return spread
end

function ClientGun:UpdateCamera(dt: number)
	local camera = workspace.CurrentCamera
	local recoil = self.Weapon.Recoil

	-- apply pending kick quickly
	local step = self.RecoilPending * math.min(1, dt * 25)
	self.RecoilPending -= step

	-- drift back once the player stops shooting
	local recover = Vector2.zero
	if os.clock() - self.LastShot > 0.12 and self.RecoilToRecover.Magnitude > 0.001 then
		recover = self.RecoilToRecover * math.min(1, dt * recoil.RecoverySpeed)
		self.RecoilToRecover -= recover
	end

	-- aim sway (scope drift) + hold breath
	local sway = self:UpdateSway(dt)

	local total = step - recover + sway
	if total.Magnitude > 0 then
		camera.CFrame = camera.CFrame * CFrame.Angles(math.rad(total.Y), math.rad(total.X), 0)
	end

	-- aim FOV zoom
	local targetFov = if self.Aiming then self.Weapon.AimFOV else self.BaseFov
	camera.FieldOfView += (targetFov - camera.FieldOfView) * math.min(1, dt * 15)

	-- scope overlay once mostly zoomed in
	local scoped = self.Weapon.Scope == true and self.Aiming and camera.FieldOfView < self.Weapon.AimFOV + 8
	Hud.SetScope(scoped)
	Viewmodel.SetScoped(scoped)
	Hud.SetSpread(self:GetSpread())
end

-- Returns this frame's sway delta (degrees, x = yaw, y = pitch).
function ClientGun:UpdateSway(dt: number): Vector2
	local w = self.Weapon
	local B = Config.Breath
	local character = player.Character
	local t = os.clock()

	-- breath: hold Left Shift while aiming, up to B.MaxHold seconds
	local canHold = character ~= nil and not CharacterInfo.Flag(character, "NoHoldBreath")
	local exhausted = t < self.ExhaustedUntil
	local wantsHold = self.Aiming and require(GunSystem.Input).IsDown("Breath")
	self.HoldingBreath = wantsHold and canHold and not exhausted and self.Breath > 0
	if self.HoldingBreath then
		self.Breath -= dt
		if self.Breath <= 0 then
			self.Breath = 0
			self.ExhaustedUntil = t + B.ExhaustedTime
			self.HoldingBreath = false
		end
	elseif not exhausted then
		self.Breath = math.min(B.MaxHold, self.Breath + dt * B.RegenRate)
	end
	exhausted = t < self.ExhaustedUntil

	-- how much sway right now
	local target = 0
	if self.Aiming and (w.Sway or 0) > 0 and character then
		target = w.Sway
			* CharacterInfo.StanceValue(character, "Sway") -- prone = 0
			* CharacterInfo.Multiplier(character, "SwayMultiplier")
		local humanoid = character:FindFirstChildOfClass("Humanoid")
		if humanoid and humanoid.MoveDirection.Magnitude > 0.1 then
			target *= 2
		end
		if self:IsSuppressed() then
			target *= Config.Stealth.Suppressors[self.Tool.Name].Sway -- the can's weight out front
		end
		target *= (self.Mods and self.Mods.Sway or 1)
		if self.HoldingBreath then
			target *= B.HoldSwayMultiplier
		elseif exhausted then
			target *= B.ExhaustedSwayMultiplier
		end
	end
	self.SwayAmount += (target - self.SwayAmount) * math.min(1, dt * 4)

	Hud.SetBreath(self.Breath / B.MaxHold, self.Aiming and (w.Sway or 0) > 0 and target > 0 or self.HoldingBreath,
		exhausted, self.HoldingBreath)

	-- smooth wandering figure-eight-ish drift from noise
	self.SwayClock += dt
	local c = self.SwayClock
	local offset = Vector2.new(
		math.noise(c * 0.45, 3.7) + 0.35 * math.sin(c * 0.9),
		math.noise(c * 0.5, 11.3) + 0.25 * math.sin(c * 1.7)
	) * self.SwayAmount
	local delta = offset - self.SwayOffset
	self.SwayOffset = offset
	return delta
end

function ClientGun:IsSuppressed(): boolean
	return self.Tool:GetAttribute("Suppressed") == true and Config.Stealth.Suppressors[self.Tool.Name] ~= nil
end

-- N: screw the suppressor on / off (takes a moment; can't shoot meanwhile)
function ClientGun:ToggleSuppressor()
	local sup = Config.Stealth.Suppressors[self.Tool.Name]
	if not sup or self.Attaching or self.Reloading then
		return
	end
	if GunModels.AttachmentsOf(self.Tool).Muzzle ~= "Suppressor" then
		Hud.ShowMessage("NO SUPPRESSOR - fit one in the LOADOUT", Color3.fromRGB(255, 200, 120))
		return
	end
	self.Attaching = true
	self.TriggerHeld = false
	self:SetAiming(false)
	local removing = self:IsSuppressed()
	Hud.SetStatus(if removing then "REMOVING SUPPRESSOR" else "ATTACHING SUPPRESSOR")
	Viewmodel.Attach(Config.Stealth.AttachTime)
	Remotes.Attachment:FireServer(self.Tool, "Suppressor")
	task.delay(Config.Stealth.AttachTime + 0.15, function()
		self.Attaching = false
		if self.Equipped then
			Hud.SetStatus("")
			self:UpdateAmmoHud()
		end
	end)
end

function ClientGun:Kick(scale: number?)
	local recoil = self.Weapon.Recoil
	local mult = (if self.Aiming then recoil.AimMultiplier else 1) * (scale or 1)
	if self:IsSuppressed() then
		mult *= Config.Stealth.Suppressors[self.Tool.Name].Recoil
	end
	mult *= (self.Mods and self.Mods.Recoil or 1)
	local character = player.Character
	if character then
		mult *= CharacterInfo.StanceValue(character, "Recoil") * CharacterInfo.Multiplier(character, "RecoilMultiplier")
	end
	local kick = Vector2.new((math.random() * 2 - 1) * recoil.Horizontal, recoil.Vertical) * mult
	self.RecoilPending += kick
	self.RecoilToRecover += kick * recoil.Recovery
end

---------------------------------------------------------------------
-- firing
---------------------------------------------------------------------
function ClientGun:TryFire()
	local w = self.Weapon
	if not self.Equipped or self.Attaching then
		return
	end
	if self.Reloading then
		-- a pump gun can stop loading and fire whatever is already in it
		if not (w.ShellReload and self.Ammo > 0) then
			return
		end
		self.Reloading = false
		Viewmodel.EndReload()
		Hud.SetStatus("")
	end
	local character, humanoid, head = getCharacterParts()
	if not character or not humanoid or not head or CharacterInfo.IsIncapacitated(character) then
		return
	end
	if player:GetAttribute("MenuOpen") then
		return -- clicking around the menu shouldn't shoot
	end

	local now = os.clock()
	if now - self.LastShot < 60 / w.RPM then
		return
	end

	if self.Ammo <= 0 then
		self.LastShot = now
		self.TriggerHeld = false
		Effects.PlaySound(self.Tool:FindFirstChild("Handle"), w.Sounds.Empty)
		Hud.SetStatus("EMPTY - press R")
		return
	end

	self.LastShot = now
	self.Ammo -= 1
	-- which shell is going off (shotguns); everything below uses its stats
	local ammo = w
	if self:IsSuppressed() then
		ammo = Config.SuppressedWeapon(self.Tool.Name) -- faster round, tiny flash, quiet report
	end
	local shellCode: string? = nil
	if self.IsShotgun then
		shellCode = string.sub(self.Shells, 1, 1)
		ammo = Config.AmmoByCode(w, shellCode) or w.AmmoTypes[w.DefaultAmmo]
		self.Shells = string.sub(self.Shells, 2)
	end

	local camera = workspace.CurrentCamera

	-- 1) find what the crosshair is pointing at (straight line, just to pick a direction)
	local mouse = UserInputService:GetMouseLocation()
	local aimRay = camera:ViewportPointToRay(mouse.X, mouse.Y)
	local aimIgnore = { character, Effects.GetFolder() }
	local aimResult = HitResolver.Cast(aimRay.Origin, aimRay.Direction * w.Range, aimIgnore)
	local aimPoint = if aimResult then aimResult.Position else aimRay.Origin + aimRay.Direction * w.Range

	-- 2) direction from the head toward that point, tilted up for the sight's zero, plus spread
	local origin = head.Position
	local toAim = aimPoint - origin
	local baseDirection = if toAim.Magnitude > 0.01 then toAim.Unit else aimRay.Direction
	baseDirection = Ballistics.ZeroDirection(origin, baseDirection, ammo.MuzzleVelocity, ammo.Drag or 0, Config.Ballistics.Gravity, self.ZeroDistance)
	local direction = applySpread(baseDirection, self:GetSpread())

	-- 3) tell the server a shot was fired, then fly the bullet(s) locally.
	-- Buckshot sends one direction per pellet; each pellet gets its own shot id.
	local pellets = ammo.Pellets or 1
	local directions = { direction }
	for i = 2, pellets do
		directions[i] = applySpread(direction, ammo.PelletSpread or 0)
	end
	if pellets > 1 then
		directions[1] = applySpread(direction, (ammo.PelletSpread or 0) * 0.5)
	end
	if w.Taser then
		-- probes and wires are the server's (everyone sees them); just the local feel here
		Remotes.Taser:FireServer(self.Tool, origin, direction)
		Effects.PlaySound(self.Tool:FindFirstChild("Handle"), w.Sounds.Fire)
		Viewmodel.OnFire(0.5)
		self:Kick()
		self:UpdateAmmoHud()
		Hud.SetStatus("CYCLING")
		task.delay(w.CycleTime, function()
			if self.Equipped and not self.Reloading then
				Hud.SetStatus(if self.Ammo <= 0 then "CARTRIDGE SPENT - press R" else "")
			end
		end)
		return
	end
	local firstId = nextShotId + 1
	nextShotId += pellets
	local tool = self.Tool
	if self.IsShotgun then
		Remotes.Fire:FireServer(tool, firstId, origin, directions, shellCode)
	else
		Remotes.Fire:FireServer(tool, firstId, origin, direction)
	end

	self.ShotCount += 1
	local every = ammo.TracerEvery or 1
	for i, dir in directions do
		local shotId = firstId + i - 1
		Bullets.Fire({
			Origin = origin,
			Direction = dir,
			Weapon = ammo,
			Ignore = { character, Effects.GetFolder() },
			ShowTracer = if pellets > 1 then i <= 3 else (every > 0 and self.ShotCount % every == 0),
			IsLocal = true,
			OnHit = function(result: RaycastResult, flightTime: number)
				Remotes.Hit:FireServer(tool, shotId, result.Instance, result.Position, flightTime)
			end,
			OnWorldHit = function(part: BasePart, position: Vector3, flightTime: number)
				Remotes.WorldHit:FireServer(tool, shotId, part, position, flightTime)
			end,
		})
	end

	-- 4) local effects
	local handle = tool:FindFirstChild("Handle") :: BasePart?
	-- the flash comes out of the gun you see in your hands (smaller: it's right by your face)
	local fpMuzzle = Viewmodel.GetMuzzlePart()
	local flashMod = if self:IsSuppressed() then 1 else (self.Mods and self.Mods.Flash or 1)
	Effects.MuzzleFlash(fpMuzzle or handle, direction, (ammo.FlashSize or 1) * flashMod * (if fpMuzzle then 0.6 else 1))
	Effects.PlaySound(handle, ammo.Sounds.Fire)
	Viewmodel.OnFire(if w.BoltAction then 1.6 elseif w.PumpAction then 2.0 * (ammo.RecoilScale or 1) else 1)
	if self.Ammo <= 0 and not w.BoltAction and not w.PumpAction then
		Viewmodel.SlideLock(true) -- last round: the slide stays back (pistols with a moving slide)
	end
	self:Kick(ammo.RecoilScale)
	self:UpdateAmmoHud()

	if w.PumpAction then
		-- rack the pump: ejects the hull and chambers the next shell
		task.delay(0.16, function()
			if self.Equipped then
				Viewmodel.Pump()
				Effects.PlaySound(tool:FindFirstChild("Handle"), w.Sounds.Pump)
			end
		end)
		Hud.SetStatus("PUMPING")
		task.delay(60 / w.RPM, function()
			if not self.Reloading and self.Equipped then
				Hud.SetStatus(if self.Ammo <= 0 then "EMPTY - press R" else "")
			end
		end)
	end

	if w.BoltAction and self.Ammo > 0 then
		task.delay(0.3, function()
			if self.Equipped then
				Viewmodel.Bolt()
			end
		end)
		task.delay(0.35, function()
			Effects.PlaySound(tool:FindFirstChild("Handle"), w.Sounds.Bolt)
		end)
		Hud.SetStatus("CYCLING BOLT")
		task.delay(60 / w.RPM, function()
			if not self.Reloading and self.Equipped then
				Hud.SetStatus("")
			end
		end)
	end
end

-- shotgun: choose which shell type R loads next (B)
function ClientGun:CycleAmmo()
	local order = self.Weapon.AmmoOrder
	if not order then
		return
	end
	local index = table.find(order, self.LoadType) or 0
	self.LoadType = order[index % #order + 1]
	if self.Reloading then
		Remotes.Reload:FireServer(self.Tool, self.LoadType) -- switch the shells being loaded
		Hud.SetStatus("LOADING " .. self.Weapon.AmmoTypes[self.LoadType].Label)
	end
	self:UpdateAmmoHud()
end

function ClientGun:CycleZero()
	local options = self.Weapon.ZeroOptions
	if not options then
		return
	end
	local index = table.find(options, self.ZeroDistance) or 0
	self.ZeroDistance = options[index % #options + 1]
	self:UpdateAmmoHud()
end

---------------------------------------------------------------------
-- ammo / reload
---------------------------------------------------------------------
function ClientGun:SyncAmmo()
	local serverAmmo = self.Tool:GetAttribute("Ammo")
	if serverAmmo then
		self.Ammo = serverAmmo
	end
	if self.IsShotgun then
		self.Shells = self.Tool:GetAttribute("Shells") or ""
		self.Ammo = #self.Shells
	end
	self:UpdateAmmoHud()
end

function ClientGun:UpdateAmmoHud()
	if not self.Equipped then
		return
	end
	if self.IsShotgun then
		local w = self.Weapon
		local load = w.AmmoTypes[self.LoadType]
		local chambered = Config.AmmoByCode(w, string.sub(self.Shells, 1, 1))
		Hud.SetAmmo(self.Ammo, self.Tool:GetAttribute("Reserve_" .. self.LoadType) or load.Reserve)
		Hud.SetWeapon(string.format("%s   NEXT: %s   LOAD: %s [B]", w.DisplayName,
			if chambered then chambered.Label else "EMPTY", load.Label))
		return
	end
	Hud.SetAmmo(self.Ammo, self.Tool:GetAttribute("Reserve") or self.Weapon.ReserveAmmo)
	local label = self.Weapon.DisplayName
	if self:IsSuppressed() then
		label ..= "  (SUPPRESSED)"
	elseif GunModels.AttachmentsOf(self.Tool).Muzzle == "Suppressor" then
		label ..= "   [N] suppressor"
	end
	if self.Weapon.ZeroOptions then
		label ..= string.format("   ZERO %d  [T]", self.ZeroDistance)
	end
	Hud.SetWeapon(label)
end

function ClientGun:Reload()
	local w = self.Weapon
	if w.ShellReload then
		return self:ReloadShells()
	end
	local reserve = self.Tool:GetAttribute("Reserve") or w.ReserveAmmo
	if self.Reloading or self.Ammo >= w.MagSize or reserve <= 0 then
		return
	end
	self.Reloading = true
	self.TriggerHeld = false
	self:SetAiming(false)
	Hud.SetStatus("RELOADING")
	Effects.PlaySound(self.Tool:FindFirstChild("Handle"), w.Sounds.Reload)
	local character = player.Character
	Viewmodel.Reload(w.ReloadTime * (if character then CharacterInfo.Multiplier(character, "ReloadMultiplier") else 1))
	Remotes.Reload:FireServer(self.Tool)
end

function ClientGun:FinishReload()
	self.Reloading = false
	Viewmodel.EndReload()
	Hud.SetStatus("")
	self:SyncAmmo()
	if self.Ammo > 0 then
		Viewmodel.SlideLock(false) -- slide release: it snaps forward and chambers a round
	end
	if self.Weapon.PumpAction and self.ReloadStartAmmo == 0 and self.Ammo > 0 and self.Equipped then
		-- loaded from empty: rack a shell into the chamber
		self.LastShot = os.clock() - 60 / self.Weapon.RPM + 0.5
		task.delay(0.2, function()
			if self.Equipped then
				Viewmodel.Pump()
				Effects.PlaySound(self.Tool:FindFirstChild("Handle"), self.Weapon.Sounds.Pump)
			end
		end)
	end
	self.ReloadStartAmmo = -1
end

-- pump shotgun: one shell at a time until full, out of that shell type, or you fire
function ClientGun:ShellTime(): number
	local character = player.Character
	return self.Weapon.ShellTime * (if character then CharacterInfo.Multiplier(character, "ReloadMultiplier") else 1)
end

function ClientGun:ReloadShells()
	local w = self.Weapon
	local reserve = self.Tool:GetAttribute("Reserve_" .. self.LoadType) or 0
	if self.Reloading or self.Ammo >= w.MagSize or reserve <= 0 then
		if reserve <= 0 and self.Ammo < w.MagSize then
			Hud.ShowMessage("NO " .. w.AmmoTypes[self.LoadType].Label .. " SHELLS LEFT  [B] to switch", Color3.fromRGB(255, 200, 90))
		end
		return
	end
	self.Reloading = true
	self.ReloadStartAmmo = self.Ammo
	self.TriggerHeld = false
	self:SetAiming(false)
	Hud.SetStatus("LOADING " .. w.AmmoTypes[self.LoadType].Label)
	local shellTime = self:ShellTime()
	local count = math.min(w.MagSize - self.Ammo, reserve)
	Viewmodel.Reload(w.ReloadStartTime + count * shellTime + 0.6)
	Remotes.Reload:FireServer(self.Tool, self.LoadType)
	task.delay(w.ReloadStartTime, function()
		if self.Reloading then
			Viewmodel.LoadShell(shellTime, w.AmmoTypes[self.LoadType].ShellColor)
		end
	end)
end

function ClientGun:OnShellLoaded()
	local w = self.Weapon
	Effects.PlaySound(self.Tool:FindFirstChild("Handle"), w.Sounds.Reload)
	local reserve = self.Tool:GetAttribute("Reserve_" .. self.LoadType) or 0
	if self.Ammo < w.MagSize and reserve > 0 then
		Viewmodel.LoadShell(self:ShellTime(), w.AmmoTypes[self.LoadType].ShellColor)
	end
end

---------------------------------------------------------------------
-- server -> client messages (connected once per client)
---------------------------------------------------------------------
Remotes.Feedback.OnClientEvent:Connect(function(kind: string, tool: any, data: any)
	local gun = if typeof(tool) == "Instance" then gunsByTool[tool] else nil
	if kind == "Hit" then
		Hud.ShowHit(data)
	elseif kind == "ReloadRejected" and gun then
		gun:FinishReload()
	elseif kind == "ShotRejected" and gun then
		gun:SyncAmmo()
	elseif kind == "Ammo" then
		Hud.ShowMessage(tostring(data), Color3.fromRGB(150, 230, 140))
	elseif kind == "Stealth" then
		Hud.ShowMessage(tostring(data), Color3.fromRGB(200, 200, 255))
	elseif kind == "Notice" and typeof(data) == "table" then
		Hud.ShowMessage(tostring(data.Text), if typeof(data.Color) == "Color3" then data.Color else nil)
	elseif kind == "SelfCut" then
		Hud.ShowMessage(string.format("CUT YOUR HAND ON THE GLASS  -%d", data), Color3.fromRGB(255, 90, 90))
	end
end)

-- other players' shots: fly a cosmetic copy of their bullet (no hit reporting)
local otherShotCount = 0
Remotes.Tracer.OnClientEvent:Connect(function(tool: Tool?, origin: Vector3, direction: any, shellCode: string?)
	if not tool then
		return
	end
	local weapon = Config.Weapons[tool.Name]
	if not weapon then
		return
	end
	if weapon.AmmoTypes then
		weapon = Config.AmmoByCode(weapon, shellCode) or weapon.AmmoTypes[weapon.DefaultAmmo]
	elseif tool:GetAttribute("Suppressed") then
		weapon = Config.SuppressedWeapon(tool.Name)
	end
	local directions = if typeof(direction) == "table" then direction else { direction }
	direction = directions[1]
	local ignore: { Instance } = { Effects.GetFolder() }
	if tool.Parent then
		table.insert(ignore, tool.Parent) -- the shooter's character
	end
	otherShotCount += 1
	local every = weapon.TracerEvery or 1
	for i, dir in directions do
		if typeof(dir) == "Vector3" then
			Bullets.Fire({
				Origin = origin,
				Direction = dir,
				Weapon = weapon,
				Ignore = ignore,
				ShowTracer = if #directions > 1 then i <= 3 else (every > 0 and otherShotCount % every == 0),
				IsLocal = false,
			})
		end
	end
	local handle = tool:FindFirstChild("Handle") :: BasePart?
	Effects.MuzzleFlash(handle, direction, weapon.FlashSize)
	Effects.PlaySound(handle, weapon.Sounds.Fire)
end)

Hud.SetVisible(false) -- builds the HUD so wound status shows even without a gun out

return ClientGun
