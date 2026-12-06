class_name MissionSelectScene
extends MenuScene
## Missionswahl: freigeschaltete Missionen wiederholen oder per Code weitere freischalten (JS: `MissionSelectScene`).

var feedback: String = ""
var feedback_ok: bool = false
var field: UiTextField

var _entries: Array[Dictionary] = []


func _init(scene_services: Services, _params: Dictionary = {}) -> void:
	super._init(scene_services, 17, 2.0)
	var progress := services.ports.progress
	for i in services.missions.size():
		var m: Dictionary = services.missions[i]
		var id := int(m["id"])
		var rect := Rect2i(60 + (i % 2) * 264, 70 + (i >> 1) * 46, 256, 40)
		var b := add_button(rect, "", func() -> void: services.ports.scenes.go_to(SceneNames.BRIEFING, MissionParams.to_params(id)))
		b.enabled_when = func() -> bool: return progress.is_unlocked(id)
		var planet := add_planet(String(m["biome"]), 28, PlanetOptions.with_seed(id * 13))
		_entries.append({ "mission": m, "button": b, "planet": planet })
	field = UiTextField.new(Rect2i(250, 274, 90, 16), 6, "^[A-Z0-9]$", _redeem)
	field.placeholder = "CODE"
	ui.add(field)
	add_button(Rect2i(346, 274, 80, 16), "Eingeben", func() -> void: _redeem(field.value))
	add_button(Rect2i(8, 334, 100, 18), "Zurück", func() -> void: services.ports.scenes.go_to(SceneNames.TITLE))
	escape_target = SceneNames.TITLE
	_update_planets()


func _redeem(code: String) -> void:
	var id := services.ports.progress.try_redeem_code(code)
	if id == ProgressPort.NO_MISSION:
		feedback = "Ungültiger Code."
		feedback_ok = false
		services.ports.sounds.error()
		return
	var m := services.mission(id)
	feedback = "Freigeschaltet bis Mission %d: %s" % [id, m["planet"]]
	feedback_ok = true
	services.ports.sounds.confirm()
	field.value = ""


func update(dt: float) -> void:
	super.update(dt)
	_update_planets()


func _update_planets() -> void:
	for e in _entries:
		var b: UiButton = e["button"]
		var m: Dictionary = e["mission"]
		var planet: PlanetSprite = e["planet"]
		var span := PlanetSprite.span_for(28)
		planet.place_at(Vector2(b.x + 6, b.y + 20 - span / 2.0), time * 0.1 + int(m["id"]))
		planet.modulate.a = 1.0 if b.is_enabled() else 0.3


## Die Knöpfe samt Platten liegen im Hintergrund, damit die Planeten darüber und die Texte darüber liegen können.
func _paint_background(canvas: CanvasItem) -> void:
	ui.draw(canvas, services.painter)


func _paint_foreground(canvas: CanvasItem) -> void:
	var font := services.font
	Frames.draw_heading(canvas, services.painter, "MISSIONSWAHL", 320, 18)
	for e in _entries:
		_draw_entry_text(canvas, e["mission"], e["button"])
	font.draw(canvas, "Missionscode:", Vector2(244, 278), UiPainter.plain("text").with_align(HORIZONTAL_ALIGNMENT_RIGHT))
	if feedback != "":
		font.draw(canvas, feedback, Vector2(320, 298), (UiPainter.plain("green") if feedback_ok else UiPainter.plain("red")).with_align(HORIZONTAL_ALIGNMENT_CENTER))


func _draw_entry_text(canvas: CanvasItem, m: Dictionary, b: UiButton) -> void:
	var font := services.font
	var unlocked := b.is_enabled()
	var id := int(m["id"])
	font.draw(canvas, "%d. %s" % [id, String(m["planet"]).to_upper()] if unlocked else "%d. ???" % id, Vector2(b.x + 44, b.y + 8), UiPainter.plain("amber") if unlocked else UiPainter.plain("grey"))
	font.draw(canvas, "%s · %s" % [m["title"], BiomeDefs.BIOMES[m["biome"]]["name"]] if unlocked else "Gesperrt", Vector2(b.x + 44, b.y + 22), UiPainter.plain("text") if unlocked else UiPainter.plain("grey"))
	if services.ports.progress.is_conquered(id):
		font.draw(canvas, "EROBERT", Vector2(b.x + 250, b.y + 8), TextStyle.plain(AlliancePalette.flag).with_align(HORIZONTAL_ALIGNMENT_RIGHT))

