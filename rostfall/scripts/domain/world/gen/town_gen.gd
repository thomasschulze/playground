class_name TownGen
extends RefCounted
## Handgesetzter Lagerplan „Notstrom" in den Resten eines Einkaufszentrums (src/world/gen/town.js).
## Die Reihenfolge der Props bestimmt ihre IDs – nicht umsortieren.

const T = preload("res://scripts/data/tiles.gd").T
const W := 54
const H := 38

var _L: Level


static func generate(seed_value: int = 7) -> Level:
	return TownGen.new()._run(seed_value)


func _put(x: int, y: int, t: int) -> void:
	_L.set_tile(x, y, t)


func _rect(x: int, y: int, w: int, h: int, t: int) -> void:
	for j in range(y, y + h):
		for i in range(x, x + w):
			_put(i, j, t)


## Container-Gebäude (Dach 2 Reihen + Frontreihe) mit Ladentür.
func _building(x: int, y: int, w: int, door: int, kind: int = T["CONTAINER"]) -> Dictionary:
	_rect(x, y, w, 2, T["WELLBLECH"])
	_rect(x, y + 2, w, 1, kind)
	_put(x + door, y + 2, T["LADENTUER"])
	return {"x": x, "y": y, "w": w, "doorX": x + door, "doorY": y + 3}


func _gate(x: int, y: int, to: String, label: String) -> void:
	_put(x, y, T["AUSGANG"])
	_L.stairs["%d,%d" % [x, y]] = {"to": to, "label": label}


func _props(type: String, points: Array) -> void:
	for p in points:
		_L.add_prop(type, p[0], p[1])


