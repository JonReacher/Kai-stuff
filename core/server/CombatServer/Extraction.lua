--[[
	CombatServer / Extraction  (Config.Game.Features.Extraction, settings Config.Objective)
	A carry-and-extract objective any game can use: take the ITEM (a briefcase) from where it
	starts and get it to an exfil zone.

	Map markers (CollectionService tags):
	  "ObjectiveSpot"  a BasePart: the item lies on top of it at the start of every run
	  "ExfilZone"      a BasePart: stand inside its box with the item to extract
	  * Point at the item within Config.Objective.PickupDistance and click to take it. It hangs
	    at your left hip (everyone sees it).
	  * Downed, knocked out, tased or killed while carrying it: it drops where you fell.
	  * Stand in the zone for ExtractTime seconds: mission complete, with the run's time, enemies
	    killed and QUIET (no enemy ever went into combat) or LOUD.
	  * Every "WorldReset" starts a fresh run. The readout (top left) hides while the menu is open.
	  * Texts come from Config.Objective.Text (set them per game). Objective.ShowHud = false hides
	    the readout (the game shows its own). The exfil zone may move (a boat): it's read live.
	Hooks: "ObjectiveTaken" (player), "ObjectiveDropped" (position), "Extracted" (player, stats).
	Studio only: ServerStorage.ObjectiveTestTake(player) takes it the way a click does.
]]

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")

local CollectionService = game:GetService("CollectionService")

local Config = require(ReplicatedStorage:WaitForChild("GunSystem"):WaitForChild("Config"))
local O = Config.Objective
local Hooks = require(script.Parent:WaitForChild("Hooks"))
local CharacterInfo = require(ReplicatedStorage.GunSystem:WaitForChild("CharacterInfo"))
local Interact = require(script.Parent:WaitForChild("Interact"))

local Extraction = {}

local function waitForTagged(tag: string, timeout: number): BasePart?
	local t0 = os.clock()
	while os.clock() - t0 < timeout do
		for _, inst in CollectionService:GetTagged(tag) do
			if inst:IsA("BasePart") and inst:IsDescendantOf(workspace) then
				return inst
			end
		end
		task.wait(0.5)
	end
	return nil
end

local function say(key: string, ...): string
	local T = O.Text or {}
	return string.format(T[key] or key, ...)
end

