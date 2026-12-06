class_name DebugHud
extends CanvasLayer
## Minimales Debug-HUD für den Phase-5-Prototyp: Kopfzeile (Klasse, Stufe, LP, EP, Zug, Schrauben), Hover-Info mit Trefferchance
## und Gefahrenhinweis, Hinweistext und die letzten Logzeilen. Das echte HUD folgt in Phase 6.

const MAX_LOG := 8
const LOG_COLORS := {"warn": "#ff9a6a", "hint": "#a8c8ff", "loot": "#ffd24a", "quest": "#c277ff", "story": "#e8d8b0", "boss": "#ff6a4a"}

var _game: Game
var _state: OverlayState
var _scope := SignalScope.new()
var _head := Label.new()
var _hover := Label.new()
var _hint := Label.new()
var _log := RichTextLabel.new()
var _lines: Array[String] = []


func _init(game: Game, state: OverlayState) -> void:
	_game = game
	_state = state
	layer = 10
	for l: Label in [_head, _hover, _hint]:
		l.add_theme_color_override("font_outline_color", Color.BLACK)
		l.add_theme_constant_override("outline_size", 4)
		l.mouse_filter = Control.MOUSE_FILTER_IGNORE
		add_child(l)
	_head.position = Vector2(8, 4)
	_hover.position = Vector2(8, 26)
	_hint.position = Vector2(8, 48)
	_log.bbcode_enabled = true
	_log.scroll_active = false
	_log.fit_content = true
	_log.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	_log.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_log.add_theme_color_override("default_color", Color("#d8dce6"))
	_log.add_theme_color_override("font_outline_color", Color.BLACK)
	_log.add_theme_constant_override("outline_size", 4)
	add_child(_log)
	_scope.bind(game.events.log, _on_log)


func _exit_tree() -> void:
	_scope.release()


func set_hint(text: String) -> void:
	_hint.text = text


func _on_log(p: Dictionary) -> void:
	var cls: String = p.get("cls", "")
	var col: String = LOG_COLORS.get(cls, "#d8dce6")
	_lines.append("[color=%s]%s[/color]" % [col, String(p["text"]).replace("[", "[lb]")])
	if _lines.size() > MAX_LOG:
		_lines.pop_front()
	_log.text = "\n".join(_lines)


func _process(_dt: float) -> void:
	var g := _game
	var p := g.player
	if p == null or g.level == null:
		return
	_head.text = "%s · Stufe %d · LP %d/%d · EP %d · Zug %d · Schrauben %d · %s" % [p.name, p.level, p.hp, p.max_hp, p.xp, g.turn, p.gold, g.level.name]
	var a := _state.hover_actor
	if a != null and a.kind == "enemy":
		var ch := Combat.hit_chance(p, a)
		_hover.text = "%s (Stufe %d) · LP %d/%d · Rüstung %d · Deine Trefferchance: %d %%%s" % [a.name, a.level, a.hp, a.max_hp, a.armor, ch, "  ⚠ Greift im nächsten Zug an – rote Felder meiden!" if a.pending != null else ""]
	else:
		_hover.text = ""
	var vs := get_viewport().get_visible_rect().size
	_log.position = Vector2(8, vs.y - 8 - _log.size.y)
	_log.size = Vector2(minf(vs.x - 16, 720), 0)
	_log.position.y = vs.y - 8 - _log.get_content_height()