func _run(seed_value: int) -> Level:
	_L = Level.new("lager", "Lager Notstrom", "lager", W, H, 0, seed_value)
	var fseed := float(seed_value)
	# Boden: Asphalt, überwuchert an den Rändern, Pflaster im Zentrum
	for y in H:
		for x in W:
			var n := ValueNoise.fbm(float(x), float(y), 7.0, fseed)
			_put(x, y, T["GRAS"] if n > 0.62 else (T["ERDE"] if n < 0.28 else T["ASPHALT"]))
	_rect(18, 14, 18, 9, T["PFLASTER"])
	_rect(24, 22, 6, 12, T["PFLASTER"])
	_rect(24, 2, 6, 12, T["PFLASTER"])
	_rect(35, 16, 17, 4, T["PFLASTER"])
	_rect(2, 16, 17, 4, T["PFLASTER"])
	# Ruinen-Außenmauer mit Lücken (unregelmäßig)
	for y in H:
		for x in W:
			var edge := mini(mini(x, y), mini(W - 1 - x, H - 1 - y))
			var thick := 2 + (1 if ValueNoise.fbm(float(x), float(y), 3.0, fseed + 5.0) > 0.55 else 0)
			if edge < thick:
				_put(x, y, T["ZIEGELWAND"] if ValueNoise.fbm(float(x), float(y), 4.0, fseed + 9.0) > 0.5 else T["SCHUTTWAND"])
	# Gebäude
	var inn := _building(6, 6, 12, 5)
	var brandt := _building(21, 4, 10, 5)
	var werk := _building(36, 6, 11, 5)
	var medic := _building(6, 25, 10, 4)
	var _lager := _building(38, 26, 9, 4)
	_L.zones.append({"x": 0, "y": 0, "w": W, "h": H, "name": "Lager Notstrom"})
	_L.spawn = Vector2i(27, 26)
	# Ausgänge
	for p in [[26, 0], [27, 0], [26, 1], [27, 1], [25, 0], [25, 1]]:
		_put(p[0], p[1], T["PFLASTER"])
	_gate(26, 0, "ruinen:0", "Nordtor: Die Ruinen")
	for p in [[W - 1, 17], [W - 1, 18], [W - 2, 17], [W - 2, 18], [W - 3, 17], [W - 3, 18], [W - 3, 16]]:
		_put(p[0], p[1], T["PFLASTER"])
	_gate(W - 1, 17, "fabrik:0", "Osttor: Fabrik 7")
	for p in [[0, 17], [0, 18], [1, 17], [1, 18], [2, 17], [2, 18]]:
		_put(p[0], p[1], T["PFLASTER"])
	_gate(0, 18, "kern:0", "Westtor: Der Kern (versiegelt)")
	_L.stairs["0,18"]["requires"] = "kernschluessel"
	_L.stairs["%d,17" % (W - 1)]["recommend"] = 5
	# Props – Lagerleben
	_L.add_prop("lagerfeuer", 27, 18)
	_props("bank", [[25, 20], [29, 20], [24, 17], [30, 17]])
	_L.add_prop("brunnen", 21, 19)
	_props("tonnenfeuer", [[4, 16], [4, 20], [49, 15], [49, 20], [24, 10], [30, 10], [27, 32], [16, 12], [36, 24]])
	_props("laterne", [[19, 14], [35, 14], [19, 22], [35, 22]])  # .slice(0, 4) des 6-Punkte-Arrays im Original
	_props("laterne", [[26, 12], [28, 24], [26, 30], [10, 14], [44, 14], [9, 30], [44, 32]])
	_props("wrack", [[8, 20], [14, 31], [43, 22], [46, 33], [12, 34]])
	_props("fass", [[18, 30], [33, 31], [10, 17], [46, 24], [47, 14]])
	_props("kiste", [[32, 32], [20, 33], [13, 22], [41, 33]])
	for x in range(20, 24):
		_L.add_prop("sandsack", x, 10)
	for x in range(29, 33):
		_L.add_prop("sandsack", x, 10)
	_L.add_prop("sandsack", 25, 9)
	_L.add_prop("sandsack", 31, 9)
	_L.add_prop("antenne", 47, 12)
	_L.add_prop("schild", 24, 3, {"text": "NORD: Die Ruinen (Stufe 1+) – „Überwucherte Erinnerungen. Mit Maschinengewehr.\""})
	_L.add_prop("schild", W - 5, 15, {"text": "OST: Fabrik 7 (Stufe 5+) – „Hier wird gearbeitet. Gegen Sie.\""})
	_L.add_prop("schild", 5, 15, {"text": "WEST: Der Kern (Stufe 8+) – Versiegelt. Admin-Schlüsselkarte nötig. „Bitte klingeln. Oder sprengen.\""})
	_L.add_prop("stand", 33, 25)
	_L.add_prop("stand", 35, 25)
	_L.add_prop("tisch", 10, 12)
	_L.add_prop("stuhl", 9, 12)
	_L.add_prop("stuhl", 11, 12)
	_L.add_prop("tisch", 14, 12)
	_L.add_prop("stuhl", 13, 12)
	_L.add_prop("stuhl", 15, 12)
	_L.add_prop("zaun", 5, 27)
	_L.add_prop("zaun", 5, 28)
	for x in range(17, 21):
		_L.add_prop("zaun", x, 26)
	_L.add_prop("schrein", 17, 29)
	_props("busch", [[12, 16], [38, 22], [22, 33], [40, 12], [8, 33]])
	_props("baum", [[3, 5], [50, 4], [4, 33], [50, 34], [14, 4]])
	_L.add_prop("graffiti", 22, 9, {"text": "MAMA WATCHES"})
	_L.add_prop("kabel", 31, 21)
	_L.add_prop("kabel", 14, 20)
	# Lichter
	for p in _L.props:
		match p["type"]:
			"lagerfeuer":
				_L.add_light(p["x"], p["y"], 8, "#ff9a4a", 1.25, 0.18)
			"tonnenfeuer":
				_L.add_light(p["x"], p["y"], 6, "#ff8a3a", 1, 0.2)
			"laterne":
				_L.add_light(p["x"], p["y"], 7, "#ffe2a0", 0.95, 0.06)
			"schrein":
				_L.add_light(p["x"], p["y"], 4, "#4fe0d0", 0.9, 0.05)
	_L.add_light(inn["doorX"], inn["doorY"], 6, "#ffb86a", 1, 0.1)
	_L.add_light(werk["x"] + 5, werk["doorY"], 6, "#7fe8ff", 0.9, 0.12)
	_L.add_light(medic["x"] + 4, medic["doorY"], 5, "#ff7a7a", 0.8, 0.05)
	_L.add_light(brandt["x"] + 5, brandt["doorY"], 6, "#ffe0a0", 0.9, 0.05)
	_L.meta = {
		"npcs": [
			{"id": "heinz", "x": inn["doorX"], "y": inn["doorY"] + 1},
			{"id": "brandt", "x": brandt["doorX"], "y": brandt["doorY"] + 1},
			{"id": "loetzinn", "x": werk["doorX"], "y": werk["doorY"] + 1},
			{"id": "doc", "x": medic["doorX"], "y": medic["doorY"] + 1},
			{"id": "schorsch", "x": 34, "y": 26},
			{"id": "toastbot", "x": 29, "y": 19},
		],
		"ambient": "lager",
	}
	return _L
