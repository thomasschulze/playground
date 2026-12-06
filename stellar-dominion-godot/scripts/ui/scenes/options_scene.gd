class_name OptionsScene
extends InfoScene
## Optionen: Lautstärken, Ansager, Scrollen und Spieltempo (JS: `OptionsScene` in InfoScenes.js).


func _init(scene_services: Services, params: Dictionary) -> void:
	super._init(scene_services, params)
	OptionsPanel.add_widgets(ui, services.ports.settings, Rect2i(190, 86, 260, 0))
	add_back_button(270, 262)
	ui.set_focus(ui.first_visible())


func _paint_background(canvas: CanvasItem) -> void:
	Frames.draw_window(canvas, services.painter, Rect2(176, 54, 288, 236), "OPTIONEN")


func _paint_foreground(canvas: CanvasItem) -> void:
	ui.draw(canvas, services.painter)
	if not services.storage_persistent:
		services.font.draw(canvas, "Hinweis: Einstellungen werden nur für diese Sitzung gespeichert.", Vector2(320, 300), UiPainter.plain("amberDim").with_align(HORIZONTAL_ALIGNMENT_CENTER))
