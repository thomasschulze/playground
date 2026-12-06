class_name OptionsPanel
extends RefCounted
## Baut die Options-Widgets (Lautstärken, Ansager, Scrollen, Spieltempo) in eine `WidgetGroup`
## (Port von ui/common/OptionsPanel.js). Gemeinsam für die Optionsszene und das Pausenmenü.

const ROW := 20
const ON_OFF: Array[Dictionary] = [{ "label": "An", "value": true }, { "label": "Aus", "value": false }]


## Liefert die y-Koordinate unter dem letzten Widget.
static func add_widgets(group: WidgetGroup, settings: SettingsPort, area: Rect2i) -> int:
	var row := area.position.y
	var speed_options: Array[Dictionary] = []
	for s: float in OptionDefs.GAME_SPEEDS:
		speed_options.append({ "label": speed_label(s), "value": s })
	var sliders: Array[Array] = [
		["master", "Gesamtlautstärke"], ["music", "Musik"], ["sfx", "Effekte"], ["voice", "Sprachausgabe"],
	]
	for spec in sliders:
		var key: String = spec[0]
		var slider := UiSlider.new(_row_rect(area, row), String(spec[1]),
				func() -> float: return float(settings.get_value(key)),
				func(v: float) -> void: settings.set_value(key, roundf(v * 20.0) / 20.0))
		group.add(slider)
		row += ROW
	group.add(_choice(area, row, "Ansager", "voiceEnabled", ON_OFF, settings))
	row += ROW
	var scroll := UiSlider.new(_row_rect(area, row), "Scrolltempo",
			func() -> float: return (float(settings.get_value("scrollSpeed")) - 0.5) / 1.5,
			func(v: float) -> void: settings.set_value("scrollSpeed", roundf((0.5 + v * 1.5) * 10.0) / 10.0))
	scroll.formatter = func(_v: float) -> String: return "%.1fx" % float(settings.get_value("scrollSpeed"))
	group.add(scroll)
	row += ROW
	group.add(_choice(area, row, "Rand-Scrollen", "edgeScroll", ON_OFF, settings))
	row += ROW
	group.add(_choice(area, row, "Spieltempo", "gameSpeed", speed_options, settings))
	row += ROW
	return row


static func _row_rect(area: Rect2i, row: int) -> Rect2i:
	return Rect2i(area.position.x, row, area.size.x, 14)


static func _choice(area: Rect2i, row: int, label: String, key: String, options: Array[Dictionary], settings: SettingsPort) -> UiChoice:
	return UiChoice.new(_row_rect(area, row), label, options,
			func() -> Variant: return settings.get_value(key),
			func(v: Variant) -> void: settings.set_value(key, v))


## Anzeigename eines Spieltempos („Normal“, „Schnell“ …); unbekannte Werte erscheinen als „1.25x“.
static func speed_label(speed: float) -> String:
	var key := str(int(speed)) if is_equal_approx(speed, floorf(speed)) else str(speed)
	return String(OptionDefs.SPEED_LABELS.get(key, key + "x"))
