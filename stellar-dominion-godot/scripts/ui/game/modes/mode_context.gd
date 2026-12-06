class_name ModeContext
extends RefCounted
## Gemeinsame Abhängigkeiten der Interaktionsmodi (JS: `ModeContext`).

var world: SimView
var player: int
var selection: Selection
var sounds: UiSounds
## Ansagen (Seitenleiste und Platzierung melden Fehler auch per Stimme)
var announcer: MissionAudioPort
## Gibt einen Sim-Befehl für den lokalen Spieler aus: `(cmd: Dictionary) -> bool` (`true` = angenommen)
var issue: Callable
## Wählt Entities aus (mit Klang): `(entities: Array) -> void`
var select_entities: Callable
## Wechselt den Modus: `(mode: InteractionMode) -> void`
var set_mode: Callable
