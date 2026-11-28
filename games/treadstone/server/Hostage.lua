--[[
	Treadstone / Hostage  (ModuleScript)
	The prisoner held in the prison camp's cell block: WEBB, a CIA asset in an orange jumpsuit.
	  * His cell door is locked: pick it (hold G), shoot the lock or kick it in.
	  * With the door open, point at him and click (gamepad Y) to free him. He then follows
	    whoever freed him: runs to keep up, walks close by, crouches / goes prone when you do,
	    and opens doors on his way.
	  * He isn't armed and the guards don't aim at him, but bullets, blasts and fire hurt him
	    like anyone else (the full damage model). If he dies the objective is lost.
	  * Bring him back to the boat: once you're aboard and sailing he climbs aboard if he's close
	    (within 40 studs).
	Hostage.Spawn(cellPosition, door) / Hostage.State() -> "Held" | "Following" | "Aboard" | "Dead"
]]

local PathfindingService = game:GetService("PathfindingService")
local Players = game:GetService("Players")
local ServerScriptService = game:GetService("ServerScriptService")

local Combat = require(ServerScriptService:WaitForChild("CombatServer"))
local CharacterInfo = require(game:GetService("ReplicatedStorage"):WaitForChild("GunSystem"):WaitForChild("CharacterInfo"))

local Hostage = {}

local NAME = "Webb"
local character: Model? = nil
local state = "Held"
local leader: Player? = nil
local generation = 0
local door: Model? = nil

Hostage.Name = NAME

local function folder(): Folder
	local f = workspace:FindFirstChild("Dummies")
	if not f then
		f = Instance.new("Folder")
		f.Name = "Dummies"
		f.Parent = workspace
	end
	return f :: Folder
end

local function alive(): boolean
	local h = character and character:FindFirstChildOfClass("Humanoid")
	return h ~= nil and h.Health > 0 and character.Parent ~= nil
end

function Hostage.State(): string
	if state ~= "Held" and not alive() then
		return "Dead"
	end
	if state == "Held" and character and not alive() then
		return "Dead"
	end
	return state
end

function Hostage.Character(): Model?
	return character
end

function Hostage.Leader(): Player?
	return leader
end

-- the mission puts him on the boat
function Hostage.Board(cf: CFrame)
	if character and alive() then
		character:PivotTo(cf)
		state = "Aboard"
		local h = character:FindFirstChildOfClass("Humanoid")
		if h then
			h:MoveTo((character:FindFirstChild("HumanoidRootPart") :: BasePart).Position)
		end
	end
end

function Hostage.SetAboard(aboard: boolean)
	if state == "Aboard" and not aboard then
		state = "Following"
	elseif state == "Following" and aboard then
		state = "Aboard"
	end
end

local function doorOpen(): boolean
	if not door or not door.Parent then
		return true
	end
	return door:GetAttribute("Locked") ~= true and (door:GetAttribute("Open") == true or door:GetAttribute("Broken") == true
		or math.abs((door:FindFirstChild("SwingAngle") and (door:FindFirstChild("SwingAngle") :: NumberValue).Value) or 0) > 10)
end

local function build(at: Vector3): Model
	local d = Instance.new("HumanoidDescription")
	local skin = Color3.fromRGB(176, 128, 96)
	d.HeadColor = skin
	d.LeftArmColor = skin
	d.RightArmColor = skin
	d.TorsoColor = Color3.fromRGB(226, 110, 30)
	d.LeftLegColor = Color3.fromRGB(216, 100, 26)
	d.RightLegColor = Color3.fromRGB(216, 100, 26)
	local m = Players:CreateHumanoidModelFromDescription(d, Enum.HumanoidRigType.R15)
	m.Name = "Prisoner - " .. NAME
	local h = m:FindFirstChildOfClass("Humanoid") :: Humanoid
	h.DisplayDistanceType = Enum.HumanoidDisplayDistanceType.None
	h.UseJumpPower = true
	h.JumpPower = 0
	h:SetStateEnabled(Enum.HumanoidStateType.Climbing, false)
	h:SetStateEnabled(Enum.HumanoidStateType.Jumping, false)
	m:SetAttribute("VestArmor", 0)
	m:SetAttribute("HelmetArmor", 0)
	m:SetAttribute("Patrols", true) -- NpcMotion: no walking back to a spot after a stumble
	m:SetAttribute("Friendly", true)
	m:PivotTo(CFrame.lookAt(at + Vector3.new(0, 3, 0), at + Vector3.new(0, 3, 10)))
	-- his name, close up only (never through walls)
	local head = m:FindFirstChild("Head") :: BasePart
	local gui = Instance.new("BillboardGui")
	gui.Name = "NameLabel"
	gui.Size = UDim2.fromOffset(200, 22)
	gui.StudsOffset = Vector3.new(0, 2.4, 0)
	gui.MaxDistance = 18
	gui.AlwaysOnTop = false
	local text = Instance.new("TextLabel")
	text.Name = "Text"
	text.Size = UDim2.fromScale(1, 1)
	text.BackgroundTransparency = 1
	text.Font = Enum.Font.GothamBold
	text.TextSize = 13
	text.TextColor3 = Color3.fromRGB(255, 225, 150)
	text.TextStrokeTransparency = 0.4
	text.Text = "WEBB (prisoner)"
	text.Parent = gui
	gui.Parent = head
	m.Parent = folder()
	local root = m:FindFirstChild("HumanoidRootPart") :: BasePart
	root:SetNetworkOwner(nil)
	Combat.CharacterState.Setup(m)
	return m
