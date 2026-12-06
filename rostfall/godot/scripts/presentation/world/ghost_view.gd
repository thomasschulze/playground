class_name GhostView
extends Node2D
## Sterbender Gegner (Renderer.drawGhost): Letzte Pose, Squash und Ausblenden in `DURATION`, anfangs mit additivem Aufglühen.

const DURATION := 0.5
const _ADD := preload("res://assets/shaders/ghost_add.tres")

var t := 0.0
var _pivot := Node2D.new()  # Fußpunkt der Figur: hier setzt das Zusammensacken an
var _body := Sprite2D.new()
var _glow := Sprite2D.new()


func _init(tex: Texture2D, world_pos: Vector2, size: Vector2, facing: int) -> void:
	# Der Knoten sitzt auf der Kachelmitte (Sortierschlüssel wie in JS: py + 16), der Fußpunkt 17 px darunter.
	position = world_pos + Vector2(size.x / 2.0, size.y - 17.0)
	_pivot.position = Vector2(0, 17)
	_pivot.scale = Vector2(-1.0 if facing < 0 else 1.0, 1.0)
	add_child(_pivot)
	for s: Sprite2D in [_body, _glow]:
		s.texture = tex
		s.centered = false
		s.position = Vector2(-size.x / 2.0, -size.y)
		_pivot.add_child(s)
	_glow.material = _ADD


## Liefert false, sobald die Animation vorbei ist.
func advance(dt: float) -> bool:
	t += dt
	var k := t / DURATION
	if k >= 1.0:
		return false
	_pivot.scale.y = 1.0 - k * 0.55
	_body.modulate.a = 1.0 - k
	_glow.visible = k < 0.45
	_glow.modulate.a = (0.45 - k) * 2.0
	return true
