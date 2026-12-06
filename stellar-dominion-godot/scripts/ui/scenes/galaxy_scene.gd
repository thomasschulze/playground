class_name GalaxyScene
extends MenuScene
## Eroberungskarte im Stil von Dune II: Die Kampagnenplaneten, verbunden durch Hyperrouten. Eroberte Welten tragen die
## Farben der Allianz, gesperrte bleiben dunkel, das aktuelle Ziel pulsiert (JS: `GalaxyScene`).

const MAP_TOP := 22
const INFO_Y := 292


## Ein Planet auf der Karte.
class MapNode:
	extends RefCounted
	var mission: Dictionary
	var x: int
	var y: int
	var size: int
	var spin: float
	var planet: PlanetSprite

	func _init(m: Dictionary, px: int, py: int, node_size: int, node_spin: float) -> void:
		mission = m
		x = px
		y = py
		size = node_size
		spin = node_spin


var nodes: Array[MapNode] = []
var hover: MapNode = null
var selected: MapNode = null
var start_button: UiButton


func _init(scene_services: Services, _params: Dictionary = {}) -> void:
	super._init(scene_services, 11, 1.5, 70)
	var count := services.missions.size()
	for i in count:
		var m: Dictionary = services.missions[i]
		var g: Dictionary = m["galaxy"]
		var node := MapNode.new(m, GfxMath.js_round(40.0 + float(g["x"]) * 560.0), GfxMath.js_round(MAP_TOP + 36.0 + float(g["y"]) * 240.0),
				46 if i == count - 1 else 30 + (i % 3) * 4, 0.04 + (i % 4) * 0.015)
		node.planet = add_planet(String(m["biome"]), node.size, PlanetOptions.with_seed(int(m["id"]) * 13))
		nodes.append(node)
	selected = _node_for(services.ports.progress.next_mission_id())
	if selected == null:
		selected = nodes[0]
	escape_target = SceneNames.TITLE
	_build_widgets()
	_update_planets()


func _node_for(mission_id: int) -> MapNode:
	for n in nodes:
		if int(n.mission["id"]) == mission_id:
			return n
	return null


func _build_widgets() -> void:
	var settings := services.ports.settings
	for i in OptionDefs.DIFFICULTIES.size():
		var d: Dictionary = OptionDefs.DIFFICULTIES[i]
		var key: String = d["key"]
		var b := add_button(Rect2i(446 + i * 64, 4, 62, 14), String(d["label"]), func() -> void: settings.difficulty = key)
		b.active_when = func() -> bool: return settings.difficulty == key
	add_button(Rect2i(8, INFO_Y + 44, 96, 16), "Hauptmenü", func() -> void: services.ports.scenes.go_to(SceneNames.TITLE))
	start_button = add_button(Rect2i(506, INFO_Y + 40, 126, 20), "Einsatzbesprechung", func() -> void: _open(selected))
	start_button.enabled_when = func() -> bool: return _is_unlocked(selected)


func _is_unlocked(node: MapNode) -> bool:
	return node != null and services.ports.progress.is_unlocked(int(node.mission["id"]))


func _open(node: MapNode) -> void:
	if not _is_unlocked(node):
		services.ports.sounds.error()
		return
	services.ports.scenes.go_to(SceneNames.BRIEFING, MissionParams.to_params(int(node.mission["id"])))


func _node_at(x: float, y: float) -> MapNode:
	for n in nodes:
		if Vector2(n.x - x, n.y - y).length() <= n.size / 2.0 + 4.0:
			return n
	return null


func enter() -> void:
	services.ports.music.play("galaxy")


func update(dt: float) -> void:
	super.update(dt)
	_update_planets()


func _update_planets() -> void:
	for n in nodes:
		var span := PlanetSprite.span_for(n.size)
		n.planet.place_at(Vector2(GfxMath.js_round(n.x - span / 2.0), GfxMath.js_round(n.y - span / 2.0)), time * n.spin + int(n.mission["id"]))
		n.planet.modulate.a = 1.0 if _is_unlocked(n) else 0.28


