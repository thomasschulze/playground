class_name EndingScreen
extends Control
## Final screen after the jump home: title, closing line, statistics, "Neues Spiel".

signal restart_pressed


func show_summary(summary: Dictionary) -> void:
	var story := Session.story
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	mouse_filter = Control.MOUSE_FILTER_STOP
	var bg := ColorRect.new()
	bg.color = Color(0.02, 0.01, 0.06, 0.82)
	bg.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	add_child(bg)
	var title := PixelUI.label(story["ending_title"], PixelUI.FONT_OUTLINE, PixelUI.AMBER)
	title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	title.scale = Vector2(2, 2)
	title.size = Vector2(240, 16)
	title.position = Vector2(0, 30)
	add_child(title)
	var text := PixelUI.label(story["ending"], PixelUI.FONT_OUTLINE)
	text.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	text.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	text.position = Vector2(40, 72)
	text.size = Vector2(400, 40)
	add_child(text)
	var labels: Dictionary = story["stat_labels"]
	var seconds: int = int(summary.get("seconds", 0))
	var stats := "%s: %d   ·   %s: %d   ·   %s: %d:%02d" % [labels["jumps"], summary.get("jumps", 0),
		labels["clicks"], summary.get("clicks", 0), labels["seconds"], seconds / 60, seconds % 60]
	var st := PixelUI.label(stats, PixelUI.FONT_BOLD, PixelUI.CYAN)
	st.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	st.position = Vector2(0, 116)
	st.size = Vector2(480, 16)
	add_child(st)
	var b := Button.new()
	b.text = story["restart"]
	b.pressed.connect(func() -> void: restart_pressed.emit())
	add_child(b)
	b.reset_size()
	b.position = Vector2(240 - b.size.x / 2, 140).round()
	var credits := PixelUI.label(story["credits"], PixelUI.FONT_TEXT, PixelUI.DIM)
	credits.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	credits.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	credits.position = Vector2(18, 178)
	credits.size = Vector2(444, 88)
	add_child(credits)
	modulate.a = 0.0
	create_tween().tween_property(self, "modulate:a", 1.0, 1.2)
