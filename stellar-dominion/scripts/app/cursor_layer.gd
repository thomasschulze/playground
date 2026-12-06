class_name CursorLayer
extends Node2D
## Zeichnet den Pixel-Mauszeiger und die Abblendung zwischen Szenen ganz oben (eigene `CanvasLayer`). Der Systemzeiger ist
## ausgeblendet; bei Touch gibt es keinen Zeiger.

var _services: Services
var _scenes: SceneManager
var _input: InputState


func _init(services: Services, scenes: SceneManager) -> void:
	_services = services
	_scenes = scenes
	_input = services.ports.input


func _process(_delta: float) -> void:
	queue_redraw()


func _draw() -> void:
	var alpha := _scenes.fade_alpha()
	if alpha > 0.0:
		draw_rect(Rect2(0, 0, Const.SCREEN_W, Const.SCREEN_H), Color(0, 0, 0, alpha))
	if _input.inside and _input.pointer_type == InputState.PointerType.MOUSE:
		_services.cursors.draw(self, _scenes.cursor(), Vector2(_input.x, _input.y), _scenes.scene_time())
