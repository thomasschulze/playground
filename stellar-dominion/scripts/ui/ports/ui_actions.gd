class_name UiActions
extends RefCounted
## Namen der Spiel-Hotkeys (Input-Actions aus project.godot). Der `InputMapper` löst eine Taste über `Input`-Actions auf und
## trägt die Aktion in das `UiInputEvent` ein; Spielsteuerung und Szenen vergleichen nur diese Namen, nie Tastencodes.
## Umbelegungen in den Projekteinstellungen wirken dadurch ohne Codeänderung.

const STOP := &"stop"
const ATTACK_MOVE := &"attack_move"
const DEPLOY := &"deploy"
const HOME_BASE := &"home_base"
const LAST_ALERT := &"last_alert"
## Szenenweite Aktionen (der Mapper meldet sie als `InputMapper.SceneKey`)
const MENU := &"menu"
const PAUSE := &"pause"
const HELP := &"help"
const SPEED_UP := &"speed_up"
const SPEED_DOWN := &"speed_down"
## Kamerascrollen (gehaltene Tasten, siehe `InputState`)
const SCROLL_LEFT := &"scroll_left"
const SCROLL_RIGHT := &"scroll_right"
const SCROLL_UP := &"scroll_up"
const SCROLL_DOWN := &"scroll_down"
## Kontrollgruppe 0..9: im Ereignis `GROUP` mit der Nummer in `UiInputEvent.index`
const GROUP := &"group"

## Alle Input-Actions, die der Mapper auflöst (Kontrollgruppen stehen in `GROUP_ACTIONS`).
const HOTKEYS: Array[StringName] = [
	STOP, ATTACK_MOVE, DEPLOY, HOME_BASE, LAST_ALERT, MENU, PAUSE, HELP, SPEED_UP, SPEED_DOWN,
	SCROLL_LEFT, SCROLL_RIGHT, SCROLL_UP, SCROLL_DOWN,
]
## Input-Actions der Kontrollgruppen; die Position im Feld ist die Gruppennummer.
const GROUP_ACTIONS: Array[StringName] = [
	&"group_0", &"group_1", &"group_2", &"group_3", &"group_4", &"group_5", &"group_6", &"group_7", &"group_8", &"group_9",
]
