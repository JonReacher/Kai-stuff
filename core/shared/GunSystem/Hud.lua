--[[
	GunSystem / Hud (client only)
	Crosshair, ammo counter, hitmarker, hit log and wound status. Built in code so no UI assets are needed.
]]

local Players = game:GetService("Players")
local RunService = game:GetService("RunService")
local TweenService = game:GetService("TweenService")

local Config = require(script.Parent.Config)
local CharacterInfo = require(script.Parent.CharacterInfo)

local player = Players.LocalPlayer

local Hud = {}

local gui: ScreenGui? = nil
local refs: { [string]: any } = {}

local function label(name: string, parent: Instance, props: { [string]: any }): TextLabel
	local l = Instance.new("TextLabel")
	l.Name = name
	l.BackgroundTransparency = 1
	l.Font = Enum.Font.GothamBold
	l.TextColor3 = Color3.new(1, 1, 1)
	l.TextStrokeTransparency = 0.5
	local anyLabel: any = l
	for k, v in props do
		anyLabel[k] = v
	end
	l.Parent = parent
	return l
end

local function bar(parent: Instance, size: UDim2, position: UDim2, rotation: number?): Frame
	local f = Instance.new("Frame")
	f.AnchorPoint = Vector2.new(0.5, 0.5)
	f.BorderSizePixel = 0
	f.BackgroundColor3 = Color3.new(1, 1, 1)
	f.Size = size
	f.Position = position
	f.Rotation = rotation or 0
	f.Parent = parent
	return f
end

