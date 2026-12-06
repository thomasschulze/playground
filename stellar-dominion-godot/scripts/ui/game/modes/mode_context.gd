class_name ModeContext
extends RefCounted
## Gemeinsame Abhängigkeiten der Interaktionsmodi (JS: `ModeContext`). Wechsel und Auswahl laufen über Signale an den
## `GameController`, den einzigen Besitzer des aktiven Modus.

## Ein Modus will zurück in den Standardmodus.
signal normal_requested
## Ein Modus will Entities auswählen (mit Klang), siehe `GameController.select`.
signal selection_requested(entities: Array[Entity])

var world: SimView
var player: int
var selection: Selection
var sounds: UiSounds
## Ansagen (Seitenleiste und Platzierung melden Fehler auch per Stimme)
var announcer: Announcer

var _issue: Callable


## Alle Abhängigkeiten sind Pflicht (der Kontext ist danach sofort benutzbar; Tests geben Rekorder bzw. Null-Objekte).
## `issue_command`: `(cmd: Dictionary) -> bool` gibt einen Sim-Befehl für den lokalen Spieler aus (`true` = angenommen).
func _init(sim: SimView, local_player: int, current_selection: Selection, ui_sounds: UiSounds, mission_announcer: Announcer,
		issue_command: Callable) -> void:
	world = sim
	player = local_player
	selection = current_selection
	sounds = ui_sounds
	announcer = mission_announcer
	_issue = issue_command


## Gibt einen Sim-Befehl für den lokalen Spieler aus (der einzige Aufruf des Befehlswegs in der UI; `GameController.issue`
## und alle Modi laufen hierüber). Liefert, ob die Sim ihn annahm.
func issue_command(command: Dictionary) -> bool:
	return bool(_issue.call(command))


## Zurück in den Standardmodus.
func return_to_normal() -> void:
	normal_requested.emit()


## Wählt Entities aus (eigene Einheiten, sonst eine fremde zur Ansicht).
func select(entities: Array[Entity]) -> void:
	selection_requested.emit(entities)
