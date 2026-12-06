extends Node2D
## Startszene. Mit `--shot=<szene>` läuft stattdessen der ShotDirector (Entwicklungswerkzeug); sonst Platzhalter
## bis die Titelszene (Phase 7) steht.


func _ready() -> void:
	var args: Dictionary = App.cmdline
	if args.has("shot"):
		add_child(ShotDirector.new(args))


func _draw() -> void:
	draw_rect(Rect2(Vector2.ZERO, Vector2(640, 360)), Color.BLACK)
