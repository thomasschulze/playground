class_name WorldViewAdapter
extends WorldViewPort
## Verdrahtet die echte `WorldView` (gfx) hinter den schmalen `WorldViewPort` des Spielmodells.

var _view: WorldView


func _init(world_view: WorldView) -> void:
	_view = world_view


func handle_event(event: Dictionary) -> void:
	_view.handle_event(event)


func advance(dt: float) -> void:
	_view.advance(dt)


func radar_tile(x: float, y: float, radar: Rect2) -> Vector2:
	var tile := _view.minimap.to_tile(x, y, radar)
	return tile if tile != Minimap.NO_TILE else NO_TILE
