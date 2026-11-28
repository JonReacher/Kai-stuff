--[[
	GunSystem / RadialWheel (client)
	The action wheel for actions without their own gamepad button (Config.Input.Wheel).
	Open / close: the "Wheel" action (gamepad View button, keyboard L).
	  * Point a stick (gamepad) or move the mouse (keyboard) toward an action to highlight it.
	  * A or left click: do it.  B, View or L again: close without doing anything.
	While it's open, every other action is paused (Input.Suspended) and the sticks, A, B and the
	triggers go to the wheel, not to the game. Each entry triggers the action of the same name
	(Input.Trigger), unless Start was given a function for it.
]]

local ContextActionService = game:GetService("ContextActionService")
local Players = game:GetService("Players")
local UserInputService = game:GetService("UserInputService")

local Config = require(script.Parent:WaitForChild("Config"))
local Input = require(script.Parent:WaitForChild("Input"))

local RadialWheel = {}

local AMBER = Color3.fromRGB(235, 190, 90)
local RADIUS = 150
local SINK = "GunSystemActionWheel"

local player = Players.LocalPlayer
local items = Config.Input.Wheel
local custom: { [string]: () -> () } = {}
local gui: ScreenGui? = nil
local labels: { TextLabel } = {}
local isOpen = false
local selected: number? = nil
local mouseAcc = Vector2.zero
local mouseConn: RBXScriptConnection? = nil

local function build()
	local g = Instance.new("ScreenGui")
	g.Name = "ActionWheel"
	g.ResetOnSpawn = false
	g.IgnoreGuiInset = true
	g.DisplayOrder = 30
	g.Enabled = false
	local ring = Instance.new("Frame")
	ring.Name = "Ring"
	ring.AnchorPoint = Vector2.new(0.5, 0.5)
	ring.Position = UDim2.fromScale(0.5, 0.5)
	ring.Size = UDim2.fromOffset(RADIUS * 2 + 140, RADIUS * 2 + 80)
	ring.BackgroundTransparency = 1
	ring.Parent = g
	-- fits small screens (and the TV-safe area on a console)
	local scale = Instance.new("UIScale")
	local function fit()
		local h = workspace.CurrentCamera.ViewportSize.Y
		scale.Scale = math.clamp(h / 760, 0.55, 1.25)
	end
	fit()
	workspace.CurrentCamera:GetPropertyChangedSignal("ViewportSize"):Connect(fit)
	scale.Parent = ring
	local hub = Instance.new("TextLabel")
	hub.AnchorPoint = Vector2.new(0.5, 0.5)
	hub.Position = UDim2.fromScale(0.5, 0.5)
	hub.Size = UDim2.fromOffset(120, 120)
	hub.BackgroundColor3 = Color3.fromRGB(12, 12, 14)
	hub.BackgroundTransparency = 0.25
	hub.Font = Enum.Font.GothamBold
	hub.TextSize = 12
	hub.TextWrapped = true
	hub.TextColor3 = Color3.fromRGB(200, 200, 200)
	hub.Text = "ACTIONS"
	hub.Name = "Hub"
	hub.Parent = ring
	local corner = Instance.new("UICorner")
	corner.CornerRadius = UDim.new(1, 0)
	corner.Parent = hub
	local n = #items
	for i, item in items do
		local angle = (i - 1) / n * math.pi * 2 -- 0 = top, clockwise
		local l = Instance.new("TextLabel")
		l.Name = item[1]
		l.AnchorPoint = Vector2.new(0.5, 0.5)
		l.Position = UDim2.new(0.5, math.sin(angle) * RADIUS, 0.5, -math.cos(angle) * RADIUS)
		l.Size = UDim2.fromOffset(128, 34)
		l.BackgroundColor3 = Color3.fromRGB(14, 14, 16)
		l.BackgroundTransparency = 0.2
		l.Font = Enum.Font.GothamBold
		l.TextSize = 13
		l.TextColor3 = Color3.fromRGB(235, 235, 230)
		l.Text = item[2] or item[1]
		local c = Instance.new("UICorner")
		c.CornerRadius = UDim.new(0, 6)
		c.Parent = l
		local stroke = Instance.new("UIStroke")
		stroke.Color = AMBER
		stroke.Thickness = 2
		stroke.Transparency = 1
		stroke.ApplyStrokeMode = Enum.ApplyStrokeMode.Border
		stroke.Parent = l
		l.Parent = ring
		labels[i] = l
	end
	g.Parent = player:WaitForChild("PlayerGui")
	gui = g
