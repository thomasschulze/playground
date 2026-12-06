class_name Hud
extends Control
## Dauerhafte Anzeige (Hud in src/ui/hud.js): Spielerplakette mit Porträt, LP-/EP-Balken und Statussymbolen, Gebietsname, Minimap,
## Fensterknöpfe, Fertigkeitsleiste, Log, Banner und Modus-Hinweis. Liest nur den Spielzustand; Klicks gehen als Signale hinaus.

const ClassTable = preload("res://scripts/data/classes.gd")
const LOG_COLORS := {"warn": "#ff9a6a", "hint": "#a8c8ff", "loot": "#ffd24a", "quest": "#c277ff", "story": "#e8d8b0", "boss": "#ff6a4a"}
const MAX_LOG := 9
const LOG_FADE_AFTER := 9.0
const WINDOW_BUTTONS: Array = [["inventory", "Rucksack", "Rucksack (I)"], ["character", "Charakter", "Charakter (K)"], ["quests", "Aufgaben", "Aufgaben (J)"], ["menu", "Menü", "Menü (Esc)"]]

signal window_pressed(window_id: String)
signal skill_pressed(skill_id: String)
signal action_pressed(action: String)

var hotbar: Hotbar

var _game: Game
var _atlas: ArtAtlas
var _tip: TooltipLayer
var _scope := SignalScope.new()
var _portrait := UiStyle.icon(null, 64)
var _name := UiStyle.label("", UiStyle.TEXT, 17)
var _gold := UiStyle.label("", UiStyle.GOLD, 15)
var _hp := StatBar.new(18.0)
var _xp := StatBar.new(14.0)
var _statuses := HBoxContainer.new()
var _area := UiStyle.label("", UiStyle.TEXT, 16)
var _minimap := Minimap.new()
var _log := VBoxContainer.new()
var _banner := VBoxContainer.new()
var _banner_title := UiStyle.label("", UiStyle.GOLD, 36)
var _banner_sub := UiStyle.label("", UiStyle.TEXT, 18)
var _hint := UiStyle.label("", UiStyle.GOLD, 16)
var _banner_tween: Tween


func _init(game: Game, atlas: ArtAtlas, tip: TooltipLayer) -> void:
	_game = game
	_atlas = atlas
	_tip = tip
	set_anchors_preset(Control.PRESET_FULL_RECT)
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	_build()
	_scope.bind(game.events.log, _on_log)
	_scope.bind(game.events.ui_update, _on_ui_update)
	_scope.bind(game.events.levelchanged, _on_level_changed)
	_scope.bind(game.events.levelup, _on_level_up)
	_scope.bind(game.events.bossdown, _on_boss_down)


func _exit_tree() -> void:
	_scope.release()


func _build() -> void:
	# Spielerplakette oben links
	var plate := UiStyle.panel(Color(0.06, 0.07, 0.1, 0.85), UiStyle.BORDER, 6)
	plate.position = Vector2(8, 8)
	var row := HBoxContainer.new()
	row.add_theme_constant_override("separation", 8)
	_portrait.custom_minimum_size = Vector2(72, 72)
	row.add_child(_portrait)
	var col := VBoxContainer.new()
	col.add_theme_constant_override("separation", 3)
	var name_row := HBoxContainer.new()
	_name.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	name_row.add_child(_name)
	name_row.add_child(_gold)
	col.add_child(name_row)
	col.add_child(_hp)
	_xp.fill_color = UiStyle.XP
	_xp.back_color = Color("#10192a")
	col.add_child(_xp)
	_statuses.add_theme_constant_override("separation", 4)
	_statuses.custom_minimum_size.y = 22
	col.add_child(_statuses)
	row.add_child(col)
	plate.add_child(row)
	add_child(plate)
	# Gebiet, Minimap und Fensterknöpfe oben rechts
	var right := VBoxContainer.new()
	right.set_anchors_preset(Control.PRESET_TOP_RIGHT)
	right.grow_horizontal = Control.GROW_DIRECTION_BEGIN
	right.position = Vector2(-8, 8)
	right.add_theme_constant_override("separation", 4)
	_area.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	right.add_child(_area)
	right.add_child(_minimap)
	var buttons := HBoxContainer.new()
	buttons.alignment = BoxContainer.ALIGNMENT_END
	for spec: Array in WINDOW_BUTTONS:
		var b := UiStyle.button(spec[1])
		b.add_theme_font_size_override("font_size", 13)
		b.pressed.connect(func() -> void: window_pressed.emit(spec[0]))
		_tip.attach(b, func() -> String: return spec[2])
		buttons.add_child(b)
	right.add_child(buttons)
	add_child(right)
	# Log links unten, links neben der Leiste
	_log.set_anchors_preset(Control.PRESET_BOTTOM_LEFT)
	_log.grow_vertical = Control.GROW_DIRECTION_BEGIN
	_log.position = Vector2(8, -12)
	_log.custom_minimum_size.x = 370
	_log.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(_log)
	# Leiste unten mittig
	hotbar = Hotbar.new(_game, _atlas, _tip)
	hotbar.skill_pressed.connect(func(id: String) -> void: skill_pressed.emit(id))
	hotbar.action_pressed.connect(func(action: String) -> void: action_pressed.emit(action))
	var bar_holder := CenterContainer.new()
	bar_holder.set_anchors_preset(Control.PRESET_BOTTOM_WIDE)
	bar_holder.grow_vertical = Control.GROW_DIRECTION_BEGIN
	bar_holder.position.y = -64
	bar_holder.mouse_filter = Control.MOUSE_FILTER_IGNORE
	bar_holder.add_child(hotbar)
	add_child(bar_holder)
	# Banner und Modus-Hinweis oben mittig
	_banner.set_anchors_preset(Control.PRESET_CENTER_TOP)
	_banner.grow_horizontal = Control.GROW_DIRECTION_BOTH
	_banner.position.y = 110
	_banner.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_banner_title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_banner_sub.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_banner.add_child(_banner_title)
	_banner.add_child(_banner_sub)
	_banner.modulate.a = 0.0
	add_child(_banner)
	_hint.set_anchors_preset(Control.PRESET_CENTER_TOP)
	_hint.grow_horizontal = Control.GROW_DIRECTION_BOTH
	_hint.position.y = 70
	add_child(_hint)


