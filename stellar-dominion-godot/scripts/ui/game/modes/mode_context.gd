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
var announcer: MissionAudioPort
## Gibt einen Sim-Befehl für den lokalen Spieler aus: `(cmd: Dictionary) -> bool` (`true` = angenommen)
var issue: Callable


## Zurück in den Standardmodus.
func return_to_normal() -> void:
	normal_requested.emit()


## Wählt Entities aus (eigene Einheiten, sonst eine fremde zur Ansicht).
func select(entities: Array[Entity]) -> void:
	selection_requested.emit(entities)