local function build()
	local screen = Instance.new("ScreenGui")
	screen.Name = "GunHud"
	screen.ResetOnSpawn = false
	screen.IgnoreGuiInset = true -- so the screen centre matches the mouse lock position
	screen.Enabled = false
	screen.Parent = player:WaitForChild("PlayerGui")

	-- Crosshair: 4 ticks around the centre
	local cross = Instance.new("Frame")
	cross.Name = "Crosshair"
	cross.BackgroundTransparency = 1
	cross.AnchorPoint = Vector2.new(0.5, 0.5)
	cross.Position = UDim2.fromScale(0.5, 0.5)
	cross.Size = UDim2.fromOffset(60, 60)
	cross.Parent = screen
	refs.CrossTicks = {
		bar(cross, UDim2.fromOffset(2, 8), UDim2.new(0.5, 0, 0.5, -10)),
		bar(cross, UDim2.fromOffset(2, 8), UDim2.new(0.5, 0, 0.5, 10)),
		bar(cross, UDim2.fromOffset(8, 2), UDim2.new(0.5, -10, 0.5, 0)),
		bar(cross, UDim2.fromOffset(8, 2), UDim2.new(0.5, 10, 0.5, 0)),
	}
	refs.Crosshair = cross

	-- Scope overlay: a clear circle with a huge black stroke around it, plus thin reticle lines
	local scope = Instance.new("Frame")
	scope.Name = "Scope"
	scope.AnchorPoint = Vector2.new(0.5, 0.5)
	scope.Position = UDim2.fromScale(0.5, 0.5)
	scope.Size = UDim2.fromScale(0.9, 0.9)
	scope.SizeConstraint = Enum.SizeConstraint.RelativeYY -- stays a circle on any screen
	scope.BackgroundTransparency = 1
	scope.Visible = false
	scope.Parent = screen
	local corner = Instance.new("UICorner")
	corner.CornerRadius = UDim.new(0.5, 0)
	corner.Parent = scope
	local stroke = Instance.new("UIStroke")
	stroke.Color = Color3.new(0, 0, 0)
	stroke.Thickness = 3000
	stroke.Parent = scope
	for _, size in { UDim2.new(1, 0, 0, 1), UDim2.new(0, 1, 1, 0) } do
		local line = bar(scope, size, UDim2.fromScale(0.5, 0.5))
		line.BackgroundColor3 = Color3.new(0, 0, 0)
	end
	local dot = bar(scope, UDim2.fromOffset(4, 4), UDim2.fromScale(0.5, 0.5))
	dot.BackgroundColor3 = Color3.fromRGB(200, 30, 30)
	refs.Scope = scope

	-- Hitmarker: an X made of 4 short diagonal bars
	local hit = Instance.new("Frame")
	hit.Name = "Hitmarker"
	hit.BackgroundTransparency = 1
	hit.AnchorPoint = Vector2.new(0.5, 0.5)
	hit.Position = UDim2.fromScale(0.5, 0.5)
	hit.Size = UDim2.fromOffset(40, 40)
	hit.Visible = false
	hit.Parent = screen
	refs.HitBars = {
		bar(hit, UDim2.fromOffset(2, 9), UDim2.new(0.5, -9, 0.5, -9), -45),
		bar(hit, UDim2.fromOffset(2, 9), UDim2.new(0.5, 9, 0.5, -9), 45),
		bar(hit, UDim2.fromOffset(2, 9), UDim2.new(0.5, -9, 0.5, 9), 45),
		bar(hit, UDim2.fromOffset(2, 9), UDim2.new(0.5, 9, 0.5, 9), -45),
	}
	refs.Hitmarker = hit

	refs.HitLog = label("HitLog", screen, {
		AnchorPoint = Vector2.new(0.5, 0),
		Position = UDim2.new(0.5, 0, 0.5, 40),
		Size = UDim2.fromOffset(560, 24),
		TextSize = 16,
		Text = "",
		TextTransparency = 1,
		TextStrokeTransparency = 1,
	})

	-- Ammo (bottom right)
	refs.Weapon = label("Weapon", screen, {
		AnchorPoint = Vector2.new(1, 1),
		Position = UDim2.new(1, -30, 1, -70),
		Size = UDim2.fromOffset(250, 22),
		TextSize = 18,
		TextXAlignment = Enum.TextXAlignment.Right,
		Text = "",
	})
	refs.Ammo = label("Ammo", screen, {
		AnchorPoint = Vector2.new(1, 1),
		Position = UDim2.new(1, -30, 1, -30),
		Size = UDim2.fromOffset(250, 40),
		TextSize = 34,
		TextXAlignment = Enum.TextXAlignment.Right,
		Text = "",
	})
	refs.Status = label("Status", screen, {
		AnchorPoint = Vector2.new(0.5, 0),
		Position = UDim2.new(0.5, 0, 0.5, 70),
		Size = UDim2.fromOffset(300, 24),
		TextSize = 18,
		TextColor3 = Color3.fromRGB(255, 200, 80),
		Text = "",
	})

	-- Wounds (bottom left) - visible even without a gun, so it lives in its own always-on gui
	local woundGui = Instance.new("ScreenGui")
	woundGui.Name = "WoundHud"
	woundGui.ResetOnSpawn = false
	woundGui.Parent = player.PlayerGui
	refs.Wounds = label("Wounds", woundGui, {
		AnchorPoint = Vector2.new(0, 1),
		Position = UDim2.new(0, 30, 1, -96), -- above the hotbar, even in a narrow window
		Size = UDim2.fromOffset(340, 160),
		TextSize = 17,
		TextXAlignment = Enum.TextXAlignment.Left,
		TextYAlignment = Enum.TextYAlignment.Bottom,
		TextColor3 = Color3.fromRGB(255, 90, 90),
		RichText = true,
		Text = "",
	})

	-- Breath bar (only while aiming a weapon with sway)
	local breath = Instance.new("Frame")
	breath.Name = "Breath"
	breath.AnchorPoint = Vector2.new(0.5, 1)
	breath.Position = UDim2.new(0.5, 0, 1, -40)
	breath.Size = UDim2.fromOffset(160, 6)
	breath.BackgroundColor3 = Color3.fromRGB(30, 30, 30)
	breath.BackgroundTransparency = 0.3
	breath.BorderSizePixel = 0
	breath.Visible = false
	breath.Parent = woundGui
	local fill = Instance.new("Frame")
	fill.Name = "Fill"
	fill.BorderSizePixel = 0
	fill.BackgroundColor3 = Color3.fromRGB(150, 210, 255)
	fill.Size = UDim2.fromScale(1, 1)
	fill.Parent = breath
	refs.Breath = breath
	refs.BreathFill = fill
	refs.BreathLabel = label("BreathLabel", breath, {
		AnchorPoint = Vector2.new(0.5, 1),
		Position = UDim2.new(0.5, 0, 0, -2),
		Size = UDim2.fromOffset(240, 16),
		TextSize = 13,
		Text = "SHIFT: hold breath",
	})

	refs.Message = label("Message", woundGui, {
		AnchorPoint = Vector2.new(0.5, 0),
		Position = UDim2.new(0.5, 0, 0.5, 100),
		Size = UDim2.fromOffset(600, 26),
		TextSize = 18,
		Text = "",
		TextTransparency = 1,
		TextStrokeTransparency = 1,
	})

	-- Downed / unconscious overlay
	local overlay = Instance.new("Frame")
	overlay.Name = "DownOverlay"
	overlay.Size = UDim2.fromScale(1, 1)
	overlay.BackgroundColor3 = Color3.fromRGB(90, 0, 0)
	overlay.BackgroundTransparency = 0.55
	overlay.BorderSizePixel = 0
	overlay.Visible = false
	overlay.Parent = woundGui
	woundGui.IgnoreGuiInset = true
	woundGui.DisplayOrder = 5
	refs.Overlay = overlay
	refs.OverlayText = label("OverlayText", overlay, {
		AnchorPoint = Vector2.new(0.5, 0.5),
		Position = UDim2.fromScale(0.5, 0.45),
		Size = UDim2.fromOffset(600, 120),
		TextSize = 26,
		Text = "",
	})

	gui = screen

	-- status, read from character attributes the server sets
	RunService.Heartbeat:Connect(function()
		local character = player.Character
		if not character then
			refs.Wounds.Text = ""
			overlay.Visible = false
			return
		end
		local now = workspace:GetServerTimeNow()
		local lines = {}
		local bleedRate = character:GetAttribute("BleedRate") or 0
		local bandages = player:GetAttribute("Bandages") or 0
		local bandagingUntil = character:GetAttribute("BandagingUntil")
		if bandagingUntil and bandagingUntil > now then
			table.insert(lines, string.format('<font color="#a0e890">BANDAGING  %.1f s</font>', bandagingUntil - now))
		elseif bleedRate > 0 then
			table.insert(lines, string.format("BLEEDING  %.1f HP/s", bleedRate))
			if bleedRate >= Config.Bandage.MaxBleedRate then
				table.insert(lines, '<font color="#ff8070">TOO FAST TO BANDAGE</font>')
			elseif bandages > 0 then
				table.insert(lines, '<font color="#a0e890">[K] BANDAGE</font>')
			end
		end
		table.insert(lines, string.format('<font color="#cfcfcf">BANDAGES %d</font>', bandages))
		if (character:GetAttribute("OnFireUntil") or 0) > now then
			table.insert(lines, '<font color="#ffa040">ON FIRE</font>')
		end
		for _, name in CharacterInfo.GetInjuries(character) do
			local injury = Config.Injuries[name]
			if injury then
				table.insert(lines, injury.Label)
			end
		end
		if (character:GetAttribute("LegWoundUntil") or 0) > now then
			table.insert(lines, "LEG WOUND - slowed")
		end
		if (character:GetAttribute("ArmWoundUntil") or 0) > now then
			table.insert(lines, "ARM WOUND - unsteady aim")
		end
		local stance = CharacterInfo.GetStance(character)
		if stance ~= "Stand" then
			table.insert(lines, '<font color="#dddddd">' .. string.upper(stance) .. "</font>")
		end
		local vest = character:GetAttribute("VestArmor") or 0
		local helmet = character:GetAttribute("HelmetArmor") or 0
		if vest > 0 or helmet > 0 then
			table.insert(lines, string.format('<font color="#9ecbff">VEST %d  HELMET %d</font>', vest, helmet))
		end
		refs.Wounds.Text = table.concat(lines, "\n")

		local humanoid = character:FindFirstChildOfClass("Humanoid")
		if humanoid and humanoid.Health <= 0 then
			overlay.Visible = true
			overlay.BackgroundColor3 = Color3.new(0, 0, 0)
			refs.OverlayText.Text = "YOU DIED"
		elseif character:GetAttribute("Downed") then
			overlay.Visible = true
			overlay.BackgroundColor3 = Color3.fromRGB(90, 0, 0)
			refs.OverlayText.Text = string.format("YOU ARE DOWN\nbleeding out in %d s\nsomeone can revive you (hold F)",
				math.ceil(CharacterInfo.TimeLeft(character, "DownedUntil")))
		elseif character:GetAttribute("Unconscious") then
			overlay.Visible = true
			overlay.BackgroundColor3 = Color3.new(0, 0, 0)
			refs.OverlayText.Text = string.format("UNCONSCIOUS\n%d s", math.ceil(CharacterInfo.TimeLeft(character, "UnconsciousUntil")))
		else
			overlay.Visible = false
		end
	end)
