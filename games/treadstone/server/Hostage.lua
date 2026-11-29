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

local CollectionService = game:GetService("CollectionService")
local PathfindingService = game:GetService("PathfindingService")
local Players = game:GetService("Players")
local RunService = game:GetService("RunService")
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
			h:Move(Vector3.zero)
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

-- his cell door(s): every door within 7 studs of him must be unlocked and open (or ajar, or
-- broken) before he can walk out. Checked when you try to free him, so moving his marker or the
-- door in Studio needs no other change.
local function doorOpen(): boolean
	local me = character and character:FindFirstChild("HumanoidRootPart") :: BasePart?
	if not me then
		return false
	end
	for _, d in CollectionService:GetTagged("Door") do
		local panel = d:FindFirstChild("Panel") :: BasePart?
		if panel and ((panel.Position - me.Position) * Vector3.new(1, 0, 1)).Magnitude < 7 then
			local angle = d:FindFirstChild("SwingAngle") :: NumberValue?
			local open = d:GetAttribute("Open") == true or d:GetAttribute("Broken") == true or (angle ~= nil and math.abs(angle.Value) > 10)
			if d:GetAttribute("Locked") == true or not open then
				return false
			end
		end
	end
	return true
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
	-- Following = walking the leader's trail: the spots he actually walked through (doors, gaps,
	-- round corners), taking a shortcut to the furthest crumb he can see. If the trail breaks
	-- (a teleport, a respawn), he finds his own way with pathfinding.
	local path = PathfindingService:CreatePath({ AgentRadius = 1.2, AgentHeight = 5, AgentCanJump = false, WaypointSpacing = 3 })
	local trail: { Vector3 } = {}
	local lastCrumb: Vector3? = nil
	local waypoints: { Vector3 } = {}
	local lastPath = 0
	local lastWarn = 0
	local sight = RaycastParams.new()
	sight.FilterType = Enum.RaycastFilterType.Exclude
	local function flat(v: Vector3): number
		return Vector3.new(v.X, 0, v.Z).Magnitude
	end
	local function clear(from: Vector3, to: Vector3): boolean
		sight.FilterDescendantsInstances = { m, leader and leader.Character :: any, workspace:FindFirstChild("Enemies") :: any }
		-- at knee height and at chest height: a low wall or a doorframe both block
		for _, h in { -1.2, 0.8 } do
			local a, b = from + Vector3.new(0, h, 0), to + Vector3.new(0, h, 0)
			local hit = workspace:Raycast(a, b - a, sight)
			if hit and hit.Instance.CanCollide then
				return false
			end
		end
		return true
	end
	-- doorways are narrow (4 studs): to get through one he lines up on its middle on his side,
	-- then walks straight through to the other side
	local via: { Vector3 } = {}
	local viaSince = 0
	local function doorwayRoute(target: Vector3): { Vector3 }?
		local best, bestDist = nil, 14
		for _, door in CollectionService:GetTagged("Door") do
			local hinge = door:GetAttribute("HingeCFrame")
			local panel = door:FindFirstChild("Panel") :: BasePart?
			local open = door:GetAttribute("Open") or door:GetAttribute("Broken")
			if typeof(hinge) == "CFrame" and panel and open then
				local centre = (hinge * CFrame.new(panel.Size.X / 2 + 0.05, 0, 0)).Position
				centre = Vector3.new(centre.X, root.Position.Y, centre.Z)
				local d = flat(centre - root.Position)
				if d < bestDist then
					local normal = hinge.LookVector
					local mySide = math.sign((root.Position - centre):Dot(normal))
					local targetSide = math.sign((target - centre):Dot(normal))
					if mySide ~= 0 and mySide ~= targetSide then
						best, bestDist = { centre + normal * mySide * 2.2, centre - normal * mySide * 2.6 }, d
					end
				end
			end
		end
		return best
	end
	while gen == generation and alive() do
		local lr = leaderRoot()
		local busy = CharacterInfo.IsIncapacitated(m) or m:GetAttribute("Ragdolled")
		if state ~= "Following" then
			table.clear(trail)
			lastCrumb = nil
		elseif lr then
			-- drop a crumb every 2.5 studs the leader moves; a jump of over 12 is a teleport
			local lp = lr.Position
			if not lastCrumb or (lp - lastCrumb).Magnitude > 2.5 then
				if lastCrumb and (lp - lastCrumb).Magnitude > 12 then
					table.clear(trail)
				end
				table.insert(trail, lp)
				lastCrumb = lp
				if #trail > 400 then
					table.remove(trail, 1)
				end
			end
		end
		if state == "Following" and lr and not busy then
			-- copy the leader's stance (quiet when you're quiet)
			local stance = leader.Character:GetAttribute("Stance") or "Stand"
			if (m:GetAttribute("Stance") or "Stand") ~= stance and not CharacterInfo.Flag(m, "NoStand") then
				pcall(Combat.CharacterState.SetStance, m, stance)
			end
			Combat.WorldInteract.NpcOpenDoor(root.Position, 6)
			local dist = flat(lr.Position - root.Position)
			if dist > 7 then
				humanoid.WalkSpeed = if dist > 16 then 17 else 11
				-- crumbs he has reached, and a shortcut to the furthest one in sight (looking 12 ahead)
				while #trail > 0 and flat(trail[1] - root.Position) < 3 do
					table.remove(trail, 1)
				end
				for i = math.min(#trail, 12), 2, -1 do
					if clear(root.Position, trail[i]) then
						for _ = 1, i - 1 do
							table.remove(trail, 1)
						end
						break
					end
				end
				local target: Vector3? = trail[1]
				if target and flat(target - root.Position) < 14 then
					waypoints = {}
				else
					-- no usable trail: find a way
					local now = os.clock()
					if #waypoints == 0 or now - lastPath > 3 then
						lastPath = now
						local ok = pcall(function()
							path:ComputeAsync(root.Position, lr.Position)
						end)
						waypoints = {}
						if ok and path.Status == Enum.PathStatus.Success then
							for i, wp in path:GetWaypoints() do
								if i > 1 then
									table.insert(waypoints, wp.Position)
								end
							end
						else
							lastPath = now - 2.5
							if RunService:IsStudio() and now - lastWarn > 5 then
								lastWarn = now
								warn(string.format("[Hostage] no path from (%.0f,%.0f,%.0f) to the leader (%s)", root.Position.X,
									root.Position.Y, root.Position.Z, tostring(path.Status)))
							end
						end
					end
					while #waypoints > 0 and flat(waypoints[1] - root.Position) < 2.5 do
						table.remove(waypoints, 1)
					end
					target = waypoints[1] or (if trail[1] then trail[1] else lr.Position)
				end
				-- blocked on the way to it? go through the nearest open door between
				if #via > 0 and os.clock() - viaSince > 6 then
					via = {} -- couldn't make it through: think again
				end
				if #via == 0 and target and not clear(root.Position, target) then
					via = doorwayRoute(target) or {}
					viaSince = os.clock()
				end
				while #via > 0 and flat(via[1] - root.Position) < 1.4 do
					table.remove(via, 1)
				end
				humanoid:MoveTo(via[1] or target :: Vector3)
			else
				via = {}
				humanoid:Move(Vector3.zero) -- stand still (a world-space MoveTo target would be left behind on a moving boat)
				table.clear(trail)
				waypoints = {}
			end
		else
			humanoid:Move(Vector3.zero) -- stand still (a world-space MoveTo target would be left behind on a moving boat)
		end
		task.wait(0.15)
	end
end

local function tryFree(player: Player)
	if state ~= "Held" or not alive() or not doorOpen() then
		if RunService:IsStudio() then
			print("[Hostage] can't free him yet:", state, alive(), doorOpen())
		end
		return
	end
	local c = player.Character
	local root = c and c:FindFirstChild("HumanoidRootPart") :: BasePart?
	local myRoot = character and character:FindFirstChild("HumanoidRootPart") :: BasePart?
	if not root or not myRoot or (root.Position - myRoot.Position).Magnitude > 10 or CharacterInfo.IsIncapacitated(c) then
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

-- Studio tests: free him the way a click does
function Hostage.TestFree(player: Player)
	tryFree(player)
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
	click.MaxActivationDistance = 10
	click.Parent = m -- any part of him
	click.MouseClick:Connect(tryFree)
	for _, name in { "UpperTorso", "LowerTorso", "Head" } do
		local p = m:FindFirstChild(name)
		if p and p:IsA("BasePart") then
			Combat.Interact.Register(p, tryFree, 10)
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
