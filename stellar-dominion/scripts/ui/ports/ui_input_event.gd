class_name UiInputEvent
extends RefCounted
## Ein normalisiertes Eingabeereignis der Oberfläche (Zeiger, Rad, Taste, Wischgeste). Der `InputMapper` erzeugt es aus Godot-
## `InputEvent`s; `InputReceiver`, Szenen, `WidgetGroup` und Widgets lesen es. Koordinaten sind Spielpixel (640x360).
##
## Tasten tragen zwei Sichten: `key` (Godot-Tastencode, für feste Menübedienung wie Enter, Pfeile, Esc, Rücktaste) und
## `action` (die Spiel-Hotkey-Aktion aus project.godot, siehe `UiActions`, mit `index` bei Kontrollgruppen); dazu das
## getippte Zeichen `text` für Texteingabefelder. Felder, die zur Art nicht passen, behalten ihre Vorgabewerte.

## Art des Ereignisses.
enum Kind { POINTER_DOWN, POINTER_MOVE, POINTER_UP, DOUBLE_CLICK, WHEEL, KEY_DOWN, KEY_UP, PAN, CANCEL }
## Maustaste (Touch zählt als linke Taste, Langdrücken als rechte).
enum ButtonId { LEFT, MIDDLE, RIGHT }

var kind: Kind
## Zeigerposition in Spielpixeln (auch bei Tastenereignissen: letzte Zeigerposition)
var x: float = 0.0
var y: float = 0.0
var button: ButtonId = ButtonId.LEFT
## Raddrehung: +1 = nach unten, -1 = nach oben (Art `WHEEL`)
var scroll: int = 0
## Verschiebung der Zwei-Finger-Geste in Pixeln (Art `PAN`)
var dx: float = 0.0
var dy: float = 0.0
## Godot-Tastencode (`KEY_ENTER` …); `KEY_NONE` bei Zeigerereignissen
var key: Key = KEY_NONE
## Spiel-Hotkey (`UiActions.STOP` …) oder leer; Kontrollgruppen heißen `UiActions.GROUP` mit der Nummer in `index`
var action: StringName = &""
var index: int = 0
## Getipptes Zeichen (leer, wenn die Taste keines erzeugt)
var text: String = ""
## Strg (oder Cmd) / Umschalt waren gehalten
var ctrl: bool = false
var shift: bool = false


func _init(event_kind: Kind) -> void:
	kind = event_kind


## Zeigerereignis (`POINTER_DOWN`, `POINTER_MOVE`, `POINTER_UP`, `DOUBLE_CLICK`, `CANCEL`) an einer Position.
static func pointer(event_kind: Kind, px: float, py: float, mouse_button: ButtonId = ButtonId.LEFT) -> UiInputEvent:
	var ev := UiInputEvent.new(event_kind)
	ev.x = px
	ev.y = py
	ev.button = mouse_button
	return ev


## Raddrehung (`steps`: +1 runter, -1 hoch).
static func wheel(px: float, py: float, steps: int) -> UiInputEvent:
	var ev := UiInputEvent.new(Kind.WHEEL)
	ev.x = px
	ev.y = py
	ev.scroll = steps
	return ev


## Zwei-Finger-Verschiebung um `delta` Pixel, Schwerpunkt bei (`px`, `py`).
static func pan(px: float, py: float, delta: Vector2) -> UiInputEvent:
	var ev := UiInputEvent.new(Kind.PAN)
	ev.x = px
	ev.y = py
	ev.dx = delta.x
	ev.dy = delta.y
	return ev


## Taste gedrückt (`KEY_DOWN`) oder losgelassen (`KEY_UP`).
static func key_event(event_kind: Kind, keycode: Key, typed: String = "") -> UiInputEvent:
	var ev := UiInputEvent.new(event_kind)
	ev.key = keycode
	ev.text = typed
	return ev


## Gedrückte Taste (Menübedienung, Texteingabe).
static func key_down(keycode: Key, typed: String = "") -> UiInputEvent:
	return key_event(Kind.KEY_DOWN, keycode, typed)


## Gedrückter Spiel-Hotkey: `hotkey` ist eine Aktion aus `UiActions`; Kontrollgruppen als `UiActions.GROUP` mit `group_index`.
static func hotkey(hotkey_action: StringName, group_index: int = 0) -> UiInputEvent:
	var ev := UiInputEvent.new(Kind.KEY_DOWN)
	ev.action = hotkey_action
	ev.index = group_index
	return ev


func position() -> Vector2:
	return Vector2(x, y)


func is_key_press() -> bool:
	return kind == Kind.KEY_DOWN


## Zeigerereignis der Art `POINTER_DOWN` mit der linken Taste (Klicken, Antippen).
func is_primary_down() -> bool:
	return kind == Kind.POINTER_DOWN and button == ButtonId.LEFT
