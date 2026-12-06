class_name UiScene
extends Node2D
## Basis aller Szenen (JS: `Scene`). Lebenszyklus: `enter` beim Aktivieren, `update(dt)` pro Frame, `exit` beim Verlassen.
## Eingaben kommen als Ereignis-Dictionaries im Schema des `InputMapper` (`on_event`). Gezeichnet wird in `_draw()` der
## Unterklassen mit `UiPainter`/`PixelFont`; Szenen sind reine Knoten und kennen den Szenenwechsel nur über `Services`.

var services: Services
## Szenenzeit in Sekunden (läuft ab dem ersten `update`)
var time: float = 0.0


func _init(scene_services: Services) -> void:
	services = scene_services


## Wird aufgerufen, sobald die Szene im Baum hängt und aktiv wird.
func enter() -> void:
	pass


## Wird aufgerufen, bevor die Szene ersetzt wird.
func exit() -> void:
	pass


## Zeit vorrücken (`dt` in Sekunden).
func update(dt: float) -> void:
	time += dt


## Normalisiertes Eingabe-Ereignis (siehe `InputMapper.make_event`). Liefert true, wenn die Szene es verbraucht hat.
func on_event(_ev: Dictionary) -> bool:
	return false


## Cursor-Art am Mauszeiger (siehe `UiCursors`).
func cursor() -> StringName:
	return UiCursors.Kind.DEFAULT


## Verbindet die Szene mit dem Eingabeübersetzer der App. Standard: Ereignisse laufen an `on_event`, ohne Spielsteuerung
## und ohne Szenentasten (Buchstaben müssen in Textfeldern ankommen).
func bind_input(mapper: InputMapper) -> void:
	mapper.controller = null
	mapper.scene_keys_enabled = false
	mapper.blocked = false
	mapper.paused = false
	mapper.pre_handler = on_event


## Löst die Verbindung wieder (Gegenstück zu `bind_input`).
func unbind_input(mapper: InputMapper) -> void:
	mapper.pre_handler = Callable()
	mapper.controller = null
	mapper.scene_keys_enabled = false
