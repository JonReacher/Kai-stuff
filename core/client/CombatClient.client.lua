--[[
	CombatClient (LocalScript in StarterPlayerScripts)
	  * C = crouch, X = prone, Space = stand back up, tap Q / E = lean (toggle), H = controls list
	    (all named actions in Config.Input, so a gamepad drives them too: GunSystem/Input)
	  * the action wheel (L / gamepad View) for actions without their own gamepad button
	  * moves the first-person camera to wherever the head really is (crouch / prone / ragdoll)
	  * switches your Humanoid into ragdoll physics when the server says so
	  * hides your own "Revive" prompt (only other players can revive you)
]]

local GuiService = game:GetService("GuiService")
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")
local UserInputService = game:GetService("UserInputService")

local GunSystem = ReplicatedStorage:WaitForChild("GunSystem")
local CharacterInfo = require(GunSystem:WaitForChild("CharacterInfo"))
local Config = require(GunSystem:WaitForChild("Config"))
require(GunSystem:WaitForChild("ProceduralAnimator")).Start()
local Remotes = GunSystem:WaitForChild("Remotes")
local Input = require(GunSystem:WaitForChild("Input"))
-- the gamepad's View button opens our action wheel, not Roblox's GUI selection mode
-- (menus select their first button themselves when a gamepad is used)
GuiService.AutoSelectGuiEnabled = false
require(GunSystem:WaitForChild("Hud")).SetVisible(false) -- builds the status HUD
task.spawn(function()
	require(GunSystem:WaitForChild("MainMenu")).Start() -- Deadline-style main menu
end)
local Viewmodel = require(GunSystem:WaitForChild("Viewmodel"))
Viewmodel.Start() -- your hands in first person

local player = Players.LocalPlayer
local toggleControls: () -> ()

---------------------------------------------------------------------
-- controls list (H)
---------------------------------------------------------------------
local KEYBOARD_CONTROLS = require(GunSystem:WaitForChild("Controls"))
local PAD_CONTROLS = require(GunSystem:WaitForChild("ControlsGamepad"))

