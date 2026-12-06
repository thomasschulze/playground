class_name GameCursor
extends CanvasLayer
## Software cursor in game pixels: crosshair, lit crosshair over hotspots, arrows over exits,
## or the icon of the carried item. Hidden while the last input was a touch.

enum Shape { NORMAL, HOT, LEFT, RIGHT, UP, DOWN }

const TEXTURES := {
	Shape.NORMAL: "res://assets/ui/cursor.png", Shape.HOT: "res://assets/ui/cursor_hot.png",
	Shape.LEFT: "res://assets/ui/cursor_left.png", Shape.RIGHT: "res://assets/ui/cursor_right.png",
	Shape.UP: "res://assets/ui/cursor_up.png", Shape.DOWN: "res://assets/ui/cursor_down.png",
}

const EXIT_SHAPES := {
	HotspotDef.ExitDirection.LEFT: Shape.LEFT, HotspotDef.ExitDirection.RIGHT: Shape.RIGHT,
	HotspotDef.ExitDirection.UP: Shape.UP, HotspotDef.ExitDirection.DOWN: Shape.DOWN,
}

var _sprite: Sprite2D
var _item: Sprite2D
var _touch := false


func _ready() -> void:
	layer = 100
	_sprite = Sprite2D.new()
	_item = Sprite2D.new()
	_item.offset = Vector2(6, 6)
	_item.centered = false
	add_child(_item)
	add_child(_sprite)
	set_shape(Shape.NORMAL)
	Input.mouse_mode = Input.MOUSE_MODE_HIDDEN


## Arrow for an exit in that direction; the lit crosshair for exits without one.
static func shape_for_exit(direction: HotspotDef.ExitDirection) -> Shape:
	return EXIT_SHAPES.get(direction, Shape.HOT)


func set_shape(shape: Shape) -> void:
	_sprite.texture = load(TEXTURES[shape])


func set_item(item_id: String) -> void:
	_item.texture = load(PixelUI.item_icon_path(item_id)) if not item_id.is_empty() else null


func _input(event: InputEvent) -> void:
	if event is InputEventScreenTouch or event is InputEventScreenDrag:
		_touch = true
	elif event is InputEventMouseMotion and not (event as InputEventMouseMotion).device == -1:
		_touch = false
	if event is InputEventMouse:
		var pos: Vector2 = (event as InputEventMouse).position
		_sprite.position = pos.round()
		_item.position = pos.round()
	_sprite.visible = not _touch
	_item.visible = _item.texture != null


func _notification(what: int) -> void:
	if what == NOTIFICATION_WM_MOUSE_EXIT:
		_sprite.visible = false
	elif what == NOTIFICATION_WM_MOUSE_ENTER:
		_sprite.visible = not _touch


## Places the cursor without a mouse event (screenshot tooling).
func move_to(pos: Vector2) -> void:
	_touch = false
	_sprite.position = pos.round()
	_item.position = pos.round()
	_sprite.visible = true
	_item.visible = _item.texture != null
