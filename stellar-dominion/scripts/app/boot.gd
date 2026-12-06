extends Node2D
## Startszene. Mit `--shot=<szene>` läuft stattdessen der ShotDirector aus `scripts/app/dev` (Entwicklungswerkzeug, nur geladen,
## wenn die Datei im Build vorhanden ist; der Export schließt sie aus); sonst startet die Oberfläche mit dem Titel oder der per
## `--scene=<name>` (und `--mission=N`) gewählten Szene.

const DEV_SHOT_DIRECTOR := "res://scripts/app/dev/shot_director.gd"


func _ready() -> void:
	var args: Dictionary = App.cmdline
	if args.has("shot"):
		_start_shot_director(args)
		return
	var raw := String(args.get("scene", SceneNames.TITLE))
	var first := SceneFactory.resolve(raw)
	if first == &"":
		printerr("Unbekannte Szene: %s (erlaubt: %s)" % [raw, ", ".join(SceneFactory.scene_names())])
		first = SceneNames.TITLE
	var params := App.scene_params(args, first)
	if first == SceneNames.DEBRIEF:
		params = _demo_debrief_params(args)
		if params.is_empty():
			printerr("Szene debrief braucht Beispieldaten aus dem Entwicklungswerkzeug (nicht im Build).")
			first = SceneNames.TITLE
	App.start(first, params, args.has("fresh"))


func _start_shot_director(args: Dictionary) -> void:
	var dev_script := _load_dev_tool()
	if dev_script == null:
		printerr("--shot braucht das Entwicklungswerkzeug (%s), das in diesem Build fehlt." % DEV_SHOT_DIRECTOR)
		get_tree().quit(1)
		return
	add_child(dev_script.new(args) as Node)


## Beispieldaten der Nachbesprechung (`--scene=debrief`); leer, wenn das Entwicklungswerkzeug fehlt.
func _demo_debrief_params(args: Dictionary) -> Dictionary:
	var dev_script := _load_dev_tool()
	if dev_script == null:
		return {}
	return dev_script.call("demo_debrief_params", args)


## Das Entwicklungswerkzeug oder `null`, wenn es im Build fehlt. Nur dynamisch geladen: nichts im ausgelieferten Code
## verweist auf seine Klasse.
func _load_dev_tool() -> GDScript:
	if not ResourceLoader.exists(DEV_SHOT_DIRECTOR):
		return null
	return load(DEV_SHOT_DIRECTOR) as GDScript
