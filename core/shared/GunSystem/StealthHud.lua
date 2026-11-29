--[[
	GunSystem / StealthHud (client)
	  * Over every enemy that's noticing you: a small meter that fills as they become sure
	    ("?" yellow), and turns into a red "!" once they've spotted you.
	  * Top of the screen: HIDDEN / SUSPICIOUS / SEARCHING / DETECTED, the worst of them all.
	  * A prompt when you're right behind someone you could take down (Z), and when a body
	    is in reach to drag (J).
	Reads the enemy attributes EnemyAI sets: Awareness (0-1), AwareOf (player name), AIState.
	Also applies the tag settings (Config.Tags, switchable in the menu's SETTINGS; stored as
	player attributes SettingEnemyLabels / SettingDetectionHud / SettingDummyLabels).
	No tag is drawn through walls (AlwaysOnTop is off): you only see what's in view.
]]

local Players = game:GetService("Players")
local RunService = game:GetService("RunService")

local GunSystem = script.Parent
local Config = require(GunSystem.Config)
local CharacterInfo = require(GunSystem.CharacterInfo)

local player = Players.LocalPlayer
local S = Config.Stealth

local StealthHud = {}

local gui: ScreenGui? = nil
local status: TextLabel? = nil
local hint: TextLabel? = nil
local meters: { [Model]: { Gui: BillboardGui, Fill: Frame, Mark: TextLabel } } = {}

local function makeMeter(enemy: Model)
	local head = enemy:FindFirstChild("Head")
	if not head then
		return nil
	end
	local bb = Instance.new("BillboardGui")
	bb.Name = "DetectionMeter"
	bb.Size = UDim2.fromOffset(26, 34)
	bb.StudsOffset = Vector3.new(0, 3.7, 0)
	bb.AlwaysOnTop = false -- no x-ray: hidden behind walls like the enemy is
	bb.MaxDistance = 220
	bb.Adornee = head
	local back = Instance.new("Frame")
	back.Size = UDim2.new(0, 8, 1, -12)
	back.Position = UDim2.new(0.5, -4, 0, 12)
	back.BackgroundColor3 = Color3.fromRGB(20, 20, 20)
	back.BackgroundTransparency = 0.35
	back.BorderSizePixel = 0
	back.Parent = bb
	local fill = Instance.new("Frame")
	fill.AnchorPoint = Vector2.new(0, 1)
	fill.Position = UDim2.fromScale(0, 1)
	fill.Size = UDim2.fromScale(1, 0)
	fill.BorderSizePixel = 0
	fill.BackgroundColor3 = Color3.fromRGB(255, 205, 60)
	fill.Parent = back
	local mark = Instance.new("TextLabel")
	mark.Size = UDim2.new(1, 0, 0, 14)
	mark.BackgroundTransparency = 1
	mark.Font = Enum.Font.GothamBlack
	mark.TextSize = 14
	mark.Text = "?"
	mark.TextColor3 = Color3.fromRGB(255, 205, 60)
	mark.TextStrokeTransparency = 0.3
	mark.Parent = bb
	bb.Parent = player:WaitForChild("PlayerGui"):FindFirstChild("StealthHud")
	return { Gui = bb, Fill = fill, Mark = mark }
end

local function ensureGui()
	if gui and gui.Parent then
		return
	end
	local g = Instance.new("ScreenGui")
	g.Name = "StealthHud"
	g.ResetOnSpawn = false
	g.IgnoreGuiInset = true
	g.DisplayOrder = 5
	local s = Instance.new("TextLabel")
	s.Name = "Status"
	s.AnchorPoint = Vector2.new(0.5, 0)
	s.Position = UDim2.new(0.5, 0, 0, 58)
	s.Size = UDim2.fromOffset(240, 22)
	s.BackgroundTransparency = 1
	s.Font = Enum.Font.GothamBold
	s.TextSize = 15
	s.TextStrokeTransparency = 0.4
	s.Text = ""
	s.Parent = g
	local h = Instance.new("TextLabel")
	h.Name = "Hint"
	h.AnchorPoint = Vector2.new(0.5, 0)
	h.Position = UDim2.new(0.5, 0, 0.62, 0)
	h.Size = UDim2.fromOffset(320, 20)
	h.BackgroundTransparency = 1
	h.Font = Enum.Font.GothamBold
	h.TextSize = 14
	h.TextColor3 = Color3.new(1, 1, 1)
	h.TextStrokeTransparency = 0.3
	h.Text = ""
	h.Parent = g
	g.Parent = player:WaitForChild("PlayerGui")
	gui, status, hint = g, s, h
end

-- the NPC you're standing behind (same test the server uses), and a body in reach
local function takedownTarget(character: Model): Model?
	local root = character:FindFirstChild("HumanoidRootPart") :: BasePart?
	if not root then
		return nil
	end
	local rear = math.cos(math.rad(S.TakedownRearAngle))
	for _, folderName in { "Enemies", "Dummies" } do
		local f = workspace:FindFirstChild(folderName)
		for _, c in (if f then f:GetChildren() else {}) do
			local h = c:FindFirstChildOfClass("Humanoid")
			local r = c:FindFirstChild("HumanoidRootPart") :: BasePart?
			if h and r and h.Health > 0 and not CharacterInfo.IsIncapacitated(c) and not c:GetAttribute("Surrendered")
				and not c:GetAttribute("Friendly") then
				local offset = Vector3.new(root.Position.X - r.Position.X, 0, root.Position.Z - r.Position.Z)
				local look = Vector3.new(r.CFrame.LookVector.X, 0, r.CFrame.LookVector.Z)
				if offset.Magnitude < S.TakedownRange and offset.Magnitude > 0.1 and look.Magnitude > 0.1
					and look.Unit:Dot(offset.Unit) <= -rear then
					return c
				end
			end
		end
	end
	return nil
