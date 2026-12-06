class_name HelpScene
extends InfoScene
## Steuerungsübersicht (JS: `HelpScene`); Inhalt aus `HelpContent`.

var _content_area: Rect2i


func _init(scene_services: Services, params: Dictionary) -> void:
	super._init(scene_services, params)
	add_back_button(270, 334)


func _paint_background(canvas: CanvasItem) -> void:
	_content_area = Frames.draw_window(canvas, services.painter, Rect2(50, 14, 540, 312), "STEUERUNG")
	HelpContent.draw(canvas, services.painter, _content_area)


func _paint_foreground(canvas: CanvasItem) -> void:
	ui.draw(canvas, services.painter)