func _paint_background(canvas: CanvasItem) -> void:
	var progress := services.ports.progress
	for i in range(1, nodes.size()):
		var a := nodes[i - 1]
		var b := nodes[i]
		var open := progress.is_unlocked(int(b.mission["id"]))
		var dashes := DashStyle.new(UiPainter.color_named("cyanDim"), 3, 3, -time * 8.0) if open else DashStyle.new(Color("#262c36"))
		Frames.draw_dashed_line(canvas, Vector2(a.x, a.y), Vector2(b.x, b.y), dashes)
		if open and not progress.is_conquered(int(b.mission["id"])):
			var t := fposmod(time * 0.4, 1.0)
			canvas.draw_rect(Rect2(GfxMath.js_round(a.x + (b.x - a.x) * t) - 1, GfxMath.js_round(a.y + (b.y - a.y) * t) - 1, 3, 3), UiPainter.color_named("cyan"))


func _paint_foreground(canvas: CanvasItem) -> void:
	var painter := services.painter
	for n in nodes:
		_draw_node(canvas, n)
	painter.panel(canvas, Rect2(0, 0, Layout.SCREEN_W, 22), UiPainter.PanelStyle.DARK)
	painter.font.draw(canvas, "GALAXIEKARTE  ·  ORION-SEKTOR", Vector2(8, 7), UiPainter.shadowed("amber"))
	painter.font.draw(canvas, "SCHWIERIGKEIT", Vector2(440, 7), UiPainter.plain("grey").with_align(HORIZONTAL_ALIGNMENT_RIGHT))
	_draw_info(canvas)
	ui.draw(canvas, painter)


func _draw_node(canvas: CanvasItem, n: MapNode) -> void:
	var progress := services.ports.progress
	var font := services.font
	var id := int(n.mission["id"])
	var unlocked := progress.is_unlocked(id)
	var conquered := progress.is_conquered(id)
	var r := n.size / 2.0 + 4.0
	if conquered:
		Frames.draw_pixel_circle(canvas, n.x, n.y, r, AlliancePalette.body)
		Frames.draw_pixel_circle(canvas, n.x, n.y, r + 1, AlliancePalette.ring)
		var fx := GfxMath.js_round(n.x + r * 0.6)
		var fy := GfxMath.js_round(n.y - r - 6)
		canvas.draw_rect(Rect2(fx, fy, 1, 11), Color("#c0c5ca"))
		canvas.draw_rect(Rect2(fx + 1, fy, 7, 4), AlliancePalette.flag)
		canvas.draw_rect(Rect2(fx + 1, fy + 4, 7, 1), AlliancePalette.flag_shadow)
		canvas.draw_rect(Rect2(fx + 3, fy + 1, 2, 2), Color("#f2f4f0"))
	if unlocked and not conquered and id == progress.next_mission_id():
		var pulse := int(floorf(time * 4.0)) % 2
		var side := (r + 3 + pulse) * 2 + 1
		Frames.draw_corner_brackets(canvas, n.x - r - 3 - pulse, n.y - r - 3 - pulse, side, side, UiPainter.color_named("amber"), 6)
	if n == selected or n == hover:
		Frames.draw_pixel_circle(canvas, n.x, n.y, r + 3, UiPainter.color_named("white") if n == hover else UiPainter.color_named("amberDim"))
	var label := String(n.mission["planet"]).to_upper() if unlocked else "???"
	var label_color := AlliancePalette.label if conquered else UiPainter.color_named("text")
	font.draw(canvas, label, Vector2(n.x, n.y + r + 5), TextStyle.shadowed(label_color if unlocked else UiPainter.color_named("grey")).with_align(HORIZONTAL_ALIGNMENT_CENTER))