local controlsGui: ScreenGui? = nil
toggleControls = function()
	local pad = Input.UsingGamepad()
	if controlsGui and controlsGui:GetAttribute("Pad") == pad then
		controlsGui.Enabled = not controlsGui.Enabled
		return
	elseif controlsGui then
		controlsGui:Destroy() -- switched between keyboard and gamepad: rebuild the list
		controlsGui = nil
	end
	local CONTROLS = if pad then PAD_CONTROLS else KEYBOARD_CONTROLS
	local gui = Instance.new("ScreenGui")
	gui.Name = "ControlsHelp"
	gui.ResetOnSpawn = false
	gui.DisplayOrder = 10
	local panel = Instance.new("Frame")
	panel.AnchorPoint = Vector2.new(0.5, 0.5)
	panel.Position = UDim2.fromScale(0.5, 0.5)
	panel.Size = UDim2.fromOffset(520, 60 + #CONTROLS * 26)
	panel.BackgroundColor3 = Color3.fromRGB(15, 15, 18)
	panel.BackgroundTransparency = 0.15
	panel.BorderSizePixel = 0
	panel.Parent = gui
	local corner = Instance.new("UICorner")
	corner.CornerRadius = UDim.new(0, 8)
	corner.Parent = panel
	local title = Instance.new("TextLabel")
	title.BackgroundTransparency = 1
	title.Size = UDim2.new(1, 0, 0, 40)
	title.Font = Enum.Font.GothamBold
	title.TextSize = 20
	title.TextColor3 = Color3.new(1, 1, 1)
	title.Text = "CONTROLS"
	title.Parent = panel
	for i, row in CONTROLS do
		for col = 1, 2 do
			local l = Instance.new("TextLabel")
			l.BackgroundTransparency = 1
			l.Position = UDim2.new(if col == 1 then 0 else 0.38, 20, 0, 40 + (i - 1) * 26)
			l.Size = UDim2.new(if col == 1 then 0.36 else 0.6, -20, 0, 24)
			l.Font = if col == 1 then Enum.Font.GothamBold else Enum.Font.Gotham
			l.TextSize = 15
			l.TextXAlignment = Enum.TextXAlignment.Left
			l.TextColor3 = if col == 1 then Color3.fromRGB(255, 210, 120) else Color3.fromRGB(230, 230, 230)
			l.TextWrapped = true
			l.Text = row[col]
			l.Parent = panel
		end
	end
	gui:SetAttribute("Pad", pad)
	gui.Parent = player:WaitForChild("PlayerGui")
	controlsGui = gui
end

-- small always-on hint
task.spawn(function()
	local gui = Instance.new("ScreenGui")
	gui.Name = "ControlsHint"
	gui.ResetOnSpawn = false
	local hint = Instance.new("TextLabel")
	hint.BackgroundTransparency = 1
	hint.AnchorPoint = Vector2.new(1, 0)
	hint.Position = UDim2.new(1, -12, 0, 8)
	hint.Size = UDim2.fromOffset(200, 20)
	hint.Font = Enum.Font.Gotham
	hint.TextSize = 14
	hint.TextXAlignment = Enum.TextXAlignment.Right
	hint.TextColor3 = Color3.fromRGB(220, 220, 220)
	hint.TextStrokeTransparency = 0.5
	hint.Text = "H: controls"
	hint.Parent = gui
	gui.Parent = player:WaitForChild("PlayerGui")
end)

---------------------------------------------------------------------
-- stances
---------------------------------------------------------------------
local function requestStance(stance: string)
	local character = player.Character
	if not character or CharacterInfo.IsIncapacitated(character) then
		return
	end
	Remotes.Stance:FireServer(stance)
end

-- V: front kick (doors, glass, people). The server checks it and everyone sees the leg.
local lastKick = 0
local function kick(character: Model, stance: string)
	if CharacterInfo.IsIncapacitated(character) or player:GetAttribute("MenuOpen") or stance == "Prone" then
		return
	end
	local t = os.clock()
	if t - lastKick < Config.Kick.Cooldown then
		return
	end
	lastKick = t
	Viewmodel.Kick()
	Remotes.Kick:FireServer()
end

-- stance actions get the character and its current stance
local function withStance(fn: (Model, string) -> ())
	return function()
		local character = player.Character
		if character then
			fn(character, CharacterInfo.GetStance(character))
		end
	end
end
Input.Began("Crouch", withStance(function(_, current)
	requestStance(if current == "Crouch" then "Stand" else "Crouch")
end))
Input.Began("Prone", withStance(function(_, current)
	requestStance(if current == "Prone" then "Stand" else "Prone")
end))
Input.Began("Stand", withStance(function(_, current)
	if current ~= "Stand" then
		requestStance("Stand")
	end
end))
Input.Began("Kick", withStance(kick))
Input.Began("Controls", function()
	toggleControls()
end)

---------------------------------------------------------------------
-- leaning: tap Q (left) / E (right) to toggle; tap the same key again to straighten up,
-- or the other key to switch sides
---------------------------------------------------------------------
local wantLean = 0
local sentLean = 0

local function sendLean()
	local character = player.Character
	local lean = wantLean
	if not character or CharacterInfo.IsIncapacitated(character) or CharacterInfo.GetStance(character) == "Prone" then
		lean = 0
	end
	if lean ~= sentLean then
		sentLean = lean
		Remotes.Lean:FireServer(lean)
	end
end

Input.Began("LeanLeft", function()
	wantLean = if wantLean == -1 then 0 else -1
	sendLean()
end)
Input.Began("LeanRight", function()
	wantLean = if wantLean == 1 then 0 else 1
	sendLean()
end)

-- going prone, getting downed or respawning straightens you up
RunService.Heartbeat:Connect(function()
	local character = player.Character
	if character and (CharacterInfo.IsIncapacitated(character) or CharacterInfo.GetStance(character) == "Prone") then
		wantLean = 0
	end
	sendLean()
end)
player.CharacterAdded:Connect(function()
	wantLean = 0
	sentLean = 0
end)

-- send our aim pitch (10x a second at most, only when it changes) for the third-person hold
local sentPitch, nextAimSend = 0, 0
RunService.Heartbeat:Connect(function()
	local character = player.Character
	if not character or os.clock() < nextAimSend or not character:FindFirstChildOfClass("Tool") then
		return
	end
	local pitch = math.asin(math.clamp(workspace.CurrentCamera.CFrame.LookVector.Y, -1, 1))
	if math.abs(pitch - sentPitch) > 0.04 then
		sentPitch = pitch
		nextAimSend = os.clock() + 0.1
		Remotes.Aim:FireServer(pitch)
	end
end)

-- clicking a dropped gun picks it up, and with a tool in hand loot too (Roblox ignores ClickDetectors while you hold a tool)
local Pickup = require(GunSystem:WaitForChild("Pickup"))
UserInputService.InputBegan:Connect(function(input, processed)
	if processed or input.UserInputType ~= Enum.UserInputType.MouseButton1 then
		return
	end
	local tool = Pickup.Target()
	if tool then
		Remotes.Pickup:FireServer(tool)
		return
	end
	-- loot / the objective / anything registered with Interact: its ClickDetector works with
	-- empty hands, but not while a tool is held, so the click goes to the server here instead
	local character = player.Character
	if character and character:FindFirstChildOfClass("Tool") then
		local part = Pickup.Interactable()
		if part then
			Remotes:WaitForChild("Interact"):FireServer(part)
		end
	end
end)
-- gamepad (Y): whatever is in the middle of the screen: a dropped gun, loot, the objective
Input.Began("PickUp", function()
	local tool = Pickup.Target(true)
	if tool then
		Remotes.Pickup:FireServer(tool)
		return
	end
	local part = Pickup.Interactable(true)
	if part then
		Remotes:WaitForChild("Interact"):FireServer(part)
	end
end)

-- near misses: a whiz (or a supersonic crack right by your ear) where the round went past,
-- and a small flinch of the view
local Sounds = require(GunSystem:WaitForChild("Sounds"))
Remotes:WaitForChild("Whiz").OnClientEvent:Connect(function(point: Vector3, crack: boolean, closeness: number)
	if typeof(point) ~= "Vector3" then
		return
	end
	Sounds.Play(if crack then "BulletCrack" else "Whiz", point, 1.15 - 0.5 * math.clamp(closeness or 0.5, 0, 1))
	local camera = workspace.CurrentCamera
	local jolt = (if crack then 0.6 else 0.3) * (1 - math.clamp(closeness or 0.5, 0, 1) * 0.6)
	camera.CFrame *= CFrame.Angles(math.rad((math.random() - 0.5) * jolt), math.rad((math.random() - 0.5) * jolt), 0)
end)

-- stealth: Z = takedown from behind, J = grab / let go of a body; detection meters
require(GunSystem:WaitForChild("StealthHud")).Start()
Input.Began("Takedown", function()
	Remotes.Takedown:FireServer()
end)
Input.Began("Drag", function()
	Remotes.Drag:FireServer()
end)
Input.Began("Bandage", function()
	Remotes:WaitForChild("Bandage"):FireServer() -- K: put a bandage on (Supplies)
end)

-- the action wheel. Revive is the one entry that isn't a plain action: it holds the
-- nearest downed player's revive prompt for you (keyboard: hold F at the body).
local function reviveNearest()
	local character = player.Character
	local root = character and character:FindFirstChild("HumanoidRootPart") :: BasePart?
	if not root then
		return
	end
	local best, bestDist = nil, math.huge
	for _, d in workspace:GetDescendants() do
		if d:IsA("ProximityPrompt") and d.Name == "RevivePrompt" and d.Enabled and not d:IsDescendantOf(character) then
			local at = d.Parent
			if at and at:IsA("BasePart") then
				local dist = (at.Position - root.Position).Magnitude
				if dist <= d.MaxActivationDistance and dist < bestDist then
					best, bestDist = d, dist
				end
			end
		end
	end
	if not best then
		return
	end
	local prompt = best :: ProximityPrompt
	prompt:InputHoldBegin()
	task.delay(prompt.HoldDuration + 0.2, function()
		prompt:InputHoldEnd()
	end)
end
require(GunSystem:WaitForChild("RadialWheel")).Start({ Revive = reviveNearest })

---------------------------------------------------------------------
-- ragdoll (server-driven)
---------------------------------------------------------------------
-- tased: your own ragdoll is simulated here, so the muscle lock-up twitch is too
local TWITCH_LIMBS = { "LeftUpperArm", "RightUpperArm", "LeftLowerArm", "RightLowerArm", "LeftUpperLeg",
	"RightUpperLeg", "LeftLowerLeg", "RightLowerLeg", "UpperTorso", "Head" }
local nextTwitch = 0
RunService.Heartbeat:Connect(function()
	local character = player.Character
	if not character or os.clock() < nextTwitch then
		return
	end
	if (character:GetAttribute("TasedUntil") or 0) <= workspace:GetServerTimeNow() or not character:GetAttribute("Ragdolled") then
		return
	end
	nextTwitch = os.clock() + 0.06 + math.random() * 0.05
	for _, name in TWITCH_LIMBS do
		local part = character:FindFirstChild(name)
		if part and part:IsA("BasePart") and math.random() < 0.5 then
			local jolt = Vector3.new(math.random() - 0.5, math.random() * 0.6, math.random() - 0.5)
			part:ApplyImpulse(jolt * part.AssemblyMass * 0.6)
			part:ApplyAngularImpulse(jolt * part.AssemblyMass * 0.15)
		end
	end
end)

Remotes.Ragdoll.OnClientEvent:Connect(function(enabled: boolean)
	local character = player.Character
	local humanoid = character and character:FindFirstChildOfClass("Humanoid")
	if not character or not humanoid or humanoid.Health <= 0 then
		return
	end
	if enabled then
		humanoid.PlatformStand = true
		humanoid:SetStateEnabled(Enum.HumanoidStateType.GettingUp, false)
		humanoid:ChangeState(Enum.HumanoidStateType.Physics)
		-- a small shove so you topple instead of balancing on the spot
		local torso = character:FindFirstChild("UpperTorso") :: BasePart?
		if torso then
			local push = Vector3.new(math.random() - 0.5, 0, math.random() - 0.5)
			push = if push.Magnitude > 0.01 then push.Unit else Vector3.new(1, 0, 0)
			torso:ApplyImpulse(push * torso.AssemblyMass * 8)
		end
	else
		humanoid.PlatformStand = false
		humanoid:SetStateEnabled(Enum.HumanoidStateType.GettingUp, true)
		humanoid:ChangeState(Enum.HumanoidStateType.GettingUp)
	end
end)

---------------------------------------------------------------------
-- getting hit: stagger + camera punch for your own character
---------------------------------------------------------------------
local punch = Vector2.zero -- degrees still to apply (x = yaw, y = pitch)
local punchApplied = Vector2.zero

local function watchHits(character: Model)
	local last = character:GetAttribute("HitTime") or 0
	character:GetAttributeChangedSignal("HitTime"):Connect(function()
		local t = character:GetAttribute("HitTime") or 0
		if t <= last then
			return
		end
		last = t
		local strength = character:GetAttribute("HitStrength") or 1
		local dir = character:GetAttribute("HitDir")
		local root = character:FindFirstChild("HumanoidRootPart") :: BasePart?
		if typeof(dir) == "Vector3" and root and not character:GetAttribute("Ragdolled") then
			local flat = Vector3.new(dir.X, 0, dir.Z)
			if flat.Magnitude > 1e-3 then
				root.AssemblyLinearVelocity += flat.Unit * Config.Animation.HitPushSpeed * strength
			end
		end
		punch += Vector2.new((math.random() - 0.5) * 4, 3 + math.random() * 2) * strength
	end)
end

RunService:BindToRenderStep("CombatHitPunch", Enum.RenderPriority.Camera.Value + 2, function(dt)
	local camera = workspace.CurrentCamera
	-- snap toward the punch, then let it fade back out
	local step = punch * math.min(1, dt * 30)
	punch -= step
	punchApplied += step
	local back = punchApplied * math.min(1, dt * 6)
	punchApplied -= back
	local delta = step - back
	if delta.Magnitude > 1e-4 then
		camera.CFrame = camera.CFrame * CFrame.Angles(math.rad(delta.Y), math.rad(delta.X), 0)
	end
end)

---------------------------------------------------------------------
-- camera follows the real head position
---------------------------------------------------------------------
local baseline: Vector3? = nil -- head offset from the root while standing

local function onCharacter(character: Model)
	baseline = nil
	watchHits(character)
	local humanoid = character:WaitForChild("Humanoid") :: Humanoid
	humanoid.CameraOffset = Vector3.zero

	-- capture the standing head height once the rig has settled
	task.delay(1, function()
		local root = character:FindFirstChild("HumanoidRootPart") :: BasePart?
		local head = character:FindFirstChild("Head") :: BasePart?
		if root and head and CharacterInfo.GetStance(character) == "Stand" and not character:GetAttribute("Ragdolled") then
			baseline = root.CFrame:PointToObjectSpace(head.Position)
		end
	end)

	-- your own revive prompt is for other people
	local function hidePrompt(d: Instance)
		if d:IsA("ProximityPrompt") and d.Name == "RevivePrompt" then
			d.Enabled = false
		end
	end
	for _, d in character:GetDescendants() do
		hidePrompt(d)
	end
	character.DescendantAdded:Connect(hidePrompt)
end

player.CharacterAdded:Connect(onCharacter)
if player.Character then
	task.spawn(onCharacter, player.Character)
end

RunService:BindToRenderStep("CombatCameraOffset", Enum.RenderPriority.Camera.Value - 1, function(dt)
	local character = player.Character
	local humanoid = character and character:FindFirstChildOfClass("Humanoid")
	local root = character and character:FindFirstChild("HumanoidRootPart") :: BasePart?
	local head = character and character:FindFirstChild("Head") :: BasePart?
	if not character or not humanoid or not root or not head then
		return
	end
	local camera = workspace.CurrentCamera

	-- downed / unconscious / dead: the camera rides on the head itself
	local ragdolled = character:GetAttribute("Ragdolled") == true or humanoid.Health <= 0
	if ragdolled then
		if camera.CameraSubject ~= head then
			camera.CameraSubject = head
		end
		humanoid.CameraOffset = Vector3.zero
		return
	elseif camera.CameraSubject ~= humanoid then
		camera.CameraSubject = humanoid
	end

	if not baseline then
		return
	end
	local target = root.CFrame:PointToObjectSpace(head.Position) - baseline
	if CharacterInfo.GetStance(character) == "Stand" and (character:GetAttribute("Lean") or 0) == 0 then
		target = Vector3.zero -- standing straight: default camera, no head-bob
	end
	humanoid.CameraOffset = humanoid.CameraOffset:Lerp(target, math.min(1, dt * 12))
end)

-- a slight camera roll while leaning
local roll = 0
RunService:BindToRenderStep("CombatLeanRoll", Enum.RenderPriority.Camera.Value + 3, function(dt)
	local character = player.Character
	local lean = if character and not character:GetAttribute("Ragdolled") then character:GetAttribute("Lean") or 0 else 0
	roll += (-lean * 10 - roll) * math.min(1, dt * 10)
	local camera = workspace.CurrentCamera
	if math.abs(roll) > 0.01 and camera.CameraType ~= Enum.CameraType.Scriptable then -- scripted cameras aren't reset each frame
		camera.CFrame = camera.CFrame * CFrame.Angles(0, 0, math.rad(roll))
	end
end)
