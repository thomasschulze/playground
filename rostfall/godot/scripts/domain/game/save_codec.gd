class_name SaveCodec
extends RefCounted
## Spielstand ↔ Dictionary/Text (src/game/saveload.js). Reine Umwandlung ohne Datei-Ein-/Ausgabe (die liegt in der Präsentation).
## Das Format ist bewusst das der JS-Version (`v: 3`, camelCase-Schlüssel), damit Export-Codes aus dem Browser-Spiel importierbar bleiben.
## Der Code ist Base64 über UTF-8-JSON (wie `btoa(unescape(encodeURIComponent(json)))`).

const VERSION := 3
## Rückgabe von `validate` und `load_into` bei Erfolg (sonst die Fehlermeldung).
const OK := ""
const DifficultyTable = preload("res://scripts/data/difficulties.gd")

## Akteursfelder: [JS-Name, GDScript-Name, Typ]. Typ: int | float | bool | str | any | vec (Vector2i ↔ {x, y} oder null).
const ACTOR_FIELDS := [
	["id", "id", "int"], ["kind", "kind", "str"], ["name", "name", "str"], ["x", "x", "int"], ["y", "y", "int"],
	["hp", "hp", "int"], ["maxHp", "max_hp", "int"], ["level", "level", "int"], ["speed", "speed", "int"], ["energy", "energy", "float"],
	["armor", "armor", "int"], ["acc", "acc", "float"], ["dodge", "dodge", "int"], ["crit", "crit", "float"], ["dmg", "dmg", "any"],
	["range", "range", "int"], ["element", "element", "str"], ["robot", "robot", "bool"], ["statuses", "statuses", "any"],
	["cooldowns", "cooldowns", "any"], ["shield", "shield", "float"], ["facing", "facing", "int"], ["sprite", "sprite", "str"],
	["tpl", "tpl", "str"], ["flying", "flying", "bool"], ["boss", "boss", "bool"], ["big", "big", "bool"], ["state", "state", "str"],
	["lastKnown", "last_known", "vec"], ["lost", "lost", "int"], ["home", "home", "vec"], ["aiCd", "ai_cd", "int"], ["minions", "minions", "int"],
	["summoned", "summoned", "bool"], ["summonedBy", "summoned_by", "int"], ["stunImmune", "stun_immune", "int"], ["enraged", "enraged", "bool"],
	["cd", "cd", "any"], ["npc", "npc", "str"], ["color", "color", "str"],
]
const PLAYER_FIELDS := [
	["classId", "class_id", "str"], ["xp", "xp", "int"], ["points", "points", "int"], ["base", "base", "any"], ["equipment", "equipment", "any"],
	["inventory", "inventory", "any"], ["gold", "gold", "int"], ["kills", "kills", "any"], ["regenAcc", "regen_acc", "float"], ["resting", "resting", "bool"],
]


# ------------------------------------------------------------ Serialisieren

static func _vec(v: Variant) -> Variant:
	return {"x": v.x, "y": v.y} if v != null else null


static func _actor_dict(a: Actor, fields: Array) -> Dictionary:
	var d := {}
	for f: Array in fields:
		var v: Variant = a.get(f[1])
		match f[2]:
			"vec":
				d[f[0]] = _vec(v)
			"any":
				d[f[0]] = v.duplicate(true) if (v is Dictionary or v is Array) else v
			_:
				d[f[0]] = v
	if a.pending != null:
		var pd: Dictionary = a.pending.duplicate()
		pd["tiles"] = a.pending["tiles"].map(func(t: Vector2i) -> Dictionary: return {"x": t.x, "y": t.y})
		d["pending"] = pd
	else:
		d["pending"] = null
	return d


