class_name InfoScene
extends MenuScene
## Basis für Optionen, Steuerung und Abspann (JS: `InfoScene`): Sternenhintergrund, Zurück-Knopf und Esc kehren zur Szene
## `params.back` zurück (Standard: Titel).

var back: StringName


func _init(scene_services: Services, params: Dictionary) -> void:
	super._init(scene_services, 5, 3.0)
	back = StringName(String(params.get("back", SceneNames.TITLE)))


## Legt den Zurück-Knopf an und gibt ihm den Fokus.
func add_back_button(x: int, y: int) -> UiButton:
	var b := add_button(Rect2i(x, y, 100, 18), "Zurück", _go_back)
	ui.focus = b
	return b


func _go_back() -> void:
	services.scenes.go(back)


func on_unhandled_event(ev: Dictionary) -> bool:
	if String(ev.get("kind", "")) == "keydown" and String(ev.get("code", "")) == "Escape":
		_go_back()
		return true
	return false
