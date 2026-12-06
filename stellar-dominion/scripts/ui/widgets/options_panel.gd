class_name OptionsPanel
extends RefCounted
## Baut die Options-Widgets (Lautstärken, Ansager, Scrollen, Spieltempo) in eine `WidgetGroup`
## (Port von ui/common/OptionsPanel.js). Gemeinsam für die Optionsszene und das Pausenmenü.

const ROW := 20


## Liefert die y-Koordinate unter dem letzten Widget.
static func add_widgets(group: WidgetGroup, settings: SettingsPort, area: Rect2i) -> int:
	var row := area.position.y
	var speed_options: Array[ChoiceOption] = []
	for s: float in OptionDefs.GAME_SPEEDS:
		speed_options.append(ChoiceOption.new(speed_label(s), s))
	var volumes: Array[SliderSpec] = [
		SliderSpec.new("Gesamtlautstärke", func() -> float: return settings.master, func(v: float) -> void: settings.master = v),
		SliderSpec.new("Musik", func() -> float: return settings.music, func(v: float) -> void: settings.music = v),
		SliderSpec.new("Effekte", func() -> float: return settings.sfx, func(v: float) -> void: settings.sfx = v),
		SliderSpec.new("Sprachausgabe", func() -> float: return settings.voice, func(v: float) -> void: settings.voice = v),
	]
	for spec in volumes:
		var setter := spec.setter
		group.add(UiSlider.new(_row_rect(area, row), spec.label, spec.getter,
				func(v: float) -> void: setter.call(roundf(v * 20.0) / 20.0)))
		row += ROW
	group.add(_choice(area, row, "Ansager", _on_off(), func() -> Variant: return settings.voice_enabled,
			func(v: Variant) -> void: settings.voice_enabled = bool(v)))
	row += ROW
	var scroll := UiSlider.new(_row_rect(area, row), "Scrolltempo",
			func() -> float: return (settings.scroll_speed - 0.5) / 1.5,
			func(v: float) -> void: settings.scroll_speed = roundf((0.5 + v * 1.5) * 10.0) / 10.0)
	scroll.formatter = func(_v: float) -> String: return "%.1fx" % settings.scroll_speed
	group.add(scroll)
	row += ROW
	group.add(_choice(area, row, "Rand-Scrollen", _on_off(), func() -> Variant: return settings.edge_scroll,
			func(v: Variant) -> void: settings.edge_scroll = bool(v)))
	row += ROW
	group.add(_choice(area, row, "Spieltempo", speed_options, func() -> Variant: return settings.game_speed,
			func(v: Variant) -> void: settings.game_speed = float(v)))
	row += ROW
	return row


static func _on_off() -> Array[ChoiceOption]:
	return [ChoiceOption.new("An", true), ChoiceOption.new("Aus", false)]


static func _row_rect(area: Rect2i, row: int) -> Rect2i:
	return Rect2i(area.position.x, row, area.size.x, 14)


static func _choice(area: Rect2i, row: int, label: String, options: Array[ChoiceOption], getter: Callable, setter: Callable) -> UiChoice:
	return UiChoice.new(_row_rect(area, row), label, options, getter, setter)


## Anzeigename eines Spieltempos („Normal“, „Schnell“ …); unbekannte Werte erscheinen als „1.25x“.
static func speed_label(speed: float) -> String:
	var key := str(int(speed)) if is_equal_approx(speed, floorf(speed)) else str(speed)
	return String(OptionDefs.SPEED_LABELS.get(key, key + "x"))