static func _level_dict(L: Level) -> Dictionary:
	var tiles: Array = []
	var explored: Array = []
	for i in L.w * L.h:
		tiles.append(L.tiles[i])
		explored.append(L.explored[i])
	var props: Array = []
	for p in L.props:
		if not p.get("dead", false):
			props.append(p.duplicate(true))
	var actors: Array = []
	for a in L.actors:
		if a.kind != "player":
			actors.append(_actor_dict(a, ACTOR_FIELDS))
	return {
		"id": L.id, "name": L.name, "biome": L.biome, "w": L.w, "h": L.h, "depth": L.depth, "seed": L.seed_value,
		"tiles": tiles, "explored": explored, "props": props, "items": L.items.duplicate(true), "lights": L.lights.duplicate(true),
		"spawn": _vec(L.spawn), "stairs": L.stairs.duplicate(true), "zones": L.zones.duplicate(true), "nextId": L.next_id,
		"meta": L.meta.duplicate(true), "areaLevel": L.area_level, "floorName": L.floor_name if L.floor_name != "" else null,
		"actors": actors,
	}


## Spielstand als einfaches Dictionary (JSON-fähig).
static func serialize(g: Game) -> Dictionary:
	var player := _actor_dict(g.player, ACTOR_FIELDS + PLAYER_FIELDS)
	player["totals"] = g.player.totals.duplicate()
	player["spell"] = g.player.spell.duplicate()
	player["weaponCat"] = g.player.weapon_cat
	var lv: Array = []
	for id in g.levels:
		lv.append([id, _level_dict(g.levels[id])])
	var logs: Array = []
	for e in g.logs.slice(maxi(0, g.logs.size() - 40)):
		logs.append(e.duplicate())
	return {
		"v": VERSION, "seed": g.seed_value, "rngState": g.rng.s, "turn": g.turn, "diffId": g.diff_id, "stats": g.stats.duplicate(),
		"flags": g.flags.duplicate(true), "quests": g.quests.serialize().duplicate(true), "shop": g.shop.duplicate(true) if g.shop != null else null,
		"player": player, "levelId": g.level.id, "levels": lv, "logs": logs,
	}


## Godots JSON-Parser liest etwa jede siebte Gleitkommazahl um 1 ULP daneben. Damit Laden den Spielverlauf nicht verändert,
## werden nicht-ganzzahlige Zahlen als "~<16 Hex-Ziffern>" (IEEE-754-Bits) geschrieben. Beim Import von JS-Codes (gewöhnliche
## Zahlen) entfällt das; dort genügt die Genauigkeit des Parsers.
static func _pack(v: Variant) -> Variant:
	if v is float:
		var f: float = v
		if f == floorf(f) and absf(f) < 1.0e15:
			return int(f)
		var b := PackedByteArray()
		b.resize(8)
		b.encode_double(0, f)
		var hex := "~"
		for k in 8:
			hex += "%02x" % b[7 - k]
		return hex
	if v is Dictionary:
		var out := {}
		for k in v:
			out[k] = _pack(v[k])
		return out
	if v is Array:
		var out: Array = []
		for x in v:
			out.append(_pack(x))
		return out
	return v


static func _unpack_float(s: String) -> float:
	var b := PackedByteArray()
	b.resize(8)
	for k in 8:
		b[7 - k] = s.substr(1 + k * 2, 2).hex_to_int()
	return b.decode_double(0)


static func to_json(d: Dictionary) -> String:
	return JSON.stringify(_pack(d), "", true, true)


static func encode(d: Dictionary) -> String:
	return Marshalls.utf8_to_base64(to_json(d))


## Gegenstück zu `encode`; liefert das Dictionary oder null bei kaputtem Code.
static func decode(code: String) -> Variant:
	var b64 := ""
	for ch in code.split(" ", false):  # Leerraum innerhalb des Codes ignorieren (wie atob in JS)
		b64 += ch
	b64 = b64.replace("\n", "").replace("\r", "").replace("\t", "")
	if RegEx.create_from_string("^[A-Za-z0-9+/]*={0,2}$").search(b64) == null or b64.length() % 4 == 1:
		return null
	while b64.length() % 4 != 0:
		b64 += "="
	return parse_json(Marshalls.base64_to_utf8(b64))


