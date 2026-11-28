--[[
	GunSystem / Sounds (client + server)
	Plays the named sounds from Config.Sounds.

	Sounds.Play("M4Fire", handle)            -- 3D, attached to a part / attachment
	Sounds.Play("GlassBreak", position)      -- 3D, at a point in the world
	Sounds.Play("UIHover")                   -- 2D (menus), client only
	Sounds.Loop("Fire", part)                -- looping, returns the Sound so you can stop it

	Played on the server -> everyone hears it. Played on a client -> only that player.
	Everything goes through the "Master" SoundGroup so the menu's volume slider works.
]]

local SoundService = game:GetService("SoundService")
local Debris = game:GetService("Debris")

local Config = require(script.Parent.Config)

local Sounds = {}

local function masterGroup(): SoundGroup
	local g = SoundService:FindFirstChild("Master")
	if g and g:IsA("SoundGroup") then
		return g
	end
	local new = Instance.new("SoundGroup")
	new.Name = "Master"
	new.Volume = 1
	new.Parent = SoundService
	return new
end

local function make(name: string, volumeScale: number?): Sound?
	local def = Config.Sounds[name]
	if not def or not def.Id or def.Id == "" then
		return nil -- no sound assigned yet: stay silent
	end
	local s = Instance.new("Sound")
	s.Name = name
	s.SoundId = def.Id
	s.Volume = (def.Volume or 0.5) * (volumeScale or 1)
	if def.Pitch then
		s.PlaybackSpeed = def.Pitch[1] + math.random() * (def.Pitch[2] - def.Pitch[1])
	end
	s.RollOffMode = Enum.RollOffMode.InverseTapered
	s.RollOffMinDistance = 8
	s.RollOffMaxDistance = def.RollOff or 300
	s.Looped = def.Looped == true
	s.SoundGroup = masterGroup()
	return s
end

-- where: a BasePart / Attachment (follows it), a Vector3 (fixed point), or nil (2D)
function Sounds.Play(name: string, where: any?, volumeScale: number?): Sound?
	local s = make(name, volumeScale)
	if not s then
		return nil
	end
	local holder: Instance? = nil
	if typeof(where) == "Vector3" then
		local att = Instance.new("Attachment")
		att.Name = "SoundPoint"
		att.WorldPosition = where
		att.Parent = workspace.Terrain
		holder = att
		s.Parent = att
	elseif typeof(where) == "Instance" and (where:IsA("BasePart") or where:IsA("Attachment")) then
		s.Parent = where
	else
		s.Parent = SoundService -- not in the world: plays flat (2D)
	end
	s:Play()
	local cleanup = holder or s
	s.Ended:Once(function()
		cleanup:Destroy()
	end)
	Debris:AddItem(cleanup, 12)
	return s
end

function Sounds.Loop(name: string, where: Instance?): Sound?
	local s = make(name)
	if not s then
		return nil
	end
	s.Looped = true
	s.Parent = where or SoundService
	s:Play()
	return s
end

function Sounds.SetMasterVolume(volume: number)
	masterGroup()
	for _, g in SoundService:GetChildren() do
		if g:IsA("SoundGroup") and g.Name == "Master" then
			g.Volume = math.clamp(volume, 0, 1)
		end
	end
end

function Sounds.GetMasterVolume(): number
	return masterGroup().Volume
end

return Sounds