end

local function ensure()
	if not gui then
		build()
	end
end

function Hud.SetVisible(visible: boolean)
	ensure()
	local screen = gui :: ScreenGui
	screen.Enabled = visible
end

function Hud.SetWeapon(name: string)
	ensure()
	refs.Weapon.Text = name
end

function Hud.SetAmmo(ammo: number, reserve: number)
	ensure()
	refs.Ammo.Text = string.format("%d / %d", ammo, reserve)
	refs.Ammo.TextColor3 = ammo == 0 and Color3.fromRGB(255, 80, 80) or Color3.new(1, 1, 1)
end

function Hud.SetAmmoText(text: string)
	ensure()
	refs.Ammo.Text = text
	refs.Ammo.TextColor3 = Color3.new(1, 1, 1)
end

function Hud.SetStatus(text: string)
	ensure()
	refs.Status.Text = text
end

function Hud.SetBreath(fraction: number, visible: boolean, exhausted: boolean, holding: boolean)
	ensure()
	refs.Breath.Visible = visible
	if not visible then
		return
	end
	refs.BreathFill.Size = UDim2.fromScale(math.clamp(fraction, 0, 1), 1)
	refs.BreathFill.BackgroundColor3 = if exhausted then Color3.fromRGB(255, 90, 90) else Color3.fromRGB(150, 210, 255)
	refs.BreathLabel.Text = if exhausted then "OUT OF BREATH" elseif holding then "HOLDING BREATH" else "SHIFT: hold breath"
