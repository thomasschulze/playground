extends Node2D
## Startszene. Mit `--shot=<szene>` läuft stattdessen der ShotDirector (Entwicklungswerkzeug); sonst startet die Oberfläche
## mit dem Titel oder der per `--scene=<name>` (und `--mission=N`) gewählten Szene.


func _ready() -> void:
	var args: Dictionary = App.cmdline
	if args.has("shot"):
		add_child(ShotDirector.new(args))
		return
	var first := StringName(String(args.get("scene", SceneNames.TITLE)))
	if not SceneNames.is_scene(first):
		printerr("Unbekannte Szene: %s (erlaubt: %s)" % [first, ", ".join(SceneNames.ALL)])
		first = SceneNames.TITLE
	App.start(first, App.scene_params(args, first))

