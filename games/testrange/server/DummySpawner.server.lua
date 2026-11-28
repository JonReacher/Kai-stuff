--[[
	DummySpawner (Script, TestRange)
	Spawns R15 target dummies on the test range so you can check limb damage, armor,
	falloff and leg slow. Delete this script (and the TestRange folder) for a real map.
]]

local Players = game:GetService("Players")
local ServerScriptService = game:GetService("ServerScriptService")

local CharacterState = require(ServerScriptService:WaitForChild("CombatServer"):WaitForChild("CharacterState"))

local DUMMIES = {
	{ Name = "No Armor", Position = Vector3.new(-12, 4, -25) },
	{ Name = "Vest", Position = Vector3.new(-4, 4, -25), Vest = 100 },
	{ Name = "Vest + Helmet", Position = Vector3.new(4, 4, -25), Vest = 100, Helmet = 100 },
	{ Name = "Walker (shoot legs)", Position = Vector3.new(14, 4, -20), Patrol = Vector3.new(14, 4, -50) },
	{ Name = "Behind Cover", Position = Vector3.new(-22, 4, -45) },
	{ Name = "150 studs", Position = Vector3.new(0, 4, -150) },
	{ Name = "400 studs", Position = Vector3.new(0, 4, -400) },
	{ Name = "800 studs (sniper)", Position = Vector3.new(0, 4, -800) },
	-- penetration tests: each stands behind a different wall
	{ Name = "Behind Wood\n(all guns)", Position = Vector3.new(-45, 4, -66) },
	{ Name = "Behind Thin Concrete\n(M4, Sniper)", Position = Vector3.new(-57, 4, -66) },
	{ Name = "Behind Metal\n(Sniper only)", Position = Vector3.new(-69, 4, -66) },
	{ Name = "Crouching", Position = Vector3.new(24, 4, -25), Stance = "Crouch" },
	{ Name = "Prone", Position = Vector3.new(32, 4, -25), Stance = "Prone" },
	-- inside the wooden shed (molotov test)
	{ Name = "In Wooden Shed", Position = Vector3.new(45, 4, 15) },
	{ Name = "Behind Concrete Wall\n(fire must not reach)", Position = Vector3.new(56, 4, 15) },
	-- inside the brick house (shoot through the windows / breach the door)
	{ Name = "House: by the window", Position = Vector3.new(74, 4, -43) },
	{ Name = "House: back room", Position = Vector3.new(84, 4, -53) },
}

local RESPAWN_TIME = 3

local folder = Instance.new("Folder")
folder.Name = "Dummies"
folder.Parent = workspace

local function addArmorVisual(character: Model, partName: string, grow: Vector3, color: Color3)
	local body = character:FindFirstChild(partName) :: BasePart?
	if not body then
		return
	end
	local plate = Instance.new("Part")
	plate.Name = "ArmorVisual"
	plate.Size = body.Size + grow
	plate.CFrame = body.CFrame
	plate.Color = color
	plate.Material = Enum.Material.Fabric
	plate.CanCollide = false
	plate.CanTouch = false
	plate.CanQuery = false -- bullets ignore the visual; armor works through attributes
	plate.Massless = true
	plate.Parent = character
	local weld = Instance.new("WeldConstraint")
	weld.Part0 = body
	weld.Part1 = plate
	weld.Parent = plate
end