end

local function leaderRoot(): BasePart?
	local c = leader and leader.Character
	local h = c and c:FindFirstChildOfClass("Humanoid")
	if not h or h.Health <= 0 then
		return nil
	end
	return c:FindFirstChild("HumanoidRootPart") :: BasePart?
end

local function follow(m: Model, gen: number)
	local humanoid = m:FindFirstChildOfClass("Humanoid") :: Humanoid
	local root = m:FindFirstChild("HumanoidRootPart") :: BasePart
	local path = PathfindingService:CreatePath({ AgentRadius = 1.8, AgentHeight = 5, AgentCanJump = false, WaypointSpacing = 4 })
	local waypoints: { PathWaypoint } = {}
	local index = 1
	local goal: Vector3? = nil
	local lastPath = 0
	while gen == generation and alive() do
		local lr = leaderRoot()
		local busy = CharacterInfo.IsIncapacitated(m) or m:GetAttribute("Ragdolled")
		if state == "Following" and lr and not busy then
			-- copy the leader's stance (quiet when you're quiet)
			local stance = leader.Character:GetAttribute("Stance") or "Stand"
			if (m:GetAttribute("Stance") or "Stand") ~= stance and not CharacterInfo.Flag(m, "NoStand") then
				pcall(Combat.CharacterState.SetStance, m, stance)
			end
			Combat.WorldInteract.NpcOpenDoor(root.Position, 5)
			local d = (lr.Position - root.Position) * Vector3.new(1, 0, 1)
			local dist = d.Magnitude
			if dist > 7 then
				humanoid.WalkSpeed = if dist > 16 then 17 else 11
				local now = os.clock()
				if not goal or (goal - lr.Position).Magnitude > 6 or index > #waypoints or now - lastPath > 3 then
					goal = lr.Position
					lastPath = now
					local ok = pcall(function()
						path:ComputeAsync(root.Position, lr.Position)
					end)
					if ok and path.Status == Enum.PathStatus.Success then
						waypoints = path:GetWaypoints()
						index = 2
					else
						waypoints = { { Position = lr.Position } :: any }
						index = 1
					end
				end
				local wp = waypoints[index]
				if wp then
					humanoid:MoveTo(wp.Position)
					if ((wp.Position - root.Position) * Vector3.new(1, 0, 1)).Magnitude < 2.5 then
						index += 1
					end
				end
			else
				humanoid:MoveTo(root.Position)
				waypoints = {}
				goal = nil
			end
		else
			humanoid:MoveTo(root.Position)
		end
		task.wait(0.15)
	end
end

local function tryFree(player: Player)
	if state ~= "Held" or not alive() or not doorOpen() then
		return
	end
	local c = player.Character
	local root = c and c:FindFirstChild("HumanoidRootPart") :: BasePart?
	local myRoot = character and character:FindFirstChild("HumanoidRootPart") :: BasePart?
	if not root or not myRoot or (root.Position - myRoot.Position).Magnitude > 9 or CharacterInfo.IsIncapacitated(c) then
		return
	end
	leader = player
	state = "Following"
	local label = myRoot.Parent and (myRoot.Parent:FindFirstChild("Head") :: BasePart):FindFirstChild("NameLabel")
	if label then
		(label:FindFirstChild("Text") :: TextLabel).Text = "WEBB"
	end
	local m = myRoot.Parent :: Model
	local click = m:FindFirstChild("FreeClick")
	if click then
		click:Destroy()
	end
	for _, name in { "UpperTorso", "LowerTorso", "Head" } do
		local p = m:FindFirstChild(name)
		if p then
			Combat.Interact.Unregister(p)
		end
	end
	Combat.Hooks.Fire("HostageFreed", player)
	task.spawn(follow, character :: Model, generation)
end

function Hostage.Spawn(cell: Vector3, cellDoor: Model?)
	generation += 1
	if character then
		character:Destroy()
	end
	door = cellDoor
	state = "Held"
	leader = nil
	local m = build(cell)
	character = m
	-- point at him and click (or gamepad Y) to free him, once his door is open
	local click = Instance.new("ClickDetector")
	click.Name = "FreeClick"
	click.MaxActivationDistance = 9
	click.Parent = m -- any part of him
	click.MouseClick:Connect(tryFree)
	for _, name in { "UpperTorso", "LowerTorso", "Head" } do
		local p = m:FindFirstChild(name)
		if p and p:IsA("BasePart") then
			Combat.Interact.Register(p, tryFree, 9)
		end
	end
	local gen = generation
	-- while held: show the hint once the door is open
	task.spawn(function()
		local label = (m:FindFirstChild("Head") :: BasePart):FindFirstChild("NameLabel")
		local text = label and label:FindFirstChild("Text") :: TextLabel?
		while gen == generation and state == "Held" and alive() do
			if text then
				text.Text = if doorOpen() then "WEBB - click to free him" else "WEBB (prisoner)"
			end
			task.wait(0.4)
		end
	end)
end

return Hostage