# ------------------------------------------------------------------------------- Ereignisse

func _on_log(p: Dictionary) -> void:
	add_log_line(String(p["text"]), String(p.get("cls", "")))


func _on_ui_update(_p: Dictionary) -> void:
	refresh()


func _on_level_changed(p: Dictionary) -> void:
	var lv: Level = p["level"]
	var floor_name: String = lv.floor_name if lv.floor_name != "" else lv.name
	show_banner(floor_name, lv.name if lv.name != floor_name else "")
	refresh()


func _on_level_up(p: Dictionary) -> void:
	show_banner("Stufe %d" % int(p["newLevel"]), "Du hast Attributspunkte zu verteilen (K)")


func _on_boss_down(p: Dictionary) -> void:
	show_banner("Gegner besiegt", p["actor"].name)


# ------------------------------------------------------------------------------- Log, Banner, Hinweis

func add_log_line(text: String, cls: String) -> void:
	var l := UiStyle.label(text, Color(String(LOG_COLORS.get(cls, "#d8dce6"))), 15)
	l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	l.custom_minimum_size.x = 370
	l.add_theme_color_override("font_outline_color", Color.BLACK)
	l.add_theme_constant_override("outline_size", 4)
	_log.add_child(l)
	while _log.get_child_count() > MAX_LOG:
		var first := _log.get_child(0)
		_log.remove_child(first)
		first.queue_free()
	if is_inside_tree():
		l.create_tween().tween_property(l, "modulate:a", 0.55, 1.5).set_delay(LOG_FADE_AFTER)


func reset_log(entries: Array) -> void:
	for c in _log.get_children():
		_log.remove_child(c)
		c.queue_free()
	for e: Dictionary in entries.slice(maxi(0, entries.size() - 6)):
		add_log_line(String(e["text"]), String(e.get("cls", "")))


func show_banner(title: String, sub: String = "") -> void:
	_banner_title.text = title
	_banner_sub.text = sub
	_banner_sub.visible = sub != ""
	if _banner_tween != null and _banner_tween.is_valid():
		_banner_tween.kill()
	_banner.modulate.a = 0.0
	if not is_inside_tree():
		return
	_banner_tween = create_tween()
	_banner_tween.tween_property(_banner, "modulate:a", 1.0, 0.25)
	_banner_tween.tween_interval(2.4)
	_banner_tween.tween_property(_banner, "modulate:a", 0.0, 0.8)


func set_hint(text: String) -> void:
	_hint.text = text
	_hint.visible = text != ""


func banner_text() -> String:
	return _banner_title.text


# ------------------------------------------------------------------------------- Zustand

func refresh() -> void:
	var g := _game
	var p := g.player
	if p == null or g.level == null:
		return
	var cls: Dictionary = ClassTable.CLASSES[p.class_id]
	_name.text = "%s · Stufe %d %s" % [p.name, p.level, cls["name"]]
	_gold.text = "  %d Schrauben" % p.gold
	var hp_fraction := maxf(0.0, float(p.hp) / float(p.max_hp))
	_hp.fill_color = UiStyle.HP_LOW if hp_fraction < 0.3 else UiStyle.HP
	var shield := " (+%d)" % roundi(p.shield) if p.shield > 0.0 else ""
	_hp.set_values(hp_fraction, "%d / %d%s" % [ceili(p.hp), p.max_hp, shield], minf(1.0, p.shield / float(p.max_hp)))
	if p.level >= Progression.MAX_LEVEL:
		_xp.set_values(1.0, "Maximalstufe")
	else:
		var need := Progression.xp_for_level(p.level)
		_xp.set_values(float(p.xp) / float(need), "%d / %d EP%s" % [p.xp, need, " · %d Punkte!" % p.points if p.points > 0 else ""])
	var art := _atlas.actor(_atlas.actor_key(p))
	_portrait.texture = art["frames"]["idle0"]
	_refresh_statuses(p)
	_area.text = g.level.floor_name if g.level.floor_name != "" else g.level.name
	_minimap.show_level(g.level, p)
	hotbar.refresh()


func _refresh_statuses(p: Player) -> void:
	for c in _statuses.get_children():
		_statuses.remove_child(c)
		c.queue_free()
	for s: Dictionary in p.statuses:
		var id: String = s["id"]
		var turns := int(s["turns"])
		var box := HBoxContainer.new()
		box.add_child(UiStyle.icon(_atlas.status_icon(id), 20))
		box.add_child(UiStyle.label(str(turns), UiStyle.TEXT, 12))
		_tip.attach(box, func() -> String: return ItemText.status_tip(id, turns))
		_statuses.add_child(box)