## JSON-Text → Spielstand-Dictionary (Gegenstück zu `to_json`); null bei kaputtem Text.
static func parse_json(text: String) -> Variant:
	if text == "":
		return null
	var json := JSON.new()  # JSON.parse_string würde bei kaputtem Text einen Engine-Fehler loggen
	if json.parse(text) != Error.OK or not json.data is Dictionary:
		return null
	return _norm(json.data)


# ------------------------------------------------------------ Laden

## JSON liefert alle Zahlen als float; ganzzahlige Werte werden wieder zu int (Typfelder der Akteure werden separat gecastet).
static func _norm(v: Variant) -> Variant:
	if v is String and v.length() == 17 and v.begins_with("~"):
		return _unpack_float(v)
	if v is float:
		var f: float = v
		return int(f) if (f == floorf(f) and absf(f) < 1.0e15) else f
	if v is Dictionary:
		for k in v:
			v[k] = _norm(v[k])
		return v
	if v is Array:
		for i in v.size():
			v[i] = _norm(v[i])
	return v


static func _apply_fields(a: Actor, d: Dictionary, fields: Array) -> void:
	for f: Array in fields:
		if not d.has(f[0]) or d[f[0]] == null and f[2] != "vec":
			continue
		var v: Variant = d[f[0]]
		match f[2]:
			"int":
				a.set(f[1], int(v))
			"float":
				a.set(f[1], float(v))
			"bool":
				a.set(f[1], bool(v))
			"str":
				a.set(f[1], str(v))
			"vec":
				a.set(f[1], Vector2i(int(v["x"]), int(v["y"])) if v != null else null)
			_:
				a.set(f[1], v)
	if d.get("pending") != null:
		var pd: Dictionary = d["pending"].duplicate()
		var tiles: Array = []
		for t: Dictionary in pd["tiles"]:
			tiles.append(Vector2i(int(t["x"]), int(t["y"])))
		pd["tiles"] = tiles
		a.pending = pd
	else:
		a.pending = null


static func _load_level(d: Dictionary) -> Level:
	var L := Level.new(d["id"], d["name"], d["biome"], int(d["w"]), int(d["h"]), int(d.get("depth", 0)), int(d.get("seed", 1)))
	for i in L.w * L.h:
		L.tiles[i] = int(d["tiles"][i])
		L.explored[i] = int(d["explored"][i])
	for p in d["props"]:
		L.props.append(p)
	for it in d["items"]:
		L.items.append(it)
	for l in d["lights"]:
		L.lights.append(l)
	L.rebuild_prop_index()
	L.spawn = Vector2i(int(d["spawn"]["x"]), int(d["spawn"]["y"]))
	L.stairs = d["stairs"]
	for z in d["zones"]:
		L.zones.append(z)
	L.next_id = int(d["nextId"])
	L.meta = d["meta"] if d.get("meta") != null else {}
	L.area_level = int(d.get("areaLevel", 1))
	L.floor_name = d["floorName"] if d.get("floorName") != null else ""
	for ad: Dictionary in d["actors"]:
		var a := Actor.new()
		_apply_fields(a, ad, ACTOR_FIELDS)
		L.actors.append(a)
	return L


const _REQUIRED := {"seed": TYPE_INT, "rngState": TYPE_INT, "turn": TYPE_INT, "diffId": TYPE_STRING, "stats": TYPE_DICTIONARY, "flags": TYPE_DICTIONARY,
	"quests": TYPE_DICTIONARY, "player": TYPE_DICTIONARY, "levelId": TYPE_STRING, "levels": TYPE_ARRAY}
const _REQUIRED_LEVEL := {"id": TYPE_STRING, "name": TYPE_STRING, "biome": TYPE_STRING, "w": TYPE_INT, "h": TYPE_INT, "tiles": TYPE_ARRAY, "explored": TYPE_ARRAY,
	"props": TYPE_ARRAY, "items": TYPE_ARRAY, "lights": TYPE_ARRAY, "spawn": TYPE_DICTIONARY, "stairs": TYPE_DICTIONARY, "zones": TYPE_ARRAY, "nextId": TYPE_INT, "actors": TYPE_ARRAY}