func _draw_info(canvas: CanvasItem) -> void:
	var painter := services.painter
	var font := services.font
	var progress := services.ports.progress
	painter.panel(canvas, Rect2(0, INFO_Y, Layout.SCREEN_W, 68), UiPainter.PanelStyle.PLATE)
	var n := hover if hover != null else selected
	if n == null:
		return
	var m := n.mission
	var id := int(m["id"])
	painter.panel(canvas, Rect2(112, INFO_Y + 6, 386, 56), UiPainter.PanelStyle.SCREEN)
	if not progress.is_unlocked(id):
		font.draw(canvas, "UNBEKANNTE WELT", Vector2(122, INFO_Y + 12), UiPainter.plain("grey").with_scale(2))
		font.draw(canvas, "Erobern Sie zuerst die vorherigen Planeten.", Vector2(122, INFO_Y + 38), UiPainter.plain("grey"))
		return
	font.draw(canvas, String(m["planet"]).to_upper(), Vector2(122, INFO_Y + 11), UiPainter.shadowed("amber").with_scale(2))
	font.draw(canvas, "%s  ·  Mission %d" % [BiomeDefs.BIOMES[m["biome"]]["name"], id], Vector2(490, INFO_Y + 12), UiPainter.plain("cyanDim").with_align(HORIZONTAL_ALIGNMENT_RIGHT))
	font.draw(canvas, "\"%s\"" % m["title"], Vector2(122, INFO_Y + 33), UiPainter.plain("text"))
	var conquered := progress.is_conquered(id)
	var status := "EROBERT" if conquered else "EINSATZ VERFÜGBAR"
	font.draw(canvas, status, Vector2(122, INFO_Y + 47), TextStyle.plain(AlliancePalette.flag if conquered else UiPainter.color_named("green")))
	if conquered:
		_draw_stars(canvas, 122 + font.measure(status) + 8, INFO_Y + 47, progress.best_rating(id))


func _draw_stars(canvas: CanvasItem, x: int, y: int, rating: int) -> void:
	for i in 3:
		var color := Color("#f2dc4a") if i < rating else Color("#3a404b")
		canvas.draw_rect(Rect2(x + i * 9 + 2, y, 3, 7), color)
		canvas.draw_rect(Rect2(x + i * 9, y + 2, 7, 3), color)
		canvas.draw_rect(Rect2(x + i * 9 + 1, y + 1, 5, 5), color)


## Ein Widget hat den Zeiger: kein Planet ist überfahren.
func on_widget_handled(ev: UiInputEvent) -> void:
	if ev.kind == UiInputEvent.Kind.POINTER_MOVE:
		hover = null


func on_unhandled_event(ev: UiInputEvent) -> bool:
	match ev.kind:
		UiInputEvent.Kind.POINTER_MOVE:
			var n := _node_at(ev.x, ev.y)
			if n != hover and n != null:
				services.ports.sounds.hover()
			hover = n
		UiInputEvent.Kind.POINTER_DOWN:
			if ev.button != UiInputEvent.ButtonId.LEFT:
				return false
			var n := _node_at(ev.x, ev.y)
			if n == null:
				return false
			if n == selected and _is_unlocked(n):
				services.ports.sounds.confirm()
				_open(n)
				return true
			selected = n
			services.ports.sounds.click()
		UiInputEvent.Kind.DOUBLE_CLICK:
			var n := _node_at(ev.x, ev.y)
			if n != null:
				_open(n)
		UiInputEvent.Kind.KEY_DOWN:
			match ev.key:
				KEY_ENTER, KEY_KP_ENTER:
					_open(selected)
				KEY_RIGHT, KEY_LEFT:
					var i := nodes.find(selected) + (1 if ev.key == KEY_RIGHT else -1)
					if i >= 0 and i < nodes.size():
						selected = nodes[i]
						services.ports.sounds.hover()
	return false


func cursor() -> UiCursors.Kind:
	return UiCursors.Kind.SELECT if hover != null and _is_unlocked(hover) else UiCursors.Kind.DEFAULT