end

local function bodyInReach(character: Model): boolean
	local root = character:FindFirstChild("HumanoidRootPart") :: BasePart?
	if not root then
		return false
	end
	for _, folderName in { "Enemies", "Dummies" } do
		local f = workspace:FindFirstChild(folderName)
		for _, c in (if f then f:GetChildren() else {}) do
			local h = c:FindFirstChildOfClass("Humanoid")
			local torso = c:FindFirstChild("UpperTorso") :: BasePart?
			if h and torso and (h.Health <= 0 or c:GetAttribute("Unconscious") or c:GetAttribute("Downed"))
				and (torso.Position - root.Position).Magnitude < S.DragRange then
				return true
			end
		end
	end
	return false
end

local Tags = Config.Tags
local function setting(name: string): boolean
	if not Tags.Allowed then
		return false
	end
	local v = player:GetAttribute("Setting" .. name)
	if v == nil then
		return Tags[name] == true
	end
	return v == true
end

-- enemy labels / dummy readouts on or off
local function applyLabels()
	local showEnemy = setting("EnemyLabels")
	local enemies = workspace:FindFirstChild("Enemies")
	for _, e in (if enemies then enemies:GetChildren() else {}) do
		local head = e:FindFirstChild("Head")
		local label = head and head:FindFirstChild("AILabel")
		if label and label:IsA("BillboardGui") and label.Enabled ~= showEnemy then
			label.Enabled = showEnemy
		end
	end
	local showDummy = setting("DummyLabels")
	local dummies = workspace:FindFirstChild("Dummies")
	for _, d in (if dummies then dummies:GetChildren() else {}) do
		local head = d:FindFirstChild("Head")
		local label = head and head:FindFirstChild("DummyLabel")
		if label and label:IsA("BillboardGui") and label.Enabled ~= showDummy then
			label.Enabled = showDummy
		end
	end
end

local function update()
	ensureGui()
	applyLabels()
	local inMenu = player:GetAttribute("MenuOpen") == true
	if gui and gui.Enabled == inMenu then
		gui.Enabled = not inMenu
	end
	local hud = setting("DetectionHud")
	local enemies = workspace:FindFirstChild("Enemies")
	local worst = 0 -- 0 hidden, 1 suspicious, 2 searching, 3 detected
	local seen: { [Model]: boolean } = {}
	for _, e in (if enemies then enemies:GetChildren() else {}) do
		local h = e:FindFirstChildOfClass("Humanoid")
		if not h or h.Health <= 0 or CharacterInfo.IsIncapacitated(e) or e:GetAttribute("Surrendered") then
			continue
		end
		local state = e:GetAttribute("AIState")
		local aware = e:GetAttribute("Awareness") or 0
		local mine = e:GetAttribute("AwareOf") == player.Name
		local level = 0
		if state == "Combat" then
			level = 3
		elseif state == "Search" then
			level = 2
		elseif mine and aware > 0.02 then
			level = 1
		end
		worst = math.max(worst, level)
		if level > 0 and hud then
			seen[e] = true
			local m = meters[e]
			if not m or not m.Gui.Parent then
				m = makeMeter(e)
				meters[e] = m
			end
			if m then
				local detected = state == "Combat"
				local fillAmount = if detected or state == "Search" then 1 else aware
				m.Fill.Size = UDim2.fromScale(1, math.clamp(fillAmount, 0, 1))
				local color = if detected then Color3.fromRGB(255, 70, 60)
					elseif state == "Search" then Color3.fromRGB(255, 150, 50)
					else Color3.fromRGB(255, 205, 60)
				m.Fill.BackgroundColor3 = color
				m.Mark.TextColor3 = color
				m.Mark.Text = if detected then "!" else "?"
			end
		end
	end
	for e, m in meters do
		if not seen[e] then
			m.Gui:Destroy()
			meters[e] = nil
		end
	end

	local s = status :: TextLabel
	if not hud or not enemies or #enemies:GetChildren() == 0 then
		s.Text = ""
	elseif worst == 3 then
		s.Text, s.TextColor3 = "DETECTED", Color3.fromRGB(255, 70, 60)
	elseif worst == 2 then
		s.Text, s.TextColor3 = "SEARCHING", Color3.fromRGB(255, 150, 50)
	elseif worst == 1 then
		s.Text, s.TextColor3 = "SUSPICIOUS", Color3.fromRGB(255, 205, 60)
	else
		s.Text, s.TextColor3 = "HIDDEN", Color3.fromRGB(140, 200, 140)
	end

	-- prompts
	local character = player.Character
	local text = ""
	if character and not CharacterInfo.IsIncapacitated(character) and not character:GetAttribute("TakedownLock") then
		if character:GetAttribute("Dragging") then
			text = "[J] let go of the body"
		elseif takedownTarget(character) then
			local tool = character:FindFirstChildOfClass("Tool")
			text = if tool and tool.Name == "Knife" then "[Z] knife takedown (silent kill)" else "[Z] chokehold takedown"
		elseif bodyInReach(character) then
			text = "[J] drag body"
		end
	end
	(hint :: TextLabel).Text = text
end

local started = false
function StealthHud.Start()
	if started then
		return
	end
	started = true
	local acc = 0
	RunService.Heartbeat:Connect(function(dt)
		acc += dt
		if acc < 0.1 then
			return
		end
		acc = 0
		local ok, err = pcall(update)
		if not ok then
			warn("[StealthHud] " .. tostring(err))
		end
	end)
end

return StealthHud