## Prüft einen entschlüsselten Spielstand, bevor irgendetwas am Spiel verändert wird. Gibt OK ("") oder die Fehlermeldung zurück.
static func validate(d: Variant) -> String:
	if not (d is Dictionary) or d.get("v") != VERSION:
		return "Spielstand-Version passt nicht."
	for k: String in _REQUIRED:
		if not d.has(k) or typeof(d[k]) != _REQUIRED[k]:
			return "Spielstand unvollständig: „%s“ fehlt oder hat den falschen Typ." % k
	var ids := {}
	for pair in d["levels"]:
		if not (pair is Array) or pair.size() != 2 or not (pair[1] is Dictionary):
			return "Spielstand unvollständig: Ebenenliste kaputt."
		var ld: Dictionary = pair[1]
		for k: String in _REQUIRED_LEVEL:
			if not ld.has(k) or typeof(ld[k]) != _REQUIRED_LEVEL[k]:
				return "Spielstand unvollständig: Ebene „%s“ ohne gültiges „%s“." % [str(pair[0]), k]
		if ld["tiles"].size() != int(ld["w"]) * int(ld["h"]) or ld["explored"].size() != ld["tiles"].size():
			return "Spielstand unvollständig: Ebene „%s“ hat falsche Größe." % str(pair[0])
		ids[pair[0]] = true
	if not ids.has(d["levelId"]):
		return "Spielstand unvollständig: aktuelle Ebene fehlt."
	for k in ["base", "equipment", "inventory"]:
		if not d["player"].has(k):
			return "Spielstand unvollständig: Spieler ohne „%s“." % k
	for k in ["str", "agi", "int", "vit"]:
		if not d["player"]["base"].has(k):
			return "Spielstand unvollständig: Basiswert „%s“ fehlt." % k
	return OK


## Lädt einen Spielstand ins Spiel. Gibt OK ("") bei Erfolg zurück, sonst die Fehlermeldung. Der Aufbau wird vorab geprüft (`validate`); tiefer verschachtelte Fehler in manipulierten Codes sind noch nicht abgefangen (siehe Phase-6-Notizen: zweiphasiges Laden).
static func load_into(g: Game, d: Variant) -> String:
	var err := validate(d)
	if err != OK:
		return err
	g.seed_value = int(d["seed"])
	g.rng = Rng.new(1)
	g.rng.s = int(d["rngState"])
	g.turn = int(d["turn"])
	g.diff_id = d["diffId"]
	g.diff = DifficultyTable.DIFFICULTIES.get(g.diff_id, DifficultyTable.DIFFICULTIES["normal"])
	g.stats = d["stats"]
	g.flags = d["flags"]
	g.shop = d.get("shop")
	g.logs.clear()
	for e: Dictionary in d.get("logs", []):
		g.logs.append(e)
	g.quests.load_state(d["quests"])
	g.levels = {}
	for pair: Array in d["levels"]:
		g.levels[pair[0]] = _load_level(pair[1])
	var p := Player.new()
	var pd: Dictionary = d["player"]
	_apply_fields(p, pd, ACTOR_FIELDS + PLAYER_FIELDS)
	var inv: Array[Dictionary] = []
	for it: Dictionary in pd.get("inventory", []):
		inv.append(it)
	p.inventory = inv
	if not pd.has("statuses"):
		p.statuses = []
	PlayerStats.recalc(p)
	g.player = p
	g.level = g.levels[d["levelId"]]
	g.level.actors.append(p)
	g.set_mode(Game.MODE_PLAY)
	g.reset_runtime_state()
	g.update_visibility()
	g.events.levelchanged.emit({"level": g.level})
	g.events.ui_update.emit({})
	return OK
