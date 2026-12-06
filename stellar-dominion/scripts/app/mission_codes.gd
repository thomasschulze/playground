class_name MissionCodes
extends RefCounted
## Retro-Missionscodes („Passwörter“, Port von app/missionCodes.js): Ein 6-stelliger Code je Mission setzt die
## Kampagne fort, wenn kein Speicher verfügbar ist. Die Codes sind wertgleich zum JS-Original.

## Ohne I/O/0/1 gegen Verwechslungen.
const ALPHABET := "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
const SALT := 0x5d3f1a7
const MASK := 0xFFFFFFFF


static func _hash(n: int) -> int:
	var h := (n * 2654435761 + SALT) & MASK
	h ^= h >> 15
	h = (h * 0x2c1b3c6d) & MASK
	h ^= h >> 12
	h = (h * 0x297a2d39) & MASK
	h ^= h >> 15
	return h & MASK


## Der Code, der Mission `id` freischaltet.
static func code_for_mission(id: int) -> String:
	var h := _hash(id * 7919 + 13)
	var out := ""
	for i in 5:
		out += ALPHABET[h % 32]
		h >>= 5
	out += ALPHABET[(id * 5 + 3) % 32]
	return out


## Missions-Id zu einem Code oder `ProgressPort.NO_MISSION`, wenn er ungültig ist.
static func mission_for_code(code: String, mission_ids: Array) -> int:
	var c := code.strip_edges().to_upper()
	for id: int in mission_ids:
		if code_for_mission(id) == c:
			return id
	return ProgressPort.NO_MISSION
