class_name CreditsScene
extends InfoScene
## Abspann, der von unten durchläuft (JS: `CreditsScene`).

const SCROLL_SPEED := 22.0

var _height: float = 400.0


func _init(scene_services: Services, params: Dictionary) -> void:
	super._init(scene_services, params)
	add_back_button(8, 334)


func _paint_background(canvas: CanvasItem) -> void:
	var y := Layout.SCREEN_H - fposmod(time * SCROLL_SPEED, _height + 380.0)
	_height = CreditsBlock.draw(canvas, services.painter, y)


func _paint_foreground(canvas: CanvasItem) -> void:
	ui.draw(canvas, services.painter)