local function run()
	local spot = waitForTagged("ObjectiveSpot", 120)
	local zone = waitForTagged("ExfilZone", 120)
	if not spot or not zone then
		warn("[Extraction] no ObjectiveSpot / ExfilZone markers in the map: objective off")
		return
	end

	---------------------------------------------------------------------
	-- the briefcase (about 45 x 33 x 10 cm: brown leather, handle, brass latches)
	---------------------------------------------------------------------
	local function newPart(name: string, size: Vector3, color: Color3, material: Enum.Material, parent: Instance): Part
		local p = Instance.new("Part")
		p.Name = name
		p.Size = size
		p.Color = color
		p.Material = material
		p.TopSurface = Enum.SurfaceType.Smooth
		p.BottomSurface = Enum.SurfaceType.Smooth
		p.CanCollide = false
		p.CanTouch = false
		p.CanQuery = false
		p.Massless = true
		p.Parent = parent
		return p
	end

	local LEATHER = Color3.fromRGB(92, 54, 30)
	local BRASS = Color3.fromRGB(196, 158, 76)

	-- built standing up (handle on top, +Y), in its own space; Case is the root
	local briefcase = Instance.new("Model")
	briefcase.Name = "Briefcase"
	local case = newPart("Case", Vector3.new(1.6, 1.15, 0.38), LEATHER, Enum.Material.Leather, briefcase)
	case.CanQuery = true -- the click lands on it
	briefcase.PrimaryPart = case
	local function attach(p: BasePart, offset: CFrame)
		p.CFrame = case.CFrame * offset
		local w = Instance.new("WeldConstraint")
		w.Part0 = case
		w.Part1 = p
		w.Parent = p
	end
	attach(newPart("Seam", Vector3.new(1.62, 1.17, 0.04), Color3.fromRGB(60, 36, 20), Enum.Material.Leather, briefcase), CFrame.identity)
	attach(newPart("Handle", Vector3.new(0.5, 0.08, 0.1), Color3.fromRGB(50, 30, 18), Enum.Material.Leather, briefcase), CFrame.new(0, 0.72, 0))
	for _, x in { -0.22, 0.22 } do
		attach(newPart("HandleLug", Vector3.new(0.06, 0.16, 0.1), BRASS, Enum.Material.Metal, briefcase), CFrame.new(x, 0.62, 0))
	end
	for _, x in { -0.55, 0.55 } do
		attach(newPart("Latch", Vector3.new(0.16, 0.1, 0.42), BRASS, Enum.Material.Metal, briefcase), CFrame.new(x, 0.5, 0))
	end

	local click = Instance.new("ClickDetector")
	click.MaxActivationDistance = O.PickupDistance
	click.Parent = case

	local label = Instance.new("BillboardGui")
	label.Name = "TakeLabel"
	label.Size = UDim2.fromOffset(170, 22)
	label.StudsOffset = Vector3.new(0, 1.3, 0)
	label.MaxDistance = O.PickupDistance + 2
	label.AlwaysOnTop = false -- never drawn through walls
	local text = Instance.new("TextLabel")
	text.Size = UDim2.fromScale(1, 1)
	text.BackgroundTransparency = 1
	text.Font = Enum.Font.GothamBold
	text.TextSize = 14
	text.TextColor3 = Color3.fromRGB(255, 225, 150)
	text.TextStrokeTransparency = 0.4
	text.Text = O.Text and O.Text.Prompt or "click to take it"
	text.Parent = label
	label.Parent = case

	---------------------------------------------------------------------
	-- state
	---------------------------------------------------------------------
	local carrier: Player? = nil
	local carryWeld: WeldConstraint? = nil
	local state = "Waiting" -- Waiting (on the desk) | Carried | Dropped | Done
	local runStart = os.clock()
	local kills = 0
	local loud = false
	local extractSince: number? = nil
	local result: string? = nil

	local function setAnchoredPlaced(cf: CFrame)
		if carryWeld then
			carryWeld:Destroy()
			carryWeld = nil
		end
		for _, p in briefcase:GetDescendants() do
			if p:IsA("BasePart") then
				p.Anchored = p == case
			end
		end
		briefcase:PivotTo(cf)
		briefcase.Parent = workspace
		click.MaxActivationDistance = O.PickupDistance
		label.Enabled = true
	end

	-- lying flat on the desk, handle toward the chair
	local function placeOnDesk()
		setAnchoredPlaced(CFrame.new(spot.Position + Vector3.new(0, 0.19, 0)) * CFrame.Angles(-math.pi / 2, 0, 0))
		state = "Waiting"
		carrier = nil
	end

	local function dropAt(position: Vector3)
		local params = RaycastParams.new()
		params.FilterType = Enum.RaycastFilterType.Exclude
		local exclude = { briefcase }
		for _, p in Players:GetPlayers() do
			if p.Character then
				table.insert(exclude, p.Character)
			end
		end
		local enemies = workspace:FindFirstChild("Enemies")
		if enemies then
			table.insert(exclude, enemies)
		end
		params.FilterDescendantsInstances = exclude
		local hit = workspace:Raycast(position + Vector3.new(0, 2, 0), Vector3.new(0, -12, 0), params)
		local floor = if hit then hit.Position else position - Vector3.new(0, 3, 0)
		setAnchoredPlaced(CFrame.new(floor + Vector3.new(0, 0.2, 0)) * CFrame.Angles(-math.pi / 2, math.random() * 6.28, 0))
		state = "Dropped"
		carrier = nil
		Hooks.Fire("ObjectiveDropped", floor)
	end

	local function carry(player: Player)
		local character = player.Character
		local torso = character and (character:FindFirstChild("LowerTorso") or character:FindFirstChild("Torso")) :: BasePart?
		if not torso then
			return
		end
		if carryWeld then
			carryWeld:Destroy()
		end
		for _, p in briefcase:GetDescendants() do
			if p:IsA("BasePart") then
				p.Anchored = false
			end
		end
		-- hanging at the left hip, upright, handle up
		briefcase:PivotTo(torso.CFrame * CFrame.new(-1.25, -0.45, 0) * CFrame.Angles(0, math.pi / 2, 0))
		local w = Instance.new("WeldConstraint")
		w.Part0 = torso
		w.Part1 = case
		w.Parent = case
		carryWeld = w
		briefcase.Parent = character
		click.MaxActivationDistance = 0
		label.Enabled = false
		carrier = player
		state = "Carried"
		extractSince = nil
		Hooks.Fire("ObjectiveTaken", player)
	end

	local function canTake(player: Player): boolean
		local character = player.Character
		local humanoid = character and character:FindFirstChildOfClass("Humanoid")
		if not humanoid or humanoid.Health <= 0 then
			return false
		end
		if CharacterInfo.IsIncapacitated(character) or character:GetAttribute("Ragdolled") then
			return false
		end
		local root = character:FindFirstChild("HumanoidRootPart") :: BasePart?
		return root ~= nil and (root.Position - case.Position).Magnitude <= O.PickupDistance + 1
	end

	local function tryTake(player: Player)
		if (state == "Waiting" or state == "Dropped") and canTake(player) then
			carry(player)
		end
	end
	click.MouseClick:Connect(tryTake)
	Interact.Register(case, tryTake, O.PickupDistance) -- gamepad pick-up

	-- Studio only: test scripts can take it the same way a click does
	if RunService:IsStudio() then
		local take = Instance.new("BindableFunction")
		take.Name = "ObjectiveTestTake"
		take.OnInvoke = function(player: Player): boolean
			if (state == "Waiting" or state == "Dropped") and canTake(player) then
				carry(player)
				return true
			end
			return false
		end
		take.Parent = game:GetService("ServerStorage")
	end

	-- the carrier going down or dying drops it
	Hooks.On("Incapacitated", function(character: Model)
		if carrier and carrier.Character == character and state == "Carried" then
			local root = character:FindFirstChild("HumanoidRootPart") :: BasePart?
			dropAt(if root then root.Position else case.Position)
		end
	end)

	---------------------------------------------------------------------
	-- stats: enemies killed, whether anyone went into combat (LOUD)
	---------------------------------------------------------------------
	Hooks.On("Killed", function(character: Model)
		if state ~= "Done" and character:GetAttribute("Hostile") then
			kills += 1
		end
	end)
	Hooks.On("AIStateChanged", function(_character: Model, aiState: string)
		if aiState == "Combat" and state ~= "Done" then
			loud = true
		end
	end)

	---------------------------------------------------------------------
	-- objective readout (top left), per player
	---------------------------------------------------------------------
	local huds: { [Player]: TextLabel } = {}

	local function hudFor(player: Player): TextLabel?
		local existing = huds[player]
		if existing and existing.Parent then
			return existing
		end
		local playerGui = player:FindFirstChildOfClass("PlayerGui")
		if not playerGui then
			return nil
		end
		local gui = Instance.new("ScreenGui")
		gui.Name = "ObjectiveHud"
		gui.ResetOnSpawn = false
		gui.IgnoreGuiInset = false
		local frame = Instance.new("Frame")
		frame.Position = UDim2.fromOffset(14, 64)
		frame.Size = UDim2.fromOffset(300, 0)
		frame.AutomaticSize = Enum.AutomaticSize.Y
		frame.BackgroundColor3 = Color3.fromRGB(12, 12, 12)
		frame.BackgroundTransparency = 0.45
		frame.BorderSizePixel = 0
		frame.Parent = gui
		local title = Instance.new("TextLabel")
		title.Size = UDim2.new(1, -16, 0, 18)
		title.Position = UDim2.fromOffset(8, 5)
		title.BackgroundTransparency = 1
		title.Font = Enum.Font.GothamBold
		title.TextSize = 13
		title.TextXAlignment = Enum.TextXAlignment.Left
		title.TextColor3 = Color3.fromRGB(235, 190, 90)
		title.Text = "OBJECTIVE"
		title.Parent = frame
		local body = Instance.new("TextLabel")
		body.Name = "Body"
		body.Size = UDim2.new(1, -16, 0, 0)
		body.AutomaticSize = Enum.AutomaticSize.Y
		body.Position = UDim2.fromOffset(8, 23)
		local pad = Instance.new("UIPadding")
		pad.PaddingBottom = UDim.new(0, 8)
		pad.Parent = frame
		body.BackgroundTransparency = 1
		body.Font = Enum.Font.Gotham
		body.TextSize = 13
		body.TextWrapped = true
		body.TextXAlignment = Enum.TextXAlignment.Left
		body.TextYAlignment = Enum.TextYAlignment.Top
		body.TextColor3 = Color3.fromRGB(235, 235, 230)
		body.Parent = frame
		gui.Parent = playerGui
		huds[player] = body
		return body
	end

	local function textFor(player: Player): string
		if state == "Done" then
			return result or say("Done")
		elseif state == "Carried" and carrier == player then
			if extractSince then
				return say("Extracting", math.max(1, math.ceil(O.ExtractTime - (os.clock() - extractSince))))
			end
			return say("Carrying")
		elseif state == "Carried" and carrier then
			return say("TeammateCarrying", carrier.DisplayName)
		elseif state == "Dropped" then
			return say("Dropped")
		end
		return say("Take")
	end

	local function format(seconds: number): string
		return string.format("%d:%02d", math.floor(seconds / 60), math.floor(seconds % 60))
	end

	RunService.Heartbeat:Connect(function()
		-- extraction
		if state == "Carried" and carrier then
			local character = carrier.Character
			local root = character and character:FindFirstChild("HumanoidRootPart") :: BasePart?
			local humanoid = character and character:FindFirstChildOfClass("Humanoid")
			if not root or not humanoid or humanoid.Health <= 0 or briefcase.Parent ~= character
				or CharacterInfo.IsIncapacitated(character) or character:GetAttribute("Ragdolled") then
				-- downed, knocked out, tased or dead: it falls where they are
				dropAt(if root then root.Position else case.Position)
			else
				local rel = zone.CFrame:PointToObjectSpace(root.Position)
				local half = zone.Size / 2
				local inside = math.abs(rel.X) <= half.X and math.abs(rel.Y) <= half.Y and math.abs(rel.Z) <= half.Z
				if inside then
					extractSince = extractSince or os.clock()
					if os.clock() - extractSince >= O.ExtractTime then
						state = "Done"
						briefcase.Parent = nil
						if carryWeld then
							carryWeld:Destroy()
							carryWeld = nil
						end
						local who = carrier
						local elapsed = os.clock() - runStart
						result = string.format("%s  %s\nTime %s · %d killed · %s", say("Done"),
							who.DisplayName, format(elapsed), kills,
							if loud then "LOUD (the alarm went up)" else "QUIET (never detected)")
						carrier = nil
						Hooks.Fire("Extracted", who, { Time = elapsed, Kills = kills, Loud = loud })
					end
				else
					extractSince = nil
				end
			end
		end
		-- readouts (a few times a second is plenty, but this is cheap); a game can draw its own
		for _, player in (if O.ShowHud == false then {} else Players:GetPlayers()) do
			local body = hudFor(player)
			if body then
				body.Text = textFor(player)
				local gui = body:FindFirstAncestorOfClass("ScreenGui")
				if gui then
					gui.Enabled = not player:GetAttribute("MenuOpen") and player.Character ~= nil
				end
			end
		end
	end)

	---------------------------------------------------------------------
	-- a world reset starts a fresh run (Config.Game.ResetPolicy)
	---------------------------------------------------------------------
	local function reset()
		runStart = os.clock()
		kills = 0
		loud = false
		extractSince = nil
		result = nil
		placeOnDesk()
	end

	local function watch(player: Player)
		player.CharacterAdded:Connect(function(character)
			local humanoid = character:WaitForChild("Humanoid", 10) :: Humanoid?
			if humanoid then
				humanoid.Died:Connect(function()
					if carrier == player and state == "Carried" then
						local root = character:FindFirstChild("HumanoidRootPart") :: BasePart?
						dropAt(if root then root.Position else case.Position)
					end
				end)
			end
		end)
	end
	Players.PlayerAdded:Connect(watch)
	for _, p in Players:GetPlayers() do
		watch(p)
	end
	Players.PlayerRemoving:Connect(function(player)
		huds[player] = nil
		if carrier == player and state == "Carried" then
			dropAt(case.Position)
		end
	end)

	placeOnDesk()
	Hooks.On("WorldReset", reset)
end -- run

function Extraction.Init()
	if not O.Enabled then
		return
	end
	task.spawn(run)
end

return Extraction