end

local function highlight(index: number?)
	selected = index
	for i, l in labels do
		local on = i == index
		l.BackgroundColor3 = if on then Color3.fromRGB(60, 48, 20) else Color3.fromRGB(14, 14, 16)
		local stroke = l:FindFirstChildOfClass("UIStroke")
		if stroke then
			stroke.Transparency = if on then 0 else 1
		end
	end
	local hub = gui and gui.Ring:FindFirstChild("Hub") :: TextLabel?
	if hub then
		hub.Text = if index then (items[index][2] or items[index][1]) else "ACTIONS"
	end
end

-- a direction (x right, y up) picks the entry it points at
local function pick(dir: Vector2)
	local n = #items
	local angle = math.atan2(dir.X, dir.Y) % (math.pi * 2)
	local step = math.pi * 2 / n
	highlight(math.floor((angle + step / 2) / step) % n + 1)
end

local close: () -> ()

local function choose()
	local index = selected
	close()
	if not index then
		return
	end
	local name = items[index][1]
	if custom[name] then
		task.spawn(custom[name])
	else
		Input.Trigger(name)
	end
end

local function onSink(_: string, state: Enum.UserInputState, input: InputObject)
	if input.KeyCode == Enum.KeyCode.Thumbstick1 or input.KeyCode == Enum.KeyCode.Thumbstick2 then
		local v = Vector2.new(input.Position.X, input.Position.Y)
		if v.Magnitude >= Config.Input.StickDeadzone then
			pick(v)
		end
	elseif state == Enum.UserInputState.Begin then
		if input.KeyCode == Enum.KeyCode.ButtonA or input.UserInputType == Enum.UserInputType.MouseButton1 then
			choose()
		elseif input.KeyCode == Enum.KeyCode.ButtonB then
			close()
		end
	end
	return Enum.ContextActionResult.Sink
end

local function open()
	if isOpen or player:GetAttribute("MenuOpen") then
		return
	end
	local character = player.Character
	local humanoid = character and character:FindFirstChildOfClass("Humanoid")
	if not humanoid or humanoid.Health <= 0 then
		return
	end
	if not gui then
		build()
	end
	isOpen = true
	Input.Suspended = true
	mouseAcc = Vector2.zero
	highlight(nil)
	;(gui :: ScreenGui).Enabled = true
	ContextActionService:BindActionAtPriority(SINK, onSink, false, Enum.ContextActionPriority.High.Value + 100,
		Enum.KeyCode.Thumbstick1, Enum.KeyCode.Thumbstick2, Enum.KeyCode.ButtonA, Enum.KeyCode.ButtonB,
		Enum.KeyCode.ButtonR2, Enum.KeyCode.ButtonL2, Enum.UserInputType.MouseButton1)
	-- keyboard: the mouse is locked in first person, so its movement points instead
	mouseConn = UserInputService.InputChanged:Connect(function(input)
		if input.UserInputType == Enum.UserInputType.MouseMovement then
			mouseAcc += Vector2.new(input.Delta.X, -input.Delta.Y)
			if mouseAcc.Magnitude > 120 then
				mouseAcc = mouseAcc.Unit * 120
			end
			if mouseAcc.Magnitude > 25 then
				pick(mouseAcc)
			end
		end
	end)
end

close = function()
	if not isOpen then
		return
	end
	isOpen = false
	Input.Suspended = false
	ContextActionService:UnbindAction(SINK)
	if mouseConn then
		mouseConn:Disconnect()
		mouseConn = nil
	end
	if gui then
		gui.Enabled = false
	end
end

function RadialWheel.IsOpen(): boolean
	return isOpen
end

-- handlers: optional { [actionName] = fn } for entries that aren't plain actions
function RadialWheel.Start(handlers: { [string]: () -> () }?)
	custom = handlers or {}
	Input.Began("Wheel", function()
		if isOpen then
			close()
		else
			open()
		end
	end)
	player.CharacterAdded:Connect(close)
	player:GetAttributeChangedSignal("MenuOpen"):Connect(function()
		if player:GetAttribute("MenuOpen") then
			close()
		end
	end)
end

return RadialWheel