local function addLabel(character: Model, humanoid: Humanoid, title: string)
	local head = character:FindFirstChild("Head") :: BasePart?
	if not head then
		return
	end
	humanoid.DisplayDistanceType = Enum.HumanoidDisplayDistanceType.None

	local gui = Instance.new("BillboardGui")
	gui.Name = "DummyLabel"
	gui.Size = UDim2.fromOffset(240, 110)
	gui.StudsOffset = Vector3.new(0, 3, 0)
	gui.AlwaysOnTop = false -- never drawn through walls
	gui.MaxDistance = 1000
	gui.Parent = head

	local text = Instance.new("TextLabel")
	text.Size = UDim2.fromScale(1, 1)
	text.BackgroundTransparency = 1
	text.Font = Enum.Font.GothamBold
	text.TextSize = 14
	text.TextColor3 = Color3.new(1, 1, 1)
	text.TextStrokeTransparency = 0.4
	text.Parent = gui

	local function refresh()
		local lines = {
			title,
			string.format("HP %d / %d", math.ceil(humanoid.Health), humanoid.MaxHealth),
		}
		local vest = character:GetAttribute("VestArmor") or 0
		local helmet = character:GetAttribute("HelmetArmor") or 0
		if vest > 0 or helmet > 0 then
			table.insert(lines, string.format("vest %d  helmet %d", vest, helmet))
		end
		if character:GetAttribute("Downed") then
			table.insert(lines, "DOWN - hold F to revive")
		elseif character:GetAttribute("Unconscious") then
			table.insert(lines, "UNCONSCIOUS")
		end
		local injuries = character:GetAttribute("Injuries")
		if typeof(injuries) == "string" and injuries ~= "" then
			table.insert(lines, injuries)
		end
		local bleed = character:GetAttribute("BleedRate") or 0
		if bleed > 0 then
			table.insert(lines, string.format("bleeding %.1f/s", bleed))
		end
		local lastHit = humanoid:GetAttribute("LastHit")
		if lastHit then
			table.insert(lines, "last: " .. lastHit)
		end
		text.Text = table.concat(lines, "\n")
	end
	humanoid.HealthChanged:Connect(refresh)
	humanoid:GetAttributeChangedSignal("LastHit"):Connect(refresh)
	character.AttributeChanged:Connect(refresh)
	refresh()
end

local function spawnDummy(def)
	local description = Instance.new("HumanoidDescription")
	local grey = Color3.fromRGB(163, 162, 165)
	description.HeadColor = grey
	description.TorsoColor = Color3.fromRGB(110, 110, 115)
	description.LeftArmColor = grey
	description.RightArmColor = grey
	description.LeftLegColor = Color3.fromRGB(80, 80, 85)
	description.RightLegColor = Color3.fromRGB(80, 80, 85)

	local character = Players:CreateHumanoidModelFromDescription(description, Enum.HumanoidRigType.R15)
	character.Name = "Dummy - " .. def.Name:gsub("\n", " ")
	local humanoid = character:FindFirstChildOfClass("Humanoid") :: Humanoid

	character:SetAttribute("VestArmor", def.Vest or 0)
	character:SetAttribute("HelmetArmor", def.Helmet or 0)
	if def.Vest then
		addArmorVisual(character, "UpperTorso", Vector3.new(0.3, 0.1, 0.4), Color3.fromRGB(70, 80, 55))
		addArmorVisual(character, "LowerTorso", Vector3.new(0.3, 0.1, 0.4), Color3.fromRGB(70, 80, 55))
	end
	if def.Helmet then
		addArmorVisual(character, "Head", Vector3.new(0.25, 0.1, 0.25), Color3.fromRGB(55, 60, 45))
	end

	character:PivotTo(CFrame.lookAt(def.Position, Vector3.new(def.Position.X, def.Position.Y, 40)))
	character.Parent = folder
	-- server owns dummy physics so ragdolls and stances behave the same for every player
	local root = character:FindFirstChild("HumanoidRootPart") :: BasePart?
	if root then
		root:SetNetworkOwner(nil)
	end
	CharacterState.Setup(character)
	if def.Stance then
		task.delay(0.5, function()
			CharacterState.SetStance(character, def.Stance)
		end)
	end
	addLabel(character, humanoid, def.Name)

	-- patrol back and forth so you can see leg-hit slowdown
	if def.Patrol then
		character:SetAttribute("Patrols", true) -- NpcMotion: don't walk it back to a spot after a stumble
		task.spawn(function()
			local points = { def.Patrol, def.Position }
			local i = 1
			while humanoid.Parent and humanoid.Health > 0 do
				humanoid:MoveTo(points[i])
				humanoid.MoveToFinished:Wait()
				i = i % 2 + 1
			end
		end)
	end

	humanoid.Died:Connect(function()
		task.wait(RESPAWN_TIME + 2) -- leave the ragdoll on the floor for a moment
		character:Destroy()
		spawnDummy(def)
	end)
end

for _, def in DUMMIES do
	spawnDummy(def)
end
