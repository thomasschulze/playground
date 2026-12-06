class_name Entities
extends RefCounted
## Fabriken für Gegner und NPCs (src/world/entities.js).

const EnemyTable = preload("res://scripts/data/enemies.gd")

static var _uid := 1


## Eindeutige Gegenstands-ID. Wird in Golden-Vergleichen ignoriert (JS nutzt Date.now()).
static func next_uid() -> String:
	var u := "%x%x" % [int(Time.get_unix_time_from_system() * 1000.0), _uid]
	_uid += 1
	return u


## Baut einen Gegner aus einer Vorlage, skaliert nach Stufe. Reihenfolge der RNG-Aufrufe wie in JS:
## energy (int_in), facing (chance), danach – nur für schläfrige Typen ohne vorgegebenen Zustand – sleepy (chance).
static func make_enemy(tpl_id: String, level: int, x: int, y: int, rng: Rng, opts: Dictionary = {}) -> Actor:
	var t: Dictionary = EnemyTable.ENEMIES[tpl_id]
	var s := 1.0 + float(level - 1) * 0.11
	var hp := JsMath.round(float(t["hp"]) * s)
	var a := Actor.new()
	a.kind = "enemy"
	a.tpl = tpl_id
	a.name = t["name"]
	a.sprite = t["sprite"]
	a.x = x
	a.y = y
	a.level = level
	a.hp = hp
	a.max_hp = hp
	a.speed = int(t["speed"])
	a.energy = float(rng.int_in(0, 99)) if rng != null else 0.0
	a.armor = JsMath.round(float(t["armor"]) + float(level - 1) * 0.5)
	a.acc = float(t["acc"]) + float(level - 1) * 0.8
	a.dodge = int(t["dodge"])
	a.dmg = [maxi(1, JsMath.round(float(t["dmg"][0]) * s)), maxi(2, JsMath.round(float(t["dmg"][1]) * s))]
	a.range = int(t.get("range", 1))
	a.robot = bool(t.get("robot", false))
	a.flying = bool(t.get("flying", false))
	a.boss = t.has("boss") and t["boss"] != null and t["boss"] != ""
	a.big = bool(t.get("big", false))
	a.element = t.get("element", "physisch")
	a.state = opts.get("state", "idle")
	a.home = Vector2i(x, y)
	a.facing = 1 if (rng != null and rng.chance(0.5)) else -1
	if not opts.has("state") and t.has("sleepy") and rng != null and rng.chance(float(t["sleepy"])):
		a.state = "sleep"
	return a


static func make_npc(npc_id: String, def: Dictionary, x: int, y: int) -> Actor:
	var a := Actor.new()
	a.kind = "npc"
	a.npc = npc_id
	a.name = def["name"]
	a.sprite = def["sprite"]
	a.x = x
	a.y = y
	a.hp = 999
	a.max_hp = 999
	a.speed = 0
	a.color = def["color"]
	return a