end

local aimingSights = false
local function refreshCrosshair()
	refs.Crosshair.Visible = not refs.Scope.Visible and not aimingSights
end

function Hud.SetScope(scoped: boolean)
	ensure()
	if refs.Scope.Visible ~= scoped then
		refs.Scope.Visible = scoped
		refreshCrosshair()
	end
end

-- while aiming down the sights there's no crosshair: the sights are the crosshair
function Hud.SetAimingSights(on: boolean)
	ensure()
	aimingSights = on
	refreshCrosshair()
end

-- spreadDegrees -> crosshair gap, so the crosshair shows how accurate you are right now
function Hud.SetSpread(spreadDegrees: number)
	ensure()
	local camera = workspace.CurrentCamera
	local viewportHeight = camera.ViewportSize.Y
	local pixels = math.tan(math.rad(spreadDegrees)) / math.tan(math.rad(camera.FieldOfView / 2)) * (viewportHeight / 2)
	local gap = math.clamp(pixels, 4, 120) + 4
	local t = refs.CrossTicks
	t[1].Position = UDim2.new(0.5, 0, 0.5, -gap)
	t[2].Position = UDim2.new(0.5, 0, 0.5, gap)
	t[3].Position = UDim2.new(0.5, -gap, 0.5, 0)
	t[4].Position = UDim2.new(0.5, gap, 0.5, 0)
	refs.Crosshair.Size = UDim2.fromOffset(gap * 2 + 20, gap * 2 + 20)
end

-- a short line of text under the crosshair (always visible, even without a weapon out)
local messageToken = 0
function Hud.ShowMessage(message: string, color: Color3?)
	ensure()
	messageToken += 1
	local token = messageToken
	local label = refs.Message :: TextLabel
	label.Text = message
	label.TextColor3 = color or Color3.new(1, 1, 1)
	label.TextTransparency = 0
	label.TextStrokeTransparency = 0.5
	task.delay(2.5, function()
		if token == messageToken then
			TweenService:Create(label, TweenInfo.new(0.5), { TextTransparency = 1, TextStrokeTransparency = 1 }):Play()
		end
	end)
end

local hitToken = 0
function Hud.ShowHit(info: { Zone: string, Damage: number, Killed: boolean, Armor: boolean, Penetrated: boolean?, Distance: number?, Injury: string?, Downed: boolean? })
	ensure()
	hitToken += 1
	local token = hitToken

	local color = Color3.new(1, 1, 1)
	if info.Killed then
		color = Color3.fromRGB(255, 60, 60)
	elseif info.Zone == "Head" then
		color = Color3.fromRGB(255, 220, 60)
	elseif info.Armor then
		color = Color3.fromRGB(120, 180, 255)
	end
	for _, b in refs.HitBars do
		b.BackgroundColor3 = color
	end
	refs.Hitmarker.Visible = true

	local zone = Config.Zones[info.Zone]
	local label = if zone then zone.Label else string.upper(tostring(info.Zone))
	local text = if info.Damage > 0 then string.format("%s  %d", label, info.Damage) else label
	if info.Armor and info.Damage > 0 then
		text ..= "  (ARMOR)"
	end
	if info.Penetrated then
		text ..= "  (WALLBANG)"
	end
	if info.Distance then
		text ..= string.format("  %dst", info.Distance)
	end
	if info.Injury then
		text ..= "  " .. info.Injury
	end
	if info.Killed then
		text ..= "  KILL"
	elseif info.Downed then
		text ..= "  DOWNED"
	end
	local log = refs.HitLog :: TextLabel
	log.Text = text
	log.TextColor3 = color
	log.TextTransparency = 0
	log.TextStrokeTransparency = 0.5

	task.delay(0.12, function()
		if token == hitToken then
			refs.Hitmarker.Visible = false
		end
	end)
	task.delay(0.8, function()
		if token == hitToken then
			TweenService:Create(log, TweenInfo.new(0.4), { TextTransparency = 1, TextStrokeTransparency = 1 }):Play()
		end
	end)
end

return Hud
